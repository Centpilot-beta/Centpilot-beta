// Baut app/app.js, app/core.js, app/app.css der Beta aus der Live-App (Repo Toms-DIGITAL-SYSTEMS).
// Aufruf: node tools/build-app.mjs <Pfad zum Live-Repo>   (Standard: ../toms-digital-systems)
// Danach: Version in config.js und app/sw.js erhöhen, ?v= in app/index.html anpassen, npm test.
// Die Beta enthält keinen Server-Code: Bankabruf, Gerätesync und Browser-Spracherkennung werden entfernt.
// Historic generator: no longer publishes a separate beta.
if(process.env.CP_ARCHIVE_FIXTURE!=='1'||process.env.CI!=='true')throw new Error('Beta pausiert; Haupt-App nutzen.');
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const live = path.resolve(process.argv[2] || path.join(root, '..', 'toms-digital-systems'));
// Funktionen, die schon in der Beta, aber noch nicht live sind: Patches aus <Live-Repo>/tools/dev-patches/,
// die in tools/extra-patches.json stehen, werden auf eine Kopie der Live-Dateien angewendet (Live bleibt unverändert).
const extra = fs.existsSync(path.join(root, 'tools/extra-patches.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'tools/extra-patches.json'), 'utf8')) : [];
let src = live;
if (extra.length) {
  src = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-beta-'));
  for (const f of ['app.js', 'app.css', 'core.js', 'index.html', 'sw.js', 'wartung.html', 'wartung.json']) fs.copyFileSync(path.join(live, f), path.join(src, f));
  for (const p of extra) {
    try { execFileSync('git', ['apply', '--whitespace=nowarn', path.join(live, 'tools/dev-patches', p)], { cwd: src, stdio: 'pipe' }); }
    catch (e) { throw new Error('Zusatz-Patch passt nicht: ' + p + '\n' + String(e.stderr || e.message)); }
  }
}
const read = f => fs.readFileSync(path.join(src, f), 'utf8');
let n = 0;
function rep(src, a, b, label) {
  const i = src.indexOf(a);
  if (i < 0 || src.indexOf(a, i + 1) >= 0) throw new Error(`Patch "${label}" passt nicht (${i < 0 ? 'nicht gefunden' : 'mehrfach'}). Live-App hat sich geändert: Patch anpassen.`);
  n++; return src.slice(0, i) + b + src.slice(i + a.length);
}
function cut(src, from, to, b, label) {
  const i = src.indexOf(from), j = src.indexOf(to, i + 1);
  if (i < 0 || j < 0) throw new Error(`Patch "${label}" passt nicht.`);
  n++; return src.slice(0, i) + b + src.slice(j);
}
const LINK = 'style="color:var(--accInk);text-decoration:none"';

let js = read('app.js');
const ver = (js.match(/CentPilot v(\d+\.\d+(?:\.\d+)?)/) || [])[1] || '?';
js = rep(js, js.split('\n')[0], `/* CentPilot BETA – erzeugt von tools/build-app.mjs aus Live-App v${ver}. Nicht von Hand ändern.
   Kein Server, kein Bankabruf, kein Gerätesync, keine Browser-Spracherkennung. Daten bleiben im Browser des Testers. */`, 'Kopf');
js = rep(js, "const KEY = 'moneypilot.v1';", "const KEY = 'moneypilot.public-beta.v1';\nconst CFG = window.MP_BETA || {};", 'Speicher');
// Lokales Fehlerprotokoll (Beta 1.14): eigener Baustein, damit ein Neubau es nicht verliert
js = rep(js, "const CFG = window.MP_BETA || {};", fs.readFileSync(path.join(root, 'tools/fehlerprotokoll.js'), 'utf8') + "const CFG = window.MP_BETA || {};", 'Fehlerprotokoll');
js = rep(js, '    <details class="card how"><summary><b>🔒 Datenschutz auf einen Blick</b></summary>', "    <div class=\"card\"><p><b>Fehlerprotokoll auf diesem Gerät</b></p><p class=\"mut small\">${fehlerAnzahl()} ${fehlerAnzahl() === 1 ? 'Eintrag' : 'Einträge'} · Nur Zeitpunkt und technische Fehlerart, keine Beträge, Namen, Fehlermeldungen oder Finanzdaten. Nichts wird gesendet.</p>\n      <div class=\"acts\"><button class=\"btn sec\" data-act=\"errorExport\" ${fehlerAnzahl() ? '' : 'disabled'}>Fehlerbericht als Text speichern</button></div></div>\n" + '    <details class="card how"><summary><b>🔒 Datenschutz auf einen Blick</b></summary>', 'Fehlerprotokoll: Karte');
js = rep(js, "    if (a === 'logos') {", "    if (a === 'errorExport') { fehlerExport(); return; }\n" + "    if (a === 'logos') {", 'Fehlerprotokoll: Knopf');
// Beispieldaten auf den aktuellen Monat verschieben
js = rep(js, "let applying = false;", `let applying = false;
function demoData() {
  const s = MP.demoState(); const today = MP.localToday();
  const [ty, tm] = today.split('-').map(Number); const k = (ty - 2026) * 12 + (tm - 11);
  const sh = d => d ? MP.addMonths(d, k) : d;
  s.settings.startDate = sh(s.settings.startDate);
  // Beispieltag: frühestens der 15. des Monats, damit die Demo nicht am Monatsanfang „rot“ startet (Gehalt kommt am 2.)
  const demoDay = today.slice(8) < '15' ? today.slice(0, 8) + '15' : today; s.settings.testDate = demoDay;
  (s.recurring || []).forEach(r => { r.first = sh(r.first); r.cancelled = sh(r.cancelled); });
  (s.incomes || []).forEach(r => { r.first = sh(r.first); r.end = sh(r.end); });
  (s.debts || []).forEach(d => { d.firstRate = sh(d.firstRate); });
  s.tx.forEach(t => { t.date = sh(t.date); }); s.tx = s.tx.filter(t => t.date <= demoDay);
  s.demo = true; return s;
}
const betaKeep = () => ({ betaOk: S.betaOk, betaSince: S.betaSince || Date.now(), fbDone: S.fbDone, fbLater: S.fbLater });`, 'Beispieldaten');
js = rep(js, "S.settings.testDate = '';\n", "if (!S.demo) S.settings.testDate = ''; // Beta: Beispieltag der Demo behalten\n", 'Beispieltag');
js = rep(js, "if (S.demo) { const tok = S.sync && S.sync.token; S = MP.emptyState(); S.welcome = true; if (tok) S.sync = { token: tok }; saveLocal(); }",
  "delete S.sync; delete S.syncStatus;", 'Kein Sync');
// Kopfzeile + Hinweise auf "Heute"
// Beta 1.15: Geldzahl zuerst. Banner und Ansichts-Frage stehen direkt unter dem Tagesbudget.
js = rep(js, "  ${ui.homeEdit ? '' : viewChoice()}\n", '', 'Ansichts-Frage oben weg');
js = rep(js, "id=\"homeGrid\">${top.map(cell).join('')}</div>`;", "id=\"homeGrid\">${betaNachBudget(top.map(cell), top, ed)}</div>`;", 'Karten nach Tagesbudget');
js = rep(js, "  <p class=\"note deck-hint\">", "  ${betaBanner()}\n  <p class=\"note deck-hint\">", 'Banner im Ruhig-Modus');
js = rep(js, "function refresh() {", `// Feedback-Frist aus config.js, überall derselbe Text. Leer, wenn keine gesetzt ist.
const fristText = () => (CFG.frist && CFG.frist()) || '';
function betaBanner() {
  if (S.welcome) return '';
  if (S.demo) return '<div class="card beta-note"><b>Du siehst erfundene Beispieldaten.</b> <span class="small">Probier ruhig alles aus.' + (S.settings.testDate ? ' Beispieltag: ' + dDE(S.settings.testDate) + '.' : '') + '</span><div class="acts"><button class="btn" data-act="betaOwn">Mit eigenem Kontostand starten</button></div></div>';
  const days = S.betaSince ? (Date.now() - S.betaSince) / 864e5 : 0;
  if (!S.fbDone && days >= 7 && !(S.fbLater > Date.now())) return '<div class="card beta-note"><b>Kurzes Feedback? 🙏</b> <span class="small">Du testest seit einer Woche. Etwa 1 Minute.' + (fristText() ? ' Bitte bis ' + fristText() + '.' : '') + '</span><div class="acts"><a class="btn" href="../feedback.html" data-act="fbGo">Feedback geben</a><button class="btn sec" data-act="fbLater">Später</button></div></div>';
  return '';
}
// Setzt Banner und Ansichts-Frage hinter die Kachel „Tagesbudget“ (steht sie nicht oben, an den Anfang).
function betaNachBudget(kacheln, items, ed) {
  const karten = ed ? '' : betaBanner() + viewChoice();
  if (!karten) return kacheln.join('');
  const i = items.findIndex(x => x[0] === 'budget') + 1;
  return kacheln.slice(0, i).join('') + '<div class="hb l beta-karten">' + karten + '</div>' + kacheln.slice(i).join('');
}
function refresh() {`, 'Banner-Funktion');
// Bank-Seite: nur Hinweis
js = cut(js, "  if (sub === 'bank') {", "  if (sub === 'daten') {", `  if (sub === 'bank') {
    return \`<a href="#mehr" class="small" ${LINK}>‹ Mehr</a><h1>Bankabruf & Sync</h1>
    <div class="card"><p><b>In der Beta ausgeschaltet.</b></p><p class="small mut">Die Beta sendet nichts an einen Server. Eigene Umsätze trägst du per Hand ein (+) oder lädst eine CSV-Datei aus deinem Online-Banking (<a href="#import">Import</a>). Automatischer Bankabruf und Geräteabgleich sind für später geplant.</p></div>\`;
  }
`, 'Bank-Seite');
// Daten-Seite: Beispieldaten laden + neu einrichten
js = rep(js, "    <div class=\"card\"><p><b>Neu starten</b></p><p class=\"mut small\">Löscht alle Umsätze und Einträge. Kategorien und Regeln bleiben als Vorlage.</p>",
  "    <div class=\"card\"><p><b>Beispieldaten</b></p><p class=\"mut small\">Lädt die erfundenen Beispieldaten. Deine eigenen Einträge werden dabei ersetzt, also vorher ein Backup speichern.</p>\n      <div class=\"acts\"><button class=\"btn sec\" data-act=\"demoReset\">Beispieldaten laden</button></div></div>\n    <div class=\"card\"><p><b>Mit eigenem Kontostand neu starten</b></p><p class=\"mut small\">Löscht alle Umsätze und Einträge. Kategorien und Regeln bleiben als Vorlage.</p>", 'Daten-Seite');
// Datenschutz-Übersicht: Beta hat keinen Server, keinen Sync, keinen Bankabruf
js = js.replace(/<details class="card how"><summary><b>🔒 Datenschutz auf einen Blick<\/b><\/summary>[\s\S]*?<\/details>\n/, () => '<details class="card how"><summary><b>🔒 Datenschutz auf einen Blick</b></summary><ul class="small"><li><b>Nur in diesem Browser:</b> alle Einträge und Einstellungen. Die Beta sendet nichts an einen Server.</li><li><b>Kein Bankabruf, kein Gerätesync</b> in der Beta.</li><li><b>Keine Werbung, kein Tracking,</b> keine Cookies, keine fremden Schriften oder Analyse-Dienste.</li><li><b>Deine Rechte:</b> Backup = Export deiner Daten. „Neu einrichten“ löscht alles auf diesem Gerät. Mehr im <a href="../datenschutz.html">Datenschutzhinweis</a>.</li></ul></details>\n');
if (!js.includes('nur in diesem Browser') && !js.includes('Nur in diesem Browser')) throw new Error('Patch passt nicht mehr: Datenschutz-Übersicht');
js = rep(js, "'Deine Daten liegen auf diesem Gerät und auf deinem Sync-Server in Frankfurt.'", "'Deine Daten liegen nur in diesem Browser.'", 'Daten-Satz Sync');
// Kündigen: keine Links zu fremden Seiten in der Beta (Datenschutz-Scan), nur die Hinweistexte
for (const u of ["'https://help.netflix.com/de/node/407'", "'https://www.amazon.de'", "'https://www.disneyplus.com'", "'https://www.spotify.com'"]) js = rep(js, u, "''", 'Kündigen-Link ' + u);
// Mehr: Beta-Einträge oben, Hinweis unten
js = rep(js, "  const items = [['recurring'", "  const beta = `<a class=\"tile wide beta-tile\" href=\"../feedback.html\"><span class=\"ti\" aria-hidden=\"true\">💬</span><span class=\"main\"><b>Beta-Feedback geben</b><small>1 Minute · ${fristText() ? 'bitte bis ' + fristText() : 'hilft enorm'}</small></span><span aria-hidden=\"true\">›</span></a>`;\n  const betaRows = `<a class=\"li\" href=\"../#testen\"><span class=\"main\"><span class=\"t\">Test-Aufgaben</span><span class=\"s\">3 Aufgaben, etwa 5 Minuten</span></span><span aria-hidden=\"true\">›</span></a><a class=\"li\" href=\"../bedingungen.html\"><span class=\"main\"><span class=\"t\">Teilnahmebedingungen</span><span class=\"s\">Was für die Beta gilt</span></span><span aria-hidden=\"true\">›</span></a>`;\n  const items = [['recurring'", 'Beta-Liste');
js = rep(js, "['bank', 'Sync & Bankabruf', S.sync && S.sync.token ? `Geräte verbunden · ${(S.syncStatus || []).length} Bank(en)` : 'iPhone + PC verbinden, Umsätze holen']",
  "['bank', 'Bankabruf & Sync', 'In der Beta aus']", 'Mehr-Eintrag Bank');
js = rep(js, "<small>${esc(s)}</small></a>`).join('')}</div>\n  <h2>Einstellungen & Daten</h2>\n  <div class=\"list\">${items", "<small>${esc(s)}</small></a>`).join('')}</div>\n  ${beta}\n  <h2>Einstellungen & Daten</h2>\n  <div class=\"list\">${betaRows}${items", 'Mehr-Kopf');
js = rep(js, "<p class=\"note\">CentPilot v" + ver + " · ${S.sync && S.sync.token ? 'Gerätesync an' : 'Daten nur auf diesem Gerät'}</p>`;",
  "<p class=\"note\">CentPilot ${esc(CFG.version || 'Beta')} · ${S.demo ? 'Beispieldaten' : 'deine Daten'} · nichts verlässt dieses Gerät</p><div class=\"legal\"><a href=\"../impressum.html\">Impressum</a><a href=\"../datenschutz.html\">Datenschutz</a></div>`;", 'Versionszeile');
// Spracherkennung des Browsers aus (Chrome schickt Audio an Google)
js = rep(js, "const SR = window.SpeechRecognition || window.webkitSpeechRecognition;", "const SR = null; // Beta: Browser-Spracherkennung aus (Chrome schickt Audio an Google). Diktieren über die Handy-Tastatur bleibt möglich.", 'Sprache');
// Aktionen
js = rep(js, "    if (a === 'resetNo') route();", `    if (a === 'resetNo') route();
    if (a === 'demoReset') { S = { ...demoData(), ...betaKeep() }; refresh(); location.hash = '#heute'; toast('Beispieldaten geladen ✓'); return; }
    if (a === 'betaOwn') { setupSheet(); return; }
    if (a === 'fbGo') { S.fbDone = true; save(); }
    if (a === 'fbLater') { S.fbLater = Date.now() + 3 * 864e5; refresh(); return; }`, 'Aktionen');
js = rep(js, "    $('#tokForm').onsubmit = async e =>", "    if ($('#tokForm')) $('#tokForm').onsubmit = async e =>", 'Bank-Formular');
js = rep(js, "const local = { sync: S.sync, syncStatus: S.syncStatus, cloudVer: S.cloudVer }; S = { ...MP.emptyState(), ...MP.sharedPart(d), ...local, resetAt: Date.now() };",
  "S = { ...MP.emptyState(), ...MP.sharedPart(d), ...betaKeep(), resetAt: Date.now() };", 'Backup laden');
// Wartungs-Schalter behalten (liegt im Server-Teil, der gleich entfernt wird)
const maint = (js.match(/\/\/ Wartungs-Schalter[\s\S]*?\n}\n/) || [])[0];
if (!maint) throw new Error('Patch passt nicht mehr: Wartungs-Schalter');
// Server-Teil vollständig entfernen
js = cut(js, "// ---------- Bankabruf (Server: Supabase Edge Function \"mp-sync\") ----------", "// ---------- Ersteinrichtung ----------", `// ---------- Beta: kein Server, kein Bankabruf, kein Gerätesync (bewusst nicht enthalten) ----------
async function api() { throw new Error('In der Beta nicht verfügbar.'); }
async function syncStatus() { }
async function pull() { return 0; }
function schedulePush() { }
async function pushNow() { }
async function pollCloud() { return false; }
function syncInfoText() { return 'In der Beta aus.'; }
async function boot() { if (!S.welcome && !S.betaOk) welcome(); }

`, 'Server-Teil');
// Willkommen mit Zustimmung (auch für bisherige Tester, die noch nicht zugestimmt haben)
js = cut(js, "function welcome() {", "function setupSheet() {", `function welcome() {
  const fresh = !!S.welcome;
  openSheet(\`<h2>Willkommen zur CentPilot-Beta 👋</h2>
    <p>Dein Geld auf einen Blick, ohne Tabellen:</p>
    <ul class="small"><li><b>Tagesbudget:</b> so viel kannst du heute ausgeben.</li><li><b>Kaufcheck:</b> Ja, Knapp oder Nein in Sekunden.</li><li><b>Zu erledigen:</b> nur das, was wirklich ansteht.</li></ul>
    <div class="card small"><b>Kurz vorab:</b><ul class="facts"><li>🧪 Kostenlose Testversion, Fehler sind möglich.</li><li>🔒 Alles bleibt in diesem Browser. Nichts wird gesendet.</li><li>✍️ Kein Bankabruf: Du trägst selbst ein.</li><li>🚫 Keine Passwörter, PINs oder TANs eingeben.</li><li>ℹ️ Keine Finanz- oder Therapieberatung.</li></ul></div>
    <label class="chk"><input type="checkbox" id="betaOk"> <span>Ich habe die <a href="../bedingungen.html">Teilnahmebedingungen</a> und den <a href="../datenschutz.html">Datenschutzhinweis</a> gelesen und bin einverstanden.</span></label>
    <p class="note ok-hint" id="okHint" role="status">Setz zuerst das Häkchen, dann geht es los.</p>
    <div class="acts" style="flex-direction:column">\${fresh ? '<button class="btn" data-w="demo" aria-disabled="true">Erst mit Beispieldaten umschauen</button><button class="btn sec" data-w="setup" aria-disabled="true">Mit eigenem Kontostand starten</button>' : '<button class="btn" data-w="ok" aria-disabled="true">Weiter</button>'}</div>\`, root => {
    // Kein „disabled“: Ein Tipp ohne Häkchen soll sagen, was fehlt, statt still nichts zu tun.
    const ok = root.querySelector('#betaOk'), bs = root.querySelectorAll('[data-w]'), hint = root.querySelector('#okHint'), chk = root.querySelector('.chk');
    ok.onchange = () => { bs.forEach(b => b.setAttribute('aria-disabled', String(!ok.checked))); hint.hidden = ok.checked; if (ok.checked) chk.classList.remove('fehlt'); };
    const accept = () => {
      if (!ok.checked) { chk.classList.add('fehlt'); hint.classList.add('fehlt'); chk.scrollIntoView({ block: 'center' }); ok.focus({ preventScroll: true }); return false; }
      S.betaOk = true; S.betaSince = S.betaSince || Date.now(); return true;
    };
    if (fresh) {
      root.querySelector('[data-w=demo]').onclick = () => { if (!accept()) return; S = { ...demoData(), ...betaKeep() }; saveLocal(); closeSheet(); location.hash = '#heute'; route(); };
      root.querySelector('[data-w=setup]').onclick = () => { if (accept()) setupSheet(); };
    } else root.querySelector('[data-w=ok]').onclick = () => { if (!accept()) return; saveLocal(); closeSheet(); };
  });
}
`, 'Willkommen');
js = rep(js, "      const keep = { categories: S.categories, rules: S.rules, goals: S.goals || [], sync: S.sync && S.sync.token ? { token: S.sync.token } : undefined, syncStatus: S.syncStatus };\n      S = { ...MP.emptyState(), ...keep, cloudVer: S.cloudVer, resetAt: Date.now() };",
  "      const keep = S.demo ? {} : { categories: S.categories, rules: S.rules, goals: S.goals || [] };\n      S = { ...MP.emptyState(), ...keep, ...betaKeep(), resetAt: Date.now() };", 'Einrichten');
js = rep(js, "      save(); pushNow(true); closeSheet();", "      save(); closeSheet();", 'Einrichten ohne Sync');
// KI-Erkennung braucht einen Server: in der Beta aus (die regelbasierte Erkennung auf dem Gerät bleibt)
js = cut(js, "async function kiCheck() {", "// Vorschlag übernehmen:", "async function kiCheck() { toast('In der Beta nicht verfügbar.'); }\n", 'KI aus');
js = cut(js, "function kiBox() {", "async function kiCheck() {", "function kiBox() { return ''; } // Beta: keine KI\n", 'KI-Knopf aus');
// Firmenlogos würden fremde Server abfragen: in der Beta nur Buchstaben in Markenfarbe
js = rep(js, "const logosOn = () => { try { return localStorage.getItem(LOGO_KEY) !== 'aus'; } catch (e) { return true; } };", "const logosOn = () => false; // Beta: keine Logos aus dem Internet", 'Logos aus');
js = rep(js, 'https://icons.duckduckgo.com/ip3/', '', 'Logo-Adresse');
// Logo-Schalter in „Datenschutz & Gerät“ (Live v0.17.5): in der Beta fest aus, Schalter entfällt.
{ const a = js.indexOf("    setSwitch('logos', lo,"); if (a < 0) throw new Error('Patch "Logo-Schalter" passt nicht.'); const b = js.indexOf('\n', a) + 1; n++; js = js.slice(0, a) + js.slice(b); }
js = rep(js, "\n    + `<a class=\"btn sec full setlink\" href=\"#mehr/daten\"", "\n    `<a class=\"btn sec full setlink\" href=\"#mehr/daten\"", 'Logo-Schalter: Verkettung');
// Verbotenes darf nicht übrig bleiben (Datenschutz-Scan prüft zusätzlich)
for (const bad of [/supabase/i, /SYNC_URL/, /x-mp-token/, /\bfetch\s*\(/, /SpeechRecognition\s*\|\|/, /linkSheet/]) if (bad.test(js)) throw new Error('In der Beta verboten: ' + bad);
js = rep(js, "async function boot() { if (!S.welcome && !S.betaOk) welcome(); }", maint + "async function boot() { if (await maintenanceCheck()) return; if (!S.welcome && !S.betaOk) welcome(); }", 'Wartung beim Start');
js = rep(js, '<button class="btn" onclick="location.reload()">Nochmal versuchen</button>', '<a class="btn" href="./">Nochmal versuchen</a>', 'Wartung Knopf ohne Inline-Skript');
fs.writeFileSync(path.join(root, 'app/app.js'), js);
fs.writeFileSync(path.join(root, 'app/core.js'), read('core.js'));
// Tarif-Seite (Patch 30-tarif): Lizenz-Kern ohne Netz. Flags aus = Beta, alles frei, keine Preise, keine Kaufknöpfe.
if (js.includes('function viewTarif()')) fs.writeFileSync(path.join(root, 'app/license.js'), fs.readFileSync(path.join(live, 'billing/license.js'), 'utf8').replace('in Deno/Supabase (import', 'auf dem Server (import'));
// Wartungsseite für die Beta: strenge CSP, kein Inline-Skript
let wart = read('wartung.html');
wart = rep(wart, '<meta name="robots" content="noindex">', '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; connect-src \'self\'; base-uri \'none\'; form-action \'none\'">\n<meta name="robots" content="noindex">', 'Wartung CSP');
wart = rep(wart, '<button type="button" onclick="location.href=\'./\'">Nochmal versuchen</button>', '<a class="btn" href="./">Nochmal versuchen</a>', 'Wartung Knopf');
wart = wart.replace('button{', 'a.btn{display:inline-block;line-height:48px;text-decoration:none;');
fs.writeFileSync(path.join(root, 'app/wartung.html'), wart);
fs.writeFileSync(path.join(root, 'app/wartung.json'), read('wartung.json'));
fs.writeFileSync(path.join(root, 'app/app.css'), read('app.css') + `
/* Beta */
.beta-note{border-left:4px solid var(--acc)}
.beta-note .acts .btn{text-align:center;text-decoration:none}
.chk{display:flex;gap:10px;align-items:flex-start;margin:12px 0;font-size:.92rem}
.chk input{width:22px;height:22px;flex:none;margin-top:2px}
.chk.fehlt{outline:3px solid var(--acc);outline-offset:6px;border-radius:8px}
.ok-hint{margin:0 0 10px;text-align:center}
.ok-hint.fehlt{color:var(--txt,inherit);font-weight:700;font-size:1rem}
.btn[aria-disabled=true]{opacity:.5}
.beta-karten>.card{margin:0}
.beta-karten{gap:10px}
.facts{list-style:none;margin:6px 0 0;padding:0}
.facts li{margin:4px 0}
.tag+.tag{margin-left:6px}
`);
console.log(`App aus Live-Version v${ver} gebaut: ${n} Änderungen. Jetzt Versionen erhöhen (config.js, app/sw.js, app/index.html ?v=) und npm test.`);
