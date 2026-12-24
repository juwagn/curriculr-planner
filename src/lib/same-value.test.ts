import { expect, it } from 'vitest';
import { sameValue } from './same-value';

it('compares form data by value', () => {
  expect(sameValue({ a: [1], b: undefined }, { a: [1], b: undefined })).toBe(true);
  expect(sameValue(['x', 'y'], ['y', 'x'])).toBe(false);
});
