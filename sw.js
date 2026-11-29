/* BEY Mühendislik Araçları — çevrimdışı çalışma.
   Sayfa internet varken her açılışta güncel hâliyle indirilir; internet yoksa son kaydedilen sürüm açılır. */
var SURUM = 'bey-araclar-v1';
var DOSYALAR = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-192.png', './icons/maskable-512.png', './icons/apple-180.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SURUM).then(function (c) { return c.addAll(DOSYALAR); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== SURUM; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  var sayfa = r.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(r.url).pathname);
  if (sayfa) {
    /* Önce ağ: güncellemeler hemen gelsin; ağ yoksa önbellek */
    e.respondWith(fetch(r, { cache: 'no-store' }).then(function (y) {
      var k = y.clone(); caches.open(SURUM).then(function (c) { c.put('./index.html', k); }); return y;
    }).catch(function () { return caches.match('./index.html').then(function (y) { return y || caches.match('./'); }); }));
    return;
  }
  e.respondWith(caches.match(r).then(function (y) { return y || fetch(r).then(function (z) { var k = z.clone(); caches.open(SURUM).then(function (c) { c.put(r, k); }); return z; }); }));
});
