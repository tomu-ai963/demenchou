// 出面帳の Service Worker: 一度開いた端末なら、電波がなくても起動できるようにする。
//
// 方針はネットワーク優先。つながるときは常に最新を取りに行き、取れた応答をキャッシュに上書きする。
// つながらないときだけキャッシュから返す。版を上げ忘れても古い画面が残り続けることはない。
//
// 扱うのは同じオリジンの GET だけ。Google Fonts は CSP（connect-src 'self'）の都合で
// ここからは取れないので素通しし、オフライン時は端末の日本語フォントで表示する（index.html の --font-*）。
// 記録は localStorage にあり、Service Worker は触らない。

const CACHE = 'demenchou-v1';
const SHELL = [
  '/',
  '/app.js',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/icons/favicon-32.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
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
  if (url.origin !== self.location.origin) return;

  // キャッシュはパスで引く（クエリ付きで開かれても同じものを返す）。
  // ページ遷移がオフラインで失敗したら、画面本体（'/'）を返す
  const path = url.pathname;
  const fallback = req.mode === 'navigate' ? '/' : path;

  event.respondWith(
    fetch(req)
      .then(res => {
        // リダイレクト済みの応答はページ遷移に使えないので、キャッシュに入れない
        if (res.ok && !res.redirected) {
          const copy = res.clone();
          event.waitUntil(caches.open(CACHE).then(cache => cache.put(path, copy)));
        }
        return res;
      })
      .catch(() => caches.match(fallback).then(hit => hit || Response.error()))
  );
});
