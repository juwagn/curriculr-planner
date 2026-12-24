import { useMemo, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { mapToEvents, shiftToSchoolyear, type ParsedEvent } from '@/lib/ics-import';
import type { Category, PlanEvent, Schoolyear } from '@/types';

interface Props {
  open: boolean;
  parsed: ParsedEvent[];
  /** Notes from `parseIcsWithReport` on skipped or changed entries. */
  notices?: string[];
  categories: Category[];
  /** Present when appending into an existing plan; enables the shift option. */
  targetSchoolyear: Schoolyear | null;
  onCancel(): void;
  onConfirm(events: PlanEvent[]): void;
}

const countEvents = (n: number) => `${n} ${n === 1 ? 'Termin' : 'Termine'}`;

export function IcsImportDialog({ open, parsed, notices = [], categories, targetSchoolyear, onCancel, onConfirm }: Props) {
  const [shift, setShift] = useState(false);

  const fallbackId = useMemo(
    () => categories.find((c) => c.slug === 'sondertag')?.id ?? categories[0]?.id ?? '',
    [categories]
  );

  const mapped = useMemo(
    () => mapToEvents(parsed, categories, fallbackId),
    [parsed, categories, fallbackId]
  );
  const fallbackCount = mapped.filter((e) => e.categoryId === fallbackId).length;
  const fallbackLabel = categories.find((c) => c.id === fallbackId)?.label ?? '';

  const confirm = () => {
    const out = shift && targetSchoolyear ? shiftToSchoolyear(mapped, targetSchoolyear) : mapped;
    onConfirm(out);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Kalenderdatei (ICS) importieren</DialogTitle>
          <DialogDescription className="text-[13px]">{countEvents(parsed.length)} gefunden</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-[13px] text-[var(--color-ink-900)]">
          {fallbackCount > 0 && (
            <p>
              {countEvents(fallbackCount)} ohne erkannte Kategorie {fallbackCount === 1 ? 'wird' : 'werden'} der Kategorie „{fallbackLabel}“ zugeordnet.
            </p>
          )}
          {notices.length > 0 && (
            <section
              aria-labelledby="ics-notices-title"
              className="rounded-[var(--radius-default)] border border-[var(--cl-warning)] bg-[var(--cl-warning-bg)] p-3"
            >
              <h3 id="ics-notices-title" className="flex items-center gap-2 font-semibold">
                <TriangleAlert size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-[var(--cl-warning)]" />
                {notices.length === 1 ? '1 Hinweis zur Datei' : `${notices.length} Hinweise zur Datei`}
              </h3>
              <ul tabIndex={0} aria-labelledby="ics-notices-title" className="mt-2 max-h-40 list-disc space-y-1 overflow-y-auto pl-5 [overflow-wrap:anywhere]">
                {notices.map((notice) => <li key={notice}>{notice}</li>)}
              </ul>
            </section>
          )}
          {targetSchoolyear && (
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox checked={shift} onCheckedChange={(v) => setShift(v === true)} />
              <span>Auf aktuelles Schuljahr verschieben (Wochentag bleibt erhalten)</span>
            </label>
          )}
        </div>
        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={onCancel}>
            Abbrechen
          </Button>
          <Button onClick={confirm} disabled={parsed.length === 0}>{countEvents(parsed.length)} übernehmen</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
