import { storage } from '@/lib/storage';
import { downloadJson, downloadText } from '@/lib/download';
import { flushPendingSave, usePlannerStore } from './planner';
import { findClash } from './planner-save';
import type { WpPlanLink } from '@/lib/wp-sync-config';
import type { UUID } from '@/types';

/** The plan on this device that taking a server state would replace. */
export interface LocalCopy {
  id: UUID;
  /** Null if the stored plan cannot be read. */
  name: string | null;
  lastSaved: string;
  /** Exactly what storage held when the user was asked. */
  text: string;
}

function openDoc(id: UUID) {
  const { doc } = usePlannerStore.getState();
  return doc?.schoolyear.id === id ? doc : null;
}

export function readLocalCopy(id: UUID): LocalCopy | undefined {
  if (openDoc(id)) flushPendingSave();
  const text = storage.getRawDoc(id);
  if (text === null) return undefined;
  let name: unknown;
  try {
    name = (JSON.parse(text) as { meta?: { name?: unknown } } | null)?.meta?.name;
  } catch {
    /* unreadable: no name */
  }
  return { id, name: typeof name === 'string' && name ? name : null, lastSaved: storage.readLastSaved(id) ?? '', text };
}

/** Does the stored plan hold anything WordPress never got (as far as this device knows)? */
export function isUnsent(lastSaved: string, link: WpPlanLink | undefined): boolean {
  return !link?.syncedLastSaved || lastSaved !== link.syncedLastSaved;
}

/** Another tab stored or deleted this plan, and the user has not decided yet which state counts. */
export function hasOtherTabState(id: UUID): boolean {
  if (!openDoc(id)) return false;
  flushPendingSave();
  const clash = findClash(id);
  if (!clash) return false;
  usePlannerStore.getState().reportProblem(clash);
  return true;
}

/** The state on screen if the plan is open, otherwise the stored one, readable or not. */
export function downloadLocalPlan(id: UUID): void {
  const doc = openDoc(id);
  const text = storage.getRawDoc(id);
  if (doc) downloadJson(doc);
  else if (text !== null) downloadText(text, `curriculr-plan-${id}.json`);
}
