/* BEY Mühendislik Araçları — çevrimdışı çalışma.
   Sayfa internet varken her açılışta güncel hâliyle indirilir; internet yoksa son kaydedilen sürüm açılır. */
var SURUM = 'bey-araclar-v10';
var OCR = 'bey-ocr-v5';   /* okuma motoru dosyaları büyük ve değişmez: ayrı önbellekte, sürüm güncellemelerinde silinmez */
var DOSYALAR = ['./', './index.html', './ek.js', './ek2.js', './ek3.js', './ek4.js', './ek5.js', './ek.css', './etiket.html', './paratoner.html', './paratoner-dxf.js', './lib/dxf/index.mjs','./lib/fonts/inter-latin-wght-normal.woff2','./lib/fonts/inter-latin-ext-wght-normal.woff2', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-192.png', './icons/maskable-512.png', './icons/apple-180.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SURUM).then(function (c) { return c.addAll(DOSYALAR); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== SURUM && k !== OCR && k !== 'bey-bildirim'; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  if (/\/ocr\//.test(new URL(r.url).pathname)) {
    e.respondWith(caches.open(OCR).then(function (c) { return c.match(r).then(function (y) { return y || fetch(r).then(function (z) { if (z.ok) c.put(r, z.clone()); return z; }); }); }));
    return;
  }
  var yol = new URL(r.url).pathname, sayfa = r.mode === 'navigate' || /\/(index\.html)?$/.test(yol);
  if (sayfa || /\.(js|css|webmanifest|json)$/.test(yol)) {
    /* Önce ağ: güncellemeler hemen gelsin; ağ yoksa önbellek */
    e.respondWith(fetch(r, { cache: 'no-store' }).then(function (y) {
      var k = y.clone(); caches.open(SURUM).then(function (c) { c.put(sayfa ? './index.html' : r, k); }); return y;
    }).catch(function () { return caches.match(sayfa ? './index.html' : r).then(function (y) { return y || caches.match('./'); }); }));
    return;
  }
  e.respondWith(caches.match(r).then(function (y) { return y || fetch(r).then(function (z) { var k = z.clone(); caches.open(SURUM).then(function (c) { c.put(r, k); }); return z; }); }));
});

/* Bakım bildirimleri: uygulama kapalıyken de (desteklenen telefonlarda) günde birkaç kez kontrol */
function bildirimKontrol() {
  return caches.open('bey-bildirim').then(function (c) {
    var anahtar = new URL('__bildirim.json', self.registration.scope).href;
    return c.match(anahtar).then(function (y) { return y ? y.json() : null; }).then(function (v) {
      if (!v || !v.acik) return;
      return c.match(anahtar + '?son').then(function (y) { return y ? y.json() : {}; }).then(function (son) {
        var simdi = Date.now(), bugun = new Date(); bugun.setHours(0, 0, 0, 0); var gunAd = bugun.toDateString(), isler = [];
        (v.liste || []).forEach(function (x) {
          var d = new Date(x.t); d.setHours(0, 0, 0, 0); var gun = Math.round((d - bugun) / 864e5); if (gun > 7) return;
          var k = x.id + '@' + gunAd; if (son[k]) return; son[k] = simdi;
          isler.push(self.registration.showNotification(gun < 0 ? 'Periyodik kontrol süresi geçti' : 'Periyodik kontrol yaklaşıyor', { body: (x.tesis ? x.tesis + ' — ' : '') + x.tur + ': ' + (gun < 0 ? (-gun) + ' gün geçti' : gun === 0 ? 'bugün' : gun + ' gün kaldı'), icon: 'icons/icon-192.png', badge: 'icons/maskable-192.png', tag: 'bey-' + x.id, data: { url: new URL('./#takvim', self.registration.scope).href } }));
        });
        Object.keys(son).forEach(function (k) { if (simdi - son[k] > 3 * 864e5) delete son[k]; });
        isler.push(c.put(anahtar + '?son', new Response(JSON.stringify(son), { headers: { 'Content-Type': 'application/json' } })));
        return Promise.all(isler);
      });
    });
  }).catch(function () {});
}
self.addEventListener('periodicsync', function (e) { if (e.tag === 'bey-takvim') e.waitUntil(bildirimKontrol()); });
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) {
    for (var i = 0; i < l.length; i++) { if (l[i].url.indexOf(self.registration.scope) === 0) { l[i].navigate(url).catch(function () {}); return l[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});
