import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { Category, PlanEvent, Schoolyear, UUID } from '@/types';
import { PlanEventSchema } from './schemas';
import type { ParsedEvent } from './ics-parse';

export { parseIcs, parseIcsWithReport } from './ics-parse';
export type { IcsReport, ParsedEvent } from './ics-parse';
export type { DateWindow } from './ics-recurrence';

// ─── mapToEvents + shiftToSchoolyear ──────────────────────────────────────────

/**
 * The ICS export appends "Gruppen: …" as the last line of the description. Take
 * only that line apart again, so that a re-import does not repeat the groups in the notes.
 */
function splitDescription(desc?: string): { groups: string[]; notes?: string } {
  const lines = desc?.trimEnd().split('\n') ?? [];
  const last = lines.at(-1) ?? '';
  const groups = last.toLowerCase().startsWith('gruppen:')
    ? last.slice('gruppen:'.length).split(',').map((s) => s.trim()).filter(Boolean)
    : [];
  if (groups.length === 0) return { groups, notes: desc };
  return { groups, notes: lines.slice(0, -1).join('\n').trim() || undefined };
}

function matchCategory(p: ParsedEvent, categories: Category[], fallbackId: UUID): UUID {
  for (const label of p.categories) {
    const hit = categories.find((c) => c.label.toLowerCase() === label.toLowerCase());
    if (hit) return hit.id;
  }
  const hay = `${p.summary} ${p.description ?? ''}`.toLowerCase();
  for (const c of categories) {
    if (c.keywords.some((k) => k && hay.includes(k.toLowerCase()))) return c.id;
  }
  return fallbackId;
}

export function mapToEvents(parsed: ParsedEvent[], categories: Category[], fallbackCategoryId: UUID): PlanEvent[] {
  return parsed.map((p) => {
    const title = p.summary.trim() || '(ohne Titel)';
    // A timed event needs BOTH times; otherwise degrade to all-day so the result
    // stays valid against PlanEventSchema (which rejects timed events missing a time).
    const hasBothTimes = !p.allDay && !!p.startTime && !!p.endTime;
    const allDay = p.allDay || !hasBothTimes;
    const { groups, notes } = splitDescription(p.description);
    return {
      id: crypto.randomUUID(),
      title,
      start: p.start,
      end: p.end,
      allDay,
      startTime: allDay ? undefined : p.startTime,
      endTime: allDay ? undefined : p.endTime,
      categoryId: matchCategory(p, categories, fallbackCategoryId),
      location: p.location,
      notes,
      groups
    };
  });
}

/**
 * Shift every event by a whole number of weeks so the earliest event lands on or
 * after the target's firstSchoolDay while keeping its weekday. Relative spacing is
 * preserved (all events move by the same delta).
 */
export function shiftToSchoolyear(events: PlanEvent[], target: Schoolyear): PlanEvent[] {
  if (events.length === 0) return events;
  const minStart = events.reduce((m, e) => (e.start < m ? e.start : m), events[0].start);
  const rawDelta = differenceInCalendarDays(parseISO(target.firstSchoolDay), parseISO(minStart));
  const weekDelta = Math.ceil(rawDelta / 7) * 7;
  const shift = (iso: string) => format(addDays(parseISO(iso), weekDelta), 'yyyy-MM-dd');
  return events.map((e) => ({ ...e, start: shift(e.start), end: shift(e.end) }));
}

/** Partition events by PlanEventSchema so one bad import cannot block saving the whole doc. */
export function splitValidEvents(events: PlanEvent[]): { valid: PlanEvent[]; invalid: PlanEvent[] } {
  const valid: PlanEvent[] = [];
  const invalid: PlanEvent[] = [];
  for (const e of events) (PlanEventSchema.safeParse(e).success ? valid : invalid).push(e);
  return { valid, invalid };
}
