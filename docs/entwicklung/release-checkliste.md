# Release-Checkliste

Jeder Stand auf `main` geht sofort live. Ein Release hält eine Version zusätzlich als Tag und Paket fest.

## Vorbereiten

- [ ] CI des Pull Requests ist grün.
- [ ] Version festgelegt: Fehler behoben = PATCH, neue Funktion = MINOR, Bruch beim Datenformat = MAJOR.
- [ ] `[Unreleased]` im Changelog in `[X.Y.Z] – JJJJ-MM-TT` umbenannt, leeren Abschnitt `[Unreleased]` neu angelegt.
- [ ] `node scripts/bump-version.mjs X.Y.Z` ausgeführt.
- [ ] Anleitungen und Hilfe beschreiben alle neuen sichtbaren Funktionen.
- [ ] Bei neuem Datenformat: Schema-Version erhöht, Migration mit Test vorhanden.
- [ ] Bei neuen Paketen: `node scripts/third-party-licenses.mjs` ausgeführt.

## Prüfen

- [ ] Plan anlegen, Termin anlegen, neu laden: Der Termin ist noch da.
- [ ] Ein Backup der vorigen Version lässt sich laden.
- [ ] Anmeldung, Senden und Laden mit einem Test-WordPress funktionieren.
- [ ] Excel-Export lässt sich im Konverter einlesen.
- [ ] Druck in Chrome oder Edge, Firefox und Safari angesehen.
- [ ] Oberfläche bei 375, 768 und 1280 px angesehen.

## Veröffentlichen

Nur auf ausdrückliche Anweisung.

- [ ] Commit `chore: release vX.Y.Z` über einen Pull Request nach `main` gebracht.
- [ ] Tag `vX.Y.Z` gesetzt und gepusht. `release.yml` baut das Paket und legt das GitHub Release an.
- [ ] Die Live-Seite zeigt im Info-Dialog die neue Version.
