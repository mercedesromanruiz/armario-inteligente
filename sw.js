// Guarda la app en el dispositivo para que funcione sin conexión.
// Al cambiar cualquier archivo de la app, sube VERSION para que se actualice.
const VERSION = 'armario-v5';
const ARCHIVOS = [
  './', 'index.html', 'styles.css', 'app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
  'fonts/syne-latin-700-normal.woff2', 'fonts/syne-latin-800-normal.woff2',
  'fonts/inter-latin-400-normal.woff2', 'fonts/inter-latin-600-normal.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'armario-vendor').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Archivos de la app: primero la red (para recibir actualizaciones), y si no hay conexión, la copia guardada.
// Las llamadas a GitHub no pasan por aquí.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // El quitafondos (unos 65 MB) se descarga una sola vez y luego se usa la copia guardada.
  if (url.pathname.includes('/vendor/')) {
    e.respondWith(caches.open('armario-vendor').then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; }))));
    return;
  }
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
