import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useUiStore } from '@/stores/ui';
import { Play } from 'lucide-react';

type Section = 'start' | 'events' | 'views' | 'templates' | 'export';

const NAV_ITEMS: { id: Section; label: string }[] = [
  { id: 'start', label: 'Erste Schritte' },
  { id: 'events', label: 'Termine & Kategorien' },
  { id: 'views', label: 'Ansichten' },
  { id: 'templates', label: 'Vorlagen' },
  { id: 'export', label: 'Export & Backup' },
];

export function HelpModal() {
  const helpOpen = useUiStore((s) => s.helpOpen);
  const closeHelp = useUiStore((s) => s.closeHelp);
  const setTourPending = useUiStore((s) => s.setTourPending);
  const [activeSection, setActiveSection] = useState<Section>('start');

  // Reset to first section each time the modal opens.
  // HelpModal stays mounted (returns null when closed), so useState persists —
  // useEffect is the correct reset mechanism here.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (helpOpen) setActiveSection('start');
  }, [helpOpen]);

  if (!helpOpen) return null;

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
          Hilfe mit Navigation zu Erste Schritte, Termine, Ansichten, Vorlagen sowie Export und Backup.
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
              {NAV_ITEMS.map((item) => (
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
              <p className="mt-1 hidden text-center text-[12px] text-[var(--color-ink-400)] sm:block">~2 Minuten</p>
            </div>
          </div>

          {/* Content area */}
          <div className="relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 sm:pr-14">
            {activeSection === 'start' && <SectionStart />}
            {activeSection === 'events' && <SectionEvents />}
            {activeSection === 'views' && <SectionViews />}
            {activeSection === 'templates' && <SectionTemplates />}
            {activeSection === 'export' && <SectionExport />}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function HelpSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <h3 className="text-[12px] font-semibold text-[var(--color-ink-900)] mb-1">{title}</h3>
      <p className="text-[12px] text-[var(--color-ink-500)] leading-relaxed">{children}</p>
    </div>
  );
}

function HelpTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block bg-[var(--color-paper-bg)] border border-[var(--color-ink-200)] rounded px-1 font-mono text-[12px] text-[var(--color-ink-700)]">
      {children}
    </span>
  );
}

function SectionStart() {
  return (
    <div data-testid="section-start">
      <h2 className="text-[16px] font-bold text-[var(--color-marine-800)] mb-1">Erste Schritte</h2>
      <p className="text-[12px] text-[var(--color-ink-400)] mb-5">Den ersten Jahresplan anlegen und loslegen.</p>

      <HelpSection title="1. Schuljahr einrichten">
        Beim ersten Start führt der Einrichtungsassistent durch Schuljahrbeginn, Ferienzeiten und Kategorien.
        Diese Angaben lassen sich jederzeit unter <HelpTag>Einstellungen → Schuljahr</HelpTag> ändern.
      </HelpSection>

      <HelpSection title="2. Ersten Termin anlegen">
        In der Werkzeugleiste <HelpTag>Termin anlegen</HelpTag> wählen.
        Titel vergeben, Kategorie und Datum festlegen. Mehrtägige Termine: Enddatum setzen.
        Klick auf einen bestehenden Termin öffnet ihn zum Bearbeiten.
      </HelpSection>

      <HelpSection title="3. Termin verschieben">
        Termine lassen sich per <strong>Drag & Drop</strong> in der Wochentabelle verschieben.
        Am rechten Rand eines Termins ziehen, um die Dauer zu verlängern oder zu kürzen.
      </HelpSection>

      <HelpSection title="4. Plan exportieren">
        Über <HelpTag>Export ↓</HelpTag> oben rechts:
        <strong> ICS</strong> für Outlook/Google Kalender,
        <strong> Excel</strong> für das Schulwebsite-Plugin,
        <strong> JSON</strong> als Backup.
      </HelpSection>

      <div className="mt-5 bg-[var(--color-paper-bg)] border border-[var(--color-ink-200)] rounded-[var(--radius-default)] p-3">
        <p className="text-[12px] font-semibold text-[var(--color-ink-500)] mb-2">⌨ Tastaturkürzel</p>
        <div className="flex flex-wrap gap-4">
          <span className="text-[12px] text-[var(--color-ink-400)]">
            <kbd className="bg-white border border-[var(--color-ink-200)] rounded px-1 font-mono text-[12px]">Strg+Z</kbd> Rückgängig
          </span>
          <span className="text-[12px] text-[var(--color-ink-400)]">
            <kbd className="bg-white border border-[var(--color-ink-200)] rounded px-1 font-mono text-[12px]">Strg+⇧+Z</kbd> Wiederholen
          </span>
          <span className="text-[12px] text-[var(--color-ink-400)]">
            <kbd className="bg-white border border-[var(--color-ink-200)] rounded px-1 font-mono text-[12px]">Esc</kbd> Dialog schließen
          </span>
        </div>
      </div>
    </div>
  );
}

function SectionEvents() {
  return (
    <div data-testid="section-events">
      <h2 className="text-[16px] font-bold text-[var(--color-marine-800)] mb-1">Termine & Kategorien</h2>
      <p className="text-[12px] text-[var(--color-ink-400)] mb-5">Termine anlegen, bearbeiten und strukturieren.</p>

      <HelpSection title="Termin-Formular">
        <strong>Titel:</strong> Kurzbezeichnung des Termins.<br />
        <strong>Kategorie:</strong> Farbkodierung (z. B. Schulveranstaltung, Sondertag). Kategorien anpassbar unter <HelpTag>Einstellungen → Kategorien</HelpTag>.<br />
        <strong>Datum:</strong> Einzeltermin oder mehrtägiger Zeitraum (Enddatum setzen).<br />
        <strong>Gruppen:</strong> Betroffene Klassen oder Gruppen (optional). Gruppen verwalten unter <HelpTag>Einstellungen → Gruppen</HelpTag>.<br />
        <strong>Notiz:</strong> Freitext, erscheint in der Notizen-Sidebar.
      </HelpSection>

      <HelpSection title="Kategorien">
        Kategorien bestimmen Farbe und Typ eines Termins. Standard-Kategorien (Schulveranstaltung, Sondertag, Prüfung, Ferien) sind vorkonfiguriert.
        Eigene Kategorien: <HelpTag>Einstellungen → Kategorien → + Kategorie</HelpTag>.
      </HelpSection>

      <HelpSection title="Gruppen">
        Gruppen (z. B. „Klasse 5a", „Lehrerkollegium") weisen Termine bestimmten Adressaten zu.
        Im Export werden Gruppenfilter unterstützt.
        Gruppen anlegen unter <HelpTag>Einstellungen → Gruppen</HelpTag>.
      </HelpSection>

      <HelpSection title="Konflikte">
        Das orangefarbene Badge im Header zeigt Terminüberschneidungen. Klick öffnet das Konflikt-Panel mit Details.
        Fehler (rot) = Überschneidung innerhalb derselben Gruppe. Warnungen (gelb) = Überlappung über Gruppen hinweg.
      </HelpSection>
    </div>
  );
}

function SectionViews() {
  return (
    <div data-testid="section-views">
      <h2 className="text-[16px] font-bold text-[var(--color-marine-800)] mb-1">Ansichten</h2>
      <p className="text-[12px] text-[var(--color-ink-400)] mb-5">Zwei Wege, den Plan anzusehen.</p>

      <HelpSection title="Wochen-Tabelle (Standard)">
        Zeigt ein Quartal als Tabelle: Zeilen = Schulwochen, Spalten = Montag bis Freitag.
        Ferienwochen erscheinen als eigene Zeile ohne Schulwochennummer.
        Wechsel zwischen Q1–Q4 über die Quartals-Tabs in der Werkzeugleiste.
        Unter 1024 Pixel Breite (Tablet, Smartphone) erscheint stattdessen eine Wochenliste: je Schulwoche eine Karte mit den Terminen.
      </HelpSection>

      <HelpSection title="Jahresübersicht">
        Zeigt das gesamte Schuljahr als Monats-Raster.
        Termine erscheinen als farbige Balken — gut für einen schnellen Gesamtüberblick.
        Wechsel über den Toggle <HelpTag>Schuljahr</HelpTag> im Header.
      </HelpSection>

      <HelpSection title="Quartale anpassen">
        Die Quartals-Grenzen (Q1–Q4) sind im Schuljahr hinterlegt.
        Ändern unter <HelpTag>Einstellungen → Schuljahr → Quartale</HelpTag>.
      </HelpSection>
    </div>
  );
}

function SectionTemplates() {
  return (
    <div data-testid="section-templates">
      <h2 className="text-[16px] font-bold text-[var(--color-marine-800)] mb-1">Vorlagen</h2>
      <p className="text-[12px] text-[var(--color-ink-400)] mb-5">Wiederkehrende Termine als Vorlage speichern und schnell platzieren.</p>

      <HelpSection title="Vorlage erstellen">
        Unter <HelpTag>Einstellungen → Vorlagen → + Vorlage</HelpTag> eine neue Vorlage anlegen.
        Vorlage enthält Titel, Kategorie, Dauer und optional Gruppen — aber kein festes Datum.
      </HelpSection>

      <HelpSection title="Vorlage per Drag & Drop platzieren">
        Die Vorlagen-Sidebar über <HelpTag>Vorlagen</HelpTag> in der Werkzeugleiste öffnen.
        Eine Vorlage auf die gewünschte Zelle der Wochentabelle ziehen — der Termin wird mit dem Datum der Zelle angelegt.
      </HelpSection>

      <HelpSection title="Vorlage per Klick platzieren">
        Klick auf eine Vorlage in der Sidebar wählt sie aus (Rahmen erscheint).
        Danach Klick auf eine Zelle in der Tabelle — Termin wird dort angelegt.
        Erneuter Klick auf die Vorlage oder ESC hebt die Auswahl auf.
      </HelpSection>

      <HelpSection title="Vorlage bearbeiten oder löschen">
        Unter <HelpTag>Einstellungen → Vorlagen</HelpTag>: Vorlage anklicken zum Bearbeiten,
        Papierkorb-Symbol zum Löschen.
      </HelpSection>
    </div>
  );
}

function SectionExport() {
  return (
    <div data-testid="section-export">
      <h2 className="text-[16px] font-bold text-[var(--color-marine-800)] mb-1">Export & Backup</h2>
      <p className="text-[12px] text-[var(--color-ink-400)] mb-5">Plan in verschiedene Formate exportieren und sichern.</p>

      <HelpSection title="ICS — Kalender-Export">
        Öffnet die ICS-Datei in Outlook, Google Kalender oder Apple Kalender.
        <strong> Einzelne Kategorie</strong> oder <strong>Gesamtplan</strong> wählbar beim Export.
        Klick: <HelpTag>Export ↓ → ICS-Datei (.ics)</HelpTag>.
      </HelpSection>

      <HelpSection title="Excel — Schulwebsite-Plugin">
        Erzeugt eine XLSX-Datei im Format des Terminplaner WordPress-Plugins.
        Diese Datei wird direkt in das Plugin auf der Schulwebsite hochgeladen.
        Klick: <HelpTag>Export ↓ → Excel-Konverter-Format (.xlsx)</HelpTag>.
      </HelpSection>

      <HelpSection title="JSON-Backup">
        Sichert den gesamten Plan als Datei. Wiederherstellen über <HelpTag>JSON-Backup laden</HelpTag> auf dem Startbildschirm.
        Nützlich für Übertragung auf einen anderen Rechner.
        Klick: <HelpTag>Export ↓ → JSON-Backup (.json)</HelpTag>.
      </HelpSection>

      <HelpSection title="Import">
        Auf dem Startbildschirm stehen vier Import-Optionen zur Verfügung:
        <strong> JSON-Backup laden</strong>, <strong>Aus ICS-Datei erstellen</strong>,
        <strong>Aus Excel-Datei erstellen</strong> (Konverter-Format), sowie <strong>Demo ausprobieren</strong>.
      </HelpSection>
    </div>
  );
}
