import type { ISODate } from '@/types';

/** School years run from 1 August to 31 July; returns the year they start in. */
export function schoolyearOf(iso: ISODate): number {
  const year = Number(iso.slice(0, 4));
  return Number(iso.slice(5, 7)) >= 8 ? year : year - 1;
}

/** The school year most dates belong to; on a tie the one closest to `current`. Null without dates. */
export function mainSchoolyear(dates: Iterable<ISODate>, current: number): number | null {
  const counts = new Map<number, number>();
  for (const date of dates) counts.set(schoolyearOf(date), (counts.get(schoolyearOf(date)) ?? 0) + 1);
  const [main] = [...counts].sort(([yearA, a], [yearB, b]) => b - a || Math.abs(yearA - current) - Math.abs(yearB - current) || yearA - yearB);
  return main?.[0] ?? null;
}
