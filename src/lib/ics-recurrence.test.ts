import { describe, it, expect } from 'vitest';
import { expandRule, parseRule } from './ics-recurrence';

const expand = (rule: string, start: string) => expandRule(parseRule(rule)!, start, { window: { from: '2000-01-01', to: '2100-12-31' } }).dates;

describe('expandRule', () => {
  it.each([
    ['same day every month, skipping short months', 'FREQ=MONTHLY;COUNT=3', '2027-01-31', ['2027-01-31', '2027-03-31', '2027-05-31']],
    ['first Monday of the month', 'FREQ=MONTHLY;BYDAY=1MO;COUNT=3', '2026-09-07', ['2026-09-07', '2026-10-05', '2026-11-02']],
    ['last Friday of the month', 'FREQ=MONTHLY;BYDAY=-1FR;COUNT=2', '2026-09-25', ['2026-09-25', '2026-10-30']],
    ['Outlook notation of the last working day', 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;COUNT=3', '2026-09-30', ['2026-09-30', '2026-10-30', '2026-11-30']],
    ['last day of the month', 'FREQ=MONTHLY;BYMONTHDAY=-1;COUNT=2', '2027-01-31', ['2027-01-31', '2027-02-28']],
    ['29 February only in leap years', 'FREQ=YEARLY;COUNT=2', '2024-02-29', ['2024-02-29', '2028-02-29']],
    ['yearly on the fourth Thursday in November', 'FREQ=YEARLY;BYMONTH=11;BYDAY=4TH;COUNT=2', '2026-11-26', ['2026-11-26', '2027-11-25']],
    ['every working day', 'FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR;COUNT=3', '2026-09-04', ['2026-09-04', '2026-09-07', '2026-09-08']],
    ['every second week with Sunday as first day', 'FREQ=WEEKLY;INTERVAL=2;WKST=SU;BYDAY=SU,MO;COUNT=4', '2026-09-06', ['2026-09-06', '2026-09-07', '2026-09-20', '2026-09-21']]
  ])('%s', (_name, rule, start, expected) => {
    expect(expand(rule, start)).toEqual(expected);
  });

  it('drops dates before the year 2000', () => {
    expect(expand('FREQ=YEARLY;COUNT=33', '1970-05-01')).toEqual(['2000-05-01', '2001-05-01', '2002-05-01']);
  });

  it('ends when a rule never matches again', () => {
    expect(expand('FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30', '2026-02-10')).toEqual(['2026-02-10']);
  });
});

describe('expandRule limits', () => {
  const window = { from: '2026-08-01', to: '2027-07-31' };

  it('counts COUNT from the start, not from the window', () => {
    expect(expandRule(parseRule('FREQ=YEARLY;COUNT=9')!, '2018-09-03', { window })).toMatchObject({ limited: false, dates: expect.objectContaining({ length: 9 }) });
  });

  it('restricts very long series with an end to the window', () => {
    const { dates, limited } = expandRule(parseRule('FREQ=DAILY;COUNT=5000')!, '2018-09-03', { window });
    expect([limited, dates[0], dates.at(-1)]).toEqual([true, '2026-08-01', '2027-07-31']);
  });

  it('stops when the effort is used up', () => {
    const budget = { steps: 10 };
    expandRule(parseRule('FREQ=DAILY;COUNT=5000')!, '2018-09-03', { window, budget });
    expect(budget.steps).toBeLessThanOrEqual(0);
    expect(expandRule(parseRule('FREQ=DAILY;COUNT=5')!, '2018-09-03', { window, budget }).dates).toEqual(['2018-09-03']);
  });
});

describe('parseRule', () => {
  it.each(['FREQ=HOURLY', 'FREQ=WEEKLY;INTERVAL=0', 'FREQ=DAILY;COUNT=x', 'FREQ=YEARLY;BYDAY=20MO', 'FREQ=YEARLY;BYYEARDAY=100', 'FREQ=WEEKLY;BYDAY=1MO', 'Unsinn', ''])('rejects %s', (raw) => {
    expect(parseRule(raw)).toBeNull();
  });
});
