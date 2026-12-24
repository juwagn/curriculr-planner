import { describe, expect, it } from 'vitest';
import type { DroppableContainer } from '@dnd-kit/core';
import { acceptsDrop, KEYBOARD_DRAG_CODES, nextRect } from './keyboard-drag';

const cell = (id: string, left: number, top: number, width = 100, height = 80) => ({ id, left, top, width, height });
const mo1 = cell('mo1', 0, 0);
const di1 = cell('di1', 100, 0);
const mi1 = cell('mi1', 200, 0);
// SW 2 follows after a holiday banner without cells
const mo2 = cell('mo2', 0, 136);
const di2 = cell('di2', 100, 136);
const grid = [mo1, di1, mi1, mo2, di2];

describe('keyboard drag', () => {
  it('starts with Space only, so Enter can open the event', () => {
    expect(KEYBOARD_DRAG_CODES.start).toEqual(['Space']);
  });

  it('moves one cell per arrow key', () => {
    expect(nextRect(mo1, grid, 'ArrowRight')?.id).toBe('di1');
    expect(nextRect(mi1, grid, 'ArrowLeft')?.id).toBe('di1');
    expect(nextRect(di2, grid, 'ArrowUp')?.id).toBe('di1');
  });

  it('skips rows without cells and stops at the edge', () => {
    expect(nextRect(mo1, grid, 'ArrowDown')?.id).toBe('mo2');
    expect(nextRect(mi1, grid, 'ArrowRight')).toBeUndefined();
    expect(nextRect(mi1, grid, 'ArrowDown')).toBeUndefined();
  });

  it('offers day cells to events and week cells to notes', () => {
    const container = (type: string) => ({ data: { current: { type } } }) as unknown as DroppableContainer;
    expect(acceptsDrop('event', container('cell'))).toBe(true);
    expect(acceptsDrop('event', container('annotation-cell'))).toBe(false);
    expect(acceptsDrop('annotation', container('annotation-cell'))).toBe(true);
    expect(acceptsDrop('annotation', container('cell'))).toBe(false);
  });
});
