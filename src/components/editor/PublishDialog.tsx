import { useState } from 'react';
import { usePlannerStore } from '@/stores/planner';
import { useWpSyncStore } from '@/stores/wpSync';
import { useAuthStore } from '@/stores/auth';
import {
  STAGE_DESCRIPTION, STAGE_LABELS, stageChoices, type WpStage, type StageAction,
} from '@/lib/wp-stage';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import { PublishNotice } from '@/components/sync/PublishNotice';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onClose(): void;
}

export function PublishDialog({ open, onClose }: Props) {
  const docId = usePlannerStore((s) => s.doc?.schoolyear.id);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Plan veröffentlichen</DialogTitle>
          <DialogDescription>
            Sendet den aktuellen Plan an WordPress. Optional: Stufe ändern.
          </DialogDescription>
        </DialogHeader>
        {/* Mounted per opening and plan, so an earlier choice never carries over. */}
        <PublishForm key={docId} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function PublishForm({ onClose }: { onClose(): void }) {
  const doc       = usePlannerStore((s) => s.doc);
  const send      = useWpSyncStore((s) => s.send);
  const syncState = useWpSyncStore((s) => s.syncState);
  const config    = useWpSyncStore((s) => s.config);

  const link    = doc ? config.links[doc.schoolyear.id] : undefined;
  const stage   = (link?.stage ?? 'entwurf') as WpStage;
  const choices = stageChoices(stage);

  const [chosenAction, setSelectedAction] = useState<StageAction | null>(null);
  // The stage can change while the dialog is open (sent, or loaded from WordPress).
  const selectedAction = choices.some((c) => c.action === chosenAction) ? chosenAction : null;

  const isSending = syncState === 'sending';

  async function onPublish() {
    if (!doc) return;
    const result = await send(doc, selectedAction ?? undefined);
    if (result === 'synced') {
      toast.success('Plan an WordPress gesendet.');
      onClose();
    } else if (result === 'conflict' || result === 'missing') {
      onClose(); // SyncDialogs asks how to go on
    } else if (result === 'discarded') {
      toast.info(useWpSyncStore.getState().message);
      onClose();
    } else {
      toast.error(useWpSyncStore.getState().message || 'Senden fehlgeschlagen.');
      // Session expired: the login button is in the header behind this dialog.
      if (!useAuthStore.getState().token) onClose();
    }
  }

  return (
    <>
      <div className="space-y-3 py-2">
        <p className="text-[13px]">
          Aktuelle Stufe:{' '}
          <strong className="font-semibold text-[var(--color-ink-900)]">{STAGE_LABELS[stage]}</strong>
          <span className="text-[var(--color-ink-500)] ml-2">— {STAGE_DESCRIPTION[stage]}</span>
        </p>

          <div className="space-y-2">
            <p className="text-[12px] text-[var(--color-ink-500)]">
              Stufe nach dem Veröffentlichen:
            </p>
            {/* Keep current stage */}
            <label className="flex items-start gap-3 p-3 rounded-[var(--radius-default)] border cursor-pointer border-[var(--color-ink-200)] hover:bg-[var(--color-paper-bg)]/60">
              <input
                type="radio" name="publish-action"
                checked={selectedAction === null}
                onChange={() => setSelectedAction(null)}
                className="mt-0.5 accent-[var(--color-marine-800)]"
              />
              <div>
                <div className="text-[13px] font-semibold">{STAGE_LABELS[stage]}</div>
                <div className="text-[12px] text-[var(--color-ink-500)]">
                  {STAGE_DESCRIPTION[stage]} (unverändert)
                </div>
              </div>
            </label>
            {/* Next higher and all lower stages */}
            {choices.map(({ action, target }) => (
                <label key={action}
                  className="flex items-start gap-3 p-3 rounded-[var(--radius-default)] border cursor-pointer border-[var(--color-ink-200)] hover:bg-[var(--color-paper-bg)]/60"
                >
                  <input
                    type="radio" name="publish-action"
                    checked={selectedAction === action}
                    onChange={() => setSelectedAction(action)}
                    className="mt-0.5 accent-[var(--color-marine-800)]"
                  />
                  <div>
                    <div className="text-[13px] font-semibold">{STAGE_LABELS[target]}</div>
                    <div className="text-[12px] text-[var(--color-ink-500)]">
                      {STAGE_DESCRIPTION[target]}
                    </div>
                  </div>
                </label>
            ))}
          </div>

        <PublishNotice />

        <p className="text-[12px] text-[var(--color-ink-400)]">
          IServ synchronisiert sich nach dem Veröffentlichen automatisch (innerhalb 1 Stunde).
        </p>
      </div>

      <DialogFooter className="gap-2">
        <Button variant="outline" onClick={onClose} disabled={isSending}>Abbrechen</Button>
        <Button onClick={() => void onPublish()} disabled={isSending || !doc}>
          {isSending ? 'Sende…' : 'Jetzt veröffentlichen →'}
        </Button>
      </DialogFooter>
    </>
  );
}
