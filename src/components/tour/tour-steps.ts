import type { DriveStep } from 'driver.js';

export const TOUR_STEPS: DriveStep[] = [
  {
    popover: {
      title: 'Willkommen im Curricu:lr Planer',
      description: 'Die wichtigsten Funktionen in etwa zwei Minuten im Überblick.',
      side: 'bottom',
      align: 'center',
    },
  },
  {
    element: '[data-tour="plan-name"]',
    popover: {
      title: 'Ihr Jahresplan',
      description: 'Ein Klick öffnet die Planübersicht. Mehrere Pläne lassen sich parallel verwalten.',
      side: 'bottom',
      align: 'start',
    },
  },
  {
    element: '[data-tour="view-toggle"]',
    popover: {
      title: 'Ansicht wechseln',
      description: '„Tabelle“ zeigt ein Quartal mit seinen Schulwochen, „Schuljahr“ alle Monate auf einen Blick.',
      side: 'bottom',
      align: 'end',
    },
  },
  {
    element: '[data-tour="quarter-tabs"]',
    popover: {
      title: 'Quartals-Navigation',
      description: 'Mit Q1 bis Q4 wechseln Sie das Quartal. Jedes Quartal zeigt die zugehörigen Schulwochen.',
      side: 'bottom',
      align: 'start',
    },
  },
  {
    element: '[data-tour="add-event-btn"]',
    popover: {
      title: 'Termin anlegen',
      description: 'Öffnet das Formular: Titel, Kategorie, Datum und betroffene Gruppen eingeben.',
      side: 'bottom',
      align: 'end',
    },
  },
  {
    element: '[data-tour="templates-btn"]',
    popover: {
      title: 'Termin-Vorlagen',
      description: 'Vorlagen für wiederkehrende Termine: in den Plan ziehen oder auswählen und auf einen Tag klicken.',
      side: 'bottom',
      align: 'end',
    },
  },
  {
    element: '[data-tour="overflow-menu"]',
    popover: {
      title: 'Weitere Optionen',
      description: 'Hier stehen Export (ICS, JSON-Backup, Excel), PDF / Druck und Einstellungen. Die Hilfe öffnet das Fragezeichen daneben.',
      side: 'bottom',
      align: 'end',
    },
  },
];
