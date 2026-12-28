import type { PlannerDocument } from '@/types';
import { MAX_SCHOOLYEAR_DAYS } from './plan-validation';

/** Why WordPress refused a request, as far as the app reacts to it. */
export type RefusalReason = 'expired' | 'forbidden';

export const NOT_REACHABLE = 'WordPress nicht erreichbar — Internet/Adresse prüfen.';
export const BAD_URL =
  'Die WordPress-Adresse ist ungültig. Sie muss mit https:// beginnen und darf weder Zugangsdaten noch „?“ oder „#“ enthalten.';
export const TIMED_OUT = 'WordPress hat nicht rechtzeitig geantwortet. Bitte versuchen Sie es später erneut.';
export const PUSH_TIMED_OUT =
  'WordPress hat nicht rechtzeitig geantwortet. Es ist unklar, ob Ihr Stand angekommen ist. Bitte senden Sie ihn erneut.';
export const ADDRESS_CHANGED = 'Die WordPress-Adresse hat sich geändert. Sie wurden abgemeldet. Bitte melden Sie sich erneut an.';
export const SESSION_EXPIRED = 'Ihre Sitzung ist abgelaufen oder ungültig. Bitte erneut mit IServ anmelden.';
export const FORBIDDEN =
  'Sie haben keine Berechtigung für die Pläne auf WordPress. Bitte wenden Sie sich an die Schulleitung ' +
  'oder an die Digitalisierungsbeauftragte bzw. den Digitalisierungsbeauftragten.';
export const NOT_LOGGED_IN = 'Nicht angemeldet. Bitte unter Einstellungen → Veröffentlichung & Export anmelden.';
export const NOT_LINKED = 'Dieser Plan ist nicht mit WordPress verknüpft (Einstellungen → Veröffentlichung & Export).';
export const REQUEST_DROPPED =
  'Die Anmeldung oder die WordPress-Adresse hat sich geändert. Der Vorgang wurde abgebrochen, bitte versuchen Sie es erneut.';
export const PLAN_MISSING = 'Der Plan ist auf WordPress nicht mehr vorhanden.';
export const NO_INTERFACE =
  'Unter dieser Adresse antwortet das Terminplan-Plugin nicht. Bitte prüfen Sie die WordPress-Adresse und den ' +
  'Schuljahr-Schlüssel und ob das Plugin aktiv ist.';
export const UNREADABLE_PLAN =
  'Der auf WordPress gespeicherte Plan lässt sich nicht lesen. Er ist beschädigt oder stammt aus einer neueren ' +
  'Programmversion. Bitte wenden Sie sich an die Digitalisierungsbeauftragte bzw. den Digitalisierungsbeauftragten.';

const MAX_NAMED = 3;

const SCHOOLYEAR_FIELDS: Record<string, string> = {
  firstSchoolDay: 'Erster Schultag',
  firstTeachingDay: 'Erster Unterrichtstag',
  lastSchoolDay: 'Letzter Schultag',
  range: `Zeitraum des Schuljahres (höchstens ${MAX_SCHOOLYEAR_DAYS} Tage)`,
  quarterBoundaries: 'Quartalsgrenzen',
};

/** Names what `schoolyear_…` codes complain about; null if there are none. */
function describeSchoolyear(codes: string[], doc: PlannerDocument): string | null {
  const own = codes.filter((code) => code.startsWith('schoolyear_'));
  if (own.length === 0) return null;
  const names = own.map((code) => {
    const [, field = '', index] = /^schoolyear_([A-Za-z]+)_invalid(?:_(\d+))?$/.exec(code) ?? [];
    if (field !== 'holidays') return SCHOOLYEAR_FIELDS[field] ?? 'Schuljahr';
    const label = index === undefined ? undefined : doc.schoolyear.holidays[Number(index)]?.label;
    return label ? `Ferien/Feiertag „${label}“` : 'Ferien/Feiertage';
  });
  const unique = [...new Set(names)];
  const rest = unique.length - MAX_NAMED;
  return `Bitte prüfen Sie unter Einstellungen → Schuljahr & Quartale: ${unique.slice(0, MAX_NAMED).join(', ')}${rest > 0 ? ` und ${rest} weitere` : ''}.`;
}

/** German message for the `details` codes of a refused plan (HTTP 400). */
export function describeRefusedPlan(details: unknown, doc: PlannerDocument): string {
  const codes = Array.isArray(details) ? details.filter((d): d is string => typeof d === 'string') : [];
  const intro = 'WordPress hat den Plan nicht angenommen.';
  const badEvents = codes.flatMap((code) => {
    const index = /^invalid_event_(\d+)$/.exec(code)?.[1];
    return index === undefined ? [] : [doc.events?.[Number(index)]?.title || 'ohne Titel'];
  });
  const parts: string[] = [];
  if (badEvents.length > 0) {
    const named = badEvents.slice(0, MAX_NAMED).map((title) => `„${title}“`).join(', ');
    const rest = badEvents.length - MAX_NAMED;
    parts.push(`Bitte prüfen Sie Datum und Uhrzeit bei: ${named}${rest > 0 ? ` und ${rest} weiteren Terminen` : ''}.`);
  }
  const schoolyear = describeSchoolyear(codes, doc);
  if (schoolyear) parts.push(schoolyear);
  if (codes.some((code) => code.includes('annotation'))) parts.push('Mindestens eine Notiz ist ungültig.');
  if (parts.length === 0) parts.push('Bitte wenden Sie sich an die Digitalisierungsbeauftragte bzw. den Digitalisierungsbeauftragten.');
  return [intro, ...parts].join(' ');
}
