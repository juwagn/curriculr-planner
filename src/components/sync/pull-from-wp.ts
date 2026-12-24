import { toast } from 'sonner';
import { usePlannerStore } from '@/stores/planner';
import { useWpSyncStore } from '@/stores/wpSync';
import type { LatestRevision } from '@/lib/wp-sync';
import type { UUID } from '@/types';

/** Loads the current state from WordPress and says how it went. Questions are asked by SyncDialogs. `latest`: who saved, if known. */
export async function pullFromWp(docId: UUID, latest?: LatestRevision | null): Promise<void> {
  const result = await useWpSyncStore.getState().pull(docId, usePlannerStore.getState().setDoc);
  const { message, missing, conflict } = useWpSyncStore.getState();
  if (result === 'conflict' && conflict && latest?.authorName && latest.version === conflict.serverVersion) {
    useWpSyncStore.setState({ conflict: { ...conflict, authorName: latest.authorName, savedAt: latest.savedAt } });
  }
  if (result === 'pulled') toast.success('Aktueller Stand von WordPress geladen.');
  else if (result === 'up-to-date') toast.info('Auf WordPress gibt es keine neuere Version.');
  else if (result === 'discarded') toast.info('Der Plan wurde während des Ladens geändert. Bitte laden Sie erneut.');
  else if (result === 'not-found' && !missing) toast.info(message);
  else if (result === 'error') toast.error(message || 'Laden fehlgeschlagen.');
}
