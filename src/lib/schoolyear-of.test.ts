import { describe, it, expect } from 'vitest';
import { mainSchoolyear, schoolyearOf } from './schoolyear-of';

describe('schoolyear-of', () => {
  it('starts a school year on 1 August', () => {
    expect([schoolyearOf('2026-07-31'), schoolyearOf('2026-08-01'), schoolyearOf('2027-01-15')]).toEqual([2025, 2026, 2026]);
  });

  it('finds the most frequent year and prefers the current one on a tie', () => {
    expect(mainSchoolyear(['2024-09-01', '2025-09-01', '2025-10-01'], 2030)).toBe(2025);
    expect(mainSchoolyear(['2024-09-01', '2026-09-01', '2029-09-01'], 2026)).toBe(2026);
    expect(mainSchoolyear([], 2026)).toBeNull();
  });
});
