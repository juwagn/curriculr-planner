import { format, getDaysInMonth } from 'date-fns';
import { de } from 'date-fns/locale';
import type { ISODate } from '@/types';

export interface MonthRow {
  /** "2026-09" */
  key: string;
  /** "Sep 2026" */
  short: string;
  /** "September 2026" */
  long: string;
  days: ISODate[];
}

const SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

/** Stops an absurd stored schoolyear (year 0026) from rendering thousands of months. */
const MAX_MONTHS = 48;

/** All months the schoolyear touches, each with all its days. */
export function monthRows(firstISO: ISODate, lastISO: ISODate): MonthRow[] {
  const rows: MonthRow[] = [];
  let [year, month] = firstISO.split('-').map(Number);
  const last = lastISO.slice(0, 7);
  while (rows.length < MAX_MONTHS) {
    const key = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
    if (!(key <= last)) break;
    const first = new Date(year, month - 1, 1);
    rows.push({
      key,
      short: `${SHORT[month - 1]} ${year}`,
      long: format(first, 'MMMM yyyy', { locale: de }),
      days: Array.from({ length: getDaysInMonth(first) }, (_, i) => `${key}-${String(i + 1).padStart(2, '0')}`)
    });
    month++;
    if (month > 12) {
      month = 1;
      year++;
    }
  }
  return rows;
}
