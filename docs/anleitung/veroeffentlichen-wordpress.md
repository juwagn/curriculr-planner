# Plan mit WordPress teilen und veröffentlichen

Mit dieser Verbindung arbeiten mehrere Personen am selben Plan. Außerdem stellt WordPress Kalender-Links bereit.

## Sie brauchen

- WordPress Ihrer Schule mit dem Plugin [Curricu:lr Terminplan](https://github.com/juwagn/curriculr-terminplan)
- Eine eingerichtete Anmeldung über IServ. Darum kümmert sich die oder der Digitalisierungsbeauftragte.
- Ihr IServ-Konto mit einer Gruppe, die für den Planer freigegeben ist
- Die Adresse Ihrer Website. Sie beginnt mit `https://`.
- Einen geöffneten Plan

## Vor dem ersten Senden

- Senden Sie nur Inhalte, die alle Berechtigten sehen dürfen.
- Schreiben Sie nichts Vertrauliches in Titel, Ort oder Notizen.
- Wer einen Kalender-Link kennt, kann ihn ohne Anmeldung nutzen.

## Verbinden

1. Klicken Sie in der Kopfzeile auf **Nicht verbunden**. Die Einstellungen öffnen sich bei **Veröffentlichung & Export**.
2. Setzen Sie den Haken bei **WordPress-Synchronisation aktivieren**.
3. Tragen Sie die **WordPress-Adresse** ein.
4. Klicken Sie auf **Mit IServ anmelden** und melden Sie sich an. Bleiben Sie dabei im selben Browser-Tab.
5. Öffnen Sie wieder **Einstellungen → Veröffentlichung & Export**.
6. Klicken Sie auf **Verbindung testen**. Es erscheint „Verbunden“ mit der Version des Plugins.

## Plan senden

1. Klicken Sie in der Kopfzeile auf **Veröffentlichen**.
2. Wählen Sie die Stufe. Ohne Auswahl bleibt sie unverändert.
3. Klicken Sie auf **Jetzt veröffentlichen →**.

Die Stufen heißen **Entwurf**, **Intern** und **Öffentlich**. Ein neuer Plan beginnt als **Entwurf**.
Sie können die Stufe um einen Schritt anheben oder beliebig zurückstufen.

Die Stufe ist nur eine Kennzeichnung. Für jeden gesendeten Plan gilt:

- Alle Berechtigten sehen im Planer jeden gesendeten Stand.
- Wer einen Kalender-Link hat, erhält die gesendeten Termine.
- Der Plan kann auf der Schulwebsite erscheinen.
- Notizen und Orte werden mitgesendet.

Der Planer sendet nichts von selbst. Veröffentlichen Sie nach Änderungen erneut.

## Kalender-Links einrichten

1. Öffnen Sie **Einstellungen → Veröffentlichung & Export**, Abschnitt **Kalender einrichten**.
2. Setzen Sie Haken bei Gruppen, die einen eigenen Kalender erhalten. Möglich sind höchstens sieben.
3. Klicken Sie auf **Kalender einrichten →**.
4. Kopieren Sie den gewünschten Link mit **Kopieren**. Fehlt der Link noch, veröffentlichen Sie den Plan zuerst.
5. Geben Sie den Link „Alle Termine“ nur an Personen weiter, die alle Termine sehen dürfen. Gruppen erhalten nur den Link ihrer Gruppe.

Nutzen Sie Links für Gruppen erst ab Version 5.0.0 des Plugins.

**Links erneuern**

Ist ein Link in falsche Hände geraten, erneuert die WordPress-Administration alle Links des Schuljahres. Die Schritte beschreibt [Kalender-Links erneuern](https://github.com/juwagn/curriculr-terminplan/blob/main/docs/anleitung/kalender-links-erneuern.md).
Senden Sie danach den Plan erneut und klicken Sie auf **Kalender einrichten →**. Erst dann zeigt der Planer die neuen Links.

Die Einrichtung in IServ und auf dem Smartphone beschreibt die [Anleitung zum Kalender-Abo](../kalender-abo-anleitung.md).

## Gemeinsam am Plan arbeiten

**Plan auf einem anderen Gerät öffnen**

1. Wählen Sie auf der Startseite **WordPress**. In einem offenen Plan klicken Sie auf den Plan-Namen.
2. Melden Sie sich mit IServ an.
3. Klicken Sie beim gewünschten Plan auf **Laden**.

**Jemand hat eine neue Version gespeichert**

Unter der Kopfzeile erscheint ein Hinweis mit Name und Version. Klicken Sie auf **Jetzt aktualisieren**.

**Es gibt zwei verschiedene Stände**

Der Dialog **WordPress hat eine neuere Version** nennt Person und Zeitpunkt.

| Auswahl | Folge |
|---|---|
| **Server-Stand laden** | Ersetzt den Plan auf Ihrem Gerät. Nicht gesendete Änderungen gehen verloren. |
| **Meinen Stand behalten** | Ersetzt den Plan auf WordPress durch Ihren Stand. |

Sprechen Sie sich vorher ab. **Backup des lokalen Plans herunterladen** sichert Ihren Stand.

**Der Plan wurde auf WordPress gelöscht**

Ihr Plan auf dem Gerät bleibt erhalten.

- **Neu anlegen** sendet ihn erneut als Entwurf. Richten Sie danach die Kalender neu ein.
- **Verknüpfung lösen** behält den Plan nur auf Ihrem Gerät.

## Abmelden

Klicken Sie in der Kopfzeile neben Ihrem Namen auf **Abmelden**. Das Schließen des Tabs beendet die Anmeldung im Planer ebenfalls.
Melden Sie sich an gemeinsam genutzten Computern zusätzlich bei IServ ab.

## Ohne Anmeldung über IServ

1. Laden Sie ein **JSON-Backup (.json)** herunter.
2. Öffnen Sie in WordPress **Einstellungen → Schul-Terminplan → Schuljahre**.
3. Laden Sie die Datei in der Karte des Schuljahres hoch.

Dafür brauchen Sie Zugang zur WordPress-Administration.

## So prüfen Sie, ob es funktioniert

1. Nach dem Senden erscheint „Plan an WordPress gesendet.“
2. Die Kopfzeile zeigt die Stufe und die Version, zum Beispiel **Öffentlich · v3**.
3. Ein Klick auf die Stufe zeigt, wer zuletzt gespeichert hat.

## Häufige Probleme

- **„Zuerst WordPress-Adresse eintragen.“** Tragen Sie die Adresse mit `https://` ein.
- **„Anmeldung fehlgeschlagen.“** Prüfen Sie die Adresse genau, auch mit oder ohne „www.“.
- **„Die WordPress-Adresse hat sich geändert.“** Melden Sie sich an der neuen Adresse an.
- **„Diese Anmeldung wurde nicht in diesem Tab begonnen.“** Wählen Sie **Mit IServ anmelden** erneut und bleiben Sie im selben Tab.
- **„Ihre Sitzung ist abgelaufen oder ungültig.“** Melden Sie sich erneut an. Ihr Plan auf dem Gerät bleibt erhalten.
- **„Sie haben keine Berechtigung für die Pläne auf WordPress.“** Ihr Konto braucht eine freigegebene Gruppe. Fragen Sie die Schulleitung.
- **„Unter dieser Adresse antwortet das Terminplan-Plugin nicht.“** Prüfen Sie die Adresse. Fragen Sie, ob das Plugin aktiv ist.
- **„WordPress hat den Plan nicht angenommen.“** Die Meldung nennt die betroffenen Termine oder Schuljahresdaten. Berichtigen Sie diese und veröffentlichen Sie erneut.
- **„Die Kalender-Links haben sich geändert.“** Klicken Sie erneut auf **Kalender einrichten →** und geben Sie die neuen Links weiter.
- **Die Website zeigt den alten Stand.** Haben Sie erneut veröffentlicht? Lassen Sie sonst den Seiten-Cache leeren.
- **Der abonnierte Kalender ist noch alt.** Kalender-Programme holen neue Termine nur in Abständen. Warten Sie mindestens eine Stunde.
