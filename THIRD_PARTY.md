# Fremde Bestandteile

Curricu:lr Planer steht unter der MPL 2.0. Diese Bestandteile haben eigene Lizenzen:

| Bestandteil | Verwendung | Lizenz | Lizenztext |
|---|---|---|---|
| [Inter](https://github.com/rsms/inter) (Paket `@fontsource/inter`) | Schrift in `src/fonts/` | SIL Open Font License 1.1 | `src/fonts/inter-OFL-1.1.txt` |
| [Lucide](https://lucide.dev) (Paket `lucide-react`) | Symbole der Oberfläche | ISC, Teile aus Feather unter MIT | `public/third-party-licenses.txt` |
| Weitere npm-Pakete | Programmbibliotheken der ausgelieferten Anwendung | je Paket | `public/third-party-licenses.txt` |

Die Datei `public/third-party-licenses.txt` wird mit der Anwendung ausgeliefert. Der Info-Dialog verlinkt sie.
Bei geänderten Paketen erzeugt `node scripts/third-party-licenses.mjs` sie neu.

## Externer Dienst

Ferien und Feiertage stammen auf Wunsch aus der [OpenHolidays API](https://www.openholidaysapi.org).
Der Dienst ist nicht Teil der Anwendung. Für ihn und seine Daten gelten die Bedingungen des Anbieters.
