/** Focuses the name field of the category at `index` in the open category list. */
export function focusCategoryName(index: number): void {
  document.querySelectorAll<HTMLElement>('[data-category-name]')[index]?.focus();
}
