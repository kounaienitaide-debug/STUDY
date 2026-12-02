/* LeArBO Service Worker
   - 自分のサイトのファイル：ネットワーク優先（更新がすぐ反映される）。オフライン時だけキャッシュを使う。
   - Firebase SDK（gstatic）：キャッシュ優先。オフラインでもアプリが起動できる。
   - Firestore・認証などの通信（googleapis.com等）には触れない。
   ファイルを変更して公開したら、下の CACHE の番号を上げると古いキャッシュが確実に消えます。 */
const CACHE = 'learbo-v1';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Firebase SDK（JSファイル）：キャッシュ優先
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    event.respondWith(
      caches.match(req).then(hit => {
        if (hit) return hit;
        return fetch(req).then(res => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // それ以外の他サイトへの通信（Firestore・認証など）は何もしない
  if (url.origin !== self.location.origin) return;

  // 自分のサイトのファイル：ネットワーク優先、失敗したらキャッシュ
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined))
      )
  );
});
