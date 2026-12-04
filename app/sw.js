// CentPilot Beta – Service Worker (offline). Version erhöhen, wenn sich Dateien ändern.
const V = 'mp-beta-1.10.0';
const FILES = ['./', 'index.html', 'app.css', 'wissen-db.js', 'core.js', 'app.js', '../config.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/logo.svg', 'wartung.html'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mp-beta') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).pathname.endsWith('wartung.json')) return; // Wartungs-Schalter immer frisch
  // Netzwerk zuerst (max. 8 s), sonst Cache. Nur gute Antworten speichern; Seite down → Wartungsseite.
  const net = Promise.race([fetch(e.request, { cache: 'no-cache' }), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 8000))]);
  e.respondWith(net.then(r => {
    if (r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); return r; }
    if (r.status >= 500) throw new Error('server');
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true }))
    || (e.request.mode === 'navigate' ? caches.match('wartung.html') : Response.error())));
});
