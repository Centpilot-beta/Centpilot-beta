# MoneyPilot – Beta

Geld-Überblick für Menschen, denen Haushaltsbücher zu kompliziert sind. Diese Beta zeigt die Bedienung mit **erfundenen Beispieldaten**.

**Live:** https://mrtdog1919.github.io/moneypilot-beta/

## Grundsätze
- **Keine Verbindungen nach außen.** Kein Server, kein Bankabruf, kein Gerätesync, keine Cookies, kein Tracking, keine fremden Schriften oder Skripte. Technisch erzwungen durch eine Content-Security-Policy auf jeder Seite (`connect-src 'self'`).
- **Daten bleiben auf dem Gerät** (localStorage `moneypilot.public-beta.v1`).
- **Keine echten Daten im Code.** Wird bei jedem Upload automatisch geprüft.

Details: [DATENSCHUTZ-TECHNIK.md](DATENSCHUTZ-TECHNIK.md)

## Aufbau
| Pfad | Inhalt |
| --- | --- |
| `index.html` | Startseite mit Test-Aufgaben |
| `app/` | Die Beta-App (PWA, offline-fähig). `core.js` = Rechenkern, `app.js` = Oberfläche |
| `feedback.html`, `js/feedback.js` | Feedback-Formular, baut nur Text/E-Mail zusammen |
| `impressum.html`, `datenschutz.html` | Rechtstexte |
| `config.js` | Version, Feedback-Adresse, Beta-Ende |
| `tests/` | Rechenkern-Tests, Datenschutz-Scan, Klick-Test im Browser |

## Prüfen
```
node tests/unit.test.js      # Rechenkern
node tests/privacy-scan.js   # keine externen Adressen, Tokens, Tracking
npm install && npx playwright install chromium && node tests/e2e.js   # Klick-Test (iPhone-Ansicht)
```
Die gleichen Prüfungen laufen bei jedem Upload automatisch (GitHub Actions, „Prüfungen“).

## Lokal starten
`python3 -m http.server 8000`, dann http://localhost:8000 öffnen.

## Veröffentlichen
GitHub Pages, Branch `main`, Ordner `/ (root)`. Nach Änderungen an App-Dateien die Version in `app/sw.js` erhöhen, damit installierte Apps aktualisieren.

© 2026 MoneyPilot. Alle Rechte vorbehalten.
