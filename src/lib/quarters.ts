import type { ISODate, PlanEvent, Schoolyear } from '@/types';
import { dateProblem, type FieldProblem } from './plan-validation';
import { computeSchoolweeks, computeWeekRows, getQuarterForDate, snapToFriday } from './schoolweeks';
import { mondayOfWeek } from './annotations';
import { eventDays } from './event-days';

type Range = Pick<Schoolyear, 'firstSchoolDay' | 'lastSchoolDay'>;
export type Quarter = 1 | 2 | 3 | 4;

/** Rules for the ends of quarters 1 to 3. `field` is `quarter-0` to `quarter-2`. */
export function validateQuarterBoundaries(boundaries: readonly string[], range?: Range): FieldProblem | null {
  for (let i = 0; i < 3; i++) {
    const field = `quarter-${i}`;
    const end = boundaries[i] ?? '';
    const message = dateProblem(end, `Ende ${i + 1}. Quartal`);
    if (message) return { field, message };
    if (i === 0 && range && end <= range.firstSchoolDay) {
      return { field, message: 'Das 1. Quartal muss nach dem ersten Schultag enden.' };
    }
    if (i > 0 && end <= boundaries[i - 1]) {
      return { field, message: `Das Datum muss nach dem Ende des ${i}. Quartals liegen.` };
    }
    // Quarters end on the Friday of the week; the last one needs days of its own.
    if (range && snapToFriday(end) >= range.lastSchoolDay) {
      return {
        field,
        message: i === 2
          ? 'Der letzte Schultag muss nach dem dritten Quartal liegen.'
          : 'Das Datum muss vor dem letzten Schultag liegen.'
      };
    }
  }
  return null;
}

/**
 * Suggested ends of quarters 1 to 3: the second ends with the last school week of January
 * (half-year), the others halfway through their half. Null if the range is too short.
 */
export function proposeQuarterBoundaries(sy: Schoolyear): [ISODate, ISODate, ISODate] | null {
  const weeks = computeSchoolweeks(sy);
  const last = weeks.length - 1;
  if (last < 3) return null;
  const january = weeks.map((w) => w.endDate.slice(5, 7)).lastIndexOf('01');
  const half = january >= 1 && january <= last - 2 ? january : Math.floor(last / 2);
  const proposal: [ISODate, ISODate, ISODate] = [
    weeks[Math.floor((half + 1) / 2) - 1].endDate,
    weeks[half].endDate,
    weeks[half + Math.floor((last - half) / 2)].endDate
  ];
  return validateQuarterBoundaries(proposal, sy) ? null : proposal;
}

/** Quarters whose week table shows the event. Empty if it lies outside all weeks. */
export function quartersOfEvent(event: Pick<PlanEvent, 'start' | 'end'>, sy: Schoolyear): Quarter[] {
  const days = eventDays(event);
  const mondays = new Set(days.map(mondayOfWeek));
  const quarters = computeWeekRows(sy)
    .filter((row) => mondays.has(row.startDate))
    .map((row) => getQuarterForDate(row.startDate, sy));
  return [...new Set(quarters)];
}
