import { describe, expect, it } from 'vitest';
import { monthRows } from './year-months';

describe('monthRows', () => {
  it('covers whole months across the turn of the year', () => {
    const rows = monthRows('2027-12-15', '2028-02-03');
    expect(rows.map((r) => r.long)).toEqual(['Dezember 2027', 'Januar 2028', 'Februar 2028']);
    expect(rows[0].days[0]).toBe('2027-12-01');
    expect(rows[2].days.at(-1)).toBe('2028-02-29');
    expect(rows[2].short).toBe('Feb 2028');
  });

  it('stays bounded for absurd stored dates', () => {
    expect(monthRows('0026-08-01', '2027-07-01')).toHaveLength(48);
    expect(monthRows('2027-08-01', '2026-07-01')).toEqual([]);
  });
});
