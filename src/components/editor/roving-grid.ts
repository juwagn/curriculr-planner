import { useState, type FocusEvent, type KeyboardEvent } from 'react';

/** Cell reached from `current` with a navigation key, or null. Rows may differ in length. */
export function nextCell(grid: string[][], current: string, key: string): string | null {
  const r = grid.findIndex((row) => row.includes(current));
  if (r < 0) return null;
  const row = grid[r];
  const c = row.indexOf(current);
  const below = (rowIdx: number) => grid[rowIdx]?.[Math.min(c, grid[rowIdx].length - 1)] ?? null;
  switch (key) {
    case 'ArrowLeft': return row[c - 1] ?? grid[r - 1]?.at(-1) ?? null;
    case 'ArrowRight': return row[c + 1] ?? grid[r + 1]?.[0] ?? null;
    case 'ArrowUp': return below(r - 1);
    case 'ArrowDown': return below(r + 1);
    case 'Home': return row[0];
    case 'End': return row[row.length - 1];
    default: return null;
  }
}

const cellId = (target: EventTarget) => (target instanceof HTMLElement ? target.dataset.cellId : undefined);

/**
 * One tab stop for a whole table: the arrow keys move between elements marked with
 * `data-cell-id`. Keys pressed on anything else inside (events, drag handles) are left alone.
 */
export function useRovingGrid(grid: string[][], preferred?: string) {
  const [current, setCurrent] = useState<string | undefined>(preferred);
  const has = (id?: string) => id !== undefined && grid.some((row) => row.includes(id));
  const activeId = has(current) ? current : has(preferred) ? preferred : grid[0]?.[0];

  const onFocus = (e: FocusEvent<HTMLElement>) => {
    const id = cellId(e.target);
    if (id) setCurrent(id);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const id = cellId(e.target);
    if (!id || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const next = nextCell(grid, id, e.key);
    if (!next) return;
    e.preventDefault();
    e.currentTarget.querySelector<HTMLElement>(`[data-cell-id="${next}"]`)?.focus();
  };
  return { activeId, onFocus, onKeyDown };
}
