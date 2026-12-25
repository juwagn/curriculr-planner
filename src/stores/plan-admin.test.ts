import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLocalData, deletePlan, summarizeLocalData } from './plan-admin';
import { useAuthStore } from './auth';
import { usePlannerStore } from './planner';
import { useWpSyncStore } from './wpSync';
import { createDemoDoc } from '@/lib/demo';
import { storage } from '@/lib/storage';
import type { WpPlanLink } from '@/lib/wp-sync-config';
import type { PlannerDocument } from '@/types';

const T0 = '2026-11-10T10:00:00.000Z';
function plan(id: string, name: string): PlannerDocument {
  const doc = createDemoDoc();
  return { ...doc, schoolyear: { ...doc.schoolyear, id }, meta: { name, lastSaved: T0 } };
}
const link: WpPlanLink = {
  schoolyearKey: 'sj', schoolyearLabel: 'x', stage: 'entwurf', knownVersion: 1, syncedLastSaved: T0,
  provisionedCalendars: [{ group: null, label: 'Alle', feedUrl: 'https://wp.test/geheim.ics' }],
};
const fetchMock = vi.fn().mockResolvedValue({ ok: true });

beforeEach(async () => {
  vi.stubGlobal('fetch', fetchMock);
  localStorage.clear();
  sessionStorage.clear();
  usePlannerStore.getState().setDoc(null);
  await storage.saveDoc(plan('a', 'Gesendet'));
  await storage.saveDoc(plan('b', 'Nur hier'));
  useWpSyncStore.getState().setConfig({ enabled: true, baseUrl: 'https://wp.test', links: { a: link, b: { ...link, syncedLastSaved: undefined } } });
});

describe('deletePlan', () => {
  it('removes link and calendar links and closes the open plan without storing it again', async () => {
    const doc = await storage.loadDoc('a');
    usePlannerStore.getState().setDoc(doc);
    usePlannerStore.getState().updateMeta({ name: 'Ungespeichert' });
    await deletePlan('a');
    expect(usePlannerStore.getState().doc).toBeNull();
    expect(storage.getRawDoc('a')).toBeNull();
    expect(localStorage.getItem('curriculr-planner:wp-sync')).not.toContain('"a"');
    expect(Object.keys(useWpSyncStore.getState().config.links)).toEqual(['b']);
  });

  it('leaves another open plan alone', async () => {
    usePlannerStore.getState().setDoc(await storage.loadDoc('b'));
    await deletePlan('a');
    expect(usePlannerStore.getState().doc?.schoolyear.id).toBe('b');
  });
});

describe('clear all local data', () => {
  it('names the plans WordPress does not have', async () => {
    localStorage.setItem('curriculr-planner:doc:c', '{"x');
    localStorage.setItem('curriculr-planner:docs', '["a","b","c"]');
    expect(await summarizeLocalData()).toEqual({
      planCount: 3, unsent: [{ id: 'b', name: 'Nur hier' }, { id: 'c', name: 'Nicht lesbarer Plan' }],
    });
  });

  it('counts changes that were not stored yet as unsent', async () => {
    usePlannerStore.getState().setDoc(await storage.loadDoc('a'));
    usePlannerStore.getState().updateMeta({ name: 'Eben geändert' });
    expect((await summarizeLocalData()).unsent.map((p) => p.name)).toContain('Eben geändert');
  });

  it('removes every key of the app and the session, but nothing of others', async () => {
    localStorage.setItem('fremd', '1');
    sessionStorage.setItem('curriculr-planner:login-verifier', 'v');
    useAuthStore.getState().setToken('tok', { sub: 'u', name: 'N', groups: [], iat: 1, exp: 9999999999 }, 'https://wp.test');
    usePlannerStore.getState().setDoc(await storage.loadDoc('a'));
    usePlannerStore.getState().updateMeta({ name: 'Geändert' });
    clearLocalData();
    expect(Object.keys(localStorage)).toEqual(['fremd']);
    expect(Object.keys(sessionStorage)).toEqual([]);
    expect(usePlannerStore.getState().doc).toBeNull();
    expect(useAuthStore.getState().token).toBeNull();
    expect(useWpSyncStore.getState().config).toEqual({ enabled: false, baseUrl: '', links: {} });
    await new Promise((r) => setTimeout(r, 400)); // the pending save must not bring the plan back
    expect(Object.keys(localStorage)).toEqual(['fremd']);
    expect(fetchMock).toHaveBeenCalledWith('https://wp.test/wp-json/curriculr/v1/auth/logout', expect.anything());
  });
});
