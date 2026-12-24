import { storage } from '@/lib/storage';
import { iservLogout } from '@/lib/wp-auth-actions';
import { loadWpConfig } from '@/lib/wp-sync-config';
import { useAuthStore } from './auth';
import { hasUnsafeLocalState, usePlannerStore } from './planner';
import { closeDeletedPlan } from './planner-tabs';
import { isUnsent } from './wp-local-copy';
import { useWpSyncStore } from './wpSync';
import type { UUID } from '@/types';

const PREFIX = 'curriculr-planner:';

const isOpen = (id: UUID) => usePlannerStore.getState().doc?.schoolyear.id === id;

/** Deletes a plan on this device with its WordPress link and calendar links. WordPress keeps its copy. */
export async function deletePlan(id: UUID): Promise<void> {
  await storage.deleteDoc(id);
  if (isOpen(id)) closeDeletedPlan();
  useWpSyncStore.getState().removeLink(id);
}

export interface LocalDataSummary {
  /** Everything stored here, readable or not. */
  planCount: number;
  /** Plans whose current state is not on WordPress as far as this device knows. */
  unsent: { id: UUID; name: string }[];
}

export async function summarizeLocalData(): Promise<LocalDataSummary> {
  // First: this stores pending changes, which changes the list below.
  const openId = usePlannerStore.getState().doc?.schoolyear.id;
  const openUnsafe = openId !== undefined && hasUnsafeLocalState(openId);
  const [docs, unreadable] = await Promise.all([storage.listDocs(), storage.listUnreadableDocs()]);
  const { links } = useWpSyncStore.getState().config;
  return {
    planCount: docs.length + unreadable.length,
    unsent: [
      ...docs
        .filter((d) => (openUnsafe && d.id === openId) || isUnsent(d.lastSaved, links[d.id]))
        .map(({ id, name }) => ({ id, name })),
      ...unreadable.map(({ id, name }) => ({ id, name: name ?? 'Nicht lesbarer Plan' })),
    ],
  };
}

function removeKeys(area: Storage): void {
  for (const key of Object.keys(area)) if (key.startsWith(PREFIX)) area.removeItem(key);
}

/** For shared computers: removes every trace of the app from this browser and logs out. */
export function clearLocalData(): void {
  const { token } = useAuthStore.getState();
  const { baseUrl } = useWpSyncStore.getState().config;
  closeDeletedPlan();
  removeKeys(localStorage);
  useAuthStore.getState().logout();
  removeKeys(sessionStorage);
  useWpSyncStore.setState({
    config: loadWpConfig(), syncState: 'idle', message: '', conflict: null, pendingPull: null, missing: null,
  });
  if (token && baseUrl) void iservLogout(baseUrl, token);
}
