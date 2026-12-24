import { useRef, useState } from 'react';

export interface DiscardGuard {
  /** True while the user is being asked. */
  asking: boolean;
  /** Runs the action, or asks first if there is something to lose. */
  request(action: () => void): void;
  /** For Esc and clicks outside: like `request`, but takes an open question back. */
  dismiss(action: () => void): void;
  keep(): void;
  discard(): void;
}

/** Guards unsaved input. Pair it with `DiscardPrompt`, which shows the question. */
export function useDiscardGuard(dirty: boolean): DiscardGuard {
  const [pending, setPending] = useState<{ action: () => void } | null>(null);
  const returnTo = useRef<Element | null>(null);

  // Saved or changed back while being asked: the question is settled.
  if (pending && !dirty) setPending(null);

  const request = (action: () => void) => {
    if (!dirty) return action();
    if (!pending) returnTo.current = document.activeElement;
    setPending({ action });
  };
  const keep = () => {
    setPending(null);
    if (returnTo.current instanceof HTMLElement) returnTo.current.focus();
  };
  return {
    asking: pending !== null && dirty,
    request,
    dismiss: (action) => (pending ? keep() : request(action)),
    keep,
    discard: () => {
      setPending(null);
      pending?.action();
    }
  };
}
