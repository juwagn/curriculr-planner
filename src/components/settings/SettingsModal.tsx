import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { usePlannerStore } from '@/stores/planner';
import { useUiStore, type SettingsTab } from '@/stores/ui';
import { SchoolyearTab } from './SchoolyearTab';
import { CategoriesTab } from './CategoriesTab';
import { GroupsTab }     from './GroupsTab';
import { TemplatesTab }  from './TemplatesTab';
import { AppearanceTab } from './AppearanceTab';
import { PublishTab }    from './PublishTab';
import { InfoTab }       from './InfoTab';
import { UnsavedContext } from './unsaved';
import { DiscardPrompt } from '@/components/ui/discard-prompt';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';

const NAV_GROUPS: { group: string; items: { value: SettingsTab; label: string }[] }[] = [
  {
    group: 'Inhalt',
    items: [
      { value: 'schoolyear', label: 'Schuljahr & Quartale' },
      { value: 'categories', label: 'Kategorien' },
      { value: 'groups',     label: 'Gruppen' },
      { value: 'templates',  label: 'Vorlagen' },
    ],
  },
  {
    group: 'Ausgabe',
    items: [
      { value: 'appearance', label: 'Darstellung & Druck' },
      { value: 'publish',    label: 'Veröffentlichung & Export' },
    ],
  },
  {
    group: 'Info',
    items: [
      { value: 'info', label: 'Info & Datenschutz' },
    ],
  },
];

const CONTENT: Record<SettingsTab, React.ReactNode> = {
  schoolyear: <SchoolyearTab />,
  categories: <CategoriesTab />,
  groups:     <GroupsTab />,
  templates:  <TemplatesTab />,
  appearance: <AppearanceTab />,
  publish:    <PublishTab />,
  info:       <InfoTab />,
};

/** Tabs that edit a copy of the plan. Saving a copy of an older state would undo what was loaded since. */
const EDITS_COPY = new Set<SettingsTab>(['schoolyear', 'categories', 'groups', 'templates', 'appearance']);

export function SettingsModal() {
  const open = useUiStore((s) => s.settingsModalOpen);
  const close = useUiStore((s) => s.closeSettings);
  const tab = useUiStore((s) => s.settingsTab);
  const setTab = useUiStore((s) => s.setSettingsTab);

  const [unsaved, setUnsaved] = useState(false);
  const guard = useDiscardGuard(unsaved);
  const loadCount = usePlannerStore((s) => s.loadCount);

  useEffect(() => usePlannerStore.subscribe((now, before) => {
    if (now.loadCount !== before.loadCount && unsaved) {
      toast.info('Ein neuer Stand des Plans wurde geladen. Ungespeicherte Eingaben in den Einstellungen sind verworfen.');
    }
  }), [unsaved]);

  // Keep the active tab visible in the horizontally scrolling mobile nav.
  // Callback ref (not an effect): the dialog content mounts after this component, so a ref object is still null then.
  const activeRef = useCallback(
    (el: HTMLButtonElement | null) => el?.scrollIntoView?.({ inline: 'center', block: 'nearest' }),
    [],
  );

  if (!open) return null;

  return (
    <Dialog open onOpenChange={(o) => !o && guard.dismiss(close)}>
      <DialogContent
        scrollBody={false}
        aria-describedby={undefined}
        className="!max-w-[min(1060px,calc(100vw-2rem))] !w-[min(1060px,calc(100vw-2rem))] h-[min(680px,90vh)]"
      >
        {/* Accessible hidden title */}
        <DialogTitle className="sr-only">Einstellungen</DialogTitle>

        {/* Mobile header row: reserves space for the close button so it never covers a tab */}
        <div className="flex h-14 shrink-0 items-center border-b border-[var(--color-ink-200)] px-4 text-[15px] font-semibold sm:hidden" aria-hidden="true">
          Einstellungen
        </div>

        {/* Body: sidebar + content */}
        <div className="flex flex-col sm:flex-row flex-1 overflow-hidden min-h-0">

          {/* ── Sidebar nav (desktop: left column; mobile: horizontal scroll row) ── */}
          <nav
            className="
              sm:w-[190px] sm:shrink-0 sm:flex-col sm:overflow-y-auto sm:border-r sm:border-b-0
              flex flex-row overflow-x-auto
              border-b border-[var(--color-ink-200)]
              bg-[var(--color-paper-bg)]
              py-0 sm:py-3
            "
            aria-label="Einstellungs-Navigation"
          >
            {NAV_GROUPS.map(({ group, items }) => (
              <div
                key={group}
                className="
                  flex flex-row sm:flex-col sm:mb-1
                  shrink-0 sm:shrink
                "
              >
                {/* Group label — hidden on mobile (too cramped) */}
                <div
                  className="
                    hidden sm:block
                    px-4 py-1
                    text-[12px] font-bold
                    text-[var(--color-ink-500)]
                    select-none
                  "
                >
                  {group}
                </div>

                {/* Nav items */}
                {items.map(({ value, label }) => (
                  <button
                    key={value}
                    ref={tab === value ? activeRef : undefined}
                    onClick={() => { if (value !== tab) guard.request(() => setTab(value)); }}
                    aria-current={tab === value ? 'page' : undefined}
                    className="
                      text-left text-[13px] whitespace-nowrap
                      font-medium text-[var(--color-ink-500)] hover:text-[var(--color-ink-900)]
                      aria-[current=page]:bg-[var(--cl-line)] aria-[current=page]:font-semibold aria-[current=page]:text-[var(--color-ink-900)]
                      transition-colors duration-[var(--dur-state)] ease-[var(--ease-state)]
                      focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-marine-500)]

                      /* desktop */
                      sm:w-[calc(100%-8px)] sm:mx-1 sm:px-4 sm:py-1.5
                      sm:rounded-[var(--radius-default)]

                      /* mobile: compact horizontal pill */
                      px-3 py-2 my-1.5 mx-1 sm:my-0 min-h-9 max-lg:min-h-11 pointer-coarse:min-h-11
                      rounded-[var(--radius-default)]
                    "
                  >
                    {label}
                  </button>
                ))}
              </div>
            ))}
          </nav>

          {/* ── Content area ── */}
          <div className="relative flex-1 overflow-y-auto p-4 sm:mt-11 sm:px-6 sm:pt-1 sm:pb-6 min-w-0 bg-[var(--color-paper-card)]">
            <UnsavedContext key={EDITS_COPY.has(tab) ? loadCount : undefined} value={setUnsaved}>
              {CONTENT[tab]}
            </UnsavedContext>
          </div>
        </div>
        {guard.asking && (
          <DiscardPrompt
            onKeep={guard.keep}
            onDiscard={guard.discard}
            className="shrink-0 border-t border-[var(--color-ink-200)] bg-muted px-4 py-3"
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
