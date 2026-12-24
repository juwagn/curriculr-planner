import { describe, expect, it } from 'vitest';
import type { CollisionDetection, DroppableContainer } from '@dnd-kit/core';
import { acceptsDrop, cellCoordinateGetter, editorCollisionDetection, KEYBOARD_DRAG_CODES, nextRect } from './keyboard-drag';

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

describe('keyboard drag in tall cells', () => {
  // Seven events in one cell: its center is far away from the lowest event.
  const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height });
  const rects = new Map([['tall', rect(0, 0, 100, 400)], ['below', rect(0, 400, 100, 80)], ['below2', rect(0, 480, 100, 80)]]);
  const containers = [...rects.keys()].map((id) => ({ id, data: { current: { type: 'cell' } }, disabled: false })) as unknown as DroppableContainer[];
  const active = { id: 'event:e7:0', data: { current: { type: 'event' } } };
  const lowest = rect(5, 360, 90, 35);

  it('drops into the cell that contains the event', () => {
    const args = { active, collisionRect: lowest, droppableRects: rects, droppableContainers: containers, pointerCoordinates: null };
    expect(editorCollisionDetection(args as unknown as Parameters<CollisionDetection>[0])[0].id).toBe('tall');
  });

  it('falls back to the nearest cell outside the table', () => {
    const args = { active, collisionRect: rect(300, 500, 90, 35), droppableRects: rects, droppableContainers: containers, pointerCoordinates: null };
    expect(editorCollisionDetection(args as unknown as Parameters<CollisionDetection>[0])[0].id).toBe('below2');
  });

  it('moves on from that cell with the arrow keys', () => {
    const event = new KeyboardEvent('keydown', { code: 'ArrowDown' });
    const context = { active, collisionRect: lowest, droppableRects: rects, droppableContainers: { getEnabled: () => containers } };
    const next = cellCoordinateGetter(event, { context, active: active.id, currentCoordinates: { x: 0, y: 0 } } as unknown as Parameters<typeof cellCoordinateGetter>[1]);
    expect(next).toEqual({ x: 5, y: 440 - 35 / 2 });
  });
});
