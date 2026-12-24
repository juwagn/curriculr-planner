import type { Category, UUID } from '@/types';

/** Unique two-character codes, so that a category is recognizable without its color. */
export function categoryCodes(categories: Pick<Category, 'id' | 'label'>[]): Map<UUID, string> {
  const codes = new Map<UUID, string>();
  const taken = new Set<string>();
  for (const { id, label } of categories) {
    const letters = [...label.replace(/[^\p{L}\p{N}]/gu, '')];
    const first = (letters[0] ?? '?').toUpperCase();
    const candidates = [
      ...letters.slice(1).map((l) => first + l.toLowerCase()),
      ...Array.from({ length: categories.length + 1 }, (_, i) => `${first}${i + 1}`)
    ];
    const code = candidates.find((c) => !taken.has(c)) ?? first;
    taken.add(code);
    codes.set(id, code);
  }
  return codes;
}
