import { format } from 'date-fns';
import type { PlannerDocument } from '@/types';
import { createEmptyDoc } from '@/stores/planner';
import { mapToEvents, splitValidEvents, type ParsedEvent } from './ics-import';
import { mainSchoolyear, schoolyearOf } from './schoolyear-of';

/**
 * The school year most events belong to, so that one stray event does not move
 * the whole plan. A series counts once per year: an endless one says little
 * about which year the calendar is for.
 */
function planYear(parsed: ParsedEvent[]): number {
  const current = schoolyearOf(format(new Date(), 'yyyy-MM-dd'));
  const perYear = new Map(parsed.map((e) => {
    const uid = e.uid.replace(/\/\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/, '');
    return [`${schoolyearOf(e.start)}|${uid}`, e.start];
  }));
  return mainSchoolyear(perYear.values(), current) ?? current;
}

/** Creates a new plan from an imported calendar. First and last day are estimates the user adjusts in the settings. */
export function buildDocFromIcs(parsed: ParsedEvent[]): PlannerDocument {
  const year = planYear(parsed);
  const label = `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
  const doc = createEmptyDoc(`Import ${label}`, label, `${year}-08-01`, `${year}-08-01`, `${year + 1}-07-31`);
  doc.schoolyear.quarterBoundaries = [`${year}-10-31`, `${year + 1}-01-31`, `${year + 1}-04-15`];
  const fallbackId = (doc.categories.find((c) => c.slug === 'sondertag') ?? doc.categories[0]!).id;
  doc.events = splitValidEvents(mapToEvents(parsed, doc.categories, fallbackId)).valid;
  doc.availableGroups = [...new Set([...doc.availableGroups, ...doc.events.flatMap((e) => e.groups)])];
  return doc;
}
