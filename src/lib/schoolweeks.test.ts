import { describe, it, expect } from 'vitest';
import { computeSchoolweeks, isHoliday, isWeekend, isWithinSchoolyear, computeWeekRows, snapToFriday, getQuarterForDate, getQuarterRange, suggestQuarterBoundaries } from './schoolweeks';
import { MAX_SCHOOLYEAR_WEEKS, isRealDate } from './plan-validation';
import type { WeekRow } from './schoolweeks';
import type { Schoolyear, PlannerDocument } from '@/types';

const sy: Schoolyear = {
  id: 'sy',
  label: '2026/27',
  firstSchoolDay: '2026-08-24',
  firstTeachingDay: '2026-08-31',
  lastSchoolDay: '2027-07-16',
  holidays: [
    { id: 'h1', label: 'Herbst', start: '2026-10-19', end: '2026-10-30', type: 'ferien' },
    { id: 'h2', label: 'Weihnachten', start: '2026-12-23', end: '2027-01-07', type: 'ferien' }
  ],
  quarterBoundaries: ['2026-10-30', '2027-01-29', '2027-04-09'],
  createdAt: '',
  updatedAt: ''
};

describe('isWeekend', () => {
  it('detects Saturday', () => expect(isWeekend('2026-08-29')).toBe(true));
  it('detects Sunday', () => expect(isWeekend('2026-08-30')).toBe(true));
  it('rejects Monday', () => expect(isWeekend('2026-08-31')).toBe(false));
});

describe('isHoliday', () => {
  it('detects date inside Herbst', () =>
    expect(isHoliday('2026-10-25', sy.holidays)).toEqual({ id: 'h1', label: 'Herbst', start: '2026-10-19', end: '2026-10-30', type: 'ferien' }));
  it('returns null for non-holiday date', () =>
    expect(isHoliday('2026-09-15', sy.holidays)).toBeNull());
  it('includes start + end inclusively', () => {
    expect(isHoliday('2026-10-19', sy.holidays)).not.toBeNull();
    expect(isHoliday('2026-10-30', sy.holidays)).not.toBeNull();
  });
});

describe('computeSchoolweeks', () => {
  it('returns SW 00 starting at firstSchoolDay (Monday)', () => {
    const weeks = computeSchoolweeks(sy);
    expect(weeks[0]).toEqual({
      index: 0,
      startDate: '2026-08-24',
      endDate: '2026-08-28'
    });
  });

  it('skips weeks fully in holidays', () => {
    const weeks = computeSchoolweeks(sy);
    const dates = weeks.map((w) => w.startDate);
    expect(dates).not.toContain('2026-10-19');
  });

  it('emits sequential indices', () => {
    const weeks = computeSchoolweeks(sy);
    weeks.forEach((w, i) => expect(w.index).toBe(i));
  });

  it('stops at lastSchoolDay', () => {
    const weeks = computeSchoolweeks(sy);
    const last = weeks[weeks.length - 1];
    expect(last.startDate <= '2027-07-16').toBe(true);
  });

  it('produces 40+ weeks for full schoolyear', () => {
    const weeks = computeSchoolweeks(sy);
    expect(weeks.length).toBeGreaterThanOrEqual(38);
    expect(weeks.length).toBeLessThanOrEqual(45);
  });
});

const sy2: Schoolyear = {
  id: 's', label: '25/26',
  firstSchoolDay: '2025-08-11', firstTeachingDay: '2025-08-11', lastSchoolDay: '2026-06-26',
  holidays: [], quarterBoundaries: ['2025-10-31', '2026-01-31', '2026-04-15'],
  createdAt: '', updatedAt: ''
};

describe('isWithinSchoolyear', () => {
  it('true on boundaries', () => {
    expect(isWithinSchoolyear('2025-08-11', sy2)).toBe(true);
    expect(isWithinSchoolyear('2026-06-26', sy2)).toBe(true);
  });
  it('false outside', () => {
    expect(isWithinSchoolyear('2025-08-10', sy2)).toBe(false);
    expect(isWithinSchoolyear('2026-06-27', sy2)).toBe(false);
  });
});

describe('single feiertag does not collapse a school week', () => {
  const sy: Schoolyear = {
    id: 's', label: '2026/27',
    firstSchoolDay: '2026-08-10',
    firstTeachingDay: '2026-08-10',
    lastSchoolDay: '2026-08-14',
    quarterBoundaries: ['2026-08-14', '2026-08-14', '2026-08-14'],
    createdAt: '', updatedAt: '',
    holidays: [
      { id: 'f', label: 'Tag der Deutschen Einheit', start: '2026-08-12', end: '2026-08-12', type: 'feiertag', source: 'api' }
    ]
  };

  it('keeps the week as a schoolweek row', () => {
    const rows = computeWeekRows(sy);
    expect(rows.some((r) => r.kind === 'holiday')).toBe(false);
    expect(rows.some((r) => r.kind === 'schoolweek')).toBe(true);
  });

  it('isHoliday surfaces the feiertag type on that day', () => {
    const h = isHoliday('2026-08-12', sy.holidays);
    expect(h?.type).toBe('feiertag');
  });
});

describe('snapToFriday', () => {
  it('keeps a Friday on the same date', () =>
    expect(snapToFriday('2026-11-27')).toBe('2026-11-27'));
  it('snaps a midweek date to that week Friday', () =>
    expect(snapToFriday('2026-11-25')).toBe('2026-11-27'));
  it('snaps Monday to Friday of same week', () =>
    expect(snapToFriday('2026-11-23')).toBe('2026-11-27'));
});

describe('getQuarterForDate with snapped boundaries', () => {
  const syMid: Schoolyear = { ...sy, quarterBoundaries: ['2026-11-25', '2027-01-29', '2027-04-09'] };
  it('Montag 23.11 (in boundary week) belongs to Q1', () =>
    expect(getQuarterForDate('2026-11-23', syMid)).toBe(1));
  it('Montag 30.11 (after snapped boundary) belongs to Q2', () =>
    expect(getQuarterForDate('2026-11-30', syMid)).toBe(2));
});

describe('getQuarterRange uses snapped end', () => {
  const syMid: Schoolyear = { ...sy, quarterBoundaries: ['2026-11-25', '2027-01-29', '2027-04-09'] };
  it('Q1 endDate is the snapped Friday', () =>
    expect(getQuarterRange(1, syMid).endDate).toBe('2026-11-27'));
  it('Q2 startDate is day after snapped Q1 end', () =>
    expect(getQuarterRange(2, syMid).startDate).toBe('2026-11-28'));
  it('Q4 endDate is lastSchoolDay (not snapped)', () =>
    expect(getQuarterRange(4, sy).endDate).toBe(sy.lastSchoolDay));
});

describe('suggestQuarterBoundaries', () => {
  it('reads "Ende N. Quartal" annotations and returns the endDate of that school week', () => {
    const weeks = computeSchoolweeks(sy);
    const q1Week = weeks[10];
    const q2Week = weeks[20];
    const doc = {
      schoolyear: sy,
      annotations: [
        { id: 'q1', weekStart: q1Week.startDate, text: 'Ende 1. Quartal', order: 0, updatedAt: '' },
        { id: 'q2', weekStart: q2Week.startDate, text: 'foo Ende 2. Quartal bar', order: 0, updatedAt: '' }
      ]
    } as unknown as PlannerDocument;
    const out = suggestQuarterBoundaries(doc);
    expect(out[0]).toBe(q1Week.endDate);
    expect(out[1]).toBe(q2Week.endDate);
    expect(out[2]).toBeNull();
  });

  it('returns all nulls when no matching annotations exist', () => {
    const doc = {
      schoolyear: sy,
      annotations: [{ id: 'note', weekStart: '2026-10-05', text: 'Elternabend', order: 0, updatedAt: '' }]
    } as unknown as PlannerDocument;
    const out = suggestQuarterBoundaries(doc);
    expect(out).toEqual([null, null, null]);
  });
});

describe('computeWeekRows holiday threshold (5/5)', () => {
  it('renders a half-holiday week (3 ferien days, Weihnachten starting Wed) as a schoolweek', () => {
    const rows = computeWeekRows(sy);
    // Week starting 2026-12-21 has Mon+Tue school, Wed-Fri Weihnachten (3 holiday days)
    const wk = rows.find((r) => r.startDate === '2026-12-21');
    expect(wk?.kind).toBe('schoolweek');
  });
  it('renders a fully-holiday week (5/5) as a banner', () => {
    const rows = computeWeekRows(sy);
    // Week starting 2026-12-28 is fully Weihnachten (Mon-Fri all holiday)
    const wk = rows.find((r) => r.startDate === '2026-12-28');
    expect(wk?.kind).toBe('holiday');
  });
  it('keeps school week numbering continuous — no gaps across half-holiday weeks', () => {
    const rows = computeWeekRows(sy);
    const indices = rows
      .filter((r): r is Extract<WeekRow, { kind: 'schoolweek' }> => r.kind === 'schoolweek')
      .map((r) => r.index);
    expect(indices).toEqual(indices.map((_v, i) => indices[0] + i));
  });
});

// Sommerferien extending into the teacher preparation week: the first school week
// (SW 00) must always be included even if all 5 days are within the holiday period.
describe('SW 00 always included when firstSchoolDay falls within Sommerferien', () => {
  const syInSommerferien: Schoolyear = {
    id: 'sy-sf',
    label: '2026/27',
    firstSchoolDay: '2026-08-24',
    firstTeachingDay: '2026-09-02',
    lastSchoolDay: '2027-07-16',
    // Sommerferien cover the full week of 24.08 (and beyond)
    holidays: [
      { id: 'sf', label: 'Sommerferien', start: '2026-07-30', end: '2026-09-11', type: 'ferien' }
    ],
    quarterBoundaries: ['2026-10-30', '2027-01-29', '2027-04-09'],
    createdAt: '',
    updatedAt: ''
  };

  it('computeSchoolweeks: includes SW 00 (2026-08-24) despite all 5 days being Sommerferien', () => {
    const weeks = computeSchoolweeks(syInSommerferien);
    expect(weeks[0]).toEqual({
      index: 0,
      startDate: '2026-08-24',
      endDate: '2026-08-28'
    });
  });

  it('computeWeekRows: first row is a schoolweek row (SW 00) despite all 5 days being Sommerferien', () => {
    const rows = computeWeekRows(syInSommerferien);
    expect(rows[0].kind).toBe('schoolweek');
    expect(rows[0].startDate).toBe('2026-08-24');
  });

  it('computeWeekRows: subsequent fully-holiday weeks are still rendered as holiday banners', () => {
    const rows = computeWeekRows(syInSommerferien);
    // Week 31.08–04.09 is still fully in Sommerferien → holiday banner
    const secondWeek = rows.find((r) => r.startDate === '2026-08-31');
    expect(secondWeek?.kind).toBe('holiday');
  });

  it('computeSchoolweeks: indices remain sequential starting from 0', () => {
    const weeks = computeSchoolweeks(syInSommerferien);
    weeks.forEach((w, i) => expect(w.index).toBe(i));
  });
});

describe('absurd stored dates', () => {
  const base: Schoolyear = {
    id: 'x', label: 'x', firstSchoolDay: '0026-08-24', firstTeachingDay: '0026-08-24', lastSchoolDay: '2027-07-16',
    holidays: [], quarterBoundaries: ['2026-10-30', '2027-01-29', '2027-04-09'], createdAt: '', updatedAt: ''
  };

  it('stops after a bounded number of weeks (year 0026)', () => {
    expect(computeSchoolweeks(base)).toHaveLength(MAX_SCHOOLYEAR_WEEKS);
    expect(computeWeekRows(base)).toHaveLength(MAX_SCHOOLYEAR_WEEKS);
  });

  it('getQuarterRange always returns dates that can be formatted', () => {
    const sy = { ...base, firstSchoolDay: '2026-13-01', lastSchoolDay: '2027-02-30', quarterBoundaries: ['2026-99-99', '', '2027-04-09'] };
    for (const q of [1, 2, 3, 4] as const) {
      const r = getQuarterRange(q, sy);
      expect(isRealDate(r.startDate) && isRealDate(r.endDate)).toBe(true);
    }
  });
});
