import { useEffect, useRef } from 'react';

/** Open panels, the last opened one at the end. */
const openPanels: symbol[] = [];

/**
 * Keyboard behavior for non-modal panels: Esc closes the panel opened last, and the focus returns to
 * the element that opened the panel if it would otherwise get lost. An element
 * marked `data-initial-focus` receives the focus on opening.
 */
export function useDismissablePanel<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const panelRef = useRef<T>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const opener = document.activeElement;
    panel?.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      // A dialog, menu or keyboard drag on top handles Esc first.
      if (e.key !== 'Escape' || e.defaultPrevented || openPanels.at(-1) !== token) return;
      e.preventDefault();
      onCloseRef.current();
    };
    const token = Symbol('panel');
    openPanels.push(token);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      openPanels.splice(openPanels.indexOf(token), 1);
      const active = document.activeElement;
      const focusLost = !active || active === document.body || panel?.contains(active);
      if (focusLost && opener instanceof HTMLElement && opener !== document.body) opener.focus();
    };
  }, [open]);

  return panelRef;
}
