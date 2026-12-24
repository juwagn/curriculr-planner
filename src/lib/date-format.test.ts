import { describe, expect, it } from 'vitest';
import { formatDate, formatDayMonth, formatLongDate } from './date-format';

describe('date-format', () => {
  it('formats German dates', () => {
    expect(formatDayMonth('2026-10-05')).toBe('05.10.');
    expect(formatDate('2026-10-05')).toBe('05.10.2026');
    expect(formatLongDate('2026-10-05')).toBe('Montag, 5. Oktober 2026');
  });

  it('returns unusable stored values unchanged instead of throwing', () => {
    expect(formatDate('2026-02-31')).toBe('2026-02-31');
    expect(formatLongDate('')).toBe('');
  });
});
