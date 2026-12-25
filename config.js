// CentPilot Beta – zentrale Einstellungen. Nur diese Datei anpassen.
window.MP_BETA = {
  version: 'Beta 1.17 (Stand 25.12.2026, Live v0.19.0)',
  // Adresse, an die das Feedback-Formular die E-Mail vorbereitet. Leer lassen = Teilen-Menü am Handy, Text kopieren am PC.
  feedbackEmail: '',
  // Bis wann Tester Feedback geben sollen, z. B. '03.01.2027'. Erscheint überall gleich: Startseite, Feedback-Seite, App.
  // Leer lassen = es wird keine Frist angezeigt. Nach Ablauf verschwindet sie von selbst.
  feedbackBis: '03.01.2027',
  // Ende des Beta-Tests (für Hinweise auf der Startseite)
  betaEnd: '31.01.2027'
};
// Feedback-Frist als Text („Sonntag, 3. Januar“). Leer, wenn keine gültige gesetzt oder sie abgelaufen ist.
window.MP_BETA.frist = () => {
  const wert = window.MP_BETA.feedbackBis.trim(), m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(wert);
  const ende = m && new Date(+m[3], m[2] - 1, +m[1], 23, 59, 59);
  if (!m || ende.getDate() !== +m[1] || ende.getMonth() !== m[2] - 1) {
    if (wert) console.warn('config.js: feedbackBis ist kein gültiges Datum (TT.MM.JJJJ):', wert);
    return '';
  }
  if (ende < new Date()) return '';
  return ende.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }).replace('. ', '.\u00a0'); // Tag und Monat bleiben in einer Zeile
};
