import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';
import type { ISODate } from '@/types';
import { isRealDate } from './plan-validation';

const safe = (iso: ISODate, pattern: string) =>
  isRealDate(iso) ? format(parseISO(iso), pattern, { locale: de }) : iso;

/** 05.10. */
export const formatDayMonth = (iso: ISODate): string => safe(iso, 'dd.MM.');
/** 05.10.2026 */
export const formatDate = (iso: ISODate): string => safe(iso, 'dd.MM.yyyy');
/** Montag, 5. Oktober 2026 */
export const formatLongDate = (iso: ISODate): string => safe(iso, 'EEEE, d. MMMM yyyy');
