/**
 * Texts of the help dialog. `**bold**` marks labels exactly as the interface shows them,
 * `` `keys` `` marks keys. Longer explanations belong in docs/anleitung.
 */
export interface HelpSectionContent {
  id: string;
  label: string;
  intro: string;
  /** File name in docs/anleitung with the detailed guide. */
  guide: string;
  topics: { title: string; paragraphs: string[] }[];
}

export const GUIDE_BASE_URL = 'https://github.com/juwagn/curriculr-planner/blob/main/docs/anleitung';

export const HELP_SECTIONS: HelpSectionContent[] = [
  {
    id: 'start',
    label: 'Erste Schritte',
    intro: 'Vom leeren Plan bis zum fertigen Schuljahr.',
    guide: 'plan-anlegen.md',
    topics: [
      {
        title: '1. Plan anlegen',
        paragraphs: [
          'Auf der Startseite **Neu → + Neuen Jahresplan erstellen** wählen. Ist schon ein Plan offen, führt ein Klick auf den Plan-Namen zu **+ Neuen Plan erstellen**.',
          'Der Assistent fragt nach Schuljahr, Ferien, Quartalen, Kategorien und Gruppen. Alles lässt sich später in den Einstellungen ändern.'
        ]
      },
      {
        title: '2. Einstellungen finden',
        paragraphs: [
          'Die drei Punkte rechts in der Kopfzeile öffnen **Weitere Optionen**. Dort stehen Export, Druck und **Einstellungen**.',
          'Schuljahr, Ferien und Quartalsgrenzen stehen unter **Einstellungen → Schuljahr & Quartale**.'
        ]
      },
      {
        title: '3. Termine eintragen',
        paragraphs: ['**Termin anlegen** wählen oder in der Tabelle auf einen Tag klicken.']
      },
      {
        title: '4. Plan weitergeben',
        paragraphs: ['Den Plan drucken, als Datei exportieren oder an das WordPress der Schule senden.']
      }
    ]
  },
  {
    id: 'events',
    label: 'Termine & Kategorien',
    intro: 'Termine anlegen, ändern und ordnen.',
    guide: 'termine-und-notizen.md',
    topics: [
      {
        title: 'Termin-Formular',
        paragraphs: [
          'Pflicht sind **Titel**, **Startdatum**, **Enddatum** und **Kategorie**. Für Uhrzeiten den Haken bei **Ganztägig** entfernen.',
          'Freiwillig sind **Standort**, **Bemerkung** und **Gruppen**. Schreiben Sie nichts Vertrauliches hinein.',
          'Ein Klick auf einen Termin öffnet ihn zum Bearbeiten oder Löschen.'
        ]
      },
      {
        title: 'Verschieben und verlängern',
        paragraphs: [
          'Termine in der Tabelle auf einen anderen Tag ziehen. Am rechten Rand ziehen ändert das Ende.',
          '**Rückgängig** und **Wiederholen** gelten für Termine und Notizen, nicht für Einstellungen.'
        ]
      },
      {
        title: 'Kategorien',
        paragraphs: [
          'Die Kategorie bestimmt Farbe und Bezeichnung. Vorgegeben sind Konferenz, Elternabend, Wandertag, Prüfung, Sonderveranstaltung, Schließtag und Sondertag.',
          'Ein Stichwort im Titel wählt die passende Kategorie vor. Namen, Farben und Stichwörter ändern Sie unter **Einstellungen → Kategorien**.'
        ]
      },
      {
        title: 'Gruppen',
        paragraphs: ['Gruppen nennen, für wen ein Termin gedacht ist. Die Auswahl pflegen Sie unter **Einstellungen → Gruppen**.']
      },
      {
        title: 'Konflikte',
        paragraphs: [
          'Die Kopfzeile zeigt die Zahl der Konflikte. Ein Klick darauf öffnet die Liste mit **Anzeigen** und **Ignorieren**.',
          'Rot: Der Termin liegt außerhalb des Schuljahres, oder ein Elternabend oder eine Prüfung liegt in den Ferien.',
          'Gelb: Ein anderer Termin liegt in den Ferien, an einem Feiertag oder am Wochenende.',
          'Gelb ist auch ein Tag mit mehreren ganztägigen oder mehr als drei Terminen.'
        ]
      }
    ]
  },
  {
    id: 'notes',
    label: 'Notizen',
    intro: 'Hinweise zu einer ganzen Schulwoche.',
    guide: 'termine-und-notizen.md',
    topics: [
      {
        title: 'Notiz schreiben',
        paragraphs: [
          'In der Spalte **Notizen** auf die Schulwoche klicken, Text eingeben und **Speichern** wählen.',
          'Weitere Notizen derselben Woche mit **+ Hinzufügen** anlegen.'
        ]
      },
      {
        title: 'Alle Notizen ansehen',
        paragraphs: ['**Notizen** in der Werkzeugleiste zeigt die Notizen aller Schulwochen.']
      },
      {
        title: 'Notiz verschieben',
        paragraphs: ['Die Notiz in eine andere Woche ziehen. Oder die Notiz öffnen, eine Schulwoche wählen und **Verschieben** wählen.']
      }
    ]
  },
  {
    id: 'views',
    label: 'Ansichten',
    intro: 'Zwei Wege, den Plan anzusehen.',
    guide: 'plan-anlegen.md',
    topics: [
      {
        title: 'Tabelle',
        paragraphs: [
          'Zeigt ein Quartal: je Schulwoche eine Zeile, dazu Montag bis Freitag, **Sa/So** und **Notizen**. Mit **Q1** bis **Q4** wechseln Sie das Quartal.',
          'Die Höhe der Zeilen ändern Sie unter **Einstellungen → Darstellung & Druck**.'
        ]
      },
      {
        title: 'Schuljahr',
        paragraphs: [
          'Zeigt alle Monate auf einen Blick. Kürzel stehen für Kategorien, die Legende steht darüber.',
          'Ein Klick auf einen Tag öffnet den Termin. Bei mehreren Terminen erscheint eine Auswahl, an leeren Tagen ein neuer Termin.'
        ]
      },
      {
        title: 'Tablet und Smartphone',
        paragraphs: ['Auf schmalen Bildschirmen erscheinen statt der Raster Listen nach Schulwochen oder Monaten.']
      }
    ]
  },
  {
    id: 'templates',
    label: 'Vorlagen',
    intro: 'Wiederkehrende Termine schneller eintragen.',
    guide: 'termine-und-notizen.md',
    topics: [
      {
        title: 'Vorlage anlegen',
        paragraphs: ['Unter **Einstellungen → Vorlagen** Name, Kategorie und Gruppen eingeben. Dann **+ Vorlage hinzufügen** wählen.']
      },
      {
        title: 'Vorlage verwenden',
        paragraphs: [
          '**Vorlagen** in der Werkzeugleiste öffnen. Eine Vorlage anklicken und danach einen Tag anklicken, oder die Vorlage am Griff auf den Tag ziehen.',
          'Das Formular öffnet sich ausgefüllt. Der Termin entsteht erst mit **Speichern**.'
        ]
      }
    ]
  },
  {
    id: 'keyboard',
    label: 'Tastatur',
    intro: 'Der Planer lässt sich ohne Maus bedienen.',
    guide: 'termine-und-notizen.md',
    topics: [
      {
        title: 'Im Plan bewegen',
        paragraphs: [
          '`Tab` führt in die Tabelle, die Pfeiltasten führen von Tag zu Tag. `Pos1` und `Ende` springen an Anfang und Ende der Woche.',
          '`Eingabe` legt an einem leeren Tag einen Termin an. Auf einem Termin oder einer Notiz öffnet `Eingabe` den Eintrag.'
        ]
      },
      {
        title: 'Verschieben',
        paragraphs: ['`Leertaste` nimmt Termin, Notiz oder Vorlage auf. Pfeiltasten wählen das Ziel, `Leertaste` legt ab. `Esc` bricht ab.']
      },
      {
        title: 'Kürzel',
        paragraphs: [
          '`Strg+Z` macht rückgängig, `Strg+Umschalt+Z` stellt wieder her.',
          '`Strg+Eingabe` speichert im Termin-Formular. `Esc` schließt Dialoge und Leisten.'
        ]
      }
    ]
  },
  {
    id: 'storage',
    label: 'Speichern & Tabs',
    intro: 'Was gespeichert ist und was bei Problemen hilft.',
    guide: 'sichern-exportieren-drucken.md',
    topics: [
      {
        title: 'Automatisch gespeichert',
        paragraphs: [
          'Der Planer speichert jede Änderung in diesem Browser. In der Kopfzeile steht dann **Gespeichert**.',
          'Andere Geräte und andere Browser sehen diesen Stand nicht. Das Löschen der Browserdaten entfernt auch die Pläne.'
        ]
      },
      {
        title: 'Warnleiste „nicht gespeichert“',
        paragraphs: [
          'Wählen Sie zuerst **JSON-Backup herunterladen**. Beheben Sie dann die genannte Ursache und wählen Sie **Erneut speichern**.',
          'Ist der Speicher voll, löschen Sie nicht mehr benötigte Pläne.'
        ]
      },
      {
        title: 'Plan in zwei Tabs geöffnet',
        paragraphs: [
          'Ohne offene Änderungen übernimmt der Planer den neuen Stand von selbst.',
          'Sonst entscheiden Sie: **Stand aus dem anderen Tab laden** oder **Diesen Stand behalten**. Der jeweils andere Stand geht verloren.',
          'Am sichersten arbeiten Sie in nur einem Tab.'
        ]
      }
    ]
  },
  {
    id: 'export',
    label: 'Export & Backup',
    intro: 'Pläne sichern, übertragen und als Datei weitergeben.',
    guide: 'sichern-exportieren-drucken.md',
    topics: [
      {
        title: 'Backup',
        paragraphs: [
          '**Weitere Optionen → JSON-Backup (.json)** sichert den ganzen Plan. Bewahren Sie die Datei außerhalb des Browsers auf.',
          'Zum Laden auf den Plan-Namen klicken und **JSON-Backup laden** wählen. Auf der Startseite steht der Knopf unter **Neu**.'
        ]
      },
      {
        title: 'Kalender und Excel',
        paragraphs: [
          '**ICS-Datei (.ics)** enthält alle Termine für Kalender-Programme, aber keine Notizen zu Schulwochen.',
          '**Excel-Konverter-Format (.xlsx)** ist für den Terminplan-Konverter gedacht. Eine Excel-Datei lässt sich hier nicht einlesen.'
        ]
      },
      {
        title: 'Kalenderdatei einlesen',
        paragraphs: [
          'Unter **Einstellungen → Veröffentlichung & Export** die Schaltfläche **ICS-Datei wählen** nutzen. Termine aus dem Vorjahr lassen sich dabei auf das aktuelle Schuljahr verschieben.'
        ]
      }
    ]
  },
  {
    id: 'print',
    label: 'Druck',
    intro: 'Plan auf Papier oder als PDF.',
    guide: 'sichern-exportieren-drucken.md',
    topics: [
      {
        title: 'Drucken',
        paragraphs: [
          '**Weitere Optionen → PDF / Druck** wählen, Umfang und Format festlegen, dann **Drucken / Als PDF speichern**.',
          'Für ein PDF wählen Sie im Druckfenster des Browsers das Ziel „Als PDF speichern“.',
          'Termine außerhalb des Schuljahres erscheinen nur bei **Ganzes Schuljahr (Q1–4)**.'
        ]
      },
      {
        title: 'Schulname',
        paragraphs: ['Überschrift und Fußzeile legen Sie unter **Einstellungen → Darstellung & Druck** fest.']
      }
    ]
  },
  {
    id: 'wordpress',
    label: 'WordPress',
    intro: 'Den Plan gemeinsam bearbeiten und veröffentlichen.',
    guide: 'veroeffentlichen-wordpress.md',
    topics: [
      {
        title: 'Verbinden',
        paragraphs: [
          'Ihre Schule braucht WordPress mit dem Plugin Curricu:lr Terminplan und eine eingerichtete Anmeldung über IServ.',
          'Unter **Einstellungen → Veröffentlichung & Export** die **WordPress-Synchronisation aktivieren**, die Adresse eintragen und **Mit IServ anmelden** wählen.'
        ]
      },
      {
        title: 'Veröffentlichen',
        paragraphs: [
          '**Veröffentlichen** in der Kopfzeile öffnet den Dialog **Plan veröffentlichen**. Erst **Jetzt veröffentlichen →** sendet den Plan.',
          'Die Stufe **Entwurf**, **Intern** oder **Öffentlich** ist eine Kennzeichnung. Alle Berechtigten sehen jeden gesendeten Stand. Der Plan kann auf der Schulwebsite erscheinen.',
          'Spätere Änderungen erreichen WordPress erst, wenn Sie erneut veröffentlichen.',
          'Senden Sie nur Inhalte, die alle Berechtigten sehen dürfen. Schreiben Sie nichts Vertrauliches in Titel, Ort oder Notizen.',
          'Wer einen Kalender-Link kennt, kann ihn ohne Anmeldung nutzen. Gruppen erhalten nur den Link ihrer Gruppe.'
        ]
      },
      {
        title: 'Konflikt: WordPress hat eine neuere Version',
        paragraphs: [
          'Jemand hat inzwischen gespeichert. **Server-Stand laden** ersetzt Ihren Plan, **Meinen Stand behalten** ersetzt den Plan auf WordPress.',
          'Laden Sie im Zweifel zuerst das angebotene Backup herunter und sprechen Sie sich ab.'
        ]
      },
      {
        title: 'Plan auf WordPress gelöscht',
        paragraphs: ['Ihr Plan auf diesem Gerät bleibt erhalten. Wählen Sie **Neu anlegen** oder **Verknüpfung lösen**.']
      }
    ]
  },
  {
    id: 'delete',
    label: 'Daten löschen',
    intro: 'Pläne und Einstellungen von diesem Gerät entfernen.',
    guide: 'sichern-exportieren-drucken.md',
    topics: [
      {
        title: 'Einen Plan löschen',
        paragraphs: ['Auf den Plan-Namen klicken und beim Plan den Papierkorb wählen. Die Kopie auf WordPress bleibt erhalten.']
      },
      {
        title: 'Gemeinsam genutzter Computer',
        paragraphs: [
          'Auf den Plan-Namen klicken und **Alle lokalen Daten löschen** wählen. Das entfernt Pläne, Verbindung, Kalender-Links und Anmeldung.',
          'Schließen Sie danach andere Tabs mit dem Planer und melden Sie sich bei IServ ab.'
        ]
      },
      {
        title: 'Daten auf WordPress',
        paragraphs: ['Den Plan auf WordPress löscht die Administration Ihrer Schule. Abonnierte Kalender und heruntergeladene Dateien bleiben bei den Empfängern.']
      }
    ]
  }
];
