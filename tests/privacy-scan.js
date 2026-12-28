// Datenschutz-Scan: prüft den ausgelieferten Code auf alles, was Daten nach außen schicken
// oder echte Zugangsdaten enthalten könnte. Läuft lokal (node tests/privacy-scan.js) und in GitHub Actions.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SKIP = new Set(['.git', 'node_modules', 'tests', '.github']);
const TEXT = /\.(html|js|css|json|webmanifest|md|csv|txt)$/i;

// Externe Adressen, die nur als normale Links im Text vorkommen dürfen (kein Laden von Inhalten)
const ALLOWED_URLS = [
  'https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement',
  'https://centpilot-beta.github.io/Centpilot-beta/',
  'https://mrtdog1919.github.io/Toms-DIGITAL-SYSTEMS/',
  'http://www.w3.org/2000/svg',
];

const RULES = [
  { name: 'Supabase-Projekt', re: /supabase|hcmuusxtdonazyrupgui/i },
  { name: 'Bank-Schnittstelle', re: /enablebanking|enable-banking|finapi|gocardless|x-mp-token|mp-sync/i },
  { name: 'JWT / API-Schlüssel', re: /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}|sk_(live|test)_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}/ },
  { name: 'Netzwerk-Aufruf (außer Service Worker)', re: /\b(XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/, except: [] },
  { name: 'fetch() außerhalb des Service Workers', re: /\bfetch\s*\((?!'wartung\.json')/, except: ['app/sw.js'] }, // erlaubt: eigener Wartungs-Schalter app/wartung.json (gleiche Adresse)
  { name: 'Browser-Spracherkennung', re: /new\s+(webkit)?SpeechRecognition|=\s*window\.(webkit)?SpeechRecognition/ },
  { name: 'Tracking/Analytics', re: /google-analytics|googletagmanager|gtag\(|matomo|plausible|hotjar|facebook\.net|fbq\(/i },
  { name: 'Echte IBAN (nur DE00… Beispiel erlaubt)', re: /\bDE(?!00)\d{20}\b/ },
];

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p); else if (TEXT.test(e.name)) files.push(p);
  }
})(ROOT);

const problems = [];
for (const file of files) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const text = fs.readFileSync(file, 'utf8');
  if (rel === 'README.md' || rel === 'CHANGELOG.md' || rel === 'DATENSCHUTZ-TECHNIK.md') continue; // Doku darf Begriffe erklären
  for (const r of RULES) {
    if (r.except && r.except.includes(rel)) continue;
    const m = text.match(r.re);
    if (m) problems.push(`${rel}: ${r.name} gefunden („${m[0].slice(0, 40)}“)`);
  }
  for (const m of text.matchAll(/https?:\/\/[^\s"'`<>)]+/g)) {
    if (!ALLOWED_URLS.some(u => m[0].startsWith(u))) problems.push(`${rel}: externe Adresse ${m[0]}`);
  }
  if (rel.endsWith('.html')) {
    if (!/Content-Security-Policy[^>]*connect-src 'self'/.test(text)) problems.push(`${rel}: Content-Security-Policy fehlt`);
    if (/<script>(?!\s*<\/script>)/.test(text)) problems.push(`${rel}: Inline-Script (durch CSP blockiert)`);
    if (/<script[^>]+src=["']https?:/.test(text) || /<link[^>]+href=["']https?:/.test(text)) problems.push(`${rel}: lädt Datei von fremdem Server`);
  }
}
// Speicher: nur der eigene Beta-Schlüssel
const app = fs.readFileSync(path.join(ROOT, 'app/app.js'), 'utf8');
if (!app.includes("const KEY = 'moneypilot.public-beta.v1'")) problems.push('app/app.js: unerwarteter Speicher-Schlüssel');

if (problems.length) {
  console.error('Datenschutz-Scan FEHLGESCHLAGEN:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log(`Datenschutz-Scan ok (${files.length} Dateien geprüft)`);
