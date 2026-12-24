import { useId } from 'react';
import { TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

interface Props {
  onKeep(): void;
  onDiscard(): void;
  className?: string;
}

/** Question inside the open dialog, so that no second dialog has to pile up. */
export function DiscardPrompt({ onKeep, onDiscard, className }: Props) {
  const id = useId();
  return (
    <div
      role="alertdialog"
      aria-labelledby={id}
      className={cn('flex w-full flex-wrap items-center justify-end gap-2', className)}
    >
      <p id={id} className="mr-auto flex items-center gap-2 text-[13px] font-medium text-[var(--color-ink-900)]">
        <TriangleAlert className="h-4 w-4 shrink-0 text-[var(--color-warning)]" aria-hidden="true" />
        Ungespeicherte Eingaben verwerfen?
      </p>
      <Button variant="outline" autoFocus onClick={onKeep}>Weiter bearbeiten</Button>
      <Button variant="destructive" onClick={onDiscard}>Verwerfen</Button>
    </div>
  );
}
