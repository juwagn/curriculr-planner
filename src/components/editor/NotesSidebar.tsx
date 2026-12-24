import { useState } from 'react';
import { useUiStore } from '@/stores/ui';
import { usePlannerStore } from '@/stores/planner';
import { computeSchoolweeks } from '@/lib/schoolweeks';
import { NotePopover } from './NotePopover';
import { X } from 'lucide-react';
import { annotationsForWeek } from '@/lib/annotations';
import { formatDayMonth } from '@/lib/date-format';
import { useDismissablePanel } from './useDismissablePanel';

export function NotesSidebar() {
  const open = useUiStore((s) => s.notesSidebarOpen);
  const toggle = useUiStore((s) => s.toggleNotesSidebar);
  const doc = usePlannerStore((s) => s.doc);
  const [editSw, setEditSw] = useState<number | null>(null);

  const panelRef = useDismissablePanel<HTMLElement>(open, toggle);

  if (!open || !doc) return null;

  const weeks = computeSchoolweeks(doc.schoolyear);
  const sorted = [...weeks].sort((a, b) => a.index - b.index);

  return (
    <>
      <aside
        ref={panelRef}
        id="notes-sidebar"
        aria-label="Notizen"
        className="fixed top-0 right-0 h-full w-80 max-w-full bg-[var(--color-paper-card)] border-l border-[var(--color-ink-200)] z-40 flex flex-col"
        style={{ boxShadow: 'var(--shadow-modal)' }}
      >
        <div className="px-4 py-3 border-b border-[var(--color-ink-200)] flex items-center justify-between">
          <h2 className="font-semibold text-[15px] text-[var(--color-marine-800)]">Notizen</h2>
          <button
            type="button"
            data-initial-focus
            onClick={toggle}
            aria-label="Notizen schließen"
            title="Schließen"
            className="-mr-2 flex size-11 items-center justify-center lg:size-9 hover:bg-[var(--color-paper-bg)] rounded-[var(--radius-default)] transition-colors"
            style={{ transitionDuration: 'var(--dur-state)' }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {sorted.map((w) => {
            const annotations = annotationsForWeek(doc.annotations, w.startDate).filter((item) => item.text.trim().length > 0);
            const has = annotations.length > 0;
            return (
              <button
                key={w.index}
                onClick={() => setEditSw(w.index)}
                className={`w-full text-left p-3 rounded-[var(--radius-default)] border transition-colors ${
                  has
                    ? 'bg-[var(--color-gelb-100)] border-[var(--color-gelb-200)] hover:bg-[var(--color-gelb-200)]/60'
                    : 'bg-[var(--color-paper-bg)] border-[var(--color-ink-200)] hover:bg-[var(--color-paper-bg)]/60'
                }`}
                style={{ transitionDuration: 'var(--dur-state)' }}
              >
                <div className="text-[12px] font-semibold text-[var(--color-marine-800)] tabular-nums">
                  SW {w.index.toString().padStart(2, '0')} · {formatDayMonth(w.startDate)}–{formatDayMonth(w.endDate)}
                </div>
                <div className={`mt-1 whitespace-pre-line text-[13px] ${has ? 'text-[var(--color-ink-900)]' : 'italic text-[var(--color-ink-500)]'}`}>
                  {has ? annotations.map((item) => item.text).join('\n') : 'Keine Notiz'}
                </div>
              </button>
            );
          })}
        </div>
      </aside>
      <NotePopover
        week={editSw !== null ? sorted.find((w) => w.index === editSw) ?? null : null}
        onClose={() => setEditSw(null)}
      />
    </>
  );
}
