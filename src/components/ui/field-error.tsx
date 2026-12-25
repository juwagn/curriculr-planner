import type { ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';

interface Props {
  /** Referenced by `aria-describedby` of the field. */
  id: string;
  role?: 'alert';
  children: ReactNode;
}

export function FieldError({ id, role, children }: Props) {
  return (
    <p id={id} role={role} className="mt-1 flex items-start gap-1 text-[13px] leading-[18px] text-[var(--color-danger)]">
      <CircleAlert className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}
