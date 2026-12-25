/**
 * Focus return for dialogs that are opened from state instead of a Radix trigger.
 * Radix drops the focus in that case, so we remember the opener ourselves.
 */

/** Possible focus targets, best first. */
type FocusTargets = HTMLElement[];

const targetsByDialog = new WeakMap<Element, FocusTargets>();
let lastPointerTarget: HTMLElement | null = null;

// Clicks on table cells never focus anything (and Safari does not focus buttons),
// so the pressed element is the only trace of the opener.
if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (e) => { lastPointerTarget = e.target instanceof HTMLElement ? e.target : null; },
    true
  );
}

function withAncestors(el: HTMLElement): HTMLElement[] {
  const chain: HTMLElement[] = [];
  for (let node: HTMLElement | null = el; node && node !== document.body; node = node.parentElement) chain.push(node);
  return chain;
}

/** Call while the dialog is being rendered, before anything inside it takes the focus. */
export function captureFocusTargets(): FocusTargets {
  const active = document.activeElement;
  const opener = active instanceof HTMLElement && active !== document.body ? active : lastPointerTarget;
  if (!opener) return [];

  // A menu item disappears with its menu; its trigger stays.
  const menu = opener.closest('[role="menu"]');
  const trigger = menu && document.getElementById(menu.getAttribute('aria-labelledby') ?? '');
  if (trigger) return withAncestors(trigger);

  // Opened from another dialog: if that one closes too, use its own opener.
  const parentDialog = opener.closest('[data-slot="dialog-content"]');
  return [...withAncestors(opener), ...((parentDialog && targetsByDialog.get(parentDialog)) ?? [])];
}

export function registerFocusTargets(dialog: Element, targets: FocusTargets): void {
  targetsByDialog.set(dialog, targets);
}

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]';
const REGION = 'td, th, li, section, aside, nav, main, header';

function focusTarget(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (!el.matches(FOCUSABLE)) {
    if (!el.matches(REGION)) return false;
    el.tabIndex = -1;
    el.addEventListener('blur', () => el.removeAttribute('tabindex'), { once: true });
  }
  el.focus();
  return document.activeElement === el;
}

export function restoreFocus(dialog: Element | null, targets: FocusTargets): void {
  const active = document.activeElement;
  // Something else (next dialog, tour) has already taken the focus on purpose.
  if (active && active !== document.body && !dialog?.contains(active)) return;

  const key = targets[0]?.dataset.focusKey;
  for (const el of targets) {
    if (focusTarget(el)) return;
    // The same event or note may have been re-rendered in another cell.
    if (key && el === targets[0]) {
      const moved = [...document.querySelectorAll<HTMLElement>('[data-focus-key]')].find((n) => n.dataset.focusKey === key);
      if (moved && focusTarget(moved)) return;
    }
  }
}
