// Versionshinweis im Footer und Feedback-Frist (Datum steht nur in config.js)
{
  const c = window.MP_BETA || {}, v = document.getElementById('ver'), bis = c.frist ? c.frist() : '';
  if (v && c.version) v.textContent = 'CentPilot ' + c.version + (c.betaEnd ? ' · Beta-Ende: ' + c.betaEnd : '');
  if (bis) document.querySelectorAll('[data-frist]').forEach(e => { e.textContent = `Feedback bitte bis ${bis}.`; e.hidden = false; });
}
