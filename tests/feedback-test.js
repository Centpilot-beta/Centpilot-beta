// Feedback-Weg: ein Feld, ein Knopf, echte Version. Aufruf: node tests/feedback-test.js http://localhost:8000/
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const U = process.argv[2] || 'http://localhost:8000/';
const ROOT = path.join(__dirname, '..');
const lies = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const CONFIG = lies('config.js');
const VERSION = CONFIG.match(/version:\s*'([^']+)'/)[1];
const TEXT = 'Puffer verstehe ich nicht <b>& so</b>\nKaufcheck ist super';
const GANZ = t => `CentPilot Beta-Feedback\nVersion: ${VERSION}\n\n${t}`;
// config.js mit anderen Werten, unabhängig davon, was Tom gerade eingestellt hat
const mit = werte => Object.entries(werte).reduce((c, [k, v]) => c.replace(new RegExp(`${k}: '[^']*'`), `${k}: '${v}'`), CONFIG);

let fehler = 0;
const check = (ok, msg) => { if (!ok) fehler++; console.log(`${ok ? '✓' : '✗'} ${msg}`); };

(async () => {
  // 1. Die Version in config.js ist wirklich die Version der ausgelieferten Seiten
  const nr = (VERSION.match(/Beta (\d+(?:\.\d+)+)/) || [])[1] || '?';
  const voll = nr.split('.').length === 2 ? nr + '.0' : nr;
  check(lies('app/sw.js').includes(`'mp-beta-${voll}'`), `config.js (${nr}) passt zum Offline-Speicher der App`);
  for (const f of ['index.html', 'app/index.html', 'feedback.html']) {
    const stempel = [...lies(f).matchAll(/\?v=([\d.]+)/g)].map(m => m[1]);
    check(stempel.length > 0 && stempel.every(v => v === voll), `config.js (${nr}) passt zu ${f}`);
  }

  const browser = await chromium.launch();
  const extern = [], konsole = [];
  // teilen: 'ok' | 'abbruch' | 'verweigert' | 'haengt' | 'fehlt'; kopieren: 'ok' | 'verweigert'
  async function seite({ geraet = devices['iPhone 13'], teilen = 'ok', kopieren = 'ok', config = CONFIG } = {}) {
    const ctx = await browser.newContext(geraet);
    await ctx.addInitScript(([t, k]) => {
      window.geteilt = []; window.kopiert = []; window.kopierenGeht = k === 'ok';
      const share = async d => {
        if (t === 'haengt' && window.geteilt.length) throw new DOMException('x', 'InvalidStateError'); // so meldet es der Browser
        window.geteilt.push(d);
        if (t === 'haengt') return new Promise(() => {});
        if (t !== 'ok') throw new DOMException('x', t === 'abbruch' ? 'AbortError' : 'NotAllowedError');
      };
      Object.defineProperty(navigator, 'share', { configurable: true, value: t === 'fehlt' ? undefined : share });
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async x => { if (!window.kopierenGeht) throw new DOMException('x', 'NotAllowedError'); window.kopiert.push(x); } } });
      document.execCommand = () => false;
    }, [teilen, kopieren]);
    const p = await ctx.newPage();
    p.on('pageerror', e => konsole.push(e.message));
    p.on('console', m => { if (m.type() === 'error') konsole.push(m.text()); });
    p.on('request', r => { if (!r.url().startsWith(U) && !r.url().startsWith('mailto:')) extern.push(r.url()); });
    await p.route('**/config.js*', r => r.fulfill({ contentType: 'text/javascript', body: config }));
    await p.goto(U + 'feedback.html');
    return p;
  }
  const senden = async (p, t = TEXT) => { await p.fill('#fbText', t); await p.click('#send'); };
  const danach = p => p.waitForFunction(() => !document.querySelector('#done').hidden && document.querySelector('#sendInfo').textContent);
  const info = p => p.textContent('#sendInfo');

  // 2. Handy: ein Feld, ein Knopf, Teilen-Menü
  let p = await seite();
  check(await p.locator('#fb').locator('input:visible,textarea:visible,select:visible').count() === 1, 'Genau ein Feld');
  check(await p.locator('#fb button:visible').count() === 1, 'Genau ein Knopf');
  check((await p.textContent('#fbVer')) === VERSION, 'Tester sieht, welche Version mitgeschickt wird');
  check(await p.isVisible('#fb a[href="datenschutz.html"]'), 'Datenschutzhinweis steht vor dem Absenden');
  await p.click('#send');
  check(await p.isVisible('#fbHint') && await p.evaluate(() => geteilt.length === 0), 'Leeres Feld: Hinweis statt Senden');
  await senden(p); await danach(p);
  const geteilt = await p.evaluate(() => geteilt);
  check(geteilt.length === 1 && geteilt[0].text === GANZ(TEXT), 'Teilen-Menü bekommt Text und echte Version');
  check(/^Hast du die Nachricht abgeschickt\?/.test(await info(p)) && !/angekommen|gesendet/i.test(await p.textContent('#done')), 'Nach dem Teilen: Seite behauptet nicht, dass etwas ankam');
  check((await p.textContent('#out')).includes('<b>& so</b>'), 'Eingabe erscheint als reiner Text');
  check(await p.evaluate(() => localStorage.length + sessionStorage.length === 0 && document.cookie === ''), 'Nichts wird gespeichert');
  await p.click('#back');
  check(await p.isVisible('#fbText') && await p.inputValue('#fbText') === TEXT, '„Text ändern“ bringt den Text zurück');
  await senden(p, 'Geändert'); await danach(p);
  check(await p.evaluate(g => geteilt[1].text === g, GANZ('Geändert')), 'Nach „Text ändern“ geht der neue Text raus');

  // Skript noch nicht geladen: Knopf gesperrt, sonst bricht ein früher Tipp die Seite ab
  const frueh = await (await browser.newContext(devices['iPhone 13'])).newPage();
  let weiter; const warten = new Promise(r => { weiter = r; });
  await frueh.route('**/js/feedback.js*', async r => { await warten; await r.continue(); });
  await frueh.goto(U + 'feedback.html', { waitUntil: 'commit' }); await frueh.waitForSelector('#send');
  check(await frueh.isDisabled('#send'), 'Knopf ist gesperrt, bis das Skript geladen ist');
  weiter(); await frueh.waitForSelector('#send:enabled');
  check((await frueh.textContent('#fbVer')) === VERSION, 'Danach ist er frei und die Version steht da');

  // 3. Abgebrochen oder Menü hängt: Text bleibt, Kopieren als Ausweg
  p = await seite({ teilen: 'abbruch' });
  await senden(p); await p.waitForSelector('#fbHint:not([hidden])');
  check(await p.inputValue('#fbText') === TEXT && !(await p.isVisible('#done')) && (await p.textContent('#fbHint')).startsWith('Noch nicht abgeschickt'), 'Abbruch: Text ist noch da, Hinweis stimmt');
  check(await p.evaluate(() => document.activeElement.id === 'send'), 'Abbruch: Fokus bleibt auf dem Knopf');
  await p.fill('#fbText', 'Neuer Text'); await p.click('#copyInstead'); await danach(p);
  check(await p.evaluate(g => kopiert.length === 1 && kopiert[0] === g, GANZ('Neuer Text')), 'Abbruch: Kopieren nimmt den aktuellen Text');
  p = await seite({ teilen: 'haengt' });
  await senden(p); await p.click('#send'); await p.waitForSelector('#copyInstead:not([hidden])');
  check(await p.evaluate(() => geteilt.length === 1) && !(await p.isVisible('#done')), 'Teilen-Menü hängt: zweiter Tipp bietet Kopieren an, nichts doppelt');

  // 4. Teilen geht nicht: automatisch kopieren
  const pc = { viewport: { width: 1280, height: 800 } };
  for (const [name, o] of [['Handy ohne Teilen-Menü', { teilen: 'fehlt' }], ['Teilen verweigert', { teilen: 'verweigert' }], ['PC', { geraet: pc }]]) {
    p = await seite(o);
    if (name !== 'Teilen verweigert') check(await p.textContent('#send') === 'Feedback kopieren', `${name}: Knopf sagt, was er tut`);
    await senden(p); await danach(p);
    check(await p.evaluate(g => kopiert.length === 1 && kopiert[0] === g && geteilt.length < 2, GANZ(TEXT)) && (await info(p)).startsWith('Dein Text ist kopiert'), `${name}: Text samt Version wird kopiert`);
  }

  // 5. Auch Kopieren verweigert: ehrliche Meldung, später klappt es
  p = await seite({ teilen: 'verweigert', kopieren: 'verweigert' });
  await senden(p); await danach(p);
  check((await info(p)).startsWith('Kopieren hat nicht geklappt') && (await p.textContent('#out')) === GANZ(TEXT), 'Kopieren verweigert: Seite sagt es und zeigt den Text');
  await p.click('#copy'); await p.waitForTimeout(100);
  check((await info(p)).startsWith('Kopieren hat nicht geklappt') && await p.textContent('#copy') === 'Text kopieren', 'Zweiter Fehlversuch: keine falsche Erfolgsmeldung');
  await p.evaluate(() => { window.kopierenGeht = true; }); await p.click('#copy'); await p.waitForFunction(() => kopiert.length === 1);
  check((await info(p)).startsWith('Dein Text ist kopiert'), 'Klappt es später, verschwindet die Fehlermeldung');

  // 6. Die Version steht nirgends fest: andere config.js, andere Version
  p = await seite({ config: mit({ version: 'Beta 9.9 (Probe)' }) });
  await senden(p); await danach(p);
  check(await p.evaluate(() => geteilt[0].text.includes('Version: Beta 9.9 (Probe)\n')), 'Neue Version geht ohne weitere Änderung mit');

  // 7. Mit Feedback-Adresse: Mailprogramm mit fertigem Text (Navigation nur mitlesen, nicht ausführen)
  p = await seite({ config: mit({ feedbackEmail: 'test@example.invalid' }) });
  const cdp = await p.context().newCDPSession(p); let mail = '';
  await cdp.send('Page.enable'); cdp.on('Page.frameRequestedNavigation', e => { mail = e.url; });
  await senden(p); await danach(p); await p.waitForTimeout(200);
  check(mail.startsWith('mailto:test%40example.invalid?') && decodeURIComponent(mail.split('&body=')[1] || '') === GANZ(TEXT), 'Mit Adresse: E-Mail enthält Text und Version');

  // 8. Mit und ohne Frist: Frist steht vorher und nachher da, Knopf auf kleinem Handy ohne Scrollen
  for (const [name, bis] of [['ohne Frist', ''], ['mit Frist', '30.09.2099']]) {
    p = await seite({ geraet: { ...devices['iPhone 13'], viewport: { width: 320, height: 568 } }, config: mit({ feedbackBis: bis }) });
    check(await p.isVisible('[data-frist]') === !!bis, `${name}: Zeile oben ${bis ? 'sichtbar' : 'verborgen'}`);
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#send').getBoundingClientRect().bottom <= innerHeight), `${name}: 320 px, Knopf ohne Scrollen sichtbar`);
    await senden(p); await danach(p);
    check((await info(p)).includes('bis Mittwoch, 30.\u00a0September') === !!bis && !(await p.isVisible('[data-frist]')), `${name}: Hinweis nach dem Teilen stimmt`);
  }

  check(extern.length === 0, `Keine Anfragen an fremde Server${extern.length ? ': ' + extern.join(', ') : ''}`);
  check(konsole.length === 0, `Keine Fehler in der Konsole${konsole.length ? ': ' + konsole.join(' | ') : ''}`);
  await browser.close();
  if (fehler) { console.error(`\n${fehler} Prüfung(en) fehlgeschlagen`); process.exit(1); }
  console.log('\nFeedback-Test ok');
})().catch(e => { console.error(e); process.exit(1); });
