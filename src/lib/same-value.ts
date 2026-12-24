/** Compares plain form data by value. Both sides come from the same form, so keys keep their order. */
export function sameValue<T>(a: T, b: T): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}
