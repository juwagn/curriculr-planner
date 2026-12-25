/**
 * Minimal re-statement of how the "Terminplan-Konverter" (sibling plugin) reads
 * the school week format of an Excel file. Written from the described behaviour,
 * not copied: the converter is GPL, this repository is not.
 *
 * Contract, sheet "Terminplan" (row 1 starts with "SW-Key"):
 * - a row counts as an event only if column H (title) is filled
 * - B: date (YYYY-MM-DD or DD.MM.YYYY); Mo–Fr in E is added to it as 0–4 days,
 *   any other text in E leaves it unchanged
 * - E empty: spans several days, G may hold the end date (default: B + 4 days)
 * - F start time, otherwise G end time, I category, J "Ja" for all-day, K note
 * Sheet "Ferien": A name, B from, C to; from row 3 to the first empty row. An
 * event named like a holiday is skipped if it has no category of its own.
 * Sheet "Kategorien": A label, B color, from row 2.
 */
export interface KonverterRow {
  title: string;
  start: string;
  end: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  category: string;
  note: string;
}

const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr'];

function date(value: string): string {
  const german = value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  return german ? `${german[3]}-${german[2]}-${german[1]}` : value.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? '';
}
const time = (value: string) => value.match(/^\d{2}:\d{2}/)?.[0] ?? '';
const plus = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);

export function readLikeKonverter(sheets: Record<string, string[][]>): { events: KonverterRow[]; holidays: KonverterRow[] } {
  const rows = sheets['Terminplan'] ?? [];
  if (rows[0]?.[0] !== 'SW-Key') return { events: [], holidays: [] };

  const holidayRows = (sheets['Ferien'] ?? []).slice(2);
  const end = holidayRows.findIndex((r) => !r[0] && !r[1]);
  const holidays = (end < 0 ? holidayRows : holidayRows.slice(0, end)).map((r) => ({
    title: r[0] ?? '', start: date(r[1] ?? ''), end: date(r[2] ?? ''), startTime: '', endTime: '', allDay: true, category: 'Ferien', note: r[3] ?? ''
  }));
  const known = (sheets['Kategorien'] ?? []).slice(1).map((r) => r[0]);

  const events = rows.slice(1).filter((r) => r[7]?.trim()).map((r) => {
    const cell = (i: number) => (r[i] ?? '').trim();
    const start = plus(date(cell(1)), Math.max(0, DAYS.indexOf(cell(4))));
    const endTime = time(cell(6));
    const spans = cell(4) === '';
    return {
      title: cell(7), start,
      end: spans ? date(cell(6)) || plus(date(cell(1)), 4) : start,
      startTime: time(cell(5)), endTime,
      allDay: cell(9) === 'Ja' || (!time(cell(5)) && !endTime),
      category: known.includes(cell(8)) ? cell(8) : '',
      note: cell(10)
    };
  }).filter((e) => e.category !== '' || !holidays.some((h) => h.title.toLowerCase() === e.title.toLowerCase()));
  return { events, holidays };
}
