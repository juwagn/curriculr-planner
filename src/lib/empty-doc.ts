import type { Category, PlannerDocument } from '@/types';

const DEFAULT_CATEGORIES: Omit<Category, 'id'>[] = [
  { label: 'Konferenz', color: '#0058A0', slug: 'konferenz', keywords: ['konferenz', 'fk'] },
  { label: 'Elternabend', color: '#2F9E8F', slug: 'elternabend', keywords: ['elternabend', 'eltern'] },
  { label: 'Wandertag', color: '#D9A23B', slug: 'wandertag', keywords: ['wandertag', 'ausflug'] },
  { label: 'Prüfung', color: '#D46A6A', slug: 'pruefung', keywords: ['prüfung', 'klausur', 'abitur'] },
  { label: 'Sonderveranstaltung', color: '#8C7B4F', slug: 'sonder', keywords: ['fest', 'feier'] },
  { label: 'Schließtag', color: '#647488', slug: 'schliesstag', keywords: ['schließ', 'frei'] },
  { label: 'Sondertag', color: '#D98B5F', slug: 'sondertag', keywords: [] }
];

const DEFAULT_GROUPS = ['Kollegium', 'Eltern', 'Klassen 5-7', 'Klassen 8-10', 'Sek I', 'Sek II'];

export function uid(): string {
  return crypto.randomUUID();
}

export function createEmptyDoc(
  name: string,
  label: string,
  firstSchoolDay: string,
  firstTeachingDay: string,
  lastSchoolDay: string
): PlannerDocument {
  const now = new Date().toISOString();
  return {
    version: 6,
    schoolyear: {
      id: uid(),
      label,
      firstSchoolDay,
      firstTeachingDay,
      lastSchoolDay,
      holidays: [],
      quarterBoundaries: [],
      createdAt: now,
      updatedAt: now
    },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c, id: uid() })),
    events: [],
    annotations: [],
    availableGroups: [...DEFAULT_GROUPS],
    ignoredConflicts: [],
    templates: [],
    meta: { name, lastSaved: now }
  };
}
