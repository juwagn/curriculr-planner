import { usePlannerStore } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';
import type { EventTemplate, PlanEvent } from '@/types';

/** Form values a template stands for. */
export function draftFromTemplate(t: EventTemplate): Partial<PlanEvent> {
  return {
    title: t.defaultTitle?.trim() || t.name,
    allDay: t.allDay,
    startTime: t.allDay ? undefined : t.startTime,
    endTime: t.allDay ? undefined : t.endTime,
    categoryId: t.categoryId,
    groups: [...t.defaultGroups]
  };
}

/** Opens the form prefilled from the template. The event is created on saving, not before. */
export function placeTemplateAt(templateId: string, iso: string): void {
  const template = usePlannerStore.getState().doc?.templates.find((t) => t.id === templateId);
  const ui = useUiStore.getState();
  ui.armTemplate(null);
  if (template) ui.openCreateEvent(iso, draftFromTemplate(template));
}

/** Click on a day: place the armed template there, otherwise open the form for a new event. */
export function createOrPlaceAt(iso: string): void {
  const ui = useUiStore.getState();
  if (ui.armedTemplateId) placeTemplateAt(ui.armedTemplateId, iso);
  else ui.openCreateEvent(iso);
}
