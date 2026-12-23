# Changelog

Alle nennenswerten Änderungen am **Curriculr Planner** werden hier dokumentiert.

Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/),
die Versionierung folgt [Semantic Versioning](https://semver.org/lang/de/).

## [Unveröffentlicht]

### Geändert
- **Design-Dokumentation:** Die Kategoriefarbe für Sonderveranstaltungen steht jetzt als Olivbraun (#8C7B4F) im `DESIGN.md`, so wie sie im Programm verwendet wird. Violett ist in der Curricu:lr-Familie nicht vorgesehen.

### Neu
- **Termine für Eltern:** Im Termin-Dialog lässt sich ein Termin mit einem Klick für Eltern markieren.
- Gruppen werden ohne Dubletten und ohne überflüssige Leerzeichen gespeichert.
- **Wochenliste für schmale Bildschirme:** Unter 1024 px Breite ersetzt eine Agenda die Wochentabelle. Je Schulwoche eine lesbare Karte mit Termin, Kategorie und Uhrzeit; die Schulwochen-Spalte (SW 00, 01 …) bleibt links erhalten. Mehrtägige Termine erscheinen einmal je Woche mit Enddatum. Termin und Notiz lassen sich je Woche direkt anlegen. Alle Bedienelemente sind mindestens 44 px hoch; es entsteht kein horizontales Scrollen (geprüft bei 768 und 390 px).

### Geändert
- **Gestaltung nach Curricu:lr-Designpaket:** Farben, Radien, Schatten und Schrift kommen aus den `--cl-*`-Tokens, Inter wird lokal aus dem Paket geladen. Kopfzeile, Werkzeugleiste und Tabellenkopf stehen auf heller Fläche mit feiner Linie; Marine bleibt für die Hauptaktion („Termin anlegen“), ausgewählte Elemente und Daten. Aktive Reiter (Ansicht, Quartal) sind unterstrichen.
- **Flache Oberfläche:** Verlauf und Schatten der Startseite entfernt, Schatten nur noch bei Dialogen und Popovern. Keine Großbuchstaben mit Sperrung mehr in Tabellenköpfen und Gruppenüberschriften; keine Schrift unter 12 px.
- **Anrede vereinheitlicht:** Oberfläche, Hilfe und Tour verwenden „Sie“ oder Aufforderungen ohne Anrede („Wo ist dein Plan?“ heißt jetzt „Jahresplan auswählen“).
- **Logo und Favicon:** Bildmarke und Wortmarken aus dem Designpaket (`curriculr-icon.svg`, `curriculr-logo-auf-hell.svg`, `curriculr-logo-auf-dunkel.svg`); der Seitentitel lautet „Curricu:lr Planer“.
- Platzhalter „+ Termin“ und „Notiz hinzufügen“ erscheinen nur noch bei Hover.
- Die Standardkategorie „Sonderveranstaltung“ und das Demo-Beispiel nutzen kein Violett mehr (Designregel); vorhandene Pläne behalten ihre Farben.

### Behoben
- Felder im Termin-Dialog sind für Vorlese-Programme beschriftet.
- Assistent und Einstellungen passen sich schmalen Bildschirmen an.
- Knöpfe und Felder haben größere Klickflächen.
- Der Tastatur-Fokus ist besser zu sehen.
- Nach einem Speicherfehler bleibt das Veröffentlichen bedienbar. Es erscheint die Meldung „Server-Stand konnte nicht gespeichert werden.“
- Termintexte stehen unter 1024 px nicht mehr Buchstabe für Buchstabe untereinander; ab 1024 px werden lange Wörter in der Tabelle mit Silbentrennung umbrochen.
- Emojis in der Oberfläche (Notiz, Warnung, Konflikte, Hilfe) durch Lucide-Symbole ersetzt; Symbolschaltflächen tragen eine Beschriftung.
- Kontrast der Konflikt-Anzeige in der Kopfzeile (zuvor 2,7 : 1).
- Fehlende Hauptüberschrift (h1) auf Startseite und im Editor ergänzt.
- **Kein stilles Überschreiben beim Start:** Beim Öffnen wird der lokale Plan nur noch durch den WordPress-Stand ersetzt, wenn dort eine neuere Version liegt und lokal nichts Ungesendetes vorhanden ist. Bei gleicher Version bleibt der lokale Stand unverändert. Liegt eine neuere Version vor und gibt es lokale, noch nicht gesendete Änderungen, erscheint der Hinweis „WordPress hat eine neuere Version“ und Sie entscheiden zwischen „Server-Stand laden“ und „Meinen Stand behalten“. Wird während des Ladens weitergearbeitet oder ein anderer Plan geöffnet, wird das Ladeergebnis verworfen.
- **„Server-Stand laden“:** Der geladene Stand wird jetzt lokal gespeichert, und das nächste Senden führt nicht erneut zur Meldung „WordPress hat eine neuere Version“.
- **ICS-Import:** Ungültige Termine (z. B. Ende vor Beginn) werden beim Import übersprungen und in der Rückmeldung mit Anzahl und Titel genannt. Ein einzelner fehlerhafter Termin verhindert nicht mehr das Speichern des Plans.

### Sicherheit
- Die Anmeldung mit IServ wird in dem Browser-Tab abgeschlossen, in dem sie begonnen wurde. Sonst erscheint die Meldung „Diese Anmeldung wurde nicht in diesem Tab begonnen. Bitte melden Sie sich erneut an.“
- Der Excel-Export nutzt eine kleinere, gepflegte Bibliothek. Inhalt und Aufbau der Datei sind unverändert.
- Bibliotheken mit bekannten Schwachstellen sind aktualisiert oder ersetzt.

---

## [1.17.0] – 2026-09-18

### Hinzugefügt
- **Sa/So-Spalte in der Wochentabelle:** Termine am Wochenende (z. B. Tag der offenen Tür am Samstag) sind jetzt sichtbar und per Klick bearbeitbar. Klick in eine leere Sa/So-Zelle legt einen Termin am Samstag an, Ziehen auf die Zelle verschiebt einen Termin auf Samstag. Ferienwochen mit Wochenend-Terminen werden aufgeklappt statt als Banner gezeigt.

---

## [1.16.0] – 2026-08-31

### Behoben
- **Anmerkungen auf WordPress- und Kiosk-Seiten** bleiben auch hinter vollständigen Ferienwochen taggenau in der richtigen Woche.

### Hinzugefügt
- Mehrere Anmerkungen pro Schulwoche können einzeln bearbeitet, gelöscht, verschoben und per Drag-and-Drop sortiert werden.

### Geändert
- Anmerkungs-Schema v6 speichert den stabilen Wochenmontag und migriert bisherige Pläne; Druck- und Excel-Ausgaben berücksichtigen mehrere Anmerkungen.

---

## [1.15.0] – 2026-07-15 — „Kategorien- & Gruppen-Sync mit WordPress"

### Hinzugefügt
- **Warnbox im Veröffentlichen-Tab**, wenn Planner-Gruppen noch keinen eigenen WordPress-Kalender haben, plus IServ-Abo-Checkliste.
- **Anleitung zum Kalender-Abonnieren** (IServ, iPhone, Android) unter `docs/kalender-abo-anleitung.md`.

### Geändert
- Zusammenspiel mit WordPress-Plugin 4.33.0: Kategorien- und Gruppen-Synchronisation, Gruppen-Filter im Terminplan.

---

## [1.14.1] – 2026-07-15

### Behoben
- Update-Banner erschien nicht, wenn derselbe Account von einem anderen Gerät/Browser aus gespeichert hatte — zeigt jetzt korrekt „Du (anderes Gerät)" an.

---

## [1.14.0] – 2026-07-15 — „Veröffentlichungs-Popover & Plan umbenennen"

### Hinzugefügt
- **Veröffentlichungsstatus-Pille** zeigt in einem Popover, wer zuletzt gespeichert/veröffentlicht hat (Autor, Version, Zeitpunkt) plus Link zum Live-Kalender.
- **Plan umbenennen** direkt im Editor-Header (Stift-Symbol neben dem Plan-Namen).

---

## [1.13.0] – 2026-07-15 — „Gemeinsamer Schuljahr-Schlüssel"

### Geändert
- Schuljahr-Schlüssel wird deterministisch aus dem Schuljahr-Label abgeleitet statt aus der zufälligen Geräte-ID — Kolleg:innen landen zuverlässig auf demselben WordPress-Dokument statt versehentlich getrennter Kopien.

### Hinzugefügt
- **WordPress-Planliste im Plan-Wechsler**: Server-Pläne direkt öffnen, nicht nur über den Willkommens-Bildschirm.
- **Update-Banner** mit Direkt-Laden-Button, wenn der Server eine neuere Version hat.
- Sichtbare Warnung bei abgelaufener Anmeldesitzung, statt stillem Verstummen.

---

## [1.12.0] – 2026-07-07 — „Sync-Absicherung & Tastatur-Bedienung"

### Geändert
- Server-Antwort beim Laden wird validiert (Zod-Schema) statt ungeprüft übernommen; `PushResult` als discriminated union.
- CSP `connect-src` fest verdrahtet (openholidaysapi.org + optionaler WP-Origin).

### Hinzugefügt
- **Tastatur-Bedienung** für Drag-and-Drop (WCAG 2.1.1) mit deutschen Screenreader-Ansagen.

### Behoben
- ICS-Export: CR wird entfernt, byte-genaue RFC-5545-Zeilenfaltung.
- Datenschutz-Hinweis zu OpenHolidays im Info-Tab ergänzt.

---

## [1.11.0] – 2026-07-01 — „Navigations- und Veröffentlichungs-Redesign"

### Hinzugefügt
- **Neue Navigationsstruktur**: 7 Tabs in 3 Gruppen (Inhalt / Ausgabe / Info).
- **StatusBar**: Veröffentlichungs-Stufe und letzter Push immer sichtbar im Editor.
- **Veröffentlichen-Dialog** mit Sichtbarkeits-Auswahl (Entwurf / Intern / Öffentlich).
- Veröffentlichung & Export: WordPress, Kalender-Einrichtung, Export und Import in einem Tab.

### Geändert
- Stage-Begriff „Genehmigt" umbenannt in „Intern" (beschreibt Sichtbarkeit, nicht Prozess).

---

## [1.10.0] – 2026-06-30 — „Gruppen-Kalender Provisioning"

### Hinzugefügt
- **Gruppen-Kalender einrichten**: pro Gruppe eigener ICS-Feed-Link für IServ-Abo.

### Geändert
- Kalender-Konfiguration nur bei angemeldeter WordPress-Verbindung sichtbar.

---

## [1.9.0] – 2026-06-20 — „Willkommensseite & WordPress-Direktladen"

### Hinzugefügt
- **Willkommensseite neu gestaltet**: BrandPanel mit Login, Zwei-Spalten-Auswahl (Neuer Plan / aus WordPress laden).
- Plan direkt von WordPress laden möglich, ohne vorherigen lokalen Plan.

### Behoben
- Ganztägige Termine per Tages-Klick zeigen keine falsche Uhrzeit mehr.

---

## [1.8.0] – 2026-06-13 — „Design-Vereinheitlichung Phase 1"

### Behoben
- **Einstellungs-Modal** hat jetzt feste Höhe — kein Größensprung mehr beim Tab-Wechsel.

### Geändert
- **Design-Tokens aufgeräumt** — Legacy-Farb-Aliase entfernt (kanonische `marine`/`ink`/`paper` Tokens); Typo-Scale als CSS-Tokens (`--fs-*` / `--lh-*` / `--ls-*`) etabliert.

---

## [1.7.0] – 2026-06-12 — „Mehrbenutzer & IServ-SSO"

### Hinzugefügt
- **IServ-SSO-Login** in Einstellungen → WordPress: Anmeldung per IServ-OIDC-Code-Flow; App-Token wird nur im RAM gehalten (kein localStorage).
- **Mehrbenutzer-Modus**: mehrere Schulleitungsmitglieder bearbeiten denselben Plan; sequentielle Konfliktlösung via 409-Flow.
- **Automatischer Pull beim Start**: beim App-Start wird der aktuelle WP-Stand automatisch geladen, wenn die Verbindung konfiguriert ist.
- **Aktualisieren-Schaltfläche** im Veröffentlichen-Popover: manueller Pull des WP-Stands.
- **Konflikt-Dialog mit Autorenangabe**: 409-Konflikt zeigt „Gespeichert von X am TT.MM.JJJJ um HH:MM Uhr".
- **Präsenz-Indikator** im Editor-Header: „X hat vor N Min gespeichert" (60-Sekunden-Polling, filtert eigene Speichervorgänge, blendet sich nach 24 h aus).
- **Datenschutz- & Transparenz-Tab** in Einstellungen: DSGVO-Hinweise zur Datenverarbeitung + Vibecoding-Transparenzhinweis.
- **Content-Security-Policy** (CSP-Meta-Tag) im Produktions-Build.

### Geändert
- Application-Password-Authentifizierung durch IServ-SSO-Bearer-Token ersetzt. WP-App-Passwort in Einstellungen entfernt.

### Behoben
- `pull()` unterscheidet 401/403 (Fehler-Toast) von 404 (kein Plan vorhanden — kein Toast).

---

## [1.6.0] – 2026-06-03 — „PDF-Export"

### Hinzugefügt
- **PDF-Export** über neuen Menüpunkt „Als PDF drucken" (Export-Dropdown):
  Öffnet einen Dialog zur Wahl von Umfang (aktuelles Quartal / ganzes Schuljahr)
  und Format (Hoch-/Querformat). Standard: Querformat A4.
- **Professionelles Drucklayout** – iframe-basierte Generierung (kein
  Popup-Blocker-Problem, Fallback auf `window.open`). Vollständiges HTML-Dokument
  mit eigenem CSS; keine Abhängigkeit von App-Shell oder CSS-Variablen.
- **Kategorie-Farbbalken** pro Termin: schmaler linker Balken in der Kategoriefarbe
  (druckt in S/W als Grauton – bleibt lesbar).
- **Fester Footer** auf jeder PDF-Seite: Stand-Datum + Schulinfo.
- **Schulname & Schulinformation** in Einstellungen → Schule & Druck konfigurierbar;
  erscheinen im PDF-Header.
- Layout nach professionellem Vorbild: feine Tabellenlinien (0,1 pt), dedizierte
  Schreiblinien in leeren Tageszellen für handschriftliche Notizen.

### Behoben
- Seitennummer zeigte „0" (CSS-Counter funktioniert nicht zuverlässig cross-browser) →
  Footer zeigt jetzt statisch das Quartal-Label.
- Anmerkungen-Spalte lief über den Zellenrand → `word-break: break-word` + feste Breite.

## [1.5.1] – 2026-06-01

### Hinzugefügt
- **Gruppen-Vorschläge** in Einstellungen → Gruppen: vorgefertigte Chips
  (Lehrkräfte, Eltern, Schülerinnen und Schüler, Schulleitung, Sekretariat,
  Hausmeister, Kollegium, Förderverein, Klassenlehrkräfte, Fachschaften) zum
  Hinzufügen per Klick. Bereits angelegte Gruppen werden ausgeblendet; eigene
  Gruppen bleiben frei eingebbar.

## [1.5.0] – 2026-06-01 — „Eigene Kategorien"

### Hinzugefügt
- **Kategorien anlegen & löschen** in Einstellungen → Kategorien (zuvor nur
  Bearbeiten möglich). Mindestens eine Kategorie bleibt erhalten.
- **Sicheres Löschen mit Umhängen:** Wird eine Kategorie noch von Terminen oder
  Vorlagen genutzt, fragt ein Dialog nach der Ziel-Kategorie und hängt alle
  Verweise um (`reassignCategory`), bevor sie entfernt wird.
- **Farbwähler** (`ColorPicker`): abgestimmte Paletten-Swatches (`CATEGORY_PALETTE`,
  gedämpfte markennahe Töne) plus freie Farbwahl.
- **Deep-Link in Einstellungen:** `openSettings(tab)` öffnet direkt den passenden
  Reiter; im Termin-Dialog führt „⚙ Kategorien verwalten" dorthin.
- **Hover-Vorschau im Schuljahr-Grid:** Titel und Kategorie-Badge erscheinen beim
  Überfahren einer Termin-Zelle (nativer Tooltip unterdrückt).

### Geändert
- Standard-Kategorien nutzen die neue, gedämpfte Farbpalette (nur neue Pläne;
  bestehende Dokumente bleiben unverändert). Schema bleibt v4, keine Migration.
- Slugs werden beim Speichern aus dem Label abgeleitet (`slugify`).

## [1.4.0] – 2026-06-01 — „Onboarding & Hilfe"

### Hinzugefügt
- **Geführte Tour** (driver.js, 8 Schritte, opt-in): Spotlight-Tour durch die wichtigsten Editor-Funktionen. Auslöser auf dem Welcome-Screen sowie im Hilfe-Modal.
- **Hilfe-Modal** (`?`-Button im Editor-Header): Zweigeteiltes Referenz-Modal mit 5 Sektionen (Erste Schritte, Termine & Kategorien, Ansichten, Vorlagen, Export & Backup) und CTA zum Starten der geführten Tour.
- Tour lädt automatisch ein Demo-Dokument, sodass alle UI-Elemente beim ersten Aufruf sichtbar sind.

## [1.3.2] – 2026-06-01

### Behoben
- Datums-Parameter im Ferien-Abruf werden korrekt URL-kodiert (verhindert Query-Parameter-Injektion).
- `listDocs` validiert gespeicherte Dokumente jetzt vollständig über das Zod-Schema inkl. Migration (gleiche Vertrauensgrenze wie `loadDoc`).

## [1.3.1] – 2026-06-01

### Behoben
- Datumsfelder lassen sich wieder direkt tippen (neue `DateInput`-Komponente
  statt unbedienbarer nativer Felder).
- Termine in Ferienwochen werden angezeigt (z. B. Lehrer-Termine in den Ferien).
- Drag-&-Drop zeigt jetzt eine Vorschau beim Verschieben von Terminen.
- Excel-Import liest das echte Konverter-`SW-Key`-Template korrekt ein.
- Logos werden auf GitHub Pages korrekt geladen (Pfad mit `BASE_URL`).
- Leere Platzhalterzeilen werden beim Ferien-Abruf entfernt; Pflichtfelder
  werden markiert.
- Dev-Server stürzt nicht mehr ab (`.claude/` wird nicht mehr beobachtet —
  FSWatcher-Crash auf Netzlaufwerk).

## [1.3.0] – 2026-05-30 — „Ferien-Import"

### Hinzugefügt
- **Ferien-/Feiertags-Abruf:** Bundesland wählen und Ferien sowie gesetzliche
  Feiertage per OpenHolidays-API vorbefüllen — im Assistenten (Schritt 1) und in
  Einstellungen → Schuljahr. Manuelle Einträge bleiben beim erneuten Abruf
  erhalten.
- Einzelne gesetzliche Feiertage werden in der Wochentabelle und im Schuljahr-Grid
  markiert (Tönung + Bezeichnung).

### Geändert
- Dokumentformat auf Schema **v4** angehoben (Ferien tragen jetzt einen Typ
  `ferien`/`feiertag` sowie eine Quelle), inklusive Migration v3 → v4.

## [1.2.0] – 2026-05-30 — „Komfort"

### Hinzugefügt
- **Termin-Vorlagen:** Vorlagen-Sidebar mit Drag-&-Drop und Klick-zum-Platzieren
  sowie Verwaltung (Anlegen/Bearbeiten/Löschen) im Reiter „Vorlagen" der
  Einstellungen.
- **Excel-Import:** Konverter-`.xlsx`-Dateien lassen sich wieder einlesen
  (Einstiegspunkte auf der Startseite und unter „Import"); Excel-Serial- und
  Datums-Zellen werden korrekt erkannt.
- **Schuljahr-Grid:** Neue Jahresansicht (Monate × Tage) als Gesamtüberblick,
  responsiv, mit Drag-Overlay und „Mehr anzeigen"-Schaltfläche pro Tag.
- **Rückgängig/Wiederholen:** Tastenkürzel (Strg+Z / Strg+Umschalt+Z) und
  Toolbar-Schaltflächen, gestützt auf einen Snapshot-Verlauf.
- Über-Reiter mit Versionsverlauf und Entwicklerhinweis.

### Geändert
- Dokumentformat auf Schema **v3** angehoben (Vorlagen integriert), inklusive
  automatischer Migration v2 → v3.
- FullCalendar-„Kalender"-Ansicht entfernt; Wochentabelle und Schuljahr-Grid
  decken Quartals- bzw. Jahresebene ab (kleineres Bundle).

### Behoben
- Rückgängig funktioniert jetzt auch nach einem Stapel-Import.
- Jahresansicht: Mehrfach-Termin-Badge und Lesbarkeit korrigiert.
- Excel-Zeitangaben (Serial-Werte) werden beim Import richtig interpretiert.
- Bestehende ESLint-Warnungen (react-hooks / react-refresh) bereinigt.

## [1.0.3] – 2026-05-27

### Behoben
- Laden des Demo-Plans korrigiert.
- Excel-Export: Kopfzeilen entsprechen wieder dem Konverter-Schema.
- Restliche Design-Spec-Lücken in der App geschlossen.

## [1.0.2] – 2026-05-26

### Hinzugefügt
- Tabellen-Layout mit Ansicht-Umschalter und Drag-&-Drop.

### Geändert
- Marken-Tokens und „Konrektor-Notizbuch"-Feinschliff über die App hinweg.

## [1.0.0] – 2026-05-26

### Hinzugefügt
- Erste Veröffentlichung: Assistent zur Erstellung des Jahresterminplans,
  Wochentabelle, Kategorien/Gruppen, Notizen, Export als ICS / JSON / Excel.
- MIT-Lizenz.

[1.15.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.15.0
[1.14.1]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.14.1
[1.14.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.14.0
[1.13.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.13.0
[1.12.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.12.0
[1.11.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.11.0
[1.10.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.10.0
[1.9.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.9.0
[1.8.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.8.0
[1.7.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.7.0
[1.6.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.6.0
[1.5.1]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.5.1
[1.5.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.5.0
[1.4.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.4.0
[1.3.2]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.3.2
[1.3.1]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.3.1
[1.3.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.3.0
[1.2.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.2.0
[1.0.3]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.0.3
[1.0.2]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.0.2
[1.0.0]: https://github.com/juwagn/curriculr-planner/releases/tag/v1.0.0
