import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useWpDocList } from '@/hooks/useWpDocList';
import { STAGE_LABELS } from '@/lib/wp-stage';
import type { DocListItem } from '@/lib/wp-sync';
import { usePlannerStore } from '@/stores/planner';
import { useWpSyncStore } from '@/stores/wpSync';

interface Props {
  /** Called after a plan was loaded. If a question comes up first, SyncDialogs takes over. */
  onLoaded(): void;
}

/** The plans on WordPress. Render it only while logged in. */
export function WpPlanList({ onLoaded }: Props) {
  const { items, loading, message } = useWpDocList(true);
  const loadFromWp = useWpSyncStore((s) => s.loadFromWp);
  const setDoc = usePlannerStore((s) => s.setDoc);
  const [busy, setBusy] = useState(false);

  // Whoever leaves the list no longer wants the plan that is still loading.
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const load = async (item: DocListItem) => {
    setBusy(true);
    const request = new AbortController();
    running.current = request;
    const result = await loadFromWp(item.sj, item.name, setDoc, request.signal);
    setBusy(false);
    if (result === 'loaded') {
      toast.success(`Plan „${item.name}“ von WordPress geladen`);
      onLoaded();
    } else if (result === 'discarded' && !request.signal.aborted) {
      toast.info(useWpSyncStore.getState().message);
    } else if (result === 'error') {
      toast.error(useWpSyncStore.getState().message || 'Laden fehlgeschlagen');
    }
  };

  if (loading) return <p className="text-[13px] text-[var(--color-ink-500)]" role="status">Lädt…</p>;
  if (message) return <p className="text-[13px] text-[var(--color-ink-500)]" role="status">{message}</p>;

  return items.map((it) => (
    <div
      key={it.sj}
      className="flex items-center justify-between gap-3 rounded-[var(--radius-default)] border border-[var(--color-ink-200)] p-3"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 text-[14px] font-semibold text-[var(--color-ink-900)]">
          <span className="min-w-0 truncate">{it.name}</span>
          <span className="rounded-full bg-[var(--color-paper-bg)] px-2 py-0.5 text-[12px] text-[var(--color-ink-500)]">
            {STAGE_LABELS[it.stage]}
          </span>
        </div>
        <div className="text-[12px] text-[var(--color-ink-500)] tabular-nums">
          v{it.version}{it.authorName ? ` · ${it.authorName}` : ''}{it.updatedAt ? ` · ${it.updatedAt.slice(0, 10)}` : ''}
        </div>
      </div>
      <Button size="sm" disabled={busy} onClick={() => void load(it)} aria-label={`${it.name} von WordPress laden`}>Laden</Button>
    </div>
  ));
}
