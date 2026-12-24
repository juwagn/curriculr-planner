import { usePlannerStore } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';

/** Click on a day: place the armed template there, otherwise open the form for a new event. */
export function createOrPlaceAt(iso: string): void {
  const ui = useUiStore.getState();
  if (!ui.armedTemplateId) {
    ui.openCreateEvent(iso);
    return;
  }
  const newId = usePlannerStore.getState().createEventFromTemplate(ui.armedTemplateId, iso);
  if (newId) {
    ui.openEditEvent(newId);
    ui.armTemplate(null);
  }
}
