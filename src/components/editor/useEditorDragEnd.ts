import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { DragEndEvent } from '@dnd-kit/core';
import { usePlannerStore } from '@/stores/planner';
import { isWeekend } from '@/lib/schoolweeks';
import { placeTemplateAt } from './placement';

const TEMPLATE_PREFIX = 'template:';

/**
 * Shared drag-end handler for the editor views (WeekTable + YearGrid). Handles
 * drag sources. Events/templates drop onto day cells (`data.type === 'cell'`);
 * annotations drop onto week cells/cards:
 *  - template chips from TemplatesSidebar → open the form with a draft from the template
 *  - resize-end handles → extend an event's end date
 *  - event blocks → move an event (preserving its span)
 *  - annotation cards → move or place one note before another note
 */
export function handleEditorDragEnd(e: DragEndEvent): void {
  const { active, over } = e;
  if (!over) return;
  const overData = over.data.current as { type?: string; iso?: string; weekStart?: string; annotationId?: string } | undefined;
  const activeData = active.data.current as { type?: string; eventId?: string; annotationId?: string; segmentDate?: string; cellDate?: string } | undefined;

  if (activeData?.type === 'annotation') {
    if (overData?.weekStart && activeData.annotationId) {
      const beforeId = overData.type === 'annotation-card' ? overData.annotationId : undefined;
      usePlannerStore.getState().moveAnnotation(activeData.annotationId, overData.weekStart, beforeId);
    }
    return;
  }

  if (overData?.type !== 'cell' || !overData.iso) return;
  const dropIso = overData.iso;

  // Template drop (click-to-place's drag counterpart).
  if (String(active.id).startsWith(TEMPLATE_PREFIX)) {
    const tid = String(active.id).slice(TEMPLATE_PREFIX.length);
    placeTemplateAt(tid, dropIso);
    return;
  }

  const doc = usePlannerStore.getState().doc;
  if (!doc) return;
  const updateEvent = usePlannerStore.getState().updateEvent;

  if (activeData?.type === 'resize-end') {
    const id = activeData.eventId;
    if (!id) return;
    const ev = doc.events.find((x) => x.id === id);
    // Within its own cell nothing changes; the weekend cell would otherwise cut Sunday off.
    if (!ev || dropIso === activeData.cellDate) return;
    const clamped = dropIso < ev.start ? ev.start : dropIso;
    if (clamped !== ev.end) updateEvent(id, { end: clamped });
    return;
  }

  if (activeData?.type !== 'event') return;
  const id = activeData.eventId;
  if (!id) return;
  const ev = doc.events.find((x) => x.id === id);
  if (!ev || dropIso === activeData.cellDate) return;
  // The grabbed day lands on the drop day; the rest of the event moves along.
  // From weekend to weekend cell (both stand for Saturday) Sunday stays Sunday.
  const { cellDate, segmentDate = ev.start } = activeData;
  const from = cellDate && isWeekend(cellDate) && isWeekend(dropIso) ? cellDate : segmentDate;
  const days = differenceInCalendarDays(parseISO(dropIso), parseISO(from));
  if (days === 0) return;
  const shift = (iso: string) => format(addDays(parseISO(iso), days), 'yyyy-MM-dd');
  updateEvent(id, { start: shift(ev.start), end: shift(ev.end) });
}
