/* BEY PROJE — Eklenti ekranları
   Yükleme cetveli, gerilim düşümü zinciri, aydınlatma hesabı, bakım takvimi,
   tesis geçmişi, teklif / keşif notu, yedek hatırlatması, koyu tema. */
(function () {
  'use strict';

  /* ------------------------------------------------------------ yardımcılar */
  function el(t, a, c) {
    var e = document.createElement(t);
    if (a) Object.keys(a).forEach(function (k) {
      var v = a[k]; if (v === null || v === undefined || v === false) return;
      if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v;
      else if (k === 'on') Object.keys(v).forEach(function (ev) { e.addEventListener(ev, v[ev]); });
      else e.setAttribute(k, v === true ? '' : v);
    });
    (c || []).forEach(function (x) { if (x !== null && x !== undefined && x !== false) e.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
    return e;
  }
  function n(v) { if (v === null || v === undefined) return NaN; v = String(v).trim().replace(/\s/g, ''); if (v === '') return NaN; if (v.indexOf(',') > -1) v = v.replace(/\./g, '').replace(',', '.'); return parseFloat(v); }
  function f(x, d) { if (!isFinite(x)) return '—'; return Number(x).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function para(x) { return isFinite(x) ? Number(x).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺' : '—'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function oku(k, d) { try { var v = JSON.parse(localStorage.getItem('bey-ek-' + k)); return v == null ? d : v; } catch (e) { return d; } }
  function yaz(k, v) { try { localStorage.setItem('bey-ek-' + k, JSON.stringify(v)); } catch (e) { } }
  function kimlik() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function bugun() { var d = new Date(); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); }
  function tarihCoz(s) {
    if (!s) return null; s = String(s).trim();
    var m = s.match(/(\d{1,2})[.\/\-](\d{1,2})[.\/\-](\d{2,4})/);
    if (m) { var y = +m[3]; if (y < 100) y += 2000; var d = new Date(y, +m[2] - 1, +m[1]); return isNaN(d) ? null : d; }
    m = s.match(/(\d{4})-(\d{2})-(\d{2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    return null;
  }
  function tarihYaz(d) { return d ? ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear() : '—'; }
  function gunFark(d) { var b = new Date(); b.setHours(0, 0, 0, 0); var x = new Date(d); x.setHours(0, 0, 0, 0); return Math.round((x - b) / 864e5); }
  function indir(ad, metin, tur) { var u = URL.createObjectURL(new Blob([metin], { type: tur || 'text/plain' })), a = el('a', { href: u, download: ad }); document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 800); }
  function kopyala(metin, btn) {
    var eski = btn ? btn.textContent : '';
    function bitti(ok) { if (btn) { btn.textContent = ok ? 'Kopyalandı' : 'Kopyalanamadı'; setTimeout(function () { btn.textContent = eski; }, 1500); } }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(metin).then(function () { bitti(true); }, function () { bitti(false); });
    else { try { var x = el('textarea'); x.value = metin; document.body.appendChild(x); x.select(); bitti(document.execCommand('copy')); x.remove(); } catch (e) { bitti(false); } }
  }
  function RAP() { return window.TuelsanRapor; }
  function DBR() { try { return RAP() && RAP().DB ? RAP().DB() : null; } catch (e) { return null; } }

  var KESIT = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
  var SIGORTA = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630];
  var IZ_PVC = { 2: [19.5, 27, 36, 46, 63, 85, 112, 138, 168, 213, 258, 299, 344, 392, 461], 3: [17.5, 24, 32, 41, 57, 76, 96, 119, 144, 184, 223, 259, 299, 341, 403] };
  function sonraki(l, x) { for (var i = 0; i < l.length; i++) if (l[i] >= x - 1e-9) return l[i]; return NaN; }
  function kesitYaz(s) { return f(s, s < 2 ? 1 : 0) + ' mm²'; }

  /* ------------------------------------------------------------ ekran kabı */
  var ort = el('div', { class: 'bh-ort ek-ort', id: 'ekOrt', role: 'dialog', 'aria-modal': 'true' });
  var ustBaslik = el('b'), ustSag = el('div', { class: 'ek-ust-sag' });
  var geri = el('button', { type: 'button', class: 'bh-dug', text: '← Geri', 'aria-label': 'Geri' });
  var govde = el('div', { class: 'bh-ic ek-ic' });
  ort.appendChild(el('div', { class: 'bh-ust' }, [geri, ustBaslik, ustSag]));
  ort.appendChild(govde);
  document.body.appendChild(ort);
  var acik = false, kapanisFn = null;
  function ekranAc(baslik, ciz, kapanis) {
    ustBaslik.textContent = baslik; ustSag.innerHTML = ''; govde.innerHTML = ''; kapanisFn = kapanis || null;
    ort.classList.add('acik'); document.body.style.overflow = 'hidden'; ort.scrollTop = 0;
    if (!acik) { acik = true; try { history.pushState({ beyEk: 1 }, ''); } catch (e) { } }
    ciz(govde, ustSag);
  }
  function ekranKapat(gecmis) {
    if (!ort.classList.contains('acik')) return;
    if (kapanisFn) { try { kapanisFn(); } catch (e) { } }
    ort.classList.remove('acik'); document.body.style.overflow = ''; govde.innerHTML = '';
    if (acik) { acik = false; if (gecmis) { try { history.back(); } catch (e) { } } }
    yedekUyari(); takvimRozet();
  }
  geri.addEventListener('click', function () { ekranKapat(true); });
  window.addEventListener('popstate', function () { if (acik) { acik = false; ekranKapat(false); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ort.classList.contains('acik') && !document.querySelector('.ek-baski-acik')) ekranKapat(true); });

  function kart(baslik, icerik, ek) { return el('div', { class: 'bh-kart' + (ek ? ' ' + ek : '') }, [baslik ? el('h3', { text: baslik }) : null].concat(icerik || [])); }
  function alan(etiket, girdi) { return el('label', {}, [etiket, girdi]); }
  function girdi(deger, ozel) { var i = el('input', Object.assign({ inputmode: 'decimal', autocomplete: 'off' }, ozel || {})); i.value = deger == null ? '' : deger; return i; }
  function secim(secenekler, deger) { var s = el('select'); secenekler.forEach(function (o) { var op = el('option', { value: o[0], text: o[1] }); if (String(o[0]) === String(deger)) op.selected = true; s.appendChild(op); }); return s; }
  function dug(metin, fn, sinif) { return el('button', { type: 'button', class: 'bh-dug' + (sinif ? ' ' + sinif : ''), text: metin, on: { click: fn } }); }
  function sonucKutu(liste) { return el('div', { class: 'bh-son' }, liste.map(function (s) { return el('div', { class: s[2] || '' }, [el('small', { text: s[0] }), el('strong', { text: s[1] })]); })); }
  function durumKutu(tur, metin) { return el('div', { class: 'bh-durum ' + tur, text: metin }); }

  /* ------------------------------------------------------------ yazdırma (PDF) */
  function yazdir(baslik, html) {
    var k = el('div', { class: 'ek-baski' });
    k.innerHTML = '<div class="ek-baski-ust"><div class="ek-baski-marka">BEY PROJE</div><div class="ek-baski-alt">Barış Efe Yardım · Elektrik Mühendisi</div></div><h1>' + esc(baslik) + '</h1>' + html + '<div class="ek-baski-son">Düzenleme tarihi: ' + bugun() + ' — BEY Mühendislik Araçları ile hazırlanmıştır.</div>';
    document.body.appendChild(k); document.body.classList.add('ek-baski-acik');
    var temiz = function () { document.body.classList.remove('ek-baski-acik'); k.remove(); window.removeEventListener('afterprint', temiz); };
    window.addEventListener('afterprint', temiz);
    setTimeout(function () { window.print(); setTimeout(function () { if (document.body.classList.contains('ek-baski-acik') && !window.matchMedia('print').matches) temiz(); }, 1500); }, 60);
  }

  /* ------------------------------------------------------------ kayıt listesi (yükleme cetveli, teklif) */
  function kayitPaneli(anahtar, adAlani, aktifId, ac, yeniFn) {
    var liste = oku(anahtar, {}), ids = Object.keys(liste).sort(function (a, b) { return (liste[b].g || 0) - (liste[a].g || 0); });
    var s = secim([['', ids.length ? 'Kayıtlı ' + ids.length + ' adet — seçin…' : 'Henüz kayıt yok']].concat(ids.map(function (id) { return [id, (liste[id][adAlani] || 'Adsız') + ' · ' + new Date(liste[id].g || Date.now()).toLocaleDateString('tr-TR')]; })), aktifId || '');
    s.addEventListener('change', function () { if (s.value) ac(s.value); });
    var sil = dug('Sil', function () {
      if (!aktifId || !liste[aktifId]) return;
      if (!confirm('“' + (liste[aktifId][adAlani] || 'Adsız') + '” silinsin mi?')) return;
      delete liste[aktifId]; yaz(anahtar, liste); yeniFn();
    }, 'ek-tehlike');
    return el('div', { class: 'ek-kayit' }, [s, dug('+ Yeni', yeniFn), aktifId && liste[aktifId] ? sil : null]);
  }

  /* ================================================================ 1) YÜKLEME CETVELİ */
  var TURLER = [['ayd', 'Aydınlatma'], ['priz', 'Priz'], ['kuv', 'Kuvvet / motor'], ['klima', 'Klima / ısıtma'], ['diger', 'Diğer']];
  function yuklemeBos() {
    return { id: kimlik(), ad: '', tip: 'mesken', sis: '3', cos: '0,9', ez: '60', L: '20', lim: '1,5', il: 'cu', smin: '4', g: Date.now(), satir: [
      { ad: 'Aydınlatma linyesi', tur: 'ayd', adet: '10', w: '60', faz: 'R' },
      { ad: 'Priz linyesi', tur: 'priz', adet: '8', w: '300', faz: 'S' },
      { ad: 'Çamaşır makinesi', tur: 'priz', adet: '1', w: '2000', faz: 'T' },
      { ad: 'Fırın', tur: 'kuv', adet: '1', w: '3000', faz: 'RST' }] };
  }
  function yuklemeHesap(P) {
    var sis3 = P.sis !== '1', cos = n(P.cos) || 1, faz = { R: 0, S: 0, T: 0 }, kurulu = 0, turT = {};
    P.satir.forEach(function (r) {
      var p = (n(r.adet) || 0) * (n(r.w) || 0); kurulu += p; turT[r.tur] = (turT[r.tur] || 0) + p;
      if (!sis3) { faz.R += p; return; }
      if (r.faz === 'RST') { faz.R += p / 3; faz.S += p / 3; faz.T += p / 3; } else faz[r.faz || 'R'] += p;
    });
    var kw = kurulu / 1000, talep;
    if (P.tip === 'mesken') talep = Math.min(kw, 8) * 0.6 + Math.max(0, kw - 8) * 0.4;
    else talep = kw * (n(P.ez) || 100) / 100;
    var oran = kw ? talep / kw : 0;
    var I = sis3 ? talep * 1000 / (Math.sqrt(3) * 400 * cos) : talep * 1000 / (230 * cos);
    var In = sonraki(SIGORTA, I);
    var tab = IZ_PVC[sis3 ? 3 : 2], sIz = NaN, smin = n(P.smin) || 0;
    for (var i = 0; i < KESIT.length; i++) if (tab[i] >= In && KESIT[i] >= smin - 1e-9) { sIz = KESIT[i]; break; }
    var L = n(P.L) || 0, k = P.il === 'al' ? 35 : 56, U = sis3 ? 400 : 230, c = sis3 ? 100 : 200, lim = n(P.lim) || 1.5;
    var sDu = NaN, sSec = sIz;
    if (L > 0 && isFinite(sIz)) {
      for (var j = KESIT.indexOf(sIz); j < KESIT.length; j++) { var e = c * L * talep * 1000 / (k * KESIT[j] * U * U); if (e <= lim) { sSec = KESIT[j]; break; } if (j === KESIT.length - 1) sSec = NaN; }
    }
    var eSec = isFinite(sSec) && L > 0 ? c * L * talep * 1000 / (k * sSec * U * U) : NaN;
    var fazW = [faz.R, faz.S, faz.T], ort3 = (faz.R + faz.S + faz.T) / 3, deng = sis3 && ort3 ? (Math.max.apply(0, fazW) - Math.min.apply(0, fazW)) / ort3 * 100 : 0;
    return { kurulu: kw, talep: talep, oran: oran, I: I, In: In, sIz: sIz, sSec: sSec, eSec: eSec, faz: faz, deng: deng, sis3: sis3, cos: cos, turT: turT, L: L, lim: lim };
  }
  function yuklemeCetveli(acId) {
    var hepsi = oku('yukleme', {}), P = acId && hepsi[acId] ? hepsi[acId] : (hepsi[oku('yukleme-son', '')] || yuklemeBos());
    function kaydet() { P.g = Date.now(); hepsi = oku('yukleme', {}); hepsi[P.id] = P; yaz('yukleme', hepsi); yaz('yukleme-son', P.id); }
    ekranAc('Yükleme Cetveli', function (g) {
      function ciz() {
        g.innerHTML = '';
        g.appendChild(kayitPaneli('yukleme', 'ad', P.id, function (id) { yuklemeCetveli(id); }, function () { P = yuklemeBos(); kaydet(); ciz(); }));
        var ad = girdi(P.ad, { inputmode: 'text', placeholder: 'ör. Yılmaz Apt. D:3 mesken' });
        var tip = secim([['mesken', 'Mesken (ilk 8 kW %60, aşan %40)'], ['ticari', 'Ticarethane / işyeri (sabit oran)'], ['sanayi', 'Sanayi / özel (sabit oran)']], P.tip);
        var ez = girdi(P.ez), sis = secim([['3', 'Trifaze 400 V'], ['1', 'Monofaze 230 V']], P.sis), cos = girdi(P.cos);
        var L = girdi(P.L), lim = girdi(P.lim), il = secim([['cu', 'Bakır'], ['al', 'Alüminyum']], P.il), smin = girdi(P.smin == null ? '4' : P.smin);
        var ezEt = alan('Eş zamanlılık (%)', ez);
        g.appendChild(kart('Proje', [el('div', { class: 'bh-f' }, [alan('Proje / abone adı', ad), alan('Abone türü', tip), ezEt, alan('Sistem', sis), alan('cosφ', cos), alan('Kolon / bağlantı uzunluğu (m)', L), alan('Kolon %e sınırı', lim), alan('İletken', il), alan('Asgari kolon kesiti (mm²)', smin)])]));
        ezEt.style.display = P.tip === 'mesken' ? 'none' : '';
        [[ad, 'ad'], [ez, 'ez'], [cos, 'cos'], [L, 'L'], [lim, 'lim'], [smin, 'smin']].forEach(function (x) { x[0].addEventListener('input', function () { P[x[1]] = x[0].value; kaydet(); hesapla(); }); });
        [[tip, 'tip'], [sis, 'sis'], [il, 'il']].forEach(function (x) { x[0].addEventListener('change', function () { P[x[1]] = x[0].value; kaydet(); ezEt.style.display = P.tip === 'mesken' ? 'none' : ''; ciz(); }); });

        var tb = el('tbody');
        P.satir.forEach(function (r, i) {
          var a = girdi(r.ad, { inputmode: 'text', placeholder: 'Devre / cihaz' }), t = secim(TURLER, r.tur), ad2 = girdi(r.adet), w = girdi(r.w);
          var fz = secim(P.sis === '1' ? [['R', 'L']] : [['R', 'R'], ['S', 'S'], ['T', 'T'], ['RST', 'RST']], r.faz);
          var top = el('td', { class: 'ek-sag ek-koyu' });
          var sil = el('button', { type: 'button', class: 'ek-x', 'aria-label': 'Satırı sil', text: '×', on: { click: function () { P.satir.splice(i, 1); kaydet(); ciz(); } } });
          function guncel() { top.textContent = f((n(ad2.value) || 0) * (n(w.value) || 0), 0) + ' W'; }
          [[a, 'ad'], [ad2, 'adet'], [w, 'w']].forEach(function (x) { x[0].addEventListener('input', function () { r[x[1]] = x[0].value; kaydet(); guncel(); hesapla(); }); });
          [[t, 'tur'], [fz, 'faz']].forEach(function (x) { x[0].addEventListener('change', function () { r[x[1]] = x[0].value; kaydet(); hesapla(); }); });
          guncel();
          tb.appendChild(el('tr', {}, [el('td', { 'data-et': 'Devre' }, [a]), el('td', { 'data-et': 'Tür' }, [t]), el('td', { 'data-et': 'Adet', class: 'ek-dar' }, [ad2]), el('td', { 'data-et': 'Birim güç (W)', class: 'ek-dar' }, [w]), el('td', { 'data-et': 'Faz', class: 'ek-dar' }, [fz]), top, el('td', { class: 'ek-sil-td' }, [sil])]));
        });
        var tablo = el('table', { class: 'ek-tablo ek-giris' }, [el('thead', { html: '<tr><th>Devre / cihaz</th><th>Tür</th><th>Adet</th><th>Birim (W)</th><th>Faz</th><th class="ek-sag">Toplam</th><th></th></tr>' }), tb]);
        var hazir = secim([['', 'Hazır ekle…'], ['ayd|Aydınlatma linyesi|10|60', 'Aydınlatma linyesi (10×60 W)'], ['priz|Priz linyesi|8|300', 'Priz linyesi (8×300 W)'], ['priz|Çamaşır makinesi|1|2000', 'Çamaşır makinesi 2000 W'], ['priz|Bulaşık makinesi|1|2000', 'Bulaşık makinesi 2000 W'], ['kuv|Fırın|1|3000', 'Fırın 3000 W'], ['kuv|Ocak|1|5000', 'Ocak 5000 W'], ['klima|Klima|1|2500', 'Klima 2500 W'], ['klima|Termosifon|1|2000', 'Termosifon 2000 W'], ['kuv|Motor|1|5500', 'Motor 5,5 kW']], '');
        hazir.addEventListener('change', function () { if (!hazir.value) return; var p = hazir.value.split('|'); P.satir.push({ tur: p[0], ad: p[1], adet: p[2], w: p[3], faz: P.sis === '1' ? 'R' : (p[0] === 'kuv' && +p[3] >= 3000 ? 'RST' : enAzFaz()) }); kaydet(); ciz(); });
        g.appendChild(kart('Yükler', [el('div', { class: 'ek-kaydir' }, [tablo]), el('div', { class: 'bh-alt' }, [dug('+ Satır ekle', function () { P.satir.push({ ad: '', tur: 'priz', adet: '1', w: '', faz: P.sis === '1' ? 'R' : enAzFaz() }); kaydet(); ciz(); }), hazir])]));
        var sonuc = el('div'); g.appendChild(kart('Sonuç', [sonuc]));
        g.appendChild(kart('Yöntem', [el('p', { class: 'bh-not', html: 'Kurulu güç = Σ adet × birim güç. Meskende talep gücü Elektrik İç Tesisleri Yönetmeliği\'ndeki yaygın uygulamayla <code>ilk 8 kW × 0,6 + aşan kısım × 0,4</code> alınır; diğer abone türlerinde girdiğiniz eş zamanlılık oranı kullanılır. Akım <code>I = P / (√3·U·cosφ)</code>; kablo IEC 60364-5-52 Yöntem C, PVC bakır tablosuyla seçilir asgari kolon kesitinin altına inilmez ve kolon uzunluğu girilmişse gerilim düşümü sınırını sağlayana kadar büyütülür. Asgari kesit varsayılan olarak 4 mm² girilmiştir; projenin tabi olduğu yönetmelik ve dağıtım şirketi şartına göre değiştirin. Dağıtım şirketinin (SEDAŞ vb.) kendi talep faktörü ve kesit şartları farklıysa onları esas alın.' })]));
        function enAzFaz() { var r = yuklemeHesap(P).faz; return ['R', 'S', 'T'].sort(function (a, b) { return r[a] - r[b]; })[0]; }
        function hesapla() {
          var r = yuklemeHesap(P); sonuc.innerHTML = '';
          sonuc.appendChild(sonucKutu([['Kurulu güç', f(r.kurulu, 2) + ' kW'], ['Talep gücü', f(r.talep, 2) + ' kW'], ['Eş zamanlılık', '%' + f(r.oran * 100, 0)], ['Hat akımı', f(r.I, 1) + ' A'], ['Ana sigorta', isFinite(r.In) ? r.In + ' A' : '—'], ['Kablo (akıma göre)', isFinite(r.sIz) ? kesitYaz(r.sIz) : '—'], ['Kablo (önerilen)', isFinite(r.sSec) ? kesitYaz(r.sSec) : '—', 'ek-vurgu'], ['Kolon %e', r.L > 0 ? '%' + f(r.eSec, 2) : '—']]));
          if (r.sis3) {
            var fz = el('table', { class: 'bh-tablo', style: 'margin-top:12px' }, [el('thead', { html: '<tr><th>Faz</th><th>Yük (W)</th><th>Akım (A)</th></tr>' }), el('tbody', { html: ['R', 'S', 'T'].map(function (k) { return '<tr><td>' + k + '</td><td>' + f(r.faz[k], 0) + '</td><td>' + f(r.faz[k] * r.oran / (230 * r.cos), 1) + '</td></tr>'; }).join('') })]);
            sonuc.appendChild(fz);
            sonuc.appendChild(durumKutu(r.deng > 20 ? 'kotu' : 'iyi', 'Faz dengesizliği %' + f(r.deng, 0) + (r.deng > 20 ? ' — yükleri fazlara daha dengeli dağıtın (hedef ≤ %20).' : ' — fazlar dengeli.')));
          }
          if (r.L > 0 && !isFinite(r.sSec)) sonuc.appendChild(durumKutu('kotu', 'Tablodaki kesitlerle gerilim düşümü sınırı sağlanamıyor; kolon uzunluğunu veya sınırı kontrol edin.'));
          else if (isFinite(r.sSec) && r.sSec > r.sIz) sonuc.appendChild(durumKutu('bilgi', 'Akım ve asgari kesit için ' + kesitYaz(r.sIz) + ' yeterli, ancak ' + f(r.L, 0) + ' m kolonda %e sınırı için ' + kesitYaz(r.sSec) + ' gerekiyor.'));
          sonuc.appendChild(el('div', { class: 'bh-alt' }, [dug('Özeti kopyala', function (e) { kopyala(ozetMetin(r), e.currentTarget); }), dug('Yazdır / PDF', function () { yazdir('Yükleme Cetveli' + (P.ad ? ' — ' + P.ad : ''), baskiHtml(r)); }, 'ana')]));
        }
        function ozetMetin(r) {
          var s = ['YÜKLEME CETVELİ' + (P.ad ? ' — ' + P.ad : '')];
          P.satir.forEach(function (x) { s.push((x.ad || '-') + ': ' + (x.adet || 0) + ' × ' + (x.w || 0) + ' W = ' + f((n(x.adet) || 0) * (n(x.w) || 0), 0) + ' W' + (r.sis3 ? ' (' + x.faz + ')' : '')); });
          s.push('—', 'Kurulu güç: ' + f(r.kurulu, 2) + ' kW', 'Talep gücü: ' + f(r.talep, 2) + ' kW', 'Hat akımı: ' + f(r.I, 1) + ' A', 'Ana sigorta: ' + (isFinite(r.In) ? r.In + ' A' : '—'), 'Önerilen kablo: ' + (isFinite(r.sSec) ? kesitYaz(r.sSec) + ' Cu' : '—') + (r.L > 0 ? ' (%e ' + f(r.eSec, 2) + ')' : ''));
          if (r.sis3) s.push('Faz yükleri: R ' + f(r.faz.R, 0) + ' W, S ' + f(r.faz.S, 0) + ' W, T ' + f(r.faz.T, 0) + ' W (dengesizlik %' + f(r.deng, 0) + ')');
          return s.join('\n');
        }
        function baskiHtml(r) {
          var h = '<table><thead><tr><th>#</th><th>Devre / cihaz</th><th>Tür</th><th>Adet</th><th>Birim (W)</th>' + (r.sis3 ? '<th>Faz</th>' : '') + '<th>Toplam (W)</th></tr></thead><tbody>';
          P.satir.forEach(function (x, i) { h += '<tr><td>' + (i + 1) + '</td><td>' + esc(x.ad) + '</td><td>' + esc((TURLER.filter(function (t) { return t[0] === x.tur; })[0] || ['', ''])[1]) + '</td><td class="s">' + esc(x.adet) + '</td><td class="s">' + esc(x.w) + '</td>' + (r.sis3 ? '<td>' + esc(x.faz) + '</td>' : '') + '<td class="s">' + f((n(x.adet) || 0) * (n(x.w) || 0), 0) + '</td></tr>'; });
          h += '</tbody></table><table class="ozet"><tbody>' + [['Abone türü', P.tip === 'mesken' ? 'Mesken' : P.tip === 'ticari' ? 'Ticarethane' : 'Sanayi / özel'], ['Sistem', r.sis3 ? 'Trifaze 400 V' : 'Monofaze 230 V'], ['Kurulu güç', f(r.kurulu, 2) + ' kW'], ['Talep gücü', f(r.talep, 2) + ' kW (%' + f(r.oran * 100, 0) + ')'], ['cosφ', f(r.cos, 2)], ['Hat akımı', f(r.I, 1) + ' A'], ['Ana sigorta', isFinite(r.In) ? r.In + ' A' : '—'], ['Önerilen kablo', isFinite(r.sSec) ? kesitYaz(r.sSec) + ' Cu' : '—'], ['Kolon gerilim düşümü', r.L > 0 ? '%' + f(r.eSec, 2) + ' (' + f(r.L, 0) + ' m)' : '—']].concat(r.sis3 ? [['Faz yükleri', 'R ' + f(r.faz.R, 0) + ' W · S ' + f(r.faz.S, 0) + ' W · T ' + f(r.faz.T, 0) + ' W']] : []).map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + x[1] + '</td></tr>'; }).join('') + '</tbody></table>';
          return h;
        }
        hesapla();
      }
      ciz();
    });
  }

  /* ================================================================ 2) GERİLİM DÜŞÜMÜ ZİNCİRİ */
  function zincirBos() { return { lim: '5', satir: [{ ad: 'Bağlantı hattı', sis: '3', p: '30', l: '40', s: '16', il: 'cu' }, { ad: 'Kolon hattı', sis: '3', p: '15', l: '25', s: '10', il: 'cu' }, { ad: 'Priz linyesi', sis: '1', p: '2', l: '20', s: '2.5', il: 'cu' }] }; }
  function gerilimZinciri() {
    var Z = oku('zincir', null) || zincirBos();
    function kaydet() { yaz('zincir', Z); }
    ekranAc('Gerilim Düşümü Zinciri', function (g) {
      function ciz() {
        g.innerHTML = '';
        var lim = girdi(Z.lim); lim.addEventListener('input', function () { Z.lim = lim.value; kaydet(); hesapla(); });
        g.appendChild(kart('Sınır', [el('div', { class: 'bh-f' }, [alan('Toplam izin verilen %e', lim)]), el('p', { class: 'bh-not', text: 'Bağlantı noktasından en uzak tüketiciye kadar olan hat parçalarını sırasıyla girin. Her parçanın gücü, o parçadan geçen toplam yüktür.' })]));
        var tb = el('tbody');
        Z.satir.forEach(function (r, i) {
          var a = girdi(r.ad, { inputmode: 'text' }), sis = secim([['3', '3F 400 V'], ['1', '1F 230 V']], r.sis), p = girdi(r.p), l = girdi(r.l);
          var s = secim(KESIT.map(function (x) { return [String(x), kesitYaz(x)]; }), r.s), il = secim([['cu', 'Cu'], ['al', 'Al']], r.il);
          var e = el('td', { class: 'ek-sag ek-koyu' }), top = el('td', { class: 'ek-sag' });
          r._e = e; r._t = top;
          [[a, 'ad'], [p, 'p'], [l, 'l']].forEach(function (x) { x[0].addEventListener('input', function () { r[x[1]] = x[0].value; kaydet(); hesapla(); }); });
          [[sis, 'sis'], [s, 's'], [il, 'il']].forEach(function (x) { x[0].addEventListener('change', function () { r[x[1]] = x[0].value; kaydet(); hesapla(); }); });
          var sil = el('button', { type: 'button', class: 'ek-x', text: '×', 'aria-label': 'Sil', on: { click: function () { Z.satir.splice(i, 1); kaydet(); ciz(); } } });
          tb.appendChild(el('tr', {}, [el('td', { 'data-et': 'Hat parçası' }, [a]), el('td', { 'data-et': 'Sistem' }, [sis]), el('td', { 'data-et': 'Güç (kW)', class: 'ek-dar' }, [p]), el('td', { 'data-et': 'Uzunluk (m)', class: 'ek-dar' }, [l]), el('td', { 'data-et': 'Kesit' }, [s]), el('td', { 'data-et': 'İletken', class: 'ek-dar' }, [il]), e, top, el('td', { class: 'ek-sil-td' }, [sil])]));
        });
        g.appendChild(kart('Hat parçaları', [el('div', { class: 'ek-kaydir' }, [el('table', { class: 'ek-tablo ek-giris' }, [el('thead', { html: '<tr><th>Hat parçası</th><th>Sistem</th><th>kW</th><th>m</th><th>Kesit</th><th>İl.</th><th class="ek-sag">%e</th><th class="ek-sag">Toplam</th><th></th></tr>' }), tb])]), el('div', { class: 'bh-alt' }, [dug('+ Parça ekle', function () { Z.satir.push({ ad: '', sis: '1', p: '', l: '', s: '2.5', il: 'cu' }); kaydet(); ciz(); }), dug('Örneğe dön', function () { Z = zincirBos(); kaydet(); ciz(); })])]));
        var sonuc = el('div'); g.appendChild(kart('Sonuç', [sonuc]));
        g.appendChild(kart('Yöntem', [el('p', { class: 'bh-not', html: 'Her parça için EİTY formülü: monofaze <code>%e = 200·L·P/(k·S·U²)</code>, trifaze <code>%e = 100·L·P/(k·S·U²)</code>, k = 56 (Cu) / 35 (Al). Toplam, parçaların % değerlerinin toplamıdır. Toplam ve parça sınırlarını projenin tabi olduğu yönetmelik ve dağıtım şirketi şartlarına göre teyit edin.' })]));
        function hesapla() {
          var top = 0, enBuyuk = null;
          Z.satir.forEach(function (r) {
            var U = r.sis === '1' ? 230 : 400, c = r.sis === '1' ? 200 : 100, k = r.il === 'al' ? 35 : 56;
            var e = c * n(r.l) * n(r.p) * 1000 / (k * n(r.s) * U * U); if (isFinite(e)) top += e;
            if (isFinite(e) && (!enBuyuk || e > enBuyuk.e)) enBuyuk = { ad: r.ad, e: e };
            r._e.textContent = isFinite(e) ? '%' + f(e, 2) : '—'; r._t.textContent = '%' + f(top, 2);
          });
          var lim = n(Z.lim); sonuc.innerHTML = '';
          sonuc.appendChild(sonucKutu([['Toplam gerilim düşümü', '%' + f(top, 2), 'ek-vurgu'], ['Sınır', '%' + f(lim, 2)], ['En büyük pay', enBuyuk ? (enBuyuk.ad || '—') + ' (%' + f(enBuyuk.e, 2) + ')' : '—']]));
          sonuc.appendChild(durumKutu(top <= lim ? 'iyi' : 'kotu', top <= lim ? 'Toplam %e sınırın altında — uygun.' : 'Toplam %e sınırı aşıyor. En büyük payı olan “' + (enBuyuk ? enBuyuk.ad : '') + '” parçasının kesitini büyütmek en etkili çözüm olur.'));
          sonuc.appendChild(el('div', { class: 'bh-alt' }, [dug('Özeti kopyala', function (ev) { kopyala(['GERİLİM DÜŞÜMÜ ZİNCİRİ'].concat(Z.satir.map(function (r) { return (r.ad || '-') + ': ' + r.p + ' kW, ' + r.l + ' m, ' + String(r.s).replace('.', ',') + ' mm² ' + (r.il === 'al' ? 'Al' : 'Cu') + ' → ' + r._e.textContent; })).concat(['Toplam: %' + f(top, 2) + ' (sınır %' + f(lim, 2) + ')']).join('\n'), ev.currentTarget); })]));
        }
        hesapla();
      }
      ciz();
    });
  }

  /* ================================================================ 3) AYDINLATMA HESABI (lümen yöntemi) */
  var MAHAL = [['', 'Mahal seçin (önerilen aydınlık düzeyi)…'], ['100', 'Koridor / merdiven — 100 lx'], ['150', 'Depo / arşiv — 150 lx'], ['200', 'Yatak odası / tuvalet — 200 lx'], ['300', 'Oturma odası / mutfak / sınıf — 300 lx'], ['500', 'Ofis / bilgisayar çalışması — 500 lx'], ['500', 'Mağaza satış alanı — 500 lx'], ['750', 'Teknik çizim / hassas iş — 750 lx'], ['300', 'Atölye (genel) — 300 lx']];
  var UF_K = [0.6, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5], UF_V = { acik: [0.37, 0.45, 0.51, 0.57, 0.61, 0.67, 0.71, 0.74, 0.78, 0.81], orta: [0.32, 0.40, 0.46, 0.51, 0.56, 0.62, 0.66, 0.69, 0.74, 0.77], koyu: [0.27, 0.34, 0.40, 0.45, 0.49, 0.55, 0.59, 0.63, 0.68, 0.71] };
  function ufBul(k, y) { var v = UF_V[y]; if (k <= UF_K[0]) return v[0]; for (var i = 1; i < UF_K.length; i++) if (k <= UF_K[i]) { var t = (k - UF_K[i - 1]) / (UF_K[i] - UF_K[i - 1]); return v[i - 1] + t * (v[i] - v[i - 1]); } return v[v.length - 1]; }
  function aydinlatma() {
    var A = oku('aydinlatma', null) || { boy: '6', en: '4', h: '2,8', cd: '0,85', E: '300', lm: '3600', w: '36', mf: '0,8', yan: 'orta', uf: '' };
    ekranAc('Aydınlatma Hesabı', function (g) {
      var al = {}, sonuc = el('div');
      function g1(k, l, ozel) { al[k] = girdi(A[k], ozel); al[k].addEventListener('input', function () { A[k] = al[k].value; yaz('aydinlatma', A); hesapla(); }); return alan(l, al[k]); }
      var mahal = secim(MAHAL, ''); mahal.addEventListener('change', function () { if (mahal.value) { A.E = mahal.value; al.E.value = mahal.value; yaz('aydinlatma', A); hesapla(); } });
      var yan = secim([['acik', 'Açık renkli (tavan %70, duvar %50, zemin %20)'], ['orta', 'Orta (tavan %70, duvar %30, zemin %20)'], ['koyu', 'Koyu (tavan %50, duvar %10, zemin %10)']], A.yan);
      yan.addEventListener('change', function () { A.yan = yan.value; yaz('aydinlatma', A); hesapla(); });
      g.appendChild(kart('Mahal', [el('div', { class: 'bh-f' }, [g1('boy', 'Boy (m)'), g1('en', 'En (m)'), g1('h', 'Tavan yüksekliği (m)'), g1('cd', 'Çalışma düzlemi (m)'), alan('Mahal türü', mahal), g1('E', 'Hedef aydınlık E (lx)'), alan('Yüzey renkleri', yan)])]));
      g.appendChild(kart('Armatür', [el('div', { class: 'bh-f' }, [g1('lm', 'Armatür ışık akısı (lm)'), g1('w', 'Armatür gücü (W)'), g1('mf', 'Bakım faktörü'), g1('uf', 'Kullanım faktörü (boşsa otomatik)', { placeholder: 'otomatik' })])]));
      g.appendChild(kart('Sonuç', [sonuc]));
      g.appendChild(kart('Yöntem', [el('p', { class: 'bh-not', html: 'Lümen yöntemi: oda indeksi <code>k = a·b / (h·(a+b))</code>, h = tavan − çalışma düzlemi. Armatür sayısı <code>N = E·A / (Φ·UF·MF)</code>. Otomatik kullanım faktörü, doğrudan ışık veren genel tip armatürler için yaklaşık bir tablodan alınır; üretici fotometrik verisi (UF tablosu veya DIALux hesabı) varsa onu girin.' })]));
      function hesapla() {
        var a = n(A.boy), b = n(A.en), h = n(A.h) - n(A.cd), S = a * b, k = a * b / (h * (a + b));
        var ufO = ufBul(k, A.yan), uf = isFinite(n(A.uf)) ? n(A.uf) : ufO, mf = n(A.mf), E = n(A.E), lm = n(A.lm), w = n(A.w);
        var Nh = E * S / (lm * uf * mf), N = Math.ceil(Nh - 1e-9);
        var sat = Math.max(1, Math.round(Math.sqrt(N * b / a))), sut = Math.ceil(N / sat), Ng = sat * sut;
        var Ger = Ng * lm * uf * mf / S, Wm2 = Ng * w / S;
        sonuc.innerHTML = '';
        sonuc.appendChild(sonucKutu([['Alan', f(S, 1) + ' m²'], ['Oda indeksi k', f(k, 2)], ['Kullanım faktörü', f(uf, 2)], ['Gereken (hesap)', f(Nh, 2) + ' adet'], ['Önerilen yerleşim', sat + ' × ' + sut + ' = ' + Ng + ' adet', 'ek-vurgu'], ['Elde edilen E', f(Ger, 0) + ' lx'], ['Güç yoğunluğu', f(Wm2, 1) + ' W/m²'], ['Toplam güç', f(Ng * w, 0) + ' W']]));
        if (isFinite(Ger)) sonuc.appendChild(durumKutu(Ger >= E ? 'iyi' : 'kotu', Ger >= E ? 'Önerilen yerleşimle hedef aydınlık düzeyi sağlanıyor. Armatür aralığı yaklaşık ' + f(a / sut, 2) + ' m × ' + f(b / sat, 2) + ' m.' : 'Hedef sağlanamıyor; daha yüksek ışık akılı armatür seçin.'));
        sonuc.appendChild(el('div', { class: 'bh-alt' }, [dug('Özeti kopyala', function (ev) { kopyala('AYDINLATMA HESABI\nMahal: ' + A.boy + ' × ' + A.en + ' m (' + f(S, 1) + ' m²), h = ' + f(h, 2) + ' m\nHedef: ' + A.E + ' lx · Armatür: ' + A.lm + ' lm / ' + A.w + ' W\nk = ' + f(k, 2) + ', UF = ' + f(uf, 2) + ', MF = ' + A.mf + '\nArmatür sayısı: ' + Ng + ' (' + sat + ' × ' + sut + ')\nElde edilen E: ' + f(Ger, 0) + ' lx · ' + f(Wm2, 1) + ' W/m²', ev.currentTarget); })]));
      }
      hesapla();
    });
  }

  /* ================================================================ 4) BAKIM TAKVİMİ */
  var SONRAKI_RE = /(bir\s+)?sonraki\s+(periyodik\s+)?kontrol|sonraki\s+kontrol\s+tarihi|geçerlilik\s+tarihi\s*\(rapor\)/i;
  /* Yıldırımdan korunma (paratoner) projelerindeki yıllık muayeneler */
  function prtKayitlari() {
    var P = {}; try { P = JSON.parse(localStorage.getItem('bey-paratoner-projeler')) || {}; } catch (e) { }
    var L = [];
    Object.keys(P).forEach(function (id) {
      var m = []; try { m = JSON.parse(P[id].muay || '[]'); } catch (e) { }
      if (!m.length) return; var d = new Date(m[0].t); if (isNaN(d)) return; d.setFullYear(d.getFullYear() + 1);
      L.push({ id: 'prt-' + id, tarih: d, ad: 'Paratoner muayenesi — ' + (P[id].pAd || ''), tur: 'Yıldırımdan korunma muayenesi', tesis: P[id].pAd || '', tesisId: 'prt-' + id });
    });
    return L;
  }
  function takvimKayitlari() {
    var DB = DBR(), R = RAP(); if (!DB || !R) return prtKayitlari();
    var L = [];
    Object.keys(DB.raporlar || {}).forEach(function (id) {
      var rp = DB.raporlar[id], tpl = R.sablonlar[rp.tpl]; if (!tpl || rp.ar) return;
      var tarih = null, kaynak = '';
      try {
        R.alanlar(tpl, rp).some(function (a) { var et = (a.h && (a.h.l || a.h.b)) || ''; if (SONRAKI_RE.test(et)) { var d = tarihCoz(rp.v[a.k]); if (d) { tarih = d; kaynak = et; return true; } } return false; });
      } catch (e) { }
      var tes = rp.tesis && DB.tesisler[rp.tesis] ? DB.tesisler[rp.tesis].ad : '';
      L.push({ id: id, tarih: tarih, ad: rp.baslik || tpl.ad, tur: tpl.ad, tesis: tes, tesisId: rp.tesis || '' });
    });
    /* Aynı tesis + tür için yalnızca en son raporun tarihi geçerli */
    var son = {};
    L.forEach(function (x) { var k = (x.tesisId || x.id) + '|' + x.tur; var rp = DB.raporlar[x.id]; if (!son[k] || (rp.g || 0) > (DB.raporlar[son[k].id].g || 0)) son[k] = x; });
    return Object.keys(son).map(function (k) { return son[k]; }).concat(prtKayitlari());
  }
  function icsMetin(liste) {
    function t(d) { return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); }
    var s = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BEY PROJE//Bakim Takvimi//TR', 'CALSCALE:GREGORIAN'];
    liste.forEach(function (x) {
      var b = new Date(x.tarih), bit = new Date(b); bit.setDate(bit.getDate() + 1);
      var ozet = ('Periyodik kontrol: ' + x.tur + (x.tesis ? ' — ' + x.tesis : '')).replace(/[,;]/g, ' ');
      s.push('BEGIN:VEVENT', 'UID:' + x.id + '-' + t(b) + '@bey-araclar', 'DTSTAMP:' + t(new Date()) + 'T000000Z', 'DTSTART;VALUE=DATE:' + t(b), 'DTEND;VALUE=DATE:' + t(bit), 'SUMMARY:' + ozet, 'DESCRIPTION:' + (x.ad || '').replace(/[,;\n]/g, ' '), 'BEGIN:VALARM', 'TRIGGER:-P14D', 'ACTION:DISPLAY', 'DESCRIPTION:' + ozet, 'END:VALARM', 'END:VEVENT');
    });
    s.push('END:VCALENDAR'); return s.join('\r\n');
  }
  function raporAc(id) { if (String(id).indexOf('prt-') === 0) { try { localStorage.setItem('bey-paratoner-v4', String(id).slice(4)); } catch (e) { } location.href = 'paratoner.html#muayene'; return; } var R = RAP(); if (!R) return; ekranKapat(true); setTimeout(function () { R.ac(); setTimeout(function () { R.duzenle(id); }, 60); }, 80); }
  function bakimTakvimi() {
    ekranAc('Bakım Takvimi', function (g) {
      var L = takvimKayitlari(), tarihli = L.filter(function (x) { return x.tarih; }).sort(function (a, b) { return a.tarih - b.tarih; }), tarihsiz = L.filter(function (x) { return !x.tarih; });
      var gecmis = tarihli.filter(function (x) { return gunFark(x.tarih) < 0; }), yakin = tarihli.filter(function (x) { var d = gunFark(x.tarih); return d >= 0 && d <= 30; }), ileri = tarihli.filter(function (x) { return gunFark(x.tarih) > 30; });
      g.appendChild(sonucKutu([['Süresi geçen', String(gecmis.length), gecmis.length ? 'ek-kirmizi' : ''], ['30 gün içinde', String(yakin.length), yakin.length ? 'ek-turuncu' : ''], ['İleride', String(ileri.length)], ['Tarihi girilmemiş', String(tarihsiz.length)]]));
      if (!L.length) { g.appendChild(kart('', [el('p', { class: 'bh-not', text: 'Henüz kayıtlı rapor yok. Raporlarda “Bir Sonraki Periyodik Kontrol Tarihi” alanını doldurduğunuzda tesisler burada tarih sırasıyla listelenir.' })])); return; }
      function grup(baslik, liste, tur) {
        if (!liste.length) return;
        g.appendChild(kart(baslik, liste.map(function (x) {
          var d = x.tarih ? gunFark(x.tarih) : null;
          var et = d === null ? 'Tarih yok' : d < 0 ? (-d) + ' gün geçti' : d === 0 ? 'Bugün' : d + ' gün kaldı';
          return el('div', { class: 'ek-satir ek-' + tur }, [
            el('div', { class: 'ek-tarih' }, [el('b', { text: x.tarih ? tarihYaz(x.tarih) : '—' }), el('small', { text: et })]),
            el('div', { class: 'ek-bilgi' }, [el('b', { text: x.tesis || x.ad }), el('small', { text: x.tur })]),
            el('div', { class: 'ek-satir-dug' }, [el('button', { type: 'button', class: 'bh-dug', text: 'Raporu aç', on: { click: function () { raporAc(x.id); } } }), (tur === 'gecmis' || tur === 'yakin') && window.BeyEk4 ? el('button', { type: 'button', class: 'bh-dug ana', text: '♻ Yenisini başlat', title: 'Firma, adres ve tesis bilgileri geçen raporlardan dolu gelir; ölçümler ve tarihler boş başlar', on: { click: function () { window.BeyEk4.yeniDonem(x.id); } } }) : null])]);
        })));
      }
      grup('Süresi geçenler', gecmis, 'gecmis'); grup('30 gün içinde', yakin, 'yakin'); grup('İleride', ileri, 'ileri'); grup('Tarihi girilmemiş raporlar', tarihsiz, 'yok');
      if (tarihli.length) g.appendChild(kart('Telefon takvimine ekle', [el('p', { class: 'bh-not', text: 'Tüm kontrol tarihlerini, 14 gün önceden hatırlatmalı olarak telefonunuzun takvimine aktarabilirsiniz. İndirilen dosyayı açınca takvim uygulaması eklemeyi sorar.' }), el('div', { class: 'bh-alt' }, [dug('Takvim dosyası indir (.ics)', function () { indir('BEY_Bakim_Takvimi.ics', icsMetin(tarihli), 'text/calendar'); }, 'ana')])]));
    });
  }
  function takvimRozet() {
    var b = document.getElementById('ekTakvimRozet'); if (!b) return;
    var L = takvimKayitlari().filter(function (x) { return x.tarih && gunFark(x.tarih) <= 30; });
    var gec = L.filter(function (x) { return gunFark(x.tarih) < 0; }).length;
    b.textContent = L.length ? (gec ? gec + ' geçmiş · ' : '') + (L.length - gec) + ' yaklaşan' : '';
    b.style.display = L.length ? '' : 'none'; b.className = 'etk' + (gec ? ' ek-etk-kirmizi' : ' ek-etk-turuncu');
  }

  /* ================================================================ 5) TESİS GEÇMİŞİ */
  var OLCUM_RE = /(Ω|ohm|direnç|kA|mA|ms|\(V\)|gerilim|akım|empedans|kΩ|MΩ|süre)/i;
  function tesisGecmisi(secTid) {
    ekranAc('Tesis Geçmişi', function (g) {
      var DB = DBR(), R = RAP(); if (!DB || !R) { g.appendChild(kart('', [el('p', { text: 'Rapor modülü yüklenemedi.' })])); return; }
      var tes = Object.keys(DB.tesisler || {}).map(function (id) { return { id: id, ad: DB.tesisler[id].ad || 'Adsız tesis' }; }).sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); });
      if (!tes.length) { g.appendChild(kart('', [el('p', { class: 'bh-not', text: 'Henüz tesis tanımlı değil. Rapor ekranında “Yeni tesis” ile tesis oluşturup raporları tesise bağladığınızda geçmiş burada görünür.' })])); return; }
      var tid = secTid && DB.tesisler[secTid] ? secTid : tes[0].id;
      var s = secim(tes.map(function (t) { return [t.id, t.ad]; }), tid); s.addEventListener('change', function () { tesisGecmisi(s.value); });
      g.appendChild(kart('Tesis', [el('div', { class: 'bh-f' }, [alan('Tesis seçin', s)])]));
      var rap = Object.keys(DB.raporlar).map(function (id) { return DB.raporlar[id]; }).filter(function (r) { return r.tesis === tid; }).sort(function (a, b) { return (a.g || 0) - (b.g || 0); });
      if (!rap.length) { g.appendChild(kart('', [el('p', { class: 'bh-not', text: 'Bu tesise bağlı rapor yok.' })])); return; }
      var turler = {}; rap.forEach(function (r) { (turler[r.tpl] = turler[r.tpl] || []).push(r); });
      Object.keys(turler).forEach(function (tp) {
        var tpl = R.sablonlar[tp], liste = turler[tp]; if (!tpl) return;
        var satirlar = {}, sira = [];
        liste.forEach(function (r, ri) {
          try {
            R.alanlar(tpl, r).forEach(function (a) {
              if (a.tur !== 'alan') return; var et = (a.h.l || a.h.b || '').replace(/\s+/g, ' ').trim(); var v = r.v[a.k];
              if (!et || v == null || v === '' || !OLCUM_RE.test(et) || !isFinite(n(v))) return;
              var key = et + (a.sira ? ' #' + a.sira : '');
              if (!satirlar[key]) { satirlar[key] = {}; sira.push(key); }
              satirlar[key][ri] = v;
            });
          } catch (e) { }
        });
        var bas = '<tr><th>Ölçüm</th>' + liste.map(function (r) { return '<th>' + esc(new Date(r.g || Date.now()).toLocaleDateString('tr-TR')) + '</th>'; }).join('') + '<th>Değişim</th></tr>';
        var gov = sira.slice(0, 40).map(function (key) {
          var vals = liste.map(function (r, ri) { return satirlar[key][ri]; }), sayi = vals.filter(function (v) { return v != null; }).map(n);
          var deg = sayi.length >= 2 && sayi[0] ? (sayi[sayi.length - 1] - sayi[0]) / Math.abs(sayi[0]) * 100 : NaN;
          return '<tr><td>' + esc(key) + '</td>' + vals.map(function (v) { return '<td>' + (v == null ? '—' : esc(v)) + '</td>'; }).join('') + '<td class="' + (isFinite(deg) && Math.abs(deg) >= 20 ? 'ek-dikkat' : '') + '">' + (isFinite(deg) ? (deg > 0 ? '+' : '') + f(deg, 0) + '%' : '—') + '</td></tr>';
        }).join('');
        var icerik = [el('div', { class: 'ek-rapor-listesi' }, liste.map(function (r) { var d = R.durum(tpl, r); return el('button', { type: 'button', class: 'ek-cip', text: new Date(r.g || Date.now()).toLocaleDateString('tr-TR') + ' · %' + (d.gerekli ? Math.round(100 * d.tamam / d.gerekli) : 0), on: { click: function () { raporAc(r.id); } } }); }))];
        icerik.push(sira.length ? el('div', { class: 'ek-kaydir' }, [el('table', { class: 'bh-tablo ek-gecmis', html: '<thead>' + bas + '</thead><tbody>' + gov + '</tbody>' })]) : el('p', { class: 'bh-not', text: 'Bu raporlarda karşılaştırılabilecek sayısal ölçüm bulunamadı.' }));
        if (sira.length && liste.length > 1) icerik.push(el('p', { class: 'bh-not', text: 'İlk ve son rapor arasında %20\'den fazla değişen ölçümler vurgulanır (örneğin topraklama direncinin artması).' }));
        g.appendChild(kart(tpl.ad + ' (' + liste.length + ' rapor)', icerik));
      });
    });
  }

  /* ================================================================ 6) TEKLİF / KEŞİF NOTU */
  function teklifBos() { return { id: kimlik(), no: 'T-' + new Date().getFullYear() + '-' + String(Object.keys(oku('teklif', {})).length + 1).padStart(3, '0'), musteri: '', adres: '', konu: '', tarih: bugun(), gecerlik: '15', kdv: '20', iskonto: '0', not: 'Malzeme bedeli iş başlangıcında, işçilik bedeli test ve devreye alma sonrasında ödenir.', g: Date.now(), satir: [{ ad: '', tur: 'malzeme', miktar: '1', birim: 'adet', fiyat: '' }] }; }
  function teklifHesap(T) {
    var mal = 0, isc = 0; T.satir.forEach(function (r) { var t = (n(r.miktar) || 0) * (n(r.fiyat) || 0); if (r.tur === 'iscilik') isc += t; else mal += t; });
    var ara = mal + isc, isk = ara * (n(T.iskonto) || 0) / 100, mat = ara - isk, kdv = mat * (n(T.kdv) || 0) / 100;
    return { mal: mal, isc: isc, ara: ara, isk: isk, mat: mat, kdv: kdv, top: mat + kdv };
  }
  function teklif(acId) {
    var hepsi = oku('teklif', {}), T = acId && hepsi[acId] ? hepsi[acId] : (hepsi[oku('teklif-son', '')] || teklifBos());
    function kaydet() { T.g = Date.now(); hepsi = oku('teklif', {}); hepsi[T.id] = T; yaz('teklif', hepsi); yaz('teklif-son', T.id); }
    ekranAc('Teklif / Keşif Notu', function (g) {
      function ciz() {
        g.innerHTML = '';
        g.appendChild(kayitPaneli('teklif', 'musteri', T.id, function (id) { teklif(id); }, function () { T = teklifBos(); kaydet(); ciz(); }));
        var al = {};
        function g1(k, l, ozel) { al[k] = girdi(T[k], Object.assign({ inputmode: 'text' }, ozel || {})); al[k].addEventListener('input', function () { T[k] = al[k].value; kaydet(); hesapla(); }); return alan(l, al[k]); }
        g.appendChild(kart('Teklif bilgileri', [el('div', { class: 'bh-f' }, [g1('no', 'Teklif no'), g1('tarih', 'Tarih'), g1('musteri', 'Müşteri / firma'), g1('adres', 'Adres / iş yeri'), g1('konu', 'Konu (ör. ticarethane güç artışı)'), g1('gecerlik', 'Geçerlilik (gün)', { inputmode: 'decimal' }), g1('iskonto', 'İskonto (%)', { inputmode: 'decimal' }), g1('kdv', 'KDV (%)', { inputmode: 'decimal' })])]));
        var tb = el('tbody');
        T.satir.forEach(function (r, i) {
          var a = girdi(r.ad, { inputmode: 'text', placeholder: 'Kalem / açıklama' }), tur = secim([['malzeme', 'Malzeme'], ['iscilik', 'İşçilik / hizmet']], r.tur), m = girdi(r.miktar), b = secim([['adet', 'adet'], ['m', 'm'], ['m²', 'm²'], ['takım', 'takım'], ['kg', 'kg'], ['saat', 'saat'], ['gün', 'gün'], ['götürü', 'götürü']], r.birim), fy = girdi(r.fiyat, { placeholder: '0,00' });
          var top = el('td', { class: 'ek-sag ek-koyu' });
          function guncel() { top.textContent = para((n(m.value) || 0) * (n(fy.value) || 0)); }
          [[a, 'ad'], [m, 'miktar'], [fy, 'fiyat']].forEach(function (x) { x[0].addEventListener('input', function () { r[x[1]] = x[0].value; kaydet(); guncel(); hesapla(); }); });
          [[tur, 'tur'], [b, 'birim']].forEach(function (x) { x[0].addEventListener('change', function () { r[x[1]] = x[0].value; kaydet(); hesapla(); }); });
          guncel();
          var sil = el('button', { type: 'button', class: 'ek-x', text: '×', 'aria-label': 'Sil', on: { click: function () { T.satir.splice(i, 1); kaydet(); ciz(); } } });
          tb.appendChild(el('tr', {}, [el('td', { 'data-et': 'Kalem' }, [a]), el('td', { 'data-et': 'Tür' }, [tur]), el('td', { 'data-et': 'Miktar', class: 'ek-dar' }, [m]), el('td', { 'data-et': 'Birim', class: 'ek-dar' }, [b]), el('td', { 'data-et': 'Birim fiyat (₺)' }, [fy]), top, el('td', { class: 'ek-sil-td' }, [sil])]));
        });
        var hazir = secim([['', 'Sık kullanılan kalem ekle…'], ['iscilik|Elektrik projesi çizimi ve onay işlemleri|1|götürü', 'Proje çizimi ve onay'], ['iscilik|Güç artışı başvuru ve proje işlemleri|1|götürü', 'Güç artışı işlemleri'], ['iscilik|Periyodik kontrol (iç tesisat + topraklama)|1|götürü', 'Periyodik kontrol'], ['iscilik|Topraklama ölçümü ve raporu|1|götürü', 'Topraklama ölçümü'], ['malzeme|NYY 4x10 mm² kablo|1|m', 'NYY kablo (m)'], ['malzeme|Sayaç panosu|1|adet', 'Sayaç panosu'], ['malzeme|Kaçak akım rölesi 30 mA|1|adet', 'Kaçak akım rölesi'], ['malzeme|Topraklama çubuğu ve bağlantı malzemesi|1|takım', 'Topraklama malzemesi'], ['iscilik|Montaj işçiliği|1|gün', 'Montaj işçiliği (gün)']], '');
        hazir.addEventListener('change', function () { if (!hazir.value) return; var p = hazir.value.split('|'); T.satir.push({ tur: p[0], ad: p[1], miktar: p[2], birim: p[3], fiyat: '' }); kaydet(); ciz(); });
        g.appendChild(kart('Kalemler', [el('div', { class: 'ek-kaydir' }, [el('table', { class: 'ek-tablo ek-giris' }, [el('thead', { html: '<tr><th>Kalem</th><th>Tür</th><th>Miktar</th><th>Birim</th><th>Birim fiyat</th><th class="ek-sag">Tutar</th><th></th></tr>' }), tb])]), el('div', { class: 'bh-alt' }, [dug('+ Kalem ekle', function () { T.satir.push({ ad: '', tur: 'malzeme', miktar: '1', birim: 'adet', fiyat: '' }); kaydet(); ciz(); }), hazir])]));
        var not = el('textarea', { rows: '3' }); not.value = T.not || ''; not.addEventListener('input', function () { T.not = not.value; kaydet(); });
        g.appendChild(kart('Notlar / ödeme koşulları', [el('div', { class: 'ek-not-sar' }, [not, sesDug(not)])]));
        var sonuc = el('div'); g.appendChild(kart('Toplam', [sonuc]));
        function hesapla() {
          var h = teklifHesap(T); sonuc.innerHTML = '';
          sonuc.appendChild(sonucKutu([['Malzeme', para(h.mal)], ['İşçilik / hizmet', para(h.isc)], ['İskonto', h.isk ? '−' + para(h.isk) : '—'], ['KDV (%' + (T.kdv || 0) + ')', para(h.kdv)], ['Genel toplam', para(h.top), 'ek-vurgu']]));
          sonuc.appendChild(el('div', { class: 'bh-alt' }, [dug('Metni kopyala', function (e) { kopyala(teklifMetin(h), e.currentTarget); }), dug('İş Takip için kopyala', function (e) { kopyala(isTakipMetin(h), e.currentTarget); }), dug('Yazdır / PDF', function () { yazdir('FİYAT TEKLİFİ', teklifBaski(h)); }, 'ana')]));
        }
        function teklifMetin(h) { return ['FİYAT TEKLİFİ ' + T.no + ' — ' + T.tarih, 'Sayın ' + (T.musteri || '...'), T.konu ? 'Konu: ' + T.konu : ''].concat(T.satir.map(function (r, i) { return (i + 1) + '. ' + (r.ad || '-') + ' — ' + (r.miktar || 0) + ' ' + r.birim + ' × ' + para(n(r.fiyat) || 0) + ' = ' + para((n(r.miktar) || 0) * (n(r.fiyat) || 0)); })).concat(['Ara toplam: ' + para(h.ara)].concat(h.isk ? ['İskonto: −' + para(h.isk)] : []).concat(['KDV %' + T.kdv + ': ' + para(h.kdv), 'GENEL TOPLAM: ' + para(h.top), 'Teklif ' + T.gecerlik + ' gün geçerlidir.', T.not || ''])).filter(Boolean).join('\n'); }
        function isTakipMetin(h) { return ['Müşteri: ' + (T.musteri || ''), 'İş: ' + (T.konu || ''), 'Adres: ' + (T.adres || ''), 'Teklif no: ' + T.no, 'Tarih: ' + T.tarih, 'Malzeme: ' + para(h.mal), 'İşçilik: ' + para(h.isc), 'KDV hariç: ' + para(h.mat), 'KDV dahil: ' + para(h.top)].join('\n'); }
        function teklifBaski(h) {
          var b = '<table class="bilgi"><tbody><tr><th>Teklif no</th><td>' + esc(T.no) + '</td><th>Tarih</th><td>' + esc(T.tarih) + '</td></tr><tr><th>Müşteri</th><td colspan="3">' + esc(T.musteri) + '</td></tr>' + (T.adres ? '<tr><th>Adres</th><td colspan="3">' + esc(T.adres) + '</td></tr>' : '') + (T.konu ? '<tr><th>Konu</th><td colspan="3">' + esc(T.konu) + '</td></tr>' : '') + '</tbody></table>';
          b += '<table><thead><tr><th>#</th><th>Kalem</th><th>Miktar</th><th>Birim</th><th>Birim fiyat</th><th>Tutar</th></tr></thead><tbody>' + T.satir.map(function (r, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.ad) + (r.tur === 'iscilik' ? ' <span class="k">(işçilik)</span>' : '') + '</td><td class="s">' + esc(r.miktar) + '</td><td>' + esc(r.birim) + '</td><td class="s">' + para(n(r.fiyat) || 0) + '</td><td class="s">' + para((n(r.miktar) || 0) * (n(r.fiyat) || 0)) + '</td></tr>'; }).join('') + '</tbody></table>';
          b += '<table class="ozet sag"><tbody><tr><th>Ara toplam</th><td>' + para(h.ara) + '</td></tr>' + (h.isk ? '<tr><th>İskonto (%' + esc(T.iskonto) + ')</th><td>−' + para(h.isk) + '</td></tr>' : '') + '<tr><th>KDV (%' + esc(T.kdv) + ')</th><td>' + para(h.kdv) + '</td></tr><tr class="top"><th>GENEL TOPLAM</th><td>' + para(h.top) + '</td></tr></tbody></table>';
          b += '<p class="not">Bu teklif düzenleme tarihinden itibaren ' + esc(T.gecerlik) + ' gün geçerlidir.' + (T.not ? '<br>' + esc(T.not).replace(/\n/g, '<br>') : '') + '</p><div class="imza"><div>Teklifi veren<br><b>Barış Efe Yardım</b><br>Elektrik Mühendisi</div><div>Teklifi kabul eden<br><br>&nbsp;</div></div>';
          return b;
        }
        hesapla();
      }
      ciz();
    });
  }
  function sesDug(hedef) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return null;
    var b = el('button', { type: 'button', class: 'rp-ses', text: '🎤', 'aria-label': 'Sesle yaz' }), r = null, ac = false;
    function bit() { ac = false; b.classList.remove('ac'); b.textContent = '🎤'; }
    b.addEventListener('click', function () {
      if (ac) { try { r.stop(); } catch (e) { } bit(); return; }
      try { r = new SR(); r.lang = 'tr-TR'; r.interimResults = false; r.continuous = false; r.onresult = function (ev) { var t = ''; for (var i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) t += ev.results[i][0].transcript; t = t.trim(); if (!t) return; hedef.value = (hedef.value ? hedef.value.replace(/\s+$/, '') + ' ' : '') + t.charAt(0).toLocaleUpperCase('tr') + t.slice(1); hedef.dispatchEvent(new Event('input')); }; r.onerror = bit; r.onend = bit; r.start(); ac = true; b.classList.add('ac'); b.textContent = '⏺'; } catch (e) { bit(); }
    });
    return b;
  }

  /* ================================================================ 7) YEDEK HATIRLATMASI */
  function sonYedek() { return oku('son-yedek', 0); }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button') : null;
    if (b && /yedekle\s*\(\.json\)|yedek\s*\(\.json\)/i.test(b.textContent || '')) yaz('son-yedek', Date.now());
  }, true);
  function tumYedek() {
    var R = RAP(), DB = DBR(); if (!R || !DB) return;
    if (R.yedekUret && R.dosyaKaydet) { R.yedekUret(Object.keys(DB.raporlar)).then(function (j) { R.dosyaKaydet('BEY_Raporlar_Yedek_' + bugun().replace(/\./g, '-') + '.json', new TextEncoder().encode(j)); yaz('son-yedek', Date.now()); yedekUyari(); }); }
    else { R.ac(); }
  }
  function yedekUyari() {
    var k = document.getElementById('ekYedekKutu'); if (!k) return;
    var DB = DBR(), sayi = DB ? Object.keys(DB.raporlar || {}).length : 0, son = sonYedek();
    var sonDegisim = 0; if (DB) Object.keys(DB.raporlar || {}).forEach(function (id) { sonDegisim = Math.max(sonDegisim, DB.raporlar[id].g || 0); });
    var gun = son ? Math.floor((Date.now() - son) / 864e5) : null;
    var goster = sayi > 0 && sonDegisim > son && (!son || gun >= 7) && oku('yedek-ertele', 0) < Date.now();
    k.style.display = goster ? 'flex' : 'none';
    if (goster) k.querySelector('span').textContent = son ? 'Son yedeğin üzerinden ' + gun + ' gün geçti ve raporlarınızda değişiklik var. Telefon kaybolursa raporlar gider; şimdi yedek alın.' : sayi + ' raporunuz var ama hiç yedek alınmadı. Telefon kaybolursa raporlar gider; şimdi yedek alın.';
  }

  /* ================================================================ 8) KOYU TEMA */
  function temaUygula() {
    var t = oku('tema', 'otomatik'), koyu = t === 'koyu' || (t === 'otomatik' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('ek-koyu-tema', !!koyu);
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', koyu ? '#0b1220' : '#00205b');
    var b = document.getElementById('ekTemaDug'); if (b) b.textContent = { otomatik: '◐ Tema: Otomatik', koyu: '☾ Tema: Koyu', acik: '☀ Tema: Açık' }[t];
  }
  if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', temaUygula); }
  temaUygula();

  /* ================================================================ ana sayfa */
  var EKRANLAR = [
    { grup: 'rapor', id: 'takvim', ad: 'Bakım Takvimi', ozet: 'Yaklaşan ve süresi geçen periyodik kontroller; telefon takvimine aktarma.', ara: 'bakım takvimi periyodik kontrol tarih hatırlatma ics takvim', ikon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 15h2M14 15h2"/>', fn: bakimTakvimi, rozet: true },
    { grup: 'rapor', id: 'gecmis', ad: 'Tesis Geçmişi', ozet: 'Bir tesisin yıllara göre raporları ve ölçüm değerlerinin değişimi.', ara: 'tesis geçmişi ölçüm karşılaştırma yıl rapor geçmiş topraklama', ikon: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>', fn: function () { tesisGecmisi(); } },
    { grup: 'proje', id: 'yukleme', ad: 'Yükleme Cetveli', ozet: 'Kurulu ve talep gücü, faz dağılımı, ana sigorta ve kolon kablosu.', etk: 'Mesken / ticarethane', ara: 'yükleme cetveli kurulu güç talep gücü eş zamanlılık faz dağılımı sigorta kolon kablo sedaş proje mesken ticarethane', ikon: '<path d="M4 4h16v16H4z"/><path d="M4 9h16M4 14h16M10 4v16"/>', fn: function () { yuklemeCetveli(); } },
    { grup: 'proje', id: 'zincir', ad: 'Gerilim Düşümü Zinciri', ozet: 'Bağlantı, kolon ve linye hatlarının toplam % gerilim düşümü.', etk: 'Toplam %e', ara: 'gerilim düşümü zincir toplam kolon linye bağlantı hattı', ikon: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M7 12h3M14 12h3"/>', fn: gerilimZinciri },
    { grup: 'proje', id: 'aydinlatma', ad: 'Aydınlatma Hesabı', ozet: 'Mahal ölçüsü ve hedef lüksten armatür sayısı ve yerleşimi.', etk: 'Lümen yöntemi', ara: 'aydınlatma hesabı lüks lux armatür sayısı lümen mahal', ikon: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>', fn: aydinlatma },
    { grup: 'proje', id: 'paratoner', ad: 'Yıldırımdan Korunma', ozet: 'Risk, aktif paratoner, Faraday, Franklin, yuvarlanan küre, topraklama ve dalga bastırıcı; DXF ve teklif.', etk: 'ÇŞB · TS EN 62305', ara: 'paratoner yıldırım yıldırımdan korunma aktif paratoner faraday kafes franklin yuvarlanan küre risk topraklama dalga bastırıcı parafudr dkd', ikon: '<path d="M13 2L5 13h6l-2 9 9-12h-6z"/>', fn: function () { location.href = 'paratoner.html'; } },
    { grup: 'proje', id: 'teklif', ad: 'Teklif / Keşif Notu', ozet: 'Malzeme ve işçilik kalemleriyle KDV\'li teklif; PDF ve İş Takip özeti.', etk: 'PDF teklif', ara: 'teklif keşif fiyat kdv malzeme işçilik pdf müşteri iş takip', ikon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h3"/><path d="M12 9.5v1"/>', fn: function () { teklif(); } }
  ];
  function anaSayfa() {
    var hesap = document.getElementById('hesapListe'); if (!hesap) return;
    function kartYap(x) {
      var b = el('button', { type: 'button', class: 'arac', 'data-ara': x.ara, on: { click: x.fn } });
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + x.ikon + '</svg>';
      var sp = el('span', {}, [el('b', { text: x.ad }), el('small', { text: x.ozet })]);
      if (x.etk) sp.appendChild(el('span', { class: 'etk', text: x.etk }));
      if (x.rozet) sp.appendChild(el('span', { class: 'etk', id: 'ekTakvimRozet', style: 'display:none' }));
      b.appendChild(sp); return b;
    }
    /* Rapor grubuna takvim ve geçmiş */
    var raporGrup = document.getElementById('raporAc') ? document.getElementById('raporAc').parentNode : null;
    if (raporGrup) EKRANLAR.filter(function (x) { return x.grup === 'rapor'; }).forEach(function (x) { raporGrup.appendChild(kartYap(x)); });
    /* Proje ve iş araçları grubu (hesap araçlarının önüne) */
    var h2 = el('h2', { text: 'Proje ve iş araçları' }), grid = el('div', { class: 'izgara', 'data-grup': '', id: 'ekProjeListe' });
    EKRANLAR.filter(function (x) { return x.grup === 'proje'; }).forEach(function (x) { grid.appendChild(kartYap(x)); });
    var hesapH2 = hesap.previousElementSibling; hesap.parentNode.insertBefore(h2, hesapH2); hesap.parentNode.insertBefore(grid, hesapH2);
    /* Yedek uyarısı */
    var yk = el('div', { class: 'ek-yedek', id: 'ekYedekKutu', style: 'display:none' }, [el('span'), el('div', { class: 'ek-yedek-dug' }, [dug('Şimdi yedekle', tumYedek, 'ana'), dug('Sonra', function () { yaz('yedek-ertele', Date.now() + 3 * 864e5); yedekUyari(); })])]);
    var main = document.querySelector('main'), ara = document.getElementById('aracAra');
    if (main && ara) main.insertBefore(yk, ara.nextSibling);
    /* Tema düğmesi ve ayarlar */
    var temaDug = el('button', { type: 'button', class: 'bh-dug', id: 'ekTemaDug', on: { click: function () { var s = ['otomatik', 'koyu', 'acik'], t = oku('tema', 'otomatik'); yaz('tema', s[(s.indexOf(t) + 1) % 3]); temaUygula(); } } });
    var alt = el('div', { class: 'ek-alt-cubuk' }, [temaDug, dug('Tüm raporları yedekle', tumYedek)]);
    var not = document.querySelector('main .not'); if (not) not.parentNode.insertBefore(alt, not); else if (main) main.appendChild(alt);
    temaUygula(); yedekUyari(); takvimRozet();
    if (location.hash === '#teklif') { setTimeout(function () { teklif(oku('teklif-son', '')); history.replaceState(null, '', location.pathname); }, 300); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', anaSayfa); else anaSayfa();
  /* Rapor ekranından dönüşte uyarı ve rozetleri tazele */
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { yedekUyari(); takvimRozet(); } });
  setInterval(function () { if (!acik && !document.querySelector('#raporSayfa:not([hidden])')) { yedekUyari(); takvimRozet(); } }, 15000);

  window.BeyEkAraclar = { el: el, n: n, f: f, para: para, esc: esc, oku: oku, yaz: yaz, kimlik: kimlik, bugun: bugun, tarihCoz: tarihCoz, tarihYaz: tarihYaz, gunFark: gunFark, indir: indir, kopyala: kopyala, ekranAc: ekranAc, ekranKapat: ekranKapat, kart: kart, alan: alan, girdi: girdi, secim: secim, dug: dug, sonucKutu: sonucKutu, durumKutu: durumKutu, yazdir: yazdir, kayitPaneli: kayitPaneli, sesDug: sesDug, raporAc: raporAc, takvimKayitlari: takvimKayitlari, SIGORTA: SIGORTA, KESIT: KESIT, IZ_PVC: IZ_PVC, sonraki: sonraki, kesitYaz: kesitYaz, RAP: RAP, DBR: DBR };
  window.BeyEk = { yuklemeCetveli: yuklemeCetveli, gerilimZinciri: gerilimZinciri, aydinlatma: aydinlatma, bakimTakvimi: bakimTakvimi, tesisGecmisi: tesisGecmisi, teklif: teklif, takvimKayitlari: takvimKayitlari, yuklemeHesap: yuklemeHesap, teklifHesap: teklifHesap, ufBul: ufBul, tumYedek: tumYedek, temaUygula: temaUygula, ekranKapat: ekranKapat };
})();
