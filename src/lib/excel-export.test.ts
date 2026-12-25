import { describe, it, expect } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { buildExcel } from './excel-export';
import { createEmptyDoc } from '@/stores/planner';
import { createDemoDoc } from './demo';
import { readLikeKonverter } from './__fixtures__/konverter-contract';
import type { PlanEvent } from '@/types';

/** Sheet name → rows of cell texts. */
function readSheets(buf: ArrayBuffer): Record<string, string[][]> {
  const files = unzipSync(new Uint8Array(buf));
  const xml = (path: string) => new DOMParser().parseFromString(strFromU8(files[path]!), 'application/xml');
  return Object.fromEntries([...xml('xl/workbook.xml').querySelectorAll('sheet')].map((sheet, i) => [
    sheet.getAttribute('name')!,
    [...xml(`xl/worksheets/sheet${i + 1}.xml`).querySelectorAll('row')].map((row) => [...row.querySelectorAll('c')].map((c) => c.textContent ?? '')),
  ]));
}

describe('buildExcel', () => {
  it('produces workbook with the sheets the converter reads', () => {
    const doc = createEmptyDoc('Plan', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    doc.schoolyear.holidays = [
      { id: 'h1', label: 'Herbstferien', start: '2026-10-19', end: '2026-10-30', type: 'ferien' }
    ];
    doc.schoolyear.quarterBoundaries = ['2026-10-30', '2027-01-29', '2027-04-09'];
    const buf = buildExcel(doc);
    expect(Object.keys(readSheets(buf))).toEqual(['Terminplan', 'Ferien', 'Kategorien']);
  });

  it('Ferien sheet contains holiday rows', () => {
    const doc = createEmptyDoc('Plan', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    doc.schoolyear.holidays = [
      { id: 'h1', label: 'Herbstferien', start: '2026-10-19', end: '2026-10-30', type: 'ferien' }
    ];
    doc.schoolyear.quarterBoundaries = ['2026-10-30', '2027-01-29', '2027-04-09'];
    const buf = buildExcel(doc);
    const rows = readSheets(buf)['Ferien']!;
    expect(rows[1]).toEqual(['Bezeichnung', 'Von', 'Bis']);
    // The converter reads from row 3 to the first empty row.
    expect(rows.slice(2, 4)).toEqual([['Herbstferien', '2026-10-19', '2026-10-30'], []]);
  });

  it('Terminplan sheet contains the event below its week', () => {
    const doc = createDemoDoc();
    const rows = readSheets(buildExcel(doc))['Terminplan']!;
    const event = doc.events[0]!;
    const row = rows.find((r) => r[13] === event.start && r[7] === event.title)!;
    expect(row).toHaveLength(rows[0]!.length);
    expect(row[12]).toBe(event.groups.join(', '));
    const heading = rows.slice(0, rows.indexOf(row)).reverse().find((r) => r[7] === '')!;
    expect(heading.slice(0, 2)).toEqual(row.slice(0, 2));
    expect(heading[10]).toBe('Schuljahresbeginn – Klassenleitungen organisieren');
  });
});

describe('buildExcel read by the converter', () => {
  const expected = (e: PlanEvent) => ({ title: e.title, start: e.start, end: e.end, startTime: e.startTime ?? '', endTime: e.endTime ?? '', allDay: e.allDay });
  const pick = ({ title, start, end, startTime, endTime, allDay }: ReturnType<typeof expected>) => ({ title, start, end, startTime, endTime, allDay });

  it('returns all 14 demo events with exact dates, times and categories', () => {
    const doc = createDemoDoc();
    const { events, holidays } = readLikeKonverter(readSheets(buildExcel(doc)));
    const byDate = [...doc.events].sort((a, b) => a.start.localeCompare(b.start));
    expect(events).toHaveLength(14);
    expect(events.map(pick)).toEqual(byDate.map(expected));
    expect(events.map((e) => e.category)).toEqual(byDate.map((e) => doc.categories.find((c) => c.id === e.categoryId)!.label));
    expect(holidays.map((h) => [h.title, h.start, h.end])).toEqual(doc.schoolyear.holidays.map((h) => [h.label, h.start, h.end]));
  });

  it('keeps events on weekends, in holidays, outside the school year and across weeks', () => {
    const doc = createDemoDoc();
    const base = { categoryId: doc.categories[0]!.id, groups: [] };
    doc.events = [
      { ...base, id: '1', title: 'Vor dem Schuljahr', start: '2026-07-01', end: '2026-07-01', allDay: true },
      { ...base, id: '2', title: 'Samstag mit Uhrzeit', start: '2026-09-26', end: '2026-09-26', allDay: false, startTime: '10:00', endTime: '15:00' },
      { ...base, id: '3', title: 'Sonntag', start: '2026-09-27', end: '2026-09-27', allDay: true },
      { ...base, id: '4', title: 'Herbstferien', start: '2026-10-15', end: '2026-10-15', allDay: true },
      { ...base, id: '5', title: 'Fahrt', start: '2026-11-05', end: '2026-11-18', allDay: true },
      { ...base, id: '6', title: 'Nach dem Schuljahr', start: '2027-08-31', end: '2027-08-31', allDay: false, startTime: '08:00', endTime: '09:00' }
    ];
    expect(readLikeKonverter(readSheets(buildExcel(doc))).events.map(pick)).toEqual(doc.events.map(expected));
  });

  it('puts what the converter has no field for into the note and extra columns', () => {
    const doc = createDemoDoc();
    doc.events = [{
      id: '1', title: '=1+1\nzweite Zeile', start: '2026-09-07', end: '2026-09-09', allDay: false, startTime: '08:00', endTime: '14:00',
      categoryId: doc.categories[0]!.id, groups: ['Sek I', 'Eltern'], location: 'Aula', notes: 'Zeile 1\nZeile 2'
    }];
    const sheets = readSheets(buildExcel(doc));
    const [event] = readLikeKonverter(sheets).events;
    expect(event).toMatchObject({
      title: '=1+1 zweite Zeile', start: '2026-09-07', end: '2026-09-09', startTime: '08:00', allDay: false,
      note: 'Zeile 1 · Zeile 2 · Ende: 09.09.2026, 14:00 Uhr · Ort: Aula · Gruppen: Sek I, Eltern'
    });
    const row = sheets['Terminplan']!.slice(1).find((r) => r[7])!;
    expect(row.slice(11)).toEqual(['Aula', 'Sek I, Eltern', '2026-09-07', '2026-09-09', '14:00', 'Zeile 1\nZeile 2']);
  });

  it('keeps week notes readable without turning them into events', () => {
    const doc = createDemoDoc();
    doc.events = [];
    const note = (id: string, weekStart: string) => ({ id, weekStart, text: `Notiz ${id}`, order: 0, updatedAt: '' });
    doc.annotations = [note('Schulwoche', '2026-09-14'), note('Ferien', '2026-10-12'), note('außerhalb', '2027-08-02')];
    const sheets = readSheets(buildExcel(doc));
    expect(readLikeKonverter(sheets).events).toEqual([]);
    expect(sheets['Terminplan']!.map((r) => r[10]).filter((t) => t?.startsWith('Notiz'))).toEqual(['Notiz Schulwoche', 'Notiz Ferien', 'Notiz außerhalb']);
  });

  it('writes heading rows without a week number only for notes', () => {
    const doc = createDemoDoc();
    const rows = readSheets(buildExcel(doc))['Terminplan']!.slice(1);
    expect(rows.filter((r) => r[0] === '' && r[7] === '')).toEqual([]);
    expect(rows.some((r) => r[7] === 'Nachschreibklausur')).toBe(true);
  });

  it('names a missing category and lists it for the converter', () => {
    const doc = createDemoDoc();
    doc.events = [{ ...doc.events[0]!, title: 'Herbstferien', categoryId: 'weg' }];
    const sheets = readSheets(buildExcel(doc));
    expect(readLikeKonverter(sheets).events).toMatchObject([{ title: 'Herbstferien', category: 'Ohne Kategorie' }]);
    expect(readSheets(buildExcel(createDemoDoc()))['Kategorien']!.map((r) => r[0])).not.toContain('Ohne Kategorie');
  });
});
