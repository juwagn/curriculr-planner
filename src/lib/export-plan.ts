import { toast } from 'sonner';
import type { PlannerDocument } from '@/types';
import { downloadText } from './download';
import { buildExcel } from './excel-export';
import { buildIcs } from './ics-export';
import { todayIso } from './plan-validation';
import { slugify } from './slugify';

const fileName = (doc: PlannerDocument) => slugify(doc.meta.name) || 'plan';

export function exportIcs(doc: PlannerDocument): void {
  downloadText(buildIcs(doc), `${fileName(doc)}.ics`, 'text/calendar;charset=utf-8');
  toast.success('ICS heruntergeladen');
}

export function exportExcel(doc: PlannerDocument): void {
  downloadText(buildExcel(doc), `${fileName(doc)}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast.success('Excel heruntergeladen');
}

export function exportJson(doc: PlannerDocument): void {
  downloadText(JSON.stringify(doc, null, 2), `curriculr-backup-${todayIso()}.json`);
  toast.success('Backup heruntergeladen');
}
