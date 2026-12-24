import { useDraggable, useDroppable } from '@dnd-kit/core';
import { GripVertical, StickyNote } from 'lucide-react';
import type { WeekAnnotation } from '@/types';
import { CELL_BUTTON } from './cell-button';

interface AnnotationCardProps {
  annotation: WeekAnnotation;
  weekStart: string;
  onClick(id: string): void;
}

function AnnotationCard({ annotation, weekStart, onClick }: AnnotationCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `annotation:${annotation.id}`,
    data: { type: 'annotation', annotationId: annotation.id },
    attributes: { roleDescription: 'verschiebbare Notiz' }
  });
  const { isOver, setNodeRef: setDropRef } = useDroppable({
    id: `annotation-card:${annotation.id}`,
    data: { type: 'annotation-card', annotationId: annotation.id, weekStart }
  });
  return (
    <div ref={setDropRef} className={isOver ? 'rounded-[var(--radius-block)] ring-2 ring-[var(--color-marine-800)]' : undefined}>
      <div ref={setNodeRef} style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined, opacity: isDragging ? 0.45 : undefined }}
        className="flex min-h-9 items-start rounded-[var(--radius-block)] border border-[var(--color-gelb-200)] bg-[var(--color-gelb-100)] text-[13px] text-[var(--color-ink-900)]">
      <button type="button" aria-label="Notiz ziehen" {...attributes} {...listeners}
        onClick={(event) => {
          event.stopPropagation();
          // detail 0 = keyboard activation: Enter opens the note, Space drags it
          if (event.detail === 0) onClick(annotation.id);
        }}
        className="flex min-h-9 w-9 shrink-0 cursor-grab touch-none items-center justify-center text-[var(--color-ink-500)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-marine-800)] active:cursor-grabbing">
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      <button type="button" data-focus-key={`note:${annotation.id}`} onClick={(event) => { event.stopPropagation(); onClick(annotation.id); }}
        className="min-h-9 min-w-0 flex-1 whitespace-pre-line break-words hyphens-auto px-1.5 py-1 text-left leading-[1.35] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-marine-800)]">
        {annotation.text}
      </button>
      </div>
    </div>
  );
}

interface AnnotationCellProps {
  weekStart: string;
  weekLabel: string;
  tabbable: boolean;
  annotations: WeekAnnotation[];
  onClick(): void;
  onEdit(id: string): void;
  rowHeight: number;
}

/** Notes column of one school week. A click next to the notes opens the note dialog. */
export function AnnotationCell({ weekStart, weekLabel, tabbable, annotations, onClick, onEdit, rowHeight }: AnnotationCellProps) {
  const { isOver, setNodeRef } = useDroppable({ id: `annotation-cell:${weekStart}`, data: { type: 'annotation-cell', weekStart } });
  const hasNote = annotations.some((annotation) => annotation.text.trim().length > 0);
  return (
    <td
      ref={setNodeRef}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`group relative align-top border-b border-[var(--color-ink-200)] px-2 py-1.5 cursor-pointer text-[13px] leading-[1.5] text-[var(--color-ink-900)] transition-colors ${
        hasNote ? 'bg-[var(--color-gelb-100)]' : 'bg-[var(--color-paper-card)] hover:bg-[var(--color-paper-bg)]/60'
      }`}
      style={{ minHeight: rowHeight, height: rowHeight, transitionDuration: 'var(--dur-state)', transitionTimingFunction: 'var(--ease-state)', ...(isOver ? { boxShadow: 'inset 0 0 0 2px var(--color-marine-800)' } : {}) }}
    >
      {hasNote && (
        <div className="flex flex-col gap-1">{annotations.filter((annotation) => annotation.text.trim().length > 0).map((annotation) => <AnnotationCard key={annotation.id} annotation={annotation} weekStart={weekStart} onClick={onEdit} />)}</div>
      )}
      {/* No handler of its own: activating it is a click on the cell. */}
      <button
        type="button"
        data-cell-id={`note:${weekStart}`}
        tabIndex={tabbable ? 0 : -1}
        aria-label={`Notizen der Schulwoche ${weekLabel} ${hasNote ? 'öffnen' : 'hinzufügen'}`}
        className={`${CELL_BUTTON} ${hasNote ? 'pointer-events-none absolute bottom-1 left-2' : 'group-hover:opacity-100'}`}
      >
        <StickyNote className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden="true" />{hasNote ? 'Notizen öffnen' : 'Notiz hinzufügen'}
      </button>
    </td>
  );
}
