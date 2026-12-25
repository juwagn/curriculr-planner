import { useMemo, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { usePlannerStore } from '@/stores/planner';
import { annotationsForWeek } from '@/lib/annotations';
import { formatDayMonth } from '@/lib/date-format';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { DiscardPrompt } from '@/components/ui/discard-prompt';
import { deleteNoteWithUndo } from './plan-toasts';
import { computeSchoolweeks, type SchoolweekRange } from '@/lib/schoolweeks';

interface Props {
  week: SchoolweekRange | null;
  annotationId?: string | null;
  onClose(): void;
}

/**
 * Editor for one note, with a week-local note list and keyboard-accessible move control.
 * The key starts a fresh draft per week/note; re-renders of the parent (which passes a new
 * `week` object each time, e.g. on window resize) leave the typed text alone.
 */
export function NotePopover({ week, annotationId = null, onClose }: Props) {
  if (!week) return null;
  return <NoteEditor key={`${week.startDate}|${annotationId ?? ''}`} week={week} annotationId={annotationId} onClose={onClose} />;
}

interface EditorProps extends Props {
  week: SchoolweekRange;
}

function NoteEditor({ week, annotationId, onClose }: EditorProps) {
  const doc = usePlannerStore((state) => state.doc);
  const addAnnotation = usePlannerStore((state) => state.addAnnotation);
  const updateAnnotation = usePlannerStore((state) => state.updateAnnotation);
  const moveAnnotation = usePlannerStore((state) => state.moveAnnotation);
  const annotations = useMemo(
    () => (doc ? annotationsForWeek(doc.annotations, week.startDate) : []),
    [doc, week.startDate]
  );
  const initial = annotations.find((item) => item.id === annotationId) ?? annotations[0] ?? null;
  const [selectedId, setSelectedId] = useState<string | null>(initial?.id ?? null);
  const [text, setText] = useState(initial?.text ?? '');
  // Text as it was when this note was opened: only the user's own change is written.
  const [baseText, setBaseText] = useState(text);
  const [targetWeekStart, setTargetWeekStart] = useState(week.startDate);
  const selected = annotations.find((item) => item.id === selectedId) ?? null;
  const gone = selectedId !== null && !selected;
  const guard = useDiscardGuard(text !== baseText);
  const allWeeks = useMemo(() => (doc ? computeSchoolweeks(doc.schoolyear) : []), [doc]);

  if (!doc) return null;

  const select = (id: string | null) => {
    const next = annotations.find((item) => item.id === id)?.text ?? '';
    setSelectedId(id);
    setText(next);
    setBaseText(next);
  };

  const save = () => {
    const trimmed = text.trim();
    if (selected && selectedId) {
      if (trimmed && text !== baseText) updateAnnotation(selectedId, { text });
      else if (!trimmed) deleteNoteWithUndo(selected);
    } else if (trimmed) {
      addAnnotation(week.startDate, text);
    }
    onClose();
  };

  const move = () => {
    if (!selectedId || targetWeekStart === week.startDate) return;
    if (text.trim() && text !== baseText) updateAnnotation(selectedId, { text });
    moveAnnotation(selectedId, targetWeekStart);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && guard.dismiss(onClose)}>
      <DialogContent className="max-w-md" aria-describedby={undefined}>
        <DialogTitle>Notizen · SW {week.index.toString().padStart(2, '0')}</DialogTitle>
        <p className="text-[13px] text-[var(--color-ink-500)] tabular-nums">
          {formatDayMonth(week.startDate)}–{formatDayMonth(week.endDate)}
        </p>
        {annotations.length > 0 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Vorhandene Notizen">
            {annotations.map((item, index) => (
              <button key={item.id} type="button" onClick={() => { if (item.id !== selectedId) guard.request(() => select(item.id)); }}
                aria-pressed={selectedId === item.id}
                className={`min-h-9 rounded-[var(--radius-block)] border px-2 text-[12px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-marine-800)] ${selectedId === item.id ? 'border-[var(--color-marine-800)] bg-[var(--color-gelb-100)] text-[var(--color-ink-900)]' : 'border-[var(--color-ink-200)] bg-[var(--color-paper-bg)] text-[var(--color-ink-500)]'}`}>
                Notiz {index + 1}
              </button>
            ))}
            <button type="button" onClick={() => { if (selectedId !== null) guard.request(() => select(null)); }}
              className="min-h-9 rounded-[var(--radius-block)] border border-dashed border-[var(--color-ink-300)] px-2 text-[12px] font-medium text-[var(--color-marine-800)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-marine-800)]">
              + Hinzufügen
            </button>
          </div>
        )}
        {annotations.length === 0 && <p className="text-[13px] text-[var(--color-ink-500)]">Neue Notiz für diese Schulwoche.</p>}
        <Textarea value={text} onChange={(event) => setText(event.target.value)} rows={4} maxLength={500} autoFocus aria-label="Text der Notiz" />
        {gone && (
          <p role="alert" className="flex items-start gap-2 text-[13px] text-[var(--color-danger)]">
            <CircleAlert className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
            Diese Notiz wurde inzwischen gelöscht. Sie können Ihren Text als neue Notiz anlegen.
          </p>
        )}
        {selected && (
          <div className="rounded-[var(--radius-default)] border border-[var(--color-ink-200)] bg-[var(--color-paper-bg)] p-3">
            <label className="block text-[12px] font-semibold text-[var(--color-ink-700)]" htmlFor="note-week-target">In Schulwoche verschieben …</label>
            <div className="mt-1.5 flex gap-2">
              <select id="note-week-target" value={targetWeekStart} onChange={(event) => setTargetWeekStart(event.target.value)}
                className="min-h-9 min-w-0 flex-1 rounded-[var(--radius-block)] border border-[var(--color-ink-300)] bg-[var(--color-paper-card)] px-2 text-[13px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-marine-800)]">
                {allWeeks.map((item) => <option key={item.startDate} value={item.startDate}>SW {item.index.toString().padStart(2, '0')} · {formatDayMonth(item.startDate)}</option>)}
              </select>
              <Button type="button" variant="outline" onClick={move} disabled={targetWeekStart === week.startDate}>Verschieben</Button>
            </div>
          </div>
        )}
        <DialogFooter>
          {guard.asking ? (
            <DiscardPrompt onKeep={guard.keep} onDiscard={guard.discard} />
          ) : (
            <>
              {selected && <Button variant="ghost" onClick={() => { deleteNoteWithUndo(selected); onClose(); }}>Löschen</Button>}
              <Button variant="ghost" onClick={onClose}>Abbrechen</Button>
              <Button onClick={save}>{gone ? 'Als neue Notiz anlegen' : 'Speichern'}</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
