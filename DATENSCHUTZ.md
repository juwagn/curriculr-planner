# Datenschutz – Curricu:lr Planer

Diese Beschreibung erläutert die technische Datenverarbeitung des Planers.
Verantwortlich für den Einsatz und das Datenschutzkonzept ist die jeweilige Schule.
Die Beschreibung ersetzt nicht die Datenschutzerklärung der Schule.

## Datenklasse und Zweck

Der Planer verarbeitet **Datenklasse 1**: Termine, Gruppen sowie Namen oder Kürzel von Lehrkräften.
Er dient dem Erstellen und Veröffentlichen des Jahresterminplans.
Schülerdaten, Noten, Gesundheits- und Beratungsdaten sind für den Planer nicht vorgesehen. Tragen Sie solche Daten nicht ein.

Curricu:lr betreibt keine Server. Der Planer läuft im Browser. Er nutzt keine Analyse-Dienste, kein Tracking und keine externen Schriften.

## Welche Daten wo liegen

| Daten | Ort | Dauer |
|---|---|---|
| Pläne mit Terminen, Notizen, Kategorien, Gruppen, Vorlagen, Schulname und Schulinfos | `localStorage` dieses Browsers | Bis Sie den Plan oder die Browserdaten löschen |
| WordPress-Adresse, Verknüpfungen, zuletzt bekannte Version, Kalender-Links | `localStorage` dieses Browsers | Bis Sie den Plan oder alle lokalen Daten löschen |
| Ansicht und Zeilenhöhe | `localStorage` dieses Browsers | Bis Sie alle lokalen Daten löschen |
| Anmeldung: App-Token, Ablaufzeit, WordPress-Adresse der Anmeldung, IServ-Kennung, Anzeigename, freigegebene Gruppen | `sessionStorage` dieses Tabs | Bis zum Abmelden, Ablauf oder Schließen des Tabs |
| Einmaliger Prüfwert und WordPress-Adresse der laufenden Anmeldung | `sessionStorage` dieses Tabs | Bis zum Abschluss der Anmeldung oder Schließen des Tabs |
| Heruntergeladene Dateien (JSON, ICS, Excel, PDF) | Download-Ordner oder gewählter Ablageort | Bis Sie die Dateien löschen |

Wer Zugang zum selben Browser-Profil hat, kann die lokalen Pläne öffnen.
Nutzen Sie an gemeinsam genutzten Computern ein eigenes Benutzerkonto oder löschen Sie die Daten nach der Arbeit.

## WordPress der eigenen Schule

Die Verbindung ist freiwillig. Ohne sie sendet der Planer keine Pläne.

- **Anmeldung:** Der Browser wechselt zu WordPress und IServ. IServ übermittelt Kennung, Anzeigename und Gruppen an WordPress. Passwörter erhält der Planer nicht.
- **Veröffentlichen:** Der ganze Plan geht an das WordPress Ihrer Schule, einschließlich aller Bemerkungen und Notizen.
- **Versionen:** WordPress speichert je Version IServ-Kennung, Name und Zeitpunkt. Je Schuljahr bleiben höchstens 50 Versionen erhalten.
- **Gemeinsames Arbeiten:** Bei bestehender Anmeldung fragt der Planer jede Minute nach der neuesten Version. Er zeigt an, wer sie gespeichert hat.
- **Kalender-Links:** Wer einen Kalender-Link kennt, kann ihn ohne Anmeldung nutzen. Abonnierte Kalender erzeugen Kopien bei den Empfängern.

Senden Sie nur Inhalte, die alle Berechtigten sehen dürfen. Schreiben Sie nichts Vertrauliches in Titel, Ort oder Notizen.

Ort, Betrieb und Sicherungen von WordPress legt die Schule fest.
Die Verarbeitung dort beschreibt die [Datenschutzbeschreibung des Plugins](https://github.com/juwagn/curriculr-terminplan/blob/main/DATENSCHUTZ.md).

## Verbindungen nach außen

| Empfänger | Anlass | Übertragene Daten |
|---|---|---|
| GitHub Pages (GitHub/Microsoft, USA) | Laden der Oberfläche | IP-Adresse und übliche Verbindungsdaten, keine Plandaten |
| OpenHolidays (`openholidaysapi.org`) | Nur beim Klick auf **Ferien & Feiertage abrufen** | IP-Adresse, übliche Verbindungsdaten, Bundesland und Zeitraum |
| WordPress und IServ der Schule | Nur nach dem Einrichten der Verbindung | Anmeldung und Plandaten wie oben beschrieben |

Beim Laden der Oberfläche gelangt die IP-Adresse in ein Drittland. Schulen können den Planer stattdessen auf eigener Infrastruktur [selbst bereitstellen](docs/anleitung/selbst-bereitstellen.md).
Links zu GitHub, etwa zu Anleitungen, öffnen sich nur auf Klick.

## Daten löschen

**Einen Plan auf diesem Gerät löschen**

1. Klicken Sie in der Kopfzeile auf den Plan-Namen.
2. Klicken Sie beim Plan auf den Papierkorb und dann auf **Löschen**. Das entfernt auch Verknüpfung und Kalender-Links dieses Plans.

**Alles auf diesem Gerät löschen**

1. Klicken Sie auf den Plan-Namen oder öffnen Sie die Startseite.
2. Wählen Sie **Alle lokalen Daten löschen** und bestätigen Sie mit **Alle Daten löschen**.
3. Schließen Sie andere Tabs mit dem Planer und melden Sie sich bei IServ ab.
4. Löschen Sie heruntergeladene Dateien im Download-Ordner.

**Daten auf WordPress löschen**

Das übernimmt die Administration Ihrer Schule. Das Löschen im Planer entfernt keine Daten auf WordPress.
Heruntergeladene Dateien und abonnierte Kalender bei anderen Personen löscht der Planer nicht.

## Entwicklung mit KI

Planer und WordPress-Plugin entstehen mit KI-gestützter Softwareentwicklung.
Vor dem Einsatz mit personenbezogenen Daten sind Tests, übliche Sorgfalt und eine datenschutzrechtliche Bewertung nötig.

Sicherheitsfragen melden Sie bitte wie in [SECURITY.md](SECURITY.md) beschrieben.
Curricu:lr ist ein ehrenamtliches Open-Source-Projekt ohne Supportvertrag.
