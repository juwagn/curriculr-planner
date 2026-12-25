import type { PlannerDocument, UUID } from '@/types';
import { PlannerDocumentSchema, migrate } from './schemas';
import { InvalidDocError, isRealDate, schoolyearDatesProblem } from './plan-validation';

const PREFIX = 'curriculr-planner';
const KEY_DOCS = `${PREFIX}:docs`;
const KEY_ACTIVE = `${PREFIX}:active`;
const DOC_PREFIX = `${PREFIX}:doc:`;
const keyDoc = (id: UUID) => `${DOC_PREFIX}${id}`;

/** The plan id a localStorage key belongs to, or null for any other key. */
export function docIdFromKey(key: string): UUID | null {
  return key.startsWith(DOC_PREFIX) ? key.slice(DOC_PREFIX.length) : null;
}

export interface DocSummary {
  id: UUID;
  name: string;
  schoolyearLabel: string;
  eventCount: number;
  lastSaved: string;
}

/** A stored plan the app cannot open. Its data is still there, see `getRawDoc`. */
export interface UnreadableDoc {
  id: UUID;
  /** Plan name, if it can still be made out. */
  name: string | null;
  /** Short German reason. */
  reason: string;
}

export interface StorageAdapter {
  listDocs(): Promise<DocSummary[]>;
  loadDoc(id: UUID): Promise<PlannerDocument>;
  saveDoc(doc: PlannerDocument): Promise<void>;
  /** Same as saveDoc, but finished on return (needed while the page closes). Returns the stored text. */
  saveDocSync(doc: PlannerDocument): string;
  /** `meta.lastSaved` of the stored plan; null if there is none, '' if it is unreadable. */
  readLastSaved(id: UUID): string | null;
  /** The stored text exactly as it is, readable or not. */
  getRawDoc(id: UUID): string | null;
  /** Stored plans that `listDocs` leaves out because they cannot be read. */
  listUnreadableDocs(): Promise<UnreadableDoc[]>;
  deleteDoc(id: UUID): Promise<void>;
  setActiveDoc(id: UUID | null): Promise<void>;
  getActiveDoc(): Promise<UUID | null>;
  exportJson(doc: PlannerDocument): string;
  importJson(json: string): Promise<PlannerDocument>;
}

export class LocalStorageAdapter implements StorageAdapter {
  /** Falls back to scanning the keys if the list itself is damaged. */
  private readIds(): UUID[] {
    try {
      const ids: unknown = JSON.parse(localStorage.getItem(KEY_DOCS) ?? '[]');
      if (Array.isArray(ids)) return ids.filter((id): id is UUID => typeof id === 'string');
    } catch {
      /* fall through */
    }
    return Object.keys(localStorage).flatMap((key) => docIdFromKey(key) ?? []);
  }

  async listDocs(): Promise<DocSummary[]> {
    return this.readIds()
      .map((id) => {
        const raw = localStorage.getItem(keyDoc(id));
        if (!raw) return null;
        try {
          const doc = parseDoc(raw);
          return {
            id,
            name: doc.meta.name,
            schoolyearLabel: doc.schoolyear.label,
            eventCount: doc.events.length,
            lastSaved: doc.meta.lastSaved
          };
        } catch {
          return null;
        }
      })
      .filter((x): x is DocSummary => x !== null);
  }

  async listUnreadableDocs(): Promise<UnreadableDoc[]> {
    return this.readIds().flatMap((id) => {
      const raw = localStorage.getItem(keyDoc(id));
      if (!raw) return [];
      try {
        parseDoc(raw);
        return [];
      } catch (err) {
        return [{ id, name: rawName(raw), reason: (err as Error).message }];
      }
    });
  }

  getRawDoc(id: UUID): string | null {
    return localStorage.getItem(keyDoc(id));
  }

  readLastSaved(id: UUID): string | null {
    const raw = localStorage.getItem(keyDoc(id));
    if (raw === null) return null;
    try {
      const lastSaved: unknown = JSON.parse(raw)?.meta?.lastSaved;
      return typeof lastSaved === 'string' ? lastSaved : '';
    } catch {
      return '';
    }
  }

  async loadDoc(id: UUID): Promise<PlannerDocument> {
    const raw = localStorage.getItem(keyDoc(id));
    if (!raw) throw new Error(`Doc ${id} not found`);
    try {
      return parseDoc(raw);
    } catch (err) {
      throw new Error(`Invalid doc ${id}: ${(err as Error).message}`, { cause: err });
    }
  }

  async saveDoc(doc: PlannerDocument): Promise<void> {
    this.saveDocSync(doc);
  }

  saveDocSync(doc: PlannerDocument): string {
    const result = PlannerDocumentSchema.safeParse(doc);
    if (!result.success) throw new InvalidDocError(result.error.issues[0].path);
    const id = doc.schoolyear.id;
    const text = JSON.stringify(doc);
    localStorage.setItem(keyDoc(id), text);
    const ids = this.readIds();
    if (!ids.includes(id)) localStorage.setItem(KEY_DOCS, JSON.stringify([...ids, id]));
    return text;
  }

  async deleteDoc(id: UUID): Promise<void> {
    localStorage.removeItem(keyDoc(id));
    localStorage.setItem(KEY_DOCS, JSON.stringify(this.readIds().filter((x) => x !== id)));
    if ((await this.getActiveDoc()) === id) await this.setActiveDoc(null);
  }

  async setActiveDoc(id: UUID | null): Promise<void> {
    if (id === null) localStorage.removeItem(KEY_ACTIVE);
    else localStorage.setItem(KEY_ACTIVE, id);
  }

  async getActiveDoc(): Promise<UUID | null> {
    return localStorage.getItem(KEY_ACTIVE);
  }

  exportJson(doc: PlannerDocument): string {
    return JSON.stringify(doc, null, 2);
  }

  async importJson(json: string): Promise<PlannerDocument> {
    let doc: PlannerDocument;
    try {
      doc = parseDoc(json);
    } catch (err) {
      throw new Error(`Ungültige Backup-Datei: ${(err as Error).message}`, { cause: err });
    }
    const problem =
      schoolyearDatesProblem(doc.schoolyear)?.message ??
      (doc.schoolyear.quarterBoundaries.every(isRealDate) ? null : 'Eine Quartalsgrenze ist kein gültiges Datum.');
    if (problem) throw new Error(`Ungültige Backup-Datei: ${problem}`);
    return doc;
  }
}

/** Parses, migrates and validates stored text. Throws with a short German reason. */
function parseDoc(json: string): PlannerDocument {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('Kein gültiges JSON.');
  }
  const version = (raw as { version?: unknown } | null)?.version;
  if (typeof version !== 'number') throw new Error('Die Datei enthält keinen Curricu:lr-Plan.');
  if (version > 6) throw new Error('Der Plan stammt aus einer neueren Programmversion.');
  let migrated: unknown;
  try {
    migrated = migrate(raw);
  } catch {
    throw new Error('Der Plan stammt aus einer älteren Version und lässt sich nicht umwandeln.');
  }
  const result = PlannerDocumentSchema.safeParse(migrated);
  if (!result.success) throw new InvalidDocError(result.error.issues[0].path);
  return result.data as PlannerDocument;
}

function rawName(raw: string): string | null {
  try {
    const name: unknown = JSON.parse(raw)?.meta?.name;
    return typeof name === 'string' && name ? name : null;
  } catch {
    return null;
  }
}

export const storage: StorageAdapter = new LocalStorageAdapter();
