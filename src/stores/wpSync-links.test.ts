import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { useWpSyncStore } from './wpSync';
import { useAuthStore } from './auth';
import { usePlannerStore } from './planner';
import { createEmptyDoc } from '@/lib/empty-doc';
import { storage } from '@/lib/storage';
import type { WpPlanLink } from '@/lib/wp-sync-config';

vi.mock('@/lib/wp-sync', () => ({ pushDoc: vi.fn(), fetchDoc: vi.fn() }));
import { pushDoc } from '@/lib/wp-sync';

const sync = () => useWpSyncStore.getState();

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  usePlannerStore.getState().setDoc(null);
  useAuthStore.setState({ status: 'authenticated', token: 'tok', claims: { sub: 'u', name: 'N', groups: [], exp: 9999999999 }, expiresAt: 9999999999, baseUrl: 'https://wp.test' });
});

describe('calendar links renewed on WordPress', () => {
  const calendars = [
    { group: null, label: 'Alle', feedUrl: 'https://wp.test/wp-json/curriculr/v1/feed/sj_2026_27/alt.ics' },
    { group: 'Eltern', label: 'Eltern', feedUrl: 'https://wp.test/wp-json/curriculr/v1/feed/sj_2026_27/altE/Eltern.ics' },
  ];
  const sendWith = async (feedUrl: string | undefined, over: Partial<WpPlanLink> = {}) => {
    const info = vi.spyOn(toast, 'info');
    const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    doc.schoolyear = { ...doc.schoolyear, id: 'a', quarterBoundaries: ['2026-10-31', '2027-01-31', '2027-04-15'] };
    const link: WpPlanLink = {
      schoolyearKey: 'sj_2026_27', schoolyearLabel: '2026/27', stage: 'entwurf', knownVersion: 3,
      provisionedCalendars: calendars, calendarGroups: ['Eltern'], ...over,
    };
    sync().setConfig({ enabled: true, baseUrl: 'https://wp.test', links: { a: link } });
    await storage.saveDoc(doc);
    usePlannerStore.getState().setDoc(doc);
    vi.mocked(pushDoc).mockResolvedValue({ status: 'ok', version: 4, stage: 'entwurf', feedUrl });
    expect(await sync().send(doc)).toBe('synced');
    return info;
  };

  it('no longer shows the old links and says what to do', async () => {
    const info = await sendWith('https://wp.test/wp-json/curriculr/v1/feed/sj_2026_27/neu.ics');
    expect(sync().config.links.a).toMatchObject({ feedUrl: 'https://wp.test/wp-json/curriculr/v1/feed/sj_2026_27/neu.ics', calendarGroups: ['Eltern'] });
    expect(sync().config.links.a.provisionedCalendars).toBeUndefined();
    expect(info).toHaveBeenCalledWith(expect.stringMatching(/Kalender-Links.*Kalender einrichten/), expect.anything());
  });

  it.each([['the same address', 'https://wp.test/wp-json/curriculr/v1/feed/sj_2026_27/alt.ics'], ['no address', undefined]])('keeps them with %s', async (_, feedUrl) => {
    const info = await sendWith(feedUrl);
    expect(sync().config.links.a.provisionedCalendars).toEqual(calendars);
    expect(info).not.toHaveBeenCalled();
  });

  it('keeps links that were set up after the renewal', async () => {
    await sendWith('https://wp.test/wp-json/curriculr/v1/feed/sj_2026_27/alt.ics', { feedUrl: 'https://wp.test/wp-json/curriculr/v1/feed/sj_2026_27/nochaelter.ics' });
    expect(sync().config.links.a.provisionedCalendars).toEqual(calendars);
  });

  // Calendars from old plugin versions: the main calendar carries the address of a group.
  it('does not take the address of a group for a renewed link', async () => {
    const main = { ...calendars[1], group: null };
    const feedUrl = calendars[0].feedUrl;
    const info = await sendWith(feedUrl, { feedUrl, provisionedCalendars: [main] });
    expect(sync().config.links.a.provisionedCalendars).toEqual([main]);
    expect(info).not.toHaveBeenCalled();
  });

  it('notices the renewal although the main calendar comes from elsewhere', async () => {
    const own = [{ group: null, label: 'Alle', feedUrl: null }, calendars[1]];
    const info = await sendWith('https://wp.test/wp-json/curriculr/v1/feed/sj_2026_27/neu.ics', { feedUrl: calendars[0].feedUrl, provisionedCalendars: own });
    expect(sync().config.links.a.provisionedCalendars).toBeUndefined();
    expect(info).toHaveBeenCalledOnce();
  });
});
