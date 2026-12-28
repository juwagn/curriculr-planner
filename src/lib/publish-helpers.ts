import type { PlanEvent, Schoolyear } from '@/types';
import type { WpCalendarGroup, WpPlanLink } from './wp-sync-config';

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

/** Address of the calendar with all events; the one of a group has a further segment. */
const ALL_EVENTS_FEED = /\/feed\/[^/]+\/[^/]+\.ics$/;

/**
 * Did WordPress renew the calendar links since they were set up here? `feedUrl` is the address of
 * all events it reports now. The main calendar may come from elsewhere or, from old plugin
 * versions, carry the address of a group; then the address of the previous push has to do.
 */
export function calendarLinksRenewed(link: WpPlanLink, feedUrl: string | undefined): boolean {
  const calendars = link.provisionedCalendars;
  if (!feedUrl || !calendars?.some((c) => c.feedUrl)) return false;
  const main = calendars.find((c) => c.group === null)?.feedUrl;
  const before = main && ALL_EVENTS_FEED.test(main) ? main : link.feedUrl;
  return !!before && before !== feedUrl;
}
