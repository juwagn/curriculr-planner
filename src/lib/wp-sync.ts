import { PlannerDocumentSchema, migrate } from '@/lib/schemas';
import type { PlannerDocument } from '@/types';
import type { WpStage } from './wp-stage';
import { apiBase, ownUrl, WP_TIMEOUT_MS } from './wp-address';
import { parseProvisionedCalendars, type WpSyncConfig, type WpCalendarGroup } from './wp-sync-config';
import {
  BAD_URL, FORBIDDEN, NO_INTERFACE, NOT_REACHABLE, PUSH_TIMED_OUT, SESSION_EXPIRED, TIMED_OUT, UNREADABLE_PLAN,
  describeRefusedPlan, type RefusalReason,
} from './wp-messages';

export type FetchLike = typeof fetch;

export type PushResult =
  | { status: 'ok'; version?: number; stage?: WpStage; feedUrl?: string }
  | { status: 'conflict'; serverVersion: number; serverDoc: PlannerDocument; authorName?: string; savedAt?: string }
  /** WordPress no longer has this plan (deleted there). */
  | { status: 'missing' }
  | { status: 'error'; message?: string; reason?: RefusalReason };

interface Refusal { message: string; reason?: RefusalReason }

/** Everything but success, 404 and 409, which mean different things per request. */
function refusal(status: number): Refusal {
  if (status === 401) return { message: SESSION_EXPIRED, reason: 'expired' };
  if (status === 403) return { message: FORBIDDEN, reason: 'forbidden' };
  return { message: `Server antwortete mit ${status}.` };
}

const isTimeout = (err: unknown): boolean => (err as { name?: unknown } | null)?.name === 'TimeoutError';

function failureMessage(err: unknown): string {
  if (isTimeout(err)) return TIMED_OUT;
  return err instanceof Error && err.message === BAD_URL ? BAD_URL : NOT_REACHABLE;
}

async function readJson(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await res.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch (err) {
    if (isTimeout(err)) throw err;
    return null;
  }
}

/** Revision numbers come as text from the database. Undefined for anything but a whole number ≥ 0. */
function parseVersion(v: unknown): number | undefined {
  const n = typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v;
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : undefined;
}

const STAGES = new Set<unknown>(['entwurf', 'genehmigt', 'oeffentlich']);

function parseStage(v: unknown): WpStage | undefined {
  return STAGES.has(v) ? (v as WpStage) : undefined;
}

function parseServerDoc(raw: unknown): PlannerDocument | null {
  try {
    const parsed = PlannerDocumentSchema.safeParse(migrate(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** The one way to send the token. Config and token come from wpAccess, so they belong together. */
function request(cfg: WpSyncConfig, token: string, path: string, fetchImpl: FetchLike, method = 'GET', body?: unknown): Promise<Response> {
  return fetchImpl(apiBase(cfg.baseUrl) + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    redirect: 'error',
    signal: AbortSignal.timeout(WP_TIMEOUT_MS),
  });
}

export async function testConnection(
  cfg: WpSyncConfig,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<{ ok: boolean; message: string; reason?: RefusalReason }> {
  try {
    const res = await request(cfg, token, '/health', fetchImpl);
    if (res.status === 404) return { ok: false, message: NO_INTERFACE };
    if (!res.ok) return { ok: false, ...refusal(res.status) };
    const data = await res.json();
    return { ok: true, message: `Verbunden (Plugin ${data.plugin ?? '?'}).` };
  } catch (err) {
    return { ok: false, message: failureMessage(err) };
  }
}

export async function pushDoc(
  cfg: WpSyncConfig,
  schoolyearKey: string,
  doc: PlannerDocument,
  baseVersion: number,
  stage: WpStage,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<PushResult> {
  try {
    const res = await request(cfg, token, `/doc/${encodeURIComponent(schoolyearKey)}`, fetchImpl, 'PUT', { doc, baseVersion, stage });
    if (res.status === 409) {
      const data = await readJson(res);
      const serverVersion = parseVersion(data?.serverVersion) ?? 0;
      if (data && data.doc == null && serverVersion === 0) return { status: 'missing' };
      const serverDoc = parseServerDoc(data?.doc);
      if (!serverDoc) return { status: 'error', message: UNREADABLE_PLAN };
      return {
        status: 'conflict',
        serverVersion,
        serverDoc,
        authorName: typeof data?.authorName === 'string' && data.authorName ? data.authorName : undefined,
        savedAt: typeof data?.savedAt === 'string' && data.savedAt ? data.savedAt : undefined,
      };
    }
    if (res.status === 400) return { status: 'error', message: describeRefusedPlan((await readJson(res))?.details, doc) };
    if (res.status === 404) return { status: 'error', message: NO_INTERFACE };
    if (!res.ok) return { status: 'error', ...refusal(res.status) };
    const data = await res.json();
    return { status: 'ok', version: parseVersion(data.version), stage: parseStage(data.stage), feedUrl: ownUrl(data.feedUrl, cfg.baseUrl) };
  } catch (err) {
    return { status: 'error', message: isTimeout(err) ? PUSH_TIMED_OUT : failureMessage(err) };
  }
}

export interface LatestRevision {
  version: number;
  authorName: string;
  authorSub: string;
  savedAt: string;
}

/** `exists: false` without a message: WordPress has no such plan. */
export interface FetchDocResult {
  exists: boolean;
  version?: number;
  doc?: PlannerDocument;
  stage?: WpStage;
  message?: string;
  reason?: RefusalReason;
}

export async function fetchDoc(
  cfg: WpSyncConfig,
  schoolyearKey: string,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<FetchDocResult> {
  try {
    const res = await request(cfg, token, `/doc/${encodeURIComponent(schoolyearKey)}`, fetchImpl);
    if (res.status === 404) {
      const body = await readJson(res);
      return body && body.code !== 'rest_no_route' ? { exists: false } : { exists: false, message: NO_INTERFACE };
    }
    if (!res.ok) return { exists: false, ...refusal(res.status) };
    const data = await res.json();
    const doc = parseServerDoc(data.doc);
    if (!doc) return { exists: true, message: UNREADABLE_PLAN };
    return { exists: true, version: parseVersion(data.version), doc, stage: parseStage(data.stage) };
  } catch (err) {
    return { exists: false, message: failureMessage(err) };
  }
}

export interface DocListItem {
  sj: string;
  name: string;
  stage: WpStage;
  version: number;
  updatedAt: string;
  authorName: string;
}

function parseDocListItem(v: unknown): DocListItem | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (typeof o.sj !== 'string' || typeof o.name !== 'string') return null;
  return {
    sj: o.sj,
    name: o.name,
    stage: parseStage(o.stage) ?? 'entwurf',
    version: parseVersion(o.version) ?? 0,
    updatedAt: typeof o.updatedAt === 'string' ? o.updatedAt : '',
    authorName: typeof o.authorName === 'string' ? o.authorName : '',
  };
}

export async function fetchDocList(
  cfg: WpSyncConfig,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<{ items: DocListItem[]; message?: string; reason?: RefusalReason }> {
  try {
    const res = await request(cfg, token, '/docs', fetchImpl);
    if (res.status === 404) return { items: [], message: NO_INTERFACE };
    if (!res.ok) return { items: [], ...refusal(res.status) };
    const data = await res.json();
    if (!Array.isArray(data)) return { items: [], message: 'Ungültige Antwort vom Server.' };
    const items = data.map(parseDocListItem).filter((x): x is DocListItem => x !== null);
    return { items };
  } catch (err) {
    return { items: [], message: failureMessage(err) };
  }
}

export async function fetchLatestRevision(
  cfg: WpSyncConfig,
  schoolyearKey: string,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<LatestRevision | null | 'unauthorized' | 'forbidden'> {
  try {
    const res = await request(cfg, token, `/doc/${encodeURIComponent(schoolyearKey)}/revisions`, fetchImpl);
    if (res.status === 401) return 'unauthorized';
    if (res.status === 403) return 'forbidden';
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    const r = data[0];
    return {
      version:    parseVersion(r.version) ?? 0,
      authorName: typeof r.author_name === 'string' ? r.author_name : '',
      authorSub:  typeof r.author_sub  === 'string' ? r.author_sub  : '',
      savedAt:    typeof r.created_at  === 'string' ? r.created_at  : '',
    };
  } catch {
    return null;
  }
}

export async function postProfileMap(
  cfg: WpSyncConfig,
  token: string,
  sj: string,
  label: string,
  groups: string[],
  fetchImpl: FetchLike = fetch,
): Promise<{ status: 'ok' | 'error'; calendars?: WpCalendarGroup[]; message?: string; reason?: RefusalReason }> {
  try {
    const res = await request(cfg, token, '/profile-map', fetchImpl, 'POST', { sj, label, groups });
    if (res.status === 400 && (await readJson(res))?.code === 'limit_exceeded') {
      return { status: 'error', message: 'Es sind höchstens 7 Gruppen-Kalender je Schuljahr möglich. Bitte wählen Sie weniger Gruppen aus.' };
    }
    if (!res.ok) return { status: 'error', ...refusal(res.status) };
    const data = await res.json() as Record<string, unknown>;
    return { status: 'ok', calendars: parseProvisionedCalendars(data.calendars, cfg.baseUrl) };
  } catch (err) {
    return { status: 'error', message: failureMessage(err) };
  }
}
