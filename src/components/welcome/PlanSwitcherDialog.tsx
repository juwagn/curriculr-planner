import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { DocSummary } from '@/lib/storage';
import { useLocalPlans } from '@/hooks/useLocalPlans';
import { usePlannerStore } from '@/stores/planner';
import { countEvents } from '@/lib/publish-helpers';
import { useAuthStore } from '@/stores/auth';
import { useWpSyncStore } from '@/stores/wpSync';
import { startIservLogin } from '@/lib/wp-auth-actions';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import type { PlannerDocument } from '@/types';
import { ClearLocalData } from './ClearLocalData';
import { DeletePlanConfirm } from './DeletePlanConfirm';
import { UnreadablePlans } from './UnreadablePlans';
import { useJsonImport } from './useJsonImport';
import { WpPlanList } from './WpPlanList';

interface Props {
  open: boolean;
  onClose(): void;
  onCreateNew(): void;
  /** Opens a stored plan; false if that failed (the user has been told). */
  onOpenDoc(id: string): Promise<boolean>;
  /** Stores and opens an imported plan; false if that failed (the user has been told). */
  onImportJson(doc: PlannerDocument): Promise<boolean>;
}

/** Mounted per opening: fresh lists, no leftover question. */
export function PlanSwitcherDialog({ open, ...rest }: Props) {
  return open ? <PlanSwitcher {...rest} /> : null;
}

function PlanSwitcher({ onClose, onCreateNew, onOpenDoc, onImportJson }: Omit<Props, 'open'>) {
  const { docs, unreadable, refresh } = useLocalPlans();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const currentDoc = usePlannerStore((s) => s.doc);
  const authed = useAuthStore((s) => s.status === 'authenticated');
  const config = useWpSyncStore((s) => s.config);

  const { pickFile, importUi } = useJsonImport((doc) => {
    void onImportJson(doc).then((ok) => {
      if (!ok) return;
      toast.success(`Plan „${doc.meta.name}“ aus dem Backup geladen`);
      onClose();
    });
  });

  const switchTo = async ({ id, name }: DocSummary) => {
    if (!(await onOpenDoc(id))) return;
    onClose();
    toast.success(`Plan „${name}“ geöffnet`);
  };

  // Without an open plan the editor closes; the dialog must not reappear with the next one.
  const afterDelete = () => (usePlannerStore.getState().doc ? refresh() : onClose());

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Pläne verwalten</DialogTitle>
          <DialogDescription className="text-[13px]">Plan öffnen, laden, anlegen oder löschen.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2 mt-2">
          {docs.length === 0 && unreadable.length === 0 && (
            <p className="text-[13px] text-[var(--color-ink-500)] py-2">
              Keine lokalen Pläne vorhanden.
            </p>
          )}

          {docs.map((d) => {
            const isCurrent = d.id === currentDoc?.schoolyear.id;
            const isConfirming = confirmDeleteId === d.id;

            if (isConfirming) {
              return (
                <DeletePlanConfirm
                  key={d.id}
                  id={d.id}
                  name={d.name}
                  onCancel={() => setConfirmDeleteId(null)}
                  onDeleted={afterDelete}
                />
              );
            }

            return (
              <div
                key={d.id}
                className={`flex items-center justify-between gap-3 p-3 rounded-[var(--radius-default)] border transition-colors ${
                  isCurrent
                    ? 'bg-[var(--color-marine-100)] border-[var(--color-marine-500)]'
                    : 'border-[var(--color-ink-200)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[var(--color-ink-900)] truncate">
                    {d.name}
                    {isCurrent && (
                      <span className="ml-2 text-[12px] font-medium text-[var(--color-marine-500)]">
                        (aktiv)
                      </span>
                    )}
                  </div>
                  <div className="text-[12px] text-[var(--color-ink-500)] tabular-nums">
                    {countEvents(d.eventCount)} · {new Date(d.lastSaved).toLocaleString('de-DE')}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!isCurrent && (
                    <Button size="sm" onClick={() => void switchTo(d)}>
                      Öffnen
                    </Button>
                  )}
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    className="text-[var(--color-ink-500)] hover:text-[var(--color-status-red)] hover:bg-[var(--color-danger-bg)]"
                    onClick={() => setConfirmDeleteId(d.id)}
                    aria-label={`${d.name} löschen`}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            );
          })}
          <UnreadablePlans plans={unreadable} onDeleted={afterDelete} />
        </div>

        {config.enabled && (
          <div className="mt-2 pt-4 border-t border-[var(--color-ink-200)] space-y-2">
            <p className="text-[12px] font-semibold text-[var(--color-ink-500)]">
              Auf WordPress
            </p>
            {!authed && (
              <div className="flex items-center justify-between gap-3">
                <p className="text-[13px] text-[var(--color-ink-500)]">
                  Für die gemeinsamen Pläne mit IServ anmelden.
                </p>
                <Button size="sm" variant="outline" onClick={() => void startIservLogin(config.baseUrl)} disabled={!config.baseUrl}>
                  Mit IServ anmelden
                </Button>
              </div>
            )}
            {authed && <WpPlanList onLoaded={onClose} />}
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[var(--color-ink-200)] pt-4">
          <Button variant="outline" onClick={() => { onClose(); onCreateNew(); }}>
            + Neuen Plan erstellen
          </Button>
          <Button variant="outline" onClick={pickFile}>JSON-Backup laden</Button>
          <ClearLocalData onCleared={onClose} />
        </div>
        {importUi}
      </DialogContent>
    </Dialog>
  );
}
