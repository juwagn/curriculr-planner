import { describe, expect, it } from 'vitest';
import type { Schoolyear } from '@/types';
import { createEmptyDoc } from './empty-doc';
import { proposeQuarterBoundaries, quartersOfEvent, validateQuarterBoundaries } from './quarters';

const year = (first: string, last: string, patch: Partial<Schoolyear> = {}): Schoolyear =>
  ({ ...createEmptyDoc('X', '2026/27', first, first, last).schoolyear, ...patch });
const sy = year('2026-08-24', '2027-07-16', { quarterBoundaries: ['2026-10-30', '2027-01-29', '2027-04-09'] });

describe('validateQuarterBoundaries', () => {
  it('accepts ascending dates inside the schoolyear', () => {
    expect(validateQuarterBoundaries(sy.quarterBoundaries, sy)).toBeNull();
  });

  it.each([
    [['', '2027-01-29', '2027-04-09'], 'quarter-0'],
    [['2026-08-24', '2027-01-29', '2027-04-09'], 'quarter-0'],
    [['2026-10-30', '2026-10-30', '2027-04-09'], 'quarter-1'],
    [['2026-10-30', '2027-08-01', '2027-09-01'], 'quarter-1'],
    [['2026-10-30', '2027-01-29', '0027-04-09'], 'quarter-2'],
    [['2026-10-30', '2027-01-29', '2027-07-14'], 'quarter-2'],
    [[], 'quarter-0']
  ])('rejects %j at %s', (boundaries, field) => {
    expect(validateQuarterBoundaries(boundaries, sy)?.field).toBe(field);
  });
});

describe('proposeQuarterBoundaries', () => {
  it('ends the half-year in January and splits both halves', () => {
    const proposal = proposeQuarterBoundaries(sy)!;
    expect(proposal[1]).toBe('2027-01-29');
    expect(proposal[0]).toMatch(/^2026-1[01]/);
    expect(proposal[2]).toMatch(/^2027-04/);
  });

  it('is always valid, whatever the length', () => {
    for (const last of ['2026-09-25', '2026-10-30', '2027-01-29', '2027-02-05', '2027-02-12', '2028-07-14']) {
      const range = year('2026-08-24', last);
      const proposal = proposeQuarterBoundaries(range);
      expect(proposal, last).not.toBeNull();
      expect(validateQuarterBoundaries(proposal!, range), last).toBeNull();
    }
  });

  it('gives up on ranges without four school weeks', () => {
    expect(proposeQuarterBoundaries(year('2026-08-24', '2026-09-04'))).toBeNull();
    expect(proposeQuarterBoundaries(year('', ''))).toBeNull();
  });
});

describe('quartersOfEvent', () => {
  it('finds the quarters whose table shows the event', () => {
    expect(quartersOfEvent({ start: '2026-09-15', end: '2026-09-15' }, sy)).toEqual([1]);
    expect(quartersOfEvent({ start: '2026-10-31', end: '2026-10-31' }, sy)).toEqual([1]);
    expect(quartersOfEvent({ start: '2026-10-29', end: '2026-11-03' }, sy)).toEqual([1, 2]);
    expect(quartersOfEvent({ start: '2027-08-20', end: '2027-08-20' }, sy)).toEqual([]);
  });
});
