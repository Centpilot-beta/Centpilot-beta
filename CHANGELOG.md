# Änderungen

## Beta 1.2 – 01.12.2026
- App auf Stand der Live-Version v0.9.3
- Zurück-Taste oben links auf jeder Unterseite; als Homescreen-App vom linken Rand wischen = zurück
- Safari, Chrome (iPhone und Android): Wischen bzw. Android-Zurück führen über einen flachen Verlauf zurück zur Startseite
- Umsätze: Filter als feste Kästchen, kleinere Schrift, Hinweis unter dem Namen

## Beta 1.1 – 30.11.2026
- App auf Stand der Live-Version v0.9.2: Einnahmearten, regelmäßige Einnahmen, „Nächste Einnahme“ auf Heute, Startfehler-Schutz
- App wird jetzt mit `tools/build-app.mjs` aus der Live-App erzeugt (Server-Code und Browser-Spracherkennung werden dabei entfernt)
- Teilnahmebedingungen (`bedingungen.html`) und Zustimmung beim ersten Start, auch für bisherige Tester
- Start wahlweise mit Beispieldaten oder mit eigenem Kontostand; Hinweis auf „Heute“, solange Beispieldaten aktiv sind
- Einmalige Feedback-Erinnerung nach 7 Tagen (verschiebbar)
- Startseite, Datenschutz und Impressum an eigene Daten angepasst

## Beta 1.0 – 30.11.2026
- Content-Security-Policy und `no-referrer` auf allen Seiten: Verbindungen zu fremden Servern sind technisch blockiert
- Gesamter Code für Bankabruf und Gerätesync entfernt (nicht nur ausgeschaltet)
- Browser-Spracherkennung entfernt (Chrome schickt Audio an Google); Diktieren über die Handy-Tastatur bleibt möglich
- Inline-Skripte in eigene Dateien verschoben (`js/`)
- Automatische Prüfungen: Rechenkern, Datenschutz-Scan, Klick-Test im Browser, GitHub Actions
- 404-Seite, Doku zu Datenschutz-Technik

## Beta 0.9 – 30.11.2026
- Erste öffentliche Beta: Startseite mit Test-Aufgaben, App mit Beispieldaten, Feedback-Formular, Impressum, Datenschutzerklärung
- Basis: MoneyPilot v0.8.1
