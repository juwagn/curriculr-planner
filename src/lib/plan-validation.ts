import { addDays, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';
import type { Holiday, ISODate, PlanEvent, Schoolyear } from '@/types';

/**
 * Plausibility rules for data that is newly entered or imported. They are stricter than
 * the Zod schemas on purpose: the schemas also guard already stored plans, which must keep
 * loading.
 */
export const MIN_YEAR = 2000;
export const MAX_YEAR = 2100;
export const MAX_EVENT_DAYS = 400;
/** The WordPress plugin refuses longer schoolyears. */
export const MAX_SCHOOLYEAR_DAYS = 550;
/** Backups made before that limit was known must keep loading. */
const MAX_IMPORTED_SCHOOLYEAR_DAYS = 731;

/** Hard stop for loops over the weeks of a stored schoolyear, whatever its dates are. */
export const MAX_SCHOOLYEAR_WEEKS = 200;

export function isRealDate(iso: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && isValid(parseISO(iso));
}

/** Local calendar day, not the UTC one (which is yesterday shortly after midnight). */
export function todayIso(now: Date = new Date()): ISODate {
  return format(now, 'yyyy-MM-dd');
}

/** German message for an unusable date, or null. */
export function dateProblem(iso: string, name: string): string | null {
  if (!iso) return `${name} bitte vollständig angeben.`;
  if (!isRealDate(iso)) return `${name}: Dieses Datum gibt es nicht.`;
  const year = Number(iso.slice(0, 4));
  if (year < MIN_YEAR || year > MAX_YEAR) {
    return `${name}: Bitte ein Jahr zwischen ${MIN_YEAR} und ${MAX_YEAR} angeben.`;
  }
  return null;
}

export function isPlausibleDate(iso: string): boolean {
  return dateProblem(iso, '') === null;
}

export type EventField = 'title' | 'start' | 'end' | 'startTime' | 'endTime' | 'categoryId';
export type EventErrors = Partial<Record<EventField, string>>;

/** Rules of the event dialog. The keys come in the order of the form. */
export function validateEvent(e: PlanEvent, categoryIds: string[]): EventErrors {
  const errors: EventErrors = {};
  if (!e.title.trim()) errors.title = 'Bitte einen Titel eingeben.';
  const start = dateProblem(e.start, 'Startdatum');
  const end = dateProblem(e.end, 'Enddatum');
  if (start) errors.start = start;
  if (end) errors.end = end;
  if (!start && !end) {
    if (e.end < e.start) errors.end = 'Das Enddatum liegt vor dem Startdatum.';
    else if (differenceInCalendarDays(parseISO(e.end), parseISO(e.start)) >= MAX_EVENT_DAYS) {
      errors.end = `Ein Termin kann höchstens ${MAX_EVENT_DAYS} Tage dauern.`;
    }
  }
  if (!e.allDay) {
    if (!e.startTime) errors.startTime = 'Bitte eine Startzeit angeben.';
    if (!e.endTime) errors.endTime = 'Bitte eine Endzeit angeben.';
    if (e.startTime && e.endTime && e.start === e.end && e.endTime < e.startTime) {
      errors.endTime = 'Die Endzeit liegt vor der Startzeit.';
    }
  }
  if (!categoryIds.includes(e.categoryId)) errors.categoryId = 'Bitte eine Kategorie auswählen.';
  return errors;
}

/** Moves a date range so that it starts on `newStart` and keeps its length. */
export function shiftRange(
  range: { start: ISODate; end: ISODate },
  newStart: ISODate
): { start: ISODate; end: ISODate } {
  const delta = differenceInCalendarDays(parseISO(newStart), parseISO(range.start));
  return { start: newStart, end: format(addDays(parseISO(range.end), delta), 'yyyy-MM-dd') };
}

/** `field` names the input: a Schoolyear key or `<holidayId>:label|start|end`. */
export interface FieldProblem {
  field: string;
  message: string;
}

type SchoolyearDates = Pick<Schoolyear, 'firstSchoolDay' | 'firstTeachingDay' | 'lastSchoolDay'>;

/** Dates no plan can work with. Without `maxDays` as mild as imported backups need it. */
export function schoolyearDatesProblem(sy: SchoolyearDates, maxDays = MAX_IMPORTED_SCHOOLYEAR_DAYS): FieldProblem | null {
  const names: [keyof SchoolyearDates, string][] = [
    ['firstSchoolDay', 'Erster Schultag'],
    ['firstTeachingDay', 'Erster Unterrichtstag'],
    ['lastSchoolDay', 'Letzter Schultag']
  ];
  for (const [field, name] of names) {
    const message = dateProblem(sy[field], name);
    if (message) return { field, message };
  }
  if (sy.lastSchoolDay <= sy.firstSchoolDay) {
    return { field: 'lastSchoolDay', message: 'Der letzte Schultag muss nach dem ersten Schultag liegen.' };
  }
  if (differenceInCalendarDays(parseISO(sy.lastSchoolDay), parseISO(sy.firstSchoolDay)) > maxDays) {
    return { field: 'lastSchoolDay', message: maxDays === MAX_SCHOOLYEAR_DAYS
        ? `Ein Schuljahr kann höchstens ${maxDays} Tage dauern.`
        : 'Der Zeitraum des Schuljahres ist zu lang.'
    };
  }
  return null;
}

/** Form rules for the schoolyear basics, used by the wizard and the settings. */
export function validateSchoolyear(
  sy: SchoolyearDates & { label: string; holidays: Holiday[] }
): FieldProblem | null {
  if (!sy.label.trim()) return { field: 'label', message: 'Bitte eine Bezeichnung für das Schuljahr eingeben.' };
  const dates = schoolyearDatesProblem(sy, MAX_SCHOOLYEAR_DAYS);
  if (dates) return dates;
  if (sy.firstTeachingDay < sy.firstSchoolDay) {
    return { field: 'firstTeachingDay', message: 'Erster Unterrichtstag muss ≥ Erster Schultag sein.' };
  }
  if (sy.firstTeachingDay > sy.lastSchoolDay) {
    return { field: 'firstTeachingDay', message: 'Der erste Unterrichtstag liegt nach dem letzten Schultag.' };
  }
  for (const h of sy.holidays) {
    if (!h.label.trim()) return { field: `${h.id}:label`, message: 'Jede Ferienzeile braucht eine Bezeichnung.' };
    const start = dateProblem(h.start, `Ferien „${h.label}“, Beginn`);
    if (start) return { field: `${h.id}:start`, message: start };
    const end = dateProblem(h.end, `Ferien „${h.label}“, Ende`);
    if (end) return { field: `${h.id}:end`, message: end };
    if (h.end < h.start) {
      return { field: `${h.id}:end`, message: `Ferien „${h.label}“: Das Ende liegt vor dem Beginn.` };
    }
  }
  return null;
}

const AREA: Record<string, string> = {
  schoolyear: 'Schuljahr',
  holidays: 'Ferien',
  categories: 'Kategorie',
  events: 'Termin',
  annotations: 'Notiz',
  availableGroups: 'Gruppe',
  ignoredConflicts: 'Ausgeblendeter Konflikt',
  templates: 'Vorlage',
  meta: 'Plan'
};

const FIELD: Record<string, string> = {
  label: 'Bezeichnung',
  name: 'Name',
  title: 'Titel',
  start: 'Startdatum',
  end: 'Enddatum',
  startTime: 'Startzeit',
  endTime: 'Endzeit',
  categoryId: 'Kategorie',
  color: 'Farbe',
  firstSchoolDay: 'Erster Schultag',
  firstTeachingDay: 'Erster Unterrichtstag',
  lastSchoolDay: 'Letzter Schultag',
  quarterBoundaries: 'Quartalsgrenzen',
  weekStart: 'Schulwoche',
  text: 'Text'
};

/** Short German place name for a schema issue path, e.g. `Termin 4, Feld „Enddatum“`. */
export function describePath(path: readonly PropertyKey[]): string {
  const parts: string[] = [];
  let field = '';
  for (const key of path) {
    if (typeof key === 'number') {
      if (parts.length > 0 && !field) parts[parts.length - 1] += ` ${key + 1}`;
    } else if (AREA[String(key)] && !field) parts.push(AREA[String(key)]);
    else field = FIELD[String(key)] ?? String(key);
  }
  if (field) parts.push(`Feld „${field}“`);
  return parts.join(', ') || 'Aufbau der Datei';
}

/** The document does not match the schema; the message names the field in German. */
export class InvalidDocError extends Error {
  constructor(path: readonly PropertyKey[]) {
    super(`${describePath(path)} fehlt oder ist ungültig.`);
    this.name = 'InvalidDocError';
  }
}
