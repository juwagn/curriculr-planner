import type { ISODate } from '@/types';

/** A date with optional wall-clock time (HH:mm). Without `time` it is an all-day value. */
export interface Moment {
  date: ISODate;
  time?: string;
}

/** A moment as written in the file: `zone` is an IANA name, or absent for local time. */
export interface ZonedMoment extends Moment {
  zone?: string;
}

const PLAN_ZONE = 'Europe/Berlin';
const MINUTE = 60_000;
const MAX_ZONE_LENGTH = 100;
const formatters = new Map<string, Intl.DateTimeFormat | null>();

function formatterFor(zone: string): Intl.DateTimeFormat | null {
  let formatter = formatters.get(zone);
  if (formatter === undefined) {
    try {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: zone, hourCycle: 'h23',
        year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
      });
    } catch {
      formatter = null;
    }
    formatters.set(zone, formatter);
  }
  return formatter;
}

/** Maps a TZID to a zone Intl knows. Null: unknown, the time has to stay as written. */
export function resolveZone(tzid: string): string | null {
  if (tzid.length > MAX_ZONE_LENGTH) return null;
  if (formatterFor(tzid)) return tzid;
  // Some programs prefix the name: /example.org/20250101/Europe/Berlin
  const suffix = tzid.match(/[A-Za-z_]+\/[A-Za-z_]+$/)?.[0];
  if (suffix && formatterFor(suffix)) return suffix;
  // Windows and Outlook names for Central European time.
  if (/W\. Europe|Central Europe|Romance|UTC\+01:00/i.test(tzid)) return PLAN_ZONE;
  return null;
}

/** Parses `20260915`, `20260915T140000` or `20260915T120000Z`. Null for anything else, e.g. 30 February. */
export function parseMoment(raw: string, zone?: string): ZonedMoment | null {
  const m = raw.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(?:\d{2})?(Z?))?$/i);
  if (!m) return null;
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null;
  if (m[4] === undefined) return { date };
  if (Number(m[4]) > 23 || Number(m[5]) > 59) return null;
  return { date, time: `${m[4]}:${m[5]}`, zone: m[6] ? 'UTC' : zone };
}

/** Wall clock as a number that can be added to and compared; not a real instant. */
function toNumber(m: Moment): number {
  return Date.parse(`${m.date}T${m.time ?? '00:00'}:00Z`);
}

function fromNumber(value: number): Required<Moment> {
  const iso = new Date(value).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

export function minutesBetween(a: Moment, b: Moment): number {
  return (toNumber(b) - toNumber(a)) / MINUTE;
}

export function addMinutes(m: Moment, minutes: number): Required<Moment> {
  return fromNumber(toNumber(m) + minutes * MINUTE);
}

function offsetAt(formatter: Intl.DateTimeFormat, instant: number): number {
  const parts = Object.fromEntries(formatter.formatToParts(instant).map((p) => [p.type, p.value]));
  const wall = Date.parse(`${parts.year!.padStart(4, '0')}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`);
  return wall - instant;
}

/** Converts to German local time, including daylight saving and a possible change of date. */
export function toPlanTime({ date, time, zone }: ZonedMoment): Moment {
  const source = zone ? formatterFor(zone) : null;
  const target = formatterFor(PLAN_ZONE);
  if (time === undefined || !source || !target || zone === PLAN_ZONE) return { date, time };
  // Placeholder years such as 0001 or 9999 would leave the range of four-digit years.
  if (date < '1000' || date > '9000') return { date, time };
  const wall = toNumber({ date, time });
  // The offset depends on the instant and vice versa, so refine the first guess once.
  const guess = wall - offsetAt(source, wall);
  const instant = wall - offsetAt(source, guess);
  return fromNumber(instant + offsetAt(target, instant));
}

/** Minutes of an RFC 5545 duration such as `PT1H30M`, `P2D` or `P1W`; null if malformed. */
export function parseDuration(raw: string): number | null {
  const m = raw.trim().match(/^([+-]?)P(?=\d|T\d)(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/i);
  if (!m) return null;
  const [weeks, days, hours, minutes] = m.slice(2).map((n) => Number(n ?? 0));
  const total = ((weeks! * 7 + days!) * 24 + hours!) * 60 + minutes!;
  return m[1] === '-' ? -total : total;
}
