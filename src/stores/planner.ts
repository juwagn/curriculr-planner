import { create } from 'zustand';
import { toast } from 'sonner';
import type { z } from 'zod';
import { storage } from '@/lib/storage';
import { downloadJson } from '@/lib/download';
import { describePath } from '@/lib/plan-validation';
import { CategorySchema, EventTemplateSchema, PlanEventSchema, PlannerDocumentSchema, SchoolyearSchema } from '@/lib/schemas';
import { useHistoryStore } from './history';
import { findClash, isDirty, markInSync, markUnsaved, scheduleSave, writeDoc, type SaveProblem } from './planner-save';
import type { PlannerDocument, PlanEvent, Category, EventTemplate, WeekAnnotation, UUID, ISODate } from '@/types';
import { uid } from '@/lib/empty-doc';
import { annotationsForWeek, mondayOfWeek } from '@/lib/annotations';

export { createEmptyDoc } from '@/lib/empty-doc';

type SavingState = 'idle' | 'saving' | 'saved' | 'error';

interface PlannerState {
  doc: PlannerDocument | null;
  savingState: SavingState;
  /** Why the plan is not saved. Stays until a save succeeds or another state is loaded. */
  saveProblem: SaveProblem | null;
  /** Goes up whenever setDoc replaces the plan; forms that work on a copy start over then. */
  loadCount: number;

  setDoc(doc: PlannerDocument | null): void;
  loadDoc(id: UUID): Promise<void>;
  saveDoc(): Promise<void>;
  /** Keep this tab's state although another tab changed or deleted the stored plan. */
  overwriteStored(): void;
  reportProblem(problem: SaveProblem): void;

  // Mutators returning boolean yield false if the change was refused; the user has been told.
  addEvent(e: PlanEvent): boolean;
  addEvents(list: PlanEvent[]): boolean;
  updateEvent(id: UUID, patch: Partial<PlanEvent>): boolean;
  deleteEvent(id: UUID): void;
  /** Puts a deleted event back, in the replacement category if its own is gone. */
  restoreEvent(e: PlanEvent): boolean;

  addAnnotation(weekStart: ISODate, text: string): UUID;
  updateAnnotation(id: UUID, patch: Pick<WeekAnnotation, 'text'>): void;
  deleteAnnotation(id: UUID): void;
  /** Puts a deleted note back under its old id, at `index` within its week. */
  restoreAnnotation(note: WeekAnnotation, index: number): void;
  moveAnnotation(id: UUID, weekStart: ISODate, beforeId?: UUID): void;
  reorderAnnotations(weekStart: ISODate, annotationIds: UUID[]): void;

  updateSchoolyear(patch: Partial<PlannerDocument['schoolyear']>): boolean;
  updateCategories(cats: Category[]): boolean;
  updateGroups(groups: string[]): void;
  reassignCategory(fromId: UUID, toId: UUID): void;
  updateMeta(patch: Partial<PlannerDocument['meta']>): boolean;

  ignoreConflict(key: string): void;
  unignoreConflict(key: string): void;

  addTemplate(t: EventTemplate): boolean;
  updateTemplate(id: UUID, patch: Partial<EventTemplate>): boolean;
  deleteTemplate(id: UUID): void;

  undo(): void;
  redo(): void;
}

let lastAnnotationId: string | null = null;
/** Deleted category → its replacement, so undo can place old events in existing categories. */
let replacedCategories = new Map<UUID, UUID>();

function debouncedSave(get: () => PlannerState) {
  scheduleSave(() => void get().saveDoc());
  if (!get().saveProblem) usePlannerStore.setState({ savingState: 'saving' });
}

/** True while the open plan has changes that are not in browser storage yet. */
export function hasUnsavedChanges(): boolean {
  return isDirty();
}

/** Writes pending changes right away. Returns false if they are still unsaved afterwards. */
export function flushPendingSave(): boolean {
  if (isDirty()) void usePlannerStore.getState().saveDoc();
  return !isDirty();
}

/**
 * True if replacing plan `docId` (e.g. by a server state) would lose something: changes that
 * cannot be stored, an unresolved save problem or a state from another tab. Tries to save
 * pending changes first, which gives the open plan a new `meta.lastSaved`.
 */
export function hasUnsafeLocalState(docId: UUID): boolean {
  const { doc } = usePlannerStore.getState();
  if (doc?.schoolyear.id !== docId) return false;
  return !flushPendingSave() || usePlannerStore.getState().saveProblem !== null || findClash(docId) !== null;
}

/**
 * Second line of defence behind the forms: one invalid part would block saving the whole
 * plan. Checks only the changed part.
 */
function accept(schema: z.ZodType, part: unknown, where: PropertyKey): boolean {
  const result = schema.safeParse(part);
  if (result.success) return true;
  const path = result.error.issues[0].path.filter((key) => typeof key !== 'number');
  toast.error(`Änderung nicht übernommen: ${describePath([where, ...path])} fehlt oder ist ungültig.`);
  return false;
}

/** The category itself or, if it was deleted, the one that replaced it. */
function resolveCategory(doc: PlannerDocument, categoryId: UUID): UUID {
  const existing = new Set(doc.categories.map((c) => c.id));
  let id = categoryId;
  const seen = new Set<UUID>();
  while (!existing.has(id) && !seen.has(id)) {
    seen.add(id);
    id = replacedCategories.get(id) ?? id;
  }
  return existing.has(id) ? id : doc.categories[0]?.id ?? categoryId;
}

function withExistingCategory(doc: PlannerDocument, event: PlanEvent): PlanEvent {
  const categoryId = resolveCategory(doc, event.categoryId);
  return categoryId === event.categoryId ? event : { ...event, categoryId };
}

/** Undo and redo restore events and notes; settings changed in between stay as they are. */
function restoreContent(doc: PlannerDocument, target: PlannerDocument): PlannerDocument {
  return {
    ...doc,
    events: target.events.map((e) => withExistingCategory(doc, e)),
    annotations: target.annotations
  };
}

function snapshot(get: () => PlannerState) {
  const doc = get().doc;
  if (doc) useHistoryStore.getState().push(doc);
}

export const usePlannerStore = create<PlannerState>((set, get) => ({
  doc: null,
  savingState: 'idle',
  saveProblem: null,
  loadCount: 0,

  /** `doc` must be the state storage holds: loaded from it or just written to it. */
  setDoc(doc) {
    const previous = get().doc;
    // Another plan takes over: save the old one first, under its own id.
    if (previous && previous.schoolyear.id !== doc?.schoolyear.id && isDirty()) {
      if (!writeDoc(previous).ok) {
        toast.error(`Die letzten Änderungen am Plan „${previous.meta.name}“ konnten nicht gespeichert werden.`, {
          duration: Infinity,
          action: { label: 'JSON-Backup herunterladen', onClick: () => downloadJson(previous) }
        });
      }
    }
    markInSync(doc);
    set({ doc, savingState: 'idle', saveProblem: null, loadCount: get().loadCount + 1 });
    useHistoryStore.getState().reset();
    lastAnnotationId = null;
    replacedCategories = new Map();
  },

  async loadDoc(id) {
    // Reloading the open plan must not drop changes that could not be stored.
    if (!flushPendingSave() && get().doc?.schoolyear.id === id) return;
    const doc = await storage.loadDoc(id);
    get().setDoc(doc);
    await storage.setActiveDoc(id);
  },

  // Finishes synchronously; async only for its callers.
  async saveDoc() {
    const doc = get().doc;
    if (!doc) return;
    const result = writeDoc(doc);
    if (result.ok) set({ doc: result.doc, savingState: 'saved', saveProblem: null });
    else get().reportProblem(result.problem);
  },

  overwriteStored() {
    const doc = get().doc;
    if (!doc) return;
    const result = writeDoc(doc, true);
    void storage.setActiveDoc(doc.schoolyear.id);
    if (result.ok) set({ doc: result.doc, savingState: 'saved', saveProblem: null });
    else get().reportProblem(result.problem);
  },

  reportProblem(saveProblem) {
    if (saveProblem.kind === 'deleted-elsewhere') markUnsaved();
    set({ savingState: 'error', saveProblem });
  },

  addEvent(e) {
    return get().addEvents([e]);
  },

  addEvents(list) {
    const doc = get().doc;
    if (!doc || list.length === 0) return false;
    if (!list.every((e) => accept(PlanEventSchema, e, 'events'))) return false;
    snapshot(get);
    lastAnnotationId = null;
    set({ doc: { ...doc, events: [...doc.events, ...list] } });
    debouncedSave(get);
    return true;
  },

  updateEvent(id, patch) {
    const doc = get().doc;
    const current = doc?.events.find((e) => e.id === id);
    if (!doc || !current) return false;
    const next = { ...current, ...patch };
    if (!accept(PlanEventSchema, next, 'events')) return false;
    snapshot(get);
    lastAnnotationId = null;
    set({ doc: { ...doc, events: doc.events.map((e) => (e.id === id ? next : e)) } });
    debouncedSave(get);
    return true;
  },

  deleteEvent(id) {
    const doc = get().doc;
    if (!doc) return;
    snapshot(get);
    lastAnnotationId = null;
    set({ doc: { ...doc, events: doc.events.filter((e) => e.id !== id) } });
    debouncedSave(get);
  },

  restoreEvent(e) {
    const doc = get().doc;
    return doc !== null && get().addEvent(withExistingCategory(doc, e));
  },

  addAnnotation(weekStart, text) {
    const doc = get().doc;
    if (!doc) return '';
    snapshot(get);
    lastAnnotationId = null;
    const normalizedWeekStart = mondayOfWeek(weekStart);
    const currentWeek = annotationsForWeek(doc.annotations, normalizedWeekStart);
    const normalizedExisting = new Map(currentWeek.map((item, order) => [item.id, order]));
    const annotation: WeekAnnotation = {
      id: uid(), weekStart: normalizedWeekStart, text,
      order: currentWeek.length,
      updatedAt: new Date().toISOString()
    };
    set({
      doc: {
        ...doc,
        annotations: [...doc.annotations.map((item) =>
          item.weekStart === normalizedWeekStart
            ? { ...item, order: normalizedExisting.get(item.id) ?? item.order }
            : item
        ), annotation]
      }
    });
    debouncedSave(get);
    return annotation.id;
  },

  updateAnnotation(id, patch) {
    const doc = get().doc;
    if (!doc) return;
    if (lastAnnotationId !== id) {
      snapshot(get);
      lastAnnotationId = id;
    }
    set({ doc: { ...doc, annotations: doc.annotations.map((annotation) => annotation.id === id ? { ...annotation, ...patch, updatedAt: new Date().toISOString() } : annotation) } });
    debouncedSave(get);
  },

  deleteAnnotation(id) {
    const doc = get().doc;
    if (!doc) return;
    snapshot(get);
    lastAnnotationId = null;
    const removed = doc.annotations.find((annotation) => annotation.id === id);
    const remaining = doc.annotations.filter((annotation) => annotation.id !== id);
    const ranks = removed
      ? new Map(annotationsForWeek(remaining, removed.weekStart).map((item, order) => [item.id, order]))
      : new Map<string, number>();
    set({ doc: { ...doc, annotations: remaining.map((item) =>
      removed && item.weekStart === removed.weekStart
        ? { ...item, order: ranks.get(item.id) ?? item.order }
        : item
    ) } });
    debouncedSave(get);
  },

  restoreAnnotation(note, index) {
    const doc = get().doc;
    if (!doc || doc.annotations.some((item) => item.id === note.id)) return;
    snapshot(get);
    lastAnnotationId = null;
    const week = annotationsForWeek(doc.annotations, note.weekStart);
    week.splice(index, 0, note);
    const others = doc.annotations.filter((item) => item.weekStart !== note.weekStart);
    set({ doc: { ...doc, annotations: [...others, ...week.map((item, order) => ({ ...item, order }))] } });
    debouncedSave(get);
  },

  moveAnnotation(id, weekStart, beforeId) {
    const doc = get().doc;
    if (!doc) return;
    const normalizedWeekStart = mondayOfWeek(weekStart);
    const annotation = doc.annotations.find((item) => item.id === id);
    if (!annotation || (annotation.weekStart === normalizedWeekStart && !beforeId)) return;
    if (beforeId === id) return;
    snapshot(get);
    lastAnnotationId = null;
    const now = new Date().toISOString();
    const sourceWeekStart = annotation.weekStart;
    const withoutActive = doc.annotations.filter((item) => item.id !== id);
    const source = annotationsForWeek(withoutActive, sourceWeekStart);
    const target = sourceWeekStart === normalizedWeekStart
      ? source
      : annotationsForWeek(withoutActive, normalizedWeekStart);
    const beforeIndex = beforeId ? target.findIndex((item) => item.id === beforeId) : -1;
    const targetWithActive = [...target];
    targetWithActive.splice(beforeIndex >= 0 ? beforeIndex : targetWithActive.length, 0, {
      ...annotation,
      weekStart: normalizedWeekStart,
      updatedAt: now
    });
    const sourceRanks = new Map(source.map((item, order) => [item.id, order]));
    const targetRanks = new Map(targetWithActive.map((item, order) => [item.id, order]));
    set({
      doc: {
        ...doc,
        annotations: doc.annotations.map((item) => {
          if (targetRanks.has(item.id)) {
            return {
              ...item,
              weekStart: normalizedWeekStart,
              order: targetRanks.get(item.id) ?? item.order,
              updatedAt: item.id === id ? now : item.updatedAt
            };
          }
          if (sourceWeekStart !== normalizedWeekStart && sourceRanks.has(item.id)) {
            return { ...item, order: sourceRanks.get(item.id) ?? item.order };
          }
          return item;
        })
      }
    });
    debouncedSave(get);
  },

  reorderAnnotations(weekStart, annotationIds) {
    const doc = get().doc;
    if (!doc) return;
    const normalizedWeekStart = mondayOfWeek(weekStart);
    const known = new Set(annotationsForWeek(doc.annotations, normalizedWeekStart).map((item) => item.id));
    if (annotationIds.length !== known.size || annotationIds.some((id) => !known.has(id))) return;
    snapshot(get);
    lastAnnotationId = null;
    const ranks = new Map(annotationIds.map((id, order) => [id, order]));
    set({ doc: { ...doc, annotations: doc.annotations.map((item) => item.weekStart === normalizedWeekStart ? { ...item, order: ranks.get(item.id) ?? item.order, updatedAt: new Date().toISOString() } : item) } });
    debouncedSave(get);
  },

  updateSchoolyear(patch) {
    const doc = get().doc;
    if (!doc) return false;
    const schoolyear = { ...doc.schoolyear, ...patch, updatedAt: new Date().toISOString() };
    if (!accept(SchoolyearSchema, schoolyear, 'schoolyear')) return false;
    set({ doc: { ...doc, schoolyear } });
    debouncedSave(get);
    return true;
  },

  updateCategories(categories) {
    const doc = get().doc;
    if (!doc || !accept(CategorySchema.array(), categories, 'categories')) return false;
    set({ doc: { ...doc, categories } });
    debouncedSave(get);
    return true;
  },

  updateGroups(availableGroups) {
    const doc = get().doc;
    if (!doc) return;
    set({ doc: { ...doc, availableGroups } });
    debouncedSave(get);
  },

  reassignCategory(fromId, toId) {
    const doc = get().doc;
    if (!doc || fromId === toId) return;
    replacedCategories.set(fromId, toId);
    set({
      doc: {
        ...doc,
        events: doc.events.map((e) =>
          e.categoryId === fromId ? { ...e, categoryId: toId } : e
        ),
        templates: doc.templates.map((t) =>
          t.categoryId === fromId ? { ...t, categoryId: toId } : t
        )
      }
    });
    debouncedSave(get);
  },

  updateMeta(patch) {
    const doc = get().doc;
    if (!doc) return false;
    const meta = { ...doc.meta, ...patch };
    if (!accept(PlannerDocumentSchema.shape.meta, meta, 'meta')) return false;
    set({ doc: { ...doc, meta } });
    debouncedSave(get);
    return true;
  },

  ignoreConflict(key) {
    const doc = get().doc;
    if (!doc || doc.ignoredConflicts.includes(key)) return;
    set({ doc: { ...doc, ignoredConflicts: [...doc.ignoredConflicts, key] } });
    debouncedSave(get);
  },

  unignoreConflict(key) {
    const doc = get().doc;
    if (!doc) return;
    set({ doc: { ...doc, ignoredConflicts: doc.ignoredConflicts.filter((k) => k !== key) } });
    debouncedSave(get);
  },

  addTemplate(t) {
    const doc = get().doc;
    if (!doc || !accept(EventTemplateSchema, t, 'templates')) return false;
    set({ doc: { ...doc, templates: [...doc.templates, t] } });
    debouncedSave(get);
    return true;
  },

  updateTemplate(id, patch) {
    const doc = get().doc;
    const current = doc?.templates.find((t) => t.id === id);
    if (!doc || !current) return false;
    const next = { ...current, ...patch };
    if (!accept(EventTemplateSchema, next, 'templates')) return false;
    set({ doc: { ...doc, templates: doc.templates.map((t) => (t.id === id ? next : t)) } });
    debouncedSave(get);
    return true;
  },

  deleteTemplate(id) {
    const doc = get().doc;
    if (!doc) return;
    set({ doc: { ...doc, templates: doc.templates.filter((t) => t.id !== id) } });
    debouncedSave(get);
  },

  undo() {
    const doc = get().doc;
    if (!doc) return;
    const prev = useHistoryStore.getState().undo(doc);
    if (prev) {
      set({ doc: restoreContent(doc, prev) });
      lastAnnotationId = null;
      debouncedSave(get);
    }
  },

  redo() {
    const doc = get().doc;
    if (!doc) return;
    const next = useHistoryStore.getState().redo(doc);
    if (next) {
      set({ doc: restoreContent(doc, next) });
      lastAnnotationId = null;
      debouncedSave(get);
    }
  }
}));
