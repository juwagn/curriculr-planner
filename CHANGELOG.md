# Changelog

Alle nennenswerten Änderungen am **Curricu:lr Planer** werden hier dokumentiert.

Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/),
die Versionierung folgt [Semantic Versioning](https://semver.org/lang/de/).

## [Unreleased]

---

## [1.19.1] – 2026-12-28

Passt den Planer an das WordPress-Plugin 5.0.0 an.

**Beim Update beachten**
- Nutzen Sie Links für einzelne Gruppen erst ab Version 5.0.0 des WordPress-Plugins.
- Senden Sie Ihren Plan nach dem Plugin-Update erneut und wählen Sie **Kalender einrichten**. Danach zeigt der Planer die neuen Links.

### Geändert
- **Erneuerte Kalender-Links:** Der Planer erkennt beim Senden, dass sich die Links auf WordPress geändert haben. Er blendet die alten aus und nennt den nächsten Schritt.
- **Anleitung zum Selbst-Bereitstellen:** Sie beschreibt das fertige Paket, den festen Ordnernamen und den Umzug vorhandener Pläne.
- Ein Schuljahr kann in den Eingabemasken höchstens 550 Tage dauern, wie auf WordPress. Vorhandene Pläne und Backups öffnen weiterhin.
- Die Hinweise zu Kalender-Links unterscheiden zwischen „Alle Termine“ und Links für Gruppen. Die Abo-Anleitung beschreibt, was nach dem Erneuern der Links zu tun ist.

### Behoben
- Lehnt WordPress einen Plan wegen der Schuljahresdaten ab, nennt der Planer jetzt die betroffene Angabe.

---

## [1.19.0] – 2026-12-25

Enthält auch alle Änderungen der Zwischenversion 1.18.0, für die es kein eigenes Release gab.

**Beim Update beachten**
- Melden Sie sich einmal neu an und laden Sie offene Tabs neu.
- Ihre Pläne bleiben unverändert. Backups früherer Versionen lassen sich weiter laden.
- Die Excel-Datei hat neue Spalten. Prüfen Sie eigene Vorlagen, die darauf aufbauen.

### Neu

**Pläne sicher speichern**
- **Warnleiste bei Speicherproblemen:** Lässt sich ein Plan nicht speichern, nennt der Planer die Ursache. Sie können ein Backup herunterladen und erneut speichern.
- **Plan in zwei Tabs:** Der Planer überschreibt keinen Stand mehr stillschweigend. Sie wählen, welcher Stand gilt.
- **Hilfeseite bei Darstellungsfehlern:** Statt einer leeren Seite erscheinen Planauswahl und Download der Rohdaten.
- **Pläne verwalten:** Ein JSON-Backup lässt sich dort direkt laden. Nicht lesbare Pläne bleiben sichtbar und lassen sich als Rohdaten herunterladen oder löschen.
- **Alle lokalen Daten löschen:** Die neue Funktion entfernt an gemeinsam genutzten Computern Pläne, Verbindung und Anmeldung.

**Planen**
- **Termine für Eltern:** Im Termin-Dialog lässt sich ein Termin mit einem Klick für Eltern markieren.
- **Ferien bearbeiten:** In den Einstellungen lassen sich Ferienzeilen hinzufügen und löschen.
- **Quartalsgrenzen:** Der Assistent schlägt sie aus dem Schuljahr vor.
- **Rückgängig nach dem Löschen:** Die Meldung zu gelöschten Terminen und Notizen bietet **Rückgängig** an.
- **Termin anzeigen:** Liegt ein gespeicherter Termin in einem anderen Quartal, führt **Anzeigen** dorthin.
- **ICS-Import mit Serienterminen:** Der Import übernimmt Serien samt Ausnahmen. Endlose Serien reichen vom vorigen bis zum übernächsten Schuljahr. Hinweise nennen ausgelassene und angepasste Einträge.

**Ansichten und Bedienung**
- **Wochenliste für schmale Bildschirme:** Unter 1024 px Breite zeigt eine Liste je Schulwoche eine Karte mit Terminen und Notizen. Die Schulwochen-Spalte bleibt erhalten, seitliches Scrollen entfällt.
- **Jahresübersicht:** Kürzel mit Legende nennen die Kategorien. Bei mehreren Terminen am Tag erscheint eine Auswahl. Unter 1024 px Breite zeigt eine Liste die Monate.
- **Bedienung ohne Maus:** Pfeiltasten führen in Tabelle und Jahresübersicht von Tag zu Tag, die Eingabetaste öffnet oder legt an. Die Leertaste nimmt Termine, Notizen und Vorlagen auf und legt sie ab.
- **Hilfe in der Kopfzeile:** Das Fragezeichen öffnet die Hilfe direkt. Neue Themen sind unter anderem Notizen, Tastatur, Druck, WordPress und Löschen von Daten.
- **Druck:** Der Ausdruck nennt Kategorien als Text und die Namen der Feiertage.

**WordPress und Dokumentation**
- **Plan auf WordPress gelöscht:** Sie können ihn neu anlegen oder die Verknüpfung lösen.
- **Stufe zurücksetzen:** Beim Veröffentlichen lässt sich auch eine niedrigere Stufe wählen.
- **Anleitungen:** Neu sind eine Kurzanleitung, ausführliche Anleitungen und eine Handreichung für Schulleitungen. Eine Datenschutzbeschreibung und eine Liste fremder Bestandteile liegen bei.

### Geändert
- **Lizenz:** Der Planer steht jetzt unter der MPL-2.0. Die Wortmarke Curricu:lr und das Logo sind ausgenommen.
- **Excel-Export:** Die Datei folgt dem Format des Terminplan-Konverters und enthält zusätzliche Spalten.
- **Rückgängig** betrifft nur Termine und Notizen, nicht die Einstellungen.
- **Termin-Dialog:** Das Enddatum wandert mit dem Startdatum mit. Ein Termin aus einer Vorlage entsteht erst beim Speichern.
- **Rückfrage vor dem Verwerfen:** Dialoge schließen nicht mehr ohne Nachfrage, wenn Eingaben ungespeichert sind.
- **Start:** Ein Plan öffnet im aktuellen Quartal. Demo und Tour verwenden einen vorhandenen Demo-Plan weiter.
- **Konfliktdialog:** Er nennt die Folgen jeder Auswahl und bietet ein Backup an.
- **ICS-Import:** Die Rückmeldung nennt die Zahl der Termine, auch derer außerhalb des Schuljahres.
- **Stufen beim Veröffentlichen:** Der Dialog erklärt, wer einen gesendeten Plan erhält. **Entwurf**, **Intern** und **Öffentlich** sind Kennzeichnungen.
- **Kalender-Links:** Ein Hinweis nennt, an wen Sie Links weitergeben können.
- **JSON-Backup:** Der Import nimmt Dateien bis 10 MB an.
- **WordPress-Adresse:** Der Planer ergänzt `https://`. Nach einem Wechsel der Adresse melden Sie sich neu an.
- **WordPress-Verbindung:** Adresse und Schuljahr-Schlüssel gelten erst nach Verlassen des Feldes oder mit der Eingabetaste.
- **Gruppen:** Sie werden ohne Dubletten und ohne überflüssige Leerzeichen gespeichert.
- **Gestaltung:** Farben, Schrift, Logo und Symbole folgen dem Curricu:lr-Designpaket. Rahmenflächen sind hell und flach, Marine kennzeichnet Hauptaktion, Auswahl und Daten.
- **Kategoriefarben:** „Sonderveranstaltung“ ist in neuen Plänen olivbraun statt violett. Vorhandene Pläne behalten ihre Farben.
- **Lesbarkeit:** Keine Schrift ist kleiner als 12 px, gesperrte Großbuchstaben entfallen. Platzhalter wie „+ Termin“ erscheinen nur bei Hover oder Fokus.
- **Dialoge:** Sie passen in niedrige Fenster. Bedienelemente sind größer, Farbfelder tragen deutsche Namen.
- **Texte:** Oberfläche, Hilfe und Tour sprechen Sie mit „Sie“ an. Hinweise zur Schulwoche heißen einheitlich „Notiz“.
- **Info & Datenschutz:** Die Angaben zu Speicherorten, Verbindungen und zum Löschen sind berichtigt und ergänzt.

### Behoben

**Speichern und Eingeben**
- Änderungen bleiben auch beim schnellen Schließen, Neuladen oder Planwechsel erhalten.
- Leere oder ungültige Felder blockieren das Speichern des Plans nicht mehr. Vertippte Jahreszahlen halten den Planer nicht mehr an.
- Dialoge behalten getippten Text. Offene Dialoge überschreiben keine Änderungen aus einem anderen Tab.
- Eine von Hand gewählte Kategorie bleibt erhalten. Stichwörter lassen sich mit Komma und Leerzeichen eingeben.
- Beim Verschieben mehrtägiger Termine zählt der angefasste Tag. Ein Sonntagstermin bleibt am Sonntag.
- Der Assistent behält beim Zurückgehen die Eingaben und prüft die Quartalsgrenzen.
- Der Ferienabruf meldet leere und unlesbare Antworten. Selbst ergänzte Ferien bleiben erhalten.

**Druck, Export und Import**
- Druck und Excel-Datei enthalten alle Termine, auch am Wochenende, in den Ferien und außerhalb des Schuljahres.
- Im Druck werden lange Titel nicht mehr abgeschnitten, und die Fußzeile verdeckt nichts.
- Der Terminplan-Konverter liest den Excel-Export wieder ein.
- Der ICS-Import übernimmt Uhrzeiten aus anderen Zeitzonen richtig.
- Fehlerhafte Einträge brechen den ICS-Import nicht mehr ab. Die Rückmeldung nennt übersprungene Termine. Sehr große Dateien blockieren den Planer nicht.
- Auf der Startseite lässt sich wieder ein neuer Plan aus einer ICS-Datei erstellen.

**WordPress**
- Das Laden ersetzt keinen lokalen Stand mehr ohne Rückfrage, auch nicht beim Start.
- Trifft ein neuer Stand ein, während die Einstellungen offen sind, zeigen sie sofort diesen Stand. Speichern macht ihn nicht mehr rückgängig.
- Nach **Server-Stand laden** erscheint beim nächsten Senden nicht erneut der Konfliktdialog.
- Die gewählte Stufe bleibt nach einem Konflikt erhalten. Der Hinweis auf eine neuere Version erscheint wieder.
- Meldungen unterscheiden abgelaufene Sitzung und fehlende Berechtigung. Nach einem Fehler bleibt das Veröffentlichen bedienbar.
- Der Plan auf dem Gerät erscheint beim Start sofort, auch wenn WordPress nicht antwortet. Dauert eine Anfrage zu lange, erscheint eine Meldung.
- Umlaute im Namen der angemeldeten Person werden richtig angezeigt. Meldungen zur Anmeldung nennen den Grund auf Deutsch.
- Nach einem Wechsel von Adresse oder Schlüssel überschreibt der Planer keinen fremden Plan.
- Das Löschen eines Plans entfernt auch Verknüpfung und Kalender-Links. Nach Abmelden oder Schließen öffnet sich kein Plan nachträglich.

**Darstellung und Barrierefreiheit**
- Termintexte stehen auf schmalen Bildschirmen nicht mehr Buchstabe für Buchstabe untereinander. Assistent und Einstellungen passen sich an.
- Der Tastatur-Fokus ist besser zu sehen und kehrt nach Dialogen zurück. Esc schließt Leisten. `Strg+Z` wirkt nicht hinter offenen Dialogen.
- Felder, Symbolknöpfe und Überschriften sind für Vorlese-Programme beschriftet. Emojis sind durch Symbole ersetzt.
- Kontrastmodus und reduzierte Bewegung werden beachtet. Die Konflikt-Anzeige hat genügend Kontrast.
- Datumsfelder und Meldungen bleiben hell, auch wenn das Betriebssystem dunkel eingestellt ist. Unter der Wochenliste bleibt keine leere Fläche.

### Entfernt
- Der Info-Dialog führt keinen eigenen Änderungsverlauf mehr. Er verlinkt stattdessen dieses Dokument.

### Sicherheit
- Anmeldung und Verbindung zu WordPress sind überarbeitet. Nach dem Update ist eine neue Anmeldung nötig.
- Die Anmeldung mit IServ wird in dem Browser-Tab abgeschlossen, in dem sie begonnen wurde. Sonst bittet eine Meldung um eine erneute Anmeldung.
- Die mitgelieferten Bibliotheken sind aktualisiert. Den Excel-Export übernimmt eine kleinere, gepflegte Bibliothek.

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
