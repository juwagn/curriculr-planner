import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { deletePlan } from '@/stores/plan-admin';

interface Props {
  id: string;
  name: string;
  onCancel(): void;
  onDeleted(): void;
}

/** Takes the place of a plan's row until the user has decided. */
export function DeletePlanConfirm({ id, name, onCancel, onDeleted }: Props) {
  const remove = async () => {
    try {
      await deletePlan(id);
      toast.success(`Plan „${name}“ gelöscht`);
      onDeleted();
    } catch {
      toast.error(`Plan „${name}“ konnte nicht gelöscht werden.`);
      onCancel();
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-default)] border border-[var(--color-status-red)] bg-[var(--color-danger-bg)] p-3">
      <span className="min-w-0 truncate text-[13px] font-medium text-[var(--color-status-red)]">
        „{name}“ wirklich löschen?
      </span>
      <div className="flex shrink-0 gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel}>Abbrechen</Button>
        <Button size="sm" variant="destructive" onClick={() => void remove()}>Löschen</Button>
      </div>
    </div>
  );
}
