/* Wave.mp4 service worker — keeps the app working with no internet.
   Your songs are never sent anywhere; they live in the app's storage on your device. */
const VERSION = 'wave-mp4-v64';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
// Extra files. If one is missing the app still installs and works (that part just isn't available).
const EXTRA = ['./cinema.js', './lang.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL).then(() => Promise.all(EXTRA.map(u => c.add(u).catch(() => {}))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // try the network for updates, fall back to the saved copy when offline
    // (an error page from the server — while the site is being updated, say — is never shown or kept when a saved copy of Wave is here)
    e.respondWith(fetch(req).then(res => { if (!res.ok) return caches.match('./index.html').then(r => r || res); const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); return res; }).catch(() => caches.match('./index.html').then(r => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; })));
});
