import { toast } from 'sonner';
import { usePlannerStore } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';
import { annotationsForWeek } from '@/lib/annotations';
import { quartersOfEvent } from '@/lib/quarters';
import type { PlanEvent, PlannerDocument, WeekAnnotation } from '@/types';

/** Long enough to read and reach the button by keyboard. */
const DURATION = 10_000;
const store = () => usePlannerStore.getState();

/**
 * Undo of one deletion. If nothing else changed since, it is a plain undo; otherwise only the
 * deleted item is put back, so that later work stays.
 */
function offerUndo(message: string, before: PlannerDocument, isBack: (doc: PlannerDocument) => boolean, putBack: () => void) {
  const after = store().doc;
  toast(message, {
    duration: DURATION,
    action: {
      label: 'Rückgängig',
      onClick: () => {
        const { doc, undo } = store();
        if (!doc || doc.schoolyear.id !== before.schoolyear.id || isBack(doc)) return;
        if (doc.events === after?.events && doc.annotations === after.annotations) undo();
        else putBack();
      }
    }
  });
}

export function deleteEventWithUndo(event: PlanEvent): void {
  const before = store().doc;
  if (!before) return;
  store().deleteEvent(event.id);
  offerUndo(
    `„${event.title}“ gelöscht.`,
    before,
    (doc) => doc.events.some((e) => e.id === event.id),
    () => void store().restoreEvent(event)
  );
}

export function deleteNoteWithUndo(note: WeekAnnotation): void {
  const before = store().doc;
  if (!before) return;
  const index = annotationsForWeek(before.annotations, note.weekStart).findIndex((a) => a.id === note.id);
  store().deleteAnnotation(note.id);
  offerUndo(
    'Notiz gelöscht.',
    before,
    (doc) => doc.annotations.some((a) => a.id === note.id),
    () => store().restoreAnnotation(note, index)
  );
}

/** Moves the focus to the event once the changed view is drawn. */
function focusEvent(id: string, onlyIfLost = false) {
  setTimeout(() => {
    if (onlyIfLost && document.activeElement !== document.body) return;
    const el = document.querySelector<HTMLElement>(`[data-focus-key="event:${id}"]`);
    el?.scrollIntoView?.({ block: onlyIfLost ? 'nearest' : 'center' });
    el?.focus({ preventScroll: true });
  }, 50);
}

export const focusEventIfLost = (id: string): void => focusEvent(id, true);

/** After saving: tells where the event is if the current view does not show it. */
export function announceIfHidden(event: PlanEvent): void {
  const sy = store().doc?.schoolyear;
  if (!sy) return;
  const { viewMode, currentQuarter } = useUiStore.getState();
  const quarters = quartersOfEvent(event, sy);
  const visible =
    viewMode === 'year'
      ? event.end.slice(0, 7) >= sy.firstSchoolDay.slice(0, 7) && event.start.slice(0, 7) <= sy.lastSchoolDay.slice(0, 7)
      : quarters.includes(currentQuarter);
  if (visible) return;
  const [quarter] = quarters;
  if (!quarter) {
    toast.success('Termin gespeichert. Er liegt außerhalb des Schuljahres und erscheint nicht in dieser Ansicht.', { duration: DURATION });
    return;
  }
  toast.success(`Termin gespeichert. Er liegt im ${quarter}. Quartal.`, {
    duration: DURATION,
    action: {
      label: 'Anzeigen',
      onClick: () => {
        useUiStore.getState().setQuarter(quarter);
        focusEvent(event.id);
      }
    }
  });
}
