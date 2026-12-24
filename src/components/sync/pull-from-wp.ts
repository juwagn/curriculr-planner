import { toast } from 'sonner';
import { usePlannerStore } from '@/stores/planner';
import { useWpSyncStore } from '@/stores/wpSync';
import { FORBIDDEN, SESSION_EXPIRED } from '@/lib/wp-messages';
import type { LatestRevision } from '@/lib/wp-sync';
import type { UUID } from '@/types';

/** The same refusal can come from several requests at once; it is shown once. */
export function toastSyncError(message: string): void {
  const id = message === SESSION_EXPIRED ? 'wp-session' : message === FORBIDDEN ? 'wp-forbidden' : undefined;
  toast.error(message, { id });
}

/** Loads the current state from WordPress and says how it went. Questions are asked by SyncDialogs. `latest`: who saved, if known. */
export async function pullFromWp(docId: UUID, latest?: LatestRevision | null): Promise<void> {
  const result = await useWpSyncStore.getState().pull(docId, usePlannerStore.getState().setDoc);
  const { message, missing, conflict } = useWpSyncStore.getState();
  if (result === 'conflict' && conflict && latest?.authorName && latest.version === conflict.serverVersion) {
    useWpSyncStore.setState({ conflict: { ...conflict, authorName: latest.authorName, savedAt: latest.savedAt } });
  }
  if (result === 'pulled') toast.success('Aktueller Stand von WordPress geladen.');
  else if (result === 'up-to-date') toast.info('Auf WordPress gibt es keine neuere Version.');
  else if (result === 'discarded') toast.info(message);
  else if (result === 'not-found' && !missing) toast.info(message);
  else if (result === 'error') toastSyncError(message || 'Laden fehlgeschlagen.');
}
