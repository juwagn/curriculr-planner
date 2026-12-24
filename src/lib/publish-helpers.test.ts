import { describe, it, expect } from 'vitest';
import { countEvents, countOutsideSchoolyear, missingGroupCalendars } from './publish-helpers';
import type { WpCalendarGroup } from './wp-sync-config';

const cal = (group: string | null): WpCalendarGroup => ({ group, label: group ?? 'Alle', feedUrl: null });

describe('missingGroupCalendars', () => {
  it('returns groups without a provisioned calendar', () => {
    expect(missingGroupCalendars(['Eltern', 'Kollegium'], [cal(null), cal('Kollegium')])).toEqual(['Eltern']);
  });
  it('ignores the main calendar (group null)', () => {
    expect(missingGroupCalendars(['Eltern'], [cal(null)])).toEqual(['Eltern']);
  });
  it('returns empty when everything is provisioned', () => {
    expect(missingGroupCalendars(['Eltern'], [cal(null), cal('Eltern')])).toEqual([]);
  });
  it('returns empty for no groups', () => {
    expect(missingGroupCalendars([], [])).toEqual([]);
  });
});

describe('countOutsideSchoolyear', () => {
  it('counts only events without a day inside the school year', () => {
    const year = { firstSchoolDay: '2026-08-24', lastSchoolDay: '2027-07-16' };
    const days = (start: string, end = start) => ({ start, end });
    expect(countOutsideSchoolyear([
      days('2026-08-23'), days('2026-08-20', '2026-08-24'), days('2026-12-01'), days('2027-07-16', '2027-07-20'), days('2027-07-17'),
    ], year)).toBe(2);
  });
});

it('countEvents uses the singular for one', () => {
  expect([0, 1, 2].map(countEvents)).toEqual(['0 Termine', '1 Termin', '2 Termine']);
});
