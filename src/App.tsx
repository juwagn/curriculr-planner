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
import { exchangeToken } from '@/lib/wp-auth';
import { takeVerifier } from '@/lib/login-binding';
import { useAuthStore, loadSession } from '@/stores/auth';
import { useWpSyncStore } from '@/stores/wpSync';
import { loadWpConfig } from '@/lib/wp-sync-config';
import { DEMO_DOC_ID, createDemoDoc } from '@/lib/demo';
import { toast } from 'sonner';
import type { PlannerDocument, UUID } from '@/types';

/** decodeURIComponent throws on malformed input, which would leave the app on "Lädt…". */
function decodeHashValue(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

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
      // Restore token from sessionStorage (survives hard reload, cleared on tab close)
      const session = loadSession();
      if (session) useAuthStore.getState().setToken(session.token, session.claims);

      // Intercept SSO handoff: WP redirects back with #auth=<one-time-code> or #auth_error=<reason>
      const hash = window.location.hash;
      if (hash.startsWith('#auth_error=')) {
        history.replaceState({}, '', location.pathname + location.search);
        takeVerifier();
        toast.error('Anmeldung abgelehnt — ' + decodeHashValue(hash.slice(12)));
      } else if (hash.startsWith('#auth=')) {
        // Strip from URL immediately to prevent reuse on reload
        history.replaceState({}, '', location.pathname + location.search);
        const verifier = takeVerifier();
        const cfg = loadWpConfig();
        if (!verifier) {
          toast.error('Diese Anmeldung wurde nicht in diesem Tab begonnen. Bitte melden Sie sich erneut an.');
        } else if (cfg.baseUrl) {
          const result = await exchangeToken(cfg.baseUrl, decodeHashValue(hash.slice(6)), verifier);
          if (result) {
            useAuthStore.getState().setToken(result.token, result.claims);
          } else {
            toast.error('Anmeldung fehlgeschlagen — bitte erneut versuchen.');
          }
        }
      }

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
        const wpState = useWpSyncStore.getState();
        if (useAuthStore.getState().token && wpState.config.enabled && wpState.config.links[id]) {
          void wpState.pull(id, setDoc).then((result) => {
            if (result === 'error') toastSyncError(useWpSyncStore.getState().message);
          });
        }
      } catch {
        if (storage.getRawDoc(id) !== null) {
          toast.error('Der zuletzt geöffnete Plan lässt sich nicht lesen. Seine Daten bleiben in diesem Browser gespeichert.');
        }
        await storage.setActiveDoc(null);
        setRoute('welcome');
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
