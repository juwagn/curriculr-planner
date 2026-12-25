import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { storage } from '@/lib/storage';
import type { PlanEvent, PlannerDocument } from '@/types';
import { createEmptyDoc, flushPendingSave, hasUnsafeLocalState, hasUnsavedChanges, usePlannerStore } from './planner';
import { closeDeletedPlan, installPersistenceGuards, loadStoredState } from './planner-tabs';
import { useHistoryStore } from './history';
import { useUiStore } from './ui';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }));

const store = () => usePlannerStore.getState();
const key = (d: PlannerDocument) => `curriculr-planner:doc:${d.schoolyear.id}`;
const stored = (d: PlannerDocument): PlannerDocument => JSON.parse(localStorage.getItem(key(d))!);
let removeGuards: () => void;

function makeDoc(name = 'Plan'): PlannerDocument {
  const doc = createEmptyDoc(name, '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
  doc.schoolyear.quarterBoundaries = ['2026-10-30', '2027-01-29', '2027-04-09'];
  return doc;
}
function open(doc = makeDoc()): PlannerDocument {
  storage.saveDocSync(doc);
  store().setDoc(doc);
  return doc;
}
const event = (doc: PlannerDocument, id: string): PlanEvent => ({
  id, title: id, start: '2026-09-15', end: '2026-09-15', allDay: true, categoryId: doc.categories[0].id, groups: []
});
/** What another tab does: write its own state and let this tab hear about it. */
function otherTabWrites(doc: PlannerDocument, lastSaved: string, notify = true) {
  localStorage.setItem(key(doc), JSON.stringify({ ...stored(doc), meta: { ...doc.meta, name: 'Anderer Tab', lastSaved } }));
  if (notify) window.dispatchEvent(new StorageEvent('storage', { key: key(doc) }));
}
function otherTabDeletes(doc: PlannerDocument, notify = true) {
  localStorage.removeItem(key(doc));
  if (notify) window.dispatchEvent(new StorageEvent('storage', { key: key(doc) }));
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-09-01T08:00:00Z') });
  localStorage.clear();
  store().setDoc(null);
  vi.clearAllMocks();
  useUiStore.setState({ settingsModalOpen: false });
  removeGuards = installPersistenceGuards();
});
afterEach(() => {
  removeGuards();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('debounced save', () => {
  it('writes after the delay and reports unsaved changes until then', () => {
    const doc = open();
    store().addEvent(event(doc, 'e1'));
    expect(hasUnsavedChanges()).toBe(true);
    expect(store().savingState).toBe('saving');
    vi.advanceTimersByTime(300);
    expect(hasUnsavedChanges()).toBe(false);
    expect(store().savingState).toBe('saved');
    expect(stored(doc).events).toHaveLength(1);
  });

  it.each(['pagehide', 'beforeunload'])('writes at once on %s', (type) => {
    const doc = open();
    store().addEvent(event(doc, 'e1'));
    const e = new Event(type, { cancelable: true });
    window.dispatchEvent(e);
    expect(stored(doc).events).toHaveLength(1);
    expect(e.defaultPrevented).toBe(false);
  });

  it('writes at once when the tab goes to the background', () => {
    const doc = open();
    store().addEvent(event(doc, 'e1'));
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(stored(doc).events).toHaveLength(1);
  });

  it('saves the old plan under its own id before another one takes over', () => {
    const a = open(makeDoc('A'));
    store().addEvent(event(a, 'e1'));
    const b = open(makeDoc('B'));
    vi.advanceTimersByTime(1000);
    expect(stored(a).events).toHaveLength(1);
    expect(stored(b)).toEqual(b);
  });

  it('drops the pending write when the same plan is replaced (server state)', () => {
    const doc = open();
    store().addEvent(event(doc, 'e1'));
    const server = { ...doc, meta: { ...doc.meta, name: 'Server', lastSaved: '2026-01-01T00:00:00.000Z' } };
    storage.saveDocSync(server);
    store().setDoc(server);
    vi.advanceTimersByTime(1000);
    expect(stored(doc)).toEqual(server);
    store().addEvent(event(doc, 'e2'));
    vi.advanceTimersByTime(300);
    expect(store().saveProblem).toBeNull();
    expect(stored(doc).events.map((e) => e.id)).toEqual(['e2']);
  });

  it('offers a backup if the old plan cannot be saved on switching', () => {
    const a = open(makeDoc('A'));
    store().addEvent(event(a, 'e1'));
    otherTabWrites(a, '2026-09-02T00:00:00.000Z', false);
    open(makeDoc('B'));
    expect(vi.mocked(toast.error).mock.calls[0][0]).toMatch(/Änderungen am Plan „A“/);
  });
});

describe('failed saves', () => {
  it('names a full storage, warns on leaving and recovers', async () => {
    const doc = open();
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    store().addEvent(event(doc, 'e1'));
    vi.advanceTimersByTime(300);
    expect(store()).toMatchObject({ savingState: 'error', saveProblem: { kind: 'quota' } });
    const leave = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leave);
    expect(leave.defaultPrevented).toBe(true);
    setItem.mockRestore();
    await store().saveDoc();
    expect(store()).toMatchObject({ savingState: 'saved', saveProblem: null });
    expect(stored(doc).events).toHaveLength(1);
  });

  it('names the field of an invalid document', () => {
    const doc = open();
    usePlannerStore.setState({ doc: { ...doc, meta: { ...doc.meta, name: '' } } });
    void store().saveDoc();
    expect(store().saveProblem).toEqual({ kind: 'invalid', detail: 'Plan, Feld „Name“ fehlt oder ist ungültig.' });
  });
});

describe('two tabs', () => {
  it('takes over the other state if nothing is unsaved here', async () => {
    const doc = open();
    store().addEvent(event(doc, 'e1'));
    vi.advanceTimersByTime(300);
    otherTabWrites(doc, '2026-09-02T00:00:00.000Z');
    await vi.waitFor(() => expect(store().doc?.meta.name).toBe('Anderer Tab'));
    expect(useHistoryStore.getState().canUndo()).toBe(false);
    expect(store().saveProblem).toBeNull();
  });

  it('does not overwrite the other state with unsaved changes', () => {
    const doc = open();
    store().addEvent(event(doc, 'e1'));
    otherTabWrites(doc, '2026-09-02T00:00:00.000Z', false);
    vi.advanceTimersByTime(300);
    expect(store().saveProblem).toEqual({ kind: 'changed-elsewhere' });
    expect(stored(doc).meta.name).toBe('Anderer Tab');
    expect(hasUnsavedChanges()).toBe(true);
  });

  it('keep mine / load theirs', async () => {
    const doc = open();
    store().addEvent(event(doc, 'e1'));
    otherTabWrites(doc, '2026-09-02T00:00:00.000Z');
    expect(store().saveProblem).toEqual({ kind: 'changed-elsewhere' });
    store().overwriteStored();
    expect(stored(doc)).toMatchObject({ meta: { name: 'Plan' }, events: [{ id: 'e1' }] });
    expect(stored(doc).meta.lastSaved > '2026-09-02T00:00:00.000Z').toBe(true);
    expect(store().saveProblem).toBeNull();

    store().addEvent(event(doc, 'e2'));
    otherTabWrites(doc, '2026-09-03T00:00:00.000Z');
    await loadStoredState();
    expect(store().doc?.meta.name).toBe('Anderer Tab');
    expect(hasUnsavedChanges()).toBe(false);
  });

  it('notices a change saved within the same millisecond', () => {
    const doc = open();
    store().addEvent(event(doc, 'e1'));
    flushPendingSave();
    const mine = stored(doc).meta.lastSaved;
    // The other tab loaded this state and saves in the very same millisecond.
    store().addEvent(event(doc, 'e2'));
    flushPendingSave();
    expect(stored(doc).meta.lastSaved > mine).toBe(true);
  });

  it('does not load over open settings, whose fields hold the old state', () => {
    const doc = open();
    useUiStore.setState({ settingsModalOpen: true });
    otherTabWrites(doc, '2026-09-02T00:00:00.000Z');
    expect(store().doc?.meta.name).toBe('Plan');
    expect(store().saveProblem).toEqual({ kind: 'changed-elsewhere' });
  });

  it('does not bring back a deleted plan silently', () => {
    const doc = open();
    store().addEvent(event(doc, 'e1'));
    otherTabDeletes(doc, false);
    vi.advanceTimersByTime(300);
    expect(store().saveProblem).toEqual({ kind: 'deleted-elsewhere' });
    expect(localStorage.getItem(key(doc))).toBeNull();
    closeDeletedPlan();
    expect(store().doc).toBeNull();
    expect(localStorage.getItem(key(doc))).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('reports a deletion and can store the plan again', () => {
    const doc = open();
    otherTabDeletes(doc);
    expect(store().saveProblem).toEqual({ kind: 'deleted-elsewhere' });
    store().overwriteStored();
    expect(stored(doc).meta.name).toBe('Plan');
    expect(store().saveProblem).toBeNull();
  });

  it('saves a new plan that was never stored', () => {
    const doc = makeDoc();
    store().setDoc(doc);
    store().addEvent(event(doc, 'e1'));
    expect(flushPendingSave()).toBe(true);
    expect(stored(doc).events).toHaveLength(1);
  });

  it('notices an imported backup that carries the same time stamp', () => {
    const doc = open();
    store().addEvent(event(doc, 'e1'));
    otherTabWrites(doc, doc.meta.lastSaved, false);
    vi.advanceTimersByTime(300);
    expect(store().saveProblem).toEqual({ kind: 'changed-elsewhere' });
    expect(stored(doc).meta.name).toBe('Anderer Tab');
  });

  it('treats a plan deleted elsewhere as unsaved', () => {
    const doc = open();
    otherTabDeletes(doc);
    expect(hasUnsavedChanges()).toBe(true);
    const leave = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leave);
    expect(leave.defaultPrevented).toBe(true);
    open(makeDoc('B'));
    expect(vi.mocked(toast.error).mock.calls[0][0]).toMatch(/Änderungen am Plan „Plan“/);
  });

  it('hasUnsafeLocalState: only if replacing the open plan would lose something', () => {
    const doc = open();
    const id = doc.schoolyear.id;
    expect(hasUnsafeLocalState(id)).toBe(false);
    store().addEvent(event(doc, 'e1'));
    expect(hasUnsafeLocalState(id)).toBe(false);
    expect(stored(doc).events).toHaveLength(1);
    otherTabWrites(doc, '2026-09-02T00:00:00.000Z', false);
    expect(hasUnsafeLocalState(id)).toBe(true);
    expect(hasUnsafeLocalState('anderer')).toBe(false);
    store().overwriteStored();
    expect(hasUnsafeLocalState(id)).toBe(false);
    store().reportProblem({ kind: 'unknown' });
    expect(hasUnsafeLocalState(id)).toBe(true);
  });

  it('ignores writes to other plans', () => {
    const other = makeDoc('B');
    storage.saveDocSync(other);
    const doc = open();
    otherTabWrites(other, '2026-09-02T00:00:00.000Z');
    expect(store().doc).toBe(doc);
  });
});

describe('invalid changes are refused', () => {
  it.each<[string, (doc: PlannerDocument) => boolean]>([
    ['event without date', (d) => store().addEvent({ ...event(d, 'x'), start: '' })],
    ['cleared event title', () => store().updateEvent('e1', { title: '' })],
    ['cleared schoolyear label', () => store().updateSchoolyear({ label: '' })],
    ['unnamed category', (d) => store().updateCategories([{ ...d.categories[0], label: '' }])],
    ['cleared plan name', () => store().updateMeta({ name: '' })],
    ['cleared template name', () => store().updateTemplate('t1', { name: '' })]
  ])('%s', (_, change) => {
    const doc = makeDoc();
    doc.events = [event(doc, 'e1')];
    doc.templates = [{ id: 't1', name: 'T', categoryId: doc.categories[0].id, allDay: true, defaultGroups: [] }];
    open(doc);
    expect(change(doc)).toBe(false);
    expect(store().doc).toBe(doc);
    expect(hasUnsavedChanges()).toBe(false);
    expect(useHistoryStore.getState().canUndo()).toBe(false);
    expect(vi.mocked(toast.error).mock.calls[0][0]).toMatch(/^Änderung nicht übernommen: /);
  });

  it('a stored plan with extreme dates stays editable', () => {
    const doc = makeDoc();
    doc.schoolyear.firstSchoolDay = '0026-08-24';
    open(doc);
    expect(store().addEvent(event(doc, 'e1'))).toBe(true);
    expect(store().updateMeta({ name: 'Neu' })).toBe(true);
    expect(flushPendingSave()).toBe(true);
  });
});

describe('undo keeps settings', () => {
  it('restores events and notes only', () => {
    const doc = open();
    store().addEvent(event(doc, 'e1'));
    store().updateMeta({ name: 'Neuer Name' });
    store().updateGroups(['Neu']);
    store().ignoreConflict('k');
    store().updateSchoolyear({ label: 'Neu' });
    store().undo();
    expect(store().doc).toMatchObject({
      events: [], availableGroups: ['Neu'], ignoredConflicts: ['k'], meta: { name: 'Neuer Name' }, schoolyear: { label: 'Neu' }
    });
    store().redo();
    expect(store().doc?.events).toHaveLength(1);
    expect(store().doc?.meta.name).toBe('Neuer Name');
  });

  it('puts restored events into a category that still exists', () => {
    const doc = makeDoc();
    const [a, b, c, d] = doc.categories;
    doc.events = [{ ...event(doc, 'e1'), categoryId: b.id }, { ...event(doc, 'e2'), categoryId: d.id }];
    open(doc);
    store().deleteEvent('e1');
    store().deleteEvent('e2');
    store().reassignCategory(b.id, c.id);
    store().updateCategories([a, c]);
    store().undo();
    store().undo();
    expect(store().doc?.events.map((e) => e.categoryId)).toEqual([c.id, a.id]);
  });
});
