// Feedback-Formular: baut nur Text/E-Mail zusammen, speichert und sendet nichts selbst.
{
  const cfg = window.MP_BETA || {};
  const $ = s => document.querySelector(s);
  $('#nps').innerHTML = Array.from({ length: 11 }, (_, i) => `<label><input type="radio" name="nps" value="${i}">${i}</label>`).join('');
  const LABELS = { verstaendlich: 'Tagesbudget verstanden', gesamt: 'Gesamteindruck (1-5)', nuetzlich: 'Am nützlichsten', verwirrend: 'Unklar/genervt/klappte nicht', fehler: 'Fehler', fehlt: 'Fehlt noch', nutzen: 'Mit echten Daten nutzen', bankabruf: 'Bankabruf wichtig', preis: 'Preis', nps: 'Weiterempfehlen (0-10)', ueberblick: 'Überblick schwer', geraet: 'Gerät', sonst: 'Sonstiges' };
  const bis = cfg.frist && cfg.frist() ? ` bis ${cfg.frist()}` : '';
  const fristZeile = an => { $('[data-frist]').hidden = !(an && bis); }; // nach dem Absenden steht die Frist im Text
  let text = '';
  $('#fb').addEventListener('submit', e => {
    e.preventDefault();
    const d = new FormData(e.target);
    const lines = Object.keys(LABELS).map(k => { const v = String(d.get(k) || '').trim(); return v ? `${LABELS[k]}: ${v}` : null; }).filter(Boolean);
    if (!lines.length) { alertBox(); return; }
    text = `CentPilot Beta-Feedback\nVersion: ${cfg.version || '-'}\n\n` + lines.join('\n');
    $('#out').textContent = text;
    const mail = $('#mail');
    if (cfg.feedbackEmail) {
      mail.hidden = false;
      mail.href = `mailto:${encodeURIComponent(cfg.feedbackEmail)}?subject=${encodeURIComponent('CentPilot Beta-Feedback')}&body=${encodeURIComponent(text)}`;
      $('#sendInfo').textContent = `Tippe auf „Per E-Mail senden“. Dein Mailprogramm öffnet sich mit dem fertigen Text an ${cfg.feedbackEmail}.${bis && ` Bitte schick ihn${bis} ab.`} Klappt das nicht, kopiere den Text und schick ihn an diese Adresse.`;
    } else {
      $('#sendInfo').textContent = 'Kopiere den Text und schick ihn' + bis + ' an die Person, die dich zum Test eingeladen hat (z. B. per WhatsApp oder E-Mail).';
    }
    e.target.hidden = true; $('#done').hidden = false; fristZeile(false); window.scrollTo(0, 0);
  });
  function alertBox() { const b = document.querySelector('#fb .btn'); b.textContent = 'Bitte mindestens eine Frage beantworten'; setTimeout(() => { b.textContent = 'Feedback fertigstellen'; }, 2500); }
  $('#copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const r = document.createRange(); r.selectNodeContents($('#out')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand && document.execCommand('copy'); }
    $('#copied').hidden = false; setTimeout(() => { $('#copied').hidden = true; }, 2500);
  });
  $('#back').addEventListener('click', () => { $('#fb').hidden = false; $('#done').hidden = true; fristZeile(true); });
}
