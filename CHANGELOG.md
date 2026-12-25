# Änderungen

## Beta 1.18 – 25.12.2026 (Stand Live v0.19.0)
- Startseite: ein Startknopf statt zwei nebeneinander, am Handy über die ganze Breite. Der Weg zu den drei Aufgaben ist jetzt ein ruhiger Textlink darunter
- Startseite: ein Satz weniger vor dem Knopf. Die Bitte um Feedback steht weiter bei den Aufgaben
- Startseite am Handy (hochkant und quer): Die Vorschau zeigt nur die Zahl und die Ampel statt eines nachgebauten Handys mit Kaufcheck und Umsätzen
- Vorlesetext der Vorschau nennt dieselbe Zahl wie das Bild (116 statt 64 Euro)
- `index.html` lädt Stil und Einstellungen mit Versionsnummer, damit nach einem Update nichts Altes aus dem Zwischenspeicher kommt
- Klick-Test prüft den ersten Bildschirm auf iPhone SE und iPhone 13

## Beta 1.17 – 25.12.2026 (Stand Live v0.19.0)
- Feedback: ein Feld und ein Knopf statt 13 Fragen. Am Handy öffnet der Knopf das Teilen-Menü (z. B. WhatsApp), am PC wird der Text kopiert
- Bricht jemand das Teilen ab, bleibt der Text stehen und lässt sich stattdessen kopieren
- Die Version der Beta geht weiter automatisch mit und steht jetzt sichtbar unter dem Knopf
- Datenschutzhinweis steht vor dem Absenden direkt am Formular und nennt die mitgeschickte Version
- Der Knopf ist gesperrt, bis die Seite fertig geladen ist. Vorher konnte ein früher Tipp ihn bis zum Neuladen lahmlegen
- Neuer Test `tests/feedback-test.js`: ein Feld, ein Knopf, richtige Version. Er schlägt an, wenn die Version in `config.js` nicht zur App passt

## Beta 1.16 – 25.12.2026 (Stand Live v0.19.0)
- Startseite: drei Test-Aufgaben statt acht (Tagesbudget ansehen, Kaufcheck ausprobieren, eine Ausgabe eintragen), etwa 5 statt 15 Minuten
- Feedback-Frist Sonntag, 3. Januar 2027: ein Datum in `config.js` (`feedbackBis`), überall derselbe Text auf Startseite, Feedback-Seite und in der App. Ohne Datum oder nach Ablauf erscheint nichts
- Dauer des Feedbacks überall gleich: etwa 1 Minute (stand teils als 3 Minuten da)
- Startseite: zweiter Knopf oben führt zu den drei Aufgaben. Unter den Aufgaben steht, wo das Feedback in der App ist
- Fußzeile: „Beta-Ende“ statt „Beta-Test bis“, damit es nicht wie die Feedback-Frist klingt

## Beta 1.15 – 25.12.2026 (Stand Live v0.19.0)
- Willkommen: Wer ohne Häkchen auf einen Startknopf tippt, sieht jetzt direkt am Häkchen, was fehlt. Vorher passierte nichts
- Heute: Das Tagesbudget steht wieder zuerst. Der Beispieldaten-Hinweis und die Frage „Ruhig oder Alles“ stehen direkt darunter
- Feedback: Preisfrage um „Abo 2,99 € im Monat (ohne Bankabruf)“ und „Einmalig 49,99 €“ ergänzt
- Datenschutzhinweis nennt das lokale Fehlerprotokoll aus Beta 1.14
- Bauskript enthält das Fehlerprotokoll, damit es bei einem Neubau nicht verloren geht

## Beta 1.14 – 08.12.2026 (Stand Live v0.19.0)
- Fehler werden lokal gespeichert (max. 30): nur Zeitpunkt und technische Fehlerart, keine Meldungen, Stacktraces, Namen oder Beträge
- Unter Mehr → Daten lässt sich der Bericht manuell als Textdatei speichern; es wird nichts gesendet
- Browser-Test prüft Begrenzung, Datenschutz und Export


## Beta 1.13 – 07.12.2026 (Stand Live v0.19.0)
- Neues Design „Ruhige Klarheit“: Karten ohne Rahmen, größeres Tagesbudget mit Status-Wort, Filter als eine Zeile, markierter Tab unten, einheitliche Linien-Symbole statt Emojis, größere Tasten und Felder (≥ 48 px)
- Funktionen und gespeicherte Daten bleiben gleich

## Beta 1.12 – 07.12.2026 (Stand Live v0.18.0)
- Neu: Pilot meldet sich von selbst (📈 Prognose: Budget-Tempo, Töpfe, Engpass, Sparziel in Gefahr; 🔎 Auffällig: ungewöhnliche Ausgabe). Unter „Zu erledigen“ und im Pilot, neue Beispielfrage „Was sollte ich wissen?“
- Rechnet nur im Browser, nichts wird verschickt

## Beta 1.11 – 06.12.2026 (Stand Live v0.17.7)
- Neu: Mehr → „Mein Tarif“. Zeigt „Beta – alle Funktionen frei, ohne Kosten“. Keine Preise, keine Kaufknöpfe, nichts gesperrt
- Aus Live v0.17.6/0.17.7: Umsätze als CSV (Excel) exportieren, besser lesbare Ergebnis-Texte, Design-Feinschliff

## Beta 1.9 – 04.12.2026 (Stand Live v0.16.0)
- Eine Suche für alles: Suchfeld oben auf „Heute“ und 🔍 oben rechts (Buchungen, Abos, Notizen, Hilfe, Seiten)
- Aufgeräumt: „Mehr“ ohne doppelte Ausblick-Kachel, Monatsübersicht unter „Umsätze“, kompaktere Ansicht
- Symbole und Farben je Kategorie; bekannte Firmen als Buchstabe in Markenfarbe (in der Beta keine Logos aus dem Internet)
- Abos und Fixkosten werden aus den Umsätzen erkannt (auf dem Gerät, ohne KI)
- Wissen: eigene Notizen, offline durchsuchbar

## Beta 1.8.1 – 03.12.2026
- Ruhig-Modus: nur noch eine Taste „Alles anzeigen“ statt zwei gleicher Tasten

## Beta 1.8 – 03.12.2026
- Startseite anpassen wie am iPhone: Kacheln verschieben, größer oder kleiner machen, ausblenden
- Lange auf eine Kachel drücken oder unten „Startseite anpassen“ antippen
- Kleine Kacheln (7 Tage, Zu erledigen, Töpfe, Ziele) klappen per Tippen auf

## Beta 1.7.1 – 02.12.2026
- Wartungsseite mit strengem Datenschutz-Schutz (CSP), „Nochmal versuchen“ ohne Inline-Skript
- Automatische Prüfung auf GitHub: Datenschutz-Scan wieder grün, Schnell-Fix-Test ergänzt

## Beta 1.7 – 02.12.2026
- Betrag „1.200“ wird als 1.200 € erkannt (vorher 1,20 €)
- Ohne Fixkosten zeigt „Heute“ einen Hinweis statt „Alles gut“
- Angefangener Eintrag bleibt erhalten, wenn das Fenster versehentlich zugeht
- „Rückgängig“ nach dem Löschen
- Hinweis unter den grauen Start-Tasten
- Wartungsseite, falls die Seite einmal nicht erreichbar ist
- Datenschutz auf einen Blick unter Mehr → Daten

## Beta 1.6.1 – 02.12.2026
- „Zu erledigen“ zeigt dringende Punkte zuerst

## Beta 1.6 – 02.12.2026
- Neues Design nach ADHS-Regeln: „Heute“ mit 3 Kacheln (Zu erledigen, Ausblick, Abos), Rest unter „Mehr anzeigen“
- Zu erledigen zeigt die 3 wichtigsten Punkte, Rest ausklappbar
- Ausblick: Datum am tiefsten Punkt, Erklärung unter „Wie rechnet das?“
- Mehr: Kacheln zuerst, Beta-Feedback als eigene Kachel
- Lesbarkeit: Text mindestens 14 px, dunkleres Grün, Tippflächen mindestens 44 px

## Beta 1.5 – 02.12.2026
- Neuer Name: **CentPilot** (vorher MoneyPilot)
- Neues Logo: „C“ als Münzring mit Papierflieger (App-Symbol, Browser-Symbol, Kopfzeilen)
- Neue Adresse: https://centpilot-beta.github.io/Centpilot-beta/

## Beta 1.4 – 01.12.2026
- App auf Stand Live v0.10.0
- Neuer Tab „Ausblick“: Abbuchungen und Einnahmen der nächsten 30 Tage, geschätzter Kontostand, tiefster Stand
- Abos kündigen: Text wird erstellt, Versand über das eigene Mail-Programm; Hinweise für Netflix, Amazon, Disney+, Spotify; Nachfrage nach 7 Tagen
- Mehr als Kacheln, Import jetzt unter Mehr und in Umsätze
- Hilfe: durchsuchbare Fragen & Antworten, offline
- Beispieldaten mit geplantem Gehalt

## Beta 1.3 – 01.12.2026 (Nutzertest mit 5 neurodivergenten Perspektiven)
- Beispieldaten starten an einem festen Beispieltag (frühestens der 15.), nicht mehr „rot“ am Monatsanfang; Startseite zeigt denselben Wert
- Einmalige Frage „Ruhig oder Alles“, Ruhig-Taste zeigt an/aus
- „Pause“ statt „Stopp“, Warnung nur einmal, sanfteres Rot; Abzeichen unter dem Kaufcheck
- +-Fenster: nur Betrag und Name, Rest unter „Mehr Angaben“
- „Übrig“ statt „Saldo“, Töpfe als „noch X von Y“, ↓/↑ bei Beträgen, Einzahl/Mehrzahl korrekt
- Suche verzeiht einen Tippfehler, Hinweise-Filter erklärt sich, Einstellung „Beträge runden“
- Import-Anleitung in Schritten pro Bank, Zustimmungstext als kurze Punkte
- Feedback: 4 Kernfragen, Rest freiwillig aufklappbar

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
