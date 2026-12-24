import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { downloadJson } from '@/lib/download';
import { usePlannerStore } from '@/stores/planner';
import type { SaveProblem } from '@/stores/planner-save';
import { closeDeletedPlan, loadStoredState } from '@/stores/planner-tabs';

function describe(problem: SaveProblem): { title: string; text: string } {
  switch (problem.kind) {
    case 'changed-elsewhere':
      return {
        title: 'Dieser Plan wurde in einem anderen Tab geändert.',
        text:
          'Beim Laden gehen nicht gespeicherte Änderungen aus diesem Tab verloren. ' +
          'Beim Behalten werden die Änderungen aus dem anderen Tab überschrieben.'
      };
    case 'deleted-elsewhere':
      return {
        title: 'Dieser Plan wurde gelöscht und ist nur noch in diesem Tab geöffnet.',
        text: 'Beim Schließen geht er endgültig verloren. Sie können ihn wieder speichern oder ein Backup herunterladen.'
      };
    case 'quota':
      return {
        title: 'Ihre Änderungen sind nicht gespeichert.',
        text:
          'Der Speicher dieses Browsers ist voll. Laden Sie ein Backup herunter und löschen Sie ' +
          'nicht mehr benötigte Pläne. Speichern Sie danach erneut.'
      };
    case 'invalid':
      return {
        title: 'Ihre Änderungen sind nicht gespeichert.',
        text: `Der Plan enthält ungültige Daten. ${problem.detail}`
      };
    default:
      return {
        title: 'Ihre Änderungen sind nicht gespeichert.',
        text: 'Der Browser hat das Speichern abgelehnt. Laden Sie zur Sicherheit ein Backup herunter.'
      };
  }
}

const buttonClass = 'min-h-9 pointer-coarse:min-h-11';

/** Stays until the plan is saved again or the user has decided which state counts. */
export function SaveErrorBanner() {
  const doc = usePlannerStore((s) => s.doc);
  const problem = usePlannerStore((s) => s.saveProblem);
  const saveDoc = usePlannerStore((s) => s.saveDoc);
  const overwriteStored = usePlannerStore((s) => s.overwriteStored);
  if (!doc || !problem) return null;

  const { title, text } = describe(problem);

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--cl-danger)] bg-[var(--cl-danger-bg)] px-4 py-3 text-[14px] leading-5 text-[var(--cl-ink-900)] md:px-6"
    >
      <div className="flex min-w-0 flex-[1_1_20rem] items-start gap-2">
        <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--cl-danger)]" aria-hidden="true" />
        <p className="m-0">
          <strong className="font-semibold">{title}</strong> {text}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className={buttonClass} onClick={() => downloadJson(doc)}>
          JSON-Backup herunterladen
        </Button>
        {problem.kind === 'changed-elsewhere' && (
          <>
            <Button variant="outline" className={buttonClass} onClick={() => void loadStoredState()}>
              Stand aus dem anderen Tab laden
            </Button>
            <Button className={buttonClass} onClick={overwriteStored}>Diesen Stand behalten</Button>
          </>
        )}
        {problem.kind === 'deleted-elsewhere' && (
          <>
            <Button variant="outline" className={buttonClass} onClick={closeDeletedPlan}>Plan schließen</Button>
            <Button className={buttonClass} onClick={overwriteStored}>Plan wieder speichern</Button>
          </>
        )}
        {problem.kind !== 'changed-elsewhere' && problem.kind !== 'deleted-elsewhere' && (
          <Button className={buttonClass} onClick={() => void saveDoc()}>Erneut speichern</Button>
        )}
      </div>
    </div>
  );
}
