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

/** Unfinished input as is; names and slugs may still be empty. */
export function fromDrafts(drafts: CategoryDraft[]): Category[] {
  return drafts.map(({ keywordText, ...c }) => ({ ...c, keywords: splitKeywords(keywordText) }));
}

/** Gives new categories a unique slug derived from the final name; existing slugs stay. */
export function withSlugs(categories: Category[]): Category[] {
  const taken = new Set(categories.map((c) => c.slug));
  const unique = (label: string) => {
    // A label without letters or digits ("***") yields no slug, but the plan needs one.
    const base = slugify(label) || 'kategorie';
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    taken.add(slug);
    return slug;
  };
  return categories.map((c) => ({ ...c, label: c.label.trim(), slug: c.slug || unique(c.label) }));
}

export const toCategories = (drafts: CategoryDraft[]): Category[] => withSlugs(fromDrafts(drafts));

/** A new, still unnamed category in the first unused palette color. */
export function newCategoryDraft(existing: Pick<Category, 'color'>[]): CategoryDraft {
  const taken = new Set(existing.map((c) => c.color.toUpperCase()));
  const color = CATEGORY_PALETTE.find((c) => !taken.has(c.toUpperCase())) ?? CATEGORY_PALETTE[0];
  return { id: crypto.randomUUID(), label: '', color, slug: '', keywords: [], keywordText: '' };
}
