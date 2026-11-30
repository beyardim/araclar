/* BEY PROJE — Eklenti ekranları (4)
   Telefon ↔ bilgisayar eşitleme (kullanıcının kendi gizli GitHub deposu), rapor gönderme (WhatsApp / e-posta),
   ölçüm cihazlarım ve kalibrasyon, kısa devre hesabı, fotoğraf tarih/konum damgası, yeni dönem raporu. */
(function () {
  'use strict';
  var A = window.BeyEkAraclar; if (!A) return;
  var el = A.el, n = A.n, f = A.f, esc = A.esc, oku = A.oku, yaz = A.yaz, kart = A.kart, alan = A.alan, girdi = A.girdi, secim = A.secim, dug = A.dug, sonucKutu = A.sonucKutu, durumKutu = A.durumKutu;
  function RAP() { return window.TuelsanRapor; }
  function DBR() { try { return RAP().DB(); } catch (e) { return null; } }
  function saat(t) { var d = new Date(t); return d.toLocaleDateString('tr-TR') + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function u8b64(u) { var s = '', k = 0x8000; for (var i = 0; i < u.length; i += k) s += String.fromCharCode.apply(null, u.subarray(i, i + k)); return btoa(s); }
  function b64u8(b) { var s = atob(b.replace(/\s/g, '')), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function metinB64(t) { return u8b64(new TextEncoder().encode(t)); }
  function b64Metin(b) { return new TextDecoder().decode(b64u8(b)); }

  /* ================================================================ 1) EŞİTLEME */
  var ES = { calisiyor: false, son: oku('esitle-son', 0), durum: '' };
  function ayar() { return oku('esitle', null); }
  function gh(a, yontem, yol, govde) {
    return fetch('https://api.github.com/repos/' + a.sahip + '/' + a.depo + yol, { method: yontem || 'GET', cache: 'no-store', headers: { Authorization: 'Bearer ' + a.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body: govde ? JSON.stringify(govde) : undefined })
      .then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { } if (!r.ok) { var e2 = new Error((j && j.message) || ('HTTP ' + r.status)); e2.durum = r.status; throw e2; } return j; }); });
  }
  function sinirli(isler, adet) {   // en fazla `adet` paralel
    var i = 0, sonuc = [];
    function bir() { if (i >= isler.length) return Promise.resolve(); var k = i++; return isler[k]().then(function (v) { sonuc[k] = v; return bir(); }); }
    var p = []; for (var j = 0; j < Math.min(adet, isler.length); j++) p.push(bir());
    return Promise.all(p).then(function () { return sonuc; });
  }
  /* ek2'nin fotoğraf deposu */
  var ekdb = null;
  function ekDb() { if (!ekdb) ekdb = new Promise(function (ok, red) { var r = indexedDB.open('bey-ek', 1); r.onupgradeneeded = function () { r.result.createObjectStore('foto'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { red(r.error); }; }); return ekdb; }
  function ekFotoOku(id) { return ekDb().then(function (d) { return new Promise(function (ok) { var r = d.transaction('foto').objectStore('foto').get(id); r.onsuccess = function () { ok(r.result || null); }; r.onerror = function () { ok(null); }; }); }); }
  function ekFotoYaz(id, v) { return ekDb().then(function (d) { return new Promise(function (ok) { var t = d.transaction('foto', 'readwrite'); t.objectStore('foto').put(v, id); t.oncomplete = ok; t.onerror = ok; }); }); }

  var CIHAZA_OZEL = ['esitle', 'esitle-son', 'esitle-iz', 'bildirim-son', 'son-yedek', 'tema', 'damga'];
  function ekAnahtarlar() { var L = []; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf('bey-ek-') === 0 && CIHAZA_OZEL.indexOf(k.slice(7)) < 0) L.push(k.slice(7)); } return L; }
  function yerelVeri() {
    var DB = DBR(), ek = {};
    ekAnahtarlar().forEach(function (k) { ek[k] = oku(k, null); });
    return { surum: 1, raporlar: DB.raporlar, tesisler: DB.tesisler, silinen: DB.silinen || {}, profil: DB.profil || {}, cihazlar: DB.cihazlar || [], imzam: DB.imzam || null, ayar: DB.ayar || {}, ek: ek };
  }
  function nesneMi(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function gBirlestir(a, b, sil) {      // {id:{g}} nesnelerini en yeni g'ye göre birleştirir
    var o = {}; [b || {}, a || {}].forEach(function (src) { Object.keys(src).forEach(function (id) { var x = src[id]; if (!o[id] || (x && (x.g || 0) > (o[id].g || 0))) o[id] = x; }); });
    if (sil) Object.keys(sil).forEach(function (id) { if (o[id] && sil[id] >= (o[id].g || 0)) delete o[id]; });
    return o;
  }
  function birlestir(Y, U) {          // Y: yerel, U: uzak
    if (!U) return Y;
    var sil = {}; [U.silinen || {}, Y.silinen || {}].forEach(function (s) { Object.keys(s).forEach(function (k) { sil[k] = Math.max(sil[k] || 0, s[k]); }); });
    var cih = (Y.cihazlar || []).slice(); (U.cihazlar || []).forEach(function (c) { if (!cih.some(function (x) { return x.ad === c.ad && x.seri === c.seri; })) cih.push(c); });
    var prof = Object.assign({}, U.profil || {}, Y.profil || {});
    var ek = {}, yek = Y.ek || {}, uek = U.ek || {};
    var ygSil = Object.assign({}, uek['yg-silinen'] || {}, yek['yg-silinen'] || {});
    Object.keys(Object.assign({}, uek, yek)).forEach(function (k) {
      var a = yek[k], b = uek[k];
      if (a == null) { ek[k] = b; return; } if (b == null) { ek[k] = a; return; }
      if (nesneMi(a) && nesneMi(b) && Object.keys(Object.assign({}, a, b)).every(function (i) { var x = a[i] || b[i]; return nesneMi(x) && 'g' in x; })) { ek[k] = gBirlestir(a, b, k === 'yg-ziyaret' ? ygSil : null); return; }
      if (Array.isArray(a) && Array.isArray(b) && a.concat(b).every(function (x) { return typeof x === 'string'; })) { ek[k] = a.concat(b.filter(function (x) { return a.indexOf(x) < 0; })); return; }
      ek[k] = a;
    });
    return { surum: 1, raporlar: gBirlestir(Y.raporlar, U.raporlar, sil), tesisler: gBirlestir(Y.tesisler, U.tesisler), silinen: sil, profil: prof, cihazlar: cih, imzam: Y.imzam || U.imzam || null, ayar: Object.assign({}, U.ayar || {}, Y.ayar || {}), ek: ek };
  }
  function uygula(V) {
    var DB = DBR();
    var ak = RAP().aktif && RAP().aktif(), akId = ak && ak.rid;
    if (akId && DB.raporlar[akId]) V.raporlar[akId] = DB.raporlar[akId];   // açık (düzenlenen) rapora dokunma; o sürüm gönderilir
    var yeniR = {}; Object.keys(V.raporlar).forEach(function (id) {   // nesne kimliğini koru: açık ekranlar eski kopyaya yazmasın
      var x = DB.raporlar[id], y = V.raporlar[id];
      if (x && x !== y) { Object.keys(x).forEach(function (k) { if (k.charAt(0) !== '_' && !(k in y)) delete x[k]; }); Object.keys(y).forEach(function (k) { x[k] = y[k]; }); yeniR[id] = x; } else yeniR[id] = y;
    });
    V.raporlar = yeniR;
    DB.raporlar = V.raporlar; DB.tesisler = V.tesisler; DB.silinen = V.silinen; DB.profil = V.profil; DB.cihazlar = V.cihazlar; DB.imzam = V.imzam; DB.ayar = V.ayar;
    RAP().kaydet();
    Object.keys(V.ek || {}).forEach(function (k) { if (V.ek[k] != null) yaz(k, V.ek[k]); });
  }
  function fotoListesi(V) {
    var R = RAP(), rap = [], ek = [];
    Object.keys(V.raporlar).forEach(function (id) { R.fotoKimlikleri(V.raporlar[id]).forEach(function (x) { if (x && rap.indexOf(x) < 0) rap.push(x); }); });
    if (V.imzam && V.imzam.id && rap.indexOf(V.imzam.id) < 0) rap.push(V.imzam.id);
    var yg = (V.ek && V.ek['yg-ziyaret']) || {}; Object.keys(yg).forEach(function (id) { (yg[id].foto || []).forEach(function (x) { if (ek.indexOf(x) < 0) ek.push(x); }); });
    return { rap: rap, ek: ek };
  }
  function esitle(sessiz) {
    var a = ayar(); if (!a || !a.token) return Promise.reject(new Error('Eşitleme ayarlanmamış'));
    if (ES.calisiyor) return ES.calisiyor;
    durumYaz('Eşitleniyor…');
    ES.calisiyor = gh(a, 'GET', '').then(function (repo) {
      if (!repo.private) throw new Error('Depo gizli (Private) değil. Verilerinizin güvenliği için depoyu Private yapın.');
      var dal = repo.default_branch || 'main';
      return gh(a, 'GET', '/git/ref/heads/' + dal).catch(function (e) {
        if (e.durum !== 409 && e.durum !== 404) throw e;   // boş depo: ilk dosyayı oluştur
        return gh(a, 'PUT', '/contents/README.md', { message: 'BEY Araçlar eşitleme deposu', content: metinB64('# BEY Araçlar\n\nBu depo BEY Mühendislik Araçları uygulamasının eşitleme verisini tutar. Elle değiştirmeyin.\n') }).then(function () { return gh(a, 'GET', '/git/ref/heads/' + dal); });
      }).then(function (ref) {
        var ust = ref.object.sha;
        return gh(a, 'GET', '/git/commits/' + ust).then(function (c) { return gh(a, 'GET', '/git/trees/' + c.tree.sha + '?recursive=1').then(function (t) { return { ust: ust, agacSha: c.tree.sha, agac: t.tree || [] }; }); });
      }).then(function (D) {
        var uzakDosya = {}; D.agac.forEach(function (x) { if (x.type === 'blob') uzakDosya[x.path] = x.sha; });
        var veriP = uzakDosya['veri.json'] ? gh(a, 'GET', '/git/blobs/' + uzakDosya['veri.json']).then(function (b) { return JSON.parse(b64Metin(b.content)); }) : Promise.resolve(null);
        return veriP.then(function (U) {
          var Y = JSON.parse(JSON.stringify(yerelVeri(), function (k, v) { return k.charAt(0) === '_' ? undefined : v; })), V = birlestir(Y, U), once = JSON.stringify(Y);
          uygula(V);
          var FL = fotoListesi(V), R = RAP();
          /* eksik fotoğrafları indir */
          var indir = [];
          FL.rap.forEach(function (id) { indir.push(function () { return R.fotoOku(id).then(function (v) { if (v || !uzakDosya['foto/' + id + '.json']) return; return gh(a, 'GET', '/git/blobs/' + uzakDosya['foto/' + id + '.json']).then(function (b) { var o = JSON.parse(b64Metin(b.content)); o.u8 = b64u8(o.u8); return R.fotoYaz(id, o); }); }); }); });
          FL.ek.forEach(function (id) { indir.push(function () { return ekFotoOku(id).then(function (v) { if (v || !uzakDosya['ekfoto/' + id + '.txt']) return; return gh(a, 'GET', '/git/blobs/' + uzakDosya['ekfoto/' + id + '.txt']).then(function (b) { return ekFotoYaz(id, b64Metin(b.content)); }); }); }); });
          return sinirli(indir, 4).then(function () {
            /* yüklenecekler */
            var yukle = [];
            FL.rap.forEach(function (id) { if (!uzakDosya['foto/' + id + '.json']) yukle.push(function () { return R.fotoOku(id).then(function (v) { if (!v || !v.u8) return null; var o = {}; Object.keys(v).forEach(function (k) { o[k] = k === 'u8' ? u8b64(v.u8) : v[k]; }); return gh(a, 'POST', '/git/blobs', { content: metinB64(JSON.stringify(o)), encoding: 'base64' }).then(function (b) { return { path: 'foto/' + id + '.json', mode: '100644', type: 'blob', sha: b.sha }; }); }); }); });
            FL.ek.forEach(function (id) { if (!uzakDosya['ekfoto/' + id + '.txt']) yukle.push(function () { return ekFotoOku(id).then(function (v) { if (!v) return null; return gh(a, 'POST', '/git/blobs', { content: metinB64(v), encoding: 'base64' }).then(function (b) { return { path: 'ekfoto/' + id + '.txt', mode: '100644', type: 'blob', sha: b.sha }; }); }); }); });
            var metin = JSON.stringify(V, function (k, v) { return k.charAt(0) === '_' ? undefined : v; }), degisti = !U || JSON.stringify(U) !== metin;
            return sinirli(yukle, 4).then(function (girdiler) {
              girdiler = girdiler.filter(Boolean);
              if (!degisti && !girdiler.length) return { gelen: once !== metin, giden: 0 };
              return gh(a, 'POST', '/git/blobs', { content: metinB64(metin), encoding: 'base64' }).then(function (vb) {
                girdiler.push({ path: 'veri.json', mode: '100644', type: 'blob', sha: vb.sha });
                return gh(a, 'POST', '/git/trees', { base_tree: D.agacSha, tree: girdiler });
              }).then(function (t) { return gh(a, 'POST', '/git/commits', { message: 'Eşitleme ' + saat(Date.now()) + ' (' + (navigator.userAgent.match(/Android|iPhone|Windows|Mac/) || ['cihaz'])[0] + ')', tree: t.sha, parents: [D.ust] }); })
                .then(function (c) { return gh(a, 'PATCH', '/git/refs/heads/' + dal, { sha: c.sha }); })
                .then(function () { return { gelen: once !== metin, giden: girdiler.length }; });
            });
          });
        });
      });
    }).then(function (s) {
      ES.son = Date.now(); yaz('esitle-son', ES.son); yaz('esitle-iz', izAl()); ES.calisiyor = false; durumYaz();
      if (s.gelen) { var rs = document.getElementById('raporSayfa'); var ak = RAP().aktif && RAP().aktif(); if (rs && !ak && rs.classList.contains('acik')) { try { RAP().ac(); } catch (e) { } } }
      return s;
    }, function (e) {
      ES.calisiyor = false; ES.durum = 'hata'; durumYaz('Eşitlenemedi');
      var m = e.durum === 401 ? 'Anahtar (token) geçersiz ya da süresi dolmuş.' : e.durum === 404 ? 'Depo bulunamadı ya da anahtarın bu depoya izni yok.' : e.durum === 403 ? 'Anahtarın bu depoya yazma izni yok (Contents: Read and write olmalı).' : e.durum === 422 || e.durum === 409 ? 'Başka bir cihaz aynı anda eşitledi; tekrar deneyin.' : (navigator.onLine ? e.message : 'İnternet bağlantısı yok.');
      var e2 = new Error(m); e2.durum = e.durum; throw e2;
    });
    return ES.calisiyor;
  }
  function izAl() { try { return String(JSON.stringify(yerelVeri()).length) + ':' + Object.keys(DBR().raporlar).reduce(function (s, k) { return s + (DBR().raporlar[k].g || 0); }, 0); } catch (e) { return ''; } }
  function durumYaz(m) {
    var b = document.getElementById('ekEsitleDug'); if (!b) return;
    if (!ayar()) { b.textContent = '☁ Eşitleme: Kapalı'; return; }
    b.textContent = m ? '☁ ' + m : (ES.durum === 'hata' ? '☁ Eşitlenemedi' : ES.son ? '☁ Eşitlendi ' + saat(ES.son).slice(-5) : '☁ Eşitle');
  }
  function otomatik() {
    if (!ayar() || ES.calisiyor || !navigator.onLine) return;
    var degisik = oku('esitle-iz', '') !== izAl(), eski = Date.now() - ES.son > 10 * 60 * 1000;
    if (degisik || eski) esitle(true).catch(function () { });
  }
  function esitlemeEkrani() {
    A.ekranAc('Telefon ↔ Bilgisayar Eşitleme', function (g) {
      var a = ayar() || { sahip: 'beyardim', depo: 'bey-veri', token: '' };
      var durum = el('div');
      function durumCiz(m, tur) { durum.innerHTML = ''; durum.appendChild(durumKutu(tur || (ayar() ? 'iyi' : 'bilgi'), m || (ayar() ? 'Eşitleme açık · ' + (ES.son ? 'son eşitleme ' + saat(ES.son) : 'henüz eşitlenmedi') : 'Eşitleme kapalı. Aşağıdaki adımları bir kez yapın; sonra her cihazda aynı bilgileri girin.'))); }
      durumCiz();
      g.appendChild(kart('Durum', [durum, el('p', { class: 'bh-not', text: 'Raporlar, tesisler, fotoğraflar, imzalar, ölçüm cihazları, YG ziyaretleri ve diğer araçlardaki kayıtlar, yalnızca sizin göreceğiniz gizli bir GitHub deposunda tutulur. Uygulama açılınca ve değişiklik yaptıkça kendiliğinden eşitlenir. Aynı raporu iki cihazda değiştirirseniz en son kaydedilen geçerli olur.' })]));
      var adim = el('ol', { class: 'ek-adim' });
      adim.innerHTML = '<li><a href="https://github.com/new" target="_blank" rel="noopener">github.com/new</a> sayfasını açın. Repository name: <b>bey-veri</b>, <b>Private</b> seçin ve “Create repository” deyin.</li>' +
        '<li><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Yeni erişim anahtarı (fine-grained token)</a> sayfasını açın. Token name: <b>BEY Araclar</b>, Expiration: <b>1 yıl</b> (veya “No expiration”).</li>' +
        '<li>Repository access: <b>Only select repositories</b> → <b>bey-veri</b>. Permissions → Repository permissions → <b>Contents: Read and write</b>. “Generate token” deyin ve çıkan <code>github_pat_…</code> anahtarını kopyalayın.</li>' +
        '<li>Anahtarı aşağıya yapıştırıp “Bağlan ve eşitle”ye basın. Bilgisayarda da aynı anahtarı girin (anahtarı kendinize WhatsApp’tan göndermek yerine, telefonda kopyalayıp bilgisayarda bir kez daha oluşturabilirsiniz).</li>';
      g.appendChild(kart('Bir kerelik kurulum', [adim]));
      var sa = girdi(a.sahip, { inputmode: 'text', autocapitalize: 'off' }), de = girdi(a.depo, { inputmode: 'text', autocapitalize: 'off' }), to = el('input', { type: 'password', value: a.token || '', placeholder: 'github_pat_…', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
      to.className = sa.className;
      var bag = dug(ayar() ? 'Kaydet ve şimdi eşitle' : 'Bağlan ve eşitle', function () {
        var y = { sahip: sa.value.trim(), depo: de.value.trim(), token: to.value.trim() };
        if (!y.sahip || !y.depo || !y.token) { durumCiz('Kullanıcı adı, depo adı ve anahtar gerekli.', 'kotu'); return; }
        yaz('esitle', y); bag.disabled = true; durumCiz('Eşitleniyor… (ilk seferde fotoğraflar yüklendiği için biraz sürebilir)', 'bilgi');
        esitle().then(function (s) { bag.disabled = false; durumCiz('Eşitlendi ✓ ' + (s.giden ? s.giden + ' dosya yüklendi. ' : '') + (s.gelen ? 'Diğer cihazdan yeni kayıtlar geldi.' : ''), 'iyi'); },
          function (e) { bag.disabled = false; durumCiz(e.message, 'kotu'); if (e.durum === 401 || e.durum === 404) { yaz('esitle', null); durumYaz(); } });
      }, 'ana');
      g.appendChild(kart('Bağlantı', [el('div', { class: 'bh-f' }, [alan('GitHub kullanıcı adı', sa), alan('Depo adı', de), alan('Erişim anahtarı (token)', to)]),
        el('p', { class: 'bh-not', text: 'Anahtar yalnızca bu cihazda saklanır. Telefonunuzu kaybederseniz GitHub’da anahtarı silmeniz yeterli.' }),
        el('div', { class: 'bh-alt' }, [bag, ayar() ? dug('Bu cihazda eşitlemeyi kapat', function () { yaz('esitle', null); durumYaz(); esitlemeEkrani(); }, 'ek-tehlike') : null])]));
    });
  }

  /* ================================================================ 2) RAPORU GÖNDER */
  function raporGonder() {
    var R = RAP(), ak = R.aktif && R.aktif(); if (!ak) return;
    var DB = DBR(), rp = DB.raporlar[ak.rid], tpl = R.sablonlar[rp.tpl];
    A.ekranAc('Raporu Gönder', function (g) {
      var durum = el('div'), tes = rp.tesis && DB.tesisler[rp.tesis] ? DB.tesisler[rp.tesis].ad : '';
      var not = el('textarea', { rows: '3' }); not.value = 'Merhaba, ' + (tes ? tes + ' ' : '') + tpl.ad.toLocaleLowerCase('tr') + ' periyodik kontrol raporu ektedir.\nBarış Efe Yardım — BEY PROJE';
      var d = R.durum(tpl, rp);
      g.appendChild(kart(rp.baslik || tpl.ad, [d.eksik.length ? durumKutu('bilgi', d.eksik.length + ' boş alan var; rapor yine de gönderilebilir.') : durumKutu('iyi', 'Rapor eksiksiz.'), el('div', { class: 'bh-f' }, [alan('Mesaj', not)])]));
      function hazirla(tur) {
        durum.innerHTML = ''; durum.appendChild(durumKutu('bilgi', (tur === 'pdf' ? 'PDF' : 'Word') + ' hazırlanıyor…'));
        return Promise.all([R.fotolariYukle(rp), R.imzaYukle(rp)]).then(function (x) { return tur === 'pdf' ? R.pdfUret(rp.tpl, rp, x[0], x[1]) : R.docxUret(rp.tpl, rp, x[0], x[1]); }).then(function (u) {
          var ad = R.dosyaAdiRapor(rp, tpl); if (tur === 'pdf') ad = ad.replace(/\.docx$/, '.pdf');
          return new File([u], ad, { type: tur === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
        });
      }
      function gonder(tur) {
        hazirla(tur).then(function (fl) {
          durum.innerHTML = '';
          if (navigator.canShare && navigator.canShare({ files: [fl] })) {
            return navigator.share({ files: [fl], title: fl.name, text: not.value }).then(function () { durum.appendChild(durumKutu('iyi', 'Paylaşım ekranı açıldı. WhatsApp, e-posta veya Drive’ı seçebilirsiniz.')); }, function (e) { if (e && e.name !== 'AbortError') durum.appendChild(durumKutu('kotu', 'Paylaşılamadı: ' + e.message)); });
          }
          R.dosyaKaydet(fl.name, fl);
          durum.appendChild(durumKutu('bilgi', 'Bu cihaz dosya paylaşımını desteklemiyor; dosya indirildi. Aşağıdaki düğmelerle mesajı açıp dosyayı ekleyin.'));
          durum.appendChild(el('div', { class: 'bh-alt' }, [dug('WhatsApp’ı aç', function () { window.open('https://wa.me/?text=' + encodeURIComponent(not.value), '_blank'); }), dug('E-postayı aç', function () { location.href = 'mailto:?subject=' + encodeURIComponent(fl.name) + '&body=' + encodeURIComponent(not.value); })]));
        }).catch(function (e) { durum.innerHTML = ''; durum.appendChild(durumKutu('kotu', 'Oluşturulamadı: ' + (e && e.message || e))); });
      }
      g.appendChild(kart('Gönder', [el('div', { class: 'bh-alt' }, [dug('📤 PDF gönder', function () { gonder('pdf'); }, 'ana'), dug('📤 Word gönder', function () { gonder('docx'); })]), durum,
        el('p', { class: 'bh-not', text: 'Telefonun paylaşım ekranı açılır; WhatsApp’ta kişiyi ya da grubu seçin. Bilgisayarda paylaşım desteklenmezse dosya indirilir ve WhatsApp Web / e-posta açılır.' })]));
    });
  }
  function dosyaKaydetUyum() {   // dosyaKaydet File/Blob değil Uint8Array bekleyebilir
    var R = RAP(); if (!R || R._gonderSarili) return; var eski = R.dosyaKaydet;
    R.dosyaKaydet = function (ad, v) { if (v instanceof Blob) return v.arrayBuffer().then(function (b) { return eski(ad, new Uint8Array(b)); }); return eski(ad, v); };
    R._gonderSarili = true;
  }

  /* ================================================================ 3) ÖLÇÜM CİHAZLARIM */
  function kalibrasyonDurumu(c) { var d = A.tarihCoz(c.gecerlilik); if (!d) return { tur: 'yok', gun: null, m: 'Geçerlilik tarihi yok' }; var gun = A.gunFark(d); return gun < 0 ? { tur: 'gecti', gun: gun, m: 'Süresi ' + (-gun) + ' gün önce doldu' } : gun <= 30 ? { tur: 'yakin', gun: gun, m: gun + ' gün kaldı' } : { tur: 'iyi', gun: gun, m: 'Geçerli · ' + gun + ' gün' }; }
  function cihazlarim() {
    A.ekranAc('Ölçüm Cihazlarım', function (g) {
      var DB = DBR(); if (!DB) return; DB.cihazlar = DB.cihazlar || [];
      var liste = el('div');
      function ciz() {
        liste.innerHTML = ''; cihazEtiket();
        if (!DB.cihazlar.length) liste.appendChild(el('p', { class: 'bh-not', text: 'Kayıtlı cihaz yok. Eklediğiniz cihazları raporun “Ölçüm cihazı” bölümünde tek dokunuşla uygulayabilirsiniz.' }));
        DB.cihazlar.forEach(function (c, i) {
          var k = kalibrasyonDurumu(c), alanlar = [['ad', 'Cihaz adı / modeli'], ['seri', 'Seri numarası'], ['tarih', 'Kalibrasyon tarihi'], ['gecerlilik', 'Geçerlilik tarihi']];
          var kutu = el('div', { class: 'ek-cihaz ek-cihaz-' + k.tur });
          kutu.appendChild(el('div', { class: 'ek-cihaz-bas' }, [el('b', { text: c.ad || 'Adsız cihaz' }), el('span', { class: 'ek-cihaz-etk', text: k.m })]));
          kutu.appendChild(el('div', { class: 'bh-f' }, alanlar.map(function (x) { var i2 = girdi(c[x[0]] || '', { inputmode: 'text', placeholder: x[0] === 'ad' || x[0] === 'seri' ? '' : 'gg.aa.yyyy' }); i2.addEventListener('change', function () { c[x[0]] = i2.value.trim(); RAP().kaydet(); ciz(); }); return alan(x[1], i2); })));
          kutu.appendChild(el('div', { class: 'bh-alt' }, [dug('Kalibrasyon yenilendi (+1 yıl)', function () { var t = new Date(), s = new Date(t); s.setFullYear(s.getFullYear() + 1); c.tarih = A.tarihYaz(t); c.gecerlilik = A.tarihYaz(s); RAP().kaydet(); ciz(); }), dug('Sil', function () { if (confirm((c.ad || 'Cihaz') + ' silinsin mi?')) { DB.cihazlar.splice(i, 1); RAP().kaydet(); ciz(); } }, 'ek-tehlike')]));
          liste.appendChild(kutu);
        });
      }
      ciz();
      g.appendChild(kart('Cihazlar', [liste, el('div', { class: 'bh-alt' }, [dug('+ Cihaz ekle', function () { DB.cihazlar.push({ ad: '', seri: '', tarih: '', gecerlilik: '' }); RAP().kaydet(); ciz(); var s = liste.querySelectorAll('.ek-cihaz'); if (s.length) { s[s.length - 1].scrollIntoView({ block: 'center' }); var i = s[s.length - 1].querySelector('input'); if (i) i.focus(); } }, 'ana')])]));
      g.appendChild(kart('Hatırlatma', [el('p', { class: 'bh-not', text: 'Kalibrasyon süresi 30 gün içinde dolacak ya da dolmuş cihazlar ana sayfadaki kartta uyarı olarak görünür; bildirimler açıksa son 7 günde telefonunuza bildirim de gelir. Süresi dolmuş cihazı rapora uygularken uygulama ayrıca uyarır.' })]));
    });
  }
  function cihazUyariSayisi() { var DB = DBR(); return ((DB && DB.cihazlar) || []).filter(function (c) { var k = kalibrasyonDurumu(c); return k.tur === 'gecti' || k.tur === 'yakin'; }).length; }

  /* ================================================================ 4) KISA DEVRE HESABI */
  var PCU = { 50: 1100, 100: 1750, 160: 2350, 250: 3250, 315: 3900, 400: 4600, 500: 5500, 630: 6500, 800: 8400, 1000: 10500, 1250: 13500, 1600: 17000, 2000: 21000, 2500: 26500 };
  var ICU = [4.5, 6, 10, 15, 16, 20, 25, 36, 42, 50, 65, 70, 85, 100, 150];
  function kisaDevreHesap(K) {
    var Un = 400, cmax = 1.05, cmin = 0.95, Sk = n(K.sk) * 1e6, Sn = n(K.sn) * 1e3, uk = n(K.uk) / 100;
    var pc = n(K.pcu); if (!isFinite(pc)) { var yak = Object.keys(PCU).map(Number).sort(function (a, b) { return Math.abs(a - n(K.sn)) - Math.abs(b - n(K.sn)); })[0]; pc = PCU[yak] * Math.pow(n(K.sn) / yak, 0.85); }
    if (!(Sk > 0 && Sn > 0 && uk > 0)) return null;
    var ZQ = cmax * Un * Un / Sk, XQ = 0.995 * ZQ, RQ = 0.1 * XQ;
    var ZT = uk * Un * Un / Sn, RT = pc * Un * Un / (Sn * Sn), XT = Math.sqrt(Math.max(0, ZT * ZT - RT * RT));
    var R = RQ + RT, X = XQ + XT, Rs = RQ + RT, Xs = XQ + XT, sonuc = [];
    function nokta(ad, R1, X1, Rl, Xl) { var Z = Math.hypot(R1, X1), Ik3 = cmax * Un / (Math.sqrt(3) * Z), Zs = Math.hypot(Rl, Xl), Ik1 = cmin * 230 / Zs; return { ad: ad, Z: Z, Ik3: Ik3 / 1000, Zs: Zs, Ik1: Ik1 / 1000, ip: Ik3 * Math.sqrt(2) * (1.02 + 0.98 * Math.exp(-3 * R1 / X1)) / 1000 }; }
    sonuc.push(nokta('Trafo AG çıkışı (ana pano girişi)', R, X, Rs, Xs));
    (K.hat || []).forEach(function (h) {
      var L = n(h.l), S = n(h.s), p = Math.max(1, n(h.p) || 1), rho = h.m === 'Al' ? 0.0294 : 0.0185; if (!(L > 0 && S > 0)) return;
      var Rk = rho * L / (S * p), Xk = 0.08e-3 * L / p;
      R += Rk; X += Xk; Rs += 2 * Rk * 1.24; Xs += 2 * Xk;   // döngü: faz + PE (aynı kesit), 70 °C iletken direnci
      sonuc.push(nokta(h.ad || 'Nokta', R, X, Rs, Xs));
    });
    return { noktalar: sonuc, In: Sn / (Math.sqrt(3) * Un), pc: pc };
  }
  function kisaDevre() {
    var K = oku('kisadevre', null) || { sk: '500', sn: '630', uk: '4', pcu: '', hat: [{ ad: 'Ana pano', l: '15', s: '240', p: '2', m: 'Cu' }, { ad: 'Kat tali panosu', l: '40', s: '25', p: '1', m: 'Cu' }] };
    A.ekranAc('Kısa Devre Hesabı', function (g) {
      function kaydet() { yaz('kisadevre', K); hesapla(); }
      var sk = girdi(K.sk), sn = girdi(K.sn), uk = girdi(K.uk), pcu = girdi(K.pcu, { placeholder: 'boşsa tipik değer' });
      [[sk, 'sk'], [sn, 'sn'], [uk, 'uk'], [pcu, 'pcu']].forEach(function (x) { x[0].addEventListener('input', function () { K[x[1]] = x[0].value; if (x[1] === 'sn' && !K.ukEl) { var v = n(x[0].value); K.uk = v > 630 ? '6' : '4'; uk.value = K.uk; } kaydet(); }); });
      uk.addEventListener('input', function () { K.ukEl = true; });
      g.appendChild(kart('Şebeke ve trafo', [el('div', { class: 'bh-f' }, [alan('Şebeke kısa devre gücü Sk" (MVA)', sk), alan('Trafo gücü Sn (kVA)', sn), alan('Kısa devre gerilimi uk (%)', uk), alan('Bakır kaybı Pcu (W)', pcu)]), el('p', { class: 'bh-not', text: 'Sk" bilinmiyorsa dağıtım şirketinden (SEDAŞ) alınan değeri girin; 34,5 kV dağıtımda genellikle 250–500 MVA aralığındadır. Değer büyüdükçe sonuç güvenli tarafta kalır.' })]));
      var tb = el('tbody');
      function hatCiz() {
        tb.innerHTML = '';
        K.hat.forEach(function (h, i) {
          var ad = girdi(h.ad, { inputmode: 'text' }), l = girdi(h.l), s = girdi(h.s), p = girdi(h.p), m = secim([['Cu', 'Cu'], ['Al', 'Al']], h.m);
          [[ad, 'ad'], [l, 'l'], [s, 's'], [p, 'p']].forEach(function (x) { x[0].addEventListener('input', function () { h[x[1]] = x[0].value; kaydet(); }); });
          m.addEventListener('change', function () { h.m = m.value; kaydet(); });
          tb.appendChild(el('tr', {}, [el('td', { 'data-et': 'Nokta / pano' }, [ad]), el('td', { 'data-et': 'Uzunluk (m)' }, [l]), el('td', { 'data-et': 'Kesit (mm²)' }, [s]), el('td', { 'data-et': 'Paralel' }, [p]), el('td', { 'data-et': 'İletken' }, [m]), el('td', { class: 'ek-sil-td' }, [el('button', { type: 'button', class: 'ek-x', text: '×', 'aria-label': 'Sil', on: { click: function () { K.hat.splice(i, 1); hatCiz(); kaydet(); } } })])]));
        });
      }
      hatCiz();
      g.appendChild(kart('Kablo hattı (trafodan itibaren sırayla)', [el('div', { class: 'ek-kaydir' }, [el('table', { class: 'ek-tablo ek-giris' }, [el('thead', { html: '<tr><th>Nokta / pano</th><th>L (m)</th><th>S (mm²)</th><th>Paralel</th><th>İletken</th><th></th></tr>' }), tb])]), el('div', { class: 'bh-alt' }, [dug('+ Pano ekle', function () { K.hat.push({ ad: '', l: '', s: '', p: '1', m: 'Cu' }); hatCiz(); kaydet(); })])]));
      var sonuc = el('div'); g.appendChild(kart('Sonuç', [sonuc]));
      g.appendChild(kart('Yöntem', [el('p', { class: 'bh-not', html: 'IEC 60909 empedans yöntemi: <code>Ik3 = c·Un / (√3·|Z|)</code>, c<sub>max</sub> = 1,05. Şebeke <code>Z<sub>Q</sub> = c·Un²/Sk"</code> (X/R = 10), trafo <code>Z<sub>T</sub> = uk·Un²/Sn</code>, <code>R<sub>T</sub> = Pcu·Un²/Sn²</code>, kablo X = 0,08 mΩ/m. Faz-toprak (en küçük) akımı faz + koruma iletkeninin aynı kesitte olduğu ve iletkenin 70 °C’de olduğu varsayımıyla yaklaşık hesaplanır: <code>Ik1 ≈ 0,95·230 / Zs</code>. Kesicinin kesme kapasitesi (Icu) noktadaki Ik3’ten büyük olmalıdır.' })]));
      var aktar = el('div'); g.appendChild(kart('Rapora yaz', [aktar]));
      function hesapla() {
        var H = kisaDevreHesap(K); sonuc.innerHTML = ''; aktar.innerHTML = '';
        if (!H) { sonuc.appendChild(durumKutu('kotu', 'Sk", trafo gücü ve uk değerlerini girin.')); return; }
        sonuc.appendChild(sonucKutu([['Trafo anma akımı', f(H.In, 0) + ' A'], ['Ana pano Ik3', f(H.noktalar[0].Ik3, 1) + ' kA', 'ek-vurgu'], ['Pcu', f(H.pc, 0) + ' W' + (K.pcu ? '' : ' (tipik)')]]));
        sonuc.appendChild(el('div', { class: 'ek-kaydir' }, [el('table', { class: 'bh-tablo', style: 'margin-top:12px', html: '<thead><tr><th>Nokta</th><th>Ik3 maks (kA)</th><th>ip (kA)</th><th>Ik1 min (kA)</th><th>Zs (Ω)</th><th>Önerilen Icu</th></tr></thead><tbody>' + H.noktalar.map(function (p) { var icu = ICU.filter(function (x) { return x >= p.Ik3; })[0]; return '<tr><td>' + esc(p.ad) + '</td><td><b>' + f(p.Ik3, 2) + '</b></td><td>' + f(p.ip, 1) + '</td><td>' + f(p.Ik1, 2) + '</td><td>' + f(p.Zs, 4) + '</td><td>≥ ' + (icu ? f(icu, icu % 1 ? 1 : 0) : '> 150') + ' kA</td></tr>'; }).join('') + '</tbody>' })]));
        var metin = 'KISA DEVRE HESABI (IEC 60909)\nSk" = ' + K.sk + ' MVA, Trafo ' + K.sn + ' kVA, uk = %' + K.uk + '\n' + H.noktalar.map(function (p) { return p.ad + ': Ik3 = ' + f(p.Ik3, 2) + ' kA, Ik1 min ≈ ' + f(p.Ik1, 2) + ' kA, Zs ≈ ' + f(p.Zs, 4) + ' Ω'; }).join('\n');
        sonuc.appendChild(el('div', { class: 'bh-alt' }, [dug('Özeti kopyala', function (e) { A.kopyala(metin, e.currentTarget); })]));
        var DB = DBR(), R = RAP(); if (!DB || !R) return;
        var hedefler = [];
        Object.keys(DB.raporlar).forEach(function (id) { var r = DB.raporlar[id], t = R.sablonlar[r.tpl]; if (!t || r.ar) return; var a = R.alanlar(t, r).filter(function (x) { return x.tur === 'alan' && /hesaplanan 3 faz/i.test((x.h.l || '').toLocaleLowerCase('tr')); })[0]; if (a) hedefler.push({ id: id, a: a, r: r, t: t }); });
        hedefler.sort(function (x, y) { return (y.r.g || 0) - (x.r.g || 0); });
        if (!hedefler.length) { aktar.appendChild(el('p', { class: 'bh-not', text: '“Hesaplanan 3 fazlı kısa devre akımı” alanı olan bir rapor (ör. elektrik iç tesisat) oluşturduğunuzda ana pano değerini buradan yazabilirsiniz.' })); return; }
        var sec = secim(hedefler.map(function (h) { return [h.id, (h.r.tesis && DB.tesisler[h.r.tesis] ? DB.tesisler[h.r.tesis].ad + ' — ' : (h.r.baslik ? h.r.baslik + ' — ' : '')) + h.t.ad]; }), hedefler[0].id);
        aktar.appendChild(el('div', { class: 'bh-f' }, [alan('Rapor', sec)]));
        aktar.appendChild(el('div', { class: 'bh-alt' }, [dug('Ana pano Ik3 değerini yaz (' + f(H.noktalar[0].Ik3, 1) + ' kA)', function (e) {
          var h = hedefler.filter(function (x) { return x.id === sec.value; })[0]; h.r.v[h.a.k] = f(H.noktalar[0].Ik3, 1) + ' kA'; h.r.g = Date.now(); R.kaydet();
          e.currentTarget.textContent = 'Yazıldı ✓'; setTimeout(function () { A.raporAc(h.id); }, 600);
        }, 'ana')]));
      }
      hesapla();
    });
  }

  /* ================================================================ 5) FOTOĞRAF DAMGASI */
  var konum = null, izleme = null;
  function damgaAyar() { return oku('damga', { acik: true, konum: false }); }
  function konumBaslat() {
    if (!damgaAyar().konum || izleme != null || !navigator.geolocation) return;
    try { izleme = navigator.geolocation.watchPosition(function (p) { konum = { lat: p.coords.latitude, lon: p.coords.longitude, t: Date.now() }; }, function () { }, { enableHighAccuracy: true, maximumAge: 60000, timeout: 20000 }); } catch (e) { }
  }
  window.BeyDamga = function (g, w, h, file) {
    var S = damgaAyar(); if (!S.acik) return;
    var t = file && file.lastModified && Math.abs(Date.now() - file.lastModified) < 400 * 864e5 ? file.lastModified : Date.now();
    var satir = [saat(t)];
    if (S.konum && konum && Date.now() - konum.t < 10 * 60 * 1000) satir.push(konum.lat.toFixed(5) + ', ' + konum.lon.toFixed(5));
    satir.push('BEY PROJE');
    var fs = Math.max(13, Math.round(Math.min(w, h) * 0.035)), pad = Math.round(fs * 0.5);
    g.save(); g.font = '600 ' + fs + 'px system-ui, -apple-system, Segoe UI, sans-serif'; g.textBaseline = 'top';
    var gen = Math.max.apply(0, satir.map(function (s) { return g.measureText(s).width; })) + pad * 2, yuk = satir.length * fs * 1.25 + pad * 2 - fs * 0.25;
    var x = w - gen - pad, y = h - yuk - pad;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, y, gen, yuk);
    g.fillStyle = '#fff'; satir.forEach(function (s, i) { g.fillText(s, x + pad, y + pad + i * fs * 1.25); });
    g.restore();
  };
  function damgaKutusu() {
    var S = damgaAyar();
    var c1 = el('input', { type: 'checkbox' }), c2 = el('input', { type: 'checkbox' }); c1.checked = S.acik; c2.checked = S.konum;
    c1.addEventListener('change', function () { var s = damgaAyar(); s.acik = c1.checked; yaz('damga', s); });
    c2.addEventListener('change', function () { var s = damgaAyar(); s.konum = c2.checked; yaz('damga', s); if (c2.checked) { konumBaslat(); } else if (izleme != null) { navigator.geolocation.clearWatch(izleme); izleme = null; konum = null; } });
    return el('div', { class: 'ek-damga' }, [el('label', {}, [c1, el('span', { text: '🕒 Yeni fotoğraflara tarih-saat damgası' })]), el('label', {}, [c2, el('span', { text: '📍 Konum da eklensin' })])]);
  }

  /* ================================================================ 6) YENİ DÖNEM RAPORU */
  function yeniDonem(id) {
    var R = RAP(), DB = DBR(), K = DB && DB.raporlar[id]; if (!K) return;
    var tes = K.tesis;
    if (!tes || !DB.tesisler[tes]) {
      var ad = ''; try { R.alanlar(R.sablonlar[K.tpl], K).some(function (a) { var et = (a.h && (a.h.l || a.h.b)) || ''; if (/^firma adı$|tesis adı|işletme adı/i.test(et) && K.v[a.k]) { ad = String(K.v[a.k]).trim(); return true; } return false; }); } catch (e) { }
      tes = R.tesisEkle(ad || K.baslik || R.sablonlar[K.tpl].ad); K.tesis = tes; K.g = Date.now(); R.kaydet();
    }
    A.ekranKapat(true);
    setTimeout(function () { R.ac(); setTimeout(function () { R.yeni(K.tpl, tes); }, 60); }, 80);
  }

  /* ================================================================ rapor düzenleyici ve ana sayfa bağlantıları */
  function duzenleyiciEkle() {
    var rs = document.getElementById('raporSayfa'); if (!rs) return;
    var ocr = document.getElementById('ekOcrDug'), saha = ocr || [].slice.call(rs.querySelectorAll('button')).filter(function (b) { return /Saha modu/.test(b.textContent); })[0];
    if (saha && !document.getElementById('ekGonderDug')) {
      var b = saha.cloneNode(false); b.id = 'ekGonderDug'; b.textContent = '📤 Gönder'; b.type = 'button'; b.removeAttribute('title');
      b.addEventListener('click', function (e) { e.preventDefault(); raporGonder(); });
      saha.parentNode.insertBefore(b, saha.nextSibling);
    }
    var fp = document.getElementById('rpFoto');
    if (fp && !fp.querySelector('.ek-damga')) fp.insertBefore(damgaKutusu(), fp.children[1] || null);
  }
  new MutationObserver(function () { if (document.getElementById('raporSayfa')) duzenleyiciEkle(); }).observe(document.documentElement, { childList: true, subtree: true });

  var IKON = {
    esitle: '<path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8a4 4 0 0 1 0 8"/><path d="M12 12v8M9 17l3 3 3-3"/>',
    cihaz: '<rect x="6" y="3" width="12" height="18" rx="2"/><rect x="8.5" y="6" width="7" height="4" rx="1"/><circle cx="12" cy="15.5" r="2.5"/>',
    kd: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>'
  };
  function kartYap(id, ad, ozet, etk, ara, fn) {
    var b = el('button', { type: 'button', class: 'arac', 'data-ara': ara, on: { click: fn } });
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IKON[id] + '</svg>';
    var sp = el('span', {}, [el('b', { text: ad }), el('small', { text: ozet })]); if (etk) sp.appendChild(el('span', { class: 'etk', id: id === 'cihaz' ? 'ekCihazEtk' : null, text: etk })); b.appendChild(sp); return b;
  }
  function cihazEtiket() { var e = document.getElementById('ekCihazEtk'); if (!e) return; var s = cihazUyariSayisi(); e.textContent = s ? '⚠ ' + s + ' cihaz kalibrasyonu' : 'Kalibrasyon'; e.classList.toggle('ek-etk-uyari', !!s); }
  function anaSayfa() {
    dosyaKaydetUyum();
    var rg = document.getElementById('raporAc') ? document.getElementById('raporAc').parentNode : null;
    if (rg) rg.appendChild(kartYap('cihaz', 'Ölçüm Cihazlarım', 'Cihaz, seri no ve kalibrasyon tarihleri; süresi dolmak üzere olanlar için uyarı.', 'Kalibrasyon', 'ölçüm cihazı kalibrasyon seri no megger topraklama ölçer', cihazlarim));
    var pl = document.getElementById('ekProjeListe');
    if (pl) pl.appendChild(kartYap('kd', 'Kısa Devre Hesabı', 'Trafo ve kablo hattından her panoda Ik3, Ik1 ve önerilen kesme kapasitesi; rapora yazma.', 'IEC 60909', 'kısa devre ik3 ik1 kesme kapasitesi icu trafo empedans', kisaDevre));
    var alt = document.querySelector('.ek-alt-cubuk');
    if (alt) alt.insertBefore(el('button', { type: 'button', class: 'bh-dug', id: 'ekEsitleDug', on: { click: esitlemeEkrani } }), alt.firstChild);
    durumYaz(); cihazEtiket(); konumBaslat();
    setTimeout(otomatik, 2500);
    setInterval(function () { if (!document.hidden) { otomatik(); cihazEtiket(); } }, 60 * 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', anaSayfa); else anaSayfa();
  document.addEventListener('visibilitychange', function () { if (document.hidden) otomatik(); else { cihazEtiket(); setTimeout(otomatik, 800); } });
  window.addEventListener('online', function () { setTimeout(otomatik, 1500); });
  window.BeyEk4 = { esitle: esitle, esitlemeEkrani: esitlemeEkrani, birlestir: birlestir, yerelVeri: yerelVeri, raporGonder: raporGonder, cihazlarim: cihazlarim, kalibrasyonDurumu: kalibrasyonDurumu, kisaDevre: kisaDevre, kisaDevreHesap: kisaDevreHesap, yeniDonem: yeniDonem };
})();
