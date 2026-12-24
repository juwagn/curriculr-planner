# Sichern, exportieren, drucken und löschen

## Sie brauchen

- Einen geöffneten Plan
- Einen sicheren Ablageort für Backups, zum Beispiel das Schulnetz
- Für Papier einen Drucker

## Wo der Plan liegt

Der Planer speichert jede Änderung in diesem Browser auf diesem Gerät. In der Kopfzeile steht dann **Gespeichert**.
Andere Geräte und andere Browser sehen den Plan nicht. Wer die Browserdaten löscht, löscht auch die Pläne.

## Backup anlegen

1. Öffnen Sie die drei Punkte rechts oben (**Weitere Optionen**).
2. Wählen Sie **JSON-Backup (.json)**. Der Browser lädt die Datei herunter.
3. Legen Sie die Datei an Ihrem Ablageort ab.

Das Backup enthält den ganzen Plan, auch Notizen, Vorlagen und Einstellungen des Schuljahres.

## Backup laden

1. Klicken Sie in der Kopfzeile auf den Plan-Namen. Auf der Startseite wählen Sie stattdessen **Neu**.
2. Klicken Sie auf **JSON-Backup laden** und wählen Sie die Datei.
3. Liegt der Plan schon auf dem Gerät, fragt der Planer nach. **Überschreiben** ersetzt ihn unwiderruflich.

So übertragen Sie einen Plan auch auf einen anderen Computer.

## Der Plan ist in zwei Tabs geöffnet

Arbeiten Sie am besten in nur einem Tab. Ändern Sie den Plan in zwei Tabs, passiert Folgendes:

- Ohne offene Änderungen lädt der Planer den neuen Stand und meldet das.
- Bei offenen Änderungen erscheint eine Warnleiste. Sie entscheiden, welcher Stand gilt.

1. Klicken Sie im Zweifel zuerst auf **JSON-Backup herunterladen**.
2. Wählen Sie **Stand aus dem anderen Tab laden** oder **Diesen Stand behalten**. Der jeweils andere Stand geht verloren.

Wurde der Plan im anderen Tab gelöscht, wählen Sie **Plan wieder speichern** oder **Plan schließen**.

## Kalenderdatei (ICS) exportieren

1. Öffnen Sie **Weitere Optionen**.
2. Wählen Sie **ICS-Datei (.ics)**.
3. Lesen Sie die Datei in Ihr Kalender-Programm ein.

Die Datei enthält alle Termine mit Kategorie, Ort, Bemerkung und Gruppen. Notizen zu Schulwochen sind nicht enthalten.

## Kalenderdatei (ICS) importieren

1. Öffnen Sie **Weitere Optionen → Einstellungen → Veröffentlichung & Export**.
2. Klicken Sie unter **Import** auf **ICS-Datei wählen**.
3. Prüfen Sie Anzahl und Hinweise. Bei Serienterminen nennen die Hinweise ausgelassene oder angepasste Einträge.
4. Setzen Sie für Termine aus dem Vorjahr den Haken bei **Auf aktuelles Schuljahr verschieben (Wochentag bleibt erhalten)**.
5. Klicken Sie auf die Schaltfläche mit der Anzahl, zum Beispiel **12 Termine übernehmen**.

Einen neuen Plan aus einer Kalenderdatei erstellen Sie auf der Startseite mit **Neu → Aus ICS-Datei importieren**.

## Excel-Datei für den Konverter

1. Öffnen Sie **Weitere Optionen**.
2. Wählen Sie **Excel-Konverter-Format (.xlsx)**.
3. Öffnen Sie den [Terminplan-Konverter](https://github.com/juwagn/curriculr-terminplan/tree/main/konverter) im Browser.
4. Ziehen Sie die Datei in das Feld unter **Excel importieren**.
5. Prüfen Sie die Termine und wählen Sie **ICS-Datei herunterladen**.

Der Planer liest keine Excel-Dateien ein. Nutzen Sie zum Sichern immer das JSON-Backup.

## Drucken oder als PDF speichern

1. Öffnen Sie **Weitere Optionen → PDF / Druck**.
2. Wählen Sie den Umfang: **Aktuelles Quartal** oder **Ganzes Schuljahr (Q1–4)**.
3. Wählen Sie **Hochformat (A4)** oder **Querformat (A4)**.
4. Klicken Sie auf **Drucken / Als PDF speichern**.
5. Wählen Sie im Druckfenster des Browsers den Drucker oder „Als PDF speichern“.

Schulname und Fußzeile tragen Sie vorher unter **Einstellungen → Darstellung & Druck** ein.

## Daten löschen

**Einen Plan löschen**

1. Klicken Sie in der Kopfzeile auf den Plan-Namen.
2. Klicken Sie beim Plan auf den Papierkorb und dann auf **Löschen**.

**Alles löschen, zum Beispiel an einem gemeinsam genutzten Computer**

1. Klicken Sie auf den Plan-Namen und dann auf **Alle lokalen Daten löschen**.
2. Laden Sie bei Bedarf die angebotenen Backups herunter.
3. Klicken Sie auf **Alle Daten löschen**.
4. Schließen Sie andere Tabs mit dem Planer und melden Sie sich bei IServ ab.

Heruntergeladene Dateien löschen Sie selbst im Download-Ordner. Pläne auf WordPress bleiben erhalten.
Mehr dazu steht in der [Beschreibung der Datenverarbeitung](../../DATENSCHUTZ.md).

## So prüfen Sie, ob es funktioniert

1. **Backup:** Die Datei `curriculr-backup-JJJJ-MM-TT.json` liegt an Ihrem Ablageort.
2. **Druck:** Die Vorschau zeigt alle Schulwochen und am Rand keinen abgeschnittenen Text.
3. **Löschen:** Nach **Alle Daten löschen** zeigt die Startseite „Noch keine Pläne auf diesem Gerät“.

## Häufige Probleme

- **„Ihre Änderungen sind nicht gespeichert.“** Laden Sie ein Backup herunter. Beheben Sie die genannte Ursache und wählen Sie **Erneut speichern**.
- **Der Speicher des Browsers ist voll.** Löschen Sie nicht mehr benötigte Pläne, nachdem Sie Backups angelegt haben.
- **Ein Plan lässt sich nicht lesen.** Wählen Sie in der Planliste **Rohdaten herunterladen**. Wenden Sie sich an die oder den Digitalisierungsbeauftragte/n.
- **„Der Plan lässt sich nicht anzeigen“.** Laden Sie die Seite neu. Hilft das nicht, wählen Sie **Zur Planauswahl**.
- **Im Ausdruck fehlt ein Termin.** Termine außerhalb des Schuljahres erscheinen nur bei **Ganzes Schuljahr (Q1–4)**.
- **Der Plan fehlt nach einem Gerätewechsel.** Laden Sie am neuen Gerät Ihr Backup oder den Stand von WordPress.
