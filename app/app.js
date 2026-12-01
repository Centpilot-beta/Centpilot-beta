/* MoneyPilot BETA – erzeugt von tools/build-app.mjs aus Live-App v0.9.4. Nicht von Hand ändern.
   Kein Server, kein Bankabruf, kein Gerätesync, keine Browser-Spracherkennung. Daten bleiben im Browser des Testers. */
{
const KEY = 'moneypilot.public-beta.v1';
const CFG = window.MP_BETA || {};
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const eur0 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const fm = x => (typeof S !== 'undefined' && S && S.settings && S.settings.round ? eur0 : eur).format(x || 0); // Einstellung „Beträge runden“
const fm0 = x => eur0.format(Math.round(x || 0));
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const dDE = s => s ? s.split('-').reverse().join('.') : '';
const dShort = s => { if (!s) return ''; const d = new Date(s + 'T12:00:00'); return `${WD[d.getDay()]} ${s.slice(8)}.${s.slice(5, 7)}.`; };
const monthName = s => `${MONTHS[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`;
const num = v => { if (typeof v === 'number') return v; const n = MP.parseAmount(String(v)); return Number.isFinite(n) ? n : 0; };

// ---------- Speicher ----------
let S;
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { S = JSON.parse(raw); return; } } catch (e) { /* privat/gesperrt */ }
  S = MP.emptyState(); S.welcome = true;
}
let applying = false;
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
const betaKeep = () => ({ betaOk: S.betaOk, betaSince: S.betaSince || Date.now(), fbDone: S.fbDone, fbLater: S.fbLater });
// Sync-Zustand früh anlegen: save() kann schon beim Start (Migration) einen Upload planen
let pushT = null, pushing = false, pushAgain = false;
function saveLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Speichern nicht möglich. Bitte Backup exportieren.'); }
}
function save() {
  if (!applying) { S.mt = Date.now(); if (S.sync && S.sync.token && !S.demo) { S.cloudDirty = true; schedulePush(); } }
  saveLocal();
}
load();
// Keine Beispieldaten mehr: alter Demo-Stand wird durch einen leeren Start ersetzt (Sync-Passwort bleibt)
delete S.sync; delete S.syncStatus;
['goals', 'corrections', 'wishlist'].forEach(k => { if (!Array.isArray(S[k])) S[k] = []; });
if (!S.deleted) S.deleted = {};
if (!S.demo) S.settings.testDate = ''; // Beta: Beispieltag der Demo behalten
// Migration: Kategorie "Umbuchung" (zählt nicht als Ein-/Ausgabe) nachrüsten
if (!S.categories.some(c => c.type === 'transfer')) {
  S.categories.push({ name: 'Umbuchung', type: 'transfer', limit: null, active: true });
  const fresh = MP.emptyState().rules.filter(r => r.cat === 'Umbuchung' && !S.rules.some(x => x.word === r.word));
  S.rules.unshift(...fresh);
  save();
}
// Migration v0.9: Einnahmearten (Prämie, Zuschuss), passende Regeln und Liste „Regelmäßige Einnahmen“ nachrüsten
function migrateIncome() {
  if (!Array.isArray(S.incomes)) S.incomes = [];
  let changed = false;
  const fresh = MP.emptyState();
  fresh.categories.filter(c => c.type === 'in' && !S.categories.some(x => x.name === c.name)).forEach(c => {
    const at = S.categories.map(x => x.type).lastIndexOf('in');
    S.categories.splice(at + 1, 0, { ...c }); changed = true;
  });
  const newRules = fresh.rules.filter(r => ['Prämie', 'Zuschuss'].includes(r.cat) && !S.rules.some(x => x.word === r.word));
  if (newRules.length) {
    const at = S.rules.findIndex(r => r.word === 'ERSTATTUNG');
    S.rules.splice(at >= 0 ? at + 1 : S.rules.length, 0, ...newRules); changed = true;
  }
  return changed;
}
if (migrateIncome()) save();
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { }

let ui = { month: null, filter: 'alle', price: '', imp: null };
let C;

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2600);
}

// ---------- Router ----------
const VIEWS = { heute: viewToday, umsaetze: viewTx, import: viewImport, mehr: viewMore };
function route() {
  const [v, sub] = (location.hash.slice(1) || 'heute').split('/');
  const fn = VIEWS[v] || viewToday;
  C = MP.compute(S);
  $('#demoTag').hidden = !S.demo;
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === (VIEWS[v] ? v : 'heute')));
  updateBack();
  try { $('#view').innerHTML = ((VIEWS[v] ? v : 'heute') === 'heute' ? betaBanner() : '') + fn(sub); bind(v, sub); }
  catch (e) { console.error(e); $('#view').innerHTML = `<div class="card"><b>Diese Seite konnte nicht angezeigt werden.</b><p>Deine Daten sind sicher. Bitte einmal neu laden.</p><p><button class="btn" onclick="location.reload()">Neu laden</button></p><small style="opacity:.6">${esc(e.message)}</small></div>`; }
}

// ---------- Navigation: Zurück-Taste, Zurückwischen (iPhone), Zurück-Geste (Android) ----------
// Verlauf bleibt flach: Heute → Tab → Unterseite. Zurück führt aus jedem Tab wieder zur Startseite.
const hashOf = h => '#' + ((h || '').replace(/^#/, '') || 'heute');
const parentOf = h => { const [v, sub] = hashOf(h).slice(1).split('/'); if (sub) return '#' + v; return v === 'heute' || !VIEWS[v] ? '' : '#heute'; };
const BACK_LABEL = { '#heute': 'Heute', '#umsaetze': 'Umsätze', '#import': 'Import', '#mehr': 'Mehr' };
let navIdx = (history.state && history.state.mp) || 0; // Position im eigenen Verlauf (0 = Einstieg)
let navPending = null;
const scrollMem = {};
function afterNav(keepScroll) {
  ui.showAll = false; route();
  window.scrollTo(0, keepScroll && scrollMem[navIdx + location.hash] || 0);
}
function nav(h, replace) {
  h = hashOf(h);
  if (!$('#sheet').hidden && !S.welcome) closeSheet();
  if (h === hashOf(location.hash)) { afterNav(false); return; }
  if (h === parentOf(location.hash)) { goBack(); return; } // ‹ Mehr usw. = echtes Zurück
  scrollMem[navIdx + location.hash] = window.scrollY;
  const isTab = !h.includes('/');
  if (isTab && h === '#heute' && navIdx > 0) { history.go(-navIdx); return; } // zurück an den Anfang
  if (isTab && navIdx > 1) { navPending = h; history.go(-(navIdx - 1)); return; } // Unterseiten aufräumen, dann Tab setzen
  const fromTop = !location.hash.includes('/'), fromHome = hashOf(location.hash) === '#heute';
  if (replace || (isTab && fromTop && !fromHome) || (isTab && navIdx === 1)) history.replaceState({ mp: navIdx }, '', h);
  else history.pushState({ mp: ++navIdx }, '', h);
  afterNav(false);
}
function goBack() {
  if (!$('#sheet').hidden) { if (S.welcome) return false; closeSheet(); return true; }
  const p = parentOf(location.hash);
  if (!p) return false;
  if (navIdx > 0) history.back(); else { history.replaceState({ mp: 0 }, '', p); afterNav(false); }
  return true;
}
window.addEventListener('popstate', () => {
  navIdx = (history.state && history.state.mp) || 0;
  if (!$('#sheet').hidden && !S.welcome) closeSheet(); // Android-Zurück schließt zuerst das Fenster
  if (navPending) { const h = navPending; navPending = null; history.replaceState({ mp: navIdx }, '', h); afterNav(false); return; }
  afterNav(true);
});
// Alle internen Links (#…) über nav(), damit der Verlauf sauber bleibt
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
  e.preventDefault(); nav(a.getAttribute('href'));
});
$('#backBtn').addEventListener('click', () => goBack());
function updateBack() {
  const p = parentOf(location.hash), b = $('#backBtn');
  b.hidden = !p; $('.logo').hidden = !!p;
  if (p) { b.querySelector('span').textContent = BACK_LABEL[p] || 'Zurück'; b.setAttribute('aria-label', 'Zurück zu ' + (BACK_LABEL[p] || 'vorher')); }
}
// Zurückwischen vom linken Rand: nur als installierte App (iPhone-Homescreen). Safari/Chrome im Browser haben eigene Geste.
const standalone = () => window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
let sw = null;
const edge = document.createElement('div'); edge.className = 'edge'; edge.setAttribute('aria-hidden', 'true'); edge.textContent = '‹'; document.body.appendChild(edge);
window.addEventListener('touchstart', e => {
  sw = null;
  if (!standalone() || e.touches.length !== 1) return;
  const t = e.touches[0];
  if (t.clientX > 30) return;
  if (!parentOf(location.hash) && ($('#sheet').hidden || S.welcome)) return;
  sw = { x: t.clientX, y: t.clientY, h: location.hash, dx: 0, on: false };
}, { passive: true });
window.addEventListener('touchmove', e => {
  if (!sw) return;
  const t = e.touches[0]; sw.dx = t.clientX - sw.x; const dy = Math.abs(t.clientY - sw.y);
  if (!sw.on && dy > 24 && dy > sw.dx) { sw = null; edge.style.opacity = 0; return; } // senkrechtes Scrollen
  if (sw.dx > 10) { sw.on = true; edge.style.opacity = Math.min(1, sw.dx / 80); edge.style.transform = `translate(${Math.min(sw.dx, 90) - 40}px,-50%)`; }
}, { passive: true });
function swEnd() {
  if (sw && sw.on && sw.dx > 80 && location.hash === sw.h) goBack();
  sw = null; edge.style.opacity = 0; edge.style.transform = '';
}
window.addEventListener('touchend', swEnd); window.addEventListener('touchcancel', () => { sw = null; edge.style.opacity = 0; });
function betaBanner() {
  if (S.welcome) return '';
  if (S.demo) return '<div class="card beta-note"><b>Du siehst erfundene Beispieldaten.</b> <span class="small">Probier ruhig alles aus.' + (S.settings.testDate ? ' Beispieltag: ' + dDE(S.settings.testDate) + '.' : '') + '</span><div class="acts"><button class="btn" data-act="betaOwn">Mit eigenem Kontostand starten</button></div></div>';
  const days = S.betaSince ? (Date.now() - S.betaSince) / 864e5 : 0;
  if (!S.fbDone && days >= 7 && !(S.fbLater > Date.now())) return '<div class="card beta-note"><b>Kurzes Feedback? 🙏</b> <span class="small">Du testest seit einer Woche. Etwa 3 Minuten.</span><div class="acts"><a class="btn" href="../feedback.html" data-act="fbGo">Feedback geben</a><button class="btn sec" data-act="fbLater">Später</button></div></div>';
  return '';
}
function refresh() { save(); route(); checkBadges(); }
function tomb(id) { if (id) { S.deleted = S.deleted || {}; S.deleted[id] = Date.now(); } }

// ---------- HEUTE ----------
const MOODS = [['freude', '😊', 'Freude'], ['impuls', '⚡', 'Impuls'], ['reue', '😕', 'Reue']];
const moodLabel = m => { const x = MOODS.find(y => y[0] === m); return x ? `${x[1]} ${x[2]}` : ''; };
function viewCalm() {
  const ok = C.rest >= 0;
  return `<section class="calm" aria-live="polite">
    <p class="calm-big">${ok ? `Du hast noch <b>${fm0(C.rest)}</b> bis Monatsende.` : `Bis Monatsende fehlen <b>${fm0(-C.rest)}</b>.`}</p>
    <p class="calm-sub">${ok ? `Das sind etwa ${fm0(C.daily)} pro Tag. Alles andere kann warten.` : 'Heute nichts Neues kaufen. Das reicht für heute.'}</p>
  </section>
  <div class="acts"><button class="btn sec" data-act="showAll">Alles anzeigen</button><button class="btn sec" data-act="calmOff">Ruhig-Modus aus</button></div>`;
}
function viewToday() {
  if (S.settings.calm && !ui.showAll) return viewCalm();
  const lightTxt = { green: 'Alles<br>gut', yellow: 'Lang&shy;samer', red: 'Pause' }[C.light];
  const say = {
    green: 'Du liegst im Plan. Mehr musst du heute nicht tun.',
    yellow: C.rest < C.buffer ? `Es wird eng: weniger als ${fm0(C.buffer)} Puffer bis Monatsende.` : 'Du gibst gerade schneller aus, als der Monat vergeht.',
    red: 'Der Monat ist gerade im Minus. Das lässt sich aufholen, ein Tag nach dem anderen.',
  }[C.light];
  const share = Math.min(1, Math.max(0, C.spentShare));
  const todos = todoList();
  return `
  <div class="h1row"><h1>${C.light === 'red' ? 'Heute lieber nichts kaufen' : 'Heute frei verfügbar'}</h1>${S.settings.calm ? '<button class="pill on" data-act="calmBack" aria-pressed="true" title="Zurück zur ruhigen Ansicht">🌙 Ruhig-Modus: an</button>' : '<button class="pill" data-act="calmOn" aria-pressed="false" title="Nur das Wichtigste zeigen">🌙 Ruhig-Modus: aus</button>'}</div>
  ${viewChoice()}
  <section class="hero" aria-label="Tagesbudget">
    <div><div class="lbl">Pro Tag bis Monatsende</div><div class="big">${fm0(C.daily)}</div></div>
    <div class="lamp ${C.light}" role="img" aria-label="Ampel ${C.light}">${lightTxt}</div>
    <div class="meter" title="Anteil ausgegeben vs. Monat vergangen"><i style="width:${(share * 100).toFixed(1)}%"></i><b style="left:${(C.monthGone * 100).toFixed(1)}%"></b></div>
    <div class="sub"><span>Rest im Monat: <b>${fm(C.rest)}</b></span><span>${C.daysLeft} ${C.daysLeft === 1 ? "Tag" : "Tage"} übrig</span></div>
  </section>
  <p class="say">${say}</p>
  ${nextIncomeHtml()}

  <h2>Kann ich mir das leisten?</h2>
  <form class="card buy" id="buyForm" autocomplete="off">
    <label for="price">Preis eintippen</label>
    <div class="row"><input id="price" class="money-in" inputmode="decimal" placeholder="0,00 €" value="${esc(ui.price)}"></div>
    <div id="verdict">${verdictHtml()}</div>
  </form>
  ${achRow()}

  <h2>Zu erledigen ${todos.length ? `<span class="chip warn">${todos.length}</span>` : ''}</h2>
  <div class="list">${todos.length ? todos.map(t => `<a class="li" href="${t.href || '#heute'}" ${t.act ? `data-act="${t.act}" data-arg="${esc(t.arg || '')}"` : ''}><span class="dot ${t.lvl}"></span><span class="main"><span class="t">${esc(t.t)}</span><span class="s">${esc(t.s)}</span></span><span aria-hidden="true">›</span></a>`).join('') : '<div class="empty">Nichts offen. 👍</div>'}</div>

  <h2>Nächste 7 Tage</h2>
  <div class="list">${soonAll().length ? soonAll().map(i => i.type === 'Einnahme'
    ? `<div class="li"><span class="dot ${i.late ? 'warn' : 'ok'}"></span><span class="main"><span class="t">${esc(i.name)}</span><span class="s">${i.late ? 'Noch nicht da? Prüfen' : i.date === C.now ? 'Heute' : dShort(i.date)} · Einnahme erwartet</span></span><span class="amt pos">${fm(i.amount)}</span></div>`
    : `<div class="li"><span class="dot ${i.overdue ? 'bad' : ''}"></span><span class="main"><span class="t">${esc(i.name)}</span><span class="s">${i.overdue ? 'Überfällig? Prüfen' : i.date === C.now ? 'Heute' : dShort(i.date)} · ${esc(i.type)}</span></span><span class="amt">${fm(-i.amount)}</span></div>`).join('') : '<div class="empty">Nichts fällig in den nächsten 7 Tagen.</div>'}</div>

  <h2>Budget-Töpfe</h2>
  <div class="list">${C.pots.length ? C.pots.slice().sort((a, b) => b.share - a.share).filter((p, i) => p.spent > 0 || i < 3).map(potHtml).join('') : '<div class="empty">Noch keine Limits. Unter Mehr → Kategorien kannst du Monatslimits setzen.</div>'}</div>
  ${goalsHtml()}
  ${S.settings.calm ? '<div class="acts"><button class="btn sec" data-act="calmBack">Zurück zur ruhigen Ansicht</button></div>' : ''}`;
}
function viewChoice() {
  if (S.settings.viewChosen || S.welcome) return '';
  return `<div class="card choice"><b>Wie möchtest du MoneyPilot sehen?</b>
    <div class="acts"><button class="btn sec" data-act="viewPick" data-arg="calm">🌙 Ruhig<small>nur ein Satz</small></button><button class="btn sec" data-act="viewPick" data-arg="all">📊 Alles<small>Zahlen und Listen</small></button></div>
    <p class="note" style="margin:6px 0 0">Jederzeit änderbar: Mehr → Einstellungen.</p></div>`;
}
function soonAll() {
  return [...C.soon, ...C.incomingSoon.filter(i => !i.received)].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
}
function nextIncomeHtml() {
  const n = C.nextIncome;
  if (!n) return '';
  const days = MP.dayNum(n.date) - MP.dayNum(C.now);
  const when = days === 0 ? 'heute' : days === 1 ? 'morgen' : `in ${days} Tagen (${dShort(n.date)})`;
  const icon = (MP.INCOME_TYPES.find(x => x[0] === n.cat) || ['', '💶'])[1];
  return `<a class="incnext" href="#mehr/incomes"><span>${icon} Nächste Einnahme: <b>${esc(n.name)}</b> ${when} · ${fm0(n.amount)}</span><small>Zählt fürs Budget, sobald das Geld da ist.</small></a>`;
}
function potHtml(p) {
  const cls = p.share > 1 ? 'bad' : p.share > C.monthGone + 0.15 ? 'warn' : '';
  return `<div class="pot"><div class="h"><span>${esc(p.name)}</span><span class="amt">${p.share > 1 ? `${fm0(p.spent)} von ${fm0(p.limit)}` : `noch ${fm0(p.limit - p.spent)} von ${fm0(p.limit)}`}</span></div><div class="bar"><i class="${cls}" style="width:${Math.min(100, p.share * 100).toFixed(1)}%"></i></div>${p.share > 1 ? `<div class="small" style="color:var(--red);margin-top:4px">${fm0(p.spent - p.limit)} über Limit</div>` : ''}</div>`;
}
function achRow() {
  const A = MP.achievements(S, C), got = A.badges.filter(b => b.got).length;
  if (!A.moodCount && !got) return '';
  return `<a class="achrow" href="#mehr/erfolge">${A.moodCount ? `<span>🔥 <b>${A.noImpulseDays}</b> ${A.noImpulseDays === 1 ? 'Tag' : 'Tage'} ohne Impulskauf</span>` : ''}<span>🏅 ${got} von ${A.badges.length} Abzeichen</span><span aria-hidden="true">›</span></a>`;
}
function checkBadges() {
  const A = MP.achievements(S, C); S.badgesSeen = S.badgesSeen || [];
  const fresh = A.badges.filter(b => b.got && !S.badgesSeen.includes(b.id));
  if (!fresh.length) return;
  S.badgesSeen.push(...fresh.map(b => b.id)); saveLocal();
  setTimeout(() => toast(`${fresh[0].icon} Neues Abzeichen: ${fresh[0].name}`), 900);
}
function viewErfolge() {
  const A = MP.achievements(S, C);
  const recent = C.tx.filter(t => t.amount < 0 && !t.transfer && !t.mood && t.date >= MP.addDays(C.now, -7)).slice(-6).reverse();
  const moodLine = k => { const [, i, l] = MOODS.find(x => x[0] === k); return `<div><span>${i} ${l}</span><b>${A.moods[k]}×</b><span class="small mut">${fm0(A.moodSum[k])}</span></div>`; };
  const total = A.moods.freude + A.moods.impuls + A.moods.reue;
  const tip = !total ? 'Noch keine Gefühle notiert. Unten kannst du deine letzten Ausgaben bewerten.' : A.moods.impuls + A.moods.reue >= A.moods.freude ? `Diesen Monat waren ${fm0(A.moodSum.impuls + A.moodSum.reue)} Impuls- oder Reue-Käufe. Die Merkliste (24 Stunden warten) hilft dabei.` : 'Die meisten Käufe fühlen sich gut an. Weiter so.';
  return `<a href="#mehr" class="small" style="color:var(--accInk);text-decoration:none">‹ Mehr</a><h1>Stimmung & Erfolge</h1>
  <div class="sumrow"><div><span>Ohne Impulskauf</span><b>${A.noImpulseDays} ${A.noImpulseDays === 1 ? 'Tag' : 'Tage'}</b></div><div><span>Monate im Plus</span><b>${A.plusStreak} am Stück</b></div><div><span>Durch Merkliste gespart</span><b>${fm0(A.wishSaved)}</b></div></div>
  <h2>Gefühl bei Käufen (dieser Monat)</h2>
  <div class="sumrow">${['freude', 'impuls', 'reue'].map(moodLine).join('')}</div>
  <p class="say" style="margin-top:0">${tip}</p>
  <h2>Letzte Ausgaben bewerten</h2>
  <div class="list">${recent.length ? recent.map(t => `<div class="li"><span class="main"><span class="t">${esc(t.payee || t.purpose || 'Ohne Namen')}</span><span class="s">${dShort(t.date)} · ${fm(t.amount)}</span></span><span class="moods">${MOODS.map(([k, i, l]) => `<button class="moodbtn" data-act="mood" data-arg="${esc(t.id)}|${k}" aria-label="${l}" title="${l}">${i}</button>`).join('')}</span></div>`).join('') : '<div class="empty">Alles bewertet. 👍</div>'}</div>
  <h2>Abzeichen</h2>
  <div class="badges">${A.badges.map(b => `<div class="badge${b.got ? ' got' : ''}"><span class="bi">${b.icon}</span><b>${esc(b.name)}</b><span class="small mut">${b.got ? 'Geschafft' : esc(b.hint)}</span></div>`).join('')}</div>`;
}
function goalInfo(g) {
  const left = Math.max(0, (g.target || 0) - (g.saved || 0));
  let perMonth = null;
  if (g.due && left > 0) { const months = Math.max(1, (+g.due.slice(0, 4) - +C.now.slice(0, 4)) * 12 + (+g.due.slice(5, 7) - +C.now.slice(5, 7))); perMonth = left / months; }
  return { left, perMonth, share: g.target ? Math.min(1, (g.saved || 0) / g.target) : 0 };
}
function goalsHtml() {
  const gs = S.goals || [];
  if (!gs.length) return '';
  return `<h2>Sparziele</h2><div class="list">${gs.map((g, i) => { const x = goalInfo(g); return `<button class="pot li" style="display:block" data-act="entEdit" data-arg="goals|${i}"><div class="h"><span>${esc(g.name)}</span><span class="amt">${fm0(g.saved)} / ${fm0(g.target)}</span></div><div class="bar"><i class="${x.share >= 1 ? '' : ''}" style="width:${(x.share * 100).toFixed(1)}%;${x.share >= 1 ? 'background:var(--green)' : ''}"></i></div><div class="small mut" style="margin-top:4px">${x.left <= 0 ? 'Geschafft 🎉' : x.perMonth ? `Noch ${fm0(x.left)} · ca. ${fm0(x.perMonth)} pro Monat bis ${dDE(g.due)}` : `Noch ${fm0(x.left)}`}</div></button>`; }).join('')}</div>`;
}
function verdictHtml() {
  const v = MP.buyCheck(C, num(ui.price));
  if (!v) return '<p class="note">Du bekommst sofort eine klare Antwort: Ja, Knapp oder Nein.</p>';
  if (v.verdict === 'nein') return `<div class="verdict nein"><b>Nein</b>Dann fehlen dir bis Monatsende ${fm0(v.missing)}.</div>`;
  if (v.verdict === 'knapp') return `<div class="verdict knapp"><b>Knapp</b>Schlaf eine Nacht drüber (24-Stunden-Regel). Danach blieben ${fm0(v.dailyAfter)} pro Tag.</div>
    <div class="acts"><button type="button" class="btn sec" data-act="wish">Auf Merkliste (24 h)</button></div>`;
  return `<div class="verdict ja"><b>Ja</b>Danach bleiben dir ${fm0(v.dailyAfter)} pro Tag.</div>
    <div class="acts"><button type="button" class="btn" data-act="bought">Gekauft – eintragen</button></div>`;
}
function todoList() {
  const out = [];
  C.overdue.forEach(i => out.push({ lvl: 'bad', t: `${i.name}: Abbuchung fehlt`, s: `Fällig am ${dDE(i.date)} · ${fm(i.amount)}. Kontoauszug importieren oder prüfen.`, href: '#import' }));
  C.incomeLate.forEach(i => out.push({ lvl: 'warn', t: `${i.name}: noch nicht da?`, s: `Erwartet am ${dDE(i.date)} · ${fm(i.amount)}. Sobald es auf dem Konto ist, eintragen oder Bankabruf abwarten.`, act: 'incBook', arg: i.name }));
  if (C.daysSinceTx >= 7) out.push({ lvl: 'warn', t: 'Kontoauszug importieren', s: C.lastTx ? `Letzter Umsatz vor ${C.daysSinceTx} Tagen` : 'Noch keine Umsätze', href: '#import' });
  if (C.uncategorized) out.push({ lvl: 'warn', t: `${C.uncategorized} ${C.uncategorized === 1 ? 'Umsatz' : 'Umsätze'} ohne Kategorie`, s: 'Antippen und einsortieren', href: '#umsaetze/hinweis' });
  if (C.duplicates) out.push({ lvl: 'bad', t: `${C.duplicates} ${C.duplicates === 1 ? 'mögliche Doppelbuchung' : 'mögliche Doppelbuchungen'}`, s: 'Prüfen und doppelte löschen', href: '#umsaetze/hinweis' });
  C.aboCandidates.forEach(a => out.push({ lvl: 'warn', t: `Mögliches Abo: ${a.payee}`, s: `${fm(a.amount)} wiederholt. Anlegen oder kündigen?`, href: '#mehr/recurring', act: 'aboNew', arg: a.payee + '|' + a.amount }));
  C.pots.filter(p => p.share > 1).forEach(p => out.push({ lvl: 'bad', t: `Topf ${p.name} überzogen`, s: `${fm0(p.spent - p.limit)} über Limit`, href: '#umsaetze' }));
  (S.syncStatus || []).forEach(b => {
    const left = b.valid_until ? Math.floor((Date.parse(b.valid_until) - Date.now()) / 864e5) : 999;
    if (b.last_error) out.push({ lvl: 'bad', t: `Bankabruf ${b.bank}: Fehler`, s: b.last_error, href: '#mehr/bank' });
    else if (left < 14) out.push({ lvl: left < 0 ? 'bad' : 'warn', t: `${b.bank} neu bestätigen`, s: left < 0 ? 'Freigabe abgelaufen' : `Freigabe endet in ${left} Tagen`, href: '#mehr/bank' });
  });
  const now = Date.now();
  (S.wishlist || []).forEach(w => {
    const ready = now - w.ts >= 864e5;
    out.push({ lvl: ready ? '' : 'ok', t: `${ready ? 'Entscheiden' : 'Merkliste'}: ${w.what || 'Kauf'} (${fm(w.price)})`, s: ready ? '24 Stunden sind um. Noch gewollt?' : `Noch ${Math.ceil((864e5 - (now - w.ts)) / 36e5)} Std. warten`, act: 'wishOpen', arg: w.id });
  });
  return out;
}

// ---------- UMSÄTZE ----------
// Suche verzeiht einen Tippfehler pro Wort (ab 4 Buchstaben): „Reve“ findet „REWE“
function near1(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++d > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return d + (a.length - i) + (b.length - j) <= 1;
}
function fuzzyHit(hay, q) {
  if (hay.includes(q)) return true;
  const words = hay.split(/[^a-z0-9äöüß,]+/).filter(Boolean);
  return q.split(/\s+/).filter(Boolean).every(term => hay.includes(term) || (term.length >= 4 && words.some(w => near1(w.slice(0, term.length + 1), term) || near1(w, term))));
}
function txList() {
  const m = ui.month || C.cur, e = MP.monthEnd(m);
  const q = (ui.q || '').trim().toLowerCase();
  let list = q ? C.tx.filter(t => fuzzyHit([t.payee, t.purpose, t.cat, t.note, String(t.amount).replace('.', ',')].join(' ').toLowerCase(), q)) : C.tx.filter(t => t.date >= m && t.date <= e);
  if (ui.filter === 'hinweis') list = C.tx.filter(t => t.hint);
  if (ui.filter === 'aus') list = list.filter(t => t.amount < 0 && !t.transfer);
  if (ui.filter === 'ein') list = list.filter(t => t.amount > 0 && !t.transfer);
  if (ui.filter === 'umb') list = list.filter(t => t.transfer);
  if (ui.cat) list = list.filter(t => t.cat === ui.cat);
  return list;
}
function txRows(list) {
  let lastDay = '', rows = '';
  list.forEach(t => {
    if (t.date !== lastDay) { if (rows) rows += '</div>'; rows += `<div class="day">${dShort(t.date)}</div><div class="list">`; lastDay = t.date; }
    const hc = t.hint === 'Doppelt?' ? 'bad' : 'warn';
    rows += `<button class="li tx${t.transfer ? ' muted' : ''}" data-act="txEdit" data-arg="${esc(t.id)}"><span class="main"><span class="t">${esc(t.payee || t.purpose || 'Ohne Namen')}</span><span class="s">${esc(t.cat)}${t.transfer ? ' · zählt nicht' : ''}${t.ref ? ' · ' + esc(t.ref) : ''}${t.note ? ' · ' + esc(t.note) : ''}${t.mood ? ' · ' + moodLabel(t.mood) : ''}</span>${t.hint ? `<span class="chip ${hc}">${esc(t.hint)}</span>` : ''}</span><span class="amt ${t.amount > 0 ? 'pos' : ''}"><span class="dir" aria-hidden="true">${t.amount > 0 ? '↑' : '↓'}</span>${fm(t.amount)}</span></button>`;
  });
  if (rows) rows += '</div>';
  if (ui.q && list.length) { const sum = list.filter(t => !t.transfer).reduce((a, t) => a + t.amount, 0); rows = `<p class="small mut">${list.length} Treffer · Summe ${fm(sum)}</p>` + rows; }
  return rows || `<div class="list"><div class="empty">${ui.q ? 'Nichts gefunden.' : 'Keine Umsätze. Tippe auf + oder importiere einen Kontoauszug.'}</div></div>`;
}
function catBreakdown(m) {
  const e = MP.monthEnd(m), by = new Map();
  C.tx.filter(t => t.date >= m && t.date <= e && t.amount < 0 && !t.transfer).forEach(t => by.set(t.cat, (by.get(t.cat) || 0) - t.amount));
  const arr = [...by.entries()].sort((a, b) => b[1] - a[1]);
  if (!arr.length) return '';
  const max = arr[0][1], top = arr.slice(0, 6), rest = arr.slice(6).reduce((a, x) => a + x[1], 0);
  return `<details class="card" ${ui.catOpen ? 'open' : ''} id="catBox"><summary><b>Wohin ging das Geld?</b> <span class="small mut">Top ${top.length}${rest ? ` · Rest ${fm0(rest)}` : ''}</span></summary>
    <div style="margin-top:10px">${top.map(([c, v]) => `<button class="catrow${ui.cat === c ? ' on' : ''}" data-act="catPick" data-arg="${esc(c)}"><span class="h"><span>${esc(c)}</span><span class="amt">${fm0(v)}</span></span><span class="bar"><i style="width:${(v / max * 100).toFixed(1)}%"></i></span></button>`).join('')}</div>
    <p class="note">Antippen zeigt nur diese Kategorie.</p></details>`;
}
function viewTx(sub) {
  if (sub === 'hinweis') ui.filter = 'hinweis';
  const m = ui.month || C.cur;
  const e = MP.monthEnd(m);
  const mlist = C.tx.filter(t => t.date >= m && t.date <= e);
  const inc = mlist.filter(t => t.amount > 0 && !t.transfer).reduce((a, t) => a + t.amount, 0);
  const exp = -mlist.filter(t => t.amount < 0 && !t.transfer).reduce((a, t) => a + t.amount, 0);
  const rows = txRows(txList());
  return `
  <h1>Umsätze</h1>
  <input id="txQ" class="search" type="search" placeholder="Suchen: Name, Zweck, Betrag" value="${esc(ui.q || '')}" autocomplete="off">
  ${ui.filter === 'hinweis' ? '' : `<div class="monthbar"><button class="iconbtn" data-act="mPrev" aria-label="Vormonat">‹</button><b>${monthName(m)}</b><button class="iconbtn" data-act="mNext" aria-label="Nächster Monat">›</button></div>
  <div class="sumrow"><div><span>Einnahmen</span><b>${fm0(inc)}</b></div><div><span>Ausgaben</span><b>${fm0(exp)}</b></div><div title="Einnahmen minus Ausgaben"><span>Übrig</span><b>${fm0(inc - exp)}</b></div></div>
  ${catBreakdown(m)}`}
  <div class="filters">${[['alle', 'Alle'], ['aus', 'Ausgaben'], ['ein', 'Einnahmen'], ['umb', 'Umbuchungen'], ['hinweis', 'Hinweise']].map(([k, l]) => `<button data-act="filter" data-arg="${k}" aria-pressed="${ui.filter === k}">${l}</button>`).join('')}</div>
  ${ui.filter === 'hinweis' ? '<p class="small mut">Alle Monate · nur Umsätze mit Hinweis (Kategorie fehlt, doppelt?). Zurück zur Monatsansicht: „Alle“.</p>' : ''}
  ${ui.cat ? `<p class="small"><span class="chip">${esc(ui.cat)}</span> <button class="linkbtn" data-act="catPick" data-arg="">Filter aufheben</button></p>` : ''}
  <div id="txRows">${rows}</div>`;
}

// ---------- IMPORT ----------
function viewImport() {
  const p = ui.imp;
  let body = '';
  if (p) {
    const opts = sel => `<option value="-1">–</option>` + p.header.map((h, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${esc(h || 'Spalte ' + (i + 1))}</option>`).join('');
    const res = MP.toTx(p, p.map);
    const existing = new Set(S.tx.map(MP.dupKey));
    const fresh = res.ok.filter(t => !existing.has(MP.dupKey(t)));
    const dup = res.ok.length - fresh.length;
    ui.impFresh = fresh;
    body = `
    <div class="card"><b>${esc(p.name)}</b>
      <p class="mut small">${res.ok.length} Umsätze erkannt · <b>${fresh.length} neu</b> · ${dup} schon vorhanden${res.bad.length ? ` · ${res.bad.length} Zeilen übersprungen` : ''}</p>
      <details ${p.map.date < 0 || p.map.amount < 0 ? 'open' : ''}><summary class="small">Spalten prüfen</summary>
      <div class="grid2" style="margin-top:10px">
        ${[['date', 'Datum'], ['amount', 'Betrag'], ['payee', 'Empfänger'], ['purpose', 'Verwendungszweck']].map(([k, l]) => `<label class="f"><span>${l}</span><select data-map="${k}">${opts(p.map[k])}</select></label>`).join('')}
      </div></details>
      <div class="scroll"><table class="prev"><tr><th>Datum</th><th>Empfänger</th><th>Kategorie</th><th>Betrag</th></tr>
      ${fresh.slice(0, 8).map(t => `<tr><td>${dDE(t.date)}</td><td>${esc((t.payee || t.purpose).slice(0, 22))}</td><td>${esc(MP.classify(S, t).cat)}</td><td class="amt">${fm(t.amount)}</td></tr>`).join('')}
      </table></div>
      ${fresh.length > 8 ? `<p class="note">… und ${fresh.length - 8} weitere</p>` : ''}
      <div class="acts"><button class="btn sec" data-act="impCancel">Abbrechen</button><button class="btn" data-act="impGo" ${fresh.length ? '' : 'disabled'}>${fresh.length} übernehmen</button></div>
    </div>`;
  }
  return `
  <h1>Kontoauszug importieren</h1>
  <p class="mut">CSV aus dem Online-Banking laden. MoneyPilot erkennt Spalten, sortiert ein und überspringt Doppelte. Die Datei verlässt dein Gerät nicht.</p>
  ${body || `<label class="drop">CSV-Datei auswählen<input type="file" id="csvFile" accept=".csv,text/csv,text/plain"></label>`}
  <h2>So kommst du an die Datei</h2>
  <p class="small mut">CSV ist eine einfache Tabellen-Datei. Jede Bank kann sie erstellen. Tippe auf deine Bank:</p>
  <div class="list steps">
    <details><summary>Sparkasse</summary><ol><li>Im Online-Banking „Umsätze“ öffnen.</li><li>„Export“ antippen.</li><li>Format „CSV-CAMT V2“ wählen und speichern.</li><li>Hier oben „CSV-Datei auswählen“.</li></ol></details>
    <details><summary>ING</summary><ol><li>„Umsätze“ öffnen und Zeitraum wählen.</li><li>„Exportieren“ antippen, dann „CSV“.</li><li>Hier oben „CSV-Datei auswählen“.</li></ol></details>
    <details><summary>Andere Bank</summary><ol><li>In den Umsätzen nach „Export“ oder „CSV“ suchen.</li><li>Datei speichern. Auf dem iPhone liegt sie dann in „Dateien“.</li><li>Hier oben „CSV-Datei auswählen“.</li></ol></details>
  </div>`;
}

// ---------- MEHR ----------
const ENT = {
  recurring: {
    title: 'Fixkosten & Abos', hint: 'Alles, was regelmäßig abgebucht wird. Wird es gebucht, zählt es nicht doppelt.',
    fields: () => [['name', 'Name', 'text'], ['type', 'Typ', 'select', ['Fixkosten', 'Abo']], ['cat', 'Kategorie', 'select', outCats().filter(c => !trCats().includes(c))], ['amount', 'Betrag (€)', 'money'],
      ['interval', 'Wie oft?', 'select', [['1', 'monatlich'], ['3', 'vierteljährlich'], ['6', 'halbjährlich'], ['12', 'jährlich']]], ['first', 'Erste Abbuchung', 'date'], ['cancelled', 'Gekündigt zum (optional)', 'date']],
    line: r => [r.name, `${r.type} · ${({ 1: 'monatlich', 3: 'vierteljährlich', 6: 'halbjährlich', 12: 'jährlich' })[r.interval] || ''}${r.cancelled ? ' · gekündigt' : ''}`, fm(-r.amount)],
    blank: () => ({ name: '', type: 'Fixkosten', cat: 'Wohnen', amount: 0, interval: 1, first: C.now, cancelled: '' }),
  },
  incomes: {
    title: 'Regelmäßige Einnahmen', hint: 'Gehalt, Kindergeld, Rente … MoneyPilot erinnert dich, wann Geld kommt. Fürs Budget zählt es erst, wenn es wirklich da ist.',
    fields: () => [['name', 'Name', 'text'], ['cat', 'Einnahmeart', 'select', incTypeOpts()], ['amount', 'Betrag ungefähr (€)', 'money'],
      ['interval', 'Wie oft?', 'select', [['1', 'monatlich'], ['3', 'vierteljährlich'], ['6', 'halbjährlich'], ['12', 'jährlich']]], ['first', 'Nächster Eingang (Datum)', 'date'], ['end', 'Endet am (optional)', 'date']],
    line: r => [r.name, `${incLabel(r.cat)} · ${({ 1: 'monatlich', 3: 'vierteljährlich', 6: 'halbjährlich', 12: 'jährlich' })[r.interval] || ''}${r.end ? ' · bis ' + dDE(r.end) : ''}`, fm(r.amount)],
    blank: () => ({ name: '', cat: 'Gehalt', amount: 0, interval: 1, first: C.now, end: '' }),
  },
  debts: {
    title: 'Schulden', hint: 'Raten laufen über Umsätze mit passendem Bezug. Restschuld rechnet MoneyPilot.',
    fields: () => [['name', 'Name', 'text'], ['creditor', 'Gläubiger', 'text'], ['principal', 'Ursprüngliche Schuld (€)', 'money'], ['firstRate', 'Erste Rate', 'date'], ['rate', 'Monatliche Rate (€)', 'money']],
    line: d => { const x = C.debts.find(y => y.id === d.id) || d; return [d.name, `Rest ${fm(x.rest)}${x.months ? ` · noch ca. ${x.months} Monate` : ''}`, fm(-d.rate)]; },
    blank: () => ({ name: '', creditor: '', principal: 0, firstRate: C.now, rate: 0 }),
  },
  rules: {
    title: 'Regeln', hint: 'Kommt das Suchwort in Empfänger oder Zweck vor, wird einsortiert. Die erste passende Regel gewinnt: Spezielles nach oben.', ordered: true,
    fields: () => [['word', 'Suchwort', 'text'], ['cat', 'Kategorie', 'select', allCats()], ['ref', 'Bezug (optional)', 'select', [['', '–'], ...refs()]]],
    line: r => [r.word, r.cat + (r.ref ? ' · ' + r.ref : ''), ''],
    blank: () => ({ word: '', cat: 'Sonstige Ausgaben', ref: '' }),
  },
  goals: {
    title: 'Sparziele', hint: 'Ein Ziel, ein Betrag. Trag ein, was du schon zurückgelegt hast. MoneyPilot rechnet aus, wie viel pro Monat nötig ist.',
    fields: () => [['name', 'Wofür?', 'text'], ['target', 'Zielbetrag (€)', 'money'], ['saved', 'Schon gespart (€)', 'money'], ['due', 'Bis wann? (optional)', 'date']],
    line: g => { const x = goalInfo(g); return [g.name, x.left <= 0 ? 'Geschafft' : x.perMonth ? `ca. ${fm0(x.perMonth)} pro Monat` : `noch ${fm0(x.left)}`, `${fm0(g.saved)} / ${fm0(g.target)}`]; },
    blank: () => ({ name: '', target: 0, saved: 0, due: '' }),
  },
  categories: {
    title: 'Kategorien', hint: 'Limit = dein Monatsbudget für diese Kategorie. Es erscheint als Topf auf „Heute“.',
    fields: () => [['name', 'Name', 'text'], ['type', 'Art', 'select', [['out', 'Ausgabe'], ['in', 'Einnahme'], ['transfer', 'Umbuchung (zählt nicht)']]], ['limit', 'Monatslimit (€, optional)', 'money'], ['active', 'Aktiv', 'select', [['true', 'Ja'], ['false', 'Nein']]]],
    line: c => [c.name, ({ in: 'Einnahme', out: 'Ausgabe', transfer: 'Umbuchung, zählt nicht' })[c.type] || 'Ausgabe' + (c.active === false ? ' · inaktiv' : ''), c.limit ? 'Limit ' + fm0(c.limit) : ''],
    blank: () => ({ name: '', type: 'out', limit: null, active: true }),
  },
};
const trCats = () => S.categories.filter(c => c.type === 'transfer' && c.active !== false).map(c => c.name);
const outCats = () => S.categories.filter(c => c.type === 'out' && c.active !== false).map(c => c.name).concat(trCats());
const inCats = () => S.categories.filter(c => c.type === 'in' && c.active !== false).map(c => c.name).concat(trCats());
const allCats = () => S.categories.filter(c => c.active !== false).map(c => c.name);
const refs = () => [...S.recurring.map(r => r.name), ...(S.incomes || []).map(r => r.name), ...S.debts.map(d => d.name)].filter(Boolean).map(n => [n, n]);
const incLabel = cat => (MP.INCOME_TYPES.find(x => x[0] === cat) || [cat, '', cat])[2];
// Einnahmearten: feste Reihenfolge zuerst, danach eigene Einnahme-Kategorien
const incTypeOpts = () => { const own = S.categories.filter(c => c.type === 'in' && c.active !== false).map(c => c.name); return [...MP.INCOME_TYPES.filter(x => own.includes(x[0])).map(x => [x[0], `${x[1]} ${x[2]}`]), ...own.filter(n => !MP.INCOME_TYPES.some(x => x[0] === n)).map(n => [n, n])]; };

function viewMore(sub) {
  if (sub && ENT[sub]) {
    const E = ENT[sub], arr = S[sub];
    return `<a href="#mehr" class="small" style="color:var(--accInk);text-decoration:none">‹ Mehr</a><h1>${E.title}</h1><p class="mut small">${E.hint}</p>
    <div class="list">${arr.length ? arr.map((x, i) => { const [t, s, a] = E.line(x); return `<button class="li" data-act="entEdit" data-arg="${sub}|${i}"><span class="main"><span class="t">${esc(t)}</span><span class="s">${esc(s)}</span></span><span class="amt">${esc(a)}</span></button>`; }).join('') : '<div class="empty">Noch nichts angelegt.</div>'}</div>
    <button class="btn full" data-act="entNew" data-arg="${sub}">+ Neu</button>`;
  }
  if (sub === 'erfolge') return viewErfolge();
  if (sub === 'einstellungen') {
    const st = S.settings;
    return `<a href="#mehr" class="small" style="color:var(--accInk);text-decoration:none">‹ Mehr</a><h1>Einstellungen</h1>
    <form id="setForm" class="card">
      <label class="f"><span>Kontostand am Stichtag (€)</span><input name="startBalance" inputmode="decimal" value="${esc(String(st.startBalance).replace('.', ','))}"><small>Wie viel war am Stichtag auf dem Konto?</small></label>
      <label class="f"><span>Stichtag</span><input type="date" name="startDate" value="${esc(st.startDate)}"><small>Ab diesem Tag zählen Umsätze für den Kontostand.</small></label>
      <label class="f"><span>Sicherheitspuffer (€)</span><input name="buffer" inputmode="decimal" value="${esc(String(st.buffer).replace('.', ','))}"><small>Darunter springt die Ampel auf Gelb.</small></label>
      <label class="f check"><input type="checkbox" name="calm" ${st.calm ? 'checked' : ''}> <span>Ruhig-Modus: „Heute“ zeigt nur einen Satz</span></label>
      <label class="f check"><input type="checkbox" name="round" ${st.round ? 'checked' : ''}> <span>Beträge runden: ganze Euro statt Cent</span></label>
      <button class="btn full">Speichern</button>
    </form>
    <h2>Kontostand stimmt nicht?</h2>
    <form id="corrForm" class="card">
      <label class="f"><span>Echter Kontostand heute (€)</span><input name="real" inputmode="decimal" placeholder="${esc(fm(C.M.close))}"><small>MoneyPilot bucht die Differenz als Korrektur in diesen Monat.</small></label>
      <button class="btn sec full">Korrigieren</button>
    </form>`;
  }
  if (sub === 'bank') {
    return `<a href="#mehr" class="small" style="color:var(--accInk);text-decoration:none">‹ Mehr</a><h1>Bankabruf & Sync</h1>
    <div class="card"><p><b>In der Beta ausgeschaltet.</b></p><p class="small mut">Die Beta sendet nichts an einen Server. Eigene Umsätze trägst du per Hand ein (+) oder lädst eine CSV-Datei aus deinem Online-Banking (<a href="#import">Import</a>). Automatischer Bankabruf und Geräteabgleich sind für später geplant.</p></div>`;
  }
  if (sub === 'daten') {
    return `<a href="#mehr" class="small" style="color:var(--accInk);text-decoration:none">‹ Mehr</a><h1>Daten</h1>
    <div class="card"><p><b>Deine Daten liegen nur auf diesem Gerät.</b> Sichere sie regelmäßig, z. B. einmal im Monat in iCloud Drive.</p>
      <div class="acts"><button class="btn" data-act="export">Backup speichern</button><label class="btn sec" style="text-align:center">Backup laden<input type="file" id="jsonFile" accept=".json,application/json" hidden></label></div></div>
    <div class="card"><p><b>Beispieldaten</b></p><p class="mut small">Lädt die erfundenen Beispieldaten. Deine eigenen Einträge werden dabei ersetzt, also vorher ein Backup speichern.</p>
      <div class="acts"><button class="btn sec" data-act="demoReset">Beispieldaten laden</button></div></div>
    <div class="card"><p><b>Mit eigenem Kontostand neu starten</b></p><p class="mut small">Löscht alle Umsätze und Einträge. Kategorien und Regeln bleiben als Vorlage.</p>
      <div class="acts" id="resetActs"><button class="btn sec" data-act="resetAsk">Neu einrichten</button></div></div>`;
  }
  const beta = `<a class="li" href="../feedback.html" style="border-color:var(--acc)"><span class="main"><span class="t">Beta-Feedback geben</span><span class="s">3 Minuten · hilft enorm</span></span><span aria-hidden="true">›</span></a><a class="li" href="../#testen"><span class="main"><span class="t">Test-Aufgaben</span><span class="s">Was du ausprobieren kannst</span></span><span aria-hidden="true">›</span></a><a class="li" href="../bedingungen.html"><span class="main"><span class="t">Teilnahmebedingungen</span><span class="s">Was für die Beta gilt</span></span><span aria-hidden="true">›</span></a>`;
  const items = [['recurring', 'Fixkosten & Abos', `${S.recurring.length} Einträge`], ['incomes', 'Regelmäßige Einnahmen', `${(S.incomes || []).length ? (S.incomes || []).length + ' Einträge' : 'Gehalt & Co. planen'}`], ['goals', 'Sparziele', `${(S.goals || []).length} Ziele`], ['erfolge', 'Stimmung & Erfolge', 'Gefühl bei Käufen, Serien, Abzeichen'], ['debts', 'Schulden', `${S.debts.length} Einträge`], ['categories', 'Kategorien & Limits', `${S.categories.length} Kategorien`],
    ['rules', 'Regeln', `${S.rules.length} Suchwörter`], ['einstellungen', 'Einstellungen', 'Startkontostand, Puffer'], ['bank', 'Bankabruf & Sync', 'In der Beta aus'], ['daten', 'Daten', 'Backup, neu starten']];
  const last = C.months.slice(-4).reverse();
  return `<h1>Mehr</h1><div class="list">${beta}</div><div class="list">${items.map(([k, t, s]) => `<a class="li" href="#mehr/${k}"><span class="main"><span class="t">${t}</span><span class="s">${s}</span></span><span aria-hidden="true">›</span></a>`).join('')}</div>
  <h2>Monate im Überblick</h2>
  <div class="card scroll"><table class="prev"><tr><th>Monat</th><th>Ein</th><th>Aus</th><th>Ende</th></tr>${last.map(m => `<tr><td>${MONTHS[+m.month.slice(5, 7) - 1].slice(0, 3)}</td><td class="amt">${fm0(m.inc)}</td><td class="amt">${fm0(m.exp)}</td><td class="amt">${fm0(m.close)}</td></tr>`).join('')}</table>
  <p class="note">Vergangene Monate zeigen nur gebuchte Umsätze.</p></div>
  <p class="note">MoneyPilot ${esc(CFG.version || 'Beta')} · ${S.demo ? 'Beispieldaten' : 'deine Daten'} · nichts verlässt dieses Gerät · <a href="../impressum.html">Impressum</a> · <a href="../datenschutz.html">Datenschutz</a></p>`;
}

// ---------- Sheets (Formulare) ----------
function openSheet(html, onBind) {
  $('#sheetBody').innerHTML = html; $('#sheet').hidden = false;
  document.body.style.overflow = 'hidden';
  onBind && onBind($('#sheetBody'));
  const first = $('#sheetBody').querySelector('input:not([type=hidden]),select'); if (first && !('ontouchstart' in window)) first.focus();
}
function closeSheet() { $('#sheet').hidden = true; document.body.style.overflow = ''; }
$('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });

function field([k, label, type, opts], val) {
  const v = val ?? '';
  if (type === 'select') {
    const o = opts.map(x => Array.isArray(x) ? x : [x, x]);
    if (v !== '' && !o.some(([a]) => String(a) === String(v))) o.unshift([v, v]);
    return `<label class="f"><span>${label}</span><select name="${k}">${o.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
  }
  if (type === 'money') return `<label class="f"><span>${label}</span><input name="${k}" inputmode="decimal" value="${v === null || v === '' ? '' : esc(String(v).replace('.', ','))}"></label>`;
  return `<label class="f"><span>${label}</span><input name="${k}" type="${type}" value="${esc(v)}" ${type === 'text' ? 'autocapitalize="sentences"' : ''}></label>`;
}

function txSheet(t) {
  const isNew = !t || !t.id; // auch vorbefüllte neue Einträge (Kaufcheck, Merkliste, Gehalt buchen) sind neu
  t = t || { id: '', date: C.now, payee: '', purpose: '', amount: '', ownCat: '', ownRef: '', note: '' };
  let monthly = false;
  const canRepeat = isNew && !t.ownRef;
  const SR = null; // Beta: Browser-Spracherkennung aus (Chrome schickt Audio an Google). Diktieren über die Handy-Tastatur bleibt möglich.
  let sign = t.amount === '' ? -1 : (t.amount > 0 ? 1 : -1);
  const cl = t.id ? MP.classify(S, t) : null;
  const catOpts = sg => [['', cl ? `Auto: ${cl.cat}` : 'Automatisch'], ...(sg > 0 ? inCats() : outCats()).map(c => [c, c])];
  const startDay = S.settings.startDate || '';
  const preStartNote = d => `Liegt vor deinem Stichtag (${dShort(startDay)}) und zählt deshalb nicht für Kontostand und Tagesbudget. Datum ändern oder Stichtag unter Mehr → Einstellungen anpassen.`;
  const html = sg => `<h2>${isNew ? 'Neu eintragen' : 'Umsatz'}</h2>
  <form id="txForm" autocomplete="off">
    ${isNew ? `<div class="quick"><input id="quick" placeholder="Sag oder tipp: „12 Euro Mittagessen“" value="${esc(t.quick || '')}" autocomplete="off">${SR ? '<button type="button" class="mic" id="micBtn" aria-label="Sprechen">🎤</button>' : ''}</div>
    <p class="note" style="margin:-4px 0 10px">Z. B. „12 Döner“ oder „Gehalt 2500“. ${SR ? '🎤 antippen und sprechen.' : 'Sprechen: 🎤 auf der Tastatur.'}</p>` : ''}
    <div class="seg"><button type="button" data-sign="-1" aria-pressed="${sg < 0}">Ausgabe</button><button type="button" data-sign="1" aria-pressed="${sg > 0}">Einnahme</button></div>
    <label class="f"><span>Betrag (€)</span><input name="amount" class="money-in" inputmode="decimal" placeholder="0,00" value="${t.amount === '' ? '' : esc(String(Math.abs(t.amount)).replace('.', ','))}" required></label>
    <div class="f" id="incBox" ${sg > 0 ? '' : 'hidden'}><span>Was für eine Einnahme?</span><div class="incseg">${MP.INCOME_TYPES.filter(x => inCats().includes(x[0])).map(([c, i, l]) => `<button type="button" data-inc="${esc(c)}" aria-pressed="${t.ownCat === c}">${i} ${l}</button>`).join('')}</div></div>
    <label class="f"><span id="payeeLbl">${sg > 0 ? 'Von wem?' : 'Wofür / bei wem?'}</span><input name="payee" value="${esc(t.payee)}" placeholder="${sg > 0 ? esc(payeeHint(t.ownCat)) : 'z. B. REWE'}"></label>
    ${t.purpose && !isNew ? `<p class="small mut">${esc(t.purpose)}</p>` : ''}
    ${canRepeat ? `<div class="f" id="repBox" ${sg > 0 ? '' : 'hidden'}><span>Kommt das regelmäßig?</span><div class="seg" style="margin:0"><button type="button" data-rep="0" aria-pressed="true">Einmalig</button><button type="button" data-rep="1" aria-pressed="false">Jeden Monat</button></div><small class="mut" id="repNote" hidden>Wird unter Mehr → Regelmäßige Einnahmen gespeichert. MoneyPilot zeigt dir dann jeden Monat, wann das Geld kommt.</small></div>` : ''}
    <details class="more" ${isNew && !(startDay && t.date < startDay) ? '' : 'open'}><summary>Mehr Angaben <small>Kategorie, Datum, Notiz, Gefühl</small></summary>
    <div class="grid2">
      ${field(['ownCat', 'Kategorie', 'select', catOpts(sg)], t.ownCat)}
      ${field(['date', 'Datum', 'date'], t.date)}
    </div>
    <p class="note warn" id="preStart" ${startDay && t.date < startDay ? '' : 'hidden'}>${preStartNote()}</p>
    ${field(['ownRef', 'Bezug (Fixkosten, Rate, Einnahme)', 'select', [['', cl && cl.ref && !t.ownRef ? `Auto: ${cl.ref}` : 'keiner'], ...refs()]], t.ownRef)}
    ${field(['note', 'Notiz', 'text'], t.note)}
    <div class="f" id="moodBox" ${sg < 0 ? '' : 'hidden'}><span>Wie fühlt sich der Kauf an? (optional)</span><div class="moodseg">${MOODS.map(([k, i, l]) => `<button type="button" data-mood="${k}" aria-pressed="${t.mood === k}">${i} ${l}</button>`).join('')}</div></div>
    </details>
    <div class="acts">${isNew ? '' : '<button type="button" class="btn dang" data-del>Löschen</button>'}<button class="btn">${isNew ? 'Eintragen' : 'Speichern'}</button></div>
  </form>`;
  const bindForm = root => {
    // Ausgabe/Einnahme umschalten, ohne das Formular neu aufzubauen (sonst gehen Fokus und Eingaben verloren)
    const setSign = s => {
      if (s === sign) return;
      sign = s;
      root.querySelectorAll('[data-sign]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.sign === sign)));
      const sel = root.querySelector('select[name=ownCat]'); const keep = sel.value;
      const opts = catOpts(sign);
      sel.innerHTML = opts.map(([a, b]) => `<option value="${esc(a)}">${esc(b)}</option>`).join('');
      sel.value = opts.some(([a]) => a === keep) ? keep : '';
      root.querySelector('#moodBox').hidden = sign > 0;
      root.querySelector('#incBox').hidden = sign < 0;
      const rb = root.querySelector('#repBox'); if (rb) rb.hidden = sign < 0;
      root.querySelector('#payeeLbl').textContent = sign > 0 ? 'Von wem?' : 'Wofür / bei wem?';
      root.querySelector('input[name=payee]').placeholder = sign > 0 ? payeeHint(sel.value) : 'z. B. REWE';
      if (sign > 0) t.mood = '';
      syncInc();
    };
    // Einnahmeart antippen = Kategorie setzen (Auswahlfeld bleibt für eigene Kategorien)
    const syncInc = () => {
      const v = root.querySelector('select[name=ownCat]').value;
      root.querySelectorAll('[data-inc]').forEach(x => x.setAttribute('aria-pressed', String(sign > 0 && x.dataset.inc === v)));
      if (sign > 0) root.querySelector('input[name=payee]').placeholder = payeeHint(v);
    };
    const setInc = c => { const sel = root.querySelector('select[name=ownCat]'); if ([...sel.options].some(o => o.value === c)) { sel.value = c; syncInc(); } };
    root.querySelectorAll('[data-inc]').forEach(b => b.onclick = () => setInc(b.dataset.inc));
    root.querySelector('select[name=ownCat]').addEventListener('change', syncInc);
    root.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => {
      monthly = b.dataset.rep === '1';
      root.querySelectorAll('[data-rep]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.rep === b.dataset.rep)));
      root.querySelector('#repNote').hidden = !monthly;
    });
    root.querySelectorAll('[data-sign]').forEach(b => b.onclick = () => setSign(+b.dataset.sign));
    const dateIn = root.querySelector('input[name=date]');
    dateIn.oninput = dateIn.onchange = () => { root.querySelector('#preStart').hidden = !(startDay && dateIn.value && dateIn.value < startDay); };
    root.querySelectorAll('[data-mood]').forEach(b => b.onclick = () => {
      t.mood = t.mood === b.dataset.mood ? '' : b.dataset.mood;
      root.querySelectorAll('[data-mood]').forEach(x => x.setAttribute('aria-pressed', x.dataset.mood === t.mood));
    });
    const quick = root.querySelector('#quick');
    if (quick) {
      quick.oninput = () => {
        const p = MP.parseSpoken(quick.value); const f = root.querySelector('#txForm');
        t.quick = quick.value;
        if (p.amount) f.amount.value = String(p.amount).replace('.', ',');
        if (p.payee) f.payee.value = p.payee;
        // Nur bei eindeutigem Wort umschalten (z. B. „Gehalt“ → Einnahme, „bezahlt“ → Ausgabe), sonst gilt die gewählte Art
        if (p.explicit) setSign(p.explicit);
        const ic = MP.incomeCatFor(quick.value);
        if (sign > 0 && ic) setInc(ic);
      };
    const mic = root.querySelector('#micBtn');
      if (mic) mic.onclick = () => {
        try {
          const rec = new SR(); rec.lang = 'de-DE'; rec.interimResults = false; rec.maxAlternatives = 1;
          mic.classList.add('on'); mic.textContent = '…';
          rec.onresult = ev => { quick.value = ev.results[0][0].transcript; quick.oninput(); };
          rec.onerror = () => toast('Mikrofon nicht verfügbar. Tipp: Diktier-Taste der Tastatur nutzen.');
          rec.onend = () => { mic.classList.remove('on'); mic.textContent = '🎤'; };
          rec.start();
        } catch (err) { toast('Spracheingabe geht hier nicht. Tipp: Diktier-Taste der Tastatur nutzen.'); }
      };
    }
    root.querySelector('#txForm').onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const a = Math.abs(num(f.amount));
      if (!a) { toast('Bitte einen Betrag eingeben.'); return; }
      const rec = { ...(isNew ? {} : t), id: t.id || MP.uid(), date: f.date || C.now, payee: f.payee.trim(), purpose: t.purpose || '', amount: MP.round2(a * sign), ownCat: f.ownCat, ownRef: f.ownRef, note: f.note.trim(), mood: sign < 0 ? (t.mood || '') : '', mt: Date.now() };
      delete rec.quick;
      let planMsg = '';
      if (canRepeat && monthly && sign > 0) {
        // Regelmäßige Einnahme anlegen (oder vorhandene gleichen Namens nutzen) und diesen Eingang damit verknüpfen
        const cat = rec.ownCat || MP.classify(S, rec).cat;
        const name = rec.payee ? `${incLabel(cat)} · ${rec.payee}` : incLabel(cat);
        if (!S.incomes.some(x => x.name === name)) S.incomes.push({ id: MP.uid(), name, cat, amount: a, interval: 1, first: rec.date, end: '', mt: Date.now() });
        rec.ownRef = name;
        planMsg = ' · kommt jetzt jeden Monat';
      }
      if (isNew) S.tx.push(rec); else S.tx[S.tx.findIndex(x => x.id === t.id)] = rec;
      closeSheet(); refresh(); toast(startDay && rec.date < startDay ? 'Gespeichert, zählt aber nicht: liegt vor dem Stichtag' : (isNew ? 'Eingetragen ✓' : 'Gespeichert ✓') + planMsg);
    };
    const del = root.querySelector('[data-del]');
    if (del) del.onclick = () => {
      if (del.dataset.sure) { S.tx = S.tx.filter(x => x.id !== t.id); tomb(t.id); closeSheet(); refresh(); toast('Gelöscht'); }
      else { del.dataset.sure = 1; del.textContent = 'Wirklich löschen?'; }
    };
  };
  openSheet(html(sign), bindForm);
}

function payeeHint(cat) { return (MP.INCOME_TYPES.find(x => x[0] === cat) || MP.INCOME_TYPES[0])[3]; }

function entSheet(kind, idx, preset) {
  const E = ENT[kind]; const isNew = idx < 0;
  const obj = isNew ? { ...E.blank(), ...(preset || {}) } : S[kind][idx];
  const html = `<h2>${E.title}: ${isNew ? 'neu' : 'bearbeiten'}</h2><form id="entForm">${E.fields().map(fd => field(fd, fd[0] === 'active' ? String(obj.active !== false) : obj[fd[0]])).join('')}
    <div class="acts">${isNew ? '' : `${E.ordered && idx > 0 ? '<button type="button" class="btn sec" data-up>Nach oben</button>' : ''}<button type="button" class="btn dang" data-del>Löschen</button>`}<button class="btn">Speichern</button></div></form>`;
  openSheet(html, root => {
    root.querySelector('#entForm').onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const out = { ...obj };
      E.fields().forEach(([k, , type]) => {
        let v = f[k];
        if (type === 'money') v = v === '' ? (k === 'limit' ? null : 0) : MP.round2(Math.abs(num(v)));
        if (k === 'interval') v = +v;
        if (k === 'active') v = v === 'true';
        out[k] = typeof v === 'string' ? v.trim() : v;
      });
      const nameKey = kind === 'rules' ? 'word' : 'name';
      if (!out[nameKey]) { toast('Bitte einen Namen eingeben.'); return; }
      if (kind !== 'rules' && kind !== 'categories') { if (!out.id) out.id = MP.uid(); out.mt = Date.now(); }
      if (!isNew && obj.name && out.name !== obj.name && (kind === 'recurring' || kind === 'debts' || kind === 'incomes')) {
        S.rules.forEach(r => { if (r.ref === obj.name) r.ref = out.name; }); S.tx.forEach(t => { if (t.ownRef === obj.name) t.ownRef = out.name; });
      }
      if (!isNew && kind === 'categories' && out.name !== obj.name) {
        S.rules.forEach(r => { if (r.cat === obj.name) r.cat = out.name; }); S.tx.forEach(t => { if (t.ownCat === obj.name) t.ownCat = out.name; }); S.recurring.forEach(r => { if (r.cat === obj.name) r.cat = out.name; }); (S.incomes || []).forEach(r => { if (r.cat === obj.name) r.cat = out.name; });
      }
      if (isNew) S[kind].push(out); else S[kind][idx] = out;
      closeSheet(); nav('#mehr/' + kind); refresh(); toast('Gespeichert ✓');
    };
    const del = root.querySelector('[data-del]');
    if (del) del.onclick = () => {
      if (del.dataset.sure) { const gone = S[kind].splice(idx, 1)[0]; if (gone && gone.id) tomb(gone.id); closeSheet(); refresh(); toast('Gelöscht'); }
      else { del.dataset.sure = 1; del.textContent = 'Wirklich löschen?'; }
    };
    const up = root.querySelector('[data-up]');
    if (up) up.onclick = () => { const a = S[kind]; [a[idx - 1], a[idx]] = [a[idx], a[idx - 1]]; closeSheet(); refresh(); };
  });
}

function wishSheet(id) {
  const w = S.wishlist.find(x => x.id === id); if (!w) return;
  const ready = Date.now() - w.ts >= 864e5;
  const v = MP.buyCheck(C, w.price);
  openSheet(`<h2>${esc(w.what || 'Merkliste')}</h2><p>${fm(w.price)} · gemerkt am ${new Date(w.ts).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}</p>
    <p class="mut">${ready ? 'Die 24 Stunden sind um.' : 'Noch nicht 24 Stunden vergangen.'} Stand heute: <b>${v ? { ja: 'Ja', knapp: 'Knapp', nein: 'Nein' }[v.verdict] : ''}</b>.</p>
    <div class="acts"><button class="btn sec" data-w="drop">Brauch ich nicht</button><button class="btn" data-w="buy">Gekauft – eintragen</button></div>`, root => {
    root.querySelector('[data-w=drop]').onclick = () => { S.wishlist = S.wishlist.filter(x => x.id !== id); tomb(id); S.stats = { ...(S.stats || {}), wishSaved: MP.round2(((S.stats && S.stats.wishSaved) || 0) + (+w.price || 0)) }; closeSheet(); refresh(); toast(`${fm0(w.price)} gespart 💪`); };
    root.querySelector('[data-w=buy]').onclick = () => { S.wishlist = S.wishlist.filter(x => x.id !== id); tomb(id); save(); closeSheet(); txSheet({ id: '', date: C.now, payee: w.what || '', purpose: '', amount: -w.price, ownCat: '', ownRef: '', note: '' }); };
  });
}

// ---------- Ereignisse ----------
function bind(v, sub) {
  const view = $('#view');
  view.onclick = e => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const a = el.dataset.act, arg = el.dataset.arg;
    if (el.tagName === 'A' && ['aboNew', 'wishOpen', 'incBook'].includes(a)) e.preventDefault();
    if (a === 'txEdit') txSheet(S.tx.find(t => t.id === arg));
    if (a === 'mPrev' || a === 'mNext') { ui.month = MP.addMonths(ui.month || C.cur, a === 'mPrev' ? -1 : 1); route(); }
    if (a === 'filter') { ui.filter = arg; if (location.hash !== '#umsaetze') nav('#umsaetze'); else route(); }
    if (a === 'entEdit') { const [k, i] = arg.split('|'); entSheet(k, +i); }
    if (a === 'entNew') entSheet(arg, -1);
    if (a === 'incBook') { const inc = (S.incomes || []).find(x => x.name === arg); if (inc) txSheet({ id: '', date: C.now, payee: inc.name, purpose: '', amount: +inc.amount || '', ownCat: inc.cat, ownRef: inc.name, note: '' }); }
    if (a === 'aboNew') { const [p, amt] = arg.split('|'); nav('#mehr/recurring'); setTimeout(() => entSheet('recurring', -1, { name: p, type: 'Abo', cat: 'Streaming & Abos', amount: +amt }), 50); }
    if (a === 'wishOpen') wishSheet(arg);
    if (a === 'wish') { const what = ''; S.wishlist.push({ id: MP.uid(), what: what || 'Kauf', price: num(ui.price), ts: Date.now() }); ui.price = ''; refresh(); toast('Gemerkt. Morgen entscheidest du.'); }
    if (a === 'bought') { const p = num(ui.price); ui.price = ''; txSheet({ id: '', date: C.now, payee: '', purpose: '', amount: -p, ownCat: '', ownRef: '', note: '' }); }
    if (a === 'bankGo') {
      el.disabled = true;
      api('start', { bank: arg, country: 'DE', redirect: location.origin + location.pathname })
        .then(d => { location.href = d.url; }).catch(err => { el.disabled = false; toast(err.message); });
    }
    if (a === 'bankOff') {
      if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Sicher?'; return; }
      api('disconnect', { bank: arg }).then(() => syncStatus(true)).then(() => { route(); toast('Getrennt'); }).catch(err => toast(err.message));
    }
    if (a === 'syncNow') { el.disabled = true; el.textContent = 'Rufe ab …'; api('run', {}).then(() => pull(true)).then(n => { toast(n ? `${n} neue Umsätze ✓` : 'Nichts Neues'); }).catch(err => toast(err.message)).finally(() => route()); }
    if (a === 'viewPick') { S.settings.viewChosen = true; S.settings.calm = arg === 'calm'; ui.showAll = false; refresh(); toast(arg === 'calm' ? 'Ruhig-Modus an ✓' : 'Alles wird angezeigt ✓'); return; }
    if (a === 'calmOn') { S.settings.calm = true; S.settings.viewChosen = true; ui.showAll = false; refresh(); toast('Ruhig-Modus an. Nur noch das Wichtigste.'); }
    if (a === 'calmOff') { S.settings.calm = false; ui.showAll = false; refresh(); }
    if (a === 'showAll') { ui.showAll = true; route(); }
    if (a === 'calmBack') { ui.showAll = false; route(); window.scrollTo(0, 0); }
    if (a === 'mood') { const [id, m] = arg.split('|'); const t = S.tx.find(x => x.id === id); if (t) { t.mood = t.mood === m ? '' : m; t.mt = Date.now(); refresh(); } }
    if (a === 'catPick') { ui.cat = ui.cat === arg ? '' : arg; ui.catOpen = true; route(); }
    if (a === 'impCancel') { ui.imp = null; route(); }
    if (a === 'impGo') {
      const n = ui.impFresh.length;
      ui.impFresh.forEach(t => S.tx.push({ id: MP.uid(), ...t, ownCat: '', ownRef: '', note: '' }));
      if (S.demo) S.demo = false;
      if (!S.settings.startDate) { const minD = ui.impFresh.reduce((m, t) => t.date < m ? t.date : m, C.now); S.settings.startDate = MP.monthStart(minD); }
      ui.imp = null; nav('#heute'); refresh(); toast(`${n} Umsätze übernommen ✓`);
    }
    if (a === 'export') {
      const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = url; link.download = `MoneyPilot-Backup-${MP.localToday()}.json`; document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000); toast('Backup erstellt');
    }
    if (a === 'resetAsk') { $('#resetActs').innerHTML = '<button class="btn dang" data-act="reset">Ja, alles löschen</button><button class="btn sec" data-act="resetNo">Abbrechen</button>'; }
    if (a === 'resetNo') route();
    if (a === 'demoReset') { S = { ...demoData(), ...betaKeep() }; refresh(); location.hash = '#heute'; toast('Beispieldaten geladen ✓'); return; }
    if (a === 'betaOwn') { setupSheet(); return; }
    if (a === 'fbGo') { S.fbDone = true; save(); }
    if (a === 'fbLater') { S.fbLater = Date.now() + 3 * 864e5; refresh(); return; }
    if (a === 'reset') { setupSheet(); return; }
  };
  if (v === 'heute' || !VIEWS[v]) {
    const inp = $('#price');
    if (inp) inp.oninput = () => { ui.price = inp.value; $('#verdict').innerHTML = verdictHtml(); };
    if (inp) $('#buyForm').onsubmit = e => { e.preventDefault(); inp.blur(); };
  }
  if (v === 'umsaetze') {
    const q = $('#txQ');
    if (q) q.oninput = () => { ui.q = q.value; $('#txRows').innerHTML = txRows(txList()); };
    const cb = $('#catBox'); if (cb) cb.ontoggle = () => { ui.catOpen = cb.open; };
  }
  if (v === 'import') {
    const f = $('#csvFile');
    if (f) f.onchange = async () => {
      const file = f.files[0]; if (!file) return;
      const buf = await file.arrayBuffer();
      let text = new TextDecoder('utf-8').decode(buf);
      if (text.includes(String.fromCharCode(0xFFFD))) text = new TextDecoder('windows-1252').decode(buf);
      const p = MP.parseCSV(text); p.name = file.name;
      if (!p.rows.length) { toast('Keine Umsätze in der Datei gefunden.'); return; }
      ui.imp = p; route();
    };
    $('#view').querySelectorAll('[data-map]').forEach(s => s.onchange = () => { ui.imp.map[s.dataset.map] = +s.value; route(); });
  }
  if (v === 'mehr' && sub === 'einstellungen') {
    $('#setForm').onsubmit = e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
      S.settings = { ...S.settings, startBalance: num(f.startBalance), startDate: f.startDate || '', buffer: num(f.buffer), testDate: '', calm: f.calm === 'on', round: f.round === 'on', viewChosen: true };
      refresh(); toast('Gespeichert ✓');
    };
    $('#corrForm').onsubmit = e => {
      e.preventDefault(); const real = new FormData(e.target).get('real'); if (!real) return;
      const diff = MP.round2(num(real) - C.M.close); if (!diff) { toast('Stimmt schon.'); return; }
      S.corrections.push({ id: MP.uid(), month: C.now, amount: diff, note: 'Abgleich Kontostand' }); refresh(); toast(`Korrektur ${fm(diff)} gebucht`);
    };
  }
  if (v === 'mehr' && sub === 'bank') {
    if ($('#tokForm')) $('#tokForm').onsubmit = async e => { e.preventDefault(); S.sync = { ...(S.sync || {}), token: new FormData(e.target).get('token').trim() }; saveLocal(); await syncStatus(true); await pollCloud(true); route(); toast('Gespeichert ✓'); };
    const q = $('#bankQ');
    if (q) q.oninput = async () => {
      const term = q.value.trim().toLowerCase(); const box = $('#bankList');
      if (term.length < 2) { box.textContent = 'Tippe einen Namen ein.'; return; }
      try {
        if (!ui.banks) { box.textContent = 'Lade Bankliste …'; ui.banks = (await api('banks', { country: 'DE' })).banks; }
        const hits = ui.banks.filter(b => b.name.toLowerCase().includes(term)).slice(0, 12);
        box.innerHTML = hits.length ? `<div class="list" style="margin:0">${hits.map(b => `<button class="li" data-act="bankGo" data-arg="${esc(b.name)}"><span class="main"><span class="t">${esc(b.name)}</span><span class="s">Freigabe bis ${b.maxDays || '?'} Tage</span></span><span aria-hidden="true">›</span></button>`).join('')}</div>` : 'Keine Bank gefunden. Anderen Namen versuchen.';
      } catch (err) { box.textContent = err.message; }
    };
  }
  if (v === 'mehr' && sub === 'daten') {
    $('#jsonFile').onchange = async e => {
      try { const d = JSON.parse(await e.target.files[0].text()); if (!d.tx || !d.settings) throw 0; S = { ...MP.emptyState(), ...MP.sharedPart(d), ...betaKeep(), resetAt: Date.now() }; S.demo = false; refresh(); pushNow(true); toast('Backup geladen ✓'); }
      catch (err) { toast('Das ist kein MoneyPilot-Backup.'); }
    };
  }
}
$('#addBtn').onclick = () => txSheet(null);

// ---------- Beta: kein Server, kein Bankabruf, kein Gerätesync (bewusst nicht enthalten) ----------
async function api() { throw new Error('In der Beta nicht verfügbar.'); }
async function syncStatus() { }
async function pull() { return 0; }
function schedulePush() { }
async function pushNow() { }
async function pollCloud() { return false; }
function syncInfoText() { return 'In der Beta aus.'; }
async function boot() { if (!S.welcome && !S.betaOk) welcome(); }

// ---------- Ersteinrichtung ----------
function welcome() {
  const fresh = !!S.welcome;
  openSheet(`<h2>Willkommen zur MoneyPilot-Beta 👋</h2>
    <p>Dein Geld auf einen Blick, ohne Tabellen:</p>
    <ul class="small"><li><b>Tagesbudget:</b> so viel kannst du heute ausgeben.</li><li><b>Kaufcheck:</b> Ja, Knapp oder Nein in Sekunden.</li><li><b>Zu erledigen:</b> nur das, was wirklich ansteht.</li></ul>
    <div class="card small"><b>Kurz vorab:</b><ul class="facts"><li>🧪 Kostenlose Testversion, Fehler sind möglich.</li><li>🔒 Alles bleibt in diesem Browser. Nichts wird gesendet.</li><li>✍️ Kein Bankabruf: Du trägst selbst ein.</li><li>🚫 Keine Passwörter, PINs oder TANs eingeben.</li><li>ℹ️ Keine Finanz- oder Therapieberatung.</li></ul></div>
    <label class="chk"><input type="checkbox" id="betaOk"> <span>Ich habe die <a href="../bedingungen.html">Teilnahmebedingungen</a> und den <a href="../datenschutz.html">Datenschutzhinweis</a> gelesen und bin einverstanden.</span></label>
    <div class="acts" style="flex-direction:column">${fresh ? '<button class="btn" data-w="demo" disabled>Erst mit Beispieldaten umschauen</button><button class="btn sec" data-w="setup" disabled>Mit eigenem Kontostand starten</button>' : '<button class="btn" data-w="ok" disabled>Weiter</button>'}</div>`, root => {
    const ok = root.querySelector('#betaOk'); const bs = root.querySelectorAll('[data-w]');
    ok.onchange = () => bs.forEach(b => { b.disabled = !ok.checked; });
    const accept = () => { S.betaOk = true; S.betaSince = S.betaSince || Date.now(); };
    if (fresh) {
      root.querySelector('[data-w=demo]').onclick = () => { accept(); S = { ...demoData(), ...betaKeep() }; saveLocal(); closeSheet(); location.hash = '#heute'; route(); };
      root.querySelector('[data-w=setup]').onclick = () => { accept(); setupSheet(); };
    } else root.querySelector('[data-w=ok]').onclick = () => { accept(); saveLocal(); closeSheet(); };
  });
}
function setupSheet() {
  openSheet(`<h2>Einrichten (1 Minute)</h2>
    <form id="setupForm" autocomplete="off">
      <label class="f"><span>Wie viel ist heute auf deinem Konto? (€)</span><input name="bal" class="money-in" inputmode="decimal" placeholder="0,00" required><small>Schau kurz in deine Banking-App. Ab heute rechnet MoneyPilot.</small></label>
      <label class="f"><span>Sicherheitspuffer (€)</span><input name="buf" inputmode="decimal" value="150"><small>Darunter wird die Ampel gelb.</small></label>
      <button class="btn full">Los geht's</button>
    </form>`, root => {
    root.querySelector('#setupForm').onsubmit = e => {
      e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
      const keep = S.demo ? {} : { categories: S.categories, rules: S.rules, goals: S.goals || [] };
      S = { ...MP.emptyState(), ...keep, ...betaKeep(), resetAt: Date.now() };
      S.settings = { startBalance: num(f.bal), startDate: MP.localToday(), buffer: num(f.buf), testDate: '' };
      save(); closeSheet(); ui.month = null; nav('#heute');
      toast('Fertig! Tipp: Fixkosten unter Mehr eintragen.');
    };
  });
}

route();
if (S.welcome) welcome();
boot();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
}
