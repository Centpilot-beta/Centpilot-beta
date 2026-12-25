# CentPilot – Beta

Geld-Überblick für Menschen, denen Haushaltsbücher zu kompliziert sind. Testen mit **erfundenen Beispieldaten** oder mit dem eigenen Kontostand, alles nur im Browser.

**Live:** https://centpilot-beta.github.io/Centpilot-beta/

## Grundsätze
- **Keine Verbindungen nach außen.** Kein Server, kein Bankabruf, kein Gerätesync, keine Cookies, kein Tracking, keine fremden Schriften oder Skripte. Technisch erzwungen durch eine Content-Security-Policy auf jeder Seite (`connect-src 'self'`).
- **Daten bleiben auf dem Gerät** (localStorage `moneypilot.public-beta.v1`).
- **Keine echten Daten im Code.** Wird bei jedem Upload automatisch geprüft.

Details: [DATENSCHUTZ-TECHNIK.md](DATENSCHUTZ-TECHNIK.md)

## Aufbau
| Pfad | Inhalt |
| --- | --- |
| `index.html` | Startseite mit drei Test-Aufgaben |
| `app/` | Die Beta-App (PWA, offline-fähig). `core.js` = Rechenkern, `app.js` = Oberfläche |
| `feedback.html`, `js/feedback.js` | Feedback: ein Feld, ein Knopf. Baut nur Text zusammen, der Tester schickt ihn selbst |
| `impressum.html`, `datenschutz.html` | Rechtstexte |
| `bedingungen.html` | Teilnahmebedingungen (Zustimmung beim ersten Start) |
| `tools/build-app.mjs` | Erzeugt `app/app.js`, `core.js`, `app.css` aus der Live-App |
| `config.js` | Version, Feedback-Adresse, Feedback-Frist, Beta-Ende |
| `tests/` | Rechenkern-Tests, Datenschutz-Scan, Klick-Test im Browser |

## Prüfen
```
node tests/unit.test.js      # Rechenkern
node tests/privacy-scan.js   # keine externen Adressen, Tokens, Tracking
npm install && npx playwright install chromium && node tests/e2e.js   # Klick-Test (iPhone-Ansicht)
node tests/nav-test.js http://localhost:8000/app/   # Zurück-Taste, Wischen, Umsätze-Layout (Server muss laufen)
node tests/ux-test.js http://localhost:8000/app/    # Punkte aus dem Nutzertest (Server muss laufen)
node tests/feedback-test.js http://localhost:8000/  # Feedback: ein Feld, ein Knopf, richtige Version (Server muss laufen)
```
Die gleichen Prüfungen laufen bei jedem Upload automatisch (GitHub Actions, „Prüfungen“).

## App aktualisieren (neue Live-Version)
1. Live-Repo `Toms-DIGITAL-SYSTEMS` daneben auschecken.
2. `node tools/build-app.mjs ../toms-digital-systems` (bricht ab, wenn ein Patch nicht mehr passt).
3. Version in `config.js` und `app/sw.js` erhöhen, `?v=` in `index.html`, `app/index.html` und `feedback.html` anpassen.
4. Alle Prüfungen laufen lassen.

## Lokal starten
`python3 -m http.server 8000`, dann http://localhost:8000 öffnen.

## Veröffentlichen
GitHub Pages, Branch `main`, Ordner `/ (root)`. Nach Änderungen an App-Dateien die Version in `app/sw.js` erhöhen, damit installierte Apps aktualisieren.

© 2026 CentPilot. Alle Rechte vorbehalten.
