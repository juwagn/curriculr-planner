import { buildPrintModel } from './print-model';
import type { PrintCell, PrintEvent, PrintHolidayRow, PrintModel, PrintOutside, PrintScope, PrintWeekRow } from './print-model';
import type { PlannerDocument } from '@/types';
import { APP_VERSION } from './app-version';
import tokens from '@/styles/curriculr-tokens.css?raw';

export function openPrintWindow(
  doc: PlannerDocument,
  scope: PrintScope,
  currentQuarter: 1 | 2 | 3 | 4,
  orientation: 'portrait' | 'landscape'
): void {
  const model = buildPrintModel(doc, scope, currentQuarter);
  const html = generatePrintHtml(model, orientation);

  let frame = document.getElementById('curriculr-print-frame') as HTMLIFrameElement | null;
  if (!frame) {
    frame = document.createElement('iframe');
    frame.id = 'curriculr-print-frame';
    frame.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:0;height:0;border:none';
    document.body.appendChild(frame);
  }

  const frameDoc = frame.contentDocument ?? frame.contentWindow?.document;
  if (!frameDoc) return;
  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  let printed = false;
  const doPrint = () => {
    if (printed) return;
    printed = true;
    try {
      frame!.contentWindow?.focus();
      frame!.contentWindow?.print();
    } catch {
      const win = window.open('', '_blank');
      if (win) {
        win.document.write(html);
        win.document.close();
        win.focus();
        win.print();
      }
    }
  };
  // `load` waits for the logo; the timer only covers browsers that never fire it.
  frame.onload = doPrint;
  setTimeout(doPrint, 2000);
}

const CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 9pt; line-height: 1.3; color: var(--cl-ink-900); background: var(--cl-surface); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .print-section + .print-section { break-before: page; page-break-before: always; }

  .hdr { display: flex; justify-content: space-between; align-items: flex-end; gap: 12pt; padding-bottom: 4pt; border-bottom: 0.75pt solid var(--cl-border); }
  .hdr-left { display: flex; align-items: center; gap: 8pt; }
  /* The original file has wide clear space on both sides of the wordmark. */
  .hdr-logo { height: 18pt; width: auto; flex-shrink: 0; margin: 0 -18pt 0 -23pt; }
  .hdr-school { font-weight: 600; }
  .hdr-info { font-size: 8pt; color: var(--cl-ink-500); }
  .hdr-right { text-align: right; }
  .hdr-main { font-size: 11pt; font-weight: 700; }
  .hdr-sub { font-size: 8pt; color: var(--cl-ink-500); }
  .qt { font-size: 10pt; font-weight: 700; margin: 5pt 0 4pt; }

  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  tfoot { display: table-footer-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  col.col-num { width: 8mm; }
  col.col-date { width: 23mm; }
  col.col-we { width: 24mm; }
  col.col-ann { width: 28mm; }
  col.col-when { width: 45mm; }
  col.col-time { width: 25mm; }
  col.col-cat { width: 45mm; }
  th { background: var(--cl-bg); padding: 3pt; font-size: 8pt; font-weight: 600; text-align: left; border: 0.5pt solid var(--cl-border); }
  td { padding: 2pt 3pt; vertical-align: top; border: 0.5pt solid var(--cl-border); overflow-wrap: break-word; -webkit-hyphens: auto; hyphens: auto; }
  td.td-num, td.td-date { background: var(--cl-bg); font-size: 8pt; font-weight: 700; }
  td.td-num { text-align: center; }
  td.td-ann { font-size: 8pt; white-space: pre-line; }

  .event { padding: 1pt 0 1pt 4pt; margin: 1pt 0; border-left: 3pt solid; }
  .event-time { font-size: 8pt; font-weight: 600; }
  .event-cat { display: block; font-size: 7.5pt; line-height: 1.2; color: var(--cl-ink-500); }
  .day-label { display: block; font-size: 8pt; font-weight: 600; }
  .holiday-name { display: block; font-size: 8pt; font-style: italic; }
  .writeline { border-bottom: 0.5pt dashed var(--cl-line); height: 10pt; margin-bottom: 2pt; display: block; }

  .holiday-row td, td.td-ferien { background-image: repeating-linear-gradient(45deg, var(--cl-bg) 0 4pt, var(--cl-surface) 4pt 8pt); }
  .holiday-row td { text-align: center; font-style: italic; font-weight: 600; padding: 5pt; }

  /* The footer is fixed on every page; the empty table footer keeps its space free. */
  .pdf-ft { position: fixed; bottom: 0; left: 0; right: 0; height: 6mm; padding-top: 2mm; font-size: 8pt; line-height: 1; color: var(--cl-ink-500); text-align: center; }
  tfoot td { height: 8mm; border: none; }
`;

export function generatePrintHtml(
  model: PrintModel,
  orientation: 'portrait' | 'landscape'
): string {
  const stand = model.printedAt.split('-').reverse().join('.');
  const footer = `<div class="pdf-ft">Stand: ${escHtml(stand)} · Curricu:lr Planer ${escHtml(APP_VERSION)}</div>`;
  const sections = model.sections.map((section) => {
    const hasWeekend = section.rows.some((row) => row.type === 'week' && row.weekend);
    const columns = hasWeekend ? 9 : 8;
    const rows = section.rows.map((row) =>
      row.type === 'holiday' ? renderHolidayRow(row, columns) : renderWeekRow(row, hasWeekend)
    ).join('');
    return `
<div class="print-section">
  ${renderHeader(model)}
  <div class="qt">${escHtml(section.quarterLabel)}</div>
  <table>
    <colgroup>
      <col class="col-num" /><col class="col-date" />
      <col /><col /><col /><col /><col />
      ${hasWeekend ? '<col class="col-we" />' : ''}<col class="col-ann" />
    </colgroup>
    <thead>
      <tr>
        <th>SW</th><th>Datum</th>
        <th>Mo</th><th>Di</th><th>Mi</th><th>Do</th><th>Fr</th>
        ${hasWeekend ? '<th>Sa/So</th>' : ''}<th>Anmerkungen</th>
      </tr>
    </thead>
    <tfoot><tr><td colspan="${columns}"></td></tr></tfoot>
    <tbody>${rows}</tbody>
  </table>
</div>`;
  }).join('');

  // A light theme on purpose: paper stays white even if the screen is dark.
  return `<!DOCTYPE html>
<html lang="de" data-theme="light">
<head>
  <meta charset="UTF-8">
  <title>${escHtml(model.schoolName)} · ${escHtml(model.schoolyearLabel)}</title>
  <style>${tokens}</style>
  <style>@page { size: A4 ${orientation}; margin: 8mm 10mm; }${CSS}</style>
</head>
<body>
${footer}
${sections}
${model.outside ? renderOutside(model, model.outside) : ''}
</body>
</html>`;
}

function renderHeader(model: PrintModel): string {
  const info = model.schoolInfo ? `<div class="hdr-info">${escHtml(model.schoolInfo)}</div>` : '';
  return `<div class="hdr">
    <div class="hdr-left">
      <img class="hdr-logo" src="${escHtml(import.meta.env.BASE_URL)}curriculr-logo-auf-hell.svg" alt="Curricu:lr" />
      <div><div class="hdr-school">${escHtml(model.schoolName)}</div>${info}</div>
    </div>
    <div class="hdr-right">
      <div class="hdr-main">${escHtml(model.schoolyearLabel)}</div>
      <div class="hdr-sub">${escHtml(model.docName)}</div>
    </div>
  </div>`;
}

function renderEvent(ev: PrintEvent): string {
  const time = ev.time ? `<span class="event-time">${escHtml(ev.time)}</span> ` : '';
  const category = ev.category ? `<span class="event-cat">${escHtml(ev.category)}</span>` : '';
  return `<div class="event" style="border-left-color:${escHtml(ev.color)}">${time}${escHtml(ev.title)}${category}</div>`;
}

function renderCell(cell: PrintCell): string {
  const label = cell.holidayLabel ? `<span class="holiday-name">${escHtml(cell.holidayLabel)}</span>` : '';
  const content = label + cell.events.map(renderEvent).join('');
  if (cell.ferien) return `<td class="td-ferien">${content}</td>`;
  return `<td>${content || '<span class="writeline"></span><span class="writeline"></span>'}</td>`;
}

function renderWeekRow(row: PrintWeekRow, hasWeekend: boolean): string {
  const weekend = (row.weekend ?? []).map((day) =>
    `<span class="day-label">${escHtml(day.dayLabel)}</span>${day.events.map(renderEvent).join('')}`
  ).join('');
  const holiday = row.holidayLabel ? `<span class="holiday-name">${escHtml(row.holidayLabel)}</span>` : '';

  return `<tr>
  <td class="td-num">${escHtml(row.swIndex)}</td>
  <td class="td-date">${escHtml(row.dateRange)}${holiday}</td>
  ${row.cells.map(renderCell).join('')}
  ${hasWeekend ? `<td>${weekend}</td>` : ''}<td class="td-ann">${row.annotation ? escHtml(row.annotation) : ''}</td>
</tr>`;
}

function renderHolidayRow(row: PrintHolidayRow, columns: number): string {
  return `<tr class="holiday-row"><td colspan="${columns}">${escHtml(row.label)} · ${escHtml(row.dateRange)}</td></tr>`;
}

function renderOutside(model: PrintModel, { events, notes }: PrintOutside): string {
  const eventRows = events.map((ev) => `<tr>
  <td>${escHtml(ev.dateRange)}</td><td>${escHtml(ev.time ?? 'ganztägig')}</td>
  <td>${renderEvent({ title: ev.title, color: ev.color })}</td><td>${escHtml(ev.category ?? '')}</td>
</tr>`);
  const noteRows = notes.map((note) => `<tr>
  <td>${escHtml(note.dateRange)}</td><td></td><td class="td-ann">${escHtml(note.text)}</td><td>Anmerkung</td>
</tr>`);
  return `
<div class="print-section">
  ${renderHeader(model)}
  <div class="qt">Außerhalb des Schuljahres</div>
  <table>
    <colgroup><col class="col-when" /><col class="col-time" /><col /><col class="col-cat" /></colgroup>
    <thead><tr><th>Datum</th><th>Uhrzeit</th><th>Termin</th><th>Kategorie</th></tr></thead>
    <tfoot><tr><td colspan="4"></td></tr></tfoot>
    <tbody>${[...eventRows, ...noteRows].join('')}</tbody>
  </table>
</div>`;
}

function escHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
