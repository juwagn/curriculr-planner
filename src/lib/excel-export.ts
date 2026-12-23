import type { PlannerDocument } from '@/types';
import { computeSchoolweeks } from './schoolweeks';
import { annotationsForWeek } from './annotations';
import { writeXlsx } from './xlsx-writer';

export function buildExcel(doc: PlannerDocument): ArrayBuffer {
  const ferienRows: (string | number)[][] = [
    ['Label', 'Start', 'Ende']
  ];
  for (const h of doc.schoolyear.holidays) {
    ferienRows.push([h.label, h.start, h.end]);
  }

  const weeks = computeSchoolweeks(doc.schoolyear);
  const planRows: (string | number)[][] = [
    ['Datum', 'Startzeit', 'Endzeit', 'Ganztägig', 'Titel', 'Kategorie', 'Standort', 'Gruppen', 'Bemerkung', 'SW', 'Anmerkung SW']
  ];

  for (const w of weeks) {
    const swEvents = doc.events
      .filter((e) => e.start >= w.startDate && e.start <= w.endDate)
      .sort((a, b) => a.start.localeCompare(b.start));
    const annotation = annotationsForWeek(doc.annotations, w.startDate)
      .map((item) => item.text)
      .filter((text) => text.trim().length > 0)
      .join('\n');
    const swLabel = `SW ${w.index.toString().padStart(2, '0')} · ${w.startDate} – ${w.endDate}`;
    planRows.push([swLabel, '', '', '', '', '', '', '', '', '', annotation]);
    for (const e of swEvents) {
      const cat = doc.categories.find((c) => c.id === e.categoryId);
      planRows.push([
        e.start,
        e.allDay ? '' : e.startTime ?? '',
        e.allDay ? '' : e.endTime ?? '',
        e.allDay ? 'ja' : 'nein',
        e.title,
        cat?.label ?? '',
        e.location ?? '',
        e.groups.join(', '),
        e.notes ?? '',
        w.index,
        ''
      ]);
    }
  }

  return writeXlsx([{ name: 'Ferien', rows: ferienRows }, { name: 'Terminplan', rows: planRows }]);
}
