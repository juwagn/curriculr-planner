import { describe, it, expect } from 'vitest';
import { addMinutes, minutesBetween, parseDuration, parseMoment, resolveZone, toPlanTime } from './ics-datetime';

describe('ics-datetime', () => {
  it('parses dates and rejects impossible ones', () => {
    expect(parseMoment('20260915')).toEqual({ date: '2026-09-15' });
    expect(parseMoment('20260915T1400')).toMatchObject({ time: '14:00' });
    expect(parseMoment('20260915T140000z')).toMatchObject({ zone: 'UTC' });
    for (const raw of ['20260230', '20261301', '20260915T250000', '2026-09-15', '']) expect(parseMoment(raw)).toBeNull();
  });

  it('parses durations', () => {
    expect(parseDuration('P1W')).toBe(7 * 24 * 60);
    expect(parseDuration('P1DT2H5M10S')).toBe(26 * 60 + 5);
    expect(parseDuration('-PT15M')).toBe(-15);
    for (const raw of ['P', 'PT', '1H', '']) expect(parseDuration(raw)).toBeNull();
  });

  it('resolves zone names', () => {
    expect(resolveZone('/muster.example/20250101/Europe/Berlin')).toBe('Europe/Berlin');
    expect(resolveZone('W. Europe Standard Time')).toBe('Europe/Berlin');
    expect(resolveZone('Eastern Standard Time')).toBeNull();
  });

  it('calculates across midnight', () => {
    expect(addMinutes({ date: '2026-12-31', time: '23:30' }, 45)).toEqual({ date: '2027-01-01', time: '00:15' });
    expect(minutesBetween({ date: '2026-09-15' }, { date: '2026-09-16', time: '01:00' })).toBe(1500);
  });

  it('leaves placeholder years alone', () => {
    expect(toPlanTime({ date: '9999-12-31', time: '23:59', zone: 'UTC' })).toEqual({ date: '9999-12-31', time: '23:59' });
  });
});
