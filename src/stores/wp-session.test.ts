import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { toast } from 'sonner';
import { usePresence } from '@/hooks/usePresence';
import { useWpDocList } from '@/hooks/useWpDocList';
import { createDemoDoc } from '@/lib/demo';
import type { AppTokenClaims } from '@/lib/wp-auth';
import { loadSession, useAuthStore } from './auth';
import { usePlannerStore } from './planner';
import { logoutFromWp, wpAccess } from './wp-session';
import { useWpSyncStore } from './wpSync';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const HOME = 'https://schule.example';
const OTHER = 'https://andere.example';
const claims = (over: Partial<AppTokenClaims> = {}): AppTokenClaims =>
  ({ sub: 'u', name: 'N', groups: [], exp: 9999999999, iat: 1, iss: HOME, aud: 'app', ...over });
const doc = createDemoDoc();
const id = doc.schoolyear.id;
const config = (baseUrl: string) => ({
  enabled: true, baseUrl, links: { [id]: { schoolyearKey: 'sj', schoolyearLabel: 'x', stage: 'entwurf' as const, knownVersion: 1 } },
});
const fetchMock = vi.fn();
const auth = () => useAuthStore.getState();
const urls = () => fetchMock.mock.calls.map(([url]) => String(url));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  fetchMock.mockReset().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
  vi.stubGlobal('fetch', fetchMock);
  useWpSyncStore.setState({ config: config(HOME), syncState: 'idle', message: '', conflict: null, pendingPull: null, missing: null });
  auth().setToken('tok', claims(), HOME);
  usePlannerStore.setState({ doc });
});

async function requestEverything() {
  const sync = useWpSyncStore.getState();
  await sync.send(doc);
  await sync.pull(id, () => {});
  await sync.loadFromWp('sj', 'x', () => {});
  const hooks = [renderHook(() => usePresence(id)), renderHook(() => useWpDocList(true))];
  await act(async () => {});
  hooks.forEach((hook) => hook.unmount());
}

describe('the token belongs to the address of the login', () => {
  it('requests at that address work', async () => {
    await requestEverything();
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(urls().every((u) => u.startsWith(HOME + '/'))).toBe(true);
  });

  it.each<[string, () => unknown]>([
    ['send', () => useWpSyncStore.getState().send(doc)],
    ['pull', () => useWpSyncStore.getState().pull(id, () => {})],
    ['load from the list', () => useWpSyncStore.getState().loadFromWp('sj', 'x', () => {})],
    ['presence', () => renderHook(() => usePresence(id))],
    ['plan list', () => renderHook(() => useWpDocList(true))],
  ])('nothing is sent to another address, however it got into the settings: %s', async (_, run) => {
    useWpSyncStore.setState({ config: config(OTHER) });
    await act(async () => { await run(); });
    expect(urls()).toEqual([`${HOME}/wp-json/curriculr/v1/auth/logout`]);
    expect(auth().token).toBeNull();
  });

  it('wpAccess refuses without an address in the session', () => {
    useAuthStore.setState({ baseUrl: null });
    expect(wpAccess(config(HOME)).ok).toBe(false);
  });

  it('an expired token is not sent, the session ends', async () => {
    useAuthStore.setState({ claims: claims({ exp: 1 }) });
    await requestEverything();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(auth().status).toBe('unauthenticated');
  });
});

describe('changing the address', () => {
  it('logs out at the old address and says so', () => {
    useWpSyncStore.getState().setConfig(config(OTHER));
    expect(auth().token).toBeNull();
    expect(urls()).toEqual([`${HOME}/wp-json/curriculr/v1/auth/logout`]);
    expect(toast.info).toHaveBeenCalledWith(expect.stringMatching(/Adresse.*geändert.*abgemeldet/), expect.anything());
  });

  it('another spelling of the same address changes nothing', () => {
    useWpSyncStore.getState().setConfig(config('Schule.Example/'));
    expect(auth().token).toBe('tok');
  });

  it('counts for a change in another tab as well', () => {
    localStorage.setItem('curriculr-planner:wp-sync', JSON.stringify(config(OTHER)));
    window.dispatchEvent(new StorageEvent('storage', { key: 'curriculr-planner:wp-sync' }));
    expect(auth().token).toBeNull();
    expect(urls()).toEqual([`${HOME}/wp-json/curriculr/v1/auth/logout`]);
  });
});

describe('logoutFromWp', () => {
  it('goes to the address of the login, not to the one in the settings', () => {
    useWpSyncStore.setState({ config: config(OTHER) });
    logoutFromWp();
    expect(urls()).toEqual([`${HOME}/wp-json/curriculr/v1/auth/logout`]);
    expect(auth().token).toBeNull();
  });
});

describe('loadSession', () => {
  const KEY = 'curriculr-auth-session';
  it('returns what was stored', () => expect(loadSession()).toEqual({ token: 'tok', claims: claims(), baseUrl: HOME }));

  it.each([
    ['no address', { token: 'tok', claims: claims() }],
    ['expired', { token: 'tok', claims: claims({ exp: 1 }), baseUrl: HOME }],
    ['claims without expiry', { token: 'tok', claims: { ...claims(), exp: undefined }, baseUrl: HOME }],
    ['groups that are no list', { token: 'tok', claims: { ...claims(), groups: 'x' }, baseUrl: HOME }],
    ['not an object', 7],
  ])('drops a stored session: %s', (_, stored) => {
    sessionStorage.setItem(KEY, JSON.stringify(stored));
    expect(loadSession()).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });
});
