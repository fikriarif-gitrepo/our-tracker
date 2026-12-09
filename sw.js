/* Our Daily Tracker – service worker
   - Lets the app open without signal (keeps a copy of the app files).
   - Always checks the network first, so new versions appear straight away.
   - version.js is imported here, so bumping the version makes phones show "Update available".
   - Shows push notifications (reminders / partner alerts) and opens the right tab when tapped. */
importScripts('version.js');
const CACHE = 'our-tracker-' + (self.APP_VERSION || 'dev');
const CORE = ['./', './index.html', './styles.css', './app.js', './holidays.js', './firebase.js', './config.js', './version.js',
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

/* ---------- push notifications ---------- */
self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (x) { p = { data: { body: e.data ? e.data.text() : '' } }; }
  const d = p.data || {}, n = p.notification || {};
  const title = n.title || d.title || 'Our Daily Tracker';
  e.waitUntil(self.registration.showNotification(title, {
    body: n.body || d.body || '',
    icon: 'icon-192.png', badge: 'icon-192.png',
    data: { tab: d.tab || '' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tab = (e.notification.data && e.notification.data.tab) || 'home';
  const url = new URL('./#' + tab, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if (c.url.startsWith(self.registration.scope)) {
        c.postMessage({ type: 'open-tab', tab });
        return c.focus();
      }
    }
    return self.clients.openWindow(url);
  }));
});
