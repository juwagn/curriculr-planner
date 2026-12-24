import { toast } from 'sonner';
import { usePlannerStore } from '@/stores/planner';
import { useWpSyncStore } from '@/stores/wpSync';
import type { UUID } from '@/types';

/** Loads the current state from WordPress and says how it went. Questions are asked by SyncDialogs. */
export async function pullFromWp(docId: UUID): Promise<void> {
  const result = await useWpSyncStore.getState().pull(docId, usePlannerStore.getState().setDoc);
  const { message, missing } = useWpSyncStore.getState();
  if (result === 'pulled') toast.success('Aktueller Stand von WordPress geladen.');
  else if (result === 'up-to-date') toast.info('Auf WordPress gibt es keine neuere Version.');
  else if (result === 'discarded') toast.info('Der Plan wurde während des Ladens geändert. Bitte laden Sie erneut.');
  else if (result === 'not-found' && !missing) toast.info(message);
  else if (result === 'error') toast.error(message || 'Laden fehlgeschlagen.');
}
