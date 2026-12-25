import { describe, it, expect } from 'vitest';
import { version } from '../../package.json';
import { generatePrintHtml } from './print-window';
import type { PrintModel } from './print-model';

const MODEL: PrintModel = {
  schoolName: 'Testschule',
  schoolInfo: 'Musterstr. 1',
  docName: 'Testplan 2025/26',
  schoolyearLabel: '2025/26',
  sections: [
    {
      quarterIndex: 1,
      quarterLabel: '1. Quartal · Sep 2025 – Okt 2025',
      rows: [
        {
          type: 'week',
          swIndex: '00',
          dateRange: '01.09.–05.09.',
          cells: [
            { events: [{ title: 'Einschulung', time: '09:00', color: '#0058A0' }] },
            { events: [] },
            { events: [] },
            { events: [] },
            { events: [] }
          ],
          annotation: 'Begrüßungswoche'
        },
        {
          type: 'holiday',
          label: 'Herbstferien',
          dateRange: '06.10.–17.10.'
        }
      ]
    }
  ],
  printedAt: '2026-06-03'
};

describe('generatePrintHtml', () => {
  it('contains school name', () => {
    const html = generatePrintHtml(MODEL, 'landscape');
    expect(html).toContain('Testschule');
  });

  it('contains event title', () => {
    const html = generatePrintHtml(MODEL, 'landscape');
    expect(html).toContain('Einschulung');
  });

  it('contains timed event time prefix', () => {
    const html = generatePrintHtml(MODEL, 'landscape');
    expect(html).toContain('09:00');
  });

  it('sets A4 landscape in @page when orientation is landscape', () => {
    const html = generatePrintHtml(MODEL, 'landscape');
    expect(html).toContain('size: A4 landscape');
  });

  it('sets A4 portrait in @page when orientation is portrait', () => {
    const html = generatePrintHtml(MODEL, 'portrait');
    expect(html).toContain('size: A4 portrait');
  });

  it('holiday row has colspan="8"', () => {
    const html = generatePrintHtml(MODEL, 'landscape');
    expect(html).toContain('colspan="8"');
  });

  it('empty cell contains writeline spans', () => {
    const html = generatePrintHtml(MODEL, 'landscape');
    expect(html).toContain('class="writeline"');
  });

  it('annotation text appears in output', () => {
    const html = generatePrintHtml(MODEL, 'landscape');
    expect(html).toContain('Begrüßungswoche');
  });

  it('event div uses border-left-color for category color', () => {
    const html = generatePrintHtml(MODEL, 'landscape');
    expect(html).toContain('border-left-color:#0058A0');
  });

  it('escapes HTML special characters in school name', () => {
    const model = { ...MODEL, schoolName: '<b>Bad &amp; School</b>' };
    const html = generatePrintHtml(model, 'landscape');
    expect(html).not.toContain('<b>Bad &amp; School</b>');
  });
});

describe('generatePrintHtml event title wrapping', () => {
  it('wraps event titles and never cuts them off', () => {
    const emptyModel: PrintModel = {
      schoolName: 'Test', docName: 'Plan', schoolyearLabel: '2026/27',
      sections: [], printedAt: '2026-06-08'
    };
    const html = generatePrintHtml(emptyModel, 'landscape');
    expect(html).not.toContain('white-space: nowrap');
    expect(html).not.toContain('line-clamp');
    expect(html).not.toContain('overflow: hidden');
    expect(html).toContain('overflow-wrap: break-word');
  });
});

describe('generatePrintHtml layout', () => {
  const week = { type: 'week' as const, swIndex: '–', dateRange: '12.10.–16.10.', cells: Array.from({ length: 5 }, () => ({ events: [] })) as unknown as import('./print-model').PrintWeekRow['cells'] };
  const evil = `<img src=x onerror="a('b')">`;

  it('names the date, the product and its version in the footer', () => {
    expect(generatePrintHtml(MODEL, 'portrait')).toContain(`Stand: 03.06.2026 · Curricu:lr Planer ${version}`);
  });

  it('uses the original logo and the design tokens', () => {
    const html = generatePrintHtml(MODEL, 'portrait');
    expect(html).toContain('src="/curriculr-logo-auf-hell.svg" alt="Curricu:lr"');
    expect(html).toContain('color: var(--cl-ink-900)');
    expect(html).toContain('data-theme="light"');
    expect(html).not.toContain('text-transform');
  });

  it('adds a weekend column only where it is needed', () => {
    expect(generatePrintHtml(MODEL, 'portrait')).not.toContain('Sa/So');
    const rows = [{ ...week, holidayLabel: 'Herbstferien', weekend: [{ dayLabel: 'Sa 17.10.', events: [{ title: 'Schulfest', color: '#0058A0', category: 'Fest' }] }] }, ...MODEL.sections[0]!.rows];
    const html = generatePrintHtml({ ...MODEL, sections: [{ ...MODEL.sections[0]!, rows }] }, 'portrait');
    const body = new DOMParser().parseFromString(html, 'text/html');
    for (const tr of body.querySelectorAll('tr')) {
      expect([...tr.children].reduce((sum, c) => sum + Number(c.getAttribute('colspan') ?? 1), 0)).toBe(9);
    }
    expect(body.querySelector('tbody tr')!.textContent).toMatch(/Herbstferien[\s\S]*Sa 17\.10\.[\s\S]*Schulfest[\s\S]*Fest/);
  });

  it('escapes every text that comes from the plan', () => {
    const ev = { title: evil, time: evil, category: evil, color: evil };
    const html = generatePrintHtml({
      schoolName: evil, schoolInfo: evil, docName: evil, schoolyearLabel: evil, printedAt: evil,
      sections: [{ quarterIndex: 1, quarterLabel: evil, rows: [
        { ...week, swIndex: evil, dateRange: evil, holidayLabel: evil, annotation: evil, cells: [{ events: [ev], holidayLabel: evil }, ...week.cells.slice(1)] as typeof week.cells, weekend: [{ dayLabel: evil, events: [ev] }] },
        { type: 'holiday', label: evil, dateRange: evil }
      ] }],
      outside: { events: [{ ...ev, dateRange: evil }], notes: [{ dateRange: evil, text: evil }] }
    }, 'landscape');
    const body = new DOMParser().parseFromString(html, 'text/html');
    expect(html).not.toContain('<img src=x');
    expect(body.querySelectorAll('[onerror]')).toHaveLength(0);
    expect(body.querySelectorAll('img')).toHaveLength(2);
    expect(body.body.textContent).toContain('Außerhalb des Schuljahres');
  });
});
