/* Our Daily Tracker – service worker
   - Lets the app open without signal (keeps a copy of the app files).
   - Always checks the network first, so new versions appear straight away.
   - version.js is imported here, so bumping the version makes phones show "Update available". */
importScripts('version.js');
const CACHE = 'our-tracker-' + (self.APP_VERSION || 'dev');
const CORE = ['./', './index.html', './styles.css', './app.js', './firebase.js', './config.js', './version.js',
              './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const mine = url.origin === self.location.origin;
  const sdk = url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/');
  if (!mine && !sdk) return;                      // Firestore, Google sign-in, Drive: always live
  e.respondWith(
    fetch(req, mine ? { cache: 'no-cache' } : undefined)   // revalidate our files every time
      .then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
