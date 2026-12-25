import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useUiStore } from '@/stores/ui';
import { ExternalLink, Play } from 'lucide-react';
import { GUIDE_BASE_URL, HELP_SECTIONS, type HelpSectionContent } from './help-content';

export function HelpModal() {
  const helpOpen = useUiStore((s) => s.helpOpen);
  const closeHelp = useUiStore((s) => s.closeHelp);
  const setTourPending = useUiStore((s) => s.setTourPending);
  const [activeSection, setActiveSection] = useState(HELP_SECTIONS[0].id);

  // Reset to first section each time the modal opens.
  // HelpModal stays mounted (returns null when closed), so useState persists —
  // useEffect is the correct reset mechanism here.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (helpOpen) setActiveSection(HELP_SECTIONS[0].id);
  }, [helpOpen]);

  if (!helpOpen) return null;

  const section = HELP_SECTIONS.find((s) => s.id === activeSection) ?? HELP_SECTIONS[0];

  const handleStartTour = () => {
    closeHelp();
    setTourPending(true);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && closeHelp()}>
      <DialogContent
        scrollBody={false}
        className="!max-w-[min(960px,calc(100vw-2rem))] !w-[min(960px,calc(100vw-2rem))] h-[min(640px,90vh)]"
      >
        <DialogDescription className="sr-only">
          Hilfethemen zur Auswahl, darunter die Erklärung zum gewählten Thema.
        </DialogDescription>
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          {/* Navigation: left column, on phones a title row above a scrolling tab row */}
          <div className="flex shrink-0 flex-wrap items-center border-b border-[var(--color-ink-200)] bg-[var(--color-paper-bg)] sm:w-[200px] sm:flex-col sm:flex-nowrap sm:items-stretch sm:overflow-y-auto sm:border-r sm:border-b-0">
            <DialogTitle className="flex-1 px-4 py-2 font-bold sm:flex-none sm:pt-5 sm:pb-3">
              Hilfe
            </DialogTitle>
            <nav
              aria-label="Hilfethemen"
              className="order-1 flex w-full gap-0.5 overflow-x-auto px-2 py-1.5 sm:order-none sm:flex-1 sm:flex-col sm:py-0"
            >
              {HELP_SECTIONS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveSection(item.id)}
                  aria-current={activeSection === item.id ? 'page' : undefined}
                  className="min-h-9 shrink-0 rounded-[var(--radius-default)] px-3 py-2 text-left text-[13px] font-medium whitespace-nowrap text-[var(--color-ink-500)] transition-colors hover:text-[var(--color-ink-900)] focus-visible:ring-2 focus-visible:ring-[var(--color-marine-500)] focus-visible:outline-none focus-visible:ring-inset aria-[current=page]:bg-[var(--cl-line)] aria-[current=page]:font-semibold aria-[current=page]:text-[var(--color-ink-900)] max-lg:min-h-11 sm:w-full"
                >
                  {item.label}
                </button>
              ))}
            </nav>
            {/* Tour CTA */}
            <div className="mr-14 py-1.5 sm:mr-0 sm:border-t sm:border-[var(--color-ink-200)] sm:p-3">
              <button
                onClick={handleStartTour}
                className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-[var(--radius-default)] bg-[var(--color-marine-800)] px-3 py-2 text-[12px] font-semibold text-[var(--cl-on-primary)] sm:text-[13px] hover:bg-[var(--color-marine-700)] focus-visible:shadow-[var(--cl-focus-ring)] focus-visible:outline-none max-lg:min-h-11"
              >
                <Play className="hidden h-4 w-4 sm:block" aria-hidden="true" /> Geführte Tour starten
              </button>
              <p className="mt-1 hidden text-center text-[12px] text-[var(--color-ink-400)] sm:block">etwa 2 Minuten</p>
            </div>
          </div>

          {/* Content area; the key starts every topic at the top */}
          <div key={section.id} className="relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 sm:pr-14">
            <HelpSection section={section} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Renders the marks used in help-content.ts: **label** and `key`. */
function HelpText({ text }: { text: string }) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) => {
    if (part.startsWith('**')) {
      return <strong key={i} className="font-semibold text-[var(--color-ink-900)]">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`')) {
      return (
        <kbd key={i} className="rounded-[var(--radius-input)] border border-[var(--color-ink-200)] bg-[var(--color-paper-bg)] px-1 font-sans text-[12px] text-[var(--color-ink-900)]">
          {part.slice(1, -1)}
        </kbd>
      );
    }
    return part;
  });
}

function HelpSection({ section }: { section: HelpSectionContent }) {
  return (
    <div data-testid={`section-${section.id}`} className="max-w-[68ch] text-[14px] leading-5 text-[var(--color-ink-500)]">
      <h2 className="mb-1 text-[18px] leading-[26px] font-semibold text-[var(--color-ink-900)]">{section.label}</h2>
      <p className="mb-4">{section.intro}</p>
      {section.topics.map((topic) => (
        <div key={topic.title} className="mb-4">
          <h3 className="mb-1 font-semibold text-[var(--color-ink-900)]">{topic.title}</h3>
          {topic.paragraphs.map((text) => (
            <p key={text} className="mb-2"><HelpText text={text} /></p>
          ))}
        </div>
      ))}
      <a
        href={`${GUIDE_BASE_URL}/${section.guide}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-9 items-center gap-1.5 font-medium text-[var(--color-marine-800)] underline underline-offset-2 max-lg:min-h-11"
      >
        Ausführliche Anleitung öffnen <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
    </div>
  );
}
