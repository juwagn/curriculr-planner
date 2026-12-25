import { useDraggable } from '@dnd-kit/core';
import { GripVertical } from 'lucide-react';
import { usePlannerStore } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';

interface RowProps {
  id: string;
  name: string;
  color?: string;
  armed: boolean;
  onArm(): void;
}

function TemplateRow({ id, name, color, armed, onArm }: RowProps) {
  // The drag handle is a dedicated grip; the rest of the row is a click-to-arm
  // button. Separating them keeps the click reliable (dnd-kit's pointer sensor
  // otherwise swallows the click on a draggable element).
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `template:${id}`,
    data: { type: 'template', templateId: id },
    attributes: { roleDescription: 'verschiebbare Vorlage' }
  });
  return (
    <div
      data-armed={armed ? 'true' : 'false'}
      className={
        'flex w-full items-center gap-1 rounded-[var(--radius-default)] border border-[var(--color-ink-200)] text-sm text-[var(--color-ink-900)] transition-colors ' +
        (armed ? 'bg-[var(--cl-marine-100)] ring-2 ring-[var(--cl-marine-500)] ' : '') +
        (isDragging ? 'opacity-50' : '')
      }
      style={{ transitionDuration: 'var(--dur-state)' }}
    >
      <span
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onArm();
          else listeners?.onKeyDown?.(e);
        }}
        className="flex min-w-9 cursor-grab touch-none items-center justify-center self-stretch rounded-[var(--radius-default)] focus-visible:shadow-[var(--cl-focus-ring)] focus-visible:outline-none max-lg:min-w-11 text-[var(--color-ink-500)] active:cursor-grabbing"
        aria-label={`${name} ziehen`}
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </span>
      <button type="button" onClick={onArm} aria-pressed={armed} className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-[var(--radius-default)] px-1 py-1 text-left focus-visible:shadow-[var(--cl-focus-ring)] focus-visible:outline-none max-lg:min-h-11">
        <span className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: color }} />
        {name}
      </button>
    </div>
  );
}

export function TemplatesSidebar() {
  const doc = usePlannerStore((s) => s.doc);
  const armedTemplateId = useUiStore((s) => s.armedTemplateId);
  const armTemplate = useUiStore((s) => s.armTemplate);
  if (!doc) return null;
  return (
    <aside aria-label="Vorlagen" className="max-h-[40%] shrink-0 overflow-y-auto border-b border-[var(--color-ink-200)] p-3 lg:max-h-none lg:w-56 lg:border-r lg:border-b-0">
      <h2 className="mb-2 text-sm font-semibold text-[var(--color-marine-800)]">Vorlagen</h2>
      {doc.templates.length === 0 && (
        <p className="text-xs text-[var(--color-ink-500)]">Noch keine Vorlagen. In den Einstellungen anlegen.</p>
      )}
      <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-1">
        {doc.templates.map((t) => (
          <TemplateRow
            key={t.id}
            id={t.id}
            name={t.name}
            color={doc.categories.find((c) => c.id === t.categoryId)?.color}
            armed={armedTemplateId === t.id}
            onArm={() => armTemplate(armedTemplateId === t.id ? null : t.id)}
          />
        ))}
      </div>
    </aside>
  );
}
