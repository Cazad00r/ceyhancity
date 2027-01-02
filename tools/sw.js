// Made by tools/app.py from tools/sw.js, do not edit the copy in the root. Keeps one complete version of the game on the phone:
// a new version is fetched as a whole beside the old one and takes over when the player taps "Yeni sürüm hazır" or reopens the app.
const V = '__V__', FILES = __FILES__;
// FILES: name -> what its content must add up to. A server may still hand out the old file for some minutes after a new version: such a file is asked for
// again past every store in between, and if it stays wrong the new version is not taken at all (the old, complete one goes on)
const sum = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
async function bring(c, f, want) {
  for (const k of await caches.keys()) if (k.startsWith('oyun-') && k !== V) { const o = await (await caches.open(k)).match(f).catch(() => null), b = o && await o.clone().arrayBuffer(); if (b && await sum(b) === want) return c.put(f, o); }   // unchanged since the last version: not asked for again
  for (let i = 0; i < 3; i++) { const r = await fetch(`${f}?v=${want.slice(0, 10)}${i ? '-' + Date.now() : ''}`, { cache: i ? 'reload' : 'no-cache' }).catch(() => null); if (!r?.ok) continue; const b = await r.arrayBuffer(); if (await sum(b) === want) return c.put(f, new Response(b, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } })); }
  throw new Error('not the right file: ' + f);
}
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => Promise.all(Object.entries(FILES).map(([f, want]) => bring(c, f, want)))).catch(async x => { await caches.delete(V); throw x; })));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return; const u = new URL(e.request.url);
  // music is streamed in pieces (Range): the browser asks for it itself, a whole file as the answer to a piece stops Safari
  if (u.origin !== location.origin || u.pathname.includes('/muzik/') || e.request.headers.has('range')) return;
  e.respondWith(caches.open(V).then(async c => await c.match(e.request, { ignoreSearch: true }) || fetch(e.request)));
});
