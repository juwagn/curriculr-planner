import { storage } from '@/lib/storage';
import type { PlannerDocument, UUID } from '@/types';

/**
 * Writes the open plan to browser storage without ever overwriting a state this tab has
 * not seen. Everything here is synchronous, so it also works while the page is closing.
 */
export type SaveProblem =
  | { kind: 'changed-elsewhere' }
  | { kind: 'deleted-elsewhere' }
  | { kind: 'quota' }
  | { kind: 'invalid'; detail: string }
  | { kind: 'unknown' };

export type SaveResult = { ok: true; doc: PlannerDocument } | { ok: false; problem: SaveProblem };

const SAVE_DELAY_MS = 300;

/** The stored state this tab last loaded or wrote; `lastSaved` is null for a plan never stored yet. */
let known: { id: UUID; lastSaved: string | null } | null = null;
let dirty = false;
let timer: ReturnType<typeof setTimeout> | null = null;

function clearTimer() {
  if (timer) clearTimeout(timer);
  timer = null;
}

/** `doc` is now what storage holds (or a new plan it does not hold yet); pending writes of the previous state are dropped. */
export function markInSync(doc: PlannerDocument | null) {
  clearTimer();
  dirty = false;
  if (!doc) {
    known = null;
    return;
  }
  const id = doc.schoolyear.id;
  known = { id, lastSaved: storage.readLastSaved(id) === null ? null : doc.meta.lastSaved };
}

export function isDirty(): boolean {
  return dirty;
}

export function scheduleSave(save: () => void) {
  dirty = true;
  clearTimer();
  timer = setTimeout(save, SAVE_DELAY_MS);
}

/** Has storage moved on since this tab last looked? */
export function findClash(id: UUID): SaveProblem | null {
  if (known?.id !== id) return null;
  const stored = storage.readLastSaved(id);
  if (stored === known.lastSaved) return null;
  return { kind: stored === null ? 'deleted-elsewhere' : 'changed-elsewhere' };
}

/**
 * Strictly later than the state it replaces. Otherwise two tabs saving within the same
 * millisecond would carry the same stamp and miss each other's change.
 */
function nextStamp(previous: string): string {
  const before = Date.parse(previous);
  const now = Date.now();
  return new Date(before >= now ? before + 1 : now).toISOString();
}

function problemOf(err: unknown): SaveProblem {
  const name = err instanceof Error || err instanceof DOMException ? err.name : '';
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') return { kind: 'quota' };
  if (name === 'InvalidDocError') return { kind: 'invalid', detail: (err as Error).message };
  return { kind: 'unknown' };
}

/** `force` writes even if another tab changed or deleted the stored plan. */
export function writeDoc(doc: PlannerDocument, force = false): SaveResult {
  clearTimer();
  const id = doc.schoolyear.id;
  try {
    const clash = force ? null : findClash(id);
    if (clash) return { ok: false, problem: clash };
    const previous = (force && storage.readLastSaved(id)) || doc.meta.lastSaved;
    const stamped = { ...doc, meta: { ...doc.meta, lastSaved: nextStamp(previous) } };
    storage.saveDocSync(stamped);
    markInSync(stamped);
    return { ok: true, doc: stamped };
  } catch (err) {
    return { ok: false, problem: problemOf(err) };
  }
}
