// Fehler werden nur lokal und ohne Fehlermeldung/Stacktrace erfasst.
const ERR_KEY = KEY + '.fehler';
function fehlerLog(art, error) {
  try {
    const typen = ['Error', 'TypeError', 'ReferenceError', 'SyntaxError', 'RangeError', 'URIError', 'EvalError'];
    const typ = error && typen.includes(error.name) ? error.name : 'Fehler';
    const alt = JSON.parse(localStorage.getItem(ERR_KEY) || '[]');
    const eintraege = Array.isArray(alt) ? alt : [];
    eintraege.push({ zeit: new Date().toISOString(), art, typ });
    localStorage.setItem(ERR_KEY, JSON.stringify(eintraege.slice(-30)));
  } catch (e) { /* Das Protokoll darf die App nicht stören. */ }
}
function fehlerLesen() {
  try {
    const a = JSON.parse(localStorage.getItem(ERR_KEY) || '[]');
    return Array.isArray(a) ? a.filter(x => x && typeof x.zeit === 'string' && ['App-Fehler', 'Hintergrundfehler'].includes(x.art) && ['Error', 'TypeError', 'ReferenceError', 'SyntaxError', 'RangeError', 'URIError', 'EvalError', 'Fehler'].includes(x.typ)).slice(-30) : [];
  } catch (e) { return []; }
}
function fehlerAnzahl() { return fehlerLesen().length; }
function fehlerExport() {
  const rows = fehlerLesen();
  if (!rows.length) { toast('Keine Fehler gespeichert.'); return; }
  const text = ['CentPilot Beta – lokales Fehlerprotokoll', 'Nur Zeitpunkt und technische Fehlerart; keine Fehlermeldungen, Beträge oder Namen.', '', ...rows.map(x => new Date(x.zeit).toLocaleString('de-DE') + ' · ' + x.art + ' · ' + x.typ)].join('\\n');
  const url = URL.createObjectURL(new Blob([text + '\\n'], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = 'CentPilot-Fehlerprotokoll.txt'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Fehlerbericht lokal gespeichert. Nichts wurde gesendet.');
}
window.addEventListener('error', e => fehlerLog('App-Fehler', e.error));
window.addEventListener('unhandledrejection', e => fehlerLog('Hintergrundfehler', e.reason));
