import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverAnchor, PopoverContent, PopoverTitle } from '@/components/ui/popover';
import { useUiStore } from '@/stores/ui';
import { formatLongDate } from '@/lib/date-format';
import type { Category, PlanEvent } from '@/types';

interface Props {
  day: { iso: string; cell: HTMLElement } | null;
  events: PlanEvent[];
  categories: Category[];
  onClose(): void;
}

/** Choice between all events of one day in the year overview. */
export function DayEventsPopover({ day, events, categories, onClose }: Props) {
  const openEdit = useUiStore((s) => s.openEditEvent);
  const openCreate = useUiStore((s) => s.openCreateEvent);
  if (!day) return null;

  // The cell takes the focus before the dialog opens, so that it returns there afterwards.
  const leaveTo = (open: () => void) => {
    day.cell.focus();
    onClose();
    open();
  };

  return (
    <Popover open onOpenChange={(open) => !open && onClose()}>
      <PopoverAnchor virtualRef={{ current: day.cell }} />
      <PopoverContent
        aria-label={`Termine am ${formatLongDate(day.iso)}`}
        className="shadow-[var(--cl-shadow-float)]"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          const active = document.activeElement;
          if (!active || active === document.body) day.cell.focus();
        }}
      >
        <PopoverTitle>{formatLongDate(day.iso)}</PopoverTitle>
        <ul className="m-0 flex max-h-72 list-none flex-col gap-1 overflow-y-auto p-0">
          {events.map((event) => {
            const category = categories.find((c) => c.id === event.categoryId);
            return (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => leaveTo(() => openEdit(event.id))}
                  className="flex min-h-11 w-full items-start gap-2 rounded-[var(--radius-input)] px-2 py-1.5 text-left hover:bg-[var(--cl-bg)] focus-visible:shadow-[var(--cl-focus-ring)] focus-visible:outline-none"
                >
                  <span
                    className="mt-1 h-3 w-3 shrink-0 rounded-full border border-[var(--cl-ink-500)]"
                    style={{ backgroundColor: category?.color }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0" style={{ overflowWrap: 'anywhere' }}>
                    <span className="block font-medium text-[var(--cl-ink-900)]">
                      {!event.allDay && event.startTime && <span className="mr-1 tabular-nums">{event.startTime}</span>}
                      {event.title}
                    </span>
                    <span className="block text-[12px] text-[var(--cl-ink-500)]">{category?.label}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <Button variant="outline" onClick={() => leaveTo(() => openCreate(day.iso))}>
          <Plus aria-hidden="true" /> Termin anlegen
        </Button>
      </PopoverContent>
    </Popover>
  );
}
