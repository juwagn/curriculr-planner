import { addDays, addMonths, format, getDay, getDaysInMonth, parseISO, startOfMonth } from 'date-fns';
import type { ISODate } from '@/types';

/** Dates outside these limits are never imported. */
export const MIN_DATE = '2000-01-01';
export const MAX_DATE = '2100-12-31';
/** Upper limit per series, so that an endless rule cannot flood the plan. */
export const MAX_OCCURRENCES = 400;

const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const KNOWN_PARTS = ['FREQ', 'INTERVAL', 'COUNT', 'UNTIL', 'WKST', 'BYDAY', 'BYMONTHDAY', 'BYMONTH', 'BYSETPOS'];

interface ByDay {
  weekday: number;
  /** 1 = first, -1 = last in the month; 0 = every. */
  nth: number;
}

export interface RecurrenceRule {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  interval: number;
  count?: number;
  /** As written in the file; the caller knows the time zone. */
  until?: string;
  weekStart: number;
  byDay: ByDay[];
  byMonthDay: number[];
  byMonth?: number;
  setPos?: number;
}

const iso = (d: Date): ISODate => format(d, 'yyyy-MM-dd');

function intList(raw: string | undefined): number[] {
  return raw ? raw.split(',').map(Number) : [];
}

/** Null means: not supported, the caller has to tell the user. */
export function parseRule(raw: string): RecurrenceRule | null {
  const parts = new Map(raw.trim().toUpperCase().split(';').filter(Boolean).map((p) => {
    const [key = '', value = ''] = p.split('=');
    return [key.trim(), value.trim()] as const;
  }));
  if ([...parts.keys()].some((key) => !KNOWN_PARTS.includes(key))) return null;

  const freq = parts.get('FREQ');
  if (freq !== 'DAILY' && freq !== 'WEEKLY' && freq !== 'MONTHLY' && freq !== 'YEARLY') return null;
  const interval = Number(parts.get('INTERVAL') ?? 1);
  const count = parts.has('COUNT') ? Number(parts.get('COUNT')) : undefined;
  const byMonthDay = intList(parts.get('BYMONTHDAY'));
  const months = intList(parts.get('BYMONTH'));
  const positions = intList(parts.get('BYSETPOS'));
  const weekStart = WEEKDAYS.indexOf(parts.get('WKST') ?? 'MO');
  const byDay: ByDay[] = [];
  for (const entry of parts.get('BYDAY')?.split(',') ?? []) {
    const m = entry.trim().match(/^([+-]?[1-5])?(SU|MO|TU|WE|TH|FR|SA)$/);
    if (!m) return null;
    byDay.push({ weekday: WEEKDAYS.indexOf(m[2]!), nth: Number(m[1] ?? 0) });
  }

  const numbers = [interval, count ?? 1, ...byMonthDay, ...months, ...positions];
  if (numbers.some((n) => !Number.isInteger(n) || n === 0) || interval < 1 || (count ?? 1) < 1 || weekStart < 0) return null;
  if (months.length > 1 || months.some((n) => n < 1 || n > 12) || positions.length > 1) return null;
  if (byDay.length > 0 && byMonthDay.length > 0) return null;
  const perMonth = freq === 'MONTHLY' || (freq === 'YEARLY' && months.length === 1);
  if (!perMonth && (byMonthDay.length > 0 || positions.length > 0 || byDay.some((d) => d.nth !== 0))) return null;
  if (freq === 'YEARLY' ? byDay.length > 0 && !perMonth : months.length > 0) return null;
  if (positions.length > 0 && byDay.length === 0) return null;

  return { freq, interval, count, until: parts.get('UNTIL'), weekStart, byDay, byMonthDay, byMonth: months[0], setPos: positions[0] };
}

/** Matching dates of one month, ascending. */
function datesInMonth(rule: RecurrenceRule, month: Date, startDay: number): Date[] {
  const length = getDaysInMonth(month);
  const all = Array.from({ length }, (_, i) => addDays(month, i));
  if (rule.byDay.length > 0) {
    const hits = all.filter((d, i) => rule.byDay.some(({ weekday, nth }) =>
      weekday === getDay(d) && (nth === 0 || nth === Math.floor(i / 7) + 1 || nth === -Math.floor((length - 1 - i) / 7) - 1)));
    if (rule.setPos === undefined) return hits;
    const hit = hits.at(rule.setPos > 0 ? rule.setPos - 1 : rule.setPos);
    return hit ? [hit] : [];
  }
  const days = rule.byMonthDay.length > 0 ? rule.byMonthDay.map((d) => (d < 0 ? length + 1 + d : d)) : [startDay];
  return all.filter((_, i) => days.includes(i + 1));
}

/** All dates the rule matches in ascending order, up to MAX_DATE; may start before `start`. */
function* candidates(rule: RecurrenceRule, start: Date): Generator<ISODate> {
  const weekdays = rule.byDay.map((d) => d.weekday);
  const last = parseISO(MAX_DATE);
  if (rule.freq === 'DAILY') {
    for (let d = start; d <= last; d = addDays(d, rule.interval)) {
      if (weekdays.length === 0 || weekdays.includes(getDay(d))) yield iso(d);
    }
    return;
  }
  if (rule.freq === 'WEEKLY') {
    const wanted = weekdays.length > 0 ? weekdays : [getDay(start)];
    const firstDay = addDays(start, -((getDay(start) - rule.weekStart + 7) % 7));
    for (let week = firstDay; week <= last; week = addDays(week, 7 * rule.interval)) {
      for (let i = 0; i < 7; i++) {
        const d = addDays(week, i);
        if (wanted.includes(getDay(d))) yield iso(d);
      }
    }
    return;
  }
  const step = rule.freq === 'MONTHLY' ? rule.interval : 12 * rule.interval;
  const first = startOfMonth(start);
  if (rule.byMonth !== undefined) first.setMonth(rule.byMonth - 1);
  for (let month = first; month <= last; month = addMonths(month, step)) {
    for (const d of datesInMonth(rule, month, start.getDate())) yield iso(d);
  }
}

export interface Expansion {
  dates: ISODate[];
  /** True if the series would go on after the last date. */
  truncated: boolean;
}

/** Start dates of a series. The first appointment always belongs to it. */
export function expandRule(rule: RecurrenceRule, start: ISODate, isWithinUntil: (date: ISODate) => boolean): Expansion {
  const dates = start >= MIN_DATE ? [start] : [];
  let counted = 1;
  for (const date of candidates(rule, parseISO(start))) {
    if (date <= start) continue;
    if (!isWithinUntil(date) || (rule.count !== undefined && counted >= rule.count) || date > MAX_DATE) {
      return { dates, truncated: false };
    }
    counted++;
    if (date < MIN_DATE) continue;
    if (dates.length >= MAX_OCCURRENCES) return { dates, truncated: true };
    dates.push(date);
  }
  return { dates, truncated: false };
}
