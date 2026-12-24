import { z } from 'zod';
import type { Holiday, ISODate } from '@/types';
import { isPlausibleDate } from './plan-validation';

const BASE_URL = 'https://openholidaysapi.org';

const ApiDate = z.string().refine(isPlausibleDate);

/** Only the fields used here; anything else the service sends is ignored. */
const OpenHolidayItemSchema = z
  .object({
    startDate: ApiDate,
    endDate: ApiDate,
    name: z.array(z.object({ language: z.string(), text: z.string() }))
  })
  .refine((item) => item.startDate <= item.endDate);

export type OpenHolidayItem = z.infer<typeof OpenHolidayItemSchema>;
export type OpenHolidayName = OpenHolidayItem['name'][number];

export interface GermanState {
  code: string;
  name: string;
}

export const GERMAN_STATES: GermanState[] = [
  { code: 'DE-BW', name: 'Baden-Württemberg' },
  { code: 'DE-BY', name: 'Bayern' },
  { code: 'DE-BE', name: 'Berlin' },
  { code: 'DE-BB', name: 'Brandenburg' },
  { code: 'DE-HB', name: 'Bremen' },
  { code: 'DE-HH', name: 'Hamburg' },
  { code: 'DE-HE', name: 'Hessen' },
  { code: 'DE-MV', name: 'Mecklenburg-Vorpommern' },
  { code: 'DE-NI', name: 'Niedersachsen' },
  { code: 'DE-NW', name: 'Nordrhein-Westfalen' },
  { code: 'DE-RP', name: 'Rheinland-Pfalz' },
  { code: 'DE-SL', name: 'Saarland' },
  { code: 'DE-SN', name: 'Sachsen' },
  { code: 'DE-ST', name: 'Sachsen-Anhalt' },
  { code: 'DE-SH', name: 'Schleswig-Holstein' },
  { code: 'DE-TH', name: 'Thüringen' }
];

function germanLabel(name: OpenHolidayName[]): string {
  const de = name.find((n) => n.language === 'DE');
  return (de ?? name[0])?.text ?? 'Termin';
}

export function mapHoliday(item: OpenHolidayItem, type: Holiday['type']): Holiday {
  return {
    id: crypto.randomUUID(),
    label: germanLabel(item.name),
    start: item.startDate,
    end: item.endDate,
    type,
    source: 'api'
  };
}

/**
 * Manuelle Einträge bleiben, alte API-Einträge werden durch die neuen ersetzt.
 * Leere Platzhalter-Zeilen (ohne Start und Ende) werden verworfen.
 */
export function mergeFetchedHolidays(existing: Holiday[], fetched: Holiday[]): Holiday[] {
  const manual = existing.filter((h) => h.source !== 'api' && (h.start || h.end));
  return [...manual, ...fetched];
}

const UNREADABLE = 'Die Antwort von openholidaysapi.org ist nicht lesbar.';

/** Trust boundary: single unusable entries are left out, an unusable answer is an error. */
async function fetchItems(url: string): Promise<OpenHolidayItem[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`openholidaysapi.org meldet einen Fehler (${res.status}).`);
  const body: unknown = await res.json().catch(() => null);
  if (!Array.isArray(body)) throw new Error(UNREADABLE);
  const items = body.flatMap((raw) => OpenHolidayItemSchema.safeParse(raw).data ?? []);
  if (body.length > 0 && items.length === 0) throw new Error(UNREADABLE);
  return items;
}

export async function fetchHolidays(
  stateCode: string,
  from: ISODate,
  to: ISODate
): Promise<Holiday[]> {
  const query =
    `countryIsoCode=DE&subdivisionCode=${encodeURIComponent(stateCode)}` +
    `&languageIsoCode=DE&validFrom=${encodeURIComponent(from)}&validTo=${encodeURIComponent(to)}`;
  const [school, pub] = await Promise.all([
    fetchItems(`${BASE_URL}/SchoolHolidays?${query}`),
    fetchItems(`${BASE_URL}/PublicHolidays?${query}`)
  ]);
  return [
    ...school.map((item) => mapHoliday(item, 'ferien')),
    ...pub.map((item) => mapHoliday(item, 'feiertag'))
  ];
}
