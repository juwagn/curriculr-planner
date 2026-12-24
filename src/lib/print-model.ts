import { addDays, format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';
import { computeWeekRows, getQuarterRange, getQuarterForDate, isHoliday } from './schoolweeks';
import type { PlanEvent, PlannerDocument } from '@/types';
import type { WeekRow } from './schoolweeks';
import { annotationsForWeek, sortAnnotations } from './annotations';

export type PrintScope = 'currentQuarter' | 'allQuarters';

export interface PrintEvent {
  title: string;
  time?: string;
  color: string;
  category?: string;
}

export interface PrintCell {
  events: PrintEvent[];
  ferien?: boolean;
  /** Name of the holiday on this day. */
  holidayLabel?: string;
}

export interface PrintWeekendDay {
  dayLabel: string;
  events: PrintEvent[];
}

export interface PrintWeekRow {
  type: 'week';
  swIndex: string;
  dateRange: string;
  cells: [PrintCell, PrintCell, PrintCell, PrintCell, PrintCell];
  /** Only weekend days with events. */
  weekend?: PrintWeekendDay[];
  /** Set for a week that lies completely in the holidays but has events or notes. */
  holidayLabel?: string;
  annotation?: string;
}

export interface PrintHolidayRow {
  type: 'holiday';
  label: string;
  dateRange: string;
}

export interface PrintSection {
  quarterIndex: 1 | 2 | 3 | 4;
  quarterLabel: string;
  rows: (PrintWeekRow | PrintHolidayRow)[];
}

/** Events and notes the week tables cannot show. */
export interface PrintOutside {
  events: (PrintEvent & { dateRange: string })[];
  notes: { dateRange: string; text: string }[];
}

export interface PrintModel {
  schoolName: string;
  schoolInfo?: string;
  docName: string;
  schoolyearLabel: string;
  sections: PrintSection[];
  outside?: PrintOutside;
  printedAt: string;
}

function fmtDot(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}.${m}.`;
}

const plusDays = (iso: string, days: number) => format(addDays(parseISO(iso), days), 'yyyy-MM-dd');
const weekRange = (monday: string) => `${fmtDot(monday)}–${fmtDot(plusDays(monday, 4))}`;

function toPrintEvent(doc: PlannerDocument, ev: PlanEvent, time?: string): PrintEvent {
  const cat = doc.categories.find((c) => c.id === ev.categoryId);
  return { title: ev.title, time, color: cat?.color ?? 'var(--cl-border)', category: cat?.label };
}

/** Looks up the printed day in the events, so the length of an event does not matter. */
function eventsOn(doc: PlannerDocument, iso: string): PrintEvent[] {
  return doc.events
    .filter((ev) => ev.start <= iso && iso <= ev.end)
    .sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''))
    .map((ev) => {
      // An event over several days starts on the first and ends on the last one.
      const time = ev.start === iso ? ev.startTime : ev.end === iso ? `bis ${ev.endTime}` : undefined;
      return toPrintEvent(doc, ev, ev.allDay ? undefined : time);
    });
}

function buildRow(doc: PlannerDocument, row: WeekRow): PrintWeekRow | PrintHolidayRow {
  const { holidays } = doc.schoolyear;
  const feiertage = holidays.filter((h) => h.type === 'feiertag');
  const dayAt = (offset: number) => plusDays(row.startDate, offset);

  const cellAt = (offset: number): PrintCell => {
    const iso = dayAt(offset);
    const feiertag = isHoliday(iso, feiertage);
    const holiday = feiertag ?? isHoliday(iso, holidays);
    // In a full holiday week the name stands once at the start of the row.
    const label = row.kind === 'holiday' ? feiertag?.label : holiday?.label;
    return { events: eventsOn(doc, iso), ferien: holidays.some((h) => h.type === 'ferien' && isHoliday(iso, [h])), holidayLabel: label };
  };
  const cells: PrintWeekRow['cells'] = [cellAt(0), cellAt(1), cellAt(2), cellAt(3), cellAt(4)];
  const weekend = ([['Sa', 5], ['So', 6]] as const)
    .map(([name, offset]) => ({ dayLabel: `${name} ${fmtDot(dayAt(offset))}`, events: eventsOn(doc, dayAt(offset)) }))
    .filter((day) => day.events.length > 0);
  const annotation = annotationsForWeek(doc.annotations, row.startDate)
    .map((item) => item.text)
    .filter((text) => text.trim().length > 0)
    .join('\n');

  const dateRange = weekRange(row.startDate);
  if (row.kind === 'holiday' && !annotation && weekend.length === 0 && cells.every((c) => c.events.length === 0)) {
    return { type: 'holiday', label: row.label, dateRange };
  }
  return {
    type: 'week',
    swIndex: row.kind === 'schoolweek' ? row.index.toString().padStart(2, '0') : '–',
    dateRange,
    cells,
    weekend: weekend.length > 0 ? weekend : undefined,
    holidayLabel: row.kind === 'holiday' ? row.label : undefined,
    annotation: annotation || undefined
  };
}

function buildSection(
  doc: PlannerDocument,
  quarter: 1 | 2 | 3 | 4,
  allWeekRows: WeekRow[]
): PrintSection {
  const range = getQuarterRange(quarter, doc.schoolyear);
  const rows = allWeekRows
    .filter((r) => getQuarterForDate(r.startDate, doc.schoolyear) === quarter)
    .map((row) => buildRow(doc, row));

  const startFmt = format(parseISO(range.startDate), 'MMM yyyy', { locale: de });
  const endFmt = format(parseISO(range.endDate), 'MMM yyyy', { locale: de });
  const quarterLabel = `${quarter}. Quartal · ${startFmt} – ${endFmt}`;

  return { quarterIndex: quarter, quarterLabel, rows };
}

/** Everything that lies at least partly before the first or after the last printed week. */
function buildOutside(doc: PlannerDocument, weeks: WeekRow[]): PrintOutside | undefined {
  const first = weeks[0]?.startDate ?? '9999-12-31';
  const lastWeek = weeks.at(-1);
  const last = lastWeek ? plusDays(lastWeek.startDate, 6) : '';
  const dateDe = (iso: string) => iso.split('-').reverse().join('.');

  const events = doc.events
    .filter((ev) => ev.start < first || ev.end > last)
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((ev) => ({
      ...toPrintEvent(doc, ev, ev.allDay ? undefined : `${ev.startTime}–${ev.endTime}`),
      dateRange: ev.start === ev.end ? dateDe(ev.start) : `${dateDe(ev.start)}–${dateDe(ev.end)}`
    }));
  const known = new Set(weeks.map((w) => w.startDate));
  const notes = sortAnnotations(doc.annotations)
    .filter((a) => !known.has(a.weekStart) && a.text.trim().length > 0)
    .map((a) => ({ dateRange: `Woche ab ${dateDe(a.weekStart)}`, text: a.text }));
  return events.length + notes.length > 0 ? { events, notes } : undefined;
}

export function buildPrintModel(
  doc: PlannerDocument,
  scope: PrintScope,
  currentQuarter: 1 | 2 | 3 | 4
): PrintModel {
  const allWeekRows = computeWeekRows(doc.schoolyear);
  const quarters: (1 | 2 | 3 | 4)[] =
    scope === 'allQuarters' ? [1, 2, 3, 4] : [currentQuarter];

  return {
    schoolName: doc.meta.schoolName ?? doc.meta.name,
    schoolInfo: doc.meta.schoolInfo,
    docName: doc.meta.name,
    schoolyearLabel: doc.schoolyear.label,
    sections: quarters.map((q) => buildSection(doc, q, allWeekRows)),
    outside: scope === 'allQuarters' ? buildOutside(doc, allWeekRows) : undefined,
    printedAt: format(new Date(), 'yyyy-MM-dd')
  };
}
