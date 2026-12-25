import type { PlanEvent, Schoolyear } from '@/types';
import type { WpCalendarGroup } from './wp-sync-config';

/** Planner groups that have no provisioned WP group calendar yet. */
export function missingGroupCalendars(
  availableGroups: string[],
  provisioned: WpCalendarGroup[],
): string[] {
  const have = new Set(
    provisioned.map((c) => c.group).filter((g): g is string => typeof g === 'string' && g !== ''),
  );
  return availableGroups.filter((g) => !have.has(g));
}

/** Events that lie entirely before the first or after the last school day. */
export function countOutsideSchoolyear(
  events: Pick<PlanEvent, 'start' | 'end'>[],
  { firstSchoolDay, lastSchoolDay }: Pick<Schoolyear, 'firstSchoolDay' | 'lastSchoolDay'>,
): number {
  return events.filter((e) => e.end < firstSchoolDay || e.start > lastSchoolDay).length;
}

export const countEvents = (n: number): string => `${n} ${n === 1 ? 'Termin' : 'Termine'}`;
