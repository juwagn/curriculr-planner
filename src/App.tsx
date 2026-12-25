import { useEffect, useState } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { Welcome } from '@/components/welcome/Welcome';
import { Wizard } from '@/components/wizard/Wizard';
import { Editor } from '@/components/editor/Editor';
import { PlanSwitcherDialog } from '@/components/welcome/PlanSwitcherDialog';
import { SyncDialogs } from '@/components/sync/SyncDialogs';
import { toastSyncError } from '@/components/sync/pull-from-wp';
import { storage } from '@/lib/storage';
import { flushPendingSave, usePlannerStore } from '@/stores/planner';
import { installPersistenceGuards } from '@/stores/planner-tabs';
import { useUiStore } from '@/stores/ui';
import { useAuthStore } from '@/stores/auth';
import { finishLogin, restoreSession } from '@/stores/wp-login';
import { useWpSyncStore } from '@/stores/wpSync';
import { DEMO_DOC_ID, createDemoDoc } from '@/lib/demo';
import { toast } from 'sonner';
import type { PlannerDocument, UUID } from '@/types';

type Route = 'loading' | 'welcome' | 'wizard' | 'editor';

export default function App() {
  const [chosenRoute, setRoute] = useState<Route>('loading');
  const [planSwitcherOpen, setPlanSwitcherOpen] = useState(false);
  const setDoc = usePlannerStore((s) => s.setDoc);
  const setTourPending = useUiStore((s) => s.setTourPending);
  const hasDoc = usePlannerStore((s) => s.doc !== null);
  // The open plan can disappear (deleted in another tab): there is nothing left to edit.
  const route = chosenRoute === 'editor' && !hasDoc ? 'welcome' : chosenRoute;

  useEffect(() => installPersistenceGuards(), []);

  useEffect(() => {
    async function boot() {
      restoreSession();
      // Not awaited here: the local plan must show even if WordPress does not answer.
      const login = finishLogin();

      // Normal doc routing
      const id = await storage.getActiveDoc();
      if (!id) {
        setRoute('welcome');
        return;
      }
      try {
        const doc = await storage.loadDoc(id);
        setDoc(doc);
        setRoute('editor');
      } catch {
        if (storage.getRawDoc(id) !== null) {
          toast.error('Der zuletzt geöffnete Plan lässt sich nicht lesen. Seine Daten bleiben in diesem Browser gespeichert.');
        }
        await storage.setActiveDoc(null);
        setRoute('welcome');
        return;
      }
      await login;
      const { config, pull } = useWpSyncStore.getState();
      const isStillOpen = usePlannerStore.getState().doc?.schoolyear.id === id;
      if (isStillOpen && useAuthStore.getState().token && config.enabled && config.links[id]) {
        const result = await pull(id, setDoc);
        if (result === 'error') toastSyncError(useWpSyncStore.getState().message);
      }
    }
    void boot();
  }, [setDoc]);

  /** Shows a plan that storage already holds. */
  const show = async (doc: PlannerDocument) => {
    await storage.setActiveDoc(doc.schoolyear.id);
    setDoc(doc);
    setRoute('editor');
  };

  /** Stores a plan and opens it. Never fails silently; returns false after telling the user. */
  const storeAndShow = async (doc: PlannerDocument, failure: string): Promise<boolean> => {
    try {
      await storage.saveDoc(doc);
      await show(doc);
      return true;
    } catch (err) {
      const full = err instanceof DOMException && err.name === 'QuotaExceededError';
      toast.error(`${failure}: ${full ? 'Der Speicher dieses Browsers ist voll.' : (err as Error).message}`);
      return false;
    }
  };

  const openDoc = async (id: UUID): Promise<boolean> => {
    // Already open with changes that cannot be stored: loading would drop them. Back to the
    // editor, where the banner offers the choices.
    if (usePlannerStore.getState().doc?.schoolyear.id === id && !flushPendingSave()) {
      setRoute('editor');
      return true;
    }
    try {
      await show(await storage.loadDoc(id));
      return true;
    } catch {
      toast.error('Der Plan konnte nicht geöffnet werden. Seine Daten bleiben in diesem Browser gespeichert.');
      return false;
    }
  };

  // The demo has a fixed id. A stored one may hold the user's own changes, so it is kept.
  const openDemo = (): Promise<boolean> =>
    storage.getRawDoc(DEMO_DOC_ID) !== null
      ? openDoc(DEMO_DOC_ID)
      : storeAndShow(createDemoDoc(), 'Die Demo konnte nicht angelegt werden');

  const startTour = async () => {
    if (await openDemo()) setTourPending(true);
  };

  const importDoc = (doc: PlannerDocument): Promise<boolean> => storeAndShow(doc, 'Import fehlgeschlagen');

  return (
    <>
      <Toaster richColors position="bottom-right" />
      <SyncDialogs
        onLoaded={() => {
          setPlanSwitcherOpen(false);
          setRoute('editor');
        }}
      />
      {route === 'loading' && (
        <div className="min-h-screen flex items-center justify-center text-[13px] text-[var(--color-ink-500)]">
          Lädt…
        </div>
      )}
      {route === 'welcome' && (
        <Welcome
          onCreateNew={() => setRoute('wizard')}
          onOpenDoc={(id) => void openDoc(id)}
          onImportJson={importDoc}
          onStartDemo={() => void openDemo()}
          onStartTour={startTour}
          onEnterEditor={() => setRoute('editor')}
        />
      )}
      {route === 'wizard' && (
        <Wizard
          onCancel={() => setRoute('welcome')}
          onComplete={(doc) => void storeAndShow(doc, 'Der Plan konnte nicht erstellt werden')}
        />
      )}
      {route === 'editor' && (
        <>
          <Editor onSwitchPlan={() => setPlanSwitcherOpen(true)} />
          <PlanSwitcherDialog
            open={planSwitcherOpen}
            onClose={() => setPlanSwitcherOpen(false)}
            onCreateNew={() => setRoute('wizard')}
            onOpenDoc={openDoc}
            onImportJson={importDoc}
          />
        </>
      )}
    </>
  );
}
