import { describe, expect, it, vi } from 'vitest';
import { fetchDoc, fetchDocList, fetchLatestRevision, postProfileMap, pushDoc, testConnection } from './wp-sync';
import type { WpSyncConfig } from './wp-sync-config';
import { createEmptyDoc } from './empty-doc';
import type { PlannerDocument } from '@/types';

const cfg: WpSyncConfig = { enabled: true, baseUrl: 'https://s.example', links: {} };
const answer = (status: number, body: unknown) =>
  (async () => ({ ok: status < 300, status, json: async () => body }) as Response) as unknown as typeof fetch;
const notJson = (status: number) =>
  (async () => ({ ok: status < 300, status, json: async () => { throw new SyntaxError('html'); } }) as unknown as Response) as unknown as typeof fetch;

const doc: PlannerDocument = {
  ...createEmptyDoc('Musterplan', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16'),
  events: [
    { id: 'e0', title: 'Schulfest', start: '2026-09-26', end: '2026-09-26', allDay: true, categoryId: 'c', groups: [] },
    { id: 'e1', title: 'Konferenz', start: '2027-02-30', end: '2027-02-30', allDay: true, categoryId: 'c', groups: [] },
  ],
};
doc.schoolyear.holidays = [{ id: 'h', label: 'Herbstferien', start: '2026-10-24', end: '2026-10-12', type: 'ferien' }];
const push = (f: typeof fetch) => pushDoc(cfg, 'sj_2026_27', doc, 3, 'entwurf', 'tok', f);

describe('revision numbers', () => {
  const latest = (version: unknown) =>
    fetchLatestRevision(cfg, 'sj', 'tok', answer(200, [{ version, author_name: 'A', author_sub: 'a', created_at: '2026-06-01 10:00:00' }]));

  it('reads a version sent as text, as wpdb delivers it', async () => {
    expect(await latest('12')).toMatchObject({ version: 12 });
  });

  it.each(['', '1.5', '-3', 'abc', '1e3', 1.5, -1, null])('does not take %j for a version', async (value) => {
    expect(await latest(value)).toMatchObject({ version: 0 });
  });
});

describe('expired session and missing permission are different things', () => {
  it('401: expired', async () => {
    const f = answer(401, {});
    expect(await push(f)).toMatchObject({ status: 'error', reason: 'expired' });
    expect(await fetchDoc(cfg, 'sj', 'tok', f)).toMatchObject({ exists: false, reason: 'expired' });
    expect(await fetchDocList(cfg, 'tok', f)).toMatchObject({ items: [], reason: 'expired' });
    expect(await testConnection(cfg, 'tok', f)).toMatchObject({ ok: false, reason: 'expired' });
    expect(await postProfileMap(cfg, 'tok', 'sj', 'x', [], f)).toMatchObject({ status: 'error', reason: 'expired' });
    expect(await fetchLatestRevision(cfg, 'sj', 'tok', f)).toBe('unauthorized');
  });

  it('403: forbidden, with a message that names whom to ask', async () => {
    const f = answer(403, {});
    const all = [await push(f), await fetchDoc(cfg, 'sj', 'tok', f), await fetchDocList(cfg, 'tok', f), await testConnection(cfg, 'tok', f)];
    for (const result of all) {
      expect(result).toMatchObject({ reason: 'forbidden', message: expect.stringMatching(/keine Berechtigung.*Schulleitung/) });
    }
    expect(await fetchLatestRevision(cfg, 'sj', 'tok', f)).toBe('forbidden');
  });

  it('never shows the technical word App-Token', async () => {
    expect((await testConnection(cfg, 'tok', answer(401, {}))).message).not.toMatch(/token/i);
  });
});

describe('plan missing on WordPress', () => {
  it('409 without a plan means deleted', async () => {
    expect(await push(answer(409, { error: 'conflict', serverVersion: 0, doc: null }))).toEqual({ status: 'missing' });
  });

  it('409 with a version but unreadable content is not "deleted"', async () => {
    expect(await push(answer(409, { error: 'conflict', serverVersion: 4, doc: null }))).toMatchObject({ status: 'error', message: expect.stringMatching(/nicht lesen/) });
  });

  it('404 of the plugin means deleted, a missing interface does not', async () => {
    expect(await fetchDoc(cfg, 'sj', 'tok', answer(404, { exists: false }))).toEqual({ exists: false });
    expect(await fetchDoc(cfg, 'sj', 'tok', answer(404, { code: 'rest_no_route' }))).toMatchObject({ exists: false, message: expect.stringMatching(/Plugin/) });
    expect(await fetchDoc(cfg, 'sj', 'tok', notJson(404))).toMatchObject({ exists: false, message: expect.stringMatching(/Plugin/) });
  });
});

describe('400 with details', () => {
  it('names the events WordPress refused', async () => {
    const r = await push(answer(400, { error: 'invalid', details: ['invalid_event_1'] }));
    expect(r).toMatchObject({ status: 'error', message: expect.stringContaining('„Konferenz“') });
  });

  it('copes with other and unknown details', async () => {
    const r = await push(answer(400, { error: 'invalid', details: ['invalid_annotation_0', 'invalid_event_99', 7] }));
    expect(r).toMatchObject({ status: 'error', message: expect.stringMatching(/nicht angenommen/) });
    expect(r).toMatchObject({ message: expect.stringMatching(/Notiz/) });
  });

  it.each([
    [['schoolyear_lastSchoolDay_invalid'], /Letzter Schultag/],
    [['schoolyear_range_invalid'], /Zeitraum.*550 Tage/],
    [['schoolyear_quarterBoundaries_invalid_1'], /Quartalsgrenzen/],
    [['schoolyear_holidays_invalid_0'], /Ferien\/Feiertag „Herbstferien“/],
    [['schoolyear_holidays_invalid_7', 'schoolyear_holidays_invalid'], /Ferien\/Feiertage\./],
    [['schoolyear_invalid'], /Schuljahr/],
  ])('names faulty schoolyear data: %s', async (details, message) => {
    const r = await push(answer(400, { error: 'invalid', details }));
    expect(r).toMatchObject({ status: 'error', message: expect.stringMatching(message) });
    expect(r).toMatchObject({ message: expect.stringContaining('Einstellungen → Schuljahr & Quartale') });
  });

  it('explains the calendar limit', async () => {
    const r = await postProfileMap(cfg, 'tok', 'sj', 'x', [], answer(400, { code: 'limit_exceeded' }));
    expect(r).toMatchObject({ status: 'error', message: expect.stringMatching(/höchstens 7/) });
  });
});

describe('time limit', () => {
  const late = (async () => { throw new DOMException('late', 'TimeoutError'); }) as unknown as typeof fetch;

  it('says that WordPress did not answer in time', async () => {
    for (const r of [await fetchDoc(cfg, 'sj', 'tok', late), await fetchDocList(cfg, 'tok', late), await testConnection(cfg, 'tok', late)]) {
      expect(r.message).toMatch(/nicht rechtzeitig geantwortet/);
    }
  });

  it('after sending, leaves open whether the plan arrived', async () => {
    expect(await push(late)).toMatchObject({ status: 'error', message: expect.stringMatching(/unklar, ob/) });
  });

  it('covers slow content as well', async () => {
    const slowBody = (async () => ({ ok: false, status: 409, json: async () => { throw new DOMException('late', 'TimeoutError'); } })) as unknown as typeof fetch;
    expect(await push(slowBody)).toMatchObject({ message: expect.stringMatching(/nicht rechtzeitig/) });
  });

  it('every request has a limit and refuses redirects', async () => {
    const f = vi.fn().mockRejectedValue(new Error('net'));
    await push(f);
    await fetchDoc(cfg, 'sj', 'tok', f);
    await fetchDocList(cfg, 'tok', f);
    await testConnection(cfg, 'tok', f);
    await fetchLatestRevision(cfg, 'sj', 'tok', f);
    await postProfileMap(cfg, 'tok', 'sj', 'x', [], f);
    expect(f).toHaveBeenCalledTimes(6);
    for (const [, init] of f.mock.calls as [string, RequestInit][]) {
      expect(init.signal).toBeInstanceOf(AbortSignal);
      expect(init.redirect).toBe('error');
    }
  });
});

describe('calendar links in answers', () => {
  it('keeps only links of the own WordPress', async () => {
    const calendars = [
      { group: null, label: 'Alle', feedUrl: 'https://s.example/f.ics' },
      { group: 'A', label: 'A', feedUrl: 'https://fremd.example/f.ics' },
      { group: 'B', label: 'B', feedUrl: 'http://s.example/f.ics' },
      { group: 'C', label: 'C', feedUrl: 'javascript:alert(1)' },
      'kaputt',
    ];
    const r = await postProfileMap(cfg, 'tok', 'sj', 'x', [], answer(200, { calendars }));
    expect(r.calendars?.map((c) => c.feedUrl)).toEqual(['https://s.example/f.ics', null, null, null]);
    expect(await push(answer(200, { version: 4, feedUrl: 'https://fremd.example/f.ics' }))).toMatchObject({ status: 'ok', feedUrl: undefined });
  });
});
