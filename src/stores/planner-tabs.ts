import { toast } from 'sonner';
import { docIdFromKey, storage } from '@/lib/storage';
import { flushPendingSave, hasUnsavedChanges, usePlannerStore } from './planner';
import { findClash, markInSync } from './planner-save';
import { useUiStore } from './ui';

/** Shows the state storage holds now and drops whatever this tab had. */
export async function loadStoredState(): Promise<boolean> {
  const id = usePlannerStore.getState().doc?.schoolyear.id;
  if (!id) return false;
  try {
    const doc = await storage.loadDoc(id);
    usePlannerStore.getState().setDoc(doc);
    return true;
  } catch {
    toast.error('Der Stand aus dem anderen Tab lässt sich nicht lesen. Ihr Stand bleibt geöffnet.');
    return false;
  }
}

/** Accepts that the plan was deleted elsewhere: closes it without saving it again. */
export function closeDeletedPlan() {
  markInSync(null);
  usePlannerStore.getState().setDoc(null);
}

async function onStorage(e: StorageEvent) {
  const { doc, reportProblem } = usePlannerStore.getState();
  // key === null: the whole storage was cleared.
  if (!doc || (e.key !== null && docIdFromKey(e.key) !== doc.schoolyear.id)) return;
  const clash = findClash(doc.schoolyear.id);
  if (!clash) return;
  // The settings work on copies of the old state; saving them would undo the other tab's change.
  const formAtRisk = useUiStore.getState().settingsModalOpen;
  if (clash.kind === 'deleted-elsewhere' || hasUnsavedChanges() || formAtRisk) {
    reportProblem(clash);
  } else if (await loadStoredState()) {
    toast.info('Der Plan wurde in einem anderen Tab geändert. Der neue Stand ist geladen.', { id: 'other-tab' });
  } else {
    reportProblem(clash);
  }
}

function onHide() {
  if (document.visibilityState === 'hidden') flushPendingSave();
}

function onBeforeUnload(e: BeforeUnloadEvent) {
  if (!flushPendingSave()) e.preventDefault();
}

/** Keeps the open plan safe when the page closes or another tab writes. Returns the cleanup. */
export function installPersistenceGuards(): () => void {
  const listener = (e: StorageEvent) => void onStorage(e);
  window.addEventListener('storage', listener);
  window.addEventListener('pagehide', flushPendingSave);
  window.addEventListener('beforeunload', onBeforeUnload);
  document.addEventListener('visibilitychange', onHide);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener('pagehide', flushPendingSave);
    window.removeEventListener('beforeunload', onBeforeUnload);
    document.removeEventListener('visibilitychange', onHide);
  };
}
