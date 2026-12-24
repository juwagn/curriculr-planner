import type { Category } from '@/types';
import { CATEGORY_PALETTE } from './colors';
import { slugify } from './slugify';

/** The keyword field keeps its raw text; splitting while typing would swallow commas and spaces. */
export interface CategoryDraft extends Category {
  keywordText: string;
}

export function toDraft(c: Category): CategoryDraft {
  return { ...c, keywordText: c.keywords.join(', ') };
}

export function splitKeywords(text: string): string[] {
  return text.split(',').map((s) => s.trim()).filter(Boolean);
}

export function toCategories(drafts: CategoryDraft[]): Category[] {
  return drafts.map(({ keywordText, ...c }) => ({
    ...c,
    label: c.label.trim(),
    // A label without letters or digits ("***") yields no slug, but the plan needs one.
    slug: c.slug || slugify(c.label) || 'kategorie',
    keywords: splitKeywords(keywordText)
  }));
}

/** A new, still unnamed category in the first unused palette color. */
export function newCategoryDraft(existing: Pick<Category, 'color'>[]): CategoryDraft {
  const taken = new Set(existing.map((c) => c.color.toUpperCase()));
  const color = CATEGORY_PALETTE.find((c) => !taken.has(c.toUpperCase())) ?? CATEGORY_PALETTE[0];
  return { id: crypto.randomUUID(), label: '', color, slug: '', keywords: [], keywordText: '' };
}
