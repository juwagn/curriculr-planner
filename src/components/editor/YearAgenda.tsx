import { Plus } from 'lucide-react';
import { useId, useMemo } from 'react';
import { usePlannerStore } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';
import { computeSchoolweeks } from '@/lib/schoolweeks';
import { mondayOfWeek } from '@/lib/annotations';
import { formatDayMonth } from '@/lib/date-format';
import { isRealDate } from '@/lib/plan-validation';
import { pastelize } from '@/lib/colors';
import type { Category, Holiday, PlanEvent } from '@/types';
import { createOrPlaceAt } from './placement';
import { monthRows, type MonthRow } from './year-months';

const range = (start: string, end: string) =>
  end > start ? `${formatDayMonth(start)}–${formatDayMonth(end)}` : formatDayMonth(start);

interface MonthProps {
  month: MonthRow;
  /** Everything that starts in this month (or, in the first month, before it). */
  entries: { start: string; event?: PlanEvent; holiday?: Holiday }[];
  categories: Map<string, Category>;
  weekLabel(iso: string): string | null;
  createAt: string;
}

function Month({ month, entries, categories, weekLabel, createAt }: MonthProps) {
  const id = useId();
  const openEdit = useUiStore((s) => s.openEditEvent);
  return (
    <section aria-labelledby={id} className="rounded-[var(--radius-default)] border border-[var(--cl-line)] bg-[var(--cl-surface)] p-3">
      <h3 id={id} className="m-0 text-[15px] font-semibold text-[var(--cl-ink-900)]">{month.long}</h3>
      {entries.length === 0 && <p className="my-2 text-[13px] text-[var(--cl-ink-500)]">Keine Termine in diesem Monat.</p>}
      <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
        {entries.map(({ event, holiday }) => {
          if (holiday) {
            return (
              <li key={holiday.id} className="flex flex-wrap gap-x-2 rounded-[var(--radius-input)] border border-[var(--cl-line)] bg-[var(--cl-bg)] px-3 py-2 text-[13px] text-[var(--cl-ink-900)]">
                <span className="tabular-nums">{range(holiday.start, holiday.end)}</span>
                <span className="font-semibold italic">{holiday.label}</span>
              </li>
            );
          }
          const category = event && categories.get(event.categoryId);
          if (!event || !category) return null;
          const week = weekLabel(event.start);
          return (
            <li key={event.id}>
              <button
                type="button"
                data-focus-key={`event:${event.id}`}
                onClick={() => openEdit(event.id)}
                className="flex min-h-11 w-full flex-col items-start gap-0.5 rounded-[var(--radius-input)] px-3 py-2 text-left text-[15px] leading-[1.35] focus-visible:shadow-[var(--cl-focus-ring)] focus-visible:outline-none"
                style={{
                  backgroundColor: pastelize(category.color),
                  borderLeft: `4px solid ${category.color}`,
                  color: 'var(--cl-on-gold)',
                  overflowWrap: 'anywhere'
                }}
              >
                <span className="font-medium">
                  <span className="mr-1.5 font-bold tabular-nums">{range(event.start, event.end)}</span>
                  {event.title}
                </span>
                <span className="text-[12px] leading-4">{category.label}{week && ` · ${week}`}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={() => createOrPlaceAt(createAt)}
        className="mt-1 flex min-h-11 items-center gap-1.5 rounded-[var(--radius-input)] px-2 text-[13px] font-medium text-[var(--cl-marine-800)] hover:bg-[var(--cl-bg)] focus-visible:shadow-[var(--cl-focus-ring)] focus-visible:outline-none"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Termin anlegen
        <span className="sr-only"> im {month.long}</span>
      </button>
    </section>
  );
}

/** Year overview below 1024 px: one list per month instead of the 31-column grid. */
export function YearAgenda() {
  const doc = usePlannerStore((s) => s.doc);
  const weeks = useMemo(
    () => new Map(doc ? computeSchoolweeks(doc.schoolyear).map((w) => [w.startDate, w.index]) : []),
    [doc]
  );
  if (!doc) return null;

  const { firstSchoolDay, lastSchoolDay, holidays } = doc.schoolyear;
  const months = monthRows(firstSchoolDay, lastSchoolDay);
  const first = months[0]?.key ?? '';
  const all = [
    ...holidays.map((holiday) => ({ start: holiday.start, end: holiday.end, holiday })),
    ...doc.events.map((event) => ({ start: event.start, end: event.end, event }))
  ].sort((a, b) => a.start.localeCompare(b.start));
  const weekLabel = (iso: string) => {
    const index = isRealDate(iso) ? weeks.get(mondayOfWeek(iso)) : undefined;
    return index === undefined ? null : `SW ${String(index).padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col gap-3">
      <h2 className="sr-only">Jahresübersicht nach Monaten</h2>
      {months.map((month) => (
        <Month
          key={month.key}
          month={month}
          entries={all.filter((x) => x.start.slice(0, 7) === month.key || (month.key === first && x.start < first && x.end >= first))}
          categories={new Map(doc.categories.map((c) => [c.id, c]))}
          weekLabel={weekLabel}
          createAt={month.key === first ? firstSchoolDay : month.days[0]}
        />
      ))}
    </div>
  );
}
