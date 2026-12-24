import { memo, useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Plus, StickyNote } from 'lucide-react';
import { Tooltip as TooltipPrimitive } from 'radix-ui';
import { usePlannerStore } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';
import { useIsNarrow } from '@/hooks/useMediaQuery';
import { computeSchoolweeks, isHoliday } from '@/lib/schoolweeks';
import { groupEventsByDay } from '@/lib/event-days';
import { categoryCodes } from '@/lib/category-codes';
import { pastelize } from '@/lib/colors';
import { formatLongDate } from '@/lib/date-format';
import { todayIso } from '@/lib/plan-validation';
import type { Category, Holiday, PlanEvent } from '@/types';
import { DayEventsPopover } from './DayEventsPopover';
import { createOrPlaceAt } from './placement';
import { useRovingGrid } from './roving-grid';
import { YearAgenda } from './YearAgenda';
import { monthRows } from './year-months';

// taste-skill-ignore: Ferien-Schraffur ist eine Datenmarkierung
const FERIEN_HATCH =
  'repeating-linear-gradient(45deg, var(--color-ferien-a) 0 3px, var(--color-ferien-b) 3px 6px)';

// Borders instead of background fills: they keep 3:1 and survive forced-colors.
const FERIEN_LINE = 'block border-b-2 border-solid border-[var(--color-ink-500)]';
const FEIERTAG_MARK = 'block size-2 border-2 border-solid border-[var(--color-ink-500)]';

const NO_EVENTS: PlanEvent[] = [];
const COLUMNS = Array.from({ length: 31 }, (_, i) => i + 1);

/** "Dienstag, 15. September 2026, 2 Termine: Wandertag (Ausflug), …" */
function cellName(iso: string, events: PlanEvent[], categories: Map<string, Category>, holiday: Holiday | null, noteCount: number): string {
  const parts = [formatLongDate(iso)];
  if (holiday) parts.push(holiday.label);
  if (events.length > 0) {
    const list = events.map((e) => `${e.title} (${categories.get(e.categoryId)?.label ?? 'ohne Kategorie'})`);
    parts.push(`${events.length === 1 ? 'Termin' : `${events.length} Termine`}: ${list.join(', ')}`);
  }
  if (noteCount > 0) parts.push(`${noteCount} ${noteCount === 1 ? 'Notiz' : 'Notizen'} in dieser Schulwoche`);
  return parts.join(', ');
}

interface GridCellProps {
  iso: string;
  events: PlanEvent[];
  holiday: Holiday | null;
  categories: Map<string, Category>;
  codes: Map<string, string>;
  noteCount: number;
  tabbable: boolean;
}

/** Clicks and keys are handled by the table, see `YearTable`. */
const GridCell = memo(function GridCell({ iso, events, holiday, categories, codes, noteCount, tabbable }: GridCellProps) {
  const { isOver, setNodeRef } = useDroppable({ id: `cell:${iso}`, data: { type: 'cell', iso } });

  const first = events[0];
  const color = first && categories.get(first.categoryId)?.color;
  const isFerien = holiday?.type === 'ferien';
  const isFeiertag = holiday?.type === 'feiertag';
  const cellStyle: React.CSSProperties = color
    ? { backgroundColor: pastelize(color) }
    : isFerien
      ? { backgroundImage: FERIEN_HATCH }
      : isFeiertag
        ? { backgroundColor: 'var(--color-feiertag-bg)' }
        : {};

  const cell = (
    <td
      ref={setNodeRef}
      tabIndex={tabbable ? 0 : -1}
      data-cell-id={iso}
      aria-label={cellName(iso, events, categories, holiday, noteCount)}
      data-has-event={first ? 'true' : 'false'}
      data-event-count={events.length}
      title={!first && holiday ? holiday.label : undefined}
      className={
        'group relative min-w-6 cursor-pointer border border-[var(--color-ink-200)] text-center focus-visible:z-[1] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-marine-800)] ' +
        (isOver ? 'ring-2 ring-inset ring-[var(--color-marine-500)] ' : '')
      }
      style={cellStyle}
    >
      {first && (
        <span className="pointer-events-none text-[12px] font-semibold text-[var(--cl-on-gold)]">{codes.get(first.categoryId) ?? '?'}</span>
      )}
      {isFerien && <span className={`pointer-events-none absolute inset-x-0 bottom-0 ${FERIEN_LINE}`} />}
      {isFeiertag && <span className={`pointer-events-none absolute right-0.5 top-0.5 ${FEIERTAG_MARK}`} />}
      {events.length > 1 && (
        <span className="pointer-events-none absolute left-0 top-0 rounded-br bg-[var(--color-marine-800)] px-[3px] text-[12px] font-semibold leading-tight text-[var(--color-paper-card)]">
          {events.length}
        </span>
      )}
      {noteCount > 0 && (
        <span className="pointer-events-none absolute bottom-0 left-0 rounded-tr bg-[var(--color-gelb-500)] px-[3px] text-[12px] font-semibold leading-tight text-[var(--cl-on-gold)]">
          <StickyNote className="inline h-3 w-3" aria-hidden="true" />{noteCount > 1 ? noteCount : ''}
        </span>
      )}
      {first && (
        // Mouse shortcut; by keyboard "Termin anlegen" in the header does the same.
        <button
          type="button"
          data-add
          tabIndex={-1}
          aria-label={`Weiteren Termin am ${formatLongDate(iso)} anlegen`}
          title="Weiteren Termin anlegen"
          className="absolute bottom-0.5 right-0.5 hidden h-4 w-4 items-center justify-center rounded-full bg-[var(--color-marine-800)] text-[var(--color-paper-card)] hover:opacity-90 group-hover:flex"
        >
          <Plus className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
        </button>
      )}
    </td>
  );

  if (!first) return cell;

  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{cell}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side="top"
          sideOffset={4}
          className="z-50 rounded-lg border border-[var(--cl-line)] px-3 py-2 text-xs shadow-[var(--cl-shadow-float)]"
          style={{ background: 'var(--cl-surface)', color: 'var(--cl-ink-900)', maxWidth: 240 }}
        >
          <p className="mb-1.5 text-[12px] font-semibold text-[var(--cl-ink-500)]">{formatLongDate(iso)}</p>
          {events.map((ev, i) => {
            const cat = categories.get(ev.categoryId);
            return (
              <div key={ev.id} className={i > 0 ? 'mt-1.5 border-t border-[var(--cl-line)] pt-1.5' : ''}>
                <span className="block font-semibold leading-tight">{ev.title}</span>
                {cat && (
                  <span
                    className="mt-0.5 inline-block rounded-[var(--radius-input)] px-1.5 py-px text-[12px] font-medium"
                    style={{ background: pastelize(cat.color), color: 'var(--cl-on-gold)' }}
                  >
                    {cat.label}
                  </span>
                )}
              </div>
            );
          })}
          <TooltipPrimitive.Arrow className="fill-[var(--cl-surface)]" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
});

function Legend({ categories, codes }: { categories: Category[]; codes: Map<string, string> }) {
  return (
    <ul aria-label="Legende" className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[12px] text-[var(--color-ink-500)]">
      {categories.map((c) => (
        <li key={c.id} className="inline-flex items-center gap-1.5">
          <span
            className="inline-block min-w-6 rounded-[2px] border border-[var(--cl-border)] px-0.5 text-center font-semibold text-[var(--cl-on-gold)]"
            style={{ backgroundColor: pastelize(c.color) }}
          >
            {codes.get(c.id)}
          </span>
          {c.label}
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5">
        <span className="flex h-3.5 w-5 flex-col justify-end" style={{ backgroundImage: FERIEN_HATCH }} aria-hidden="true">
          <span className={FERIEN_LINE} />
        </span>
        Ferien
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span className="flex h-3.5 w-5 justify-end p-0.5" style={{ backgroundColor: 'var(--color-feiertag-bg)' }} aria-hidden="true">
          <span className={FEIERTAG_MARK} />
        </span>
        Feiertag
      </li>
    </ul>
  );
}

function YearTable() {
  const doc = usePlannerStore((s) => s.doc);
  const [chosenDay, setChosenDay] = useState<{ iso: string; cell: HTMLElement } | null>(null);

  const schoolyear = doc?.schoolyear;
  const events = doc?.events;
  const annotations = doc?.annotations;
  const categories = doc?.categories;
  const months = useMemo(() => (schoolyear ? monthRows(schoolyear.firstSchoolDay, schoolyear.lastSchoolDay) : []), [schoolyear]);
  const grid = useMemo(() => months.map((m) => m.days), [months]);
  const eventsByDate = useMemo(() => groupEventsByDay(events ?? []), [events]);
  const categoryById = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c])), [categories]);
  const codes = useMemo(() => categoryCodes(categories ?? []), [categories]);
  const notesByMonday = useMemo(() => {
    const mondays = new Set(schoolyear ? computeSchoolweeks(schoolyear).map((w) => w.startDate) : []);
    const counts = new Map<string, number>();
    for (const a of annotations ?? []) {
      if (a.text.trim() && mondays.has(a.weekStart)) counts.set(a.weekStart, (counts.get(a.weekStart) ?? 0) + 1);
    }
    return counts;
  }, [schoolyear, annotations]);

  const today = todayIso();
  const { activeId, onFocus, onKeyDown } = useRovingGrid(grid, grid.some((m) => m.includes(today)) ? today : schoolyear?.firstSchoolDay);

  if (!doc || !schoolyear) return null;

  const activate = (iso: string, cell: HTMLElement) => {
    const dayEvents = eventsByDate.get(iso) ?? NO_EVENTS;
    const { armedTemplateId, openEditEvent } = useUiStore.getState();
    if (armedTemplateId || dayEvents.length === 0) createOrPlaceAt(iso);
    else if (dayEvents.length === 1) openEditEvent(dayEvents[0].id);
    else setChosenDay({ iso, cell });
  };

  const handleClick = (e: MouseEvent<HTMLElement>) => {
    if (!(e.target instanceof Element)) return;
    const cell = e.target.closest<HTMLElement>('[data-cell-id]');
    const iso = cell?.dataset.cellId;
    if (!cell || !iso) return;
    if (e.target.closest('[data-add]')) createOrPlaceAt(iso);
    else activate(iso, cell);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    onKeyDown(e);
    if ((e.key !== 'Enter' && e.key !== ' ') || !(e.target instanceof HTMLElement) || !e.target.dataset.cellId) return;
    e.preventDefault();
    activate(e.target.dataset.cellId, e.target);
  };

  return (
    <TooltipPrimitive.Provider delayDuration={400}>
      <div className="flex h-full w-full flex-col gap-3 overflow-hidden">
        <Legend categories={doc.categories} codes={codes} />
        <div className="min-h-0 flex-1 overflow-auto">
          <table
            role="grid"
            aria-label="Jahresübersicht"
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            onFocus={onFocus}
            className="h-full w-full table-fixed border-collapse text-sm"
          >
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 w-24 bg-[var(--color-paper-card)] px-2 py-1 text-left">Monat</th>
                {COLUMNS.map((d) => (
                  <th key={d} scope="col" className="px-0 py-1 text-center text-[var(--color-ink-500)]">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map((month) => (
                <tr key={month.key}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 w-24 whitespace-nowrap bg-[var(--color-paper-card)] px-2 py-1 text-left font-medium text-[var(--color-marine-800)]"
                  >
                    {month.short}
                  </th>
                  {month.days.map((iso) => (
                    <GridCell
                      key={iso}
                      iso={iso}
                      events={eventsByDate.get(iso) ?? NO_EVENTS}
                      holiday={isHoliday(iso, schoolyear.holidays)}
                      categories={categoryById}
                      codes={codes}
                      noteCount={notesByMonday.get(iso) ?? 0}
                      tabbable={iso === activeId}
                    />
                  ))}
                  {COLUMNS.slice(month.days.length).map((d) => (
                    <td key={d} className="bg-[var(--color-paper-bg)]" aria-hidden="true" />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <DayEventsPopover
        day={chosenDay}
        events={(chosenDay && eventsByDate.get(chosenDay.iso)) ?? NO_EVENTS}
        categories={doc.categories}
        onClose={() => setChosenDay(null)}
      />
    </TooltipPrimitive.Provider>
  );
}

export function YearGrid() {
  return useIsNarrow() ? <YearAgenda /> : <YearTable />;
}
