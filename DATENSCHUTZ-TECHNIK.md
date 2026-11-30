# Datenschutz – technische Umsetzung der Beta

Stand: 30.11.2026. Ergänzt die [Datenschutzerklärung](datenschutz.html). Keine Rechtsberatung.

## Datenfluss
| Was | Wo gespeichert | Wer sieht es |
| --- | --- | --- |
| Eingaben in der App (Beträge, Kategorien, Notizen) | localStorage im Browser des Testers | nur der Tester |
| Programmdateien für Offline-Start | Cache des Service Workers im Browser | nur der Tester |
| Seitenaufruf (IP-Adresse, Zeit, Browser) | Server-Logs von GitHub Pages | GitHub, nicht der Betreiber |
| Feedback | erst, wenn der Tester den Text selbst verschickt | Empfänger der Nachricht |

## Technische Sperren
- **Content-Security-Policy** auf jeder HTML-Seite: Skripte, Styles, Bilder, Schriften und Verbindungen nur von der eigenen Adresse (`'self'`). Inline-Skripte sind verboten, Formulare können nirgendwohin senden (`form-action 'none'`).
- **Referrer-Policy `no-referrer`**: Beim Klick auf externe Links wird nicht übertragen, von welcher Seite man kommt.
- **`noindex`**: Seiten sollen nicht in Suchmaschinen erscheinen.
- **Kein Code für Netzwerkzugriffe** außer dem Service Worker, der nur eigene Dateien lädt.

## Automatische Prüfung (tests/privacy-scan.js)
Bricht ab, wenn im ausgelieferten Code eines davon auftaucht: externe Adressen (außer erlaubten Text-Links), Supabase- oder Bank-Schnittstellen, API-Schlüssel/JWT, `fetch`/`XMLHttpRequest`/`WebSocket`/`sendBeacon`, Spracherkennung, Tracking-Dienste, echte IBANs, fehlende CSP, Inline-Skripte.

Der Klick-Test (tests/e2e.js) prüft zusätzlich im echten Browser: null Anfragen an fremde Server, keine Cookies, nur ein Speicher-Schlüssel, kein Passwort-Feld.
