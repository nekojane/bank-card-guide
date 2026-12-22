/* 离线功能：有网时先拿最新的；网慢或没网时，用上次存下来的那一份 */
const C = 'bank-card-guide-v2';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const WAIT = 2500; // 等网络最多 2.5 秒

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('bank-card-guide-') && k !== C).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const key = r.mode === 'navigate' ? './' : r;
  const net = fetch(r).then(async x => {
    if (x.ok) await (await caches.open(C)).put(key, x.clone());
    return x;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const old = await (await caches.open(C)).match(key);
    if (!old) return net;
    return Promise.race([
      net.then(x => (x.ok || x.type === 'opaqueredirect') ? x : old, () => old),
      new Promise(ok => setTimeout(() => ok(old), WAIT))
    ]);
  })());
});
