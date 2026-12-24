/**
 * Keyboard target of a table cell: invisible until focused (or, in empty cells, hovered), so that
 * the plan stays calm. Only one per table is a tab stop, see `useRovingGrid`.
 */
export const CELL_BUTTON =
  'z-[1] scroll-mt-12 cursor-pointer rounded-[var(--radius-block)] bg-[var(--color-paper-card)] px-1 text-left text-[12px] ' +
  'text-[var(--color-ink-500)] opacity-0 transition-opacity focus-visible:opacity-100 ' +
  'focus-visible:text-[var(--color-ink-900)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-marine-800)]';
