import { describe, it, expect } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { buildExcel } from './excel-export';
import { createEmptyDoc } from '@/stores/planner';
import { createDemoDoc } from './demo';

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
  it('produces workbook with Ferien + Terminplan sheets', () => {
    const doc = createEmptyDoc('Plan', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    doc.schoolyear.holidays = [
      { id: 'h1', label: 'Herbstferien', start: '2026-10-19', end: '2026-10-30', type: 'ferien' }
    ];
    doc.schoolyear.quarterBoundaries = ['2026-10-30', '2027-01-29', '2027-04-09'];
    const buf = buildExcel(doc);
    expect(Object.keys(readSheets(buf))).toEqual(['Ferien', 'Terminplan']);
  });

  it('Ferien sheet contains holiday rows', () => {
    const doc = createEmptyDoc('Plan', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    doc.schoolyear.holidays = [
      { id: 'h1', label: 'Herbstferien', start: '2026-10-19', end: '2026-10-30', type: 'ferien' }
    ];
    doc.schoolyear.quarterBoundaries = ['2026-10-30', '2027-01-29', '2027-04-09'];
    const buf = buildExcel(doc);
    expect(readSheets(buf)['Ferien']).toEqual([['Label', 'Start', 'Ende'], ['Herbstferien', '2026-10-19', '2026-10-30']]);
  });

  it('Terminplan sheet contains the event below its week', () => {
    const doc = createDemoDoc();
    const rows = readSheets(buildExcel(doc))['Terminplan']!;
    const event = doc.events[0]!;
    const row = rows.find((r) => r[0] === event.start && r[4] === event.title)!;
    expect(row).toHaveLength(rows[0]!.length);
    expect(row[7]).toBe(event.groups.join(', '));
    expect(rows.slice(0, rows.indexOf(row)).reverse().find((r) => r[0]!.startsWith('SW '))![0]).toContain(`SW ${row[9]!.padStart(2, '0')}`);
  });
});
