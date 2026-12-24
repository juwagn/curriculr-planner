import { describe, expect, it } from 'vitest';
import { CATEGORY_PALETTE } from './colors';
import { newCategoryDraft, splitKeywords, toCategories, toDraft } from './category-draft';

const category = { id: 'k', label: 'Konferenz', color: '#0058A0', slug: 'konferenz', keywords: ['fk', 'runder tisch'] };

describe('category-draft', () => {
  it('survives the way to a draft and back', () => {
    expect(toDraft(category).keywordText).toBe('fk, runder tisch');
    expect(toCategories([toDraft(category)])).toEqual([category]);
  });

  it('splits keywords and drops empty ones', () => {
    expect(splitKeywords(' runder tisch, ,fk, ')).toEqual(['runder tisch', 'fk']);
  });

  it('starts new categories with an unused color and derives the slug from the name', () => {
    const draft = newCategoryDraft([category]);
    expect(draft.color).toBe(CATEGORY_PALETTE[1]);
    expect(toCategories([{ ...draft, label: ' Prüfung ' }, { ...draft, label: '***' }])).toMatchObject([
      { label: 'Prüfung', slug: 'pruefung' }, { label: '***', slug: 'kategorie' }
    ]);
  });

  it('gives new categories unique slugs and keeps the existing ones', () => {
    const draft = newCategoryDraft([]);
    const result = toCategories([{ ...draft, label: 'Konferenz' }, toDraft(category), { ...draft, label: 'konferenz' }]);
    expect(result.map((c) => c.slug)).toEqual(['konferenz-2', 'konferenz', 'konferenz-3']);
  });
});
