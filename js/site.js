// Versionshinweis im Footer
{ const c = window.MP_BETA || {}; const v = document.getElementById('ver'); if (c.version) v.textContent = 'MoneyPilot ' + c.version + (c.betaEnd ? ' · Beta-Test bis ' + c.betaEnd : ''); }
