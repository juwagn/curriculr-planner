import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { clearLocalData, summarizeLocalData, type LocalDataSummary } from '@/stores/plan-admin';
import { downloadLocalPlan } from '@/stores/wp-local-copy';

interface Props {
  onCleared(): void;
}

/** "Alle lokalen Daten löschen": for computers that several people use. */
export function ClearLocalData({ onCleared }: Props) {
  const [summary, setSummary] = useState<LocalDataSummary | null>(null);

  const confirm = () => {
    try {
      clearLocalData();
      toast.success('Alle lokalen Daten gelöscht');
    } catch {
      toast.error('Die lokalen Daten konnten nicht vollständig gelöscht werden.');
    }
    setSummary(null);
    onCleared();
  };

  return (
    <>
      <Button variant="ghost" size="sm" className="text-[var(--cl-danger)]" onClick={() => void summarizeLocalData().then(setSummary)}>
        Alle lokalen Daten löschen
      </Button>
      <Dialog open={summary !== null} onOpenChange={(o) => { if (!o) setSummary(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Alle lokalen Daten löschen?</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3 text-[14px] leading-5 text-[var(--color-ink-900)]">
            <DialogDescription className="m-0 text-[14px] text-[var(--color-ink-900)]">Für gemeinsam genutzte Computer. In diesem Browser werden gelöscht:</DialogDescription>
            <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
              <li>{summary?.planCount === 1 ? '1 Plan' : `${summary?.planCount} Pläne`} mit allen Terminen und Notizen</li>
              <li>WordPress-Adresse, Verknüpfungen und Kalender-Links</li>
              <li>Ansichtseinstellungen</li>
              <li>die Anmeldung in diesem Tab</li>
            </ul>
            {summary && summary.unsent.length > 0 && (
              <section aria-labelledby="unsent-title" className="flex flex-col gap-2 rounded-[var(--radius-default)] border border-[var(--cl-warning)] bg-[var(--cl-warning-bg)] p-3">
                <h3 id="unsent-title" className="m-0 flex items-start gap-2 text-[14px] font-semibold">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[var(--cl-warning)]" aria-hidden="true" />
                  Nicht an WordPress gesendet und danach verloren:
                </h3>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {summary.unsent.map(({ id, name }) => (
                    <li key={id} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
                      <Button size="sm" variant="outline" onClick={() => downloadLocalPlan(id)} aria-label={`Backup von ${name} herunterladen`}>
                        Backup herunterladen
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <p className="m-0 text-[var(--color-ink-500)]">
              Pläne auf WordPress bleiben erhalten. Schließen Sie danach andere Tabs mit dem Planer und melden Sie sich
              bei IServ ab.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSummary(null)}>Abbrechen</Button>
            <Button variant="destructive" onClick={confirm}>Alle Daten löschen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
