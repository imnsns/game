// 遊戲大廳的離線快取。改了任何檔案後，把 VERSION 數字加 1，大家的手機就會抓新版。
var VERSION = 'wto-games-v5';
var SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './shared/nav.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './games/quiz/index.html',
  './games/quiz/host.html',
  './games/quiz/style.css',
  './games/quiz/common.js',
  './games/quiz/bank.js',
  './games/quiz/banks/yilan.js',
  './games/quiz/banks/life.js',
  './games/topics/index.html',
  './games/bingo/index.html',
  './games/lotto/index.html'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION && k.indexOf('wto-games-') === 0; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // 即時連線一律直接走網路，不經過快取
  if (url.hostname === 'ntfy.sh') return;

  // MQTT 連線程式庫（cdn.jsdelivr.net）：先用快取，沒有再上網抓，斷線時遊戲頁也載得起來
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open(VERSION + '-lib').then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) { if (res.ok) c.put(req, res.clone()); return res; });
      });
    }));
    return;
  }

  // Google 字型：先用快取，沒有再上網抓
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(VERSION + '-fonts').then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; });
      });
    }));
    return;
  }

  if (url.origin !== self.location.origin) return;

  // 自己的檔案：先上網拿最新版，斷線時才用快取（題庫更新後馬上生效）
  e.respondWith(
    fetch(req).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        return hit || caches.match('./index.html');
      });
    })
  );
});
