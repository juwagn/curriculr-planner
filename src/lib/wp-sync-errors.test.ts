import { describe, expect, it } from 'vitest';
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

  it('explains the calendar limit', async () => {
    const r = await postProfileMap(cfg, 'tok', 'sj', 'x', [], answer(400, { code: 'limit_exceeded' }));
    expect(r).toMatchObject({ status: 'error', message: expect.stringMatching(/höchstens 7/) });
  });
});
