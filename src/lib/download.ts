import type { PlannerDocument } from '@/types';
import { slugify } from './slugify';

export function downloadText(text: BlobPart, filename: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // Revoking right away cancels the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Backup of the state currently on screen, readable by "JSON-Backup laden". */
export function downloadJson(doc: PlannerDocument) {
  downloadText(JSON.stringify(doc, null, 2), `${slugify(doc.meta.name) || 'plan'}-backup.json`);
}
