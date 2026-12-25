import { useEffect, useState } from 'react';
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import type { Active, Announcements, DragStartEvent, Over, ScreenReaderInstructions } from '@dnd-kit/core';
import { usePlannerStore } from '@/stores/planner';
import { EditorHeader } from './EditorHeader';
import { SaveErrorBanner } from './SaveErrorBanner';
import { EditorToolbar } from './EditorToolbar';
import { WeekTable } from './WeekTable';
import { YearGrid } from './YearGrid';
import { TemplatesSidebar } from './TemplatesSidebar';
import { EventModal } from '@/components/event-modal/EventModal';
import { SettingsModal } from '@/components/settings/SettingsModal';
import { NotesSidebar } from './NotesSidebar';
import { useUiStore } from '@/stores/ui';
import { focusEventIfLost } from './plan-toasts';
import { handleEditorDragEnd } from './useEditorDragEnd';
import { cellCoordinateGetter, editorCollisionDetection, KEYBOARD_DRAG_CODES } from './keyboard-drag';
import { getQuarterForDate, isWithinSchoolyear } from '@/lib/schoolweeks';
import { todayIso } from '@/lib/plan-validation';
import { useDisarmOnEscape } from './useDisarmOnEscape';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';
import { TourManager } from '@/components/tour/TourManager';
import { HelpModal } from '@/components/help/HelpModal';
import { PrintDialog } from '@/components/print/PrintDialog';

interface Props {
  onSwitchPlan(): void;
}

// German screen-reader instructions + live-region announcements for keyboard DnD
// (WCAG 2.1.1). dnd-kit shows `screenReaderInstructions.draggable` via a hidden
// element referenced by `aria-describedby` (wired automatically through the
// `attributes` spread on each draggable node).
const screenReaderInstructions: ScreenReaderInstructions = {
  draggable:
    'Eingabetaste öffnet oder wählt aus. Leertaste startet das Verschieben, ' +
    'Pfeiltasten springen von Feld zu Feld, Leertaste legt ab, Escape bricht ab.',
};

function dragLabel(active: Active): string {
  const type: unknown = active.data.current?.type;
  return type === 'annotation' ? 'Notiz' : type === 'template' ? 'Vorlage' : 'Termin';
}

const fmtDay = (iso: string) => format(parseISO(iso), 'EEEE, d. MMMM', { locale: de });

function dropLabel(over: Over): string {
  const data = over.data.current as { iso?: string; weekStart?: string } | undefined;
  if (data?.iso) return `am ${fmtDay(data.iso)}`;
  return data?.weekStart ? `in der Woche ab ${fmtDay(data.weekStart)}` : 'über einem Ablagebereich';
}

const announcements: Announcements = {
  onDragStart: ({ active }) => `${dragLabel(active)} aufgenommen.`,
  onDragOver: ({ active, over }) =>
    over ? `${dragLabel(active)} ${dropLabel(over)}.` : `${dragLabel(active)} über keinem Ablagebereich.`,
  onDragEnd: ({ active, over }) =>
    over ? `${dragLabel(active)} ${dropLabel(over)} abgelegt.` : `${dragLabel(active)} nicht abgelegt.`,
  onDragCancel: () => 'Verschieben abgebrochen.',
};

export function Editor({ onSwitchPlan }: Props) {
  useDisarmOnEscape();
  const viewMode = useUiStore((s) => s.viewMode);
  const templatesSidebarOpen = useUiStore((s) => s.templatesSidebarOpen);
  const doc = usePlannerStore((s) => s.doc);
  const docId = doc?.schoolyear.id;
  // Opening a plan shows today's quarter. Keyed by the plan, so later edits and pulls keep the chosen one.
  useEffect(() => {
    const sy = usePlannerStore.getState().doc?.schoolyear;
    if (!sy) return;
    const today = todayIso();
    useUiStore.getState().setQuarter(isWithinSchoolyear(today, sy) ? getQuarterForDate(today, sy) : 1);
  }, [docId]);
  const [draggedTemplateId, setDraggedTemplateId] = useState<string | null>(null);
  const [draggedEventId, setDraggedEventId] = useState<string | null>(null);
  // Require a small drag distance so plain clicks (open/edit, arm template)
  // are not swallowed by the pointer sensor. KeyboardSensor gives Tab/Space/
  // arrow-key/Escape drag-and-drop for keyboard-only users (WCAG 2.1.1).
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      keyboardCodes: KEYBOARD_DRAG_CODES,
      coordinateGetter: cellCoordinateGetter,
      scrollBehavior: 'auto',
    }),
  );

  const draggedTemplate = draggedTemplateId
    ? doc?.templates.find((t) => t.id === draggedTemplateId) ?? null
    : null;
  const draggedColor = draggedTemplate
    ? doc?.categories.find((c) => c.id === draggedTemplate.categoryId)?.color
    : undefined;

  const draggedEvent = draggedEventId
    ? doc?.events.find((ev) => ev.id === draggedEventId) ?? null
    : null;
  const draggedEventColor = draggedEvent
    ? doc?.categories.find((c) => c.id === draggedEvent.categoryId)?.color
    : undefined;

  const resetDrag = () => {
    setDraggedTemplateId(null);
    setDraggedEventId(null);
  };

  const onDragStart = (e: DragStartEvent) => {
    const id = String(e.active.id);
    setDraggedTemplateId(id.startsWith('template:') ? id.slice('template:'.length) : null);
    // Only event-move drags get a follow-cursor preview; resize handles do not.
    const data = e.active.data.current as { type?: string; eventId?: string } | undefined;
    setDraggedEventId(data?.type === 'event' ? data.eventId ?? null : null);
  };

  return (
    // Low, narrow windows (phone landscape, 400 % zoom): the page scrolls as a
    // whole, otherwise header and toolbar would leave no room for the plan.
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[var(--color-paper-bg)] max-lg:[@media(max-height:480px)]:h-auto max-lg:[@media(max-height:480px)]:min-h-[100dvh] max-lg:[@media(max-height:480px)]:overflow-visible">
      <EditorHeader onSwitchPlan={onSwitchPlan} />
      <SaveErrorBanner />
      <EditorToolbar />
      <DndContext
        sensors={sensors}
        collisionDetection={editorCollisionDetection}
        accessibility={{ announcements, screenReaderInstructions }}
        onDragStart={onDragStart}
        onDragEnd={(e) => {
          handleEditorDragEnd(e);
          // The moved block is a new element; keyboard users continue on it.
          if (e.activatorEvent instanceof KeyboardEvent && draggedEventId) focusEventIfLost(draggedEventId);
          resetDrag();
        }}
        onDragCancel={resetDrag}
      >
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden lg:flex-row">
          {templatesSidebarOpen && <TemplatesSidebar />}
          {/* relative: contains absolutely positioned sr-only text, which would otherwise lengthen the page */}
          <div className="relative flex-1 min-h-0 min-w-0 overflow-auto p-3 md:p-6">
            {viewMode === 'year' ? <YearGrid /> : <WeekTable />}
          </div>
        </div>
        <DragOverlay dropAnimation={null}>
          {draggedTemplate ? (
            <div className="flex cursor-grabbing items-center gap-2.5 rounded-lg border border-[var(--color-ink-200)] bg-[var(--color-paper-card)] px-3 py-2 shadow-[var(--shadow-modal)] ring-2 ring-[var(--cl-marine-500)]">
              <span
                className="inline-block h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-black/10"
                style={{ backgroundColor: draggedColor }}
              />
              <span className="text-sm font-medium text-[var(--color-ink-900)]">{draggedTemplate.name}</span>
              <span className="ml-1 rounded bg-[var(--color-paper-bg)] px-1.5 py-0.5 text-[12px] font-medium tabular-nums text-[var(--color-ink-500)]">
                {draggedTemplate.allDay
                  ? 'ganztägig'
                  : `${draggedTemplate.startTime ?? ''}–${draggedTemplate.endTime ?? ''}`}
              </span>
            </div>
          ) : draggedEvent ? (
            <div className="flex max-w-[16rem] cursor-grabbing items-center gap-2.5 rounded-lg border border-[var(--color-ink-200)] bg-[var(--color-paper-card)] px-3 py-2 shadow-[var(--shadow-modal)] ring-2 ring-[var(--cl-marine-500)]">
              <span
                className="inline-block h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-black/10"
                style={{ backgroundColor: draggedEventColor }}
              />
              {!draggedEvent.allDay && draggedEvent.startTime && (
                <span className="shrink-0 text-[12px] font-bold tabular-nums text-[var(--color-ink-500)]">
                  {draggedEvent.startTime}
                </span>
              )}
              <span className="truncate text-sm font-medium text-[var(--color-ink-900)]">{draggedEvent.title}</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      <EventModal />
      <SettingsModal />
      <NotesSidebar />
      <TourManager />
      <HelpModal />
      <PrintDialog />
    </div>
  );
}
