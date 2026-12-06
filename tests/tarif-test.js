// Beta: Seite „Mein Tarif“ (Monetarisierung vorbereitet, in der Beta alles aus).
// node tests/tarif-test.js http://localhost:8000/app/
// Prüft: Eintrag unter Mehr, Status „Beta – alles frei“, KEINE Preise, KEIN Vorschau-Schalter, KEINE Kaufknöpfe,
// nichts gesperrt (zweites Sparziel, CSV-Export), Daten unverändert, keine fremden Aufrufe, keine Konsolenfehler.
const { chromium, devices } = require('playwright');
const url = process.argv[2] || 'http://localhost:8000/app/';
const KEY = 'moneypilot.public-beta.v1';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok    ' : 'FEHLER') + ' ' + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone SE'], serviceWorkers: 'block' });
  const fremd = [];
  await ctx.route(/^https?:\/\/(?!localhost)/, r => { fremd.push(r.request().url()); r.abort(); });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(url); await p.waitForTimeout(300);
  await p.evaluate(k => {
    const s = MP.demoState(); s.welcome = false; s.demo = false; s.betaOk = true; s.betaSince = Date.now(); s.settings.viewChosen = true; s.settings.testDate = '';
    s.goals = [{ id: 'g1', name: 'Urlaub', target: 800, saved: 120 }];
    s.badgesSeen = MP.achievements(s, MP.compute(s)).badges.map(x => x.id);
    localStorage.clear(); localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await p.reload(); await p.waitForTimeout(500);
  const daten = () => p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); return JSON.stringify({ tx: s.tx, goals: s.goals, recurring: s.recurring, debts: s.debts, settings: s.settings }); }, KEY);
  const vorher = await daten();
  const go = async h => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(350); };
  const txt = () => p.evaluate(() => document.querySelector('#view').innerText);

  const f = await p.evaluate(() => window.CPL && CPL.getFlags());
  ok(f && !f.MONETIZATION_ENABLED && !f.PREMIUM_ENABLED && f.BETA_MODE, 'Lizenz-Kern geladen, alle Schalter aus');
  await go('#mehr');
  ok((await txt()).includes('Mein Tarif'), 'Mehr zeigt „Mein Tarif“');
  await go('#mehr/tarif');
  const t = await txt();
  ok(t.includes('Beta') && t.includes('Alle Funktionen frei'), 'Tarif-Seite: Beta, alle Funktionen frei');
  ok(!/€/.test(t), 'Keine Preise in der Beta');
  ok(await p.$$eval('[data-act=tarifVorschau]', x => x.length) === 0, 'Kein Vorschau-Schalter (nur Entwickler-Version)');
  ok(await p.$$eval('[data-act=tarifKauf], .tarif .btn', x => x.length) === 0, 'Keine Kaufknöpfe');
  await go('#mehr/goals');
  await p.click('[data-act=entNew][data-arg=goals]'); await p.waitForTimeout(300);
  ok(!(await p.isHidden('#sheet')), 'Zweites Sparziel anlegen geht (nichts gesperrt)');
  await p.evaluate(() => { document.querySelector('#sheet').hidden = true; });
  await go('#mehr/daten');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 3000 }).catch(() => null), p.click('[data-act=csvExport]')]);
  ok(!!dl && await p.evaluate(() => location.hash) === '#mehr/daten', 'CSV-Export geht (nichts gesperrt)');
  ok(await daten() === vorher, 'Daten unverändert');
  ok(!fremd.length, 'Keine Aufrufe nach außen' + (fremd.length ? ': ' + fremd.join(', ') : ''));
  ok(!errs.length, 'Keine Konsolenfehler' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(fails ? `\n${fails} Fehler` : '\nTarif ok');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
