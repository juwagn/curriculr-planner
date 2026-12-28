import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageAdapter } from './storage';
import type { PlannerDocument } from '@/types';

const sampleDoc: PlannerDocument = {
  version: 6,
  schoolyear: {
    id: 'sy1',
    label: '2026/27',
    firstSchoolDay: '2026-08-24',
    firstTeachingDay: '2026-08-31',
    lastSchoolDay: '2027-07-16',
    holidays: [],
    quarterBoundaries: ['2026-10-30', '2027-01-29', '2027-04-09'],
    createdAt: '2026-05-26T00:00:00Z',
    updatedAt: '2026-05-26T00:00:00Z'
  },
  categories: [],
  events: [],
  annotations: [],
  availableGroups: [],
  ignoredConflicts: [],
  templates: [],
  meta: { name: 'Plan', lastSaved: '2026-05-26T00:00:00Z' }
};

describe('LocalStorageAdapter', () => {
  let adapter: LocalStorageAdapter;

  beforeEach(() => {
    localStorage.clear();
    adapter = new LocalStorageAdapter();
  });

  it('saves + loads a document', async () => {
    const doc = { ...sampleDoc, schoolyear: { ...sampleDoc.schoolyear, id: 'doc1' } };
    await adapter.saveDoc(doc);
    const loaded = await adapter.loadDoc('doc1');
    expect(loaded).toEqual(doc);
  });

  it('lists saved docs', async () => {
    await adapter.saveDoc({ ...sampleDoc, schoolyear: { ...sampleDoc.schoolyear, id: 'a' } });
    await adapter.saveDoc({ ...sampleDoc, schoolyear: { ...sampleDoc.schoolyear, id: 'b' } });
    const list = await adapter.listDocs();
    expect(list.map((d) => d.id).sort()).toEqual(['a', 'b']);
  });

  it('deletes a document', async () => {
    const doc = { ...sampleDoc, schoolyear: { ...sampleDoc.schoolyear, id: 'doc1' } };
    await adapter.saveDoc(doc);
    await adapter.deleteDoc('doc1');
    await expect(adapter.loadDoc('doc1')).rejects.toThrow();
  });

  it('rejects invalid schema on load', async () => {
    localStorage.setItem('curriculr-planner:doc:bad', JSON.stringify({ foo: 'bar' }));
    localStorage.setItem('curriculr-planner:docs', JSON.stringify(['bad']));
    await expect(adapter.loadDoc('bad')).rejects.toThrow(/Invalid/);
  });

  it('tracks active doc', async () => {
    await adapter.setActiveDoc('doc1');
    expect(await adapter.getActiveDoc()).toBe('doc1');
  });

  it('exports JSON backup string', () => {
    const json = adapter.exportJson(sampleDoc);
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe(6);
    expect(parsed.meta.name).toBe('Plan');
  });

  it('imports valid JSON backup', async () => {
    const json = JSON.stringify(sampleDoc);
    const imported = await adapter.importJson(json);
    expect(imported.schoolyear.label).toBe('2026/27');
  });

  it('rejects malformed JSON on import', async () => {
    await expect(adapter.importJson('{not json}')).rejects.toThrow();
  });

  it('migrates a v1 doc on load', async () => {
    const v1 = {
      version: 1,
      schoolyear: {
        id: 'sy-mig', label: '2025/26',
        firstSchoolDay: '2025-08-11', firstTeachingDay: '2025-08-11', lastSchoolDay: '2026-06-26',
        holidays: [], quarterBoundaries: ['2025-10-31', '2026-01-31', '2026-04-15'],
        createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z'
      },
      categories: [{ id: 'c1', label: 'Konferenz', color: '#0058A0', slug: 'konferenz', keywords: [] }],
      events: [], annotations: [], availableGroups: [],
      meta: { name: 'Alt', lastSaved: '2025-01-01T00:00:00.000Z' }
    };
    localStorage.setItem('curriculr-planner:doc:sy-mig', JSON.stringify(v1));
    localStorage.setItem('curriculr-planner:docs', JSON.stringify(['sy-mig']));

    const loaded = await adapter.loadDoc('sy-mig');
    expect(loaded.version).toBe(6);
    expect(loaded.ignoredConflicts).toEqual([]);
  });

  it('migrates a v1 doc on importJson', async () => {
    const v1Json = JSON.stringify({
      version: 1,
      schoolyear: {
        id: 'sy-imp', label: '2025/26',
        firstSchoolDay: '2025-08-11', firstTeachingDay: '2025-08-11', lastSchoolDay: '2026-06-26',
        holidays: [], quarterBoundaries: ['2025-10-31', '2026-01-31', '2026-04-15'],
        createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z'
      },
      categories: [{ id: 'c1', label: 'Konferenz', color: '#0058A0', slug: 'konferenz', keywords: [] }],
      events: [], annotations: [], availableGroups: [],
      meta: { name: 'Alt', lastSaved: '2025-01-01T00:00:00.000Z' }
    });
    const doc = await adapter.importJson(v1Json);
    expect(doc.version).toBe(6);
    expect(doc.ignoredConflicts).toEqual([]);
  });

  it.each([
    ['firstSchoolDay', '0026-08-24', /Erster Schultag.*2000 und 2100/],
    ['lastSchoolDay', '2026-02-30', /Letzter Schultag/],
    ['lastSchoolDay', '2090-07-16', /Zeitraum des Schuljahres ist zu lang/]
  ])('rejects a backup with an impossible schoolyear (%s = %s)', async (field, value, message) => {
    const doc = { ...sampleDoc, schoolyear: { ...sampleDoc.schoolyear, [field]: value } };
    await expect(adapter.importJson(JSON.stringify(doc))).rejects.toThrow(message);
  });

  it('still loads a stored plan with an extreme schoolyear', async () => {
    const doc = { ...sampleDoc, schoolyear: { ...sampleDoc.schoolyear, firstSchoolDay: '0026-08-24' } };
    localStorage.setItem('curriculr-planner:doc:sy1', JSON.stringify(doc));
    await expect(adapter.loadDoc('sy1')).resolves.toMatchObject({ meta: { name: 'Plan' } });
  });

  it('import errors are short, German and name the field', async () => {
    const bad = { ...sampleDoc, events: [{ id: 'e' }] };
    await expect(adapter.importJson(JSON.stringify(bad))).rejects.toThrow(
      'Ungültige Backup-Datei: Termin 1, Feld „Titel“ fehlt oder ist ungültig.'
    );
    await expect(adapter.importJson('null')).rejects.toThrow('enthält keinen Curricu:lr-Plan');
    await expect(adapter.importJson(JSON.stringify({ ...sampleDoc, version: 7 }))).rejects.toThrow('neueren Programmversion');
  });

  it('lists unreadable plans and hands out their raw data', async () => {
    await adapter.saveDoc(sampleDoc);
    const raw = JSON.stringify({ ...sampleDoc, meta: { name: 'Defekt', lastSaved: 'x' }, events: [{ id: 'e' }] });
    localStorage.setItem('curriculr-planner:doc:bad', raw);
    localStorage.setItem('curriculr-planner:doc:broken', '{"half');
    localStorage.setItem('curriculr-planner:docs', JSON.stringify(['sy1', 'bad', 'broken', 'gone']));
    expect((await adapter.listDocs()).map((d) => d.id)).toEqual(['sy1']);
    expect(await adapter.listUnreadableDocs()).toEqual([
      { id: 'bad', name: 'Defekt', reason: 'Termin 1, Feld „Titel“ fehlt oder ist ungültig.' },
      { id: 'broken', name: null, reason: 'Kein gültiges JSON.' }
    ]);
    expect(adapter.getRawDoc('bad')).toBe(raw);
  });

  it('finds the plans again when the list itself is damaged', async () => {
    await adapter.saveDoc(sampleDoc);
    localStorage.setItem('curriculr-planner:docs', '[oops');
    expect((await adapter.listDocs()).map((d) => d.id)).toEqual(['sy1']);
  });

  it('readLastSaved tells missing and unreadable apart', async () => {
    await adapter.saveDoc(sampleDoc);
    localStorage.setItem('curriculr-planner:doc:broken', '{"half');
    expect(adapter.readLastSaved('sy1')).toBe('2026-05-26T00:00:00Z');
    expect(adapter.readLastSaved('broken')).toBe('');
    expect(adapter.readLastSaved('gone')).toBeNull();
  });
});
