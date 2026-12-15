/* BEY PROJE — Paratoner detay paftası DXF üretici (tarayıcı ve Node).
   Birim mm, ölçek 1:1. Kullanım: paratonerDxf(P, DXF) -> DXF metni
   DXF: @tarikjabiri/dxf modülü (DxfWriter, point3d, Units, ...). */
export function paratonerDxf(P, DXF) {
  const { DxfWriter, point3d, Units, LWPolylineFlags, TextHorizontalAlignment: HA, TextVerticalAlignment: VA } = DXF;
  const d = new DxfWriter();
  d.setUnits(Units.Millimeters);
  d.setVariable('$DWGCODEPAGE', { 3: 'ANSI_1254' });
  d.setVariable('$LTSCALE', { 40: 100 });
  const st = d.tables.addStyle('ARIAL'); st.fontFileName = 'arial.ttf';
  const sd = d.document && d.document.styleStandard; if (sd) sd.fontFileName = 'arial.ttf';
  d.addLType('KESIK', '__ __ __', [300, -150]);
  const KAT = { PARATONER: 1, INIS_ILETKENI: 3, TOPRAKLAMA: 6, OLCU: 4, YAZI: 7, TABLO: 8, CERCEVE: 5, YAPI: 8 };
  const LN = k => (P.katman && P.katman[k] && String(P.katman[k]).trim()) || k;
  const BN = k => (P.blok && P.blok[k] && String(P.blok[k]).trim()) || k;
  const eklendi = {};
  for (const k in KAT) { const ad = LN(k); if (!eklendi[ad]) { d.addLayer(ad, KAT[k], 'CONTINUOUS'); eklendi[ad] = 1; } }
  /* Model alanında parça detaylarını büyütmek için dönüşüm (5:1 seçeneği) */
  const TX = { ox: 0, oy: 0, k: 1 };
  const tx = x => TX.ox + (x - TX.ox) * TX.k, ty = y => TX.oy + (y - TX.oy) * TX.k;

  const p = (x, y) => point3d(x, y, 0);
  /* Çizim yardımcıları: hedef (model ya da blok) ve katman */
  function api(t, model) {
    const o = l => ({ layerName: LN(l) });
    const X_ = model ? tx : (x => x), Y_ = model ? ty : (y => y), K = () => (model ? TX.k : 1);
    return {
      L: (l, x1, y1, x2, y2, extra) => t.addLine(p(X_(x1), Y_(y1)), p(X_(x2), Y_(y2)), Object.assign(o(l), extra || {})),
      PL: (l, pts, closed) => t.addLWPolyline(pts.map(q => ({ point: { x: X_(q[0]), y: Y_(q[1]) } })), Object.assign(o(l), { flags: closed ? LWPolylineFlags.Closed : LWPolylineFlags.None })),
      R: (l, x, y, w, h) => t.addLWPolyline([[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(q => ({ point: { x: X_(q[0]), y: Y_(q[1]) } })), Object.assign(o(l), { flags: LWPolylineFlags.Closed })),
      C: (l, x, y, r) => t.addCircle(p(X_(x), Y_(y)), r * K(), o(l)),
      A: (l, x, y, r, a1, a2) => t.addArc(p(X_(x), Y_(y)), r * K(), a1, a2, o(l)),
      T: (l, x, y, h, s, al, rot) => {
        const op = o(l); if (rot) op.rotation = rot; const q = p(X_(x), Y_(y));
        if (al) { op.horizontalAlignment = al === 'c' ? HA.Center : al === 'r' ? HA.Right : HA.Left; op.verticalAlignment = VA.Baseline; op.secondAlignmentPoint = q; }
        const e = t.addText(q, h * K(), String(s), op); e.textStyle = 'ARIAL'; return e;
      },
      I: (b, l, x, y, sx, sy, rot) => t.addInsert(BN(b), p(X_(x), Y_(y)), Object.assign(o(l), { scaleFactor: { x: (sx || 1) * K(), y: (sy || sx || 1) * K(), z: 1 }, rotationAngle: rot || 0 }))
    };
  }
  const M = api(d, true);

  /* ---------------- Bloklar (birim boyutlu, ekleme noktası mantıklı yerde) */
  { // PARATONER_UCU: aktif paratoner başlığı, taban ortası (0,0), yükseklik ~620 mm
    const b = api(d.addBlock(BN('PARATONER_UCU'))), l = 'PARATONER';
    b.R(l, -45, 0, 90, 60);                       // bağlantı manşonu
    b.PL(l, [[-110, 60], [110, 60], [80, 330], [-80, 330]], true); // gövde
    b.PL(l, [[-80, 330], [80, 330], [40, 470], [-40, 470]], true); // üst gövde
    b.L(l, 0, 470, 0, 620); b.PL(l, [[-12, 600], [0, 640], [12, 600]], false); // uç
    b.L(l, -95, 200, 95, 200); b.L(l, -90, 240, 90, 240);
  }
  { // KROSE: iletken tutucu, iletken ekseni (0,0), yatay montaj, 60x40
    const b = api(d.addBlock(BN('KROSE'))), l = 'INIS_ILETKENI';
    b.R(l, -30, -20, 60, 40); b.A(l, 0, 0, 12, 0, 360); b.C(l, -20, 0, 4); b.C(l, 20, 0, 4);
  }
  { // KLEMENS: bağlantı/irtibat klemensi 60x60, 4 cıvata
    const b = api(d.addBlock(BN('KLEMENS'))), l = 'INIS_ILETKENI';
    b.R(l, -30, -30, 60, 60); for (const [x, y] of [[-18, -18], [18, -18], [18, 18], [-18, 18]]) { b.C(l, x, y, 6); b.C(l, x, y, 3); }
  }
  { // TEST_KUTUSU: test klemensi kutusu 100x70, alt orta (0,0)
    const b = api(d.addBlock(BN('TEST_KUTUSU'))), l = 'INIS_ILETKENI';
    b.R(l, -50, 0, 100, 140); b.R(l, -35, 35, 70, 70); b.C(l, 0, 55, 7); b.C(l, 0, 85, 7); b.L(l, -50, 125, 50, 125);
  }
  { // ELEKTROT: topraklama çubuğu, üst orta (0,0), 1000 mm boy (y ölçeği = L/1000), Ø20
    const b = api(d.addBlock(BN('ELEKTROT'))), l = 'TOPRAKLAMA';
    b.PL(l, [[-10, 0], [10, 0], [10, -960], [0, -1000], [-10, -960]], true);
  }
  { // ELEKTROT_PLAN: planda topraklama çubuğu sembolü
    const b = api(d.addBlock(BN('ELEKTROT_PLAN'))), l = 'TOPRAKLAMA';
    b.C(l, 0, 0, 150); b.L(l, -220, 0, 220, 0); b.L(l, 0, -220, 0, 220);
  }

  { // FRANKLIN_UCU: kafes üstü yakalama ucu, alt orta (0,0), 1000 mm (y ölçeği = boy/1000)
    const b = api(d.addBlock(BN('FRANKLIN_UCU'))), l = 'PARATONER';
    b.PL(l, [[-8, 0], [8, 0], [8, 940], [0, 1000], [-8, 940]], true); b.R(l, -30, 0, 60, 25);
  }
  { // CATI_TUTUCU: düz çatı beton bloklu iletken tutucu, alt orta (0,0)
    const b = api(d.addBlock(BN('CATI_TUTUCU'))), l = 'INIS_ILETKENI';
    b.PL(l, [[-80, 0], [80, 0], [55, 90], [-55, 90]], true); b.R(l, -12, 90, 24, 30); b.C(l, 0, 105, 6);
  }
  /* ---------------- Ortak yardımcılar */
  const BB = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  function genis(x0_, y0_) { const x = tx(x0_), y = ty(y0_); BB.x0 = Math.min(BB.x0, x); BB.y0 = Math.min(BB.y0, y); BB.x1 = Math.max(BB.x1, x); BB.y1 = Math.max(BB.y1, y); }
  function olcu(x1, y1, x2, y2, off, h, metin) { // hizalı ölçü: çizgiler + eğik çentik + yazı
    const dx = x2 - x1, dy = y2 - y1, Lg = Math.hypot(dx, dy) || 1, ux = dx / Lg, uy = dy / Lg, nx = -uy, ny = ux;
    const a = [x1 + nx * off, y1 + ny * off], b = [x2 + nx * off, y2 + ny * off], s = Math.sign(off) || 1;
    M.L('OLCU', x1 + nx * s * h * 0.3, y1 + ny * s * h * 0.3, a[0] + nx * s * h * 0.6, a[1] + ny * s * h * 0.6);
    M.L('OLCU', x2 + nx * s * h * 0.3, y2 + ny * s * h * 0.3, b[0] + nx * s * h * 0.6, b[1] + ny * s * h * 0.6);
    M.L('OLCU', a[0], a[1], b[0], b[1]);
    for (const q of [a, b]) M.L('OLCU', q[0] - (ux + nx) * h * 0.35, q[1] - (uy + ny) * h * 0.35, q[0] + (ux + nx) * h * 0.35, q[1] + (uy + ny) * h * 0.35);
    const ang = Math.atan2(dy, dx) * 180 / Math.PI, rot = ang > 90.01 || ang < -89.99 ? ang + 180 : ang;
    M.T('OLCU', (a[0] + b[0]) / 2 + nx * s * h * 0.5, (a[1] + b[1]) / 2 + ny * s * h * 0.5, h, metin || Math.round(Lg) + '', 'c', rot);
  }
  function etiket(x, y, tx, ty, h, satirlar) { // kılavuz çizgili açıklama
    const sag = tx >= x, w = Math.max(...satirlar.map(s => s.length)) * h * 0.62;
    M.L('YAZI', x, y, tx, ty); M.L('YAZI', tx, ty, sag ? tx + w : tx - w, ty);
    M.C('YAZI', x, y, h * 0.15);
    satirlar.forEach((s, i) => M.T('YAZI', sag ? tx + h * 0.2 : tx - w + h * 0.2, ty + h * 0.35 - i * h * 1.45 - (i ? h * 0.25 : 0), i ? h * 0.8 : h, s));
  }
  function cerceve(x0, y0, x1, y1, baslik, alt, hT) {
    M.R('CERCEVE', x0, y0, x1 - x0, y1 - y0);
    M.T('YAZI', (x0 + x1) / 2, y0 - hT * 1.8, hT, baslik, 'c');
    M.L('YAZI', (x0 + x1) / 2 - baslik.length * hT * 0.33, y0 - hT * 2.1, (x0 + x1) / 2 + baslik.length * hT * 0.33, y0 - hT * 2.1);
    if (alt) M.T('YAZI', (x0 + x1) / 2, y0 - hT * 3.3, hT * 0.55, alt, 'c');
    genis(x0, y0 - hT * 3.6); genis(x1, y1);
  }
  const f0 = x => Math.round(x).toLocaleString('tr-TR');
  const f1 = x => (Math.round(x * 10) / 10).toLocaleString('tr-TR');
  const ROM = ['I+', 'I', 'II', 'III', 'IV'];
  const sev = P.sevText || (P.seviye === 0 ? 'I + ek önlem' : ROM[P.seviye]);

  /* =================================================================
     DETAY 1 — PARATONER TESİSATI PRENSİP MONTAJ ŞEMASI (kesit, 1:1)
     ================================================================= */
  let X = 0;
  function eseD1() {
    const H = P.binaH, hm = P.direkH, dep = P.elektrotDerinlik, Le = P.elektrotBoy, a = P.elektrotAralik, n = P.elektrotSayisi;
    const G = dep + Le + 2500;                 // zemin kotu (çizimde)
    const bx = X + Math.max(3000, 1500 + (n - 1) * a + 2500); // yapı dış duvarı
    const Bw = 9000, roof = G + H, mx = bx + 3000;
    const hT = 220;
    // yapı
    M.PL('YAPI', [[bx, G], [bx, roof + 900], [bx + 250, roof + 900], [bx + 250, roof], [bx + Bw, roof]], false);
    M.L('YAPI', bx + 250, roof - 250, bx + Bw, roof - 250);
    M.L('YAPI', bx + 250, roof - 250, bx + 250, G);
    for (let k = 1; k * 3000 < H; k++) M.L('YAPI', bx + 250, G + k * 3000, bx + Bw, G + k * 3000); // kat döşemeleri
    M.L('YAPI', bx - 1500 - (n - 1) * a - 2500, G, bx + Bw, G);             // zemin
    for (let x = bx - 1500 - (n - 1) * a - 2400; x < bx + Bw; x += 600) M.L('YAPI', x, G, x - 250, G - 250);
    M.T('YAZI', bx + Bw / 2, G + H / 2, hT * 1.2, 'BİNA', 'c'); M.T('YAZI', bx + Bw - 300, G - 700, hT, 'TEMEL', 'r');
    // direk
    M.R('PARATONER', mx - 44, roof, 88, hm);
    M.I('PARATONER_UCU', 'PARATONER', mx, roof + hm);
    M.I('KLEMENS', 'INIS_ILETKENI', mx, roof + hm - 250, 0.8);
    for (let y = roof + 600; y < roof + hm - 400; y += P.kroseAralik) M.I('KROSE', 'INIS_ILETKENI', mx + 75, y);
    M.R('PARATONER', mx - 90, roof, 180, 20);
    // iniş iletkeni
    const xi = bx - 80, yTk = G + P.boruBoy + P.testUst;
    M.PL('INIS_ILETKENI', [[mx + 75, roof + hm - 250], [mx + 75, roof + 20], [xi, roof + 20], [xi, roof + 900], [xi, G - dep], [bx - 1500, G - dep]], false);
    for (let x = mx - P.kroseAralik; x > bx + 300; x -= P.kroseAralik) M.I('KROSE', 'INIS_ILETKENI', x, roof + 20);
    let kc = 0; for (let y = roof + 900 - P.kroseAralik; y > yTk + 300; y -= P.kroseAralik) { M.I('KROSE', 'INIS_ILETKENI', xi, y, 1, 1, 90); kc++; }
    // muhafaza borusu ve test klemensi
    M.R('INIS_ILETKENI', xi - 25, G, 50, P.boruBoy);
    M.I('TEST_KUTUSU', 'INIS_ILETKENI', xi, yTk);
    if (P.sayac) { M.R('INIS_ILETKENI', xi - 120, yTk + 600, 240, 300); M.T('YAZI', xi, yTk + 700, 90, 'SAYAÇ', 'c'); }
    // topraklama
    for (let i = 0; i < n; i++) {
      const ex = bx - 1500 - i * a;
      M.I('ELEKTROT', 'TOPRAKLAMA', ex, G - dep, 1, Le / 1000);
      M.I('KLEMENS', 'TOPRAKLAMA', ex, G - dep, 1.2);
    }
    if (n > 1) M.L('TOPRAKLAMA', bx - 1500, G - dep, bx - 1500 - (n - 1) * a, G - dep);
    // ölçüler
    olcu(bx + Bw, G, bx + Bw, roof, -900, hT, 'H = ' + f0(H) + ' mm');
    olcu(mx - 44, roof, mx - 44, roof + hm, 900, hT, 'h = ' + f0(hm) + ' mm');
    olcu(xi - 25, G, xi - 25, G + P.boruBoy, 700, 160, f0(P.boruBoy));
    olcu(xi, G + P.boruBoy, xi, yTk, -700, 120, f0(P.testUst));
    olcu(bx - 1500, G, bx - 1500, G - dep, -600, 140, f0(dep));
    olcu(bx - 1500 - (n - 1) * a, G - dep, bx - 1500 - (n - 1) * a, G - dep - Le, -600, 160, 'L = ' + f0(Le));
    if (n > 1) olcu(bx - 1500 - a, G - dep - Le, bx - 1500, G - dep - Le, -900, 160, f0(a));
    olcu(xi, roof + 900 - P.kroseAralik, xi, roof + 900 - 2 * P.kroseAralik, 900, 130, f0(P.kroseAralik));
    // açıklamalar
    const ex0 = mx + 1800;
    etiket(mx + 110, roof + hm + 300, ex0, roof + hm + 900, hT, ['AKTİF PARATONER', P.model + ', ΔT = ' + P.dT + ' µs']);
    etiket(mx + 44, roof + hm * 0.55, ex0, roof + hm * 0.55, hT, ['ÇATI DİREĞİ', P.direkCap + ' galvanizli, h = ' + f1(hm / 1000) + ' m']);
    etiket(mx + 100, roof + 600 + P.kroseAralik, ex0, roof + hm * 0.25, hT, ['DİREK İNDİRME KROŞESİ', 'aralık ' + f0(P.kroseAralik) + ' mm']);
    etiket(xi, G + H * 0.62, xi - 2200, G + H * 0.66, hT, ['İNDİRME NAKİLİ', P.iletken, P.inisSayisi + ' iniş']);
    etiket(xi, G + H * 0.4, xi - 2200, G + H * 0.42, hT, ['TESBİT KROŞESİ', 'düşey aralık ' + f0(P.kroseAralik) + ' mm']);
    etiket(xi + 50, yTk + 70, xi - 2200, yTk + 1100, hT, ['TEST KLEMENSİ', 'zeminden ' + f0(yTk - G) + ' mm']);
    etiket(xi + 25, G + P.boruBoy * 0.4, xi - 2200, G + 600, hT, ['MUHAFAZA BORUSU', P.boruCap + ' galvanizli, ' + f0(P.boruBoy) + ' mm']);
    etiket(bx - 1500, G - dep - Le * 0.5, bx + 500, G - dep - Le * 0.35, hT, ['TOPRAK ELEKTRODU', 'Ø20 som bakır, L = ' + f0(Le) + ' mm', n + ' adet, aralık ' + f0(a) + ' mm (' + P.topraklamaTip + ')', 'Hedef R ≤ ' + f1(P.hedefR) + ' Ω' + (P.olculenR ? ' · ölçülen ' + f1(P.olculenR) + ' Ω' : '')]);
    // Şartname notları (ÇŞB Elektrik Tesisatı Genel Teknik Şartnamesi Bölüm 7)
    const nx = bx + Bw + 2500, ny = roof - 200, nh = 170;
    const NOT = ['NOTLAR (ÇŞB Elk. Tes. Genel Teknik Şartnamesi Bölüm 7)',
      '1. Aktif paratoner, korunan bölgenin en yüksek noktasından en az 1,5 m yukarıda',
      '   olacak; Rp, uç noktasının 6 m altındaki değere göre alınmıştır (Rp = ' + f1(P.Rp) + ' m).',
      '2. Direk ' + P.direkCap + ' galvanizli borudur; 6 m\'den uzun direk 3 noktadan sabitlenir.',
      '3. İniş: ' + P.iletken + '. Yapı 28 m\'den yüksekse veya yatay iletken düşeyden',
      '   uzunsa iki iniş yapılır; iki inişte her biri 1×50 mm² olur.',
      '4. İletken tespit aralıkları (Tablo-3): yatay yüzeyde 1000 mm, düşey 1000 mm,',
      '   20 m üstü 750 mm, 25 m üstü 500 mm. Bu projede ' + f0(P.kroseAralik) + ' mm.',
      '5. İniş iletkeni zeminden ' + f0(Math.max(2000, P.boruBoy)) + ' mm yüksekliğe kadar koruyucu boru içinde.',
      '6. Test klemensi koruyucu borunun 200–300 mm üstünde, plastik kapaklı ve dış',
      '   ortama dayanıklıdır; yıllık ölçümde iletken buradan ayrılır, kaldırılamaz.',
      '7. Topraklama A tipidir; direnç en fazla 10 Ω (hedef ' + f1(P.hedefR) + ' Ω). Sağlanamazsa',
      '   ilave kazayağı eklenir. Tesiste B tipi varsa ikisi birbirine bağlanır.',
      '8. Çatıdaki baca, anten, klima gibi metal aksam eşpotansiyel bağlanır.',
      '9. Ana dağıtım panosunda B veya C sınıfı dalga bastırıcı kullanılır.',
      '10. Bakım yılda bir yapılır; topraklama direnci ölçülüp kayda geçirilir.'];
    NOT.forEach((s, i) => M.T('YAZI', nx, ny - i * nh * 1.6, i ? nh : nh * 1.2, s));
    const x0 = X, x1 = Math.max(bx + Bw + 1500, ex0 + 6000, nx + 10500), y0 = 0, y1 = roof + hm + 2000;
    cerceve(x0, y0, x1, y1, 'PARATONER TESİSATI PRENSİP MONTAJ ŞEMASI', 'Ölçek 1:1 (mm) · Koruma seviyesi ' + sev + ' · Rp = ' + f1(P.Rp) + ' m', 450);
    X = x1 + 4000;
  }

  /* =================================================================
     DETAY 2 — MONTAJ ELEMANLARI DETAYLARI (gerçek ölçü, mm)
     ================================================================= */
  const OLC = P.parcaOlcek === 5 ? 5 : 1, olcYazi = OLC === 5 ? 'Ölçek 5:1 (gerçek ölçüler mm)' : 'Ölçek 1:1 (mm)';
  function montajElemanlari() {
    const hT = 18, ox = X, oy = 300;
    TX.ox = ox; TX.oy = 0; TX.k = OLC;
    let x = ox + 150, y = oy + 700;
    if (P.yontem === 'ese' || !P.yontem) {
    // a) Direk indirme kroşesi (plan + açılım)
    M.R('INIS_ILETKENI', x, y, 245, 60); M.C('INIS_ILETKENI', x + 20, y + 30, 5); M.C('INIS_ILETKENI', x + 225, y + 30, 5);
    M.L('INIS_ILETKENI', x + 60, y, x + 60, y + 60); M.L('INIS_ILETKENI', x + 193, y, x + 193, y + 60);
    olcu(x, y + 60, x + 60, y + 60, 40, hT, '60'); olcu(x + 60, y + 60, x + 193, y + 60, 40, hT, '133'); olcu(x + 193, y + 60, x + 245, y + 60, 40, hT, '52');
    M.A('INIS_ILETKENI', x + 122, y - 90, 50, 0, 180); M.L('INIS_ILETKENI', x + 40, y - 90, x + 72, y - 90); M.L('INIS_ILETKENI', x + 172, y - 90, x + 204, y - 90);
    M.T('YAZI', x + 122, y - 150, hT * 1.2, 'DİREK İNDİRME KROŞESİ', 'c');
    // b) Direk tespit kelepçesi (direğe göre)
    const dR = P.direkCapMm / 2 + 2; x = ox + 650; y = oy + 650;
    M.A('PARATONER', x, y, dR, 0, 180); M.A('PARATONER', x, y, dR + 3, 0, 180);
    M.L('PARATONER', x - dR - 60, y, x - dR, y); M.L('PARATONER', x + dR, y, x + dR + 60, y);
    M.R('PARATONER', x - dR - 60, y - 6, 60, 6); M.R('PARATONER', x + dR, y - 6, 60, 6);
    M.C('PARATONER', x - dR - 30, y - 3, 5); M.C('PARATONER', x + dR + 30, y - 3, 5); M.C('PARATONER', x, y, P.direkCapMm / 2);
    olcu(x - P.direkCapMm / 2, y - 40, x + P.direkCapMm / 2, y - 40, -20, hT, 'Ø' + f1(P.direkCapMm));
    M.T('YAZI', x, y - 150, hT * 1.2, 'DİREK TESPİT KELEPÇESİ (' + P.direkCap + ')', 'c'); M.T('YAZI', x, y - 180, hT * 0.8, 'sac kalınlığı 2 mm', 'c');
    } else {
      x = ox + 330; y = oy + 650;
      M.I('CATI_TUTUCU', 'INIS_ILETKENI', x, y, 1.5); M.L('INIS_ILETKENI', x - 250, y + 157, x + 250, y + 157);
      olcu(x - 120, y, x + 120, y, -30, hT, '240'); M.T('YAZI', x, y - 110, hT * 1.2, 'ÇATI İLETKEN TUTUCUSU (beton bloklu)', 'c'); M.T('YAZI', x, y - 140, hT * 0.8, 'yatay yüzeyde aralık 1000 mm', 'c');
      x = ox + 800; y = oy + 600;
      M.L('INIS_ILETKENI', x - 200, y, x + 200, y); M.L('INIS_ILETKENI', x, y - 200, x, y + 200); M.I('KLEMENS', 'INIS_ILETKENI', x, y, 2);
      M.T('YAZI', x, y - 260, hT * 1.2, 'ÇAPRAZ BAĞLANTI KLEMENSİ', 'c'); M.T('YAZI', x, y - 290, hT * 0.8, 'kafes düğüm noktaları', 'c');
    }
    // c) Duvar kroşesi (iletken tutucu)
    x = ox + 200; y = oy + 250;
    M.I('KROSE', 'INIS_ILETKENI', x, y, 2, 2);
    olcu(x - 60, y - 40, x + 60, y - 40, -25, hT, '120');
    M.T('YAZI', x, y - 120, hT * 1.2, 'TESBİT KROŞESİ', 'c'); M.T('YAZI', x, y - 150, hT * 0.8, 'aralık ' + f0(P.kroseAralik) + ' mm', 'c');
    // d) Test klemensi
    x = ox + 480; y = oy + 120;
    M.I('TEST_KUTUSU', 'INIS_ILETKENI', x, y, 1.4);
    M.L('INIS_ILETKENI', x, y + 196, x, y + 290); M.L('INIS_ILETKENI', x, y, x, y - 60);
    olcu(x - 70, y, x + 70, y, -30, hT, '140'); olcu(x + 70, y, x + 70, y + 196, 40, hT, '196');
    M.T('YAZI', x, y - 120, hT * 1.2, 'TEST KLEMENSİ', 'c'); M.T('YAZI', x, y - 150, hT * 0.8, 'koruyucu borunun ' + f0(P.testUst) + ' mm üstü', 'c');
    // e) Elektrot – iletken bağlantısı
    x = ox + 920; y = oy + 300;
    M.R('TOPRAKLAMA', x - 10, y - 220, 20, 420);
    M.I('KLEMENS', 'TOPRAKLAMA', x, y, 2);
    M.L('INIS_ILETKENI', x - 250, y + 12, x + 60, y + 12); M.L('INIS_ILETKENI', x - 250, y - 12, x + 60, y - 12);
    olcu(x - 60, y + 60, x + 60, y + 60, 30, hT, '120');
    M.T('YAZI', x, y - 290, hT * 1.2, 'ELEKTROT – İLETKEN BAĞLANTISI', 'c'); M.T('YAZI', x, y - 320, hT * 0.8, P.iletken + ' / Ø20 elektrot', 'c');
    cerceve(ox, oy - 450, ox + 1150, oy + 900, 'MONTAJ ELEMANLARI DETAYLARI', olcYazi, 45);
    TX.k = 1; X = ox + 1150 * OLC + 4000;
  }

  /* =================================================================
     DETAY 3 — AKTİF PARATONER MONTAJI PRENSİP ŞEMASI (+ hesap tabloları)
     ================================================================= */
  function eseD3() {
    const ox = X, hm = P.direkH, hT = 160, base = 2500, mx = ox + 2500;
    // çatı ve parapet
    M.L('YAPI', ox + 500, base, ox + 5200, base); M.L('YAPI', ox + 500, base - 250, ox + 5200, base - 250);
    M.PL('YAPI', [[mx - 400, base], [mx - 400, base + 900], [mx - 150, base + 900], [mx - 150, base]], false);
    for (let x = ox + 520; x < ox + 5200; x += 400) M.L('YAPI', x, base - 250, x + 200, base);
    // direk: alt 3", üst 2 1/2" (redüksiyon)
    const h1 = hm * 0.55;
    M.R('PARATONER', mx - 44, base, 88, h1); M.R('PARATONER', mx - 37, base + h1 + 60, 74, hm - h1 - 60);
    M.PL('PARATONER', [[mx - 44, base + h1], [mx + 44, base + h1], [mx + 37, base + h1 + 60], [mx - 37, base + h1 + 60]], true);
    M.R('PARATONER', mx - 110, base + hm, 220, 25);                        // ünite tabliyesi
    M.I('PARATONER_UCU', 'PARATONER', mx, base + hm + 25);
    // tespit kelepçeleri parapete
    for (const yy of [base + 200, base + 750]) { M.R('PARATONER', mx - 150, yy - 20, 110, 40); M.C('PARATONER', mx - 120, yy, 8); }
    // iniş
    M.I('KLEMENS', 'INIS_ILETKENI', mx + 75, base + hm - 200, 0.8);
    M.PL('INIS_ILETKENI', [[mx + 75, base + hm - 200], [mx + 75, base], [ox + 700, base], [ox + 700, base - 1600]], false);
    for (let y = base + 600; y < base + hm - 300; y += P.kroseAralik) M.I('KROSE', 'INIS_ILETKENI', mx + 75, y);
    // kesme işareti
    M.PL('YAPI', [[ox + 500, base - 1700], [ox + 650, base - 1650], [ox + 750, base - 1750], [ox + 900, base - 1700]], false);
    olcu(mx + 44, base, mx + 44, base + hm, 800, hT, 'h = ' + f0(hm) + ' mm');
    olcu(mx - 110, base + hm, mx + 110, base + hm, -300, 90, '220');
    const tx = mx + 1300;
    etiket(mx + 100, base + hm + 400, tx, base + hm + 700, hT, ['AKTİF PARATONER ÜNİTESİ', P.model, 'ΔT = ' + P.dT + ' µs · Rp = ' + f1(P.Rp) + ' m']);
    etiket(mx + 110, base + hm + 12, tx, base + hm - 300, hT, ['ÜNİTE TABLİYESİ']);
    etiket(mx + 40, base + h1 + 30, tx, base + h1 + 200, hT, ['REDÜKSİYON', P.direkCap + ' → 2 1/2"']);
    etiket(mx + 44, base + h1 * 0.6, tx, base + h1 * 0.6, hT, ['ÇATI DİREĞİ ' + P.direkCap, 'galvanizli, h = ' + f1(hm / 1000) + ' m']);
    etiket(mx + 100, base + 600 + P.kroseAralik, tx, base + h1 * 0.3, hT, ['DİREK İNDİRME KROŞESİ', 'aralık ' + f0(P.kroseAralik) + ' mm']);
    etiket(mx - 120, base + 750, ox + 600, base + 1700, hT, ['DİREK TESPİT KROŞESİ', '2 adet']);
    etiket(ox + 700, base - 900, ox + 1500, base - 1300, hT, ['İNİŞ İLETKENİ', P.iletken]);
    // Rp yarıçap göstergesi (ölçeksiz)
    M.L('PARATONER', mx, base + hm + 650, mx - 2000, base + hm + 650); M.T('PARATONER', mx - 1000, base + hm + 750, 130, 'Rp = ' + f1(P.Rp) + ' m (ölçeksiz)', 'c');
    // Tablo: hesap özeti
    const tbx = ox + 6600, tby = base + hm + 900, rh = 260, w1 = 2600, w2 = 2600;
    const satir = [['HESAP ÖZETİ', ''], ['Koruma seviyesi', sev], ['Hesap esası', P.esas], ['Paratoner modeli', P.model], ['ΔT', P.dT + ' µs'], ['Uç yüksekliği h', f1(hm / 1000) + ' m'], ['D (ilerleme adımı)', f0(P.D) + ' m'], ['Koruma yarıçapı Rp', f1(P.Rp) + ' m'], ['İniş sayısı', String(P.inisSayisi)], ['İniş iletkeni', P.iletken], ['Kroşe aralığı', f0(P.kroseAralik) + ' mm'], ['Test klemensi', 'zeminden ' + f0(P.boruBoy + P.testUst) + ' mm'], ['Topraklama', P.topraklamaTip], ['Elektrot', P.elektrotSayisi + ' × Ø20 × ' + f0(P.elektrotBoy) + ' mm, aralık ' + f0(P.elektrotAralik) + ' mm'], ['Hedef direnç', '≤ ' + f1(P.hedefR) + ' Ω'], ['Ölçülen direnç', P.olculenR ? f1(P.olculenR) + ' Ω' : '—'], ['Yıldırım sayacı', P.sayac ? 'var' : 'yok']];
    satir.forEach((r, i) => {
      const yy = tby - i * rh; M.R('TABLO', tbx, yy - rh, w1 + w2, rh); M.L('TABLO', tbx + w1, yy - rh, tbx + w1, yy);
      M.T('TABLO', tbx + 60, yy - rh + 80, i ? 110 : 140, r[0]); M.T('TABLO', tbx + w1 + 60, yy - rh + 80, 110, r[1]);
    });
    // Tablo: Rp – h (seçilen ΔT, dört seviye)
    const hs = [2, 4, 5, 6, 8, 10, 20, 30, 60], Ds = P.Dler, y2 = tby - satir.length * rh - 500, cw = 1040;
    M.R('TABLO', tbx, y2 - rh, w1 + w2, rh); M.T('TABLO', tbx + 60, y2 - rh + 80, 140, 'Rp (m) — ΔT = ' + P.dT + ' µs (' + P.esas + ')');
    const bas = ['h (m)'].concat(Ds.map((D, i) => 'Sev. ' + ROM[i + 1] + ' (D ' + D + ')'));
    [bas].concat(hs.map(h => [String(h)].concat(Ds.map(D => f0(P.rpF(h, D, P.dT)))))).forEach((r, i) => {
      const yy = y2 - rh - i * rh;
      r.forEach((c, j) => { M.R('TABLO', tbx + j * cw, yy - rh, cw, rh); M.T('TABLO', tbx + j * cw + cw / 2, yy - rh + 80, 100, c, 'c'); });
    });
    const x1 = tbx + w1 + w2 + 600;
    cerceve(ox, 0, x1, Math.max(tby + 600, base + hm + 1800), 'AKTİF PARATONER MONTAJI PRENSİP ŞEMASI', 'Ölçek 1:1 (mm) · ' + P.esas, 380);
    X = x1 + 4000;
  }

  /* =================================================================
     DETAY 4 — AKSESUAR VE BAĞLANTI DETAYLARI (+ kazayağı planı)
     ================================================================= */
  function eseD4() {
    const ox = X, hT = 18, oy = 400;
    TX.ox = ox; TX.oy = oy; TX.k = OLC;
    // a) elektrot başlığı
    let x = ox + 250, y = oy + 900;
    M.R('TOPRAKLAMA', x - 10, y - 300, 20, 300); M.R('TOPRAKLAMA', x - 45, y - 60, 90, 90); M.C('TOPRAKLAMA', x - 25, y - 15, 7); M.C('TOPRAKLAMA', x + 25, y - 15, 7);
    M.L('INIS_ILETKENI', x - 45, y, x - 220, y); M.L('INIS_ILETKENI', x - 45, y - 25, x - 220, y - 25);
    olcu(x - 45, y + 30, x + 45, y + 30, 25, hT, '90');
    M.T('YAZI', x, y - 360, hT * 1.2, 'ELEKTROD BAŞLIĞI', 'c'); M.T('YAZI', x, y - 390, hT * 0.8, P.iletken, 'c');
    // b) elektrot + şerit bağlantısı
    x = ox + 650; y = oy + 750;
    M.I('KLEMENS', 'TOPRAKLAMA', x, y, 2); M.R('TOPRAKLAMA', x - 10, y - 250, 20, 500);
    M.R('INIS_ILETKENI', x - 300, y - 12, 600, 24);
    M.T('YAZI', x, y - 320, hT * 1.2, 'ELEKTROT VE ŞERİT BAĞLANTISI', 'c'); M.T('YAZI', x, y - 350, hT * 0.8, '25×3 mm som bakır şerit', 'c');
    // c) akım tutucu / redüksiyon / tabliye
    x = ox + 1100; y = oy + 650;
    M.R('PARATONER', x - 110, y, 220, 25); M.PL('PARATONER', [[x - 44, y - 60], [x + 44, y - 60], [x + 37, y], [x - 37, y]], true); M.R('PARATONER', x - 44, y - 300, 88, 240);
    M.R('PARATONER', x - 45, y + 25, 90, 60); M.L('INIS_ILETKENI', x + 45, y + 55, x + 200, y + 55);
    M.T('YAZI', x + 130, y + 75, hT, 'AKIM TUTUCU'); M.T('YAZI', x + 130, y - 30, hT, 'REDÜKSİYON'); M.T('YAZI', x + 130, y + 5, hT, 'TABLİYE');
    M.T('YAZI', x, y - 360, hT * 1.2, 'BAŞLIK BAĞLANTISI', 'c');
    if (OLC !== 1) M.T('YAZI', ox + 650, oy + 1150, hT * 1.1, 'PARÇALAR ' + olcYazi.toUpperCase(), 'c');
    TX.k = 1;
    // d) kazayağı topraklama planı (gerçek ölçü)
    const n = P.elektrotSayisi, a = P.elektrotAralik, cx = ox + 1300 * OLC + 1900, cy = oy + 200;
    M.R('YAPI', cx - 1500, cy - 600, 1500, 3000); M.T('YAZI', cx - 750, cy + 900, 120, 'BİNA', 'c');
    M.C('PARATONER', cx - 600, cy + 400, 60); M.T('YAZI', cx - 600, cy + 520, 70, 'İNİŞ', 'c');
    // ilk elektrot binaya 1 m; diğerleri ilk elektrottan yelpaze (kazayağı)
    const p0 = [cx + 1000, cy + 400];
    M.L('INIS_ILETKENI', cx - 600, cy + 400, p0[0], p0[1]);
    const kol = []; for (let i = 1; i < n; i++) { const ang = (n === 2 ? 0 : -40 + 80 * (i - 1) / (n - 2)) * Math.PI / 180; kol.push([p0[0] + a * Math.cos(ang), p0[1] + a * Math.sin(ang)]); }
    const ky = kol.map(q => q[1]).concat([p0[1]]), kyMin = Math.min(...ky), kyMax = Math.max(...ky), kxMax = Math.max(p0[0], ...kol.map(q => q[0]));
    M.I('ELEKTROT_PLAN', 'TOPRAKLAMA', p0[0], p0[1]);
    kol.forEach(q => { M.L('TOPRAKLAMA', p0[0], p0[1], q[0], q[1]); M.I('ELEKTROT_PLAN', 'TOPRAKLAMA', q[0], q[1]); });
    if (kol[0]) olcu(p0[0], p0[1], kol[0][0], kol[0][1], -300, 110, f0(a));
    olcu(cx, cy + 400, p0[0], p0[1], 300, 110, '1000');
    const ty0 = Math.min(cy - 900, kyMin - 700);
    M.T('YAZI', cx - 1500, ty0, 120, 'KAZAYAĞI TOPRAKLAMA PLANI — ' + n + ' elektrot', 'l');
    M.T('YAZI', cx - 1500, ty0 - 200, 100, 'Hedef R ≤ ' + f1(P.hedefR) + ' Ω' + (P.olculenR ? ' · ölçülen ' + f1(P.olculenR) + ' Ω' : ''), 'l');
    M.T('YAZI', cx - 1500, ty0 - 380, 80, 'Direnç sağlanamazsa ilave kazayağı eklenir; elektrotlar arası en az 2 × L.', 'l');
    const x1 = Math.max(kxMax + 800, ox + 1500);
    cerceve(ox, Math.min(oy - 600 * OLC, ty0 - 700), x1, Math.max(oy + 1300 * OLC, kyMax + 700, cy + 2700), 'AKSESUAR VE BAĞLANTI DETAYLARI', OLC === 5 ? 'Parçalar 5:1, kazayağı planı 1:1 (mm)' : 'Ölçek 1:1 (mm)', 250);
    X = x1 + 4000;
  }

  /* =================================================================
     FARADAY / FRANKLIN — 1: ÇATI YAKALAMA SİSTEMİ PLANI (1:1 mm)
     ================================================================= */
  function farD1() {
    const G = P.plan, ox = X + 3000, oy = 3000, hT = 300;
    const X_ = x => ox + x, Y_ = y => oy + y;
    M.PL('YAPI', G.pts.map(q => [X_(q[0]), Y_(q[1])]), true);
    G.cizgiler.forEach(c => M.L('INIS_ILETKENI', X_(c[0]), Y_(c[1]), X_(c[2]), Y_(c[3])));
    G.uclar.forEach(u => { M.C('PARATONER', X_(u[0]), Y_(u[1]), 120); if (G.ucR) M.C('PARATONER', X_(u[0]), Y_(u[1]), G.ucR); });
    G.inisler.forEach((q, i) => { M.R('INIS_ILETKENI', X_(q[0]) - 200, Y_(q[1]) - 200, 400, 400); M.T('YAZI', X_(q[0]) + 350, Y_(q[1]) + 350, 220, 'İ-' + (i + 1)); });
    const xs = G.pts.map(q => q[0]), ys = G.pts.map(q => q[1]), W0 = Math.max(...xs), H0 = Math.max(...ys);
    olcu(X_(0), Y_(0), X_(W0), Y_(0), -1500, hT, f0(W0));
    olcu(X_(0), Y_(0), X_(0), Y_(H0), 1500, hT, f0(H0));
    if (G.goz) olcu(X_(G.goz[0]), Y_(H0), X_(G.goz[0] + G.goz[1]), Y_(H0), 1200, hT * 0.8, 'göz ' + f0(G.goz[1]));
    const lx = X_(W0) + 2500, ly = Y_(H0);
    const LEJ = P.yontem === 'far'
      ? ['KAFES SİSTEMİ — Sınıf ' + sev, 'Kafes gözü en fazla ' + G.gozMetin + ' (ÇŞB Tablo-2)', 'Kafes iletkeni: ' + P.iletken, 'Franklin ucu: Ø16 mm, ' + f0(P.ucBoy) + ' mm, aralık ' + f0(P.ucAralik) + ' mm', 'İniş sayısı: ' + P.inisSayisi + ' (aralık en fazla ' + f0(P.inisAralik) + ' mm)', 'Çatı iletkeni toplam ≈ ' + f0(P.catiIletkenM) + ' m']
      : ['FRANKLİN ÇUBUKLARI — Sınıf ' + sev, 'Çubuk: Ø16 mm, h = ' + f0(P.ucBoy) + ' mm', 'Koruma yarıçapı (çatı) ' + f1(G.ucR / 1000) + ' m', 'Çubuk sayısı: ' + G.uclar.length, 'Bağlantı iletkeni: ' + P.iletken, 'İniş sayısı: ' + P.inisSayisi];
    LEJ.forEach((s, i) => M.T('YAZI', lx, ly - i * 500, i ? 260 : 330, s));
    M.R('INIS_ILETKENI', lx, ly - LEJ.length * 500 - 400, 400, 400); M.T('YAZI', lx + 600, ly - LEJ.length * 500 - 300, 240, 'iniş noktası (test klemensli)');
    M.C('PARATONER', lx + 200, ly - LEJ.length * 500 - 900, 120); M.T('YAZI', lx + 600, ly - LEJ.length * 500 - 1000, 240, P.yontem === 'far' ? 'Franklin ucu' : 'Franklin çubuğu ve koruma dairesi');
    const x1 = lx + Math.max(9000, Math.max(...LEJ.map((s, i) => s.length * (i ? 260 : 330) * 0.62)) + 800);
    cerceve(X, 0, x1, Y_(H0) + 2500, 'ÇATI YAKALAMA SİSTEMİ PLANI', 'Ölçek 1:1 (mm) · ' + (P.yontem === 'far' ? 'Faraday kafesi' : 'Franklin çubukları') + ' · Seviye ' + sev, 500);
    X = x1 + 4000;
  }
  /* FARADAY / FRANKLIN — 2: İNİŞ İLETKENİ VE TOPRAKLAMA PRENSİP ŞEMASI */
  function farD2() {
    const H = P.binaH, dep = P.elektrotDerinlik, Le = P.elektrotBoy, hT = 220, B = P.topraklamaTip.indexOf('B') === 0;
    const G = dep + Le + 2500, bx = X + 6000, roof = G + H, Bw = 8000;
    M.PL('YAPI', [[bx, G], [bx, roof + 600], [bx + 250, roof + 600], [bx + 250, roof], [bx + Bw, roof]], false);
    M.L('YAPI', bx + 250, roof - 250, bx + Bw, roof - 250); M.L('YAPI', bx + 250, roof - 250, bx + 250, G);
    for (let k = 1; k * 3000 < H; k++) M.L('YAPI', bx + 250, G + k * 3000, bx + Bw, G + k * 3000);
    M.L('YAPI', X + 500, G, bx + Bw, G); for (let x = X + 600; x < bx + Bw; x += 600) M.L('YAPI', x, G, x - 250, G - 250);
    M.T('YAZI', bx + Bw / 2, G + H / 2, hT * 1.2, 'BİNA', 'c');
    // çatı: parapet üstü iletken + Franklin ucu, çatı tutucuları
    const xi = bx - 80, yTk = G + P.boruBoy + P.testUst;
    M.PL('INIS_ILETKENI', [[bx + Bw, roof + 120], [bx + 250, roof + 120], [bx + 125, roof + 600], [xi, roof + 600], [xi, G - dep]], false);
    for (let x = bx + 900; x < bx + Bw; x += 1000) M.I('CATI_TUTUCU', 'INIS_ILETKENI', x, roof);
    const xf = P.yontem === 'far' ? bx + 125 : bx + Bw / 2, yf = P.yontem === 'far' ? roof + 600 : roof + 120;
    M.I('FRANKLIN_UCU', 'PARATONER', xf, yf, 1, P.ucBoy / 1000);
    for (let y = roof + 600 - P.kroseAralik; y > yTk + 300; y -= P.kroseAralik) M.I('KROSE', 'INIS_ILETKENI', xi, y, 1, 1, 90);
    M.R('INIS_ILETKENI', xi - 25, G, 50, P.boruBoy); M.I('TEST_KUTUSU', 'INIS_ILETKENI', xi, yTk);
    if (B) { // B tipi halka: binadan 1 m, 500 mm derinlik (kesitte nokta)
      M.L('TOPRAKLAMA', xi, G - 500, xi - 1000, G - 500); M.C('TOPRAKLAMA', xi - 1000, G - 500, 60); M.C('TOPRAKLAMA', xi - 1000, G - 500, 25);
      olcu(xi - 1000, G - 500, xi, G - 500, -500, 150, '1000'); olcu(xi - 1000, G, xi - 1000, G - 500, -500, 150, '500');
      etiket(xi - 1000, G - 560, xi + 1500, G - 2000, hT, ['HALKA TOPRAKLAYICI (B tipi)', P.iletken + ', binadan 1 m, 500 mm derinlik', 'en az %80\'i toprakla temasta', 'Hedef R ≤ ' + f1(P.hedefR) + ' Ω']);
    } else {
      const n = P.elektrotSayisi, a = P.elektrotAralik;
      for (let i = 0; i < n; i++) M.I('ELEKTROT', 'TOPRAKLAMA', xi - 1500 - i * a, G - dep, 1, Le / 1000);
      M.L('TOPRAKLAMA', xi, G - dep, xi - 1500 - (n - 1) * a, G - dep);
      olcu(xi - 1500, G - dep, xi - 1500, G - dep - Le, -500, 150, 'L = ' + f0(Le));
      etiket(xi - 1500, G - dep - Le * 0.5, xi - 1500 - (n - 1) * a - 300, G - dep - Le - 700, hT, ['TOPRAK ELEKTRODU (A tipi)', n + ' adet, L = ' + f0(Le) + ' mm', 'Hedef R ≤ ' + f1(P.hedefR) + ' Ω']);
    }
    olcu(bx + Bw, G, bx + Bw, roof, -900, hT, 'H = ' + f0(H) + ' mm');
    olcu(xi - 25, G, xi - 25, G + P.boruBoy, 700, 160, f0(P.boruBoy));
    olcu(xi, G + P.boruBoy, xi, yTk, -700, 120, f0(P.testUst));
    olcu(xi, roof + 600 - P.kroseAralik, xi, roof + 600 - 2 * P.kroseAralik, 900, 130, f0(P.kroseAralik));
    etiket(xf, yf + P.ucBoy * 0.6, xf + (P.yontem === 'far' ? -2600 : 1500), yf + P.ucBoy + 300, hT, [P.yontem === 'far' ? 'FRANKLİN UCU (kafes üstü)' : 'FRANKLİN ÇUBUĞU', 'Ø16 mm, ' + f0(P.ucBoy) + ' mm']);
    etiket(bx + 1900, roof + 60, bx + 2500, roof + 1800, hT, ['ÇATI İLETKEN TUTUCUSU', 'aralık 1000 mm']);
    const yIn = Math.max(G + H * 0.64, yTk + 1100 + hT * 4.5 + 300); etiket(xi, Math.min(yIn - 200, roof - 300), xi - 2400, yIn, hT, ['İNİŞ İLETKENİ', P.iletken, 'tespit aralığı ' + f0(P.kroseAralik) + ' mm']);
    etiket(xi + 50, yTk + 70, xi - 2400, yTk + 1100, hT, ['TEST KLEMENSİ', 'zeminden ' + f0(yTk - G) + ' mm']);
    etiket(xi + 25, G + P.boruBoy * 0.4, xi - 2400, G + 600, hT, ['KORUYUCU BORU', P.boruCap + ', ' + f0(P.boruBoy) + ' mm']);
    const nx = bx + Bw + 2500, ny = roof, nh = 170;
    const NOT = ['NOTLAR (ÇŞB Elk. Tes. Genel Teknik Şartnamesi Bölüm 7)',
      '1. Kafes aralığı ve iniş aralığı Tablo-2\'ye göre: Sınıf ' + sev + ' için ' + (P.plan && P.plan.gozMetin || '') + ', iniş aralığı ' + f0(P.inisAralik) + ' mm.',
      '2. Kesitler Tablo-5: bakır yakalama 35, iniş 16, toprak bağlantısı 50 mm²; TS EN 62305-3 için 50 mm².',
      '3. Kafes üstünde 5–10 m aralıklı, en az 30 cm boyunda Franklin uçları bulunur.',
      '4. İletken tespit aralıkları (Tablo-3): yatay 1000 mm, düşey 1000 mm (20 m üstü 750, 25 m üstü 500).',
      '5. Büyük çatılarda sıcaklık uzamasını karşılayan genleşme parçaları kullanılır.',
      '6. İniş iletkeni zeminden 2 m\'ye kadar koruyucu boru içinde; test klemensi borunun 200–300 mm üstünde.',
      '7. Topraklama ' + (B ? 'B tipi halka; %80\'i toprak içinde' : 'A tipi; her inişe elektrot') + '; direnç en fazla 10 Ω.',
      '8. Baca, anten, klima gibi çatı çıkıntıları koruma altına alınır ve eşpotansiyel bağlanır.',
      '   Metal kapı, pencere, korkuluk ve bütün metal aksam topraklama sistemine bağlanır.',
      '   Topraklama, ana potansiyel dengeleme barası üzerinden bina tesisat topraklamasıyla birleştirilir.',
      '9. Bakım yılda bir yapılır; süreklilik ve topraklama direnci ölçülüp kayda geçirilir.',
      '10. Ana dağıtım panosuna Tip 1 (B sınıfı) dalga bastırıcı konur; Düzey I ve I + ek önlemde zorunludur (şartname 7.13).',
      '11. Bakır-galvaniz bağlantılarında bimetal ara parça kullanılır; bağlantılar korozyona karşı korunur.'];
    NOT.forEach((s, i) => M.T('YAZI', nx, ny - i * nh * 1.6, i ? nh : nh * 1.2, s));
    cerceve(X, 0, nx + 11000, Math.max(roof + 600, yf) + P.ucBoy + 2000, 'İNİŞ İLETKENİ VE TOPRAKLAMA PRENSİP ŞEMASI', 'Ölçek 1:1 (mm) · ' + P.topraklamaTip, 450);
    X = nx + 11000 + 4000;
  }
  /* FARADAY / FRANKLIN — 3: YUVARLANAN KÜRE KONTROLÜ (cepheler, 1:1 mm) */
  function kureD() {
    const R = P.kureR; if (!R || !P.plan) return;
    const u = P.ucBoy, H = P.binaH, hT = 260, G0 = 1500, f0m = x => (Math.round(x) / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' m';
    const xsAll = P.plan.pts.map(q => q[0]), ysAll = P.plan.pts.map(q => q[1]);
    const Lb = Math.max(...xsAll) - Math.min(...xsAll), Wb = Math.max(...ysAll) - Math.min(...ysAll);
    const uniq = a => [...new Set(a.map(v => Math.round(v)))].sort((a, b) => a - b);
    const ht0 = H + u, cS = ht0 < R ? Math.sqrt(R * R - (R - ht0) ** 2) : 3000, yan = cS + 2500;
    let ox = X + 3000; const sonuc = [];
    const cephe = (len, tips, ad) => {
      const ht = H + u, G = G0, x0 = ox;
      M.L('YAPI', x0 - yan, G, x0 + len + yan, G);
      for (let x = x0 - yan + 100; x < x0 + len + yan; x += 600) M.L('YAPI', x, G, x - 250, G - 250);
      M.R('YAPI', x0, G, len, H); M.L('INIS_ILETKENI', x0, G + H, x0 + len, G + H);
      M.L('INIS_ILETKENI', x0, G, x0, G + H); M.L('INIS_ILETKENI', x0 + len, G, x0 + len, G + H);
      const T = tips.length ? tips : [0, len];
      T.forEach(t => M.I('FRANKLIN_UCU', 'PARATONER', x0 + t, G + H, 1, u / 1000));
      let pmax = 0, dmax = 0;
      for (let i = 0; i + 1 < T.length; i++) {
        const d = T[i + 1] - T[i]; if (d <= 0) continue;
        const xm = x0 + (T[i] + T[i + 1]) / 2, yc = G + ht + Math.sqrt(Math.max(0, R * R - d * d / 4));
        const aL = Math.atan2(G + ht - yc, x0 + T[i] - xm) * 180 / Math.PI, aR = Math.atan2(G + ht - yc, x0 + T[i + 1] - xm) * 180 / Math.PI;
        const span = aR - aL, ek = Math.min(25, span * 0.6 + 6);
        M.A('PARATONER', xm, yc, R, (aL - ek + 360) % 360, (aR + ek + 360) % 360);
        const p = R - Math.sqrt(Math.max(0, R * R - d * d / 4)); if (p > pmax) { pmax = p; dmax = d; }
      }
      if (ht < R) {
        const c = Math.sqrt(R * R - (R - ht) ** 2), aT = Math.atan2(ht - R, c) * 180 / Math.PI;
        M.A('PARATONER', x0 + T[0] - c, G + R, R, 262, (aT + 360 + 8) % 360);
        M.A('PARATONER', x0 + T[T.length - 1] + c, G + R, R, (180 - aT - 8 + 360) % 360, 278);
        const cx = x0 + T[0] - c, cy = G + R, a = 225 * Math.PI / 180;
        M.L('OLCU', cx, cy, cx + R * Math.cos(a) * -1, cy + R * Math.sin(a));
        M.T('OLCU', cx + R * 0.35, cy - R * 0.35 + 300, hT, 'R = ' + f0(R) + ' mm', 'l', -45);
      }
      olcu(x0, G, x0 + len, G, -900, hT * 0.8, f0(len));
      olcu(x0 + len, G, x0 + len, G + H, -900, hT * 0.8, 'H = ' + f0(H));
      M.T('YAZI', x0 + len / 2, G - 2300, hT * 1.3, ad, 'c');
      sonuc.push([ad, dmax, pmax]);
      ox = x0 + len + 2 * yan + 3000;
    };
    const tipsL = uniq(P.plan.uclar.filter(q => Math.abs(q[1] - Math.min(...ysAll)) < 1).map(q => q[0] - Math.min(...xsAll)));
    const tipsW = uniq(P.plan.uclar.filter(q => Math.abs(q[0] - Math.min(...xsAll)) < 1).map(q => q[1] - Math.min(...ysAll)));
    ox += yan;
    cephe(Lb, tipsL.length > 1 ? tipsL : [0, Lb], 'UZUN CEPHE (' + f0m(Lb) + ')');
    cephe(Wb, tipsW.length > 1 ? tipsW : [0, Wb], 'KISA CEPHE (' + f0m(Wb) + ')');
    const yTop = G0 + Math.max(H + u, R) + 1500;
    const ny = yTop + 1800, gz = P.plan.goz ? P.plan.goz[1] : 0, pg = gz ? R - Math.sqrt(R * R - gz * gz / 4) : 0;
    const NT = ['YUVARLANAN KÜRE YÖNTEMİ (TS EN 62305-3) — Seviye ' + sev + ', küre yarıçapı R = ' + f0(R) + ' mm',
      'Küre yalnız yakalama elemanlarına (uçlar, kafes iletkenleri) değebilir; yapıya değmemelidir. Sarkma p = R − √(R² − (d/2)²).']
      .concat(sonuc.map(s => s[0] + ': uç aralığı en çok ' + f0(s[1]) + ' mm → p = ' + f0(s[2]) + ' mm ' + (s[2] < u ? '< uç boyu ' + f0(u) + ' mm: KORUNUYOR' : '≥ uç boyu ' + f0(u) + ' mm: YETERSİZ')))
      .concat(gz ? ['Kafes gözü ' + f0(gz) + ' mm için p = ' + f0(pg) + ' mm; kafes iletkenleri çatı üstünde tutucularla yükseltilir.'] : []);
    NT.forEach((s, i) => M.T('YAZI', X + 3000, ny + (NT.length - 1 - i) * hT * 1.7, i ? hT : hT * 1.25, s));
    const x1 = Math.max(ox - 3000, X + 3000 + Math.max(...NT.map(s => s.length)) * hT * 0.62 + 1500);
    cerceve(X, 0, x1, ny + NT.length * hT * 1.7 + 1200, 'YUVARLANAN KÜRE KONTROLÜ', 'Ölçek 1:1 (mm) · cepheler', 450);
    X = x1 + 4000;
  }
  /* FARADAY / FRANKLIN — 4: AKSESUAR VE BAĞLANTI DETAYLARI */
  function farD4() {
    const ox = X, hT = 18, oy = 400;
    TX.ox = ox; TX.oy = oy; TX.k = OLC;
    // genleşme parçası
    let x = ox + 250, y = oy + 800;
    M.PL('INIS_ILETKENI', [[x - 220, y], [x - 60, y], [x - 60, y + 120], [x + 60, y + 120], [x + 60, y], [x + 220, y]], false);
    M.I('KLEMENS', 'INIS_ILETKENI', x - 120, y, 0.8); M.I('KLEMENS', 'INIS_ILETKENI', x + 120, y, 0.8);
    olcu(x - 60, y + 120, x + 60, y + 120, 30, hT, '120');
    M.T('YAZI', x, y - 90, hT * 1.2, 'GENLEŞME PARÇASI', 'c'); M.T('YAZI', x, y - 120, hT * 0.8, 'uzun çatı iletkenlerinde', 'c');
    // Franklin ucu montajı (parapet/çatı)
    x = ox + 700; y = oy + 450;
    M.R('YAPI', x - 150, y - 100, 300, 100); M.I('FRANKLIN_UCU', 'PARATONER', x, y, 1, Math.min(P.ucBoy, 600) / 1000);
    M.I('KLEMENS', 'INIS_ILETKENI', x, y + 12, 0.7); M.L('INIS_ILETKENI', x - 250, y + 12, x + 250, y + 12);
    M.T('YAZI', x, y - 160, hT * 1.2, P.yontem === 'far' ? 'FRANKLİN UCU MONTAJI' : 'FRANKLİN ÇUBUĞU MONTAJI', 'c'); M.T('YAZI', x, y - 190, hT * 0.8, 'Ø16 mm, ' + f0(P.ucBoy) + ' mm (çizimde kısaltılmış)', 'c');
    // T bağlantı
    x = ox + 1100; y = oy + 750;
    M.L('INIS_ILETKENI', x - 200, y, x + 200, y); M.L('INIS_ILETKENI', x, y, x, y - 220); M.I('KLEMENS', 'INIS_ILETKENI', x, y, 1.6);
    M.T('YAZI', x, y - 290, hT * 1.2, 'T BAĞLANTI KLEMENSİ', 'c');
    // çatı kenarı / parapet kroşesi
    x = ox + 300; y = oy + 200;
    M.R('YAPI', x - 120, y - 150, 240, 150); M.I('KROSE', 'INIS_ILETKENI', x, y + 20, 2); M.L('INIS_ILETKENI', x - 250, y + 20, x + 250, y + 20);
    M.T('YAZI', x, y - 210, hT * 1.2, 'PARAPET KROŞESİ', 'c');
    TX.k = 1;
    const x1 = ox + 1400 * OLC;
    cerceve(ox, oy - 500 * OLC, x1, oy + 1100 * OLC, 'AKSESUAR VE BAĞLANTI DETAYLARI', olcYazi, 60 * OLC);
    X = x1 + 4000;
  }
  /* RİSK HESABI TABLOSU (NF C 17-102 basitleştirilmiş, ÇŞB Tablo-1/2) */
  function riskTablo() {
    const K = P.risk; if (!K) return;
    const ox = X, hT = 200, rh = 560, cw = [4200, 3600, 9400], Wt = cw[0] + cw[1] + cw[2];
    const f = (x, n) => (Math.round(x * 10 ** n) / 10 ** n).toLocaleString('tr-TR', { minimumFractionDigits: n, maximumFractionDigits: n });
    const rows = [['Yapı boyutları', f(K.L, 2) + ' × ' + f(K.W, 2) + ' × ' + f(K.H, 2) + ' m', 'L × W × H'],
      ['Yıllık orajlı gün Td', f(K.Td, 1), 'il / istasyon değeri']];
    if (K.rY === 'nfc') rows.push(
      ['Yıldırım yoğunluğu Ng', f(K.Ng, 2) + ' /km²·yıl', K.ngF === 'a' ? 'Ng = 0,1 · Td (NF C 17-102:2011, TS EN 62305-2)' : K.ngF === 'b' ? 'Ng = 0,04 · Td^1,25' : 'doğrudan girildi'],
      ['Eşdeğer toplama alanı Ae', f(K.Ae, 2) + ' m²', 'Ae = L·W + 6·H·(L+W) + 9·π·H²'],
      ['C1 çevre katsayısı', f(K.C1, 2), K.t.C1], ['C2 yapı / çatı', f(K.C2, 2), K.t.C2], ['C3 içerik', f(K.C3, 2), K.t.C3],
      ['C4 kullanım', f(K.C4, 2), K.t.C4], ['C5 sonuç', f(K.C5, 2), K.t.C5], ['C = C2·C3·C4·C5', f(K.C, 2), ''],
      ['Beklenen düşme Nd', f(K.Nd, 6), 'Nd = Ng · Ae · C1 · 10⁻⁶'], ['Kabul edilebilir Nc', f(K.Nc, 6), 'Nc = 5,5 · 10⁻³ / C'],
      ['Etkinlik E', K.req ? f(K.E, 4) : '—', K.req ? 'E = 1 − Nc / Nd' : 'Nd ≤ Nc: koruma zorunlu değil, en düşük düzey'],
      ['SONUÇ', 'Seviye ' + sev, 'kafes ' + K.goz + ', iniş aralığı ' + K.inis + ' m, küre ' + K.kure + ' m']);
    else rows.push(['Yıldırım yoğunluğu Ng', f(K.Ng, 2) + ' /km²·yıl', ''], ['Yöntem', 'TS EN 62305-2', 'R1 basitleştirilmiş, ayrıntı hesap raporunda'], ['SONUÇ', 'Seviye ' + sev, '']);
    const oy = 1500, top = oy + (rows.length + 1) * rh;
    const hucre = (y, a, kalin) => { let x = ox; a.forEach((s, i) => { M.T('YAZI', x + 150, y + rh * 0.32, kalin ? hT * 1.05 : hT, s); x += cw[i]; }); };
    M.R('TABLO', ox, oy, Wt, top - oy);
    for (let i = 0; i <= rows.length; i++) M.L('TABLO', ox, oy + i * rh, ox + Wt, oy + i * rh);
    M.L('TABLO', ox + cw[0], oy, ox + cw[0], top); M.L('TABLO', ox + cw[0] + cw[1], oy, ox + cw[0] + cw[1], top);
    hucre(top - rh, ['BÜYÜKLÜK', 'DEĞER', 'FORMÜL / AÇIKLAMA'], true);
    rows.forEach((r, i) => hucre(top - rh * (i + 2), r, i === rows.length - 1));
    // Tablo-1 / Tablo-2 seviye tablosu
    const T2 = [['E > 0,98', 'I + ek önlem', '5 × 5', '10', '20'], ['0,95 < E ≤ 0,98', 'I', '5 × 5', '10', '20'], ['0,90 < E ≤ 0,95', 'II', '10 × 10', '15', '30'], ['0,80 < E ≤ 0,90', 'III', '15 × 15', '20', '45'], ['0 < E ≤ 0,80', 'IV', '20 × 20', '25', '60']];
    const c2 = [3900, 3000, 2800, 3300, 4200], y2 = top + 1600, t2 = y2 + 6 * rh;
    M.R('TABLO', ox, y2, Wt, 6 * rh); for (let i = 1; i < 6; i++) M.L('TABLO', ox, y2 + i * rh, ox + Wt, y2 + i * rh);
    { let x = ox; c2.slice(0, -1).forEach(w => { x += w; M.L('TABLO', x, y2, x, t2); }); }
    const satir = (y, a, k) => { let x = ox; a.forEach((s, i) => { M.T('YAZI', x + 150, y + rh * 0.32, k ? hT * 0.95 : hT, s); x += c2[i]; }); };
    satir(t2 - rh, ['ETKİNLİK E', 'KORUMA SEVİYESİ', 'KAFES (m)', 'İNİŞ ARALIĞI (m)', 'KÜRE YARIÇAPI (m)'], true);
    T2.forEach((r, i) => satir(t2 - rh * (i + 2), r, false));
    M.T('YAZI', ox, t2 + 350, hT, 'ÇŞB Şartname Tablo-1 (seviye) ve Tablo-2 (kafes, iniş aralığı); küre yarıçapı TS EN 62305-3');
    cerceve(ox - 600, oy - 600, ox + Wt + 600, t2 + 1100, 'YILDIRIM RİSK HESABI', 'NF C 17-102 basitleştirilmiş yöntem · ÇŞB Tablo-1', 450);
    X = ox + Wt + 600 + 4000;
  }
  if (P.yontem === 'far' || P.yontem === 'fra') { farD1(); farD2(); kureD(); montajElemanlari(); farD4(); }
  else { eseD1(); montajElemanlari(); eseD3(); eseD4(); }
  riskTablo();

  /* ---------------- Genel çerçeve ve BEY PROJE anteti (sağ alt) */
  {
    const W = 9000, Hh = 4800, m = 1500;
    const X0 = BB.x0 - m, Y0 = BB.y0 - m - Hh - 600, X1 = Math.max(BB.x1 + m, X - 4000 + m), Y1 = BB.y1 + m;
    M.R('CERCEVE', X0, Y0, X1 - X0, Y1 - Y0);
    const ax = X1 - W, ay = Y0;
    M.R('CERCEVE', ax, ay, W, Hh);
    const rows = [['PROJE', P.projeAdi], ['MAL SAHİBİ', P.malSahibi || '—'], ['YER', P.yer], ['ADA / PARSEL', P.adaParsel || '—'], ['ÇİZEN', P.cizen], ['TARİH', P.tarih], ['PAFTA NO', P.paftaNo || '—']];
    const rh = Hh / 8;
    M.L('CERCEVE', ax, ay + Hh - rh, ax + W, ay + Hh - rh);
    M.T('YAZI', ax + 200, ay + Hh - rh + 230, 380, 'bey'); M.T('YAZI', ax + 1250, ay + Hh - rh + 230, 250, 'PROJE  ·  Barış Efe Yardım · Elektrik Mühendisi');
    rows.forEach((r, i) => {
      const yy = ay + Hh - rh * (i + 2); M.L('CERCEVE', ax, yy, ax + W, yy);
      M.T('YAZI', ax + 200, yy + 200, 160, r[0]); const s1 = String(r[1]); M.T('YAZI', ax + 2000, yy + 200, Math.max(90, Math.min(180, (W - 2200) / (s1.length * 0.62))), s1);
    });
    M.L('CERCEVE', ax + 1800, ay, ax + 1800, ay + Hh - rh);
    M.T('YAZI', X0 + 600, Y0 + 600, 260, 'YILDIRIMDAN KORUNMA DETAY PAFTASI — Birim mm — ÇŞB Elektrik Tesisatı Genel Teknik Şartnamesi Bölüm 7 · TS EN 62305-3');
  }
  return d.stringify();
}
