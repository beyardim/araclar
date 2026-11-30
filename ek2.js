/* BEY PROJE — Eklenti ekranları (2)
   Pano etiketi ve QR, YG aylık ziyaret formu, kompanzasyon kademe seçimi,
   topraklama ölçüm sihirbazı, bakım bildirimleri. */
(function () {
  'use strict';
  var A = window.BeyEkAraclar; if (!A) return;
  var el = A.el, n = A.n, f = A.f, esc = A.esc, oku = A.oku, yaz = A.yaz, kart = A.kart, alan = A.alan, girdi = A.girdi, secim = A.secim, dug = A.dug, sonucKutu = A.sonucKutu, durumKutu = A.durumKutu;

  function RAP() { return window.TuelsanRapor; }
  function DBR() { try { return RAP().DB(); } catch (e) { return null; } }
  function temelUrl() { return String(location.href).replace(/[?#].*$/, '').replace(/[^\/]*$/, ''); }
  function b64url(s) { var b = new TextEncoder().encode(s), t = ''; for (var i = 0; i < b.length; i++) t += String.fromCharCode(b[i]); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function qrSvg(metin, px) {
    var q = qrcode(0, 'M'); q.addData(metin); q.make();
    var nn = q.getModuleCount(), m = 2, top = nn + m * 2, d = '';
    for (var r = 0; r < nn; r++) for (var c = 0; c < nn; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + top + ' ' + top + '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges"><rect width="' + top + '" height="' + top + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  function alanDegeri(tpl, R, re, ilk) {
    var deg = '';
    try { RAP().alanlar(tpl, R).some(function (a) { var et = (a.h && (a.h.l || a.h.b)) || ''; if (re.test(et) && R.v[a.k]) { deg = String(R.v[a.k]).trim(); return true; } return false; }); } catch (e) { }
    return deg;
  }

  /* ---------------------------------------------------------- küçük IndexedDB (fotoğraflar) */
  var idb = null;
  function db() {
    if (idb) return idb;
    idb = new Promise(function (ok, red) { var r = indexedDB.open('bey-ek', 1); r.onupgradeneeded = function () { r.result.createObjectStore('foto'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { red(r.error); }; });
    return idb;
  }
  function fotoYaz(id, veri) { return db().then(function (d) { return new Promise(function (ok, red) { var t = d.transaction('foto', 'readwrite'); t.objectStore('foto').put(veri, id); t.oncomplete = ok; t.onerror = function () { red(t.error); }; }); }); }
  function fotoOku(id) { return db().then(function (d) { return new Promise(function (ok) { var r = d.transaction('foto').objectStore('foto').get(id); r.onsuccess = function () { ok(r.result || null); }; r.onerror = function () { ok(null); }; }); }); }
  function fotoSil(id) { return db().then(function (d) { d.transaction('foto', 'readwrite').objectStore('foto').delete(id); }); }
  function resimKucult(file, maks) {
    maks = maks || 1280;
    return new Promise(function (ok, red) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var o = Math.min(1, maks / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * o); c.height = Math.round(im.height * o); var cg = c.getContext('2d'); cg.drawImage(im, 0, 0, c.width, c.height); if (window.BeyDamga) { try { window.BeyDamga(cg, c.width, c.height, file); } catch (e) { } } URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.78)); };
      im.onerror = function () { URL.revokeObjectURL(u); red(new Error('Resim okunamadı')); };
      im.src = u;
    });
  }

  /* ================================================================ 1) PANO ETİKETİ VE QR */
  function etiketBilgi(id) {
    var DB = DBR(), R = DB.raporlar[id], tpl = RAP().sablonlar[R.tpl];
    var tesis = (R.tesis && DB.tesisler[R.tesis] ? DB.tesisler[R.tesis].ad : '') || alanDegeri(tpl, R, /^firma adı$|tesis adı|işletme adı|tesis/i) || R.baslik || '';
    var kontrol = alanDegeri(tpl, R, /^rapor tarihi$|^kontrol tarihi$|periyodik kontrol başlangıç tarihi/i) || new Date(R.g || Date.now()).toLocaleDateString('tr-TR');
    var sonraki = alanDegeri(tpl, R, /sonraki (periyodik )?kontrol tarihi/i);
    var eden = alanDegeri(tpl, R, /^adı soyadı$/i), no = alanDegeri(tpl, R, /^rapor numarası$/i);
    var k = R.sonuc || (RAP().sonucKarar ? RAP().sonucKarar(tpl, R) : null);
    var sonuc = k === 'U' ? 'UYGUN' : k === 'UD' ? 'UYGUN DEĞİL' : '';
    var veri = { t: tesis, r: tpl.ad, k: kontrol, s: sonraki, u: sonuc, e: eden, n: no };
    return { id: id, tesis: tesis, tur: tpl.ad, kontrol: kontrol, sonraki: sonraki, sonuc: sonuc, eden: eden, no: no, url: temelUrl() + 'etiket.html#' + b64url(JSON.stringify(veri)), tamam: (function () { var d = RAP().durum(tpl, R); return d.gerekli ? Math.round(100 * d.tamam / d.gerekli) : 0; })() };
  }
  function etiketHtml(e, kopya) {
    var renk = e.sonuc === 'UYGUN' ? '#1f9d55' : e.sonuc === 'UYGUN DEĞİL' ? '#c0392b' : '#6b7280';
    var h = '';
    for (var i = 0; i < kopya; i++) h += '<div class="et"><div class="et-ust"><span>PERİYODİK KONTROL</span><b>BEY PROJE</b></div><div class="et-ic"><div class="et-sol">' +
      '<div class="et-tesis">' + esc(e.tesis || '—') + '</div><div class="et-tur">' + esc(e.tur) + '</div>' +
      '<div class="et-tar"><div><small>Kontrol tarihi</small><b>' + esc(e.kontrol || '—') + '</b></div><div class="et-son"><small>Sonraki kontrol</small><b>' + esc(e.sonraki || '—') + '</b></div></div>' +
      (e.sonuc ? '<div class="et-sonuc" style="background:' + renk + '">' + esc(e.sonuc) + '</div>' : '') +
      '<div class="et-alt">' + (e.eden ? 'Kontrol eden: ' + esc(e.eden) : '') + (e.no ? ' · Rapor no: ' + esc(e.no) : '') + '</div></div>' +
      '<div class="et-qr">' + qrSvg(e.url, 300) + '<small>Durumu görmek için okutun</small></div></div></div>';
    return h;
  }
  function etiketYazdir(liste, kopya) {
    var k = el('div', { class: 'ek-baski ek-etiket-baski' });
    k.innerHTML = '<div class="et-sayfa">' + liste.map(function (e) { return etiketHtml(e, kopya); }).join('') + '</div>';
    var sayfa = el('style', { text: '@page{size:A4;margin:12mm 4mm}' });
    document.head.appendChild(sayfa); document.body.appendChild(k); document.body.classList.add('ek-baski-acik', 'ek-etiket-acik');
    var temiz = function () { document.body.classList.remove('ek-baski-acik', 'ek-etiket-acik'); k.remove(); sayfa.remove(); window.removeEventListener('afterprint', temiz); };
    window.addEventListener('afterprint', temiz);
    setTimeout(function () { window.print(); setTimeout(function () { if (!window.matchMedia('print').matches && document.body.classList.contains('ek-etiket-acik')) temiz(); }, 1500); }, 80);
  }
  function panoEtiketleri() {
    A.ekranAc('Pano Etiketleri', function (g) {
      var DB = DBR(); if (!DB) return;
      var ids = Object.keys(DB.raporlar).filter(function (id) { return !DB.raporlar[id].ar && RAP().sablonlar[DB.raporlar[id].tpl]; }).sort(function (a, b) { return (DB.raporlar[b].g || 0) - (DB.raporlar[a].g || 0); });
      if (!ids.length) { g.appendChild(kart('', [el('p', { class: 'bh-not', text: 'Henüz rapor yok. Bir rapor doldurduğunuzda panoya yapıştırılacak etiketini buradan basabilirsiniz.' })])); return; }
      var secili = {}, bilgiler = {};
      ids.forEach(function (id) { bilgiler[id] = etiketBilgi(id); });
      var kopya = secim([['1', 'Her rapordan 1 etiket'], ['2', 'Her rapordan 2 etiket'], ['4', 'Her rapordan 4 etiket'], ['8', 'Her rapordan 8 etiket (tam sayfa)']], '1');
      var bilgi = el('p', { class: 'bh-not' });
      var bas = dug('Seçilenleri yazdır / PDF', function () { var L = ids.filter(function (id) { return secili[id]; }).map(function (id) { return bilgiler[id]; }); if (L.length) etiketYazdir(L, +kopya.value); }, 'ana');
      function sayac() { var s = ids.filter(function (id) { return secili[id]; }).length; bas.disabled = !s; bilgi.textContent = s ? s + ' rapor seçildi · A4 sayfaya 8 etiket (99 × 67 mm) sığar.' : 'Etiketi basılacak raporları seçin.'; }
      g.appendChild(kart('Yazdırma', [el('div', { class: 'bh-f' }, [alan('Kopya sayısı', kopya)]), bilgi, el('div', { class: 'bh-alt' }, [bas, dug('Tümünü seç', function () { ids.forEach(function (id) { secili[id] = true; }); g.querySelectorAll('.ek-et-sec input').forEach(function (c) { c.checked = true; }); sayac(); })])]));
      var liste = el('div', { class: 'ek-et-liste' });
      ids.forEach(function (id) {
        var e = bilgiler[id], cb = el('input', { type: 'checkbox' });
        cb.addEventListener('change', function () { secili[id] = cb.checked; sayac(); });
        var on = el('div', { class: 'ek-et-on' }); on.innerHTML = etiketHtml(e, 1);
        var uyari = !e.sonraki ? 'Sonraki kontrol tarihi boş' : !e.sonuc ? 'Sonuç henüz belirlenmedi (%' + e.tamam + ' dolu)' : '';
        liste.appendChild(el('label', { class: 'ek-et-sec' }, [el('div', { class: 'ek-et-bas' }, [cb, el('b', { text: (e.tesis || 'Adsız') + ' — ' + e.tur }), uyari ? el('small', { class: 'ek-et-uyari', text: uyari }) : null]), on]));
      });
      g.appendChild(kart('Raporlar', [liste]));
      g.appendChild(kart('QR kod ne gösterir?', [el('p', { class: 'bh-not', text: 'Etiketteki QR kodu okutan herkes (uygulama kurulu olmasa da) tesisin adını, kontrol tarihini, sonraki kontrol tarihini, sonucu ve kontrolü yapanı gösteren bir sayfa açar. Sonraki kontrol tarihi geçmişse sayfa “Kontrol süresi dolmuş” uyarısı verir. Bilgiler QR kodun içinde taşınır; hiçbir sunucuya gönderilmez.' })]));
      sayac();
    });
  }

  /* ================================================================ 2) YG AYLIK ZİYARET FORMU */
  var YG_MADDE = [
    ['genel', 'Trafo merkezi genel görünüm ve temizlik'], ['kapi', 'Giriş kapısı, kilit ve tehlike levhaları'], ['hucre', 'YG hücreleri, kesici / ayırıcı konumları ve göstergeler'],
    ['yag', 'Trafo yağ seviyesi, sızıntı, silikajel rengi'], ['sicak', 'Trafo sıcaklığı, termometre ve fan'], ['toprak', 'Topraklama bağlantıları ve baralar'],
    ['role', 'Koruma rölesi, sinyalizasyon ve alarm'], ['kompanz', 'Kompanzasyon panosu ve reaktif oranlar'], ['aku', 'Akü ve redresör (gerilim, şarj)'],
    ['aydin', 'Aydınlatma ve acil aydınlatma'], ['yangin', 'Yangın söndürme tüpü (dolum tarihi)'], ['isg', 'Yalıtkan halı, eldiven, istaka, ilk yardım dolabı'],
    ['hava', 'Havalandırma, nem ve su girişi'], ['ag', 'AG ana dağıtım panosu ve şalterler'], ['defter', 'İşletme defteri imzalandı']];
  function ygTesisler() { return oku('yg-tesisler', ['Derince Hastane', 'Real', 'Carrefour', 'Seymen', 'RAS', 'Erdemtaş', 'Amatem Çamatem']); }
  function ygBos(tesis) { var d = new Date(); return { id: A.kimlik(), tesis: tesis || '', tarih: A.bugun(), saat: ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2), o: {}, m: {}, not: '', foto: [], g: Date.now() }; }
  function ygZiyaretler() { return oku('yg-ziyaret', {}); }
  function ygKaydet(Z) { var h = ygZiyaretler(); Z.g = Date.now(); h[Z.id] = Z; yaz('yg-ziyaret', h); }
  function ayAnahtar(t) { var d = A.tarihCoz(t); return d ? d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) : ''; }
  function ayAdi(k) { var p = k.split('-'); return ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][+p[1] - 1] + ' ' + p[0]; }
  function ygZiyaret(acId) {
    A.ekranAc('YG Aylık Ziyaret', function (g) {
      var tesisler = ygTesisler(), H = ygZiyaretler(), buAy = ayAnahtar(A.bugun());
      /* Bu ayın durumu */
      var ziyaretli = {}; Object.keys(H).forEach(function (id) { if (ayAnahtar(H[id].tarih) === buAy) ziyaretli[H[id].tesis] = (ziyaretli[H[id].tesis] || 0) + 1; });
      var durum = el('div', { class: 'ek-yg-durum' }, tesisler.map(function (t) {
        var var_ = ziyaretli[t];
        return el('button', { type: 'button', class: 'ek-yg-tesis' + (var_ ? ' ok' : ''), on: { click: function () { formAc(ygBos(t)); } } }, [el('b', { text: t }), el('small', { text: var_ ? '✓ Bu ay ziyaret edildi' : 'Bu ay ziyaret yok — dokunup başlatın' })]);
      }));
      g.appendChild(kart(ayAdi(buAy) + ' — tesisler', [durum, el('div', { class: 'bh-alt' }, [dug('Tesis listesini düzenle', tesisDuzenle), dug('Ay sonu dökümü (PDF)', aySonu, 'ana')])]));
      /* Geçmiş ziyaretler */
      var ids = Object.keys(H).sort(function (a, b) { var da = A.tarihCoz(H[a].tarih) || 0, dbb = A.tarihCoz(H[b].tarih) || 0; return dbb - da || (H[b].g - H[a].g); });
      g.appendChild(kart('Kayıtlı ziyaretler (' + ids.length + ')', ids.length ? ids.slice(0, 60).map(function (id) {
        var Z = H[id], kotu = YG_MADDE.filter(function (m) { return Z.m[m[0]] === 'D'; }).length, top = YG_MADDE.filter(function (m) { return Z.m[m[0]]; }).length;
        return el('div', { class: 'ek-satir' }, [el('div', { class: 'ek-tarih' }, [el('b', { text: Z.tarih }), el('small', { text: Z.saat || '' })]), el('div', { class: 'ek-bilgi' }, [el('b', { text: Z.tesis || 'Tesis yok' }), el('small', { text: top + '/' + YG_MADDE.length + ' madde' + (kotu ? ' · ' + kotu + ' uygunsuz' : '') + (Z.foto && Z.foto.length ? ' · ' + Z.foto.length + ' foto' : '') })]), dug('Aç', function () { formAc(JSON.parse(JSON.stringify(Z))); })]);
      }) : [el('p', { class: 'bh-not', text: 'Henüz ziyaret kaydı yok. Yukarıdan bir tesise dokunarak başlayın.' })]));
      if (acId && H[acId]) formAc(JSON.parse(JSON.stringify(H[acId])));
    });
  }
  function tesisDuzenle() {
    A.ekranAc('YG Tesis Listesi', function (g) {
      var t = el('textarea', { rows: '10', style: 'width:100%;font:inherit;font-size:15px;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink)' }); t.value = ygTesisler().join('\n');
      g.appendChild(kart('Her satıra bir tesis', [t, el('div', { class: 'bh-alt' }, [dug('Kaydet', function () { yaz('yg-tesisler', t.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean)); ygZiyaret(); }, 'ana')])]));
    });
  }
  function formAc(Z) {
    A.ekranAc('Ziyaret — ' + (Z.tesis || 'Yeni'), function (g) {
      var tesisler = ygTesisler(); if (Z.tesis && tesisler.indexOf(Z.tesis) < 0) tesisler = tesisler.concat([Z.tesis]);
      var ts = secim([['', 'Tesis seçin…']].concat(tesisler.map(function (x) { return [x, x]; })), Z.tesis);
      var tr = girdi(Z.tarih, { inputmode: 'text' }), sa = girdi(Z.saat, { inputmode: 'text' });
      ts.addEventListener('change', function () { Z.tesis = ts.value; ygKaydet(Z); });
      tr.addEventListener('input', function () { Z.tarih = tr.value; ygKaydet(Z); }); sa.addEventListener('input', function () { Z.saat = sa.value; ygKaydet(Z); });
      g.appendChild(kart('Ziyaret', [el('div', { class: 'bh-f' }, [alan('Tesis', ts), alan('Tarih', tr), alan('Saat', sa)])]));
      var olc = [['u12', 'AG gerilim L1-L2 (V)'], ['u23', 'AG gerilim L2-L3 (V)'], ['u31', 'AG gerilim L3-L1 (V)'], ['i1', 'Akım L1 (A)'], ['i2', 'Akım L2 (A)'], ['i3', 'Akım L3 (A)'], ['sic', 'Trafo sıcaklığı (°C)'], ['cos', 'cosφ'], ['ri', 'Endüktif oran (%)'], ['rc', 'Kapasitif oran (%)'], ['aku', 'Akü gerilimi (V)']];
      var uy = el('div');
      g.appendChild(kart('Ölçümler (boş bırakılabilir)', [el('div', { class: 'bh-f' }, olc.map(function (o) { var i = girdi(Z.o[o[0]] || ''); i.addEventListener('input', function () { Z.o[o[0]] = i.value; ygKaydet(Z); olcUyari(); }); return alan(o[1], i); })), uy]));
      function olcUyari() {
        var u = [], v = ['u12', 'u23', 'u31'].map(function (k) { return n(Z.o[k]); }).filter(isFinite), i3 = ['i1', 'i2', 'i3'].map(function (k) { return n(Z.o[k]); }).filter(isFinite);
        v.forEach(function (x) { if (x < 360 || x > 440) u.push('AG gerilimi ' + f(x, 0) + ' V (%±10 bandı dışında)'); });
        if (i3.length === 3) { var ort = (i3[0] + i3[1] + i3[2]) / 3, dg = ort ? (Math.max.apply(0, i3) - Math.min.apply(0, i3)) / ort * 100 : 0; if (dg > 20) u.push('Faz akımları dengesiz (%' + f(dg, 0) + ')'); }
        var s = n(Z.o.sic); if (isFinite(s) && s > 90) u.push('Trafo sıcaklığı ' + f(s, 0) + ' °C — yüksek');
        if (n(Z.o.ri) > 20) u.push('Endüktif oran %' + f(n(Z.o.ri), 1) + ' > %20'); if (n(Z.o.rc) > 15) u.push('Kapasitif oran %' + f(n(Z.o.rc), 1) + ' > %15');
        uy.innerHTML = ''; if (u.length) uy.appendChild(durumKutu('kotu', u.join(' · ')));
      }
      olcUyari();
      var mk = el('div', { class: 'ek-yg-maddeler' });
      function maddeCiz() {
        mk.innerHTML = '';
        YG_MADDE.forEach(function (m) {
          var u = el('button', { type: 'button', class: 'ek-yg-b u' + (Z.m[m[0]] === 'U' ? ' ac' : ''), text: '✓ Uygun' }), d = el('button', { type: 'button', class: 'ek-yg-b d' + (Z.m[m[0]] === 'D' ? ' ac' : ''), text: '✗ Uygun değil' });
          u.addEventListener('click', function () { Z.m[m[0]] = Z.m[m[0]] === 'U' ? '' : 'U'; ygKaydet(Z); maddeCiz(); });
          d.addEventListener('click', function () { Z.m[m[0]] = Z.m[m[0]] === 'D' ? '' : 'D'; ygKaydet(Z); maddeCiz(); });
          mk.appendChild(el('div', { class: 'ek-yg-madde' + (Z.m[m[0]] === 'D' ? ' kotu' : '') }, [el('span', { text: m[1] }), el('div', { class: 'ek-yg-bs' }, [u, d])]));
        });
      }
      maddeCiz();
      g.appendChild(kart('Kontroller', [el('div', { class: 'bh-alt', style: 'margin:0 0 10px' }, [dug('Boşları “Uygun” yap', function () { YG_MADDE.forEach(function (m) { if (!Z.m[m[0]]) Z.m[m[0]] = 'U'; }); ygKaydet(Z); maddeCiz(); })]), mk]));
      var not = el('textarea', { rows: '3', placeholder: 'Tespitler, yapılan işler, müşteriye bildirilenler…' }); not.value = Z.not || ''; not.addEventListener('input', function () { Z.not = not.value; ygKaydet(Z); });
      g.appendChild(kart('Not', [el('div', { class: 'ek-not-sar' }, [not, A.sesDug(not)])]));
      var fl = el('div', { class: 'ek-yg-foto' }), fi = el('input', { type: 'file', accept: 'image/*', multiple: '', style: 'display:none' });
      var fk = el('input', { type: 'file', accept: 'image/*', capture: 'environment', style: 'display:none' });
      function fotoCiz() {
        fl.innerHTML = '';
        (Z.foto || []).forEach(function (id, i) {
          var im = el('img', { alt: 'Ziyaret fotoğrafı' }); fotoOku(id).then(function (v) { if (v) im.src = v; });
          fl.appendChild(el('div', { class: 'ek-yg-f' }, [im, el('button', { type: 'button', class: 'ek-x', text: '×', 'aria-label': 'Fotoğrafı sil', on: { click: function () { fotoSil(id); Z.foto.splice(i, 1); ygKaydet(Z); fotoCiz(); } } })]));
        });
      }
      function fotoAl(fi) { var L = Array.prototype.slice.call(fi.files); L.reduce(function (p, file) { return p.then(function () { return resimKucult(file).then(function (v) { var id = 'yg' + A.kimlik(); return fotoYaz(id, v).then(function () { (Z.foto = Z.foto || []).push(id); }); }); }); }, Promise.resolve()).then(function () { ygKaydet(Z); fi.value = ''; fotoCiz(); }); }
      fi.addEventListener('change', function () { fotoAl(fi); }); fk.addEventListener('change', function () { fotoAl(fk); });
      fotoCiz();
      g.appendChild(kart('Fotoğraflar', [fl, fi, fk, el('div', { class: 'bh-alt' }, [dug('📸 Fotoğraf çek', function () { fk.click(); }, 'ana'), dug('🖼 Galeriden ekle', function () { fi.click(); })])]));
      g.appendChild(el('div', { class: 'bh-alt' }, [dug('Kaydet ve listeye dön', function () { ygKaydet(Z); ygZiyaret(); }, 'ana'), dug('Bu ziyareti sil', function () { if (!confirm('Bu ziyaret kaydı silinsin mi?')) return; var h = ygZiyaretler(); (Z.foto || []).forEach(fotoSil); delete h[Z.id]; yaz('yg-ziyaret', h); var ys = oku('yg-silinen', {}); ys[Z.id] = Date.now(); yaz('yg-silinen', ys); ygZiyaret(); }, 'ek-tehlike')]));
      ygKaydet(Z);
    });
  }
  function aySonu() {
    A.ekranAc('Ay Sonu Dökümü', function (g) {
      var H = ygZiyaretler(), aylar = {}; Object.keys(H).forEach(function (id) { var k = ayAnahtar(H[id].tarih); if (k) aylar[k] = 1; });
      var bu = ayAnahtar(A.bugun()); aylar[bu] = 1;
      var ay = secim(Object.keys(aylar).sort().reverse().map(function (k) { return [k, ayAdi(k)]; }), bu);
      var ts = secim([['', 'Tüm tesisler']].concat(ygTesisler().map(function (x) { return [x, x]; })), '');
      var foto = secim([['1', 'Fotoğrafları ekle'], ['0', 'Fotoğrafsız']], '1');
      var ozet = el('div');
      function guncel() {
        var L = Object.keys(H).map(function (id) { return H[id]; }).filter(function (Z) { return ayAnahtar(Z.tarih) === ay.value && (!ts.value || Z.tesis === ts.value); });
        var ziyaretsiz = (ts.value ? [ts.value] : ygTesisler()).filter(function (t) { return !L.some(function (Z) { return Z.tesis === t; }); });
        ozet.innerHTML = ''; ozet.appendChild(sonucKutu([['Ziyaret', String(L.length)], ['Uygunsuz madde', String(L.reduce(function (s, Z) { return s + YG_MADDE.filter(function (m) { return Z.m[m[0]] === 'D'; }).length; }, 0))], ['Ziyaret edilmeyen', String(ziyaretsiz.length), ziyaretsiz.length ? 'ek-turuncu' : '']]));
        if (ziyaretsiz.length) ozet.appendChild(durumKutu('bilgi', 'Bu ay ziyaret kaydı olmayan: ' + ziyaretsiz.join(', ')));
        return { L: L, ziyaretsiz: ziyaretsiz };
      }
      [ay, ts].forEach(function (s) { s.addEventListener('change', guncel); });
      g.appendChild(kart('Döküm', [el('div', { class: 'bh-f' }, [alan('Ay', ay), alan('Tesis', ts), alan('Fotoğraf', foto)]), ozet, el('div', { class: 'bh-alt' }, [dug('Yazdır / PDF', function () { yazdirDokum(guncel(), foto.value === '1'); }, 'ana')])]));
      guncel();
      function yazdirDokum(d, fotolu) {
        var gruplar = {}; d.L.forEach(function (Z) { (gruplar[Z.tesis || '—'] = gruplar[Z.tesis || '—'] || []).push(Z); });
        var fotoIds = []; d.L.forEach(function (Z) { (Z.foto || []).forEach(function (id) { fotoIds.push(id); }); });
        Promise.all(fotolu ? fotoIds.map(function (id) { return fotoOku(id).then(function (v) { return [id, v]; }); }) : []).then(function (fl) {
          var fm = {}; fl.forEach(function (x) { fm[x[0]] = x[1]; });
          var h = '<p>Dönem: <b>' + ayAdi(ay.value) + '</b>' + (ts.value ? ' · Tesis: <b>' + esc(ts.value) + '</b>' : '') + ' · Toplam ziyaret: <b>' + d.L.length + '</b></p>';
          Object.keys(gruplar).sort(function (a, b) { return a.localeCompare(b, 'tr'); }).forEach(function (t) {
            h += '<h2>' + esc(t) + '</h2>';
            gruplar[t].sort(function (a, b) { return (A.tarihCoz(a.tarih) || 0) - (A.tarihCoz(b.tarih) || 0); }).forEach(function (Z) {
              var o = Z.o || {}, olc = [['L1-L2', o.u12, 'V'], ['L2-L3', o.u23, 'V'], ['L3-L1', o.u31, 'V'], ['I1', o.i1, 'A'], ['I2', o.i2, 'A'], ['I3', o.i3, 'A'], ['Trafo', o.sic, '°C'], ['cosφ', o.cos, ''], ['End.', o.ri, '%'], ['Kap.', o.rc, '%'], ['Akü', o.aku, 'V']].filter(function (x) { return x[1]; });
              var kotu = YG_MADDE.filter(function (m) { return Z.m[m[0]] === 'D'; }).map(function (m) { return m[1]; }), uygun = YG_MADDE.filter(function (m) { return Z.m[m[0]] === 'U'; }).length;
              h += '<table><tbody><tr><th style="width:22%">Ziyaret</th><td>' + esc(Z.tarih) + ' ' + esc(Z.saat || '') + '</td></tr>' +
                (olc.length ? '<tr><th>Ölçümler</th><td>' + olc.map(function (x) { return esc(x[0]) + ': ' + esc(x[1]) + ' ' + x[2]; }).join(' · ') + '</td></tr>' : '') +
                '<tr><th>Kontroller</th><td>' + uygun + ' madde uygun' + (kotu.length ? '; <b style="color:#b3261e">uygun değil: ' + kotu.map(esc).join(', ') + '</b>' : '') + '</td></tr>' +
                (Z.not ? '<tr><th>Not</th><td>' + esc(Z.not).replace(/\n/g, '<br>') + '</td></tr>' : '') + '</tbody></table>';
              var fs = (Z.foto || []).map(function (id) { return fm[id]; }).filter(Boolean);
              if (fs.length) h += '<div class="fotolar">' + fs.map(function (s) { return '<img src="' + s + '">'; }).join('') + '</div>';
            });
          });
          if (!d.L.length) h += '<p>Bu dönemde ziyaret kaydı yok.</p>';
          if (d.ziyaretsiz.length) h += '<p class="not">Bu dönemde ziyaret kaydı olmayan tesisler: ' + d.ziyaretsiz.map(esc).join(', ') + '</p>';
          h += '<div class="imza"><div>YG İşletme Sorumlusu<br><b>Barış Efe Yardım</b><br>Elektrik Mühendisi</div><div>Tesis Yetkilisi<br><br>&nbsp;</div></div>';
          A.yazdir('YG İşletme Sorumluluğu — Aylık Ziyaret Dökümü', h);
        });
      }
    });
  }

  /* ================================================================ 3) KOMPANZASYON KADEME SEÇİMİ */
  var KVAR = [1, 1.5, 2.5, 5, 7.5, 10, 12.5, 15, 20, 25, 30, 40, 50];
  var NH = [6, 10, 16, 20, 25, 32, 35, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630];
  function enYakinKvar(x) { var b = KVAR[0]; KVAR.forEach(function (k) { if (Math.abs(k - x) < Math.abs(b - x) || (Math.abs(k - x) === Math.abs(b - x) && k > b)) b = k; }); return b; }
  function kademePlan(Qc, roleK) {
    var AGIRLIK = [1, 1, 2, 2, 4, 4, 4, 4, 4, 4, 4, 4];
    for (var bi = 0; bi < KVAR.length; bi++) {
      var b = KVAR[bi]; if (b < Qc * 0.04 && bi < KVAR.length - 1) continue;
      var k = [], top = 0;
      for (var i = 0; i < AGIRLIK.length && top < Qc; i++) { var s = enYakinKvar(AGIRLIK[i] * b); k.push(s); top += s; }
      if (top >= Qc && k.length <= roleK) return { b: b, k: k, top: top };
    }
    var bmax = KVAR[KVAR.length - 1], kk = [], t = 0; while (t < Qc && kk.length < 30) { kk.push(bmax); t += bmax; } return { b: bmax, k: kk, top: t };
  }
  function kompanzasyonKademe() {
    var K = oku('kademe', null) || { mod: 'qc', qc: '60', p: '150', c1: '0,75', c2: '0,97', role: '8', har: 'yok', tr: '400' };
    A.ekranAc('Kompanzasyon Kademe Seçimi', function (g) {
      var al = {}, sonuc = el('div');
      function g1(k, l) { al[k] = girdi(K[k]); al[k].addEventListener('input', function () { K[k] = al[k].value; yaz('kademe', K); hesapla(); }); return alan(l, al[k]); }
      var mod = secim([['qc', 'Gereken gücü biliyorum (kVAr)'], ['pc', 'Aktif güç ve cosφ değerlerinden hesapla']], K.mod);
      var role = secim([['4', '4 kademeli röle'], ['6', '6 kademeli röle'], ['8', '8 kademeli röle'], ['12', '12 kademeli röle']], K.role);
      var har = secim([['yok', 'Harmonik yükü düşük (standart)'], ['p7', 'Harmonik yük var (%7 reaktörlü)']], K.har);
      var qcA = g1('qc', 'Gereken kondansatör gücü Qc (kVAr)'), pA = g1('p', 'Aktif güç P (kW)'), c1A = g1('c1', 'Mevcut cosφ₁'), c2A = g1('c2', 'Hedef cosφ₂');
      var trA = g1('tr', 'Trafo gücü (kVA, sabit kademe için; yoksa boş)');
      [[mod, 'mod'], [role, 'role'], [har, 'har']].forEach(function (x) { x[0].addEventListener('change', function () { K[x[1]] = x[0].value; yaz('kademe', K); gor(); hesapla(); }); });
      function gor() { qcA.style.display = K.mod === 'qc' ? '' : 'none'; [pA, c1A, c2A].forEach(function (a) { a.style.display = K.mod === 'pc' ? '' : 'none'; }); }
      g.appendChild(kart('Girdiler', [el('div', { class: 'bh-f' }, [alan('Hesap türü', mod), qcA, pA, c1A, c2A, alan('Reaktif güç rölesi', role), alan('Yük tipi', har), trA])]));
      g.appendChild(kart('Önerilen düzen', [sonuc]));
      g.appendChild(kart('Yöntem', [el('p', { class: 'bh-not', html: 'Kademeler <code>1 : 1 : 2 : 2 : 4 …</code> oranında, en küçük kademe gereken gücün yaklaşık %5–10\'u olacak şekilde standart kondansatör değerlerinden seçilir; böylece röle küçük adımlarla ayar yapabilir. Kademe akımı <code>I = Q / (√3·400 V)</code>. NH sigorta ≈ 1,6–1,8 × I, kablo akım taşıma kapasitesi ≥ 1,43 × I (kondansatör toleransı ve harmonikler için) alınmıştır. Trafo boşta reaktif gücü için sabit kademe ≈ trafo gücünün %2,5\'i olarak önerilir. Kondansatör kontaktörlerinin AC-6b (kondansatör) sınıfı olması gerekir. Üretici kataloğuyla teyit edin.' })]));
      gor();
      function hesapla() {
        var Qc = K.mod === 'qc' ? n(K.qc) : n(K.p) * (Math.tan(Math.acos(n(K.c1))) - Math.tan(Math.acos(n(K.c2))));
        sonuc.innerHTML = '';
        if (!isFinite(Qc) || Qc <= 0) { sonuc.appendChild(durumKutu('kotu', 'Gereken kondansatör gücünü ya da P ve cosφ değerlerini girin (hedef cosφ mevcut değerden büyük olmalı).')); return; }
        var p = kademePlan(Qc, +K.role), Ut = K.har === 'p7' ? '480 V' : '440 V';
        var satir = p.k.map(function (q, i) {
          var I = q * 1000 / (Math.sqrt(3) * 400), sig = A.sonraki(NH, I * 1.7), kab = NaN;
          for (var j = 0; j < A.KESIT.length; j++) if (A.IZ_PVC[3][j] >= I * 1.43 && A.KESIT[j] >= 2.5) { kab = A.KESIT[j]; break; }
          return { no: i + 1, q: q, I: I, sig: sig, kab: kab };
        });
        var trSabit = n(K.tr) > 0 ? enYakinKvar(n(K.tr) * 0.025) : NaN;
        var Itop = (p.top + (isFinite(trSabit) ? trSabit : 0)) * 1000 / (Math.sqrt(3) * 400), anaSig = A.sonraki(NH, Itop * 1.5);
        sonuc.appendChild(sonucKutu([['Gereken Qc', f(Qc, 1) + ' kVAr'], ['Kademe sayısı', String(p.k.length)], ['Kademe toplamı', f(p.top, 1) + ' kVAr', 'ek-vurgu'], ['Ayar çözünürlüğü', f(p.k[0], 1) + ' kVAr'], ['Röle', (+K.role >= p.k.length + 1 ? K.role : (p.k.length <= 6 ? 8 : 12)) + ' kademeli'], ['Kondansatör gerilimi', Ut]].concat(isFinite(trSabit) ? [['Trafo sabit kademe', f(trSabit, 1) + ' kVAr']] : []).concat([['Pano ana sigortası', isFinite(anaSig) ? anaSig + ' A' : '—']])));
        sonuc.appendChild(el('table', { class: 'bh-tablo', style: 'margin-top:12px', html: '<thead><tr><th>Kademe</th><th>Güç (kVAr)</th><th>Akım (A)</th><th>NH sigorta</th><th>Kablo (Cu)</th></tr></thead><tbody>' + satir.map(function (r) { return '<tr><td>' + r.no + '</td><td>' + f(r.q, 1) + '</td><td>' + f(r.I, 1) + '</td><td>' + (isFinite(r.sig) ? r.sig + ' A' : '—') + '</td><td>' + (isFinite(r.kab) ? A.kesitYaz(r.kab) : '—') + '</td></tr>'; }).join('') + (isFinite(trSabit) ? '<tr><td>Sabit</td><td>' + f(trSabit, 1) + '</td><td>' + f(trSabit * 1000 / (Math.sqrt(3) * 400), 1) + '</td><td>' + A.sonraki(NH, trSabit * 1000 / (Math.sqrt(3) * 400) * 1.7) + ' A</td><td>—</td></tr>' : '') + '</tbody>' }));
        var notlar = []; if (+K.role < p.k.length) notlar.push('Seçilen rölede ' + K.role + ' kademe var, ' + p.k.length + ' kademe gerekiyor; daha büyük röle seçin.');
        if (+K.role === p.k.length) notlar.push('Röle kademelerinin hepsi dolu; ileride ekleme için bir kademe boş kalacak şekilde bir büyük röle önerilir.');
        if (K.har === 'p7') notlar.push('Reaktörlü sistemde kondansatör ve reaktör aynı kademe gücüne göre seçilir; kondansatör anma gerilimi en az 480 V olmalı ve reaktör ile kondansatör gücü birlikte seçilmelidir.');
        if (p.top > Qc * 1.4) notlar.push('Kademe toplamı ihtiyacın oldukça üzerinde; kapasitif ceza riskine karşı röle hedef cosφ ayarını 0,98–0,99 aralığında tutun.');
        notlar.forEach(function (x) { sonuc.appendChild(durumKutu('bilgi', x)); });
        sonuc.appendChild(el('div', { class: 'bh-alt' }, [dug('Özeti kopyala', function (e) { A.kopyala('KOMPANZASYON KADEME ÖNERİSİ\nGereken Qc: ' + f(Qc, 1) + ' kVAr\nKademeler: ' + p.k.map(function (q) { return f(q, 1); }).join(' + ') + ' = ' + f(p.top, 1) + ' kVAr' + (isFinite(trSabit) ? '\nSabit kademe (trafo boşta): ' + f(trSabit, 1) + ' kVAr' : '') + '\nRöle: ' + K.role + ' kademeli · Kondansatör: ' + Ut + (K.har === 'p7' ? ', %7 reaktörlü' : '') + '\n' + satir.map(function (r) { return r.no + '. kademe ' + f(r.q, 1) + ' kVAr — ' + f(r.I, 1) + ' A, NH ' + r.sig + ' A, ' + (isFinite(r.kab) ? A.kesitYaz(r.kab) : '-'); }).join('\n'), e.currentTarget); })]));
      }
      hesapla();
    });
  }

  /* ================================================================ 4) TOPRAKLAMA ÖLÇÜM SİHİRBAZI */
  var ETA = { 1: [1, 0.86, 0.78, 0.72, 0.68, 0.65, 0.63, 0.61, 0.59, 0.57], 2: [1, 0.92, 0.87, 0.83, 0.80, 0.77, 0.75, 0.73, 0.71, 0.70] };
  function eta(nn, oran) { var t = ETA[oran >= 2 ? 2 : 1]; return nn <= t.length ? t[nn - 1] : t[t.length - 1] - 0.005 * (nn - t.length); }
  function topraklamaSihirbazi() {
    var S = oku('wenner', null) || { olc: [{ a: '2', r: '8' }, { a: '4', r: '4,5' }, { a: '6', r: '3,1' }], tasarim: 'ort', hedef: '10', L: '1,5', d: '20', aralik: '2' };
    A.ekranAc('Topraklama Ölçüm Sihirbazı', function (g) {
      function kaydet() { yaz('wenner', S); }
      var tb = el('tbody'), sonuc = el('div');
      function ciz() {
        tb.innerHTML = '';
        S.olc.forEach(function (o, i) {
          var a = girdi(o.a), r = girdi(o.r), rho = el('td', { class: 'ek-sag ek-koyu' });
          function g1() { var v = 2 * Math.PI * n(a.value) * n(r.value); rho.textContent = isFinite(v) ? f(v, 1) + ' Ω·m' : '—'; }
          a.addEventListener('input', function () { o.a = a.value; kaydet(); g1(); hesapla(); }); r.addEventListener('input', function () { o.r = r.value; kaydet(); g1(); hesapla(); });
          g1();
          tb.appendChild(el('tr', {}, [el('td', { 'data-et': 'Elektrot aralığı a (m)' }, [a]), el('td', { 'data-et': 'Ölçülen R (Ω)' }, [r]), rho, el('td', { class: 'ek-sil-td' }, [el('button', { type: 'button', class: 'ek-x', text: '×', 'aria-label': 'Sil', on: { click: function () { S.olc.splice(i, 1); kaydet(); ciz(); hesapla(); } } })])]));
        });
      }
      g.appendChild(kart('1. Wenner ölçümü', [el('p', { class: 'bh-not', text: 'Dört elektrot eşit aralıklarla (a) bir doğru üzerine çakılır; dış elektrotlardan akım verilir, iç elektrotlar arasındaki direnç ölçülür. Farklı aralıklarla birkaç ölçüm girin.' }), el('div', { class: 'ek-kaydir' }, [el('table', { class: 'ek-tablo ek-giris' }, [el('thead', { html: '<tr><th>a (m)</th><th>R (Ω)</th><th class="ek-sag">ρ = 2πaR</th><th></th></tr>' }), tb])]), el('div', { class: 'bh-alt' }, [dug('+ Ölçüm ekle', function () { S.olc.push({ a: '', r: '' }); kaydet(); ciz(); })])]));
      ciz();
      var tas = secim([['ort', 'Ortalama ρ ile tasarla'], ['max', 'En büyük ρ ile tasarla (güvenli)']], S.tasarim);
      var hedefSec = secim([['', 'Hazır hedef seçin…'], ['10', 'Yıldırımdan korunma topraklaması — 10 Ω'], ['5', 'Genel hedef — 5 Ω'], ['2', 'Düşük direnç hedefi — 2 Ω'], ['166', 'TT sistem, 300 mA RCD (50 V / 0,3 A) — 166 Ω'], ['1666', 'TT sistem, 30 mA RCD (50 V / 0,03 A) — 1666 Ω']], '');
      var hedef = girdi(S.hedef), L = girdi(S.L), d = girdi(S.d), aralik = secim([['1', 'Çubuk boyu kadar (s = L)'], ['2', 'Çubuk boyunun 2 katı (s = 2L)']], S.aralik);
      hedefSec.addEventListener('change', function () { if (hedefSec.value) { S.hedef = hedefSec.value; hedef.value = hedefSec.value; kaydet(); hesapla(); } });
      [[hedef, 'hedef'], [L, 'L'], [d, 'd']].forEach(function (x) { x[0].addEventListener('input', function () { S[x[1]] = x[0].value; kaydet(); hesapla(); }); });
      [[tas, 'tasarim'], [aralik, 'aralik']].forEach(function (x) { x[0].addEventListener('change', function () { S[x[1]] = x[0].value; kaydet(); hesapla(); }); });
      g.appendChild(kart('2. Hedef ve elektrot', [el('div', { class: 'bh-f' }, [alan('Tasarım değeri', tas), alan('Hedef', hedefSec), alan('Hedef direnç (Ω)', hedef), alan('Çubuk boyu L (m)', L), alan('Çubuk çapı d (mm)', d), alan('Çubuklar arası mesafe', aralik)])]));
      g.appendChild(kart('3. Sonuç', [sonuc]));
      g.appendChild(kart('Yöntem', [el('p', { class: 'bh-not', html: 'Toprak özgül direnci Wenner yöntemiyle <code>ρ = 2·π·a·R</code>. Tek çubuk direnci Dwight formülüyle <code>R₁ = ρ/(2πL)·[ln(8L/d) − 1]</code>. Bir doğru üzerindeki n çubuğun toplam direnci <code>Rₙ = R₁/(n·η)</code>; η, çubuklar arası mesafeye bağlı yaklaşık kullanım katsayısıdır. Şerit için ETTY yaklaşığı <code>R ≈ 2ρ/L</code>. Sonuç bir ön tasarımdır; tesis sonrası mutlaka ölçüm yapın. Hedef değeri tesisin türüne ve ilgili yönetmeliğe göre belirleyin.' })]));
      var aktar = el('div'); g.appendChild(kart('4. Rapora aktar', [aktar]));
      var sonR = null;
      function hesapla() {
        var rh = S.olc.map(function (o) { return 2 * Math.PI * n(o.a) * n(o.r); }).filter(function (x) { return isFinite(x) && x > 0; });
        sonuc.innerHTML = ''; aktar.innerHTML = '';
        if (!rh.length) { sonuc.appendChild(durumKutu('kotu', 'En az bir Wenner ölçümü girin.')); return; }
        var ort = rh.reduce(function (s, x) { return s + x; }, 0) / rh.length, mx = Math.max.apply(0, rh), rho = S.tasarim === 'max' ? mx : ort;
        var Lm = n(S.L), dm = n(S.d) / 1000, hed = n(S.hedef), oran = +S.aralik;
        var R1 = rho / (2 * Math.PI * Lm) * (Math.log(8 * Lm / dm) - 1), adet = NaN, Rn = NaN;
        for (var k = 1; k <= 40; k++) { var r = R1 / (k * eta(k, oran)); if (r <= hed) { adet = k; Rn = r; break; } }
        var seritL = 2 * rho / hed;
        sonuc.appendChild(sonucKutu([['Ortalama ρ', f(ort, 1) + ' Ω·m'], ['En büyük ρ', f(mx, 1) + ' Ω·m'], ['Tek çubuk direnci', f(R1, 2) + ' Ω'], ['Gereken çubuk', isFinite(adet) ? adet + ' adet' : '> 40', 'ek-vurgu'], ['Elde edilen R', isFinite(Rn) ? f(Rn, 2) + ' Ω' : '—'], ['Hat uzunluğu', isFinite(adet) ? f((adet - 1) * Lm * oran, 1) + ' m' : '—'], ['Alternatif: şerit', f(seritL, 0) + ' m']]));
        if (rh.length > 1 && mx / Math.min.apply(0, rh) > 2) sonuc.appendChild(durumKutu('bilgi', 'Ölçümler arasında ρ iki kattan fazla değişiyor; toprak katmanlı olabilir. Derin katman daha iletkense daha uzun çubuk (ör. 3 m) daha az adetle sonuç verir.'));
        if (!isFinite(adet)) sonuc.appendChild(durumKutu('kotu', 'Bu toprakta 40 çubukla bile hedefe ulaşılamıyor; daha uzun çubuk, şerit + çubuk karma sistem veya toprak iyileştirme düşünün.'));
        var metin = 'TOPRAK ÖZGÜL DİRENCİ ÖLÇÜMÜ (Wenner)\n' + S.olc.filter(function (o) { return o.a && o.r; }).map(function (o) { return 'a = ' + o.a + ' m, R = ' + o.r + ' Ω → ρ = ' + f(2 * Math.PI * n(o.a) * n(o.r), 1) + ' Ω·m'; }).join('\n') + '\nOrtalama ρ = ' + f(ort, 1) + ' Ω·m (tasarım: ' + f(rho, 1) + ' Ω·m)\nHedef ' + f(hed, 1) + ' Ω için: ' + (isFinite(adet) ? adet + ' adet ' + String(S.L).replace('.', ',') + ' m çubuk (aralık ' + (oran === 2 ? '2L' : 'L') + '), hesaplanan R = ' + f(Rn, 2) + ' Ω' : 'çubukla ulaşılamıyor') + '\nAlternatif şerit uzunluğu ≈ ' + f(seritL, 0) + ' m';
        sonR = metin;
        sonuc.appendChild(el('div', { class: 'bh-alt' }, [dug('Özeti kopyala', function (e) { A.kopyala(metin, e.currentTarget); })]));
        var DB = DBR(), R = RAP(); if (!DB || !R) return;
        var rlar = Object.keys(DB.raporlar).filter(function (id) { var r2 = DB.raporlar[id]; return !r2.ar && /topraklama|yildirim|yıldırım/i.test(r2.tpl + ' ' + ((R.sablonlar[r2.tpl] || {}).ad || '')); }).sort(function (a, b) { return (DB.raporlar[b].g || 0) - (DB.raporlar[a].g || 0); });
        if (!rlar.length) { aktar.appendChild(el('p', { class: 'bh-not', text: 'Aktarılabilecek topraklama ya da yıldırımdan korunma raporu yok. Önce rapor oluşturun; sonuç raporun Notlar / Diğer kısmına eklenir.' })); return; }
        var sec = secim(rlar.map(function (id) { var r2 = DB.raporlar[id], t2 = R.sablonlar[r2.tpl]; return [id, (r2.tesis && DB.tesisler[r2.tesis] ? DB.tesisler[r2.tesis].ad + ' — ' : '') + t2.ad + ' · ' + new Date(r2.g || Date.now()).toLocaleDateString('tr-TR')]; }), rlar[0]);
        aktar.appendChild(el('div', { class: 'bh-f' }, [alan('Rapor', sec)]));
        aktar.appendChild(el('div', { class: 'bh-alt' }, [dug('Seçilen rapora ekle', function (e) {
          var r2 = DB.raporlar[sec.value], t2 = R.sablonlar[r2.tpl], hedefK = null;
          R.alanlar(t2, r2).some(function (a) { var et = (a.h && (a.h.l || a.h.b)) || ''; if (a.tur === 'alan' && /notlar/i.test(et)) { hedefK = a.k; return true; } return false; });
          if (hedefK) r2.v[hedefK] = (r2.v[hedefK] ? r2.v[hedefK] + '\n\n' : '') + metin; else r2.v.diger = (r2.v.diger ? r2.v.diger + '\n\n' : '') + metin;
          r2.g = Date.now(); if (R.kaydet) R.kaydet();
          e.currentTarget.textContent = 'Eklendi ✓'; setTimeout(function () { A.raporAc(sec.value); }, 600);
        }, 'ana')]));
      }
      hesapla();
    });
  }

  /* ================================================================ 5) BAKIM BİLDİRİMLERİ */
  function bildirimListesi() {
    var L = A.takvimKayitlari().filter(function (x) { return x.tarih; }).map(function (x) { return { id: x.id, t: x.tarih.getTime(), tesis: x.tesis || x.ad || '', tur: x.tur }; });
    var DB = DBR(); ((DB && DB.cihazlar) || []).forEach(function (c, i) { var d = A.tarihCoz(c.gecerlilik); if (d) L.push({ id: 'cal' + i + (c.seri || ''), t: d.getTime(), tesis: c.ad || 'Ölçüm cihazı', tur: 'Kalibrasyon' + (c.seri ? ' (seri ' + c.seri + ')' : '') }); });
    return L;
  }
  function bildirimVerisiYaz() {
    if (!('caches' in window)) return Promise.resolve();
    var veri = { acik: oku('bildirim', false), liste: bildirimListesi(), yazildi: Date.now() };
    return caches.open('bey-bildirim').then(function (c) { return c.put(temelUrl() + '__bildirim.json', new Response(JSON.stringify(veri), { headers: { 'Content-Type': 'application/json' } })); }).catch(function () { });
  }
  function bildirimGonder(reg) {
    if (!oku('bildirim', false) || !('Notification' in window) || Notification.permission !== 'granted') return;
    var son = oku('bildirim-son', {}), simdi = Date.now(), L = bildirimListesi(), yeni = false;
    L.forEach(function (x) {
      var gun = A.gunFark(new Date(x.t)); if (gun > 7) return;
      var k = x.id + '@' + new Date().toDateString(); if (son[k]) return;
      son[k] = simdi; yeni = true;
      var govde = (x.tesis ? x.tesis + ' — ' : '') + x.tur + ': ' + (gun < 0 ? (-gun) + ' gün geçti' : gun === 0 ? 'bugün' : gun + ' gün kaldı');
      try { reg.showNotification(gun < 0 ? 'Periyodik kontrol süresi geçti' : 'Periyodik kontrol yaklaşıyor', { body: govde, icon: 'icons/icon-192.png', badge: 'icons/maskable-192.png', tag: 'bey-' + x.id, data: { url: temelUrl() + '#takvim' } }); } catch (e) { }
    });
    if (yeni) { Object.keys(son).forEach(function (k) { if (simdi - son[k] > 3 * 864e5) delete son[k]; }); yaz('bildirim-son', son); }
  }
  function bildirimDurum() {
    var b = document.getElementById('ekBildirimDug'); if (!b) return;
    var izin = 'Notification' in window ? Notification.permission : 'yok';
    b.textContent = oku('bildirim', false) && izin === 'granted' ? '🔔 Bildirimler: Açık' : '🔕 Bildirimler: Kapalı';
  }
  function bildirimAyar() {
    A.ekranAc('Bakım Bildirimleri', function (g) {
      var destek = 'Notification' in window && 'serviceWorker' in navigator, izin = destek ? Notification.permission : 'yok', acik = oku('bildirim', false) && izin === 'granted';
      var durum = el('div');
      function yaz2(m, tur) { durum.innerHTML = ''; durum.appendChild(durumKutu(tur || 'bilgi', m)); }
      g.appendChild(kart('Durum', [durum, el('p', { class: 'bh-not', text: 'Açıkken, sonraki kontrol tarihi 7 gün içinde olan ya da geçmiş tesisler için telefona bildirim gelir (her tesis için günde en fazla bir kez). Bildirime dokununca Bakım Takvimi açılır.' })]));
      if (!destek) { yaz2('Bu tarayıcı bildirimleri desteklemiyor. Takvim dosyası ile telefon takvimine aktarmayı kullanın.', 'kotu'); return; }
      if (izin === 'denied') yaz2('Bildirim izni reddedilmiş. Telefon Ayarlar › Uygulamalar › Chrome (veya BEY Araçlar) › Bildirimler kısmından izin verin.', 'kotu');
      else yaz2(acik ? 'Bildirimler açık.' : 'Bildirimler kapalı.', acik ? 'iyi' : 'bilgi');
      var arka = el('p', { class: 'bh-not' });
      g.appendChild(kart('Ayar', [el('div', { class: 'bh-alt' }, [
        dug(acik ? 'Bildirimleri kapat' : 'Bildirimleri aç', function () {
          if (acik) { yaz('bildirim', false); bildirimVerisiYaz(); bildirimDurum(); bildirimAyar(); return; }
          Notification.requestPermission().then(function (p) {
            if (p !== 'granted') { yaz2('İzin verilmedi; bildirim gönderilemez.', 'kotu'); return; }
            yaz('bildirim', true); bildirimDurum();
            navigator.serviceWorker.ready.then(function (reg) {
              bildirimVerisiYaz();
              if ('periodicSync' in reg) reg.periodicSync.register('bey-takvim', { minInterval: 12 * 3600 * 1000 }).catch(function () { });
              reg.showNotification('Bildirimler açıldı', { body: 'Yaklaşan periyodik kontroller için size haber vereceğiz.', icon: 'icons/icon-192.png', tag: 'bey-test' });
              bildirimGonder(reg); bildirimAyar();
            });
          });
        }, 'ana'),
        acik ? dug('Deneme bildirimi gönder', function () { navigator.serviceWorker.ready.then(function (reg) { reg.showNotification('Deneme bildirimi', { body: 'Bildirimler çalışıyor.', icon: 'icons/icon-192.png', tag: 'bey-test' }); }); }) : null]), arka]));
      navigator.serviceWorker.ready.then(function (reg) {
        if ('periodicSync' in reg) navigator.permissions && navigator.permissions.query({ name: 'periodic-background-sync' }).then(function (s) { arka.textContent = s.state === 'granted' ? 'Arka plan kontrolü etkin: uygulama kapalıyken de telefon günde birkaç kez kontrol eder (zamanlamayı Android belirler; pil tasarrufunda gecikebilir).' : 'Arka plan kontrolü için uygulamanın ana ekrana yüklenmiş olması gerekir. Yüklü değilse bildirimler uygulamayı açtığınızda gelir.'; }).catch(function () { });
        else arka.textContent = 'Bu telefon arka planda kontrolü desteklemiyor; bildirimler uygulamayı her açtığınızda kontrol edilir. Kesin hatırlatma için Bakım Takvimi’nden takvim dosyasını da indirin.';
      }).catch(function () { });
    });
  }
  function bildirimDongu() {
    bildirimVerisiYaz(); bildirimDurum();
    if ('serviceWorker' in navigator && oku('bildirim', false)) navigator.serviceWorker.ready.then(bildirimGonder).catch(function () { });
  }

  /* ================================================================ ana sayfa */
  var IKON = {
    etiket: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h6M7 13h4"/><rect x="15" y="9" width="3" height="3"/><rect x="15" y="13" width="3" height="2"/>',
    yg: '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/><path d="M12 8l-2 3h4l-2 3"/>',
    kademe: '<path d="M4 20h16"/><path d="M6 20v-4M10 20v-7M14 20v-10M18 20v-13"/>',
    wenner: '<path d="M3 14h18"/><path d="M5 14v6M10 14v6M14 14v6M19 14v6"/><path d="M5 10c3-4 11-4 14 0"/><path d="M17 8l2 2-2.5 1"/>',
    bildirim: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'
  };
  function kartYap(id, ad, ozet, etk, ara, fn) {
    var b = el('button', { type: 'button', class: 'arac', 'data-ara': ara, on: { click: fn } });
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IKON[id] + '</svg>';
    var sp = el('span', {}, [el('b', { text: ad }), el('small', { text: ozet })]); if (etk) sp.appendChild(el('span', { class: 'etk', text: etk })); b.appendChild(sp); return b;
  }
  function anaSayfa() {
    var rg = document.getElementById('raporAc') ? document.getElementById('raporAc').parentNode : null;
    if (rg) {
      rg.appendChild(kartYap('etiket', 'Pano Etiketleri ve QR', 'Rapor bitince panoya yapıştırılacak kontrol etiketi; A4\'e 8 etiket, QR ile durum sayfası.', '', 'pano etiket qr kod yazdır son kontrol sonraki kontrol', panoEtiketleri));
      rg.appendChild(kartYap('yg', 'YG Aylık Ziyaret', 'YG işletme sorumluluğu tesisleri için 2 dakikalık ziyaret formu ve ay sonu PDF dökümü.', '', 'yg işletme sorumluluğu aylık ziyaret trafo merkezi form döküm', function () { ygZiyaret(); }));
    }
    var pl = document.getElementById('ekProjeListe');
    if (pl) {
      pl.appendChild(kartYap('kademe', 'Kompanzasyon Kademeleri', 'Gereken kVAr\'dan kondansatör kademeleri, röle, sigorta ve kablo önerisi.', 'Kademe / röle', 'kompanzasyon kademe kondansatör röle kvar sigorta reaktör', kompanzasyonKademe));
      pl.appendChild(kartYap('wenner', 'Topraklama Sihirbazı', 'Wenner ölçümünden toprak özgül direnci, gereken çubuk sayısı ve rapora aktarım.', 'Wenner', 'topraklama wenner özgül direnç çubuk sayısı ölçüm sihirbaz', topraklamaSihirbazi));
    }
    var alt = document.querySelector('.ek-alt-cubuk');
    if (alt) alt.insertBefore(el('button', { type: 'button', class: 'bh-dug', id: 'ekBildirimDug', on: { click: bildirimAyar } }), alt.firstChild);
    bildirimDongu();
    if (location.hash === '#takvim' && window.BeyEk) { setTimeout(function () { window.BeyEk.bakimTakvimi(); }, 300); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', anaSayfa); else anaSayfa();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) bildirimDongu(); });
  window.BeyEk2 = { panoEtiketleri: panoEtiketleri, etiketBilgi: etiketBilgi, ygZiyaret: ygZiyaret, aySonu: aySonu, kompanzasyonKademe: kompanzasyonKademe, kademePlan: kademePlan, topraklamaSihirbazi: topraklamaSihirbazi, eta: eta, bildirimAyar: bildirimAyar, bildirimListesi: bildirimListesi };
})();
