// Feedback: ein Feld, ein Knopf. Baut nur den Text zusammen, speichert und sendet nichts selbst.
// Die Version kommt aus config.js und geht immer mit, damit klar ist, welchen Stand der Tester gesehen hat.
{
  const cfg = window.MP_BETA || {};
  const $ = s => document.querySelector(s);
  const VERSION = cfg.version || 'unbekannt';
  const EMPFAENGER = cfg.feedbackEmail || 'die Person, die dich zum Test eingeladen hat';
  const frist = cfg.frist ? cfg.frist() : '', bis = frist ? ` bis ${frist}` : ''; // Datum steht nur in config.js
  // Handy: Teilen-Menü (WhatsApp, E-Mail …). Am PC ist Kopieren der kürzere Weg.
  const kannTeilen = !cfg.feedbackEmail && !!navigator.share && matchMedia('(pointer: coarse)').matches;
  let text = '';

  $('#fbVer').textContent = VERSION;
  if (!kannTeilen && !cfg.feedbackEmail) $('#send').textContent = 'Feedback kopieren';
  $('#fbWeg').textContent = cfg.feedbackEmail ? `Dein Mailprogramm öffnet sich mit dem fertigen Text an ${EMPFAENGER}.`
    : kannTeilen ? `Dein Handy fragt dann, womit du es schicken willst, z. B. WhatsApp. Schick es an ${EMPFAENGER}.`
      : `Der Text wird kopiert. Schick ihn an ${EMPFAENGER}, z. B. per WhatsApp oder E-Mail.`;

  function hinweis(t) { const h = $('#fbHint'); h.textContent = t || ''; h.hidden = !t; }
  const fristZeile = an => { $('[data-frist]').hidden = !(an && frist); }; // nach dem Absenden steht die Frist im Text
  function fertig(titel, info) {
    $('#doneTitle').textContent = titel; $('#sendInfo').textContent = info; $('#out').textContent = text;
    $('#fb').hidden = true; $('#done').hidden = false; fristZeile(false); window.scrollTo(0, 0); $('#doneTitle').focus({ preventScroll: true });
  }
  async function kopieren() {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* älterer Browser: Text markieren */ }
    const r = document.createRange(); r.selectNodeContents($('#out'));
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    return !!(document.execCommand && document.execCommand('copy'));
  }
  // Liest das Feld jedes Mal neu, damit nach einer Änderung nie der alte Text rausgeht
  function textBauen() {
    const eingabe = $('#fbText').value.trim();
    if (!eingabe) { hinweis('Schreib kurz etwas ins Feld. Ein Stichwort reicht.'); $('#fbText').focus(); return false; }
    hinweis('');
    text = `CentPilot Beta-Feedback\nVersion: ${VERSION}\n\n${eingabe}`;
    return true;
  }
  // Kopiert und sagt ehrlich, ob es geklappt hat. Ein späterer Erfolg ersetzt die Fehlermeldung.
  async function kopierenMitAnsage() {
    const ok = await kopieren();
    $('#sendInfo').textContent = ok
      ? `Dein Text ist kopiert. Füg ihn jetzt in WhatsApp oder eine E-Mail ein und schick ihn${bis} an ${EMPFAENGER}.`
      : `Kopieren hat nicht geklappt. Markiere den Text unten und schick ihn${bis} an ${EMPFAENGER}.`;
    return ok;
  }
  async function kopierWeg() { fertig('Fast fertig', ''); await kopierenMitAnsage(); }

  $('#fb').addEventListener('submit', async e => {
    e.preventDefault();
    if (!textBauen()) return;
    if (cfg.feedbackEmail) {
      location.href = `mailto:${encodeURIComponent(cfg.feedbackEmail)}?subject=${encodeURIComponent('CentPilot Beta-Feedback')}&body=${encodeURIComponent(text)}`;
      fertig('Danke!', `Schick die E-Mail noch${bis} ab. Hat sich kein Mailprogramm geöffnet? Dann kopiere den Text und schick ihn an ${EMPFAENGER}.`);
      return;
    }
    if (!kannTeilen) { await kopierWeg(); return; }
    try {
      await navigator.share({ title: 'CentPilot Beta-Feedback', text });
      fertig('Danke!', `Hast du die Nachricht abgeschickt? Dann bist du fertig. Falls nicht: Kopiere den Text und schick ihn${bis} ab.`);
    } catch (err) {
      // Abgebrochen, oder ein früheres Teilen-Menü hängt noch (InvalidStateError): im Formular bleiben, Kopieren anbieten
      if (err && (err.name === 'AbortError' || err.name === 'InvalidStateError')) { hinweis('Noch nicht abgeschickt. Dein Text ist noch da.'); $('#copyInstead').hidden = false; }
      else await kopierWeg();
    }
  });
  $('#copyInstead').addEventListener('click', () => { if (textBauen()) kopierWeg(); });
  $('#copy').addEventListener('click', async () => {
    if (!(await kopierenMitAnsage())) return;
    $('#copy').textContent = 'Kopiert ✓'; setTimeout(() => { $('#copy').textContent = 'Text kopieren'; }, 2500);
  });
  $('#back').addEventListener('click', () => { $('#done').hidden = true; $('#fb').hidden = false; fristZeile(true); $('#fbText').focus(); });
  $('#send').disabled = false; // im HTML gesperrt: Ein Tipp vor dem Laden des Skripts würde sonst ins Leere gehen
}
