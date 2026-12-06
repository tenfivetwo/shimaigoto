// 電波がなくても遊べるようにする仕組み（Service Worker）
// ・ゲーム本体（index.html）：まずネットから取りに行き、3秒たっても返事がなければ取っておいたものを使う
//   （直した版は、電波のあるときに開けば自動で新しくなる）
// ・アイコンなど：はじめて開いたときにまとめて取っておく
// ・文字の書体（Google Fonts）は取っておかない。電波がないときは代わりの書体で動く
// アイコンを変えたら tools/make-icons.html で ?v= が上がる。そのほかを直して取り直させたいときは VERSION を上げる
const VERSION = '2026-12-06.1';
const CORE = `core-${VERSION}`;
const CORE_FILES = [
  './', 'index.html',
  'manifest.webmanifest?v=2026120602', 'icon.svg?v=2026120602', 'icons/favicon-32.png?v=2026120602', 'icons/apple-touch-icon.png?v=2026120602',
  'icons/icon-192.png?v=2026120602', 'icons/icon-512.png?v=2026120602',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CORE).then(c => c.addAll(CORE_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('core-') && k !== CORE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function withTimeout(p, ms) { return new Promise((ok, ng) => { const t = setTimeout(() => ng(new Error('timeout')), ms); p.then(r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); ng(e); }); }); }

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(withTimeout(fetch(req), 3000).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CORE).then(c => c.put('index.html', copy)); } return res; })
      .catch(() => caches.match('index.html', { cacheName: CORE }).then(r => r || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
