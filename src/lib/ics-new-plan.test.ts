import { describe, it, expect, beforeEach } from 'vitest';
import { buildDocFromIcs } from './ics-new-plan';
import type { ParsedEvent } from './ics-import';
import { PlannerDocumentSchema } from './schemas';
import { storage } from './storage';
import { getQuarterRange } from './schoolweeks';

const day = (start: string, extra: Partial<ParsedEvent> = {}): ParsedEvent => ({ uid: start, summary: 'Konferenz', start, end: start, allDay: true, categories: [], ...extra });

describe('buildDocFromIcs', () => {
  beforeEach(() => localStorage.clear());

  it.each([
    ['one event in autumn', [day('2026-09-15')], '2026/27', '2026-08-01', '2027-07-31'],
    ['one event in summer', [day('2027-07-31')], '2026/27', '2026-08-01', '2027-07-31'],
    ['turn of the century in the label', [day('2099-10-01')], '2099/00', '2099-08-01', '2100-07-31'],
    ['a stray event from the summer before', [day('2026-07-30'), day('2026-09-15'), day('2027-03-01')], '2026/27', '2026-08-01', '2027-07-31'],
    ['no event', [], null, null, null]
  ])('creates a plan that can be saved: %s', async (_name, parsed, label, first, last) => {
    const doc = buildDocFromIcs(parsed);
    expect(PlannerDocumentSchema.safeParse(doc).success).toBe(true);
    await storage.saveDoc(doc);
    expect((await storage.loadDoc(doc.schoolyear.id)).events).toHaveLength(parsed.length);
    if (label) {
      expect(doc.schoolyear).toMatchObject({ label, firstSchoolDay: first, lastSchoolDay: last });
      expect(doc.meta.name).toBe(`Import ${label}`);
    }
  });

  it('sets three ascending quarter boundaries inside the school year', () => {
    const { schoolyear } = buildDocFromIcs([day('2026-09-15')]);
    const all = [schoolyear.firstSchoolDay, ...schoolyear.quarterBoundaries, schoolyear.lastSchoolDay];
    expect(schoolyear.quarterBoundaries).toHaveLength(3);
    expect([...new Set(all)].sort()).toEqual(all);
    for (const q of [1, 2, 3, 4] as const) {
      const range = getQuarterRange(q, schoolyear);
      expect(range.startDate < range.endDate).toBe(true);
    }
  });

  it('assigns categories and adds unknown groups to the selection', () => {
    const doc = buildDocFromIcs([day('2026-09-15', { description: 'Gruppen: Muster-AG' })]);
    expect(doc.categories.map((c) => c.id)).toContain(doc.events[0]!.categoryId);
    expect(doc.availableGroups).toContain('Muster-AG');
  });
});
