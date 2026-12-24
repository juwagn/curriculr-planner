import type { ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { STAGE_LABELS, stageToSend } from '@/lib/wp-stage';
import { usePlannerStore } from '@/stores/planner';
import { downloadLocalPlan, type LocalCopy } from '@/stores/wp-local-copy';
import { useWpSyncStore, type ConflictInfo, type SendResult } from '@/stores/wpSync';

interface Props {
  /** A state from WordPress was taken over and is open now. */
  onLoaded(): void;
}

/** Questions that come up while exchanging plans with WordPress, wherever the exchange was started. */
export function SyncDialogs({ onLoaded }: Props) {
  return (
    <>
      <ConflictDialog onLoaded={onLoaded} />
      <OlderVersionDialog onLoaded={onLoaded} />
      <MissingDialog />
    </>
  );
}

const textClass = 'text-[14px] leading-5 text-[var(--color-ink-900)]';
const wide = 'sm:max-w-lg';

function when(iso: string): string {
  const date = new Date(iso.replace(' ', 'T'));
  return isNaN(date.getTime())
    ? ''
    : date.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function nameOf(copy: LocalCopy): string {
  const saved = when(copy.lastSaved);
  return `${copy.name ? `„${copy.name}“` : 'ein nicht lesbarer Plan'}${saved ? `, gespeichert am ${saved}` : ''}`;
}

/** Error messages are in the store; an open dialog explains itself. */
function toastError(fallback: string) {
  toast.error(useWpSyncStore.getState().message || fallback);
}

function toastSendResult(result: SendResult, success: string) {
  if (result === 'synced') toast.success(success);
  else if (result === 'conflict' || result === 'discarded') toast.info(useWpSyncStore.getState().message);
  else if (result === 'error') toastError('Senden fehlgeschlagen.');
}

function BackupButton({ copy }: { copy: LocalCopy }) {
  return (
    <Button variant="outline" className="self-start" onClick={() => downloadLocalPlan(copy.id)}>
      Backup des lokalen Plans herunterladen
    </Button>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-semibold">{label}</dt>
      <dd className="m-0 text-[var(--color-ink-500)]">{children}</dd>
    </div>
  );
}

function conflictTitle({ load, docId, serverDoc }: ConflictInfo): string {
  if (load) return 'Auf diesem Gerät liegt ein eigener Stand';
  return serverDoc.schoolyear.id === docId ? 'WordPress hat eine neuere Version' : 'Auf WordPress liegt ein anderer Plan';
}

function ConflictDialog({ onLoaded }: Props) {
  const conflict = useWpSyncStore((s) => s.conflict);
  const busy = useWpSyncStore((s) => s.syncState === 'sending');
  const clearConflict = useWpSyncStore((s) => s.clearConflict);
  const acceptServer = useWpSyncStore((s) => s.acceptServer);
  const keepLocal = useWpSyncStore((s) => s.keepLocal);
  const setDoc = usePlannerStore((s) => s.setDoc);
  const openPlan = usePlannerStore((s) => s.doc);

  async function onAccept() {
    if (await acceptServer(setDoc)) {
      toast.success('Server-Stand geladen.');
      onLoaded();
    } else {
      toastError('Server-Stand konnte nicht übernommen werden.');
    }
  }

  async function onKeep() {
    if (conflict?.load || !openPlan) clearConflict();
    else toastSendResult(await keepLocal(openPlan), 'Ihr Stand wurde gesendet.');
  }

  return (
    <Dialog open={conflict !== null} onOpenChange={(o) => { if (!o && !busy) clearConflict(); }}>
      <DialogContent className={wide}>
        <DialogHeader>
          <DialogTitle>{conflict && conflictTitle(conflict)}</DialogTitle>
        </DialogHeader>
        {conflict && <ConflictText conflict={conflict} openPlanName={openPlan?.meta.name ?? ''} />}
        {conflict?.replaced && <BackupButton copy={conflict.replaced} />}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => void onAccept()}>Server-Stand laden</Button>
          <Button disabled={busy} onClick={() => void onKeep()}>Meinen Stand behalten</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConflictText({ conflict, openPlanName }: { conflict: ConflictInfo; openPlanName: string }) {
  const { load, docId, serverDoc, serverVersion, serverStage, authorName, savedAt, action, replaced } = conflict;
  const samePlan = serverDoc.schoolyear.id === docId;
  const saved = savedAt ? when(savedAt) : '';
  return (
    <DialogDescription asChild className={`flex flex-col gap-3 ${textClass}`}><div>
      <p className="m-0">
        Auf WordPress: „{serverDoc.meta.name}“, Version {serverVersion}
        {authorName && <>, gespeichert von <strong className="font-semibold">{authorName}</strong></>}
        {saved && ` am ${saved}`}.
        {replaced && <><br />Auf diesem Gerät: {nameOf(replaced)}.</>}
      </p>
      <dl className="m-0 flex flex-col gap-3">
        <Choice label="Server-Stand laden">
          {samePlan
            ? 'ersetzt den Plan auf diesem Gerät. Ihre nicht gesendeten Änderungen gehen verloren.'
            : `öffnet „${serverDoc.meta.name}“. Ihr Plan „${openPlanName}“ bleibt auf diesem Gerät, ist aber nicht mehr mit WordPress verknüpft.`}
          {!samePlan && replaced && ` Ersetzt wird dagegen: ${nameOf(replaced)}.`}
        </Choice>
        <Choice label="Meinen Stand behalten">
          {load
            ? 'ändert nichts, weder auf diesem Gerät noch auf WordPress.'
            : `ersetzt den Stand${authorName ? ` von ${authorName}` : ''} auf WordPress durch Ihren.`}
          {!load && serverStage && ` Sichtbarkeit danach: ${STAGE_LABELS[stageToSend(serverStage, action)]}.`}
          {!load && !serverStage && ' Die Sichtbarkeit wird vor dem Senden abgefragt.'}
        </Choice>
      </dl>
    </div></DialogDescription>
  );
}

function OlderVersionDialog({ onLoaded }: Props) {
  const pendingPull = useWpSyncStore((s) => s.pendingPull);
  const cancelPull = useWpSyncStore((s) => s.cancelPull);
  const confirmPull = useWpSyncStore((s) => s.confirmPull);
  const setDoc = usePlannerStore((s) => s.setDoc);

  async function onConfirm() {
    if (await confirmPull(setDoc)) {
      toast.success('Stand von WordPress geladen.');
      onLoaded();
    } else {
      toastError('Server-Stand konnte nicht übernommen werden.');
    }
  }

  return (
    <Dialog open={pendingPull !== null} onOpenChange={(o) => { if (!o) cancelPull(); }}>
      <DialogContent className={wide}>
        <DialogHeader>
          <DialogTitle>Ältere Version laden?</DialogTitle>
        </DialogHeader>
        <DialogDescription className={`m-0 ${textClass}`}>
          WordPress hat Version {pendingPull?.version}, aber hier ist bereits Version{' '}
          {pendingPull?.knownVersion} bekannt. Ihr aktueller lokaler Stand wird überschrieben.
        </DialogDescription>
        {pendingPull?.replaced && <BackupButton copy={pendingPull.replaced} />}
        <DialogFooter>
          <Button variant="outline" onClick={cancelPull}>Abbrechen</Button>
          <Button onClick={() => void onConfirm()}>Trotzdem laden</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MissingDialog() {
  const missing = useWpSyncStore((s) => s.missing);
  const busy = useWpSyncStore((s) => s.syncState === 'sending');
  const hasCalendars = useWpSyncStore((s) => !!missing && !!s.config.links[missing.docId]?.provisionedCalendars?.length);
  const recreate = useWpSyncStore((s) => s.recreate);
  const removeLink = useWpSyncStore((s) => s.removeLink);
  const clearMissing = useWpSyncStore((s) => s.clearMissing);
  const doc = usePlannerStore((s) => s.doc);
  // The question is about one plan only; it must never send another one.
  const plan = missing && doc?.schoolyear.id === missing.docId ? doc : null;

  async function onRecreate() {
    if (plan) toastSendResult(await recreate(plan), 'Plan auf WordPress neu angelegt.');
  }

  return (
    <Dialog open={plan !== null} onOpenChange={(o) => { if (!o && !busy) clearMissing(); }}>
      <DialogContent
        className={wide}
        // Neither answer should be one careless Enter away.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TriangleAlert className="size-5 shrink-0 text-[var(--cl-warning)]" aria-hidden="true" />
            Der Plan ist auf WordPress nicht mehr vorhanden
          </DialogTitle>
        </DialogHeader>
        <DialogDescription asChild className={`flex flex-col gap-3 ${textClass}`}><div>
          <p className="m-0">
            „{plan?.meta.name}“ wurde dort gelöscht. Auf diesem Gerät ist der Plan vollständig erhalten.
          </p>
          <dl className="m-0 flex flex-col gap-3">
            <Choice label="Neu anlegen">
              sendet Ihren Plan erneut an WordPress, zunächst als {STAGE_LABELS.entwurf}.
              {hasCalendars && ' Die bisherigen Kalender-Links gelten dann nicht mehr. Richten Sie die Kalender danach neu ein.'}
            </Choice>
            <Choice label="Verknüpfung lösen">behält den Plan nur auf diesem Gerät.</Choice>
          </dl>
        </div></DialogDescription>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => { if (missing) removeLink(missing.docId); }}>
            Verknüpfung lösen
          </Button>
          <Button disabled={busy} onClick={() => void onRecreate()}>Neu anlegen</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
