import { create } from 'zustand';
import { toast } from 'sonner';
import type { PlannerDocument, UUID } from '@/types';
import { stageToSend, type StageAction, type WpStage } from '@/lib/wp-stage';
import {
  isSameServer, loadWpConfig, resetMovedLinks, saveWpConfig, WP_CONFIG_KEY, type WpSyncConfig, type WpPlanLink,
} from '@/lib/wp-sync-config';
import { pushDoc, fetchDoc } from '@/lib/wp-sync';
import { NOT_LINKED, PLAN_MISSING, REQUEST_DROPPED, type RefusalReason } from '@/lib/wp-messages';
import { calendarLinksRenewed } from '@/lib/publish-helpers';
import { useAuthStore } from '@/stores/auth';
import { storage } from '@/lib/storage';
import { flushPendingSave, hasUnsafeLocalState, usePlannerStore } from '@/stores/planner';
import { hasOtherTabState, isUnsent, readLocalCopy, type LocalCopy } from './wp-local-copy';
import { endSessionIfExpired, endSessionIfMoved, wpAccess } from './wp-session';

export type WpSyncState = 'idle' | 'sending' | 'synced' | 'conflict' | 'error';
/** 'discarded': login, address or the plan changed during the request; nothing was taken over. */
export type SendResult = 'synced' | 'conflict' | 'missing' | 'discarded' | 'error';
export type PullResult =
  'pulled' | 'up-to-date' | 'conflict' | 'discarded' | 'not-found' | 'error' | 'downgrade';

export interface ConflictInfo {
  /** The local plan the request was about. The plan on WordPress may have another id. */
  docId: UUID;
  serverVersion: number;
  serverDoc: PlannerDocument;
  /** Missing if WordPress did not tell; it is asked again before anything is sent or taken over. */
  serverStage?: WpStage;
  authorName?: string;
  savedAt?: string;
  /** Stage change chosen when sending; still applies if the user keeps the local state. */
  action?: StageAction;
  /** The plan on this device that the server state would replace. */
  replaced?: LocalCopy;
  /** Set if the plan was picked from the WordPress list: keeping the local state changes nothing. */
  load?: { sj: string; name: string };
}
interface PendingPull { docId: UUID; doc: PlannerDocument; version: number; stage: WpStage; knownVersion: number; replaced?: LocalCopy; }

type SetDoc = (doc: PlannerDocument) => void;

interface WpSyncStore {
  config: WpSyncConfig;
  syncState: WpSyncState;
  message: string;
  conflict: ConflictInfo | null;
  pendingPull: PendingPull | null;
  /** The linked plan was deleted on WordPress. */
  missing: { docId: UUID } | null;

  /**
   * Links that now point to another address or key start anew (see resetMovedLinks).
   * Never throws: if the browser cannot store it, the settings apply until the page closes.
   */
  setConfig(cfg: WpSyncConfig): void;
  /** Changes one existing link and leaves everything else as it is now. */
  patchLink(docId: UUID, patch: Partial<WpPlanLink>): void;
  removeLink(docId: UUID): void;
  send(doc: PlannerDocument, action?: StageAction): Promise<SendResult>;
  keepLocal(doc: PlannerDocument): Promise<SendResult>;
  clearConflict(): void;
  acceptServer(setDocFn: SetDoc): Promise<boolean>;
  pull(docId: UUID, setDocFn: SetDoc): Promise<PullResult>;
  confirmPull(setDocFn: SetDoc): Promise<boolean>;
  cancelPull(): void;
  /** Creates the plan on WordPress again, as a draft. */
  recreate(doc: PlannerDocument): Promise<SendResult>;
  clearMissing(): void;
  loadFromWp(sj: string, name: string, setDocFn: SetDoc, signal?: AbortSignal): Promise<'loaded' | 'conflict' | 'discarded' | 'error'>;
}

const SERVER_CHANGED = 'WordPress hat inzwischen einen anderen Stand. Bitte prüfen Sie Ihre Wahl erneut.';
const LOCAL_CHANGED = 'Der Plan auf diesem Gerät hat sich inzwischen geändert. Bitte prüfen Sie Ihre Wahl erneut.';
const OTHER_TAB =
  'Dieser Plan wurde in einem anderen Tab geändert oder gelöscht. Bitte entscheiden Sie zuerst über dem Plan, welcher Stand gilt.';
const NOT_STORED = 'Ihre Änderungen sind in diesem Browser nicht gespeichert. Bitte klären Sie das zuerst über dem Plan.';

const LINKS_RENEWED =
  'Die Kalender-Links haben sich geändert. Bitte wählen Sie unter Einstellungen → Veröffentlichung & Export erneut „Kalender einrichten“.';

interface Request { token: string; config: WpSyncConfig; link: WpPlanLink }

export const useWpSyncStore = create<WpSyncStore>((set, get) => {
  const fail = (message: string): 'error' => {
    set({ syncState: 'error', message });
    return 'error';
  };

  /** Reports a refused request. With an expired session open questions are pointless. */
  const refuse = (message: string, reason: RefusalReason | undefined, token: string): 'error' => {
    endSessionIfExpired(reason, token);
    if (reason === 'expired') set({ conflict: null, missing: null });
    return fail(message);
  };

  const prepare = (docId: UUID): Request | null => {
    const access = wpAccess(get().config);
    if (!access.ok) {
      refuse(access.message, access.reason, '');
      return null;
    }
    const { config, token } = access;
    const link = config.links[docId];
    if (config.enabled && link) return { token, config, link };
    fail(NOT_LINKED);
    return null;
  };

  /** False if the user logged out, logged in anew or changed the address since the request started. */
  const isCurrent = ({ token, config }: Pick<Request, 'token' | 'config'>): boolean =>
    useAuthStore.getState().token === token && isSameServer(get().config.baseUrl, config.baseUrl);

  const discard = (message: string): 'discarded' => {
    set({ syncState: 'idle', message });
    return 'discarded';
  };

  /** Like setConfig, but takes the links as they are: for states WordPress has just confirmed. */
  const storeConfig = (cfg: WpSyncConfig) => {
    set({ config: cfg });
    try {
      saveWpConfig(cfg);
    } catch {
      toast.warning(
        'Die WordPress-Einstellungen konnten nicht gespeichert werden, vermutlich ist der Speicher dieses Browsers voll. Sie gelten nur, bis Sie die Seite schließen.',
        { id: 'wp-config-not-saved' },
      );
    }
  };

  /** The link as it is after a request; undefined if it was removed or now points elsewhere. */
  const linkNow = (docId: UUID, { config, link }: Request): WpPlanLink | undefined => {
    const now = get().config;
    const current = now.links[docId];
    return isSameServer(now.baseUrl, config.baseUrl) && current?.schoolyearKey === link.schoolyearKey ? current : undefined;
  };

  const askConflict = (info: Omit<ConflictInfo, 'replaced'>, message = 'WordPress hat eine neuere Version.') => {
    set({
      syncState: 'conflict',
      message,
      missing: null,
      conflict: { ...info, replaced: readLocalCopy(info.serverDoc.schoolyear.id) },
    });
  };

  const reportMissing = (docId: UUID) => set({ syncState: 'idle', message: PLAN_MISSING, conflict: null, missing: { docId } });

  async function push(doc: PlannerDocument, base: { version: number; stage: WpStage }, action?: StageAction): Promise<SendResult> {
    const docId = doc.schoolyear.id;
    const req = prepare(docId);
    if (!req) return 'error';
    const { token, config, link } = req;
    const stage = stageToSend(base.stage, action);
    set({ syncState: 'sending', message: 'Sende an WordPress…' });
    const res = await pushDoc(config, link.schoolyearKey, doc, base.version, stage, token);
    if (!isCurrent(req)) return discard(REQUEST_DROPPED);
    if (res.status === 'error') return refuse(res.message ?? 'Senden fehlgeschlagen.', res.reason, token);
    if (res.status === 'missing') {
      reportMissing(docId);
      return 'missing';
    }
    if (res.status === 'conflict') {
      // The refusal does not name the stage. Without it a plan could be made public or hidden by accident.
      const latest = await fetchDoc(config, link.schoolyearKey, token);
      if (!isCurrent(req)) return discard(REQUEST_DROPPED);
      const open = usePlannerStore.getState().doc;
      if (open && open.schoolyear.id !== docId) {
        return fail(`„${doc.meta.name}“ wurde nicht gesendet: WordPress hat eine neuere Version. Bitte öffnen Sie den Plan und senden Sie ihn erneut.`);
      }
      const sameVersion = latest?.version === res.serverVersion;
      askConflict({
        docId,
        action,
        serverVersion: latest?.doc ? latest.version ?? 0 : res.serverVersion,
        serverDoc: latest?.doc ?? res.serverDoc,
        serverStage: latest?.doc ? latest.stage : undefined,
        // The author belongs to the version in the refusal only.
        ...(sameVersion || !latest?.doc ? { authorName: res.authorName, savedAt: res.savedAt } : {}),
      });
      return 'conflict';
    }
    const current = linkNow(docId, req);
    if (current) {
      // A plan created anew has a new feed address, so the old calendar links no longer work. The
      // same goes for links renewed on WordPress: the link to all events then differs from ours.
      const isNew = base.version === 0;
      const renewed = calendarLinksRenewed(current, res.feedUrl);
      if (renewed) toast.info(LINKS_RENEWED, { id: 'wp-links-renewed', duration: 15_000 });
      get().patchLink(docId, {
        stage: res.stage ?? stage,
        knownVersion: res.version ?? base.version + 1,
        feedUrl: res.feedUrl ?? (isNew ? undefined : current.feedUrl),
        ...(renewed || (isNew && link.knownVersion > 0) ? { provisionedCalendars: undefined } : {}),
        lastPushedAt: new Date().toISOString(),
        syncedLastSaved: doc.meta.lastSaved,
      });
    }
    set({ syncState: 'synced', message: 'An WordPress gesendet', conflict: null, missing: null });
    return 'synced';
  }

  /** The stored state of the open plan, or null if it cannot be stored. Other plans pass through. */
  const storedState = (doc: PlannerDocument): PlannerDocument | null => {
    const id = doc.schoolyear.id;
    if (usePlannerStore.getState().doc?.schoolyear.id !== id) return doc;
    if (hasUnsafeLocalState(id)) return null;
    return usePlannerStore.getState().doc;
  };

  /**
   * Takes over a server state the user agreed to: stores it, moves the link to its id, makes it
   * the active plan and shows it. Any other local plan stays.
   */
  async function adopt(
    target: { docId: UUID; doc: PlannerDocument; version: number; stage: WpStage; load?: ConflictInfo['load'] },
    setDocFn: SetDoc,
  ): Promise<boolean> {
    const { docId, doc, version, stage, load } = target;
    const id = doc.schoolyear.id;
    try {
      await storage.saveDoc(doc);
      await storage.setActiveDoc(id);
    } catch (err) {
      const full = (err as Error | undefined)?.name === 'QuotaExceededError';
      fail(`Server-Stand konnte nicht gespeichert werden.${full ? ' Der Speicher dieses Browsers ist voll.' : ''}`);
      return false;
    }
    const { config } = get();
    const { [docId]: previous, ...others } = config.links;
    const state = { stage, knownVersion: version, syncedLastSaved: doc.meta.lastSaved };
    if (load) {
      // Same place on WordPress: its calendars stay known.
      const known = previous?.schoolyearKey === load.sj ? previous : {};
      const link: WpPlanLink = { ...known, schoolyearKey: load.sj, schoolyearLabel: load.name, ...state };
      storeConfig({ ...config, enabled: true, links: { ...config.links, [id]: link } });
    } else if (previous) {
      storeConfig({ ...config, links: { ...others, [id]: { ...previous, ...state } } });
    }
    setDocFn(doc);
    return true;
  }

  /** False, with a message, if the local plan is no longer the one the user was asked about. */
  const localUnchanged = (id: UUID, asked: LocalCopy | undefined, update: (now: LocalCopy | undefined) => void): boolean => {
    if (hasOtherTabState(id)) {
      set({ conflict: null, pendingPull: null });
      fail(OTHER_TAB);
      return false;
    }
    if (storage.getRawDoc(id) === (asked?.text ?? null)) return true;
    update(readLocalCopy(id));
    set({ message: LOCAL_CHANGED });
    return false;
  };

  /** Makes sure the stage of the server state is known. Null, with a message, if it cannot be found out. */
  async function withStage(conflict: ConflictInfo): Promise<WpStage | null> {
    if (conflict.serverStage) return conflict.serverStage;
    const req = prepare(conflict.docId);
    if (!req) return null;
    set({ syncState: 'sending' });
    const res = await fetchDoc(req.config, req.link.schoolyearKey, req.token);
    if (get().conflict !== conflict) return null;
    if (!isCurrent(req)) {
      set({ conflict: null });
      discard(REQUEST_DROPPED);
      return null;
    }
    if (!res?.exists && !res?.message) {
      reportMissing(conflict.docId);
      return null;
    }
    if (!res.doc) {
      refuse(res.message ?? 'Ungültige Antwort vom Server.', res.reason, req.token);
      return null;
    }
    const serverStage = res.stage ?? 'entwurf';
    if (res.version === conflict.serverVersion) return serverStage;
    askConflict(
      { docId: conflict.docId, action: conflict.action, serverVersion: res.version ?? 0, serverDoc: res.doc, serverStage },
      SERVER_CHANGED,
    );
    return null;
  }

  return {
    config: loadWpConfig(),
    syncState: 'idle',
    message: '',
    conflict: null,
    pendingPull: null,
    missing: null,

    setConfig(cfg) {
      const before = get().config;
      if (!isSameServer(before.baseUrl, cfg.baseUrl)) set({ conflict: null, pendingPull: null, missing: null });
      storeConfig(resetMovedLinks(before, cfg));
      endSessionIfMoved(cfg.baseUrl);
    },

    patchLink(docId, patch) {
      const { config, setConfig } = get();
      const link = config.links[docId];
      if (link) setConfig({ ...config, links: { ...config.links, [docId]: { ...link, ...patch } } });
    },

    removeLink(docId) {
      const { config, setConfig, conflict, pendingPull, missing } = get();
      if (config.links[docId]) {
        const links = { ...config.links };
        delete links[docId];
        setConfig({ ...config, links });
      }
      set({
        conflict: conflict?.docId === docId ? null : conflict,
        pendingPull: pendingPull?.docId === docId ? null : pendingPull,
        missing: missing?.docId === docId ? null : missing,
      });
    },

    async send(doc, action) {
      const req = prepare(doc.schoolyear.id);
      if (!req) return 'error';
      const current = storedState(doc);
      if (!current) return fail(NOT_STORED);
      return push(current, { version: req.link.knownVersion, stage: req.link.stage }, action);
    },

    async keepLocal(doc) {
      const { conflict } = get();
      if (!conflict || conflict.load) return 'error';
      if (doc.schoolyear.id !== conflict.docId) return fail('Der geöffnete Plan gehört nicht zu diesem Konflikt. Es wurde nichts gesendet.');
      const stage = await withStage(conflict);
      if (!stage) return useAuthStore.getState().token ? 'error' : 'discarded';
      if (!conflict.serverStage) {
        // The user agreed without knowing the stage the plan will have.
        set({ syncState: 'conflict', message: 'Bitte prüfen Sie die Stufe und bestätigen Sie erneut.', conflict: { ...conflict, serverStage: stage } });
        return 'conflict';
      }
      const current = storedState(doc);
      if (!current) return fail(NOT_STORED);
      return push(current, { version: conflict.serverVersion, stage }, conflict.action);
    },

    clearConflict() { set({ conflict: null, syncState: 'idle', message: '' }); },

    async acceptServer(setDocFn) {
      const { conflict } = get();
      if (!conflict) return false;
      const stage = await withStage(conflict);
      if (!stage) return false;
      const { docId, serverDoc, serverVersion, load } = conflict;
      const unchanged = localUnchanged(serverDoc.schoolyear.id, conflict.replaced, (replaced) =>
        set({ syncState: 'conflict', conflict: { ...conflict, serverStage: stage, replaced } }));
      if (!unchanged) return false;
      if (!(await adopt({ docId, doc: serverDoc, version: serverVersion, stage, load }, setDocFn))) return false;
      set({ conflict: null, syncState: 'synced', message: 'Server-Stand geladen' });
      return true;
    },

    async pull(docId, setDocFn) {
      const req = prepare(docId);
      if (!req) return 'error';
      const { config, token } = req;
      flushPendingSave();
      const localBefore = usePlannerStore.getState().doc;
      const unsafeBefore = hasUnsafeLocalState(docId);
      set({ syncState: 'sending', message: 'Wird von WordPress geladen…' });
      const res = await fetchDoc(config, req.link.schoolyearKey, token);
      const link = linkNow(docId, req);
      if (!isCurrent(req)) return discard(REQUEST_DROPPED);
      // Another plan was opened, the user kept editing or changed the link during the request: drop the result.
      if (usePlannerStore.getState().doc !== localBefore || !link) {
        return discard('Der Plan wurde während des Ladens geändert. Bitte laden Sie erneut.');
      }
      if (!res.exists) {
        if (res.message) return refuse(res.message, res.reason, token);
        if (link.knownVersion > 0) reportMissing(docId);
        else set({ syncState: 'idle', message: 'Dieser Plan wurde noch nicht an WordPress gesendet.' });
        return 'not-found';
      }
      if (!res.doc) return fail(res.message ?? 'Ungültige Antwort vom Server.');
      const wpVer = res.version ?? 0;
      const stage = res.stage ?? link.stage;
      const conflict = { docId, serverVersion: wpVer, serverDoc: res.doc, serverStage: stage };
      if (res.doc.schoolyear.id !== docId) {
        askConflict(conflict, 'Auf WordPress liegt ein anderer Plan.');
        return 'conflict';
      }
      if (wpVer < link.knownVersion) {
        set({
          syncState: 'idle',
          message: '',
          pendingPull: { docId, doc: res.doc, version: wpVer, stage, knownVersion: link.knownVersion, replaced: readLocalCopy(docId) },
        });
        return 'downgrade';
      }
      if (wpVer === link.knownVersion) {
        get().patchLink(docId, { stage });
        set({ syncState: 'idle', message: '' });
        return 'up-to-date';
      }
      // No baseline (link from before this check existed) counts as unsent: never overwrite silently.
      const hasUnsent = !localBefore || localBefore.schoolyear.id !== docId
        || isUnsent(localBefore.meta.lastSaved, link) || unsafeBefore || hasUnsafeLocalState(docId);
      if (hasUnsent) {
        askConflict(conflict);
        return 'conflict';
      }
      if (!(await adopt({ docId, doc: res.doc, version: wpVer, stage }, setDocFn))) return 'error';
      set({ syncState: 'synced', message: 'Stand von WordPress geladen', conflict: null });
      return 'pulled';
    },

    async confirmPull(setDocFn) {
      const { pendingPull } = get();
      if (!pendingPull) return false;
      const unchanged = localUnchanged(pendingPull.docId, pendingPull.replaced, (replaced) =>
        set({ pendingPull: { ...pendingPull, replaced } }));
      if (!unchanged) return false;
      if (!(await adopt(pendingPull, setDocFn))) return false;
      set({ pendingPull: null, syncState: 'synced', message: 'Stand von WordPress geladen', conflict: null });
      return true;
    },

    cancelPull() { set({ pendingPull: null, syncState: 'idle', message: '' }); },

    async recreate(doc) {
      const { missing } = get();
      if (!missing || doc.schoolyear.id !== missing.docId) return 'error';
      const current = storedState(doc);
      if (!current) return fail(NOT_STORED);
      return push(current, { version: 0, stage: 'entwurf' });
    },

    clearMissing() { set({ missing: null, syncState: 'idle', message: '' }); },

    async loadFromWp(sj, name, setDocFn, signal) {
      if (!useAuthStore.getState().token) return fail('Nicht angemeldet. Bitte mit IServ anmelden.');
      const access = wpAccess(get().config);
      if (!access.ok) return refuse(access.message, access.reason, '');
      const { config, token } = access;
      const loading = `„${name}“ wird von WordPress geladen…`;
      set({ syncState: 'sending', message: loading });
      const res = await fetchDoc(config, sj, token);
      if (signal?.aborted) {
        // Another request may have started since; leave its state alone.
        if (get().message === loading) discard('');
        return 'discarded';
      }
      if (!isCurrent({ token, config })) return discard(REQUEST_DROPPED);
      if (!res.exists || !res.doc) return refuse(res.message ?? 'Plan nicht auf WordPress gefunden.', res.reason, token);
      const doc = res.doc;
      const docId = doc.schoolyear.id;
      const target = { docId, doc, version: res.version ?? 0, stage: res.stage ?? 'entwurf', load: { sj, name } };

      const unsafe = hasUnsafeLocalState(docId);
      const local = readLocalCopy(docId);
      const link = get().config.links[docId];
      const wouldLose = local && local.text !== JSON.stringify(doc)
        && (isUnsent(local.lastSaved, link) || target.version < (link?.knownVersion ?? 0));
      if (unsafe || wouldLose) {
        askConflict(
          { docId, serverVersion: target.version, serverDoc: doc, serverStage: target.stage, load: target.load },
          'Auf diesem Gerät liegt ein eigener Stand dieses Plans.',
        );
        return 'conflict';
      }
      if (!(await adopt(target, setDocFn))) return 'error';
      set({ syncState: 'synced', message: 'Von WordPress geladen', conflict: null });
      return 'loaded';
    },
  };
});

// Another tab changed or cleared the settings: working on with the old ones would bring them back.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === WP_CONFIG_KEY || e.key === null) {
      const config = loadWpConfig();
      useWpSyncStore.setState({ config });
      endSessionIfMoved(config.baseUrl);
    }
  });
}
