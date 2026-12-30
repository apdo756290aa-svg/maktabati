/* مكتبتي — service worker: التطبيق يفتح من غير نت، والكتب اللي اتحمّلت تفضل محفوظة */
const SHELL = 'mkt-shell-v1';
const BOOKS = 'mkt-books-v1';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()).catch(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k !== SHELL && k !== BOOKS).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // صفحات التطبيق: الشبكة الأول، ولو مفيش نت نفتح من الكاش
  if (req.mode === 'navigate' || (url.origin === location.origin && /\.html?$/.test(url.pathname))) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        const c = await caches.open(SHELL); c.put(req, res.clone());
        return res;
      } catch (err) {
        return (await caches.match(req)) || (await caches.match('index.html')) || Response.error();
      }
    })());
    return;
  }

  // ملفات التطبيق الثابتة
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) { const c = await caches.open(SHELL); c.put(req, res.clone()); }
      return res;
    })());
    return;
  }

  // كتب من الـbucket: كاش أولًا، وبعدين الشبكة
  e.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && (res.headers.get('content-type') || '').match(/epub|pdf|image|octet-stream/)) {
      const c = await caches.open(BOOKS); c.put(req, res.clone());
    }
    return res;
  })());
});
