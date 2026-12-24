import { useState } from 'react';
import { Trash2, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { UnreadableDoc } from '@/lib/storage';
import { downloadLocalPlan } from '@/stores/wp-local-copy';
import { DeletePlanConfirm } from './DeletePlanConfirm';

interface Props {
  plans: UnreadableDoc[];
  onDeleted(): void;
}

/** Stored plans the app cannot open. Hidden, their data would be out of reach. */
export function UnreadablePlans({ plans, onDeleted }: Props) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  return plans.map(({ id, name, reason }) => {
    const label = name ?? 'Plan ohne lesbaren Namen';
    if (confirmId === id) {
      return <DeletePlanConfirm key={id} id={id} name={label} onCancel={() => setConfirmId(null)} onDeleted={onDeleted} />;
    }
    return (
      <div key={id} className="space-y-2 rounded-[var(--radius-default)] border border-[var(--cl-warning)] bg-[var(--cl-warning-bg)] p-3">
        <div className="flex items-start gap-2 text-[13px] text-[var(--color-ink-900)]">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[var(--cl-warning)]" aria-hidden="true" />
          <p className="m-0 min-w-0 [overflow-wrap:anywhere]">
            <strong className="font-semibold">{label}</strong> lässt sich nicht öffnen. {reason}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => downloadLocalPlan(id)} aria-label={`Rohdaten von ${label} herunterladen`}>
            Rohdaten herunterladen
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirmId(id)} aria-label={`${label} löschen`}>
            <Trash2 /> Löschen
          </Button>
        </div>
      </div>
    );
  });
}
