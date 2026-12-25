import { describe, expect, it } from 'vitest';
import { categoryCodes } from './category-codes';

const codes = (...labels: string[]) => [...categoryCodes(labels.map((label, i) => ({ id: String(i), label }))).values()];

describe('categoryCodes', () => {
  it('uses the first two letters and stays unique', () => {
    expect(codes('Konferenz', 'Sonderveranstaltung', 'Sondertag', 'Prüfung')).toEqual(['Ko', 'So', 'Sn', 'Pr']);
  });

  it('copes with short, equal and letterless labels', () => {
    const result = codes('A', 'A', 'AA', 'AA', '***', '');
    expect(new Set(result).size).toBe(6);
    expect(result.every((c) => c.length === 2)).toBe(true);
  });
});
