import type { PlannerDocument } from '@/types';
import { createEmptyDoc } from '@/stores/planner';
import { mapToEvents, splitValidEvents, type ParsedEvent } from './ics-import';

/** School years run from 1 August to 31 July; returns the year they start in. */
function schoolyearStart(iso: string): number {
  const year = Number(iso.slice(0, 4));
  return Number(iso.slice(5, 7)) >= 8 ? year : year - 1;
}

/** The school year most events belong to, so that one stray event does not move the whole plan. */
function mainSchoolyear(parsed: ParsedEvent[]): number {
  const counts = new Map<number, number>();
  for (const { start } of parsed) {
    const year = schoolyearStart(start);
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  const [main] = [...counts].sort(([yearA, a], [yearB, b]) => b - a || yearA - yearB);
  return main?.[0] ?? schoolyearStart(new Date().toISOString());
}

/** Creates a new plan from an imported calendar. First and last day are estimates the user adjusts in the settings. */
export function buildDocFromIcs(parsed: ParsedEvent[]): PlannerDocument {
  const year = mainSchoolyear(parsed);
  const label = `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
  const doc = createEmptyDoc(`Import ${label}`, label, `${year}-08-01`, `${year}-08-01`, `${year + 1}-07-31`);
  doc.schoolyear.quarterBoundaries = [`${year}-10-31`, `${year + 1}-01-31`, `${year + 1}-04-15`];
  const fallbackId = (doc.categories.find((c) => c.slug === 'sondertag') ?? doc.categories[0]!).id;
  doc.events = splitValidEvents(mapToEvents(parsed, doc.categories, fallbackId)).valid;
  doc.availableGroups = [...new Set([...doc.availableGroups, ...doc.events.flatMap((e) => e.groups)])];
  return doc;
}
