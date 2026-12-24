import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useWpSyncStore } from './wpSync';
import { useAuthStore } from './auth';
import { usePlannerStore } from './planner';
import { clearLocalData } from './plan-admin';
import { createEmptyDoc } from '@/lib/empty-doc';
import { storage } from '@/lib/storage';
import { loadWpConfig, type WpPlanLink } from '@/lib/wp-sync-config';
import type { PlannerDocument } from '@/types';

vi.mock('@/lib/wp-sync', () => ({ pushDoc: vi.fn(), fetchDoc: vi.fn() }));
import { fetchDoc, pushDoc } from '@/lib/wp-sync';
const mockFetch = vi.mocked(fetchDoc);
const mockPush = vi.mocked(pushDoc);

const T0 = '2026-11-10T10:00:00.000Z';
const T1 = '2026-11-11T08:00:00.000Z';

function plan(id: string, name: string, lastSaved = T0): PlannerDocument {
  const doc = createEmptyDoc(name, '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
  return { ...doc, schoolyear: { ...doc.schoolyear, id, quarterBoundaries: ['2026-10-31', '2027-01-31', '2027-04-15'] }, meta: { ...doc.meta, name, lastSaved } };
}
function link(over: Partial<WpPlanLink> = {}): WpPlanLink {
  return { schoolyearKey: 'sj_2026_27', schoolyearLabel: '2026/27', stage: 'entwurf', knownVersion: 3, syncedLastSaved: T0, ...over };
}
const sync = () => useWpSyncStore.getState();
const setDoc = (doc: PlannerDocument) => usePlannerStore.getState().setDoc(doc);
const setLinks = (links: Record<string, WpPlanLink>) =>
  sync().setConfig({ enabled: true, baseUrl: 'https://wp.test', links });
const storedName = async (id: string) => (await storage.loadDoc(id)).meta.name;
/** Stores the plan and opens it, as the app does. */
async function open(doc: PlannerDocument) {
  await storage.saveDoc(doc);
  setDoc(doc);
}

beforeEach(() => {
  vi.restoreAllMocks();
  mockFetch.mockReset();
  mockPush.mockReset();
  localStorage.clear();
  usePlannerStore.getState().setDoc(null);
  useWpSyncStore.setState({ syncState: 'idle', message: '', conflict: null, pendingPull: null, missing: null });
  useAuthStore.setState({ status: 'authenticated', token: 'tok', claims: { sub: 'u', name: 'N', groups: [], exp: 9999999999 }, expiresAt: 9999999999, baseUrl: 'https://wp.test' });
  setLinks({ a: link() });
});

describe('loadFromWp() and a local plan with the same id', () => {
  const load = () => sync().loadFromWp('sj_2026_27', 'Server', setDoc);
  beforeEach(() => mockFetch.mockResolvedValue({ exists: true, doc: plan('a', 'Server', T1), version: 4, stage: 'genehmigt' }));

  it.each([
    ['unsent changes', link({ syncedLastSaved: '2026-11-09T00:00:00.000Z' })],
    ['no baseline', link({ syncedLastSaved: undefined })],
    ['no link at all', null],
    ['a newer version already seen', link({ knownVersion: 9 })],
  ])('asks before replacing it: %s', async (_, l) => {
    await storage.saveDoc(plan('a', 'Mein Stand'));
    setLinks(l ? { a: l } : {});
    expect(await load()).toBe('conflict');
    expect(await storedName('a')).toBe('Mein Stand');
    expect(sync().conflict).toMatchObject({ replaced: { id: 'a', name: 'Mein Stand' }, load: { sj: 'sj_2026_27' } });
    sync().clearConflict();
    expect(await storedName('a')).toBe('Mein Stand');
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('asks before replacing a plan that cannot be read', async () => {
    localStorage.setItem('curriculr-planner:doc:a', '{"x');
    expect(await load()).toBe('conflict');
    expect(storage.getRawDoc('a')).toBe('{"x');
  });

  it('takes the server state after consent and keeps the calendar links', async () => {
    await storage.saveDoc(plan('a', 'Mein Stand'));
    setLinks({ a: link({ syncedLastSaved: undefined, feedUrl: 'https://wp.test/f.ics', calendarGroups: ['Eltern'] }) });
    await load();
    expect(await sync().acceptServer(setDoc)).toBe(true);
    expect(usePlannerStore.getState().doc?.meta.name).toBe('Server');
    expect(await storage.getActiveDoc()).toBe('a');
    expect(sync().config.links.a).toMatchObject({ knownVersion: 4, stage: 'genehmigt', syncedLastSaved: T1, calendarGroups: ['Eltern'] });
  });

  it('asks when the open plan has a state from another tab', async () => {
    await open(plan('a', 'Offen'));
    localStorage.setItem('curriculr-planner:doc:a', JSON.stringify(plan('a', 'Anderer Tab')));
    expect(await load()).toBe('conflict');
    expect(await sync().acceptServer(setDoc)).toBe(false);
    expect(await storedName('a')).toBe('Anderer Tab');
    expect(usePlannerStore.getState().doc?.meta.name).toBe('Offen');
    expect(usePlannerStore.getState().saveProblem).toEqual({ kind: 'changed-elsewhere' });
  });

  it('loads without asking when nothing would be lost', async () => {
    await storage.saveDoc(plan('a', 'Gesendet'));
    expect(await load()).toBe('loaded');
    expect(await storedName('a')).toBe('Server');
  });

  it('reports a full browser storage instead of throwing', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('voll', 'QuotaExceededError'); });
    expect(await load()).toBe('error');
    expect(sync()).toMatchObject({ syncState: 'error', message: expect.stringMatching(/Speicher dieses Browsers ist voll/) });
  });
});

describe('pull() and unsaved local changes', () => {
  beforeEach(() => mockFetch.mockResolvedValue({ exists: true, doc: plan('a', 'Server', T1), version: 4, stage: 'entwurf' }));

  it('stores pending changes first and then asks', async () => {
    await open(plan('a', 'Alt'));
    usePlannerStore.getState().updateMeta({ name: 'Eben geändert' });
    expect(await sync().pull('a', setDoc)).toBe('conflict');
    expect(await storedName('a')).toBe('Eben geändert');
    expect(usePlannerStore.getState().doc?.meta.name).toBe('Eben geändert');
  });

  it('asks when another tab stored a newer state', async () => {
    await open(plan('a', 'Offen'));
    localStorage.setItem('curriculr-planner:doc:a', JSON.stringify(plan('a', 'Anderer Tab')));
    expect(await sync().pull('a', setDoc)).toBe('conflict');
    expect(await storedName('a')).toBe('Anderer Tab');
  });

  it('confirmPull() does not overwrite what another tab stored meanwhile', async () => {
    await open(plan('a', 'Offen'));
    setLinks({ a: link({ knownVersion: 9 }) });
    expect(await sync().pull('a', setDoc)).toBe('downgrade');
    localStorage.setItem('curriculr-planner:doc:a', JSON.stringify(plan('a', 'Anderer Tab')));
    expect(await sync().confirmPull(setDoc)).toBe(false);
    expect(await storedName('a')).toBe('Anderer Tab');
  });
});

describe('WordPress holds another plan for the same school year', () => {
  beforeEach(async () => {
    await open(plan('a', 'Mein Plan'));
    setLinks({ a: link({ feedUrl: 'https://wp.test/f.ics' }), c: link({ schoolyearKey: 'sj_c' }) });
    mockFetch.mockResolvedValue({ exists: true, doc: plan('b', 'Kollegiumsplan', T1), version: 4, stage: 'genehmigt' });
  });

  it('never replaces the open plan silently', async () => {
    expect(await sync().pull('a', setDoc)).toBe('conflict');
    expect(usePlannerStore.getState().doc?.schoolyear.id).toBe('a');
    expect(storage.getRawDoc('b')).toBeNull();
  });

  it('moves link and active plan to the server id and keeps the previous plan', async () => {
    await sync().pull('a', setDoc);
    expect(await sync().acceptServer(setDoc)).toBe(true);
    const { links } = sync().config;
    expect(Object.keys(links).sort()).toEqual(['b', 'c']);
    expect(links.b).toMatchObject({ schoolyearKey: 'sj_2026_27', knownVersion: 4, stage: 'genehmigt', feedUrl: 'https://wp.test/f.ics' });
    expect(await storage.getActiveDoc()).toBe('b');
    expect(await storedName('a')).toBe('Mein Plan');
  });

  it('names a local plan that would be replaced, and asks again if it changed meanwhile', async () => {
    await storage.saveDoc(plan('b', 'Eigene Fassung'));
    await sync().pull('a', setDoc);
    expect(sync().conflict?.replaced).toMatchObject({ id: 'b', name: 'Eigene Fassung' });
    await storage.saveDoc(plan('b', 'Neuere Fassung', T1));
    expect(await sync().acceptServer(setDoc)).toBe(false);
    expect(await storedName('b')).toBe('Neuere Fassung');
    expect(sync().conflict?.replaced?.name).toBe('Neuere Fassung');
    expect(await sync().acceptServer(setDoc)).toBe(true);
    expect(await storedName('b')).toBe('Kollegiumsplan');
  });
});

describe('conflict on sending', () => {
  const conflict = (serverVersion: number) => ({ status: 'conflict' as const, serverVersion, serverDoc: plan('a', 'Server', T1), authorName: 'Kim Muster' });
  const server = (version: number, stage: 'entwurf' | 'genehmigt' | 'oeffentlich') => ({ exists: true, doc: plan('a', 'Server', T1), version, stage });
  let doc: PlannerDocument;
  beforeEach(async () => {
    doc = plan('a', 'Mein Stand');
    await open(doc);
  });

  it('keepLocal() sends the chosen stage, also after a second conflict', async () => {
    mockPush.mockResolvedValueOnce(conflict(5)).mockResolvedValueOnce(conflict(6)).mockResolvedValueOnce({ status: 'ok', version: 7, stage: 'genehmigt' });
    mockFetch.mockResolvedValueOnce(server(5, 'entwurf')).mockResolvedValueOnce(server(6, 'entwurf'));
    expect(await sync().send(doc, 'freigeben')).toBe('conflict');
    expect(await sync().keepLocal(doc)).toBe('conflict');
    expect(sync().conflict).toMatchObject({ serverVersion: 6, action: 'freigeben', authorName: 'Kim Muster' });
    expect(await sync().keepLocal(doc)).toBe('synced');
    expect(mockPush.mock.calls.map((c) => [c[3], c[4]])).toEqual([[3, 'genehmigt'], [5, 'genehmigt'], [6, 'genehmigt']]);
    expect(sync().config.links.a).toMatchObject({ knownVersion: 7, stage: 'genehmigt' });
  });

  it('does not take a plan back to draft that someone else made public', async () => {
    mockPush.mockResolvedValueOnce(conflict(5)).mockResolvedValueOnce({ status: 'ok', version: 6 });
    mockFetch.mockResolvedValueOnce(server(5, 'oeffentlich'));
    await sync().send(doc);
    await sync().keepLocal(doc);
    expect(mockPush.mock.calls[1][4]).toBe('oeffentlich');
  });

  it('acceptServer() takes over the stage from WordPress', async () => {
    mockPush.mockResolvedValueOnce(conflict(5));
    mockFetch.mockResolvedValueOnce({ exists: false, message: 'offline' }).mockResolvedValueOnce(server(5, 'oeffentlich'));
    await sync().send(doc);
    expect(sync().conflict?.serverStage).toBeUndefined();
    expect(await sync().acceptServer(setDoc)).toBe(true);
    expect(sync().config.links.a).toMatchObject({ knownVersion: 5, stage: 'oeffentlich' });
  });

  it('does not guess the stage if WordPress cannot be asked', async () => {
    mockPush.mockResolvedValueOnce(conflict(5));
    mockFetch.mockResolvedValue({ exists: false, message: 'offline' });
    await sync().send(doc);
    expect(await sync().keepLocal(doc)).toBe('error');
    expect(await sync().acceptServer(setDoc)).toBe(false);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(sync().conflict).not.toBeNull();
    expect(await storedName('a')).toBe('Mein Stand');
  });

  it('keepLocal() refuses any plan but the one in conflict', async () => {
    mockPush.mockResolvedValueOnce(conflict(5));
    mockFetch.mockResolvedValueOnce(server(5, 'entwurf'));
    await sync().send(doc);
    expect(await sync().keepLocal(plan('c', 'Fremd'))).toBe('error');
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('keeps the question open if sending the local state fails', async () => {
    mockPush.mockResolvedValueOnce(conflict(5)).mockResolvedValueOnce({ status: 'error', message: 'offline' });
    mockFetch.mockResolvedValueOnce(server(5, 'entwurf'));
    await sync().send(doc);
    expect(await sync().keepLocal(doc)).toBe('error');
    expect(sync().conflict).not.toBeNull();
    expect(sync().config.links.a.knownVersion).toBe(3);
  });

  it('sends pending changes too, and refuses a state that is not stored', async () => {
    usePlannerStore.getState().updateMeta({ name: 'Eben geändert' });
    mockPush.mockResolvedValue({ status: 'ok', version: 4 });
    expect(await sync().send(usePlannerStore.getState().doc!)).toBe('synced');
    expect(sync().config.links.a.syncedLastSaved).toBe(storage.readLastSaved('a'));
    localStorage.setItem('curriculr-planner:doc:a', JSON.stringify(plan('a', 'Anderer Tab')));
    expect(await sync().send(usePlannerStore.getState().doc!)).toBe('error');
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
});

describe('settings changed while a request runs', () => {
  it('send() changes only its own link', async () => {
    const doc = plan('a', 'A');
    await open(doc);
    mockPush.mockImplementationOnce(async () => {
      setLinks({ a: link({ calendarGroups: ['Eltern'] }), neu: link({ schoolyearKey: 'sj_neu' }) });
      return { status: 'ok', version: 4 };
    });
    expect(await sync().send(doc)).toBe('synced');
    expect(sync().config.links).toMatchObject({ neu: { schoolyearKey: 'sj_neu' }, a: { knownVersion: 4, calendarGroups: ['Eltern'] } });
  });

  it('does not bring back a removed link', async () => {
    const doc = plan('a', 'A');
    await open(doc);
    mockPush.mockImplementationOnce(async () => { sync().removeLink('a'); return { status: 'ok', version: 4 }; });
    await sync().send(doc);
    expect(sync().config.links).toEqual({});
  });

  it('pull() keeps other links', async () => {
    await open(plan('a', 'A'));
    mockFetch.mockImplementationOnce(async () => {
      setLinks({ a: link(), neu: link() });
      return { exists: true, doc: plan('a', 'Server', T1), version: 4, stage: 'entwurf' };
    });
    expect(await sync().pull('a', setDoc)).toBe('pulled');
    expect(Object.keys(sync().config.links).sort()).toEqual(['a', 'neu']);
  });

  it('loadFromWp() keeps other links', async () => {
    mockFetch.mockImplementationOnce(async () => {
      setLinks({ neu: link() });
      return { exists: true, doc: plan('z', 'Server', T1), version: 4, stage: 'entwurf' };
    });
    await sync().loadFromWp('sj_z', 'Z', setDoc);
    expect(Object.keys(sync().config.links)).toEqual(['neu', 'z']);
  });

  it('continues in memory if the browser cannot store the settings', async () => {
    const doc = plan('a', 'A');
    await open(doc);
    mockPush.mockResolvedValueOnce({ status: 'ok', version: 4 });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('voll', 'QuotaExceededError'); });
    expect(await sync().send(doc)).toBe('synced');
    expect(sync().syncState).toBe('synced');
    expect(sync().config.links.a.knownVersion).toBe(4);
    expect(loadWpConfig().links.a.knownVersion).toBe(3);
  });

  it('follows changes from another tab', () => {
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(sync().config).toEqual({ enabled: false, baseUrl: '', links: {} });
  });
});

describe('plan deleted on WordPress', () => {
  let doc: PlannerDocument;
  beforeEach(async () => {
    doc = plan('a', 'A');
    await open(doc);
    setLinks({ a: link({ stage: 'oeffentlich', provisionedCalendars: [{ group: null, label: 'Alle', feedUrl: 'https://wp.test/alt.ics' }] }) });
  });

  it('is its own state after sending and after loading', async () => {
    mockPush.mockResolvedValueOnce({ status: 'missing' });
    expect(await sync().send(doc)).toBe('missing');
    expect(sync()).toMatchObject({ missing: { docId: 'a' }, message: 'Der Plan ist auf WordPress nicht mehr vorhanden.' });
    sync().clearMissing();
    mockFetch.mockResolvedValueOnce({ exists: false });
    expect(await sync().pull('a', setDoc)).toBe('not-found');
    expect(sync().missing).toEqual({ docId: 'a' });
  });

  it('a plan never sent is not reported as deleted', async () => {
    setLinks({ a: link({ knownVersion: 0 }) });
    mockFetch.mockResolvedValueOnce({ exists: false });
    expect(await sync().pull('a', setDoc)).toBe('not-found');
    expect(sync().missing).toBeNull();
  });

  it('recreate() starts at version 0 as a draft and drops dead calendar links', async () => {
    useWpSyncStore.setState({ missing: { docId: 'a' } });
    mockPush.mockResolvedValueOnce({ status: 'ok', version: 1, stage: 'entwurf', feedUrl: 'https://wp.test/neu.ics' });
    expect(await sync().recreate(plan('c', 'Fremd'))).toBe('error');
    expect(await sync().recreate(doc)).toBe('synced');
    expect(mockPush.mock.calls[0].slice(3, 5)).toEqual([0, 'entwurf']);
    expect(sync().missing).toBeNull();
    expect(sync().config.links.a).toMatchObject({ knownVersion: 1, stage: 'entwurf', feedUrl: 'https://wp.test/neu.ics' });
    expect(sync().config.links.a.provisionedCalendars).toBeUndefined();
  });

  it('removeLink() ends the question', () => {
    useWpSyncStore.setState({ missing: { docId: 'a' } });
    sync().removeLink('a');
    expect(sync().missing).toBeNull();
    expect(sync().config.links).toEqual({});
  });
});

describe('expired session and missing permission', () => {
  beforeEach(() => open(plan('a', 'A')));

  it('logs out on an expired session', async () => {
    mockPush.mockResolvedValueOnce({ status: 'error', message: 'abgelaufen', reason: 'expired' });
    await sync().send(usePlannerStore.getState().doc!);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  it('stays logged in without permission', async () => {
    mockFetch.mockResolvedValueOnce({ exists: false, message: 'keine Berechtigung', reason: 'forbidden' });
    expect(await sync().pull('a', setDoc)).toBe('error');
    expect(useAuthStore.getState().token).toBe('tok');
  });

  it('keeps a login made while the old request was running', async () => {
    mockFetch.mockImplementationOnce(async () => {
      useAuthStore.setState({ token: 'neu' });
      return { exists: false, message: 'abgelaufen', reason: 'expired' };
    });
    await sync().pull('a', setDoc);
    expect(useAuthStore.getState().token).toBe('neu');
  });
});

describe('another place on WordPress', () => {
  const full = link({
    stage: 'oeffentlich', feedUrl: 'https://wp.test/f.ics', lastPushedAt: T0, calendarGroups: ['Eltern'],
    provisionedCalendars: [{ group: null, label: 'Alle', feedUrl: 'https://wp.test/f.ics' }],
  });
  const fresh = { schoolyearKey: 'sj_2026_27', schoolyearLabel: '2026/27', calendarGroups: ['Eltern'], stage: 'entwurf', knownVersion: 0 };
  beforeEach(() => setLinks({ a: full, c: full }));

  it('a new key forgets what belonged to the old one, for this link only', () => {
    sync().patchLink('a', { schoolyearKey: 'sj_neu' });
    expect(sync().config.links.a).toEqual({ ...fresh, schoolyearKey: 'sj_neu' });
    expect(sync().config.links.c).toEqual(full);
  });

  it('a new address resets every link and drops open questions', () => {
    useWpSyncStore.setState({ missing: { docId: 'a' } });
    sync().setConfig({ ...sync().config, baseUrl: 'https://andere.test' });
    expect(sync().config.links).toEqual({ a: fresh, c: fresh });
    expect(sync().missing).toBeNull();
  });

  it.each(['https://wp.test/', ' https://wp.test ', 'HTTPS://WP.Test//'])('%j is the same address', (baseUrl) => {
    sync().setConfig({ ...sync().config, baseUrl });
    expect(sync().config.links.a).toEqual(full);
  });

  it('does not overwrite a foreign plan that happens to have the same version', async () => {
    const doc = plan('a', 'A');
    await open(doc);
    sync().patchLink('a', { schoolyearKey: 'sj_neu' });
    mockPush.mockResolvedValueOnce({ status: 'ok', version: 1 });
    await sync().send(doc);
    expect(mockPush.mock.calls[0].slice(3, 5)).toEqual([0, 'entwurf']);
  });
});

describe('login or address changed while a request runs', () => {
  const server = { exists: true, doc: plan('a', 'Server', T1), version: 4, stage: 'entwurf' as const };
  const nothingHappened = (before: string) => {
    expect(JSON.stringify({ ...localStorage })).toBe(before);
    expect(sync()).toMatchObject({ conflict: null, missing: null, pendingPull: null, syncState: 'idle' });
  };
  let before = '';
  const events: [string, () => void][] = [
    ['logout', () => { useAuthStore.getState().logout(); before = JSON.stringify({ ...localStorage }); }],
    ['all local data deleted', () => { clearLocalData(); before = JSON.stringify({ ...localStorage }); }],
    ['other address', () => { sync().setConfig({ ...sync().config, baseUrl: 'https://andere.test' }); before = JSON.stringify({ ...localStorage }); }],
  ];
  beforeEach(async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
    await open(plan('a', 'A'));
  });

  it.each(events)('loadFromWp(): %s', async (_, happen) => {
    mockFetch.mockImplementationOnce(async () => { happen(); return { ...server, doc: plan('z', 'Server') }; });
    expect(await sync().loadFromWp('sj', 'Server', setDoc)).toBe('discarded');
    nothingHappened(before);
  });

  it.each(events)('pull(): %s', async (_, happen) => {
    mockFetch.mockImplementationOnce(async () => { happen(); return { exists: false }; });
    expect(await sync().pull('a', setDoc)).toBe('discarded');
    nothingHappened(before);
  });

  it.each(events)('send(): %s', async (_, happen) => {
    mockPush.mockImplementationOnce(async () => { happen(); return { status: 'missing' }; });
    expect(await sync().send(plan('a', 'A'))).toBe('discarded');
    nothingHappened(before);
  });

  it.each(events)('while asking for the stage after a conflict: %s', async (_, happen) => {
    mockPush.mockResolvedValueOnce({ status: 'conflict', serverVersion: 4, serverDoc: server.doc });
    mockFetch.mockImplementationOnce(async () => { happen(); return server; });
    expect(await sync().send(plan('a', 'A'))).toBe('discarded');
    nothingHappened(before);
  });

  it('acceptServer() after a logout changes nothing', async () => {
    useWpSyncStore.setState({ conflict: { docId: 'a', serverVersion: 4, serverDoc: server.doc, replaced: undefined } });
    mockFetch.mockImplementationOnce(async () => { useAuthStore.getState().logout(); return server; });
    expect(await sync().acceptServer(setDoc)).toBe(false);
    expect(await storedName('a')).toBe('A');
  });

  it('drops a load the user walked away from', async () => {
    const left = new AbortController();
    mockFetch.mockImplementationOnce(async () => { left.abort(); return { ...server, doc: plan('z', 'Server') }; });
    expect(await sync().loadFromWp('sj', 'Server', setDoc, left.signal)).toBe('discarded');
    expect(storage.getRawDoc('z')).toBeNull();
    expect(sync().syncState).toBe('idle');
  });
});

it('keepLocal() shows a stage found out late before it sends anything', async () => {
  const doc = plan('a', 'A');
  await open(doc);
  mockPush.mockResolvedValueOnce({ status: 'conflict', serverVersion: 5, serverDoc: plan('a', 'Server', T1) }).mockResolvedValueOnce({ status: 'ok', version: 6 });
  mockFetch.mockResolvedValueOnce({ exists: false, message: 'offline' })
    .mockResolvedValueOnce({ exists: true, doc: plan('a', 'Server', T1), version: 5, stage: 'oeffentlich' });
  await sync().send(doc);
  expect(await sync().keepLocal(doc)).toBe('conflict');
  expect(mockPush).toHaveBeenCalledTimes(1);
  expect(sync()).toMatchObject({ syncState: 'conflict', conflict: { serverStage: 'oeffentlich' } });
  expect(await sync().keepLocal(doc)).toBe('synced');
  expect(mockPush.mock.calls[1][4]).toBe('oeffentlich');
});
