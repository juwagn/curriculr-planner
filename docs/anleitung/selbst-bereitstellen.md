# Planer auf dem eigenen Webserver bereitstellen

Der Planer läuft unter <https://juwagn.github.io/curriculr-planner/>. Schulen können ihn auch selbst bereitstellen.
Diese Anleitung richtet sich an die oder den Digitalisierungsbeauftragte/n.

## Sie brauchen

- Einen Webserver mit eigener Domain, erreichbar über `https://`
- Zugriff auf das oberste Verzeichnis der Domain
- Das Paket `curriculr-planner-X.Y.Z.zip` aus dem [aktuellen Release](https://github.com/juwagn/curriculr-planner/releases/latest)
- Für die Verbindung mit WordPress: Zugriff auf die Datei `wp-config.php`

PHP, eine Datenbank oder Node.js brauchen Sie nicht. Der Planer besteht nur aus statischen Dateien.

## Der Ordnername ist fest

Der Ordner muss `curriculr-planner` heißen und direkt auf der obersten Ebene der Domain liegen. Achten Sie auf Kleinschreibung.

| Adresse | Funktioniert |
|---|---|
| `https://planer.schule.example/curriculr-planner/` | ja |
| `https://planer.schule.example/` | nein |
| `https://planer.schule.example/planer/` | nein |
| `https://planer.schule.example/tools/curriculr-planner/` | nein |

## Schritte

1. Legen Sie auf dem Webserver im obersten Verzeichnis den Ordner `curriculr-planner` an.
2. Entpacken Sie das Paket.
3. Laden Sie den **Inhalt** des Pakets in diesen Ordner. Die Datei `index.html` liegt dann direkt darin.
4. Öffnen Sie `https://<Ihre Domain>/curriculr-planner/`.

## Mit WordPress verbinden

1. Tragen Sie in `wp-config.php` bei `CURRICULR_SPA_URL` die neue Adresse ein, mit `/curriculr-planner/` am Ende.
2. Prüfen Sie in den Plugin-Einstellungen das Feld **Erlaubte Planner-Adresse**. Lassen Sie es leer oder tragen Sie die neue Domain ein.
3. Melden Sie sich im Planer mit IServ an.

## Vorhandene Pläne übernehmen

Pläne liegen im Browser und gehören zur bisherigen Adresse. Sie ziehen nicht von selbst um.

1. Laden Sie unter der bisherigen Adresse jeden Plan als **JSON-Backup (.json)** herunter.
2. Laden Sie die Backups unter der neuen Adresse.

## Aktualisieren

1. Laden Sie das Paket der neuen Version herunter.
2. Lesen Sie im Release den Abschnitt „Beim Update beachten“.
3. Ersetzen Sie den Inhalt des Ordners `curriculr-planner`. Die Pläne in den Browsern bleiben erhalten.

## So prüfen Sie, ob es funktioniert

1. Die Startseite erscheint.
2. **Einstellungen → Info & Datenschutz** zeigt die Version des Pakets.
3. Legen Sie einen Termin an und laden Sie die Seite neu. Der Termin ist noch da.

## Häufige Probleme

- **Die Seite bleibt leer.** Prüfen Sie Ordnername, Kleinschreibung und oberste Ebene. Meist liegt es daran.
- **Im Ordner liegt noch ein Ordner.** Verschieben Sie die Dateien eine Ebene nach oben.
- **„Anmeldung nicht möglich.“** Öffnen Sie den Planer über `https://`.
- **Nach der Anmeldung öffnet sich die alte Adresse.** Prüfen Sie `CURRICULR_SPA_URL` in `wp-config.php`.
- **Nach einem Update erscheint die alte Version.** Laden Sie die Seite neu und leeren Sie den Cache des Webservers.

Ein anderer Pfad erfordert einen eigenen Build. Ändern Sie dafür `repoName` in `vite.config.ts` und führen Sie `npm ci` und `npm run build` aus.
