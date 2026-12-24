import { addDays, format, getDay, parseISO } from 'date-fns';
import type { PlanEvent, PlannerDocument } from '@/types';
import { computeWeekRows } from './schoolweeks';
import { annotationsForWeek, mondayOfWeek } from './annotations';
import { writeXlsx } from './xlsx-writer';

/**
 * Columns A–K are read by the converter of the Terminplan plugin ("SW-Key"
 * format, see __fixtures__/konverter-contract.ts); do not move them. It ignores
 * L–Q, which hold the exact values for people.
 */
const HEADINGS = [
  'SW-Key', 'Montag oder Startdatum', 'SW', 'Schulwoche', 'Wochentag', 'Uhrzeit', 'Endzeit oder Enddatum',
  'Titel', 'Kategorie', 'Ganztägig', 'Anmerkung',
  'Ort', 'Gruppen', 'Startdatum', 'Enddatum', 'Endzeit', 'Notiz'
];
const NO_CATEGORY = 'Ohne Kategorie';
const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

const dateDe = (iso: string) => format(parseISO(iso), 'dd.MM.yyyy');
/** The converter shows title and note in one-line fields that swallow line breaks. */
const oneLine = (text: string, separator: string) => text.trim().split(/\s*[\r\n]+\s*/).join(separator);

function eventRow(e: PlanEvent, monday: string, key: string, week: string, category: string): string[] {
  const singleDay = e.end <= e.start;
  const day = getDay(parseISO(e.start));
  const isWeekend = day === 0 || day === 6;
  const start = e.allDay ? '' : e.startTime ?? '';
  const end = e.allDay ? '' : e.endTime ?? '';
  const groups = e.groups.join(', ');
  const note = [
    e.notes && oneLine(e.notes, ' · '),
    // Column G holds either the end date or the end time.
    !singleDay && end && `Ende: ${dateDe(e.end)}, ${end} Uhr`,
    e.location && `Ort: ${oneLine(e.location, ', ')}`,
    groups && `Gruppen: ${groups}`
  ].filter(Boolean).join(' · ');
  return [
    // The converter adds Mo–Fr to the Monday in B. It takes B as it is for Sa/So and for several days.
    key, singleDay && !isWeekend ? monday : e.start, key, week,
    singleDay ? WEEKDAYS[day]! : '', start, singleDay ? end : e.end,
    oneLine(e.title, ' '), category, e.allDay ? 'Ja' : 'Nein', note,
    e.location ?? '', groups, e.start, e.end, end, e.notes ?? ''
  ];
}

function planRows(doc: PlannerDocument): string[][] {
  const weeks = new Map(computeWeekRows(doc.schoolyear).map((row) => [row.startDate, row]));
  const mondays = new Set([...weeks.keys(), ...doc.events.map((e) => mondayOfWeek(e.start)), ...doc.annotations.map((a) => a.weekStart)]);
  const rows: string[][] = [HEADINGS];
  for (const monday of [...mondays].sort()) {
    const week = weeks.get(monday);
    const key = week?.kind === 'schoolweek' ? `SW ${week.index.toString().padStart(2, '0')}` : '';
    const range = `${format(parseISO(monday), 'dd.MM.')} – ${format(addDays(parseISO(monday), 4), 'dd.MM.yyyy')}`;
    const prefix = week ? (week.kind === 'holiday' ? week.label : '') : 'Außerhalb des Schuljahres';
    const label = [prefix, range].filter(Boolean).join(' · ');
    const notes = annotationsForWeek(doc.annotations, monday).map((a) => a.text).filter((text) => text.trim()).join('\n');
    const events = doc.events
      .filter((e) => mondayOfWeek(e.start) === monday)
      .sort((a, b) => a.start.localeCompare(b.start) || (a.startTime ?? '').localeCompare(b.startTime ?? ''));
    // Without a title the converter does not take the row for an event.
    const heading = HEADINGS.map(() => '');
    heading.splice(0, 4, key, monday, key, label);
    heading[10] = notes;
    // The converter reports rows without week number and title as skipped, so write them only for a note.
    if (key || notes) rows.push(heading);
    for (const e of events) rows.push(eventRow(e, monday, key, label, doc.categories.find((c) => c.id === e.categoryId)?.label ?? NO_CATEGORY));
  }
  return rows;
}

export function buildExcel(doc: PlannerDocument): ArrayBuffer {
  const { schoolyear } = doc;
  // The converter reads holidays from row 3 up to the first empty row.
  const holidayRows = [
    [`Ferien und Feiertage ${schoolyear.label}`],
    ['Bezeichnung', 'Von', 'Bis'],
    ...schoolyear.holidays.map((h) => [h.label, h.start, h.end]),
    [],
    ['Erster Schultag', schoolyear.firstSchoolDay],
    ['Erster Unterrichtstag', schoolyear.firstTeachingDay],
    ['Letzter Schultag', schoolyear.lastSchoolDay]
  ];
  // Without this sheet the converter only knows its own categories.
  const categoryRows = [['Kategorie', 'Farbe'], ...doc.categories.map((c) => [c.label, c.color])];
  const known = new Set(doc.categories.map((c) => c.id));
  if (doc.events.some((e) => !known.has(e.categoryId))) categoryRows.push([NO_CATEGORY, '']);
  return writeXlsx([
    { name: 'Terminplan', rows: planRows(doc) },
    { name: 'Ferien', rows: holidayRows },
    { name: 'Kategorien', rows: categoryRows }
  ]);
}
