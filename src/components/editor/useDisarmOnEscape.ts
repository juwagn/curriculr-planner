import { useEffect } from 'react';
import { useUiStore } from '@/stores/ui';

/** Esc drops an armed template, even while the template list is closed. */
export function useDisarmOnEscape(): void {
  const armed = useUiStore((s) => s.armedTemplateId !== null);
  useEffect(() => {
    if (!armed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // Claims the key, so an open side panel stays open.
      e.preventDefault();
      useUiStore.getState().armTemplate(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [armed]);
}
