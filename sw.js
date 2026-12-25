// Zadania – praca bez internetu. Pliki aplikacji są w pamięci telefonu (od pierwszego otwarcia),
// nowszą wersję aplikacja pobiera w tle. Przy każdej zmianie zwiększ numer wersji (tu i WERSJA_APLIKACJI w app.js).
const WERSJA = 'zadania-v18';
const PLIKI = ['./', 'index.html', 'app.js', 'haslo.js', 'manifest.json', 'ikona.png', 'ikona-192.png', 'ikona-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(WERSJA)
    .then(c => c.addAll(PLIKI.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== WERSJA).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(WERSJA).then(async c => {
    const zPamieci = await c.match(e.request, { ignoreSearch: true });
    const zSieci = fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (zPamieci) { e.waitUntil(zSieci); return zPamieci; }        // od razu z pamięci, odświeżenie w tle
    return (await zSieci) || new Response('Brak połączenia', { status: 503 });
  }));
});

