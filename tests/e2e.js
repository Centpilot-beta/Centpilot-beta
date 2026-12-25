// Klick-Test im echten Browser (Chromium, iPhone-Ansicht): node tests/e2e.js
// Prüft die wichtigsten Abläufe und dass dabei keine einzige Anfrage an fremde Server geht.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.csv': 'text/csv', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(fs.readFileSync(path.join(ROOT, '404.html'))); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const U = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errors = [], external = [], fails = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) errors.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith(U) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) external.push(r.url()); });
  const check = (ok, msg) => { if (!ok) fails.push(msg); console.log(`${ok ? '✓' : '✗'} ${msg}`); };
  const noOverflow = async name => check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name}: keine seitliche Verschiebung`);

  for (const s of ['', 'feedback.html', 'impressum.html', 'datenschutz.html', 'bedingungen.html']) { await page.goto(U + s); await noOverflow(s || 'Startseite'); }
  const notFound = await page.goto(U + 'gibt-es-nicht');
  check(notFound.status() === 404 && (await page.textContent('h1')).includes('nicht gefunden'), '404-Seite');
  errors.length = 0; // die absichtlich aufgerufene 404-Seite zählt nicht als Fehler

  await page.goto(U + 'app/'); await page.waitForTimeout(400);
  check(await page.isVisible('#betaOk'), 'Begrüßung mit Zustimmung beim ersten Start');
  const gestartet = () => page.evaluate(() => !!JSON.parse(localStorage.getItem('moneypilot.public-beta.v1') || '{}').betaOk);
  for (const w of ['demo', 'setup']) {
    await page.locator('[data-w=' + w + ']').click({ force: true }); await page.waitForTimeout(100);
    check(await page.isVisible('#betaOk') && !(await gestartet()), `Ohne Häkchen kein Start (${w})`);
  }
  check(await page.evaluate(() => { const h = document.querySelector('#okHint'), r = h.getBoundingClientRect(); return !h.hidden && r.top >= 0 && r.bottom <= innerHeight && !!document.querySelector('.chk.fehlt'); }), 'Tipp ohne Häkchen zeigt sichtbar, was fehlt');
  await page.check('#betaOk'); await page.click('[data-w=demo]'); await page.waitForTimeout(200);
  check(await page.isVisible('#demoTag') && (await page.textContent('#demoTag')).includes('Beispieldaten'), 'Beta-Kennzeichnung sichtbar');
  check(await page.isVisible('[data-act=betaOwn]'), 'Hinweis „Mit eigenem Kontostand starten“ bei Beispieldaten');
  check(await page.evaluate(() => { const z = document.querySelector('#homeGrid [data-hb=budget]').getBoundingClientRect(), k = document.querySelector('.beta-karten').getBoundingClientRect(); return z.top < k.top; }), 'Tagesbudget steht vor Hinweisen und Ansichts-Frage');
  await page.fill('#price', '49'); await page.waitForTimeout(150);
  check(/Ja|Knapp|Nein/.test(await page.textContent('#verdict')), 'Kaufcheck antwortet');

  await page.click('#addBtn'); await page.waitForTimeout(200);
  await page.fill('#txForm input[name=amount]', '12,50'); await page.fill('#txForm input[name=payee]', 'Testbäcker');
  await page.click('#txForm button.btn:not(.dang)'); await page.waitForTimeout(200);
  await page.goto(U + 'app/#umsaetze'); await page.waitForTimeout(200);
  check((await page.textContent('#view')).includes('Testbäcker'), 'Ausgabe eintragen');

  for (const h of ['import', 'mehr', 'mehr/recurring', 'mehr/incomes', 'mehr/goals', 'mehr/erfolge', 'mehr/debts', 'mehr/categories', 'mehr/rules', 'mehr/einstellungen', 'mehr/bank', 'mehr/daten']) {
    await page.goto(U + 'app/#' + h); await page.waitForTimeout(120); await noOverflow('App #' + h);
  }
  await page.evaluate(() => {
    localStorage.setItem('moneypilot.public-beta.v1.fehler', '[]');
    for (let i = 0; i < 35; i++) window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('PRIVATE-NAME 987,65 EUR') }));
  });
  const errorLog = await page.evaluate(() => JSON.parse(localStorage.getItem('moneypilot.public-beta.v1.fehler') || '[]'));
  check(errorLog.length === 30, 'Fehlerprotokoll ist auf 30 Einträge begrenzt');
  check(errorLog.every(x => x.art === 'App-Fehler' && x.typ === 'TypeError') && !JSON.stringify(errorLog).includes('PRIVATE-NAME') && !JSON.stringify(errorLog).includes('987,65'), 'Fehlerprotokoll speichert keine Meldung oder Finanzdaten');
  await page.reload(); await page.waitForTimeout(150);
  check((await page.textContent('#view')).includes('Nichts wird gesendet') && await page.isEnabled('[data-act=errorExport]'), 'Daten-Seite erklärt den lokalen Fehlerbericht');
  const [errorDownload] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=errorExport]')]);
  const errorPath = await errorDownload.path();
  const errorText = errorPath ? fs.readFileSync(errorPath, 'utf8') : '';
  check(errorDownload.suggestedFilename() === 'CentPilot-Fehlerprotokoll.txt' && errorText.includes('TypeError') && !errorText.includes('PRIVATE-NAME') && !errorText.includes('987,65'), 'Fehlerbericht als datensparsame Textdatei exportiert');
  await page.goto(U + 'app/#mehr/bank');
  check((await page.textContent('#view')).includes('ausgeschaltet'), 'Bankabruf-Seite zeigt nur Hinweis');
  check(!(await page.$('input[type=password]')), 'Kein Passwort-/Token-Feld in der App');

  await page.goto(U + 'app/#import'); await page.waitForTimeout(200);
  await page.setInputFiles('#csvFile', path.join(ROOT, 'assets/beispiel-umsaetze.csv')); await page.waitForTimeout(400);
  const go = await page.$('[data-act=impGo]'); if (go) await go.click(); await page.waitForTimeout(300);
  check(/übernommen/.test(await page.textContent('#toast')), 'CSV-Import der Beispieldatei');

  await page.goto(U + 'app/#mehr/daten'); await page.click('[data-act=demoReset]'); await page.waitForTimeout(200);
  await page.goto(U + 'app/#umsaetze'); await page.waitForTimeout(200);
  check(!(await page.textContent('#view')).includes('Testbäcker'), 'Zurücksetzen auf Beispieldaten');

  await page.goto(U + 'app/#mehr/daten'); await page.click('[data-act=resetAsk]'); await page.click('[data-act=reset]'); await page.waitForTimeout(200);
  await page.fill('#setupForm input[name=bal]', '850'); await page.click('#setupForm button'); await page.waitForTimeout(300);
  check((await page.textContent('#view')).includes('850'), 'Leer starten + Einrichtung');

  check(!(await page.isVisible('#demoTag')), 'Eigene Daten: keine Beispieldaten-Kennzeichnung');
  // Feedback-Erinnerung nach 7 Tagen
  await page.evaluate(() => { const k = 'moneypilot.public-beta.v1'; const s = JSON.parse(localStorage.getItem(k)); s.betaSince = Date.now() - 8 * 864e5; s.fbDone = false; localStorage.setItem(k, JSON.stringify(s)); });
  await page.goto(U + 'app/#heute'); await page.reload(); await page.waitForTimeout(300);
  check(await page.isVisible('text=Kurzes Feedback'), 'Feedback-Erinnerung nach 7 Tagen');
  await page.click('[data-act=fbLater]'); await page.waitForTimeout(150);
  check(!(await page.isVisible('text=Kurzes Feedback')), 'Erinnerung lässt sich verschieben');
  // Bisherige Tester ohne Zustimmung: Zustimmung wird nachgeholt, Daten bleiben
  await page.evaluate(() => { const k = 'moneypilot.public-beta.v1'; const s = JSON.parse(localStorage.getItem(k)); delete s.betaOk; localStorage.setItem(k, JSON.stringify(s)); });
  await page.reload(); await page.waitForTimeout(300);
  check(await page.isVisible('#betaOk') && await page.getAttribute('[data-w=ok]', 'aria-disabled') === 'true', 'Zustimmung für bisherige Tester');
  await page.locator('[data-w=ok]').click({ force: true }); await page.waitForTimeout(100);
  check(await page.isVisible('#betaOk') && !(await gestartet()), 'Ohne Häkchen kein Weiter');
  await page.check('#betaOk'); await page.click('[data-w=ok]'); await page.waitForTimeout(150);
  check((await page.textContent('#view')).includes('850'), 'Daten bleiben nach Zustimmung erhalten');

  const keys = await page.evaluate(() => Object.keys(localStorage));
  check(keys.length >= 1 && keys.every(k => k === 'moneypilot.public-beta.v1' || k.startsWith('moneypilot.public-beta.v1.')), 'Nur lokale Speicher-Schlüssel dieser Beta');
  check(await page.evaluate(() => document.cookie === ''), 'Keine Cookies');

  await page.goto(U + 'feedback.html');
  await page.fill('#fbText', 'Test'); await page.click('#send'); await page.waitForSelector('#done:not([hidden])');
  check((await page.textContent('#out')).endsWith('\n\nTest'), 'Feedback-Text wird erstellt');

  // Startseite: genau drei Aufgaben. Feedback-Frist: ein Datum in config.js, überall derselbe Text
  await page.goto(U);
  check((await page.locator('#testen .steps b').allTextContents()).join('|') === 'Tagesbudget ansehen|Kaufcheck ausprobieren|Eine Ausgabe eintragen', 'Startseite nennt genau drei Aufgaben');
  // Erster Tipp: ein einziger Knopf, ohne Scrollen sichtbar, und keine nachgebauten Bedienelemente in der Vorschau
  for (const g of ['iPhone SE', 'iPhone 13']) {
    const c = await browser.newContext({ ...devices[g] }), s = await c.newPage(); await s.goto(U);
    const h = await s.evaluate(() => {
      const da = q => [...document.querySelectorAll(q)].filter(e => e.offsetHeight), k = da('.hero .btn'), r = k[0].getBoundingClientRect(), l = document.querySelector('.hero a[href="#testen"]').getBoundingClientRect();
      return { knoepfe: k.length, ziel: k[0].getAttribute('href'), sichtbar: r.top >= 0 && r.bottom <= innerHeight, breit: r.width / innerWidth, link: l.height, attrappen: da('.s-buy,.s-row').length, bild: document.querySelector('.phone').getAttribute('aria-label').includes(parseInt(document.querySelector('.s-hero b').textContent, 10) + ' Euro') };
    });
    check(h.knoepfe === 1 && h.ziel === 'app/' && h.sichtbar && h.breit > .85, `${g}: genau ein Startknopf, breit und ohne Scrollen sichtbar`);
    check(h.link >= 44, `${g}: Link zu den Aufgaben ist gut zu treffen`);
    check(h.attrappen === 0 && h.bild, `${g}: Vorschau zeigt nur die Zahl, Vorlesetext stimmt`);
    await s.tap('.hero .btn'); await s.waitForSelector('#betaOk');
    check(s.url() === U + 'app/', `${g}: erster Tipp öffnet die App`);
    await c.close();
  }
  const config = fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8');
  const tag = d => [d.getDate(), d.getMonth() + 1].map(n => String(n).padStart(2, '0')).join('.') + '.' + d.getFullYear();
  const inTagen = n => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
  const fristCtx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  const fp = await fristCtx.newPage();
  fp.on('pageerror', e => errors.push(e.message));
  let wert = '';
  await fp.route('**/config.js*', r => r.fulfill({ contentType: 'text/javascript', body: config.replace(/feedbackBis: '[^']*'/, `feedbackBis: '${wert}'`) }));
  await fp.goto(U + 'app/'); await fp.check('#betaOk'); await fp.click('[data-w=demo]'); await fp.waitForTimeout(200);
  const orte = async () => {
    const t = [];
    await fp.goto(U); t.push(await fp.isVisible('[data-frist]') ? await fp.textContent('[data-frist]') : '');
    await fp.goto(U + 'feedback.html'); t.push(await fp.isVisible('[data-frist]') ? await fp.textContent('[data-frist]') : '');
    await fp.fill('#fbText', 'Test'); await fp.click('#send'); await fp.waitForFunction(() => document.querySelector('#sendInfo').textContent); t.push(await fp.textContent('#sendInfo'));
    await fp.goto(U + 'app/#mehr'); await fp.reload(); await fp.waitForTimeout(200); t.push(await fp.textContent('.beta-tile'));
    return t;
  };
  for (const n of [0, 9]) {
    wert = tag(inTagen(n)); const text = 'bis ' + inTagen(n).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }).replace('. ', '.\u00a0');
    const t = await orte(); check(t.every(x => x.includes(text)), `Feedback-Frist überall gleich (${n ? 'in 9 Tagen' : 'letzter Tag'})`);
  }
  for (const [w, name] of [['', 'ohne Datum'], [tag(inTagen(-1)), 'abgelaufen'], ['31.02.2099', 'ungültiger Tag'], ['03.13.2099', 'ungültiger Monat']]) {
    wert = w; const t = await orte(); check(!t[0] && !t[1] && !/ bis |Invalid|undefined/.test(t[2] + t[3]), `Feedback-Frist verborgen: ${name}`);
  }
  const gesetzt = (config.match(/feedbackBis: '([^']*)'/) || [])[1];
  check(gesetzt === '' || /^\d{1,2}\.\d{1,2}\.\d{4}$/.test(gesetzt), 'Feedback-Frist in config.js ist leer oder ein Datum');
  await fristCtx.close();

  check(external.length === 0, `Keine Anfragen an fremde Server${external.length ? ': ' + external.join(', ') : ''}`);
  check(errors.length === 0, `Keine Fehler in der Konsole${errors.length ? ': ' + errors.join(' | ') : ''}`);

  await browser.close(); server.close();
  if (fails.length) { console.error(`\n${fails.length} Prüfung(en) fehlgeschlagen`); process.exit(1); }
  console.log('\nKlick-Test ok');
})().catch(e => { console.error(e); server.close(); process.exit(1); });
