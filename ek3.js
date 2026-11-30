/* BEY PROJE — Fotoğraftan ölçüm okuma (OCR).
   Rapor düzenleyicide bir hücreye dokunulur, "📷 Ölçüm oku" ile ölçü aletinin ekranı fotoğraflanır,
   ekran bölgesi seçilir, okunan sayı tek dokunuşla hücreye yazılır. Tesseract.js depoda; internetsiz çalışır. */
(function () {
  'use strict';
  var A = window.BeyEkAraclar; if (!A) return;
  var el = A.el, kart = A.kart, dug = A.dug, durumKutu = A.durumKutu;
  var sonHucre = null, isci = null, isciSoz = null;
  function taban() { return new URL('ocr/', location.href).href; }

  document.addEventListener('focusin', function (e) {
    var t = e.target; if (t && t.matches && t.matches('#raporSayfa input[data-k], #raporSayfa textarea[data-k]')) { sonHucre = t; isaretle(); }
  });
  function hucreAdi(i) {
    if (!i) return '';
    var a = i.getAttribute('aria-label') || i.getAttribute('placeholder') || '';
    if (!a || a === 'alan' || a === 'yazın') { var td = i.closest('td'), tr = i.closest('tr'), th = tr && tr.closest('table') ? tr.closest('table').querySelector('tr') : null; if (td && th && th.children[td.cellIndex]) a = th.children[td.cellIndex].textContent.trim(); }
    return a.replace(/\s+/g, ' ').slice(0, 60);
  }
  function isaretle() { var b = document.getElementById('ekOcrDug'); if (b) b.title = sonHucre ? 'Yazılacak hücre: ' + hucreAdi(sonHucre) : 'Önce değerin yazılacağı hücreye dokunun'; }

  /* ---- araç çubuğuna düğme ---- */
  function dugmeEkle() {
    var saha = [].slice.call(document.querySelectorAll('#raporSayfa button')).filter(function (b) { return /Saha modu/.test(b.textContent); })[0];
    if (!saha || document.getElementById('ekOcrDug')) return;
    var b = saha.cloneNode(false); b.id = 'ekOcrDug'; b.textContent = '📷 Ölçüm oku'; b.type = 'button';
    b.addEventListener('click', function (e) { e.preventDefault(); ocrEkrani(); });
    saha.parentNode.insertBefore(b, saha.nextSibling); isaretle();
  }
  new MutationObserver(function () { if (document.getElementById('raporSayfa') && !document.getElementById('ekOcrDug')) dugmeEkle(); }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---- Tesseract ---- */
  function scriptYukle(src) { return new Promise(function (ok, red) { if (window.Tesseract) return ok(); var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { red(new Error('OCR motoru yüklenemedi')); }; document.head.appendChild(s); }); }
  function isciAl(ilerle) {
    if (isciSoz) return isciSoz;
    isciSoz = scriptYukle(taban() + 'tesseract.min.js').then(function () {
      return window.Tesseract.createWorker('eng', 1, { workerPath: taban() + 'worker.min.js', corePath: taban(), langPath: taban(), gzip: true, logger: function (m) { if (ilerle && m && m.progress != null) ilerle(m.status, m.progress); } });
    }).then(function (w) { isci = w; return w.setParameters({ tessedit_char_whitelist: '0123456789.,-', tessedit_pageseg_mode: '7' }).then(function () { return w; }); });
    isciSoz.catch(function () { isciSoz = null; });
    return isciSoz;
  }

  /* ---- görüntü işleme ---- */
  function otsu(g) {
    var h = new Array(256).fill(0), i, N = g.length; for (i = 0; i < N; i++) h[g[i]]++;
    var top = 0; for (i = 0; i < 256; i++) top += i * h[i];
    var sB = 0, wB = 0, mx = 0, esik = 127; for (i = 0; i < 256; i++) { wB += h[i]; if (!wB) continue; var wF = N - wB; if (!wF) break; sB += i * h[i]; var mB = sB / wB, mF = (top - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > mx) { mx = v; esik = i; } }
    return esik;
  }
  function hazirla(kaynak, kx, ky, kw, kh, bulanik, ters) {
    var hedefH = 160, o = hedefH / kh, W = Math.max(40, Math.round(kw * o)), H = hedefH;
    var c = document.createElement('canvas'); c.width = W + 40; c.height = H + 40; var x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    if (bulanik) x.filter = 'blur(' + bulanik + 'px)';
    x.drawImage(kaynak, kx, ky, kw, kh, 20, 20, W, H); x.filter = 'none';
    var d = x.getImageData(20, 20, W, H), p = d.data, g = new Uint8Array(W * H), i;
    for (i = 0; i < g.length; i++) g[i] = (p[i * 4] * 0.299 + p[i * 4 + 1] * 0.587 + p[i * 4 + 2] * 0.114) | 0;
    var e = otsu(g), koyu = 0; for (i = 0; i < g.length; i++) if (g[i] < e) koyu++;
    var tersle = ters == null ? koyu > g.length / 2 : ters;   // arka plan koyuysa (LCD arka ışık / LED) çevir
    for (i = 0; i < g.length; i++) { var v = (g[i] < e) !== tersle ? 0 : 255; p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = v; p[i * 4 + 3] = 255; }
    x.putImageData(d, 20, 20); return c;
  }
  /* 7 segmentli göstergeler için ayrı çözücü: her rakamın 7 bölgesine bakar (Tesseract bu rakamlarda zayıf) */
  var SEG7 = { '1111110': '0', '0110000': '1', '1101101': '2', '1111001': '3', '0110011': '4', '1011011': '5', '1011111': '6', '1110000': '7', '1111111': '8', '1111011': '9', '0011111': '6', '1110011': '9', '1110010': '7' };
  function segOku(c) {
    var W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, x, y;
    function m(x, y) { return d[(y * W + x) * 4] < 128 ? 1 : 0; }
    var kol = []; for (x = 0; x < W; x++) { var s = 0; for (y = 0; y < H; y++) s += m(x, y); kol.push(s); }
    var gr = [], bas = -1; for (x = 0; x <= W; x++) { var v = x < W && kol[x] > 0; if (v && bas < 0) bas = x; if (!v && bas >= 0) { gr.push([bas, x - 1]); bas = -1; } }
    if (!gr.length || gr.length > 10) return '';
    gr = gr.map(function (g) { var y0 = H, y1 = -1; for (var xx = g[0]; xx <= g[1]; xx++) for (var yy = 0; yy < H; yy++) if (m(xx, yy)) { if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; } return { x0: g[0], x1: g[1], y0: y0, y1: y1, w: g[1] - g[0] + 1, h: y1 - y0 + 1 }; });
    var hMax = Math.max.apply(0, gr.map(function (g) { return g.h; })); if (hMax < 20) return '';
    var ana = gr.filter(function (g) { return g.h > hMax * 0.6; }), Y0 = Math.min.apply(0, ana.map(function (g) { return g.y0; })), Y1 = Math.max.apply(0, ana.map(function (g) { return g.y1; })), Hd = Y1 - Y0 + 1;
    var gW = Math.max.apply(0, ana.map(function (g) { return g.w; }));
    function oran(x0, x1, y0, y1) { var t = 0, n = 0; for (var yy = Math.round(y0); yy <= Math.round(y1); yy++) for (var xx = Math.round(x0); xx <= Math.round(x1); xx++) { n++; t += m(xx, yy); } return n ? t / n : 0; }
    var out = '';
    for (var i = 0; i < gr.length; i++) {
      var g = gr[i];
      if (g.h < Hd * 0.3) { if (g.y0 > Y0 + Hd * 0.6) { if (out && out.indexOf(',') < 0) out += ','; continue; } if (g.w > g.h * 1.5 && g.y0 > Y0 + Hd * 0.3) { if (!out) out = '-'; continue; } continue; }
      if (g.w < gW * 0.45) { out += '1'; continue; }
      var x0 = g.x1 - gW + 1 < g.x0 ? g.x0 : g.x0, ww = g.w, hh = Hd, yb = Y0, t = 0.16;
      var b = [oran(x0 + ww * .3, x0 + ww * .7, yb, yb + hh * t), oran(x0 + ww * (1 - t * 1.6), x0 + ww - 1, yb + hh * .2, yb + hh * .38), oran(x0 + ww * (1 - t * 1.6), x0 + ww - 1, yb + hh * .62, yb + hh * .8),
        oran(x0 + ww * .3, x0 + ww * .7, yb + hh * (1 - t), yb + hh - 1), oran(x0, x0 + ww * t * 1.6, yb + hh * .62, yb + hh * .8), oran(x0, x0 + ww * t * 1.6, yb + hh * .2, yb + hh * .38), oran(x0 + ww * .3, x0 + ww * .7, yb + hh * .42, yb + hh * .58)];
      if (b.some(function (v) { return v > 0.2 && v < 0.45; })) return '';   // bölgeler net dolu/boş değilse bu bir 7 segment gösterge değil
      var k = b.map(function (v) { return v >= 0.45 ? '1' : '0'; }).join(''), r = SEG7[k];
      if (!r) { var en = 9; Object.keys(SEG7).forEach(function (p) { var dd = 0; for (var j = 0; j < 7; j++) if (p[j] !== k[j]) dd++; if (dd < en) { en = dd; r = dd <= 1 ? SEG7[p] : r; } }); }
      if (!r) return '';
      out += r;
    }
    return /\d/.test(out) ? out.replace(/,$/, '') : '';
  }
  function sayilar(metin) {
    var L = [], m, re = /-?\d+(?:[.,]\d+)?/g; metin = String(metin || '').replace(/\s+/g, ' ');
    while ((m = re.exec(metin))) { var s = m[0].replace('.', ','); if (L.indexOf(s) < 0) L.push(s); }
    return L;
  }

  /* ---- ekran ---- */
  function ocrEkrani() {
    var hedef = sonHucre && document.body.contains(sonHucre) ? sonHucre : null;
    A.ekranAc('Fotoğraftan Ölçüm Oku', function (g) {
      g.appendChild(kart('Yazılacak hücre', [hedef ? el('p', { html: '<b>' + A.esc(hucreAdi(hedef) || 'Seçili hücre') + '</b>' + (hedef.value ? ' · şu anki değer: ' + A.esc(hedef.value) : '') }) : durumKutu('bilgi', 'Henüz hücre seçilmedi. Okunan değeri kopyalayıp istediğiniz yere yapıştırabilirsiniz; ya da geri dönüp önce hücreye dokunun.')]));
      var fi = el('input', { type: 'file', accept: 'image/*', capture: 'environment', style: 'display:none' });
      var sahne = el('div', { class: 'ek-ocr-sahne' }), cv = el('canvas'), kutu = el('div', { class: 'ek-ocr-kutu' }); sahne.appendChild(cv); sahne.appendChild(kutu); sahne.style.display = 'none';
      var durum = el('div'), aday = el('div', { class: 'ek-ocr-aday' }), elle = A.girdi('', { inputmode: 'decimal', placeholder: 'Okunan değer' });
      var resim = null, sec = null;
      var okuDug = dug('Seçili bölgeyi oku', oku, 'ana'); okuDug.disabled = true;
      g.appendChild(kart('1. Ölçü aletinin ekranını çekin', [el('p', { class: 'bh-not', text: 'Ekrana dik ve yakından, parlama olmadan çekin. Sonra fotoğraf üzerinde parmağınızla sayının çevresini seçin (yalnızca rakamlar; birim ve simgeler dışarıda kalsın).' }), fi, el('div', { class: 'bh-alt' }, [dug('📷 Fotoğraf çek / seç', function () { fi.click(); }, 'ana')]), sahne]));
      g.appendChild(kart('2. Oku ve hücreye yaz', [el('div', { class: 'bh-alt' }, [okuDug]), durum, aday, el('div', { class: 'bh-f' }, [A.alan('Değer (gerekirse düzeltin)', elle)]), el('div', { class: 'bh-alt' }, [dug(hedef ? 'Hücreye yaz' : 'Kopyala', function (e) { yazVeKapat(elle.value, e.currentTarget); }, 'ana')])]));
      g.appendChild(kart('Güvenilirlik', [el('p', { class: 'bh-not', text: 'Okuma telefonda, internetsiz yapılır. Net, düz çekilmiş LCD ekranlarda çoğunlukla doğru okur; 7 segmentli rakamlarda, parlamada ve eğik çekimde hata yapabilir (ör. 1↔7, 5↔6, ondalık noktayı kaçırma). Hücreye yazmadan önce değeri mutlaka göz ile kontrol edin. İlk kullanımda okuma motoru (~4 MB) yüklenir, sonra hızlı açılır.' })]));
      fi.addEventListener('change', function () {
        var file = fi.files[0]; if (!file) return; var u = URL.createObjectURL(file), im = new Image();
        im.onload = function () {
          var o = Math.min(1, 1600 / Math.max(im.width, im.height)); cv.width = Math.round(im.width * o); cv.height = Math.round(im.height * o);
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); resim = cv; sahne.style.display = '';
          sec = { x: cv.width * 0.15, y: cv.height * 0.35, w: cv.width * 0.7, h: cv.height * 0.3 }; kutuCiz(); okuDug.disabled = false; isciAl();
        };
        im.src = u;
      });
      function kutuCiz() { if (!sec) return; var r = cv.getBoundingClientRect(), o = r.width / cv.width; kutu.style.cssText = 'left:' + sec.x * o + 'px;top:' + sec.y * o + 'px;width:' + sec.w * o + 'px;height:' + sec.h * o + 'px'; }
      window.addEventListener('resize', kutuCiz);
      var bas = null;
      function nokta(e) { var r = cv.getBoundingClientRect(), o = cv.width / r.width; return { x: Math.max(0, Math.min(cv.width, (e.clientX - r.left) * o)), y: Math.max(0, Math.min(cv.height, (e.clientY - r.top) * o)) }; }
      sahne.addEventListener('pointerdown', function (e) { if (!resim) return; e.preventDefault(); sahne.setPointerCapture(e.pointerId); bas = nokta(e); });
      sahne.addEventListener('pointermove', function (e) { if (!bas) return; var p = nokta(e); sec = { x: Math.min(bas.x, p.x), y: Math.min(bas.y, p.y), w: Math.abs(p.x - bas.x), h: Math.abs(p.y - bas.y) }; kutuCiz(); });
      sahne.addEventListener('pointerup', function () { if (bas && sec && (sec.w < 12 || sec.h < 8)) sec = { x: 0, y: 0, w: cv.width, h: cv.height }; bas = null; kutuCiz(); });
      function oku() {
        if (!resim || !sec) return; okuDug.disabled = true; aday.innerHTML = ''; durum.innerHTML = ''; durum.appendChild(durumKutu('bilgi', 'Okuma motoru hazırlanıyor…'));
        isciAl(function (s, p) { durum.innerHTML = ''; durum.appendChild(durumKutu('bilgi', (/load|initializ/i.test(s) ? 'Motor yükleniyor' : 'Okunuyor') + ' %' + Math.round(p * 100))); }).then(function (w) {
          var vars = [hazirla(resim, sec.x, sec.y, sec.w, sec.h, 0), hazirla(resim, sec.x, sec.y, sec.w, sec.h, 2.2), hazirla(resim, sec.x, sec.y, sec.w, sec.h, 0, true)];
          var seg = vars.map(function (c) { try { return segOku(c); } catch (e) { return ''; } });
          return vars.reduce(function (p, c) { return p.then(function (L) { return w.recognize(c).then(function (r) { L.push({ t: r.data.text, g: r.data.confidence }); return L; }); }); }, Promise.resolve([])).then(function (L) { L.seg = seg; return L; });
        }).then(function (L) {
          var skor = {}; L.forEach(function (r) { sayilar(r.t).forEach(function (s) { skor[s] = (skor[s] || 0) + r.g + (s.indexOf(',') > 0 ? 5 : 0); }); });
          (L.seg || []).forEach(function (s, i) { if (s) skor[s] = (skor[s] || 0) + (i === 1 ? 150 : 110); });
          var S = Object.keys(skor).sort(function (a, b) { return skor[b] - skor[a]; }).slice(0, 6);
          durum.innerHTML = ''; okuDug.disabled = false;
          if (!S.length) { durum.appendChild(durumKutu('kotu', 'Sayı okunamadı. Seçimi yalnızca rakamları kapsayacak şekilde daraltın ya da daha net bir fotoğraf çekin. Değeri aşağıya elle de yazabilirsiniz.')); return; }
          elle.value = S[0];
          durum.appendChild(durumKutu('iyi', 'Okunan değer: ' + S[0] + (S.length > 1 ? ' — farklıysa aşağıdaki seçeneklerden birine dokunun.' : '')));
          S.forEach(function (s, i) { aday.appendChild(el('button', { type: 'button', class: 'ek-ocr-cip' + (i ? '' : ' ac'), text: s, on: { click: function () { elle.value = s; aday.querySelectorAll('.ek-ocr-cip').forEach(function (x) { x.classList.toggle('ac', x.textContent === s); }); } } })); });
        }).catch(function (e) { okuDug.disabled = false; durum.innerHTML = ''; durum.appendChild(durumKutu('kotu', 'Okuma yapılamadı: ' + (e && e.message || e) + '. Değeri elle yazabilirsiniz.')); });
      }
      function yazVeKapat(v, b) {
        v = String(v || '').trim(); if (!v) return;
        if (!hedef) { A.kopyala(v, b); return; }
        hedef.value = v; hedef.dispatchEvent(new Event('input', { bubbles: true })); hedef.dispatchEvent(new Event('change', { bubbles: true }));
        A.ekranKapat(); setTimeout(function () { try { hedef.scrollIntoView({ block: 'center' }); hedef.classList.add('ek-ocr-yazildi'); setTimeout(function () { hedef.classList.remove('ek-ocr-yazildi'); }, 1500); } catch (e) { } }, 250);
      }
    });
  }
  window.BeyEkOcr = { ocrEkrani: ocrEkrani, segOku: segOku, hazirla: hazirla, sayilar: sayilar, isciAl: isciAl };
})();
