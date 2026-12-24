import { addDays, format, parseISO } from 'date-fns';
import { addMinutes, minutesBetween, parseDuration, parseMoment, resolveZone, toPlanTime, type Moment, type ZonedMoment } from './ics-datetime';
import { expandRule, MAX_DATE, MAX_OCCURRENCES, MIN_DATE, parseRule } from './ics-recurrence';

export interface ParsedEvent {
  uid: string;
  summary: string;
  start: string;        // YYYY-MM-DD
  end: string;          // YYYY-MM-DD (inclusive)
  allDay: boolean;
  startTime?: string;   // HH:mm
  endTime?: string;
  location?: string;
  description?: string;
  categories: string[];
}

export interface IcsReport {
  events: ParsedEvent[];
  /** German sentences on everything that was skipped or changed, without duplicates. */
  notices: string[];
}

const MAX_DAYS = 400;

interface Property {
  name: string;
  params: Map<string, string>;
  value: string;
}

function unfold(text: string): string[] {
  const lines: string[] = [];
  for (const line of text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) lines[lines.length - 1] += line.slice(1);
    else lines.push(line);
  }
  return lines;
}

/** Single pass, so that an escaped backslash before an "n" does not become a line break. */
function unescapeText(s: string): string {
  return s.replace(/\\([\\;,nN])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c));
}

function splitList(s: string): string[] {
  return (s.match(/(?:\\.|[^\\,])+/g) ?? []).map((part) => unescapeText(part).trim()).filter(Boolean);
}

/** Splits `NAME;PARAM="a:b;c":value`; separators inside quotes do not count. */
function parseLine(line: string): Property | null {
  const pieces: string[] = [];
  let quoted = false;
  let from = 0;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') quoted = !quoted;
    if (quoted || (c !== ';' && c !== ':')) continue;
    pieces.push(line.slice(from, i));
    from = i + 1;
    if (c === ';') continue;
    const [name = '', ...rest] = pieces;
    const params = new Map(rest.map((p) => {
      const eq = p.indexOf('=');
      return [p.slice(0, eq).toUpperCase(), p.slice(eq + 1).replace(/"/g, '')] as const;
    }));
    return { name: name.trim().toUpperCase(), params, value: line.slice(from) };
  }
  return null;
}

/** Properties of every VEVENT; nested components such as VALARM are left out. */
function readEvents(text: string): { components: Property[][]; incomplete: boolean } {
  const components: Property[][] = [];
  let current: Property[] | null = null;
  let nested = 0;
  for (const line of unfold(text)) {
    const p = parseLine(line);
    if (!p) continue;
    const target = p.value.trim().toUpperCase();
    if (!current) {
      if (p.name === 'BEGIN' && target === 'VEVENT') current = [];
    } else if (p.name === 'BEGIN') {
      nested++;
    } else if (p.name === 'END') {
      if (nested > 0) nested--;
      else { components.push(current); current = null; }
    } else if (nested === 0) {
      current.push(p);
    }
  }
  return { components, incomplete: current !== null };
}

const dateDe = (iso: string) => iso.split('-').reverse().join('.');
const shiftDate = (iso: string, days: number) => format(addDays(parseISO(iso), days), 'yyyy-MM-dd');
/** Identifies one appointment of a series in German local time. */
const keyOf = (m: Moment) => (m.time ? `${m.date}T${m.time}` : m.date);

export function parseIcsWithReport(text: string): IcsReport {
  const events: ParsedEvent[] = [];
  const notices = new Set<string>();
  const { components, incomplete } = readEvents(text);
  if (incomplete) notices.add('Die Datei ist unvollständig. Der letzte Eintrag wurde ausgelassen.');

  const read = (p: Property): ZonedMoment | null => {
    const tzid = p.params.get('TZID');
    const zone = tzid ? resolveZone(tzid) : undefined;
    if (zone === null && !/z\s*$/i.test(p.value)) notices.add(`Zeitzone „${tzid}“ ist unbekannt. Die Uhrzeiten wurden unverändert übernommen.`);
    return parseMoment(p.value, zone ?? undefined);
  };
  const readList = (props: Property[], name: string): ZonedMoment[] =>
    props.filter((p) => p.name === name)
      .flatMap((p) => p.value.split(',').map((v) => read({ ...p, value: v.split('/')[0] ?? '' })))
      .filter((m) => m !== null);

  /** Appointments that are replaced (or cancelled) by a separate entry with RECURRENCE-ID. */
  const replaced = new Set<string>();
  for (const props of components) {
    const uid = props.find((p) => p.name === 'UID')?.value;
    for (const m of readList(props, 'RECURRENCE-ID')) replaced.add(`${uid}|${keyOf(toPlanTime(m))}`);
  }

  for (const props of components) {
    const get = (name: string) => props.find((p) => p.name === name);
    const textOf = (name: string) => { const p = get(name); return p && unescapeText(p.value); };
    const summary = textOf('SUMMARY') ?? '(ohne Titel)';
    const label = `„${summary.trim() || '(ohne Titel)'}“`;

    const startProp = get('DTSTART');
    const first = startProp ? read(startProp) : null;
    if (!first) {
      notices.add(`${label}: ohne gültiges Datum, nicht übernommen.`);
      continue;
    }
    const allDay = first.time === undefined;
    const start = toPlanTime(first);
    const at = `${label} (${dateDe(start.date)})`;
    if (get('STATUS')?.value.trim().toUpperCase() === 'CANCELLED') {
      notices.add(`${at}: abgesagt, nicht übernommen.`);
      continue;
    }
    const ruleProps = props.filter((p) => p.name === 'RRULE');
    const isSeries = ruleProps.length > 0;
    // A yearly series may have started long ago and still reach into the plan.
    if (start.date > MAX_DATE || start.date < (isSeries ? '1900-01-01' : MIN_DATE)) {
      notices.add(`${at}: Datum liegt außerhalb der Jahre 2000 bis 2100, nicht übernommen.`);
      continue;
    }

    // Length in minutes; all-day ends are exclusive in the file.
    const endProp = get('DTEND');
    const durationProp = get('DURATION');
    let length: number | null = null;
    if (endProp) {
      const end = read(endProp);
      length = end && minutesBetween(start, toPlanTime(end));
    } else if (durationProp) {
      length = parseDuration(durationProp.value);
    } else if (allDay) {
      length = 0;
    }
    if (length === null) {
      notices.add(`${at}: ohne gültige Endzeit. Das Ende wurde auf den Beginn gesetzt, bitte prüfen.`);
    } else if (length < 0) {
      notices.add(`${at}: Ende lag vor dem Beginn. Das Ende wurde auf den Beginn gesetzt, bitte prüfen.`);
    }
    const minutes = Math.max(0, length ?? 0);
    if (minutes > MAX_DAYS * 24 * 60) {
      notices.add(`${at}: dauert länger als ${MAX_DAYS} Tage, nicht übernommen.`);
      continue;
    }

    let starts: Moment[] = [start];
    if (isSeries) {
      const rule = ruleProps.length === 1 && !get('EXRULE') ? parseRule(ruleProps[0]!.value) : null;
      const until = rule?.until === undefined ? null : parseMoment(rule.until, first.zone);
      if (!rule || (rule.until !== undefined && !until)) {
        notices.add(`${at}: Die Wiederholungsregel wird nicht unterstützt. Nur der erste Termin wurde übernommen.`);
      } else {
        const limit = until && toPlanTime(until);
        const isWithinUntil = (date: string) => {
          if (!limit) return true;
          const occurrence = toPlanTime({ ...first, date });
          return limit.time === undefined || allDay ? occurrence.date <= limit.date : keyOf(occurrence) <= keyOf(limit);
        };
        // Repeat in the time zone of the series, then convert each appointment.
        const { dates, truncated } = expandRule(rule, first.date, isWithinUntil);
        starts = dates.map((date) => toPlanTime({ ...first, date }));
        const lastDate = dates.at(-1);
        if (!lastDate) notices.add(`${at}: Alle Termine der Serie liegen vor dem Jahr 2000, nicht übernommen.`);
        if (lastDate && truncated) notices.add(`${at}: Die Serie hat mehr als ${MAX_OCCURRENCES} Termine. Übernommen bis ${dateDe(lastDate)}.`);
      }
    }
    starts.push(...readList(props, 'RDATE').map(toPlanTime).map((m) => (allDay ? { date: m.date } : { date: m.date, time: m.time ?? start.time })));

    const exceptions = new Set(readList(props, 'EXDATE').map(toPlanTime).map((m) => (allDay ? m.date : keyOf(m))));
    const uid = get('UID')?.value;
    const isReplacement = get('RECURRENCE-ID') !== undefined;
    if (isReplacement && get('RECURRENCE-ID')!.params.get('RANGE')) {
      notices.add(`${at}: Die Änderung gilt laut Datei auch für spätere Termine der Serie. Übernommen wurde sie nur für diesen Termin.`);
    }
    const seen = new Set<string>();
    for (const m of starts) {
      const key = keyOf(m);
      if (seen.has(key) || exceptions.has(key) || exceptions.has(m.date)) continue;
      if (!isReplacement && (replaced.has(`${uid}|${key}`) || replaced.has(`${uid}|${m.date}`))) continue;
      if (m.date < MIN_DATE || m.date > MAX_DATE) continue;
      seen.add(key);

      let end = addMinutes(m, minutes);
      // Midnight at the end belongs to the day before; so does an exclusive all-day end.
      if (end.time === '00:00' && end.date > m.date) end = { date: shiftDate(end.date, -1), time: '23:59' };
      events.push({
        uid: `${uid ?? crypto.randomUUID()}${starts.length > 1 ? `/${key}` : ''}`,
        summary,
        start: m.date,
        end: end.date,
        allDay,
        startTime: m.time,
        endTime: allDay ? undefined : end.time,
        location: textOf('LOCATION'),
        description: textOf('DESCRIPTION'),
        categories: props.filter((p) => p.name === 'CATEGORIES').flatMap((p) => splitList(p.value))
      });
    }
  }
  return { events, notices: [...notices] };
}

export function parseIcs(text: string): ParsedEvent[] {
  return parseIcsWithReport(text).events;
}
