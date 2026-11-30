/* BEY PROJE — Eklenti ekranları (5)
   Geçen yılla karşılaştırma, sesle ölçüm girme, tek hat şeması (PDF + DXF), tesis haritası ve günlük rota. */
(function () {
  'use strict';
  var A = window.BeyEkAraclar; if (!A) return;
  var el = A.el, n = A.n, f = A.f, esc = A.esc, oku = A.oku, yaz = A.yaz, kart = A.kart, alan = A.alan, girdi = A.girdi, secim = A.secim, dug = A.dug, sonucKutu = A.sonucKutu, durumKutu = A.durumKutu;
  function RAP() { return window.TuelsanRapor; }
  function DBR() { try { return RAP().DB(); } catch (e) { return null; } }
  function kucuk(s) { return String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim(); }
  function sade(s) { return kucuk(s).replace(/[çğıöşü]/g, function (c) { return { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u' }[c]; }).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function sayi(v) { var m = String(v == null ? '' : v).replace(/\s/g, '').match(/-?\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : NaN; }
  function toolbarDugme(id, metin, fn, sonra) {
    var rs = document.getElementById('raporSayfa'); if (!rs || document.getElementById(id)) return;
    var ref = (sonra && document.getElementById(sonra)) || [].slice.call(rs.querySelectorAll('button')).filter(function (b) { return /Saha modu/.test(b.textContent); })[0];
    if (!ref) return;
    var b = ref.cloneNode(false); b.id = id; b.textContent = metin; b.type = 'button'; b.removeAttribute('title');
    b.addEventListener('click', function (e) { e.preventDefault(); fn(); });
    ref.parentNode.insertBefore(b, ref.nextSibling); return b;
  }

  /* ================================================================ 1) GEÇEN YILLA KARŞILAŞTIRMA */
  var ETIKET_RE = /nokta|pano|linye|etiket|devre|tablo numaras/i;
  function raporTarihi(tpl, R) {
    var t = null; try { RAP().alanlar(tpl, R).some(function (a) { var l = (a.h && a.h.l) || ''; if (/^rapor tarihi$|^kontrol tarihi$/i.test(l.trim())) { t = A.tarihCoz(R.v[a.k]); return !!t; } return false; }); } catch (e) { }
    return t ? t.getTime() : (R.g || 0);
  }
  function firmaAdi(tpl, R) { var s = ''; try { RAP().alanlar(tpl, R).some(function (a) { var l = (a.h && a.h.l) || ''; if (/^firma adı$|^tesisin adı$/i.test(l.trim()) && R.v[a.k]) { s = R.v[a.k]; return true; } return false; }); } catch (e) { } return sade(s); }
  function oncekiBul(R) {
    var DB = DBR(), S = RAP().sablonlar, tpl = S[R.tpl], t0 = raporTarihi(tpl, R), fa = firmaAdi(tpl, R), en = null, enT = -1;
    Object.keys(DB.raporlar).forEach(function (id) {
      var x = DB.raporlar[id]; if (id === R.id || x.tpl !== R.tpl || x.ar) return;
      var ayni = (R.tesis && x.tesis === R.tesis) || (!R.tesis || !x.tesis) && fa && firmaAdi(tpl, x) === fa; if (!ayni) return;
      var t = raporTarihi(tpl, x); if (t < t0 && t > enT) { en = x; enT = t; }
    });
    return en;
  }
  function harita(tpl, R) {   // anahtar → {deger, etiket, sutun, satir}
    var L = RAP().alanlar(tpl, R), etk = {}, m = {}, dg = {};
    L.forEach(function (a) { if (!a.satirSabit && a.h && ETIKET_RE.test(a.h.b || '') && R.v[a.k]) etk[a.ti + '.' + a.rid] = R.v[a.k]; });
    L.forEach(function (a) {
      if (a.tur !== 'alan' || a.oto || !a.h) return;
      var v = R.v[a.k]; if (a.h.dg) { var sk = a.ti + '.' + a.rid; dg[sk] = dg[sk] || { etiket: a.h.l, d: '' }; if (v) dg[sk].d = a.h.dg === 1 ? 'U' : 'UD'; return; }
      if (v == null || v === '') return;
      if (a.satirSabit) { m['S|' + a.k] = { v: v, etiket: a.h.l || a.h.b || a.k, sutun: a.h.b || '', k: a.k }; return; }
      var e = etk[a.ti + '.' + a.rid]; if (!e || ETIKET_RE.test(a.h.b || '')) return;
      m['D|' + a.ti + '|' + sade(e) + '|' + a.c] = { v: v, etiket: e, sutun: (a.h.b || '').replace(/\n/g, ' '), k: a.k };
    });
    return { m: m, dg: dg };
  }
  function olcuTuru(sutun) {
    var s = sutun || '';
    if (/MΩ|kΩ|izolasyon|yalıtım/i.test(s)) return 'izo';
    if (/Ω|direnç|Zx|Rx|empedans/i.test(s)) return 'ohm';
    if (/TΔ|ms\)|zaman/i.test(s)) return 'ms';
    if (/IΔ|mA\)/i.test(s)) return 'ma';
    if (/^In|In ?\(A\)|kesit|Icu|eğri/i.test(s)) return 'donanim';
    return '';
  }
  function karsilastir(R) {
    var P = oncekiBul(R); if (!P) return null;
    var tpl = RAP().sablonlar[R.tpl], H1 = harita(tpl, P), H2 = harita(tpl, R), sat = [];
    Object.keys(H1.m).forEach(function (k) {
      var a = H1.m[k], b = H2.m[k], tur = olcuTuru(a.sutun); if (!tur) return;
      var x = sayi(a.v), y = b ? sayi(b.v) : NaN;
      if (!b) { if (k.charAt(0) === 'D') sat.push({ etiket: a.etiket, sutun: a.sutun, once: a.v, simdi: '', durum: 'eksik', not: 'Geçen yıl ölçülmüştü, bu yıl girilmedi' }); return; }
      if (!isFinite(x) || !isFinite(y)) { if (tur === 'donanim' && kucuk(a.v) !== kucuk(b.v)) sat.push({ etiket: a.etiket, sutun: a.sutun, once: a.v, simdi: b.v, durum: 'degisti', not: 'Donanım değişmiş', k: b.k }); return; }
      var oran = x ? (y - x) / Math.abs(x) : (y ? 1 : 0), d = 'ayni', not = '';
      if (tur === 'ohm' || tur === 'ms') { if (oran >= 0.5 && y - x > (tur === 'ohm' ? 0.1 : 5)) { d = 'kotu'; not = (tur === 'ohm' ? 'Direnç' : 'Açma süresi') + ' %' + f(oran * 100, 0) + ' arttı'; } else if (oran <= -0.3) { d = 'iyi'; not = 'İyileşti'; } }
      else if (tur === 'izo') { if (oran <= -0.5) { d = 'kotu'; not = 'Yalıtım direnci %' + f(-oran * 100, 0) + ' düştü'; } else if (oran >= 0.5) { d = 'iyi'; not = 'İyileşti'; } }
      else if (tur === 'ma') { if (Math.abs(oran) >= 0.4) { d = 'degisti'; not = 'Açma akımı değişti'; } }
      else if (tur === 'donanim') { if (x !== y) { d = 'degisti'; not = 'Donanım değişmiş'; } }
      if (d !== 'ayni') sat.push({ etiket: a.etiket, sutun: a.sutun, once: a.v, simdi: b.v, durum: d, not: not, k: b.k });
    });
    Object.keys(H1.dg).forEach(function (sk) {
      var a = H1.dg[sk], b = H2.dg[sk] || { d: '' };
      if (a.d === 'UD' && b.d === 'U') sat.push({ etiket: a.etiket, sutun: 'Kontrol', once: 'Uygun değil', simdi: 'Uygun', durum: 'iyi', not: 'Geçen yılki kusur giderilmiş' });
      else if (a.d === 'UD' && b.d === 'UD') sat.push({ etiket: a.etiket, sutun: 'Kontrol', once: 'Uygun değil', simdi: 'Uygun değil', durum: 'kotu', not: 'Kusur devam ediyor' });
      else if (a.d === 'UD' && !b.d) sat.push({ etiket: a.etiket, sutun: 'Kontrol', once: 'Uygun değil', simdi: '', durum: 'eksik', not: 'Geçen yıl uygun değildi; giderildi mi kontrol edin' });
      else if (a.d === 'U' && b.d === 'UD') sat.push({ etiket: a.etiket, sutun: 'Kontrol', once: 'Uygun', simdi: 'Uygun değil', durum: 'kotu', not: 'Yeni kusur' });
    });
    try { var ku = RAP().kusurListe(tpl, P) || []; var ks = (RAP().kusurListe(tpl, R) || []).map(function (x) { return sade(x.madde || x.acik || ''); }); ku.forEach(function (x) { var t = x.madde || x.acik || ''; if (!t || x.oto || /^olc\./.test(x.id || '')) return; if (sat.some(function (s) { return sade(s.etiket) === sade(t); })) return; sat.push({ etiket: t, sutun: 'Kusur', once: 'Kusurlu', simdi: ks.indexOf(sade(t)) >= 0 ? 'Kusurlu' : '', durum: ks.indexOf(sade(t)) >= 0 ? 'kotu' : 'eksik', not: ks.indexOf(sade(t)) >= 0 ? 'Kusur devam ediyor' : 'Geçen yılki kusur — giderildi mi?' }); }); } catch (e) { }
    var sira = { kotu: 0, eksik: 1, degisti: 2, iyi: 3 }; sat.sort(function (a, b) { return sira[a.durum] - sira[b.durum]; });
    return { P: P, sat: sat, H1: H1 };
  }
  function karsilastirmaEkrani() {
    var ak = RAP().aktif && RAP().aktif(); if (!ak) return; var R = DBR().raporlar[ak.rid];
    var K = karsilastir(R);
    A.ekranAc('Geçen Yılla Karşılaştırma', function (g) {
      if (!K) { g.appendChild(kart('', [durumKutu('bilgi', 'Bu tesis için daha önceki bir rapor bulunamadı. Karşılaştırma için raporun bir tesise bağlı olması (ya da firma adının aynı olması) ve önceki raporun rapor tarihinin daha eski olması gerekir.')])); return; }
      var tpl = RAP().sablonlar[R.tpl], say = function (d) { return K.sat.filter(function (s) { return s.durum === d; }).length; };
      g.appendChild(kart('Önceki rapor: ' + (K.P.baslik || tpl.ad), [el('p', { class: 'bh-not', text: 'Rapor tarihi: ' + new Date(raporTarihi(tpl, K.P)).toLocaleDateString('tr-TR') + '. Bu raporda boş bırakılan ölçüm hücrelerinde geçen yılın değeri soluk olarak görünür.' }),
        sonucKutu([['Kötüleşen / devam eden', String(say('kotu')), say('kotu') ? 'ek-kirmizi' : ''], ['Kontrol edilmeli', String(say('eksik')), say('eksik') ? 'ek-turuncu' : ''], ['Değişen donanım', String(say('degisti'))], ['İyileşen', String(say('iyi'))]])]));
      if (!K.sat.length) { g.appendChild(kart('', [durumKutu('iyi', 'Geçen yıla göre dikkat çeken bir değişiklik yok.')])); }
      else g.appendChild(kart('Değişiklikler', [el('div', { class: 'ek-kaydir' }, [el('table', { class: 'bh-tablo ek-gy-tablo', html: '<thead><tr><th>Nokta / madde</th><th>Ölçüm</th><th>Geçen yıl</th><th>Bu yıl</th><th>Değerlendirme</th></tr></thead><tbody>' + K.sat.map(function (s) { return '<tr class="ek-gy-' + s.durum + '"><td>' + esc(s.etiket) + '</td><td>' + esc(s.sutun) + '</td><td>' + esc(s.once) + '</td><td>' + esc(s.simdi || '—') + '</td><td><b>' + esc(s.not) + '</b></td></tr>'; }).join('') + '</tbody>' })])]));
      var onemli = K.sat.filter(function (s) { return s.durum === 'kotu' || s.durum === 'iyi'; });
      if (onemli.length) {
        var metin = 'GEÇEN YILLA KARŞILAŞTIRMA (' + new Date(raporTarihi(tpl, K.P)).toLocaleDateString('tr-TR') + ' tarihli rapor)\n' + onemli.map(function (s) { return '- ' + s.etiket + (s.sutun && s.sutun !== 'Kontrol' && s.sutun !== 'Kusur' ? ' (' + s.sutun + ')' : '') + ': ' + s.once + ' → ' + (s.simdi || '—') + ' — ' + s.not; }).join('\n');
        g.appendChild(kart('Rapora not', [el('pre', { class: 'ek-pre', text: metin }), el('div', { class: 'bh-alt' }, [dug('Notlar kısmına ekle', function (e) {
          var hk = null; RAP().alanlar(tpl, R).some(function (a) { var et = (a.h && (a.h.l || a.h.b)) || ''; if (a.tur === 'alan' && /notlar/i.test(et)) { hk = a.k; return true; } return false; });
          if (hk) R.v[hk] = (R.v[hk] ? R.v[hk] + '\n\n' : '') + metin; else R.v.diger = (R.v.diger ? R.v.diger + '\n\n' : '') + metin;
          R.g = Date.now(); RAP().kaydet(); e.currentTarget.textContent = 'Eklendi ✓'; setTimeout(function () { A.raporAc(R.id); }, 500);
        }, 'ana'), dug('Kopyala', function (e) { A.kopyala(metin, e.currentTarget); })])]));
      }
    });
  }
  var gyOnbellek = { rid: null, H: null, t: 0 };
  function gyIpuclari() {   // boş ölçüm hücrelerinde geçen yılın değerini soluk göster, kötüleşenleri işaretle
    var ak = RAP() && RAP().aktif && RAP().aktif(), rs = document.getElementById('raporSayfa'); if (!ak || !rs) return;
    var R = DBR().raporlar[ak.rid]; if (!R) return;
    if (gyOnbellek.rid !== R.id || Date.now() - gyOnbellek.t > 30000) { var P = oncekiBul(R); gyOnbellek = { rid: R.id, P: P, H: P ? harita(RAP().sablonlar[R.tpl], P) : null, t: Date.now() }; }
    var H = gyOnbellek.H, b = document.getElementById('ekGyDug'); if (b) b.style.display = H ? '' : 'none';
    if (!H) return;
    var tpl = RAP().sablonlar[R.tpl], L = RAP().alanlar(tpl, R), etk = {}, ters = {};
    L.forEach(function (a) { if (!a.satirSabit && a.h && ETIKET_RE.test(a.h.b || '') && R.v[a.k]) etk[a.ti + '.' + a.rid] = R.v[a.k]; });
    L.forEach(function (a) { if (a.tur !== 'alan' || a.oto || !a.h || a.h.dg) return; var key = a.satirSabit ? 'S|' + a.k : (etk[a.ti + '.' + a.rid] && !ETIKET_RE.test(a.h.b || '') ? 'D|' + a.ti + '|' + sade(etk[a.ti + '.' + a.rid]) + '|' + a.c : null); if (key && H.m[key] && olcuTuru(H.m[key].sutun)) ters[a.k] = H.m[key]; });
    rs.querySelectorAll('input[data-k], textarea[data-k]').forEach(function (i) {
      var k = i.getAttribute('data-k'), o = ters[k];
      if (!o) { if (i.dataset.gy) { i.placeholder = i.dataset.gyEski || ''; delete i.dataset.gy; i.classList.remove('ek-gy-kotu'); i.removeAttribute('title'); } return; }
      if (!i.dataset.gy) { i.dataset.gyEski = i.placeholder || ''; i.dataset.gy = '1'; }
      i.placeholder = 'GY: ' + o.v; i.title = 'Geçen yıl: ' + o.v;
      var x = sayi(o.v), y = sayi(i.value), tur = olcuTuru(o.sutun), kotu = false;
      if (isFinite(x) && isFinite(y) && x) { var oran = (y - x) / Math.abs(x); kotu = (tur === 'ohm' || tur === 'ms') ? oran >= 0.5 && y - x > (tur === 'ohm' ? 0.1 : 5) : tur === 'izo' ? oran <= -0.5 : false; }
      i.classList.toggle('ek-gy-kotu', kotu); if (kotu) i.title = 'Geçen yıl: ' + o.v + ' — belirgin kötüleşme';
    });
  }

  /* ================================================================ 2) SESLE ÖLÇÜM GİRME */
  var BIR = { 'sıfır': 0, 'bir': 1, 'iki': 2, 'üç': 3, 'dört': 4, 'beş': 5, 'altı': 6, 'yedi': 7, 'sekiz': 8, 'dokuz': 9 }, ON = { 'on': 10, 'yirmi': 20, 'otuz': 30, 'kırk': 40, 'elli': 50, 'altmış': 60, 'yetmiş': 70, 'seksen': 80, 'doksan': 90 };
  function sayiKelimesi(w) { return w in BIR || w in ON || w === 'yüz' || w === 'bin' || /^\d+([.,]\d+)?$/.test(w); }
  function sesCoz(metin) {   // "ana pano topraklama sıfır virgül kırk iki" → {kelimeler:[...], sayi:'0,42'}
    var t = kucuk(metin).replace(/(\d)\s*[.,]\s*(\d)/g, '$1,$2').replace(/[!?;:]/g, ' ').replace(/\bbuçuk\b/g, 'virgül beş');
    var w = t.split(/\s+/).filter(Boolean), i = 0, bas = -1;
    for (i = 0; i < w.length; i++) if (sayiKelimesi(w[i]) || ((w[i] === 'eksi') && i + 1 < w.length && sayiKelimesi(w[i + 1]))) { bas = i; break; }
    if (bas < 0) return { kelimeler: w, sayi: null };
    var isaret = ''; if (w[bas] === 'eksi') { isaret = '-'; bas++; }
    function tamsayi(j) {   // j'den itibaren kelimeleri tamsayıya çevirir
      var top = 0, cur = 0, gor = false;
      while (j < w.length) {
        var x = w[j];
        if (/^\d+$/.test(x)) { if (gor) break; cur = parseInt(x, 10); gor = true; j++; continue; }
        if (/^\d+,\d+$/.test(x)) break;
        if (x in BIR && x !== 'sıfır') { if (cur % 10) break; cur += BIR[x]; gor = true; j++; continue; }
        if (x in ON) { if (cur % 100) break; cur += ON[x]; gor = true; j++; continue; }
        if (x === 'yüz') { cur = (cur || 1) * 100; gor = true; j++; continue; }
        if (x === 'bin') { top += (cur || 1) * 1000; cur = 0; gor = true; j++; continue; }
        break;
      }
      return { v: top + cur, j: j, gor: gor };
    }
    var j = bas, tam = '', ond = '';
    if (/^\d+,\d+$/.test(w[j])) { tam = w[j]; j++; }
    else {
      if (w[j] === 'sıfır') { tam = '0'; j++; } else { var r = tamsayi(j); tam = String(r.v); j = r.j; }
      if (j < w.length && /^(virgül|nokta|,)$/.test(w[j])) {
        j++;
        while (j < w.length) { if (w[j] === 'sıfır') { ond += '0'; j++; continue; } if (/^\d+$/.test(w[j])) { ond += w[j]; j++; continue; } var r2 = tamsayi(j); if (!r2.gor) break; ond += String(r2.v); j = r2.j; }
      }
    }
    var s = isaret + tam + (ond ? ',' + ond : '');
    return { kelimeler: w.slice(0, bas - (isaret ? 1 : 0)), sayi: s, sonra: w.slice(j) };
  }
  var SUTUN_SES = [
    [/topraklama|direnç|direnci|empedans|ohm|zx|rx|döngü/, /Zx|Rx|Ω\)|direnç|empedans/i, /MΩ|kΩ|izolasyon|yalıtım/i],
    [/izolasyon|yalıtım|megaohm|mega/, /MΩ|kΩ|izolasyon|yalıtım/i],
    [/süre|zaman|milisaniye|saniye|ms/, /TΔ|zaman|süre|\(ms\)/i],
    [/kaçak|miliamper|açma akımı|delta/, /IΔ|\(mA\)/i],
    [/kısa devre|ik/, /Ik|kısa devre/i],
    [/sigorta|amper|anma/, /^In|In ?\(A\)/i],
    [/kesit|milimetre/, /kesit/i],
    [/yük akımı|tasarım/, /Ib/i]];
  var SES = { tanima: null, acik: false, sec: null, mod: oku('ses-mod', 'sirali'), geri: [], panel: null };
  var sonOdak = null;
  document.addEventListener('focusin', function (e) { var t = e.target; if (t && t.matches && t.matches('#raporSayfa input[data-k], #raporSayfa textarea[data-k]')) { sonOdak = t; if (SES.acik) secimYap(t); } });
  function secimYap(i) { if (SES.sec) SES.sec.classList.remove('ek-ses-sec'); SES.sec = i; if (i) { i.classList.add('ek-ses-sec'); } sesPanelCiz(); }
  function hucreBilgi(i) {
    var R = DBR().raporlar[RAP().aktif().rid], tpl = RAP().sablonlar[R.tpl], k = i.getAttribute('data-k'), a = RAP().alanlar(tpl, R).filter(function (x) { return x.k === k; })[0];
    return a ? { a: a, R: R, tpl: tpl } : null;
  }
  function hucreAdi(i) { var b = i && hucreBilgi(i); if (!b) return ''; var a = b.a, R = b.R; var etk = ''; if (!a.satirSabit) RAP().alanlar(b.tpl, R).some(function (x) { if (x.ti === a.ti && x.rid === a.rid && ETIKET_RE.test((x.h && x.h.b) || '') && R.v[x.k]) { etk = R.v[x.k]; return true; } return false; }); return ((etk ? etk + ' · ' : '') + ((a.h.b || a.h.l || '').replace(/\n/g, ' '))).slice(0, 70); }
  function sonrakiHucre(i) {   // aynı sütunda bir alt satır
    var b = hucreBilgi(i); if (!b) return null; var a = b.a, rs = document.getElementById('raporSayfa');
    var L = RAP().alanlar(b.tpl, b.R).filter(function (x) { return x.ti === a.ti && x.c === a.c && x.tur === 'alan' && !x.oto; });
    var ix = L.map(function (x) { return x.k; }).indexOf(a.k);
    for (var j = ix + 1; j < L.length; j++) { var e = rs.querySelector('[data-k="' + L[j].k + '"]'); if (e && e.offsetParent !== null) return e; }
    return null;
  }
  function akilliHedef(c) {
    var ak = RAP().aktif(), R = DBR().raporlar[ak.rid], tpl = RAP().sablonlar[R.tpl], L = RAP().alanlar(tpl, R), soz = c.kelimeler.join(' '), rs = document.getElementById('raporSayfa');
    var sutunRe = null, sutunHaric = null; SUTUN_SES.some(function (s) { if (s[0].test(soz)) { sutunRe = s[1]; sutunHaric = s[2] || null; return true; } return false; });
    var kelime = sade(soz).split(' ').filter(function (x) { return x.length > 1 && !/^(topraklama|direnc|direnci|empedans|ohm|izolasyon|yalitim|megaohm|sure|zaman|milisaniye|kacak|miliamper|akimi|acma|sigorta|amper|kesit|olcum|degeri|deger)$/.test(x); });
    var enS = 0, enSatir = null;
    L.forEach(function (a) { if (a.satirSabit || !a.h || !ETIKET_RE.test(a.h.b || '') || !R.v[a.k]) return; var ad = sade(R.v[a.k]), s = 0; kelime.forEach(function (x) { if ((' ' + ad + ' ').indexOf(' ' + x + ' ') >= 0) s += 2; else if (ad.indexOf(x) >= 0) s += 1; }); if (ad && sade(soz).indexOf(ad) >= 0) s += 3; if (s > enS) { enS = s; enSatir = a; } });
    var secB = SES.sec && hucreBilgi(SES.sec), ti = enSatir ? enSatir.ti : secB ? secB.a.ti : null, rid = enSatir ? enSatir.rid : secB ? secB.a.rid : null;
    if (ti == null) return SES.sec;
    var aday = L.filter(function (a) { return a.ti === ti && a.rid === rid && a.tur === 'alan' && !a.oto && a.h && !ETIKET_RE.test(a.h.b || ''); });
    var hedef = null;
    if (sutunRe) hedef = aday.filter(function (a) { return sutunRe.test(a.h.b || '') && !(sutunHaric && sutunHaric.test(a.h.b || '')); })[0];
    if (!hedef && secB && secB.a.ti === ti) hedef = aday.filter(function (a) { return a.c === secB.a.c; })[0];
    if (!hedef && !sutunRe && enSatir) hedef = aday.filter(function (a) { return olcuTuru(a.h.b) && !R.v[a.k]; })[0];
    return hedef ? rs.querySelector('[data-k="' + hedef.k + '"]') : SES.sec;
  }
  function yazHucre(i, v) {
    SES.geri.push({ i: i, eski: i.value }); if (SES.geri.length > 30) SES.geri.shift();
    i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true }));
    i.classList.add('ek-ocr-yazildi'); setTimeout(function () { i.classList.remove('ek-ocr-yazildi'); }, 1200);
    try { i.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { }
  }
  function uygunIsaretle(i, ud) {
    var sat = i && (i.closest('tr') || i.closest('.rp-dg-satir') || i.parentNode); var dene = sat;
    for (var k = 0; k < 4 && dene; k++) { var bt = [].slice.call(dene.querySelectorAll('button')).filter(function (b) { return ud ? /Uygun değil/.test(b.textContent) : /^\s*✓?\s*Uygun\s*$/.test(b.textContent); })[0]; if (bt) { bt.click(); return true; } dene = dene.previousElementSibling || dene.parentNode; }
    return false;
  }
  function sesIsle(metin) {
    SES.son = metin; var t = kucuk(metin);
    if (/^(geri al|geri|sil)$/.test(t)) { var g = SES.geri.pop(); if (g) { g.i.value = g.eski; g.i.dispatchEvent(new Event('input', { bubbles: true })); SES.islem = 'Geri alındı'; } sesPanelCiz(); return; }
    if (/^(dur|bitti|kapat|tamam)$/.test(t)) { sesDurdur(); return; }
    if (/^(sonraki|atla|geç)$/.test(t)) { var s = SES.sec && sonrakiHucre(SES.sec); if (s) { secimYap(s); s.scrollIntoView({ block: 'center' }); } SES.islem = 'Sonraki hücre'; sesPanelCiz(); return; }
    if (/^uygun( değil)?$/.test(t)) { if (SES.sec && uygunIsaretle(SES.sec, /değil/.test(t))) SES.islem = (/değil/.test(t) ? '✗ Uygun değil' : '✓ Uygun') + ' işaretlendi'; else SES.islem = 'Bu satırda Uygun / Uygun değil düğmesi bulunamadı'; sesPanelCiz(); return; }
    var c = sesCoz(metin);
    if (c.sayi == null) { if (SES.sec && SES.sec.tagName === 'TEXTAREA' || (SES.sec && /not|açıklama|sonuç/i.test(hucreAdi(SES.sec)))) { yazHucre(SES.sec, (SES.sec.value ? SES.sec.value + ' ' : '') + metin); SES.islem = 'Metin eklendi'; } else SES.islem = 'Sayı anlaşılamadı'; sesPanelCiz(); return; }
    var h = SES.mod === 'akilli' && c.kelimeler.length ? akilliHedef(c) : SES.sec;
    if (!h) { SES.islem = 'Önce yazılacak hücreye dokunun'; sesPanelCiz(); return; }
    yazHucre(h, c.sayi); SES.islem = hucreAdi(h) + ' ← ' + c.sayi;
    if (SES.mod === 'sirali') { var s2 = sonrakiHucre(h); secimYap(s2 || h); } else secimYap(h);
    sesPanelCiz();
  }
  function sesPanelCiz() {
    var p = SES.panel; if (!p) return;
    p.querySelector('.ek-ses-durum').textContent = SES.acik ? (SES.dinliyor ? '🎙 Dinliyor…' : '⏳ Bekliyor…') : 'Kapalı';
    p.querySelector('.ek-ses-hedef').textContent = SES.sec ? 'Hedef: ' + hucreAdi(SES.sec) : 'Önce ilk hücreye dokunun';
    p.querySelector('.ek-ses-son').textContent = SES.son ? '“' + SES.son + '”' : 'Örnek: “sıfır virgül kırk iki”' + (SES.mod === 'akilli' ? ' ya da “ana pano topraklama sıfır virgül kırk iki”' : '');
    p.querySelector('.ek-ses-islem').textContent = SES.islem || '';
    p.querySelectorAll('.ek-ses-mod button').forEach(function (b) { b.classList.toggle('ac', b.dataset.m === SES.mod); });
  }
  function sesBaslat() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert('Bu tarayıcı sesle yazmayı desteklemiyor. Android’de Chrome ile kullanın.'); return; }
    if (SES.acik) { sesDurdur(); return; }
    SES.acik = true; SES.geri = []; SES.son = ''; SES.islem = '';
    if (!SES.sec || !document.body.contains(SES.sec)) { SES.sec = null; if (sonOdak && document.body.contains(sonOdak)) secimYap(sonOdak); }
    if (!SES.panel) {
      var p = el('div', { class: 'ek-ses-panel', role: 'region', 'aria-label': 'Sesle ölçüm girme' });
      p.innerHTML = '<div class="ek-ses-ust"><b class="ek-ses-durum"></b><div class="ek-ses-mod"><button type="button" data-m="sirali">Sıralı</button><button type="button" data-m="akilli">Nokta adıyla</button></div></div><div class="ek-ses-hedef"></div><div class="ek-ses-son"></div><div class="ek-ses-islem"></div><div class="ek-ses-alt"><button type="button" data-a="geri">↶ Geri al</button><button type="button" data-a="atla">Sonraki hücre</button><button type="button" data-a="dur" class="ana">Durdur</button></div><small class="ek-ses-ipucu">Komutlar: “sonraki”, “geri al”, “uygun”, “uygun değil”, “dur”.</small>';
      p.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.m) { SES.mod = b.dataset.m; yaz('ses-mod', SES.mod); sesPanelCiz(); } if (b.dataset.a === 'geri') sesIsle('geri al'); if (b.dataset.a === 'atla') sesIsle('sonraki'); if (b.dataset.a === 'dur') sesDurdur(); });
      document.body.appendChild(p); SES.panel = p;
    }
    SES.panel.style.display = '';
    var r = new SR(); r.lang = 'tr-TR'; r.continuous = true; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = function (e) { for (var i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) sesIsle(e.results[i][0].transcript); };
    r.onstart = function () { SES.dinliyor = true; sesPanelCiz(); };
    r.onerror = function (e) { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { SES.islem = 'Mikrofon izni verilmedi.'; SES.acik = false; } sesPanelCiz(); };
    r.onend = function () { SES.dinliyor = false; sesPanelCiz(); if (SES.acik) setTimeout(function () { try { r.start(); } catch (e) { } }, 250); };
    SES.tanima = r; try { r.start(); } catch (e) { }
    sesPanelCiz(); var b = document.getElementById('ekSesDug'); if (b) b.textContent = '⏹ Sesi kapat';
  }
  function sesDurdur() {
    SES.acik = false; try { SES.tanima && SES.tanima.stop(); } catch (e) { }
    if (SES.panel) SES.panel.style.display = 'none'; if (SES.sec) SES.sec.classList.remove('ek-ses-sec');
    var b = document.getElementById('ekSesDug'); if (b) b.textContent = '🎙 Sesle gir';
  }

  /* ================================================================ 3) TEK HAT ŞEMASI */
  var SIG = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800];
  function thBos() { return { id: A.kimlik(), ad: '', adres: '', g: Date.now(), panolar: [panoBos('Ana dağıtım panosu')] }; }
  function panoBos(ad) { return { id: A.kimlik(), ad: ad || 'Tali pano', besleme: 'Şebeke (SEDAŞ)', kablo: 'NYY 4x16', sayac: true, anaTip: 'TMŞ', anaIn: '63', anaKutup: '4', anaIcu: '', rcd: '300', parafudr: true, devre: [{ ad: 'Aydınlatma', tip: 'B', In: '10', kutup: '1', faz: 'L1', kablo: 'NYM 3x1,5', kw: '1', rcd: '', tali: '' }, { ad: 'Prizler', tip: 'B', In: '16', kutup: '1', faz: 'L2', kablo: 'NYM 3x2,5', kw: '2', rcd: '30', tali: '' }] }; }
  /* çizim ilkelleri (mm, y aşağı) → SVG ve DXF */
  function cizim(P, pano) {
    var p = [], n2 = pano.devre.length, ara = 17, sol = 42, gen = Math.max(277, sol + n2 * ara + 30), yuk = 190;
    function L(x1, y1, x2, y2, k) { p.push({ t: 'l', x1: x1, y1: y1, x2: x2, y2: y2, k: k || 'SEMBOL' }); }
    function C(x, y, r, k) { p.push({ t: 'c', x: x, y: y, r: r, k: k || 'SEMBOL' }); }
    function T(x, y, h, s, o) { o = o || {}; p.push({ t: 't', x: x, y: y, h: h, s: String(s), r: o.r || 0, a: o.a || 'sol', b: o.b, k: 'YAZI' }); }
    function salter(x, y, carpi) { L(x, y, x, y + 3); L(x, y + 3, x - 3.2, y + 9.5); L(x, y + 10, x, y + 13); if (carpi) { L(x - 1.1, y + 1.9, x + 1.1, y + 4.1); L(x - 1.1, y + 4.1, x + 1.1, y + 1.9); } return y + 13; }
    function kacak(x, y) { L(x, y, x, y + 8); p.push({ t: 'e', x: x, y: y + 4, rx: 2.6, ry: 1.3, k: 'SEMBOL' }); L(x + 2.6, y + 4, x + 5, y + 4); T(x + 5.6, y + 5.1, 2.2, 'IΔ'); return y + 8; }
    function toprak(x, y) { L(x, y, x, y + 3); L(x - 3, y + 3, x + 3, y + 3); L(x - 2, y + 4.2, x + 2, y + 4.2); L(x - 1, y + 5.4, x + 1, y + 5.4); }
    /* çerçeve ve antet */
    L(5, 5, gen + 5, 5, 'CERCEVE'); L(gen + 5, 5, gen + 5, yuk + 5, 'CERCEVE'); L(gen + 5, yuk + 5, 5, yuk + 5, 'CERCEVE'); L(5, yuk + 5, 5, 5, 'CERCEVE');
    var ax = gen + 5 - 120, ay = yuk + 5 - 26; L(ax, ay, gen + 5, ay, 'CERCEVE'); L(ax, ay, ax, yuk + 5, 'CERCEVE'); L(ax, ay + 9, gen + 5, ay + 9, 'CERCEVE'); L(ax, ay + 17.5, gen + 5, ay + 17.5, 'CERCEVE'); L(ax + 70, ay + 9, ax + 70, yuk + 5, 'CERCEVE');
    T(ax + 3, ay + 6.3, 4, 'BEY PROJE', { b: 1 }); T(ax + 45, ay + 6.3, 2.6, 'Barış Efe Yardım — Elektrik Mühendisi');
    T(ax + 3, ay + 14.5, 3, (P.ad || 'Proje') .slice(0, 38), { b: 1 }); T(ax + 73, ay + 14.5, 2.6, 'TEK HAT ŞEMASI');
    T(ax + 3, ay + 23, 2.5, (pano.ad || '').slice(0, 40)); T(ax + 73, ay + 23, 2.5, 'Tarih: ' + new Date().toLocaleDateString('tr-TR'));
    if (P.adres) T(10, yuk + 1, 2.4, P.adres.slice(0, 90));
    /* besleme */
    var bx = sol - 12, y = 14;
    T(bx + 4, y + 1, 2.8, pano.besleme || 'Besleme', { b: 1 }); if (pano.kablo) T(bx + 4, y + 5, 2.4, pano.kablo);
    L(bx, y - 3, bx, y + 8); y += 8;
    if (pano.sayac) { L(bx, y, bx, y + 2); C(bx, y + 7, 5); T(bx, y + 8, 2.4, 'kWh', { a: 'orta' }); y += 12; L(bx, y, bx, y + 2); y += 2; }
    var ys = y; y = salter(bx, y, true); T(bx + 4, ys + 6, 2.5, pano.anaTip + ' ' + pano.anaKutup + 'x' + pano.anaIn + ' A' + (pano.anaIcu ? ' / ' + pano.anaIcu + ' kA' : ''), { b: 1 });
    if (n(pano.rcd) > 0) { var yr = y; y = kacak(bx, y); T(bx + 11, yr + 5.1, 2.4, pano.anaKutup + 'x' + pano.anaIn + ' A ' + pano.rcd + ' mA'); }
    var bara = Math.max(y + 6, 80); L(bx, y, bx, bara);
    if (pano.parafudr) { var py = bara - 9; L(bx, py, bx - 10, py); L(bx - 10, py, bx - 10, py + 2); p.push({ t: 'r', x: bx - 11.5, y: py + 2, w: 3, h: 6, k: 'SEMBOL' }); L(bx - 10, py + 3.5, bx - 10, py + 6.5); L(bx - 10.8, py + 5.5, bx - 10, py + 6.5); L(bx - 9.2, py + 5.5, bx - 10, py + 6.5); toprak(bx - 10, py + 8); T(bx - 18, py - 1.5, 2.3, 'Parafudr'); }
    /* bara */
    var bs = bx - 4, be = sol + Math.max(1, n2) * ara + 4; L(bs, bara, be, bara, 'BARA'); L(bs, bara + 0.8, be, bara + 0.8, 'BARA');
    T(be + 2, bara + 1, 2.4, n2 ? '3F + N + PE' : '');
    toprak(be + 8, bara + 4); L(be, bara + 4, be + 8, bara + 4); T(be + 11, bara + 8.5, 2.2, 'PE');
    /* çıkışlar */
    var yuk2 = { L1: 0, L2: 0, L3: 0 };
    pano.devre.forEach(function (d, i) {
      var x = sol + i * ara + ara / 2, yy = bara; L(x, yy, x, yy + 5); yy += 5;
      var y0 = yy; yy = salter(x, yy, true);
      if (n(d.rcd) > 0) yy = kacak(x, yy);
      L(x, yy, x, yy + 6); yy += 6; C(x, yy + 1.2, 1.2);
      var et = [(d.tip === 'TMŞ' ? 'TMŞ ' : d.tip) + d.In + 'A ' + d.kutup + 'P' + (n(d.rcd) > 0 ? ' + ' + d.rcd + 'mA' : ''), d.kablo || '', (d.kw ? String(d.kw).replace('.', ',') + ' kW' : '') + (d.faz ? '  ' + d.faz : ''), d.tali ? '→ ' + d.tali : d.ad];
      T(x - 3.4, y0 + 1, 2.3, 'F' + (i + 1), { a: 'sag' });
      var ty = yy + 4; et.forEach(function (s, j) { if (s) T(x - 5.8 + (j + 1) * 2.9 - 0.45, ty, 2.25, s.slice(0, 34), { r: -90, a: 'sag', b: j === 3 ? 1 : 0 }); });
      var kw = n(d.kw) || 0; if (d.faz === '3F' || d.kutup === '3' || d.kutup === '4') { yuk2.L1 += kw / 3; yuk2.L2 += kw / 3; yuk2.L3 += kw / 3; } else if (yuk2[d.faz] != null) yuk2[d.faz] += kw;
    });
    var top = yuk2.L1 + yuk2.L2 + yuk2.L3;
    if (n2) T(10, yuk - 4, 2.5, 'Kurulu güç: ' + f(top, 2) + ' kW   (L1 ' + f(yuk2.L1, 2) + ' / L2 ' + f(yuk2.L2, 2) + ' / L3 ' + f(yuk2.L3, 2) + ' kW)');
    return { p: p, w: gen + 10, h: yuk + 10, faz: yuk2 };
  }
  function svgYap(C, px) {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + C.w + ' ' + C.h + '"' + (px ? ' width="' + px + '"' : '') + ' font-family="Arial, Helvetica, sans-serif"><rect width="100%" height="100%" fill="#fff"/>';
    C.p.forEach(function (o) {
      var sw = o.k === 'BARA' ? 0.6 : o.k === 'CERCEVE' ? 0.35 : 0.3;
      if (o.t === 'l') s += '<line x1="' + o.x1 + '" y1="' + o.y1 + '" x2="' + o.x2 + '" y2="' + o.y2 + '" stroke="#000" stroke-width="' + sw + '"/>';
      else if (o.t === 'c') s += '<circle cx="' + o.x + '" cy="' + o.y + '" r="' + o.r + '" fill="none" stroke="#000" stroke-width="0.3"/>';
      else if (o.t === 'e') s += '<ellipse cx="' + o.x + '" cy="' + o.y + '" rx="' + o.rx + '" ry="' + o.ry + '" fill="none" stroke="#000" stroke-width="0.3"/>';
      else if (o.t === 'r') s += '<rect x="' + o.x + '" y="' + o.y + '" width="' + o.w + '" height="' + o.h + '" fill="none" stroke="#000" stroke-width="0.3"/>';
      else if (o.t === 't') s += '<text x="' + o.x + '" y="' + o.y + '" font-size="' + o.h + '"' + (o.b ? ' font-weight="bold"' : '') + (o.a === 'orta' ? ' text-anchor="middle"' : o.a === 'sag' ? ' text-anchor="end"' : '') + (o.r ? ' transform="rotate(' + o.r + ' ' + o.x + ' ' + o.y + ')"' : '') + '>' + esc(o.s) + '</text>';
    });
    return s + '</svg>';
  }
  function dxfMetin(s) { return String(s).replace(/[^\x20-\x7e]/g, function (c) { return '\\U+' + ('000' + c.charCodeAt(0).toString(16).toUpperCase()).slice(-4); }); }
  function dxfYap(listeler) {
    var o = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC',
      '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LTYPE', '70', '1', '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0.0', '0', 'ENDTAB',
      '0', 'TABLE', '2', 'LAYER', '70', '4'];
    [['SEMBOL', 7], ['YAZI', 3], ['BARA', 1], ['CERCEVE', 8]].forEach(function (k) { o.push('0', 'LAYER', '2', k[0], '70', '0', '62', String(k[1]), '6', 'CONTINUOUS'); });
    o.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
    function g(v) { return (Math.round(v * 1000) / 1000).toString(); }
    var dx = 0;
    listeler.forEach(function (C) {
      var Y = function (y) { return C.h - y; }, X = function (x) { return x + dx; };
      C.p.forEach(function (e) {
        if (e.t === 'l') o.push('0', 'LINE', '8', e.k, '10', g(X(e.x1)), '20', g(Y(e.y1)), '30', '0', '11', g(X(e.x2)), '21', g(Y(e.y2)), '31', '0');
        else if (e.t === 'c') o.push('0', 'CIRCLE', '8', e.k, '10', g(X(e.x)), '20', g(Y(e.y)), '30', '0', '40', g(e.r));
        else if (e.t === 'r') { var x1 = X(e.x), y1 = Y(e.y), x2 = X(e.x + e.w), y2 = Y(e.y + e.h); [[x1, y1, x2, y1], [x2, y1, x2, y2], [x2, y2, x1, y2], [x1, y2, x1, y1]].forEach(function (q) { o.push('0', 'LINE', '8', e.k, '10', g(q[0]), '20', g(q[1]), '30', '0', '11', g(q[2]), '21', g(q[3]), '31', '0'); }); }
        else if (e.t === 'e') { var N = 24, pr = null; for (var i = 0; i <= N; i++) { var t = i / N * 2 * Math.PI, q = [X(e.x + e.rx * Math.cos(t)), Y(e.y + e.ry * Math.sin(t))]; if (pr) o.push('0', 'LINE', '8', e.k, '10', g(pr[0]), '20', g(pr[1]), '30', '0', '11', g(q[0]), '21', g(q[1]), '31', '0'); pr = q; } }
        else if (e.t === 't') {
          var hz = e.a === 'orta' ? 1 : e.a === 'sag' ? 2 : 0, rot = e.r ? -e.r : 0;
          o.push('0', 'TEXT', '8', e.k, '10', g(X(e.x)), '20', g(Y(e.y)), '30', '0', '40', g(e.h), '1', dxfMetin(e.s));
          if (rot) o.push('50', g((rot + 360) % 360));
          if (hz) o.push('72', String(hz), '11', g(X(e.x)), '21', g(Y(e.y)), '31', '0');
        }
      });
      dx += C.w + 20;
    });
    o.push('0', 'ENDSEC', '0', 'EOF');
    return o.join('\r\n') + '\r\n';
  }
  function thYazdir(P) {
    var k = el('div', { class: 'ek-baski ek-th-baski' }), st = el('style', { text: '@page{size:A4 landscape;margin:6mm}' });
    k.innerHTML = P.panolar.map(function (pn) { return '<div class="ek-th-sayfa">' + svgYap(cizim(P, pn)) + '</div>'; }).join('');
    document.head.appendChild(st); document.body.appendChild(k); document.body.classList.add('ek-baski-acik', 'ek-etiket-acik');
    var temiz = function () { document.body.classList.remove('ek-baski-acik', 'ek-etiket-acik'); k.remove(); st.remove(); window.removeEventListener('afterprint', temiz); };
    window.addEventListener('afterprint', temiz);
    setTimeout(function () { window.print(); setTimeout(function () { if (!window.matchMedia('print').matches && document.body.contains(k)) temiz(); }, 1500); }, 80);
  }
  function yuklemedenAl(P, pano, sonra) {
    var H = oku('yukleme', {}), ids = Object.keys(H).sort(function (a, b) { return (H[b].g || 0) - (H[a].g || 0); });
    if (!ids.length) { alert('Kayıtlı yükleme cetveli yok. Önce “Yükleme Cetveli” aracında projeyi oluşturun.'); return; }
    var sec = prompt('Hangi yükleme cetveli? Numarasını yazın:\n' + ids.slice(0, 12).map(function (id, i) { return (i + 1) + ') ' + (H[id].ad || 'Adsız') + ' — ' + (H[id].satir || []).length + ' satır'; }).join('\n'), '1');
    var Y = H[ids[(parseInt(sec, 10) || 0) - 1]]; if (!Y) return;
    var FZ = { R: 'L1', S: 'L2', T: 'L3', RST: '3F' };
    pano.devre = (Y.satir || []).map(function (r) {
      var kw = (n(r.adet) || 0) * (n(r.w) || 0) / 1000, uc = r.faz === 'RST' && Y.sis !== '1', I = uc ? kw * 1000 / (Math.sqrt(3) * 400 * 0.9) : kw * 1000 / (230 * 0.9);
      var In = r.tur === 'ayd' ? 10 : r.tur === 'priz' ? Math.max(16, A.sonraki(SIG, I * 1.1)) : Math.max(16, A.sonraki(SIG, I * 1.15));
      var kes = In <= 10 ? '1,5' : In <= 20 ? '2,5' : In <= 25 ? '4' : In <= 32 ? '6' : In <= 40 ? '10' : '16';
      return { ad: r.ad, tip: r.tur === 'kuv' && In > 32 ? 'C' : 'B', In: String(In), kutup: uc ? '3' : '1', faz: Y.sis === '1' ? 'L1' : (FZ[r.faz] || 'L1'), kablo: 'NYM ' + (uc ? '5x' : '3x') + kes, kw: f(kw, 2), rcd: r.tur === 'priz' ? '30' : '', tali: '' };
    });
    try { var h = window.BeyEk.yuklemeHesap(Y); if (isFinite(h.In)) pano.anaIn = String(h.In); if (Y.sis === '1') pano.anaKutup = '2'; } catch (e) { }
    if (!P.ad) P.ad = Y.ad || ''; sonra();
  }
  function tekHat(acId) {
    var hepsi = oku('tekhat', {}), P = acId && hepsi[acId] ? hepsi[acId] : (hepsi[oku('tekhat-son', '')] || thBos()), aktifP = 0;
    function kaydet() { P.g = Date.now(); hepsi = oku('tekhat', {}); hepsi[P.id] = P; yaz('tekhat', hepsi); yaz('tekhat-son', P.id); }
    A.ekranAc('Tek Hat Şeması', function (g) {
      function ciz() {
        g.innerHTML = '';
        g.appendChild(A.kayitPaneli('tekhat', 'ad', P.id, function (id) { tekHat(id); }, function () { P = thBos(); kaydet(); ciz(); }));
        var ad = girdi(P.ad, { inputmode: 'text', placeholder: 'ör. Yılmaz Apt. ana dağıtım' }), adr = girdi(P.adres, { inputmode: 'text' });
        ad.addEventListener('input', function () { P.ad = ad.value; kaydet(); onizle(); }); adr.addEventListener('input', function () { P.adres = adr.value; kaydet(); onizle(); });
        g.appendChild(kart('Proje', [el('div', { class: 'bh-f' }, [alan('Proje adı', ad), alan('Adres', adr)])]));
        var sekme = el('div', { class: 'ek-sekme' }, P.panolar.map(function (pn, i) { return el('button', { type: 'button', class: i === aktifP ? 'ac' : '', text: pn.ad || ('Pano ' + (i + 1)), on: { click: function () { aktifP = i; ciz(); } } }); }).concat([el('button', { type: 'button', text: '+ Tali pano', on: { click: function () { P.panolar.push(panoBos('Tali pano ' + P.panolar.length)); aktifP = P.panolar.length - 1; kaydet(); ciz(); } } })]));
        g.appendChild(sekme);
        var pn = P.panolar[aktifP];
        function gi(k, l, o) { var i = girdi(pn[k], o || { inputmode: 'text' }); i.addEventListener('input', function () { pn[k] = i.value; kaydet(); onizle(); if (k === 'ad') sekme.children[aktifP].textContent = i.value || 'Pano'; }); return alan(l, i); }
        function se(k, l, ops) { var s = secim(ops, String(pn[k])); s.addEventListener('change', function () { pn[k] = s.value === 'true' ? true : s.value === 'false' ? false : s.value; kaydet(); onizle(); }); return alan(l, s); }
        g.appendChild(kart('Pano ve giriş', [el('div', { class: 'bh-f' }, [gi('ad', 'Pano adı'), gi('besleme', 'Besleme'), gi('kablo', 'Giriş kablosu'), se('sayac', 'Sayaç', [['true', 'Var'], ['false', 'Yok']]), se('anaTip', 'Ana şalter', [['TMŞ', 'TMŞ (kompakt şalter)'], ['Otomatik sigorta', 'Otomatik sigorta'], ['Yük ayırıcı', 'Yük ayırıcı'], ['NH sigorta', 'NH sigorta']]), gi('anaIn', 'Ana şalter In (A)', {}), se('anaKutup', 'Kutup', [['2', '2'], ['3', '3'], ['4', '4']]), gi('anaIcu', 'Kesme kapasitesi Icu (kA)', {}), se('rcd', 'Ana kaçak akım rölesi', [['', 'Yok'], ['30', '30 mA'], ['300', '300 mA'], ['500', '500 mA']]), se('parafudr', 'Parafudr', [['true', 'Var'], ['false', 'Yok']])]),
          el('div', { class: 'bh-alt' }, [dug('Yükleme cetvelinden al', function () { yuklemedenAl(P, pn, function () { kaydet(); ciz(); }); }), P.panolar.length > 1 ? dug('Bu panoyu sil', function () { if (!confirm('“' + (pn.ad || 'Pano') + '” silinsin mi?')) return; P.panolar.splice(aktifP, 1); aktifP = 0; kaydet(); ciz(); }, 'ek-tehlike') : null])]));
        var tb = el('tbody');
        pn.devre.forEach(function (d, i) {
          function c(k, et, o) { var x = girdi(d[k], o || { inputmode: 'text' }); x.addEventListener('input', function () { d[k] = x.value; kaydet(); onizle(); }); return el('td', { 'data-et': et }, [x]); }
          function s(k, et, ops) { var x = secim(ops, d[k]); x.addEventListener('change', function () { d[k] = x.value; kaydet(); onizle(); }); return el('td', { 'data-et': et }, [x]); }
          tb.appendChild(el('tr', {}, [c('ad', 'Devre adı'), s('tip', 'Tip', [['B', 'B'], ['C', 'C'], ['D', 'D'], ['TMŞ', 'TMŞ']]), c('In', 'In (A)', {}), s('kutup', 'Kutup', [['1', '1P'], ['2', '2P'], ['3', '3P'], ['4', '4P']]), s('faz', 'Faz', [['L1', 'L1'], ['L2', 'L2'], ['L3', 'L3'], ['3F', '3F']]), c('kablo', 'Kablo'), c('kw', 'Güç (kW)', {}), s('rcd', 'Kaçak akım', [['', '—'], ['30', '30 mA'], ['300', '300 mA']]), s('tali', 'Tali pano', [['', '—']].concat(P.panolar.filter(function (x) { return x !== pn; }).map(function (x) { return [x.ad, x.ad]; }))),
            el('td', { class: 'ek-sil-td' }, [el('button', { type: 'button', class: 'ek-x', text: '×', 'aria-label': 'Sil', on: { click: function () { pn.devre.splice(i, 1); kaydet(); ciz(); } } })])]));
        });
        g.appendChild(kart('Çıkışlar (' + pn.devre.length + ')', [el('div', { class: 'ek-kaydir' }, [el('table', { class: 'ek-tablo ek-giris' }, [el('thead', { html: '<tr><th>Devre</th><th>Tip</th><th>In</th><th>Kutup</th><th>Faz</th><th>Kablo</th><th>kW</th><th>Kaçak</th><th>Tali</th><th></th></tr>' }), tb])]),
          el('div', { class: 'bh-alt' }, [dug('+ Çıkış ekle', function () { var son = pn.devre[pn.devre.length - 1]; pn.devre.push({ ad: '', tip: 'B', In: '16', kutup: '1', faz: son ? ({ L1: 'L2', L2: 'L3', L3: 'L1', '3F': 'L1' })[son.faz] : 'L1', kablo: 'NYM 3x2,5', kw: '', rcd: '', tali: '' }); kaydet(); ciz(); })])]));
        var on = el('div', { class: 'ek-th-on' }), uy = el('div');
        g.appendChild(kart('Önizleme', [uy, on, el('div', { class: 'bh-alt' }, [dug('Yazdır / PDF', function () { thYazdir(P); }, 'ana'), dug('AutoCAD için DXF indir', function () { var b = new TextEncoder().encode(dxfYap(P.panolar.map(function (x) { return cizim(P, x); }))); RAP() && RAP().dosyaKaydet ? RAP().dosyaKaydet((P.ad ? P.ad.replace(/[\\/:*?"<>|]+/g, ' ').trim().replace(/\s+/g, '_') + '_' : '') + 'Tek_Hat_Semasi.dxf', b) : A.indir(b, 'tek_hat.dxf'); })]),
          el('p', { class: 'bh-not', text: 'PDF her pano için ayrı A4 yatay sayfa olarak çıkar. DXF dosyasında tüm panolar yan yana, milimetre biriminde ve SEMBOL / YAZI / BARA / CERCEVE katmanlarında gelir; AutoCAD’de açıp düzenleyebilirsiniz.' })]));
        function onizle() {
          var C = cizim(P, pn); on.innerHTML = svgYap(C);
          var fz = [C.faz.L1, C.faz.L2, C.faz.L3], mx = Math.max.apply(0, fz), mn = Math.min.apply(0, fz), u = [];
          if (mx > 0 && (mx - mn) / mx > 0.3) u.push('Faz yükleri dengesiz (L1 ' + f(fz[0], 1) + ' / L2 ' + f(fz[1], 1) + ' / L3 ' + f(fz[2], 1) + ' kW); bazı devreleri başka faza almayı düşünün.');
          pn.devre.forEach(function (d, i) { var m = String(d.kablo).match(/x\s*(\d+(?:[.,]\d+)?)/i), s = m ? n(m[1]) : NaN, In = n(d.In), iz = { 1.5: 16, 2.5: 20, 4: 25, 6: 32, 10: 50, 16: 63 }[s]; if (iz && In > iz) u.push('F' + (i + 1) + ' ' + (d.ad || '') + ': ' + In + ' A sigorta için ' + d.kablo + ' kesiti yetersiz olabilir.'); if (/priz/i.test(d.ad) && !(n(d.rcd) > 0) && !(n(pn.rcd) > 0 && n(pn.rcd) <= 30)) u.push('F' + (i + 1) + ' ' + d.ad + ': priz devresinde 30 mA kaçak akım koruması önerilir.'); });
          uy.innerHTML = ''; if (u.length) uy.appendChild(durumKutu('bilgi', u.join(' ')));
        }
        onizle();
      }
      ciz();
    });
  }

  /* ================================================================ 4) TESİS HARİTASI VE ROTA */
  function lfYukle() {
    if (window.L && window.L.map) return Promise.resolve();
    return new Promise(function (ok, red) {
      var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'lib/leaflet/leaflet.css'; document.head.appendChild(c);
      var s = document.createElement('script'); s.src = 'lib/leaflet/leaflet.js'; s.onload = ok; s.onerror = function () { red(new Error('Harita kitaplığı yüklenemedi')); }; document.head.appendChild(s);
    });
  }
  function yerler() {
    var DB = DBR(), K = oku('tesis-konum', {}), L = {}, tk = A.takvimKayitlari ? A.takvimKayitlari() : [];
    function ekle(ad, tur) { var k = sade(ad); if (!k) return null; if (!L[k]) L[k] = { k: k, ad: ad, tur: tur, konum: K[k] || null, durum: 'yok', not: '' }; return L[k]; }
    if (DB) Object.keys(DB.tesisler || {}).forEach(function (id) { ekle(DB.tesisler[id].ad, 'tesis'); });
    tk.forEach(function (x) {
      var y = ekle(x.tesis || x.ad, 'tesis'); if (!y || !x.tarih) return;
      var gun = A.gunFark(x.tarih), d = gun < 0 ? 'gecti' : gun <= 30 ? 'yakin' : 'iyi', o = { gecti: 0, yakin: 1, iyi: 2, yok: 3 };
      if (o[d] < o[y.durum]) { y.durum = d; y.not = x.tur + ': ' + (gun < 0 ? (-gun) + ' gün geçti' : gun + ' gün kaldı'); y.tarih = x.tarih; }
    });
    var buAy = new Date(), ayk = buAy.getFullYear() + '-' + buAy.getMonth(), Z = oku('yg-ziyaret', {});
    oku('yg-tesisler', []).forEach(function (t) {
      var y = ekle(t, 'yg'), var_ = Object.keys(Z).some(function (id) { var d = A.tarihCoz(Z[id].tarih); return Z[id].tesis === t && d && d.getFullYear() + '-' + d.getMonth() === ayk; });
      y.yg = true; if (!var_) { if (y.durum === 'yok' || y.durum === 'iyi') { y.durum = 'yakin'; } y.not = (y.not ? y.not + ' · ' : '') + 'YG: bu ay ziyaret yok'; } else if (y.durum === 'yok') { y.durum = 'iyi'; y.not = 'YG: bu ay ziyaret edildi'; }
    });
    return Object.keys(L).map(function (k) { return L[k]; }).sort(function (a, b) { var o = { gecti: 0, yakin: 1, iyi: 2, yok: 3 }; return o[a.durum] - o[b.durum] || a.ad.localeCompare(b.ad, 'tr'); });
  }
  function konumKaydet(k, ad, lat, lon) { var K = oku('tesis-konum', {}); if (lat == null) delete K[k]; else K[k] = { lat: +(+lat).toFixed(6), lon: +(+lon).toFixed(6), ad: ad }; yaz('tesis-konum', K); }
  function konumCoz(s) {
    s = String(s || '').trim(); var m;
    if ((m = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)) || (m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)) || (m = s.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/)) || (m = s.match(/^(-?\d{1,2}[.,]\d+)\s*[,; ]\s*(-?\d{1,3}[.,]\d+)$/))) {
      var la = parseFloat(String(m[1]).replace(',', '.')), lo = parseFloat(String(m[2]).replace(',', '.')); if (Math.abs(la) <= 90 && Math.abs(lo) <= 180) return [la, lo];
    }
    return null;
  }
  function mesafe(a, b) { var R = 6371, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r, x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) * Math.sin(dn / 2); return 2 * R * Math.asin(Math.sqrt(x)); }
  function rotaSirala(bas, L) {   // en yakın komşu + 2-opt (başlangıç sabit, dönüş yok)
    var kalan = L.slice(), yol = [], c = bas;
    while (kalan.length) { var en = 0; for (var i = 1; i < kalan.length; i++) if (mesafe(c, kalan[i].konum) < mesafe(c, kalan[en].konum)) en = i; c = kalan[en].konum; yol.push(kalan.splice(en, 1)[0]); }
    var nok = function (i) { return i < 0 ? bas : yol[i].konum; }, iyi = true, t = 0;
    while (iyi && t++ < 50) { iyi = false; for (var a = 0; a < yol.length - 1; a++) for (var b = a + 1; b < yol.length; b++) { var once = mesafe(nok(a - 1), nok(a)) + (b + 1 < yol.length ? mesafe(nok(b), nok(b + 1)) : 0), sonra = mesafe(nok(a - 1), nok(b)) + (b + 1 < yol.length ? mesafe(nok(a), nok(b + 1)) : 0); if (sonra + 1e-9 < once) { var p = yol.slice(a, b + 1).reverse(); yol.splice.apply(yol, [a, b - a + 1].concat(p)); iyi = true; } } }
    return yol;
  }
  function gmapsRota(bas, yol) {
    var s = function (k) { return k.lat + ',' + k.lon; }, son = yol[yol.length - 1].konum, ara = yol.slice(0, -1).slice(0, 9).map(function (y) { return s(y.konum); });
    return 'https://www.google.com/maps/dir/?api=1' + (bas ? '&origin=' + s(bas) : '') + '&destination=' + s(son) + (ara.length ? '&waypoints=' + encodeURIComponent(ara.join('|')) : '') + '&travelmode=driving';
  }
  function tesisHaritasi() {
    A.ekranAc('Tesis Haritası', function (g) {
      var mk = el('div', { class: 'ek-harita' }), bilgi = el('div'), Y = yerler(), map = null, katman = null, secMod = null, benim = null;
      g.appendChild(kart('', [bilgi, mk, el('p', { class: 'bh-not ek-harita-not', html: 'Renkler: <b style="color:#c0392b">●</b> süresi geçen · <b style="color:#e69500">●</b> 30 gün içinde / bu ay YG ziyareti yok · <b style="color:#1f9d55">●</b> güncel · <b style="color:#6b7280">●</b> tarih yok. Harita © OpenStreetMap katkıcıları.' })]));
      var rotaK = el('div'), liste = el('div');
      g.appendChild(kart('Günlük rota', [rotaK]));
      g.appendChild(kart('Tesisler (' + Y.length + ')', [liste]));
      var RENK = { gecti: '#c0392b', yakin: '#e69500', iyi: '#1f9d55', yok: '#6b7280' };
      function haritaCiz() {
        if (!map) return; if (katman) katman.remove(); katman = L.layerGroup().addTo(map); var sinir = [];
        Y.forEach(function (y) { if (!y.konum) return; var m = L.circleMarker([y.konum.lat, y.konum.lon], { radius: 9, color: '#fff', weight: 2, fillColor: RENK[y.durum], fillOpacity: 1 }).addTo(katman); m.bindPopup('<b>' + esc(y.ad) + '</b><br>' + esc(y.not || '') + '<br><a href="https://www.google.com/maps/dir/?api=1&destination=' + y.konum.lat + ',' + y.konum.lon + '" target="_blank" rel="noopener">Yol tarifi</a>'); sinir.push([y.konum.lat, y.konum.lon]); });
        if (benim) { L.circleMarker([benim.lat, benim.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(katman).bindPopup('Konumunuz'); sinir.push([benim.lat, benim.lon]); }
        if (sinir.length > 1) map.fitBounds(sinir, { padding: [30, 30], maxZoom: 14 }); else if (sinir.length) map.setView(sinir[0], 13);
      }
      function listeCiz() {
        liste.innerHTML = '';
        if (!Y.length) liste.appendChild(el('p', { class: 'bh-not', text: 'Henüz tesis yok. Raporlarda tesis oluşturduğunuzda ya da YG tesis listesine eklediğinizde burada görünür.' }));
        Y.forEach(function (y) {
          var giris = el('input', { type: 'text', placeholder: 'Google Haritalar bağlantısı ya da 40.76, 29.92', class: 'ek-konum-gir' });
          giris.addEventListener('change', function () { var k = konumCoz(giris.value); if (!k) { alert('Konum okunamadı. Google Haritalar’da yere uzun basıp çıkan koordinatı (ör. 40.7654, 29.9408) kopyalayıp yapıştırın. Kısa paylaşım bağlantıları (maps.app.goo.gl) okunamaz.'); return; } konumKaydet(y.k, y.ad, k[0], k[1]); y.konum = { lat: k[0], lon: k[1] }; listeCiz(); haritaCiz(); rotaCiz(); });
          liste.appendChild(el('div', { class: 'ek-yer ek-yer-' + y.durum }, [
            el('div', { class: 'ek-yer-bas' }, [el('b', { text: y.ad }), el('small', { text: (y.yg ? 'YG · ' : '') + (y.not || 'Kontrol tarihi yok') })]),
            el('div', { class: 'ek-yer-dug' }, [
              y.konum ? el('a', { class: 'bh-dug', href: 'https://www.google.com/maps/dir/?api=1&destination=' + y.konum.lat + ',' + y.konum.lon, target: '_blank', rel: 'noopener', text: '🧭 Yol tarifi' }) : null,
              dug('📍 Şu an buradayım', function (e) { var b = e.currentTarget; b.textContent = 'Konum alınıyor…'; navigator.geolocation.getCurrentPosition(function (p) { konumKaydet(y.k, y.ad, p.coords.latitude, p.coords.longitude); y.konum = { lat: p.coords.latitude, lon: p.coords.longitude }; listeCiz(); haritaCiz(); rotaCiz(); }, function () { b.textContent = 'Konum alınamadı'; }, { enableHighAccuracy: true, timeout: 20000 }); }),
              dug('Haritadan seç', function () { secMod = y; bilgi.innerHTML = ''; bilgi.appendChild(durumKutu('bilgi', '“' + y.ad + '” için haritada yere dokunun.')); mk.scrollIntoView({ block: 'center' }); }),
              y.konum ? dug('Konumu sil', function () { konumKaydet(y.k, y.ad, null); y.konum = null; listeCiz(); haritaCiz(); rotaCiz(); }) : null]),
            y.konum ? el('small', { class: 'ek-yer-k', text: y.konum.lat.toFixed(5) + ', ' + y.konum.lon.toFixed(5) }) : giris]));
        });
      }
      var secili = null;
      function rotaCiz() {
        rotaK.innerHTML = '';
        var konumlu = Y.filter(function (y) { return y.konum; });
        if (!konumlu.length) { rotaK.appendChild(el('p', { class: 'bh-not', text: 'Rota için önce tesislerin konumunu kaydedin (aşağıdaki listeden “Şu an buradayım”, “Haritadan seç” ya da koordinat yapıştırarak).' })); return; }
        if (!secili) { secili = {}; konumlu.forEach(function (y) { if (y.durum === 'gecti' || y.durum === 'yakin') secili[y.k] = true; }); }
        var kutu = el('div', { class: 'ek-rota-sec' }, konumlu.map(function (y) { var c = el('input', { type: 'checkbox' }); c.checked = !!secili[y.k]; c.addEventListener('change', function () { secili[y.k] = c.checked; }); return el('label', {}, [c, el('span', { html: '<i style="background:' + RENK[y.durum] + '"></i>' + esc(y.ad) })]); }));
        var sonuc = el('div');
        rotaK.appendChild(kutu);
        rotaK.appendChild(el('div', { class: 'bh-alt' }, [dug('Rotayı oluştur', function (e) {
          var L2 = konumlu.filter(function (y) { return secili[y.k]; }); if (!L2.length) { sonuc.innerHTML = ''; sonuc.appendChild(durumKutu('kotu', 'En az bir tesis seçin.')); return; }
          var b = e.currentTarget; b.textContent = 'Konumunuz alınıyor…';
          function yap(bas) {
            b.textContent = 'Rotayı oluştur'; var yol = rotaSirala(bas || L2[0].konum, bas ? L2 : L2), top = 0, c = bas || yol[0].konum;
            var sat = yol.map(function (y, i) { var d = mesafe(c, y.konum) * 1.3; top += d; c = y.konum; return '<tr><td>' + (i + 1) + '</td><td>' + esc(y.ad) + '</td><td>' + f(d, 1) + ' km</td><td>' + esc(y.not || '') + '</td></tr>'; });
            sonuc.innerHTML = ''; sonuc.appendChild(sonucKutu([['Durak', String(yol.length)], ['Yaklaşık yol', f(top, 0) + ' km', 'ek-vurgu'], ['Yaklaşık süre', f(top / 40 * 60 + yol.length * 45, 0) + ' dk (durak başı 45 dk dahil)']]));
            sonuc.appendChild(el('div', { class: 'ek-kaydir' }, [el('table', { class: 'bh-tablo', style: 'margin-top:10px', html: '<thead><tr><th>#</th><th>Tesis</th><th>Önceki duraktan</th><th>Durum</th></tr></thead><tbody>' + sat.join('') + '</tbody>' })]));
            sonuc.appendChild(el('div', { class: 'bh-alt' }, [el('a', { class: 'bh-dug ana', href: gmapsRota(bas, yol), target: '_blank', rel: 'noopener', text: '🧭 Google Haritalar’da rotayı aç' })]));
            if (yol.length > 10) sonuc.appendChild(durumKutu('bilgi', 'Google Haritalar en fazla 10 durak alır; ilk 10 durak açılır.'));
            sonuc.appendChild(el('p', { class: 'bh-not', text: 'Mesafeler kuş uçuşu × 1,3 ile tahmin edilir; gerçek yol için Google Haritalar’ı kullanın.' }));
            if (map) { var ciz = (bas ? [[bas.lat, bas.lon]] : []).concat(yol.map(function (y) { return [y.konum.lat, y.konum.lon]; })); haritaCiz(); L.polyline(ciz, { color: '#00205b', weight: 4, opacity: .8, dashArray: '6 6' }).addTo(katman); yol.forEach(function (y, i) { L.marker([y.konum.lat, y.konum.lon], { icon: L.divIcon({ className: 'ek-rota-no', html: String(i + 1), iconSize: [22, 22] }) }).addTo(katman); }); map.fitBounds(ciz, { padding: [30, 30] }); }
          }
          if (!navigator.geolocation) return yap(null);
          navigator.geolocation.getCurrentPosition(function (p) { benim = { lat: p.coords.latitude, lon: p.coords.longitude }; yap(benim); }, function () { yap(null); }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
        }, 'ana')]));
        rotaK.appendChild(sonuc);
      }
      listeCiz(); rotaCiz();
      bilgi.appendChild(durumKutu('bilgi', 'Harita yükleniyor…'));
      lfYukle().then(function () {
        bilgi.innerHTML = '';
        L.Icon.Default.imagePath = 'lib/leaflet/images/';
        map = L.map(mk, { zoomControl: true }).setView([40.766, 29.94], 10);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
        map.on('click', function (e) { if (!secMod) return; var y = secMod; secMod = null; konumKaydet(y.k, y.ad, e.latlng.lat, e.latlng.lng); y.konum = { lat: e.latlng.lat, lon: e.latlng.lng }; bilgi.innerHTML = ''; bilgi.appendChild(durumKutu('iyi', '“' + y.ad + '” konumu kaydedildi.')); listeCiz(); haritaCiz(); rotaCiz(); });
        haritaCiz(); setTimeout(function () { map.invalidateSize(); }, 200);
      }, function (e) { bilgi.innerHTML = ''; bilgi.appendChild(durumKutu('kotu', e.message + ' — internet bağlantısını kontrol edin. Liste ve rota yine de çalışır.')); });
    });
  }

  /* ================================================================ bağlantılar */
  var zam = null;
  new MutationObserver(function () {
    if (!document.getElementById('raporSayfa')) return;
    toolbarDugme('ekGyDug', '📊 Geçen yıl', karsilastirmaEkrani, 'ekGonderDug');
    toolbarDugme('ekSesDug', SES.acik ? '⏹ Sesi kapat' : '🎙 Sesle gir', sesBaslat, 'ekOcrDug');
    if (!(RAP() && RAP().aktif && RAP().aktif()) && SES.acik) sesDurdur();
    clearTimeout(zam); zam = setTimeout(gyIpuclari, 250);
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('input', function (e) { if (e.target && e.target.dataset && e.target.dataset.gy) { clearTimeout(zam); zam = setTimeout(gyIpuclari, 300); } });
  var IKON = { th: '<path d="M4 4h16"/><path d="M4 7h16" stroke-width="2.6"/><path d="M7 7v4l-2 3M7 14v6M12 7v4l-2 3M12 14v6M17 7v4l-2 3M17 14v6"/>', harita: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>' };
  function kartYap(id, ad, ozet, etk, ara, fn) {
    var b = el('button', { type: 'button', class: 'arac', 'data-ara': ara, on: { click: fn } });
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IKON[id] + '</svg>';
    var sp = el('span', {}, [el('b', { text: ad }), el('small', { text: ozet })]); if (etk) sp.appendChild(el('span', { class: 'etk', text: etk })); b.appendChild(sp); return b;
  }
  function anaSayfa() {
    var rg = document.getElementById('raporAc') ? document.getElementById('raporAc').parentNode : null;
    if (rg) rg.appendChild(kartYap('harita', 'Tesis Haritası ve Rota', 'Tesisler haritada durum renkleriyle; yaklaşan kontroller için günlük rota ve yol tarifi.', '', 'harita konum rota yol tarifi tesis güzergah', tesisHaritasi));
    var pl = document.getElementById('ekProjeListe');
    if (pl) pl.appendChild(kartYap('th', 'Tek Hat Şeması', 'Pano, şalter, kaçak akım ve çıkışlardan tek hat şeması; PDF ve AutoCAD (DXF).', 'PDF / DXF', 'tek hat şeması pano şema dxf autocad çizim sigorta', function () { tekHat(); }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', anaSayfa); else anaSayfa();
  window.BeyEk5 = { karsilastir: karsilastir, karsilastirmaEkrani: karsilastirmaEkrani, oncekiBul: oncekiBul, sesCoz: sesCoz, sesIsle: sesIsle, sesBaslat: sesBaslat, sesDurdur: sesDurdur, SES: SES, secimYap: secimYap, tekHat: tekHat, cizim: cizim, svgYap: svgYap, dxfYap: dxfYap, panoBos: panoBos, tesisHaritasi: tesisHaritasi, yerler: yerler, konumCoz: konumCoz, rotaSirala: rotaSirala, gyIpuclari: gyIpuclari };
})();
