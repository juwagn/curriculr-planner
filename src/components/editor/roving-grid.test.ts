import { describe, expect, it } from 'vitest';
import { nextCell } from './roving-grid';

const grid = [['a1', 'a2', 'a3'], ['b1', 'b2'], ['c1', 'c2', 'c3']];

describe('nextCell', () => {
  it.each([
    ['a1', 'ArrowRight', 'a2'], ['a3', 'ArrowRight', 'b1'], ['b1', 'ArrowLeft', 'a3'],
    ['a3', 'ArrowDown', 'b2'], ['c1', 'ArrowUp', 'b1'], ['c2', 'Home', 'c1'], ['c1', 'End', 'c3'],
    ['a1', 'ArrowLeft', null], ['a1', 'ArrowUp', null], ['c3', 'ArrowDown', null], ['c3', 'ArrowRight', null],
    ['x', 'ArrowDown', null], ['a1', 'Enter', null]
  ])('%s %s → %s', (from, key, to) => expect(nextCell(grid, from, key)).toBe(to));
});
