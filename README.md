# Curricu:lr Planer

Webwerkzeug für Schulleitungen, mit dem sie den Jahresterminplan nach Schulwochen erstellen und veröffentlichen.

[![CI](https://github.com/juwagn/curriculr-planner/actions/workflows/ci.yml/badge.svg)](https://github.com/juwagn/curriculr-planner/actions/workflows/ci.yml)

**Planer öffnen:** <https://juwagn.github.io/curriculr-planner/>

![Wochentabelle mit Schulwochen, Terminen, Ferien und Notizen eines Demo-Plans](docs/bilder/wochentabelle.png)

## Funktionen

- **Assistent:** Schuljahr, Ferien, Quartale, Kategorien und Gruppen in drei Schritten einrichten
- **Ferien und Feiertage:** für jedes Bundesland auf Klick abrufen
- **Tabelle:** ein Quartal nach Schulwochen, mit Wochenende und Notizen
- **Schuljahr:** alle Monate auf einen Blick
- **Bearbeiten:** Termine ziehen, Vorlagen nutzen, Änderungen rückgängig machen, alles auch per Tastatur
- **Hinweise:** Termine in den Ferien, am Wochenende oder außerhalb des Schuljahres erkennen
- **Weitergeben:** Druck und PDF, Kalenderdatei (ICS), Excel-Datei für den Terminplan-Konverter
- **Sichern:** Backup des ganzen Plans als Datei
- **Gemeinsam arbeiten:** Pläne über das WordPress der Schule teilen, Anmeldung mit IServ

## Für wen?

Für Schulleitungen und Personen, die den Terminplan einer Schule pflegen.
Eine Seite zur Entscheidung bietet die [Handreichung für Schulleitungen](docs/anleitung/handreichung-schulleitung.md).

## Installation

Zum Planen ist keine Installation nötig. Öffnen Sie die Adresse oben in einem aktuellen Browser.

Zum Teilen über WordPress braucht die Schule das Plugin [Curricu:lr Terminplan](https://github.com/juwagn/curriculr-terminplan) und eine Anmeldung über IServ.

Schulen können den Planer auch selbst bereitstellen. Das fertige Paket liegt im [aktuellen Release](https://github.com/juwagn/curriculr-planner/releases/latest).
Der Ordner muss `curriculr-planner` heißen und direkt auf der obersten Ebene der Domain liegen, sonst bleibt die Seite leer.
Die Schritte beschreibt [Planer selbst bereitstellen](docs/anleitung/selbst-bereitstellen.md).

## Datenschutz

**Datenklasse 1:** Termine, Gruppen sowie Namen oder Kürzel von Lehrkräften. Tragen Sie keine Schülerdaten ein.

Pläne liegen im Browser des genutzten Geräts. Erst nach dem Veröffentlichen liegen sie auch auf dem WordPress der Schule.
Verantwortlich ist die jeweilige Schule. Einzelheiten stehen in [DATENSCHUTZ.md](DATENSCHUTZ.md).

## Hilfe

- [Kurzanleitung](docs/anleitung/kurzanleitung.md) (eine Seite zum Ausdrucken)
- [Plan anlegen](docs/anleitung/plan-anlegen.md)
- [Termine und Notizen](docs/anleitung/termine-und-notizen.md)
- [Sichern, exportieren, drucken und löschen](docs/anleitung/sichern-exportieren-drucken.md)
- [Plan mit WordPress teilen und veröffentlichen](docs/anleitung/veroeffentlichen-wordpress.md)
- [Termine für Eltern markieren](docs/anleitung/termine-fuer-eltern.md)
- [Terminplan als Kalender abonnieren](docs/kalender-abo-anleitung.md)
- [Planer selbst bereitstellen](docs/anleitung/selbst-bereitstellen.md)

Fehler und Wünsche nehmen die [GitHub-Issues](https://github.com/juwagn/curriculr-planner/issues) auf, bitte ohne Schul- oder Personendaten.
Für Sicherheitsfragen gilt [SECURITY.md](SECURITY.md). Curricu:lr ist ein ehrenamtliches Open-Source-Projekt ohne Supportvertrag.

## Entwicklung

```bash
npm ci
npm run dev          # http://localhost:5173
npm run typecheck
npm run lint
npm run test:run
npm run build        # Ergebnis in dist/
```

Technik: React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, dnd-kit, Zustand, Zod, Vitest und Testing Library.
Paketverwaltung nur mit npm.

- Aufbau und Konventionen: [CLAUDE.md](CLAUDE.md)
- Produkt und Gestaltung: [PRODUCT.md](PRODUCT.md)
- Änderungen: [CHANGELOG.md](CHANGELOG.md)
- Release: [Release-Checkliste](docs/entwicklung/release-checkliste.md)

Jeder Stand auf `main` geht nach bestandener Prüfung automatisch auf GitHub Pages online.

## Lizenz

[MPL-2.0](LICENSE). Die Wortmarke Curricu:lr und das Logo sind von der Lizenz ausgenommen.
Fremde Bestandteile nennt [THIRD_PARTY.md](THIRD_PARTY.md).

---

Teil der Curricu:lr-Familie
