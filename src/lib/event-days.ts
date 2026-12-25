import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { ISODate, PlanEvent } from '@/types';
import { isRealDate } from './plan-validation';

/**
 * Upper bound of days one event is spread over. Stored plans may contain absurd ranges
 * (year 0026); without a bound every view would loop over 700,000 days. Covers the longest
 * allowed schoolyear.
 */
export const MAX_SPREAD_DAYS = 800;

/** Every calendar day the event covers, in order. Empty for dates that do not exist. */
export function eventDays(event: Pick<PlanEvent, 'start' | 'end'>): ISODate[] {
  if (!isRealDate(event.start) || !isRealDate(event.end)) return [];
  const start = parseISO(event.start);
  const span = Math.max(0, differenceInCalendarDays(parseISO(event.end), start));
  const count = Math.min(span + 1, MAX_SPREAD_DAYS);
  return Array.from({ length: count }, (_, i) => format(addDays(start, i), 'yyyy-MM-dd'));
}

/** Groups events by every day they cover, keeping the input order within a day. */
export function groupEventsByDay<T extends Pick<PlanEvent, 'start' | 'end'>>(events: T[]): Map<ISODate, T[]> {
  const byDay = new Map<ISODate, T[]>();
  for (const event of events) {
    for (const day of eventDays(event)) {
      const list = byDay.get(day);
      if (list) list.push(event);
      else byDay.set(day, [event]);
    }
  }
  return byDay;
}
