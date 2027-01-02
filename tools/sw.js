// Made by tools/app.py from tools/sw.js, do not edit the copy in the root. Keeps one complete version of the game on the phone:
// a new version is fetched as a whole beside the old one and takes over when the player taps "Yeni sürüm hazır" or reopens the app.
const V = '__V__', FILES = __FILES__;
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return; const u = new URL(e.request.url);
  // music is streamed in pieces (Range): the browser asks for it itself, a whole file as the answer to a piece stops Safari
  if (u.origin !== location.origin || u.pathname.includes('/muzik/') || e.request.headers.has('range')) return;
  e.respondWith(caches.open(V).then(async c => await c.match(e.request, { ignoreSearch: true }) || fetch(e.request)));
});
