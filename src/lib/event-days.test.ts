import { describe, expect, it } from 'vitest';
import { MAX_SPREAD_DAYS, eventDays, groupEventsByDay } from './event-days';

describe('eventDays', () => {
  it('lists every covered day across a month end', () => {
    expect(eventDays({ start: '2026-09-29', end: '2026-10-01' })).toEqual(['2026-09-29', '2026-09-30', '2026-10-01']);
  });
  it('keeps the start day when the end lies before the start', () => {
    expect(eventDays({ start: '2026-09-29', end: '2026-09-01' })).toEqual(['2026-09-29']);
  });
  it('is not confused by daylight saving changes', () => {
    expect(eventDays({ start: '2026-10-24', end: '2026-10-26' })).toHaveLength(3);
  });
  it('caps absurd ranges and skips dates that do not exist', () => {
    expect(eventDays({ start: '0026-09-01', end: '2026-09-01' })).toHaveLength(MAX_SPREAD_DAYS);
    expect(eventDays({ start: '2026-13-45', end: '2026-13-45' })).toEqual([]);
  });
});

describe('groupEventsByDay', () => {
  it('groups by day in input order', () => {
    const a = { id: 'a', start: '2026-09-01', end: '2026-09-02' };
    const b = { id: 'b', start: '2026-09-02', end: '2026-09-02' };
    const map = groupEventsByDay([a, b]);
    expect(map.get('2026-09-01')).toEqual([a]);
    expect(map.get('2026-09-02')).toEqual([a, b]);
  });
});
