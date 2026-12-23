/* Atomkraftwerk Isar 2 (Druckwasserreaktor, Baulinie Konvoi): 3D-Modell für „Kraftwerke von innen“, gezeigt im Leistungsbetrieb.
   Maße in Metern. Reaktorachse bei x = z = 0, y = Höhe über Gelände, x = Osten, z = Süden.
   Lage der Gebäude nach dem Lageplan im Sicherheitsbericht. Geschätzt: Höhe von Kuppel und Hallen. Angenommen: Rohrwege, Rohrdurchmesser, Druckhalter, Innenwände.
   Das Reaktorgebäude ist nach Süden aufgeschnitten: Der Winkelbereich WA bis WE (von oben im Uhrzeigersinn, 0 = Osten) fehlt in der offenen Ansicht.
   Helfer: kasten/stab sammeln Kästen und Rundstäbe je Material, dreh() macht Drehkörper mit sauberen Schnittflächen, leitung() Rohre mit Bögen und Fließstreifen,
   auf(o, …) meldet eine Hülle an, die in der offenen Ansicht verschwindet. */
import { kernBetrieb } from './kraftwerk-kern-inhalt.js';
export { KERN, KERN_QUELLEN } from './kraftwerk-kern-inhalt.js';

export function modelKern(c) {
  const { T, M, world, V3, MOTION, flow, renderer } = c;
  const TAU = Math.PI * 2, RAD = Math.PI / 180, UP = V3(0, 1, 0), q0 = new T.Quaternion();
  let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const canvasTex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const WA = 8, WE = 170, VON = WE, BIS = WA + 360; // sichtbar bleibt VON bis BIS

  /* ---------- Materialien: je Bauteil eine eigene Kopie, damit beim Auswählen nur dieses Teil aufleuchtet ---------- */
  const FARBEN = { weiss: [0xe9eae6, 0, 0.62], hell: [0xcfd2d0, 0.05, 0.55], creme: [0xd9d2bd, 0, 0.8], grau: [0x8c949a, 0.3, 0.45], dunkel: [0x3b4147, 0.35, 0.5], schwarz: [0x1d2024, 0.1, 0.6], edel: [0xa9b1b7, 0.7, 0.32], stahl: [0x747d85, 0.65, 0.4], kupfer: [0xb87333, 0.8, 0.36], alu: [0xc3c8cc, 0.75, 0.32], silber: [0xd2d7da, 0.75, 0.28],
    beton: [0xb4b0a6, 0, 0.9], betond: [0x8f8c85, 0, 0.94], boden: [0xb98f5c, 0, 0.6], fliese: [0xd6d3c8, 0, 0.5], tgruen: [0x1f5140, 0.2, 0.42], gelb: [0xe8b21a, 0.05, 0.45], orange: [0xe2491c, 0.05, 0.42], blau: [0x2b62a8, 0.1, 0.42], dblau: [0x23364f, 0.25, 0.4], rotbraun: [0x7b3a2a, 0.15, 0.5], porzellan: [0x6e3d2e, 0, 0.25], beige: [0xb39f83, 0.05, 0.7], reaktor: [0x8d959c, 0.6, 0.38], schnitt: [0xc2584a, 0.25, 0.5], gruen: [0x3f8f5f, 0.1, 0.45] };
  const mats = new Map(), mat = (part, f, o = {}) => { const k = part + '|' + f + JSON.stringify(o); let m = mats.get(k); if (!m) { m = M.cab(); const [hex, me, ro] = FARBEN[f]; m.color.set(hex); m.metalness = me; m.roughness = ro; Object.assign(m, o); mats.set(k, m); } return m; };
  const netz = (geo, m, part, p = world) => { const o = new T.Mesh(geo, m); p.add(o); if (part) c.reg(o, part); return o; };
  const lege = (o, x, y, z) => { o.position.set(x, y, z); return o; };

  /* ---------- Hüllen: verschwinden in der offenen Ansicht. wand = Außenrichtung, dann nur, wenn die Kamera davor steht; rest = verbleibende Deckkraft ---------- */
  const huellen = [];
  const auf = (o, part, { wand = null, rest = 0 } = {}) => { const m = o.material = o.material.clone(); if (M.cab().onBeforeCompile) { const v = M.cab(); m.onBeforeCompile = v.onBeforeCompile; m.customProgramCacheKey = v.customProgramCacheKey; } o.userData.shell = true; if (part) c.reg(o, part, { shell: true }); huellen.push({ o, m, wand, rest, k: 1, a: m.opacity }); return o; };

  /* ---------- Sammler für Kästen und Stäbe ---------- */
  const eimer = new Map(), wuerfel = new T.BoxGeometry(1, 1, 1), zyl = new T.CylinderGeometry(1, 1, 1, 28), duenn = new T.CylinderGeometry(1, 1, 1, 8);
  const sammle = (geo, part, m, m4) => { const k = geo.uuid + part + m.uuid; let e = eimer.get(k); if (!e) eimer.set(k, e = { geo, part, m, l: [] }); e.l.push(m4); };
  const kasten = (part, f, x0, x1, y0, y1, z0, z1) => sammle(wuerfel, part, mat(part, f), new T.Matrix4().compose(V3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), q0, V3(x1 - x0, y1 - y0, z1 - z0)));
  const stab = (part, f, a, b, r) => { const A = V3(...a), d = V3(...b).sub(A), L = d.length(); sammle(r > 0.12 ? zyl : duenn, part, mat(part, f), new T.Matrix4().compose(A.addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(UP, d.normalize()), V3(r, L, r))); };
  // leeren(): alles Gesammelte als Netze anlegen; leeren(o => …) meldet sie zusätzlich als Hülle an
  const leeren = (hülle) => { for (const e of eimer.values()) { const im = new T.InstancedMesh(e.geo, e.m, e.l.length); e.l.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; world.add(im); if (hülle) hülle(im, e.part); else if (e.part) c.reg(im, e.part); } eimer.clear(); };
  const quader = (part, m, x0, x1, y0, y1, z0, z1, p = world) => lege(netz(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, part, p), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

  /* ---------- Drehkörper um die y-Achse: Profil [r, y], von Winkel a bis b (Grad, 0 = +x, 90 = +z) ---------- */
  function bau(pos, nor, uv, idx) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
  // Wand zwischen Außenprofil A und Innenprofil B (gleich viele Punkte). haut = beide Seiten und Ränder, schnitt = Flächen bei a und b
  function dreh(A, B, a, b, schritt = 4) {
    const n = Math.max(2, Math.ceil((b - a) / schritt)), ring = b - a > 359.9, haut = [[], [], [], []], sch = [[], [], [], []];
    const normalen = (P, s) => P.map((_, j) => { const e = (i) => { if (i < 0 || i >= P.length - 1) return null; const d = [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]], l = Math.hypot(...d) || 1; return [d[1] / l * s, -d[0] / l * s]; }, u = e(j - 1), v = e(j); return [u || v, v || u]; });
    const flaeche = (P, s) => { const N = normalen(P, s); for (let j = 0; j < P.length - 1; j++) { const n0 = N[j][1], n1 = n0, glatt = (q, i) => (q[0][0] * q[1][0] + q[0][1] * q[1][1] > 0.75 ? [(q[0][0] + q[1][0]), (q[0][1] + q[1][1])] : q[i]), p = [glatt(N[j], 1), glatt(N[j + 1], 0)]; void n1;
      for (let i = 0; i <= n; i++) { const w = (a + (b - a) * i / n) * RAD, cs = Math.cos(w), sn = Math.sin(w); for (const k of [0, 1]) { const q = P[j + k], m = p[k], l = Math.hypot(m[0], m[1]) || 1; haut[0].push(q[0] * cs, q[1], q[0] * sn); haut[1].push(m[0] / l * cs, m[1] / l, m[0] / l * sn); haut[2].push(w * Math.max(P[j][0], P[j + 1][0]), q[1]); }
        if (i) { const o = haut[0].length / 3 - 4; if (s > 0) haut[3].push(o, o + 1, o + 2, o + 2, o + 1, o + 3); else haut[3].push(o, o + 2, o + 1, o + 2, o + 3, o + 1); } } } };
    flaeche(A, 1); if (B) { flaeche(B, -1); flaeche([B[0], A[0]], 1); flaeche([A[A.length - 1], B[B.length - 1]], 1);
      if (!ring) for (const [w, s] of [[a, -1], [b, 1]]) { const cs = Math.cos(w * RAD), sn = Math.sin(w * RAD), o = sch[0].length / 3; for (let j = 0; j < A.length; j++) for (const q of [A[j], B[j]]) { sch[0].push(q[0] * cs, q[1], q[0] * sn); sch[1].push(-sn * s, 0, cs * s); sch[2].push(q[0], q[1]); }
        for (let j = 0; j < A.length - 1; j++) { const i = o + j * 2; if (s > 0) sch[3].push(i, i + 1, i + 2, i + 2, i + 1, i + 3); else sch[3].push(i, i + 2, i + 1, i + 2, i + 3, i + 1); } } }
    return { haut: bau(...haut), schnitt: sch[0].length ? bau(...sch) : null };
  }
  // Drehkörper anlegen. o: { x, y, z, sf = Farbe der Schnittfläche, m = eigenes Material }
  const koerper = (part, f, A, B, a = 0, b = 360, { x = 0, y = 0, z = 0, sf, schritt, m, p } = {}) => { const g = dreh(A, B, a, b, schritt), l = [lege(netz(g.haut, m || mat(part, f), part, p), x, y, z)]; if (g.schnitt) l.push(lege(netz(g.schnitt, mat(part, sf || f), part, p), x, y, z)); return l; };
  const rohrwand = (r0, r1, y0, y1) => [[[r1, y0], [r1, y1]], [[r0, y0], [r0, y1]]];
  const bogenprofil = (r, h, y, von, bis, n = 12, r0 = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = (von + (bis - von) * i / n) * RAD; return [Math.max(r0, r * Math.cos(t)), y + h * Math.sin(t)]; });
  // Behälter mit gewölbten Böden, stehend oder liegend in x- oder z-Richtung
  const kessel = (part, f, x, y0, y1, z, r, liegt = '') => { const h = r * 0.5, L = y1 - y0, P = [...bogenprofil(r, h, h, -90, 0, 8), ...bogenprofil(r, h, L - h, 0, 90, 8)], g = new T.LatheGeometry(P.map(([a, b]) => new T.Vector2(a, b)), 32); if (liegt) { g.translate(0, -L / 2, 0); if (liegt === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); } return lege(netz(g, mat(part, f), part), x, y0, z); };

  /* ---------- Rohre: gerade Strecken mit Kreisbögen, uv.x = Meter (so erwartet es flow) ---------- */
  function rohrGeo(pts, r, seg = 12, bogen = Math.max(0.3, r * 2.4)) {
    const P = pts.map((p) => V3(...p)), L = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1].clone().sub(P[i]), b = P[i + 1].clone().sub(P[i]), la = a.length(), lb = b.length(), d = Math.min(bogen, la * 0.49, lb * 0.49); a.normalize(); b.normalize();
      const w = a.angleTo(b); if (Math.PI - w < 0.01) continue;
      const rad = d * Math.tan(w / 2), m = P[i].clone().addScaledVector(a.clone().add(b).normalize(), rad / Math.sin(w / 2)), s = P[i].clone().addScaledVector(a, d).sub(m), n = P[i].clone().addScaledVector(b, d).sub(m), ges = s.angleTo(n), N = ges > 0.4 ? 7 : 2;
      for (let k = 0; k <= N; k++) { const t = k / N; L.push(m.clone().addScaledVector(s, Math.sin((1 - t) * ges) / Math.sin(ges)).addScaledVector(n, Math.sin(t * ges) / Math.sin(ges))); }
    }
    L.push(P[P.length - 1]);
    const pos = [], nor = [], uv = [], idx = []; let N = null, len = 0; const t = V3(0, 0, 0), B = V3(0, 0, 0);
    L.forEach((p, i) => { t.copy(L[Math.min(i + 1, L.length - 1)]).sub(L[Math.max(i - 1, 0)]).normalize(); if (!N) N = Math.abs(t.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0); N.addScaledVector(t, -N.dot(t)).normalize(); B.crossVectors(t, N); if (i) len += p.distanceTo(L[i - 1]);
      for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, cs = Math.cos(a), sn = Math.sin(a), nx = N.x * cs + B.x * sn, ny = N.y * cs + B.y * sn, nz = N.z * cs + B.z * sn; pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); nor.push(nx, ny, nz); uv.push(len, k / seg); }
      if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * (seg + 1) + k, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } });
    return bau(pos, nor, uv, idx);
  }
  const verbinde = (gs) => (gs.length === 1 ? gs[0] : T.mergeGeometries(gs));
  // Farben der Stoffe: heißes Reaktorwasser orange, abgekühltes blau, Dampf rot, Speisewasser grün (wie auf Rohrschildern), Kühlwasser hellblau und rosa, Drehstrom gelb
  const HEISS = 0xff7a3a, KALT = 0x2f8fff, DAMPF = 0xf0564a, SPEISE = 0x1fb489, KW_K = 0x59b4ff, KW_W = 0xff9a8a, STROM = 0xffd36b;
  const FL = []; // [Uniforms, Tempo, Antrieb]
  const leitung = (part, wege, r, farbe, { f = 'edel', tempo = 2, je = 0.2, an = 'dampf', bogen, p = world } = {}) => {
    const l = Array.isArray(wege[0][0]) ? wege : [wege], seg = r > 0.6 ? 24 : r > 0.2 ? 16 : 8;
    if (f) netz(verbinde(l.map((w) => rohrGeo(w, r, seg, bogen))), mat(part, f), part, p);
    if (farbe) FL.push([flow(verbinde(l.map((w) => rohrGeo(w, r + Math.max(0.015, r * 0.03), seg, bogen))), r, farbe, p, je, { deck: true, amp: 0.92 }), tempo * je, an]);
  };
  const faden = (kurven, r, farbe, rep, tempo, an, o = {}) => FL.push([flow(kurven.map((k) => new T.CatmullRomCurve3(k.map((q) => V3(...q)), false, 'catmullrom', 0.25)), r, farbe, world, rep, { amp: 0.95, ...o }), tempo, an]);
  const P = (r, w, y) => [r * Math.cos(w * RAD), y, r * Math.sin(w * RAD)];
  const ringweg = (r, y, a, b) => { const n = Math.max(2, Math.round(Math.abs(b - a) / 7)); return Array.from({ length: n + 1 }, (_, i) => P(r, a + (b - a) * i / n, y)); };

  /* =====================================================================
     REAKTORGEBÄUDE
     Kugel: Mitte 26 m über Gelände, Radius 28 m. Betonhülle: Zylinder mit Halbkugel, außen 32,5 m Radius, oben 60 m
     ===================================================================== */
  const YK = 26, RK = 28, RB = 32.5, YB = 27.5, DB = 1.8, FL0 = 5, OP = 27.5, YL = 14.3; // FL0 Boden in der Kugel, OP Beckenflur, YL Höhe der Hauptleitungen
  const rKugel = (y) => Math.sqrt(Math.max(0, RK * RK - (y - YK) ** 2));
  {
    const H = 'huelle', aussen = [[RB, 0], [RB, YB * 0.5], ...bogenprofil(RB, RB, YB, 0, 90, 24, 0.01)], innen = [[RB - DB, 0], [RB - DB, YB * 0.5], ...bogenprofil(RB - DB, RB - DB, YB, 0, 90, 24, 0.01)];
    koerper(H, 'weiss', aussen, innen, VON, BIS, { sf: 'beton', schritt: 3 });
    const vorn = dreh(aussen, innen, WA, WE, 3); auf(netz(vorn.haut, mat(H, 'weiss')), H);
    const k0 = Math.asin((FL0 - YK) / RK) / RAD, ku = bogenprofil(RK + 0.12, RK + 0.12, YK, k0, 90, 30, 0.01), ki = bogenprofil(RK, RK, YK, k0, 90, 30, 0.01); // Stahlwand etwas dicker gezeichnet, damit man sie sieht
    koerper(H, 'gruen', ku, ki, VON, BIS, { sf: 'stahl', schritt: 3, m: Object.assign(mat(H, 'edel', { name: 'kugel' }), { color: new T.Color(0x9fb0ad) }) });
    // Betonbett unter der Kugel, reicht bis zum Boden im Innern. Oberseite = Fußboden
    koerper(H, 'beton', [[rKugel(0.02) + 1.6, 0.02], [rKugel(FL0) + 2.2, 2.6], [rKugel(FL0) - 0.01, FL0], [0.01, FL0]], null, 0, 360, { schritt: 5 });
    koerper(H, 'betond', [[RB - DB, 0.06], [rKugel(0.02) + 1.5, 0.06]], null, 0, 360, { schritt: 5 });
    // Ringwand um die Räume mit dem Reaktorwasser, trägt oben die Kranbahn
    const RW = 21, kw = 41; koerper(H, 'creme', [[RW, 8], [RW, kw]], [[RW - 0.9, 8], [RW - 0.9, kw]], VON, BIS, { sf: 'beton' });
    // Bühnen zwischen Ringwand und Kugel
    for (const [y, d] of [[17, 0.5], [OP, 0.5]]) koerper(H, 'boden', [[rKugel(y - d) - 0.25, y - d], [rKugel(y) - 0.25, y]], [[RW + 0.02, y - d], [RW + 0.02, y]], VON, BIS, { sf: 'beton' });
    // Schleuse durch beide Hüllen, Ringraum mit Decken
    for (const y of [9, 18]) koerper(H, 'beton', [[RB - DB - 0.02, y], [RB - DB - 0.02, y + 0.4]], [[rKugel(y + 0.4) + 0.35, y], [rKugel(y + 0.4) + 0.35, y + 0.4]], VON, BIS, { sf: 'betond' });
  }
  /* ---------- Beckenflur: Boden mit Öffnungen, Kammern der hinteren Dampferzeuger, Kran ---------- */
  const DEW = 15, PW = 39, RD = 13.2, RP = 10.5; // Winkel und Abstand von Dampferzeugern und Pumpen
  const DE = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => [sx * RD * Math.cos(DEW * RAD), sz * RD * Math.sin(DEW * RAD), sx, sz]), HP = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => [sx * RP * Math.cos(PW * RAD), sz * RP * Math.sin(PW * RAD), sx, sz]);
  const BX = 5.2, BZ0 = -17.4, BZ1 = -6.4, RX = 4.6; // Becken (innen) und Raum über dem Reaktor
  {
    const H = 'huelle', R = 20.08, D = 0.7, rx = (z) => Math.sqrt(R * R - z * z);
    // Flur hinter der Schnittebene z = 0: Rand als Kreisbogen, ausgespart sind Becken, Reaktorraum und die Kammern der Dampferzeuger
    const s = new T.Shape(); s.moveTo(-9.2, 0); s.lineTo(-9.2, -8); s.lineTo(-rx(8), -8); for (let w = 180 + Math.asin(8 / R) / RAD; w <= 360 - Math.asin(8 / R) / RAD; w += 3) s.lineTo(R * Math.cos(w * RAD), R * Math.sin(w * RAD)); s.lineTo(rx(8), -8); s.lineTo(9.2, -8); s.lineTo(9.2, 0); s.lineTo(RX + 0.8, 0); s.lineTo(RX + 0.8, -5.5); s.lineTo(BX + 0.8, -5.5); s.lineTo(BX + 0.8, BZ0 - 0.8); s.lineTo(-BX - 0.8, BZ0 - 0.8); s.lineTo(-BX - 0.8, -5.5); s.lineTo(-RX - 0.8, -5.5); s.lineTo(-RX - 0.8, 0); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: D, bevelEnabled: false }).rotateX(Math.PI / 2); netz(g, mat(H, 'boden'), H).position.y = OP; // Form (x, y) wird zu (x, z)
    // Kammern: Rückwand und Seitenwand, vorn an z = 0 offen
    for (const e of [-1, 1]) { const x0 = 8.6, x1 = rx(8.6) - 0.02; kasten(H, 'creme', Math.min(e * x0, e * x1), Math.max(e * x0, e * x1), OP + 0.01, 37.4, -8.6, -8); kasten(H, 'creme', e > 0 ? 8.6 : -9.2, e > 0 ? 9.2 : -8.6, OP + 0.01, 37.4, -7.99, 0); kasten(H, 'beton', Math.min(e * x0, e * x1), Math.max(e * x0, e * x1), FL0, OP - D - 0.01, -8.6, -8); }
    // Reaktorraum oben: Seitenwände, Boden als Ring um den Flansch
    for (const e of [-1, 1]) kasten(H, 'creme', e > 0 ? RX : -RX - 0.8, e > 0 ? RX + 0.8 : -RX, 16.5, OP - 0.01, -5.5, 0);
    koerper(H, 'beton', [[RX - 0.02, 16.1], [RX - 0.02, 16.5]], [[3.05, 16.1], [3.05, 16.5]], 180, 360);
    // Biologischer Schild und Tragring unter den Stutzen
    koerper('rdb', 'beton', [[5, FL0 + 0.01], [5, 13.1]], [[3.2, FL0 + 0.01], [3.2, 13.1]], 135, 405, { sf: 'betond' }); koerper('rdb', 'stahl', ...rohrwand(2.95, 3.7, 13.1, 13.6), 135, 405);
    // Rundlaufkran
    const G = 'gelb', kb = 41.02; koerper(H, 'stahl', ...rohrwand(20.2, 20.9, kb, kb + 0.35), 167, 373); // vorn mit der Kugel aufgeschnitten
    for (const e of [-2.4, 2.4]) kasten('becken', G, -20.2, 20.2, kb + 0.95, kb + 3.1, e - 0.45, e + 0.45); for (const x of [-20.3, 20.3]) kasten('becken', G, x - 0.5, x + 0.5, kb + 0.38, kb + 2.2, -2.95, 2.95);
    kasten('becken', 'dunkel', 5.6, 9.6, kb + 3.12, kb + 4.6, -2.7, 2.7); for (const q of [-0.35, 0.35]) stab('becken', 'schwarz', [7.6 + q, 36.4, 0], [7.6 + q, kb + 3.1, 0], 0.05); kasten('becken', G, 6.9, 8.3, 35.4, 36.4, -0.5, 0.5);
    for (let w = 175; w <= 365; w += 19) { const a = P(20.55, w, 0); stab(H, 'stahl', [a[0], 39.6, a[2]], [a[0], kb, a[2]], 0.18); }
  }
  /* ---------- Brennelementbecken mit Gestellen, Wasser, Lademaschine ---------- */
  const lader = new T.Group(); {
    const B = 'becken', y0 = 14; for (const e of [-1, 1]) kasten(B, 'edel', e > 0 ? BX : -BX - 0.8, e > 0 ? BX + 0.8 : -BX, y0 - 0.8, OP, BZ0 - 0.8, BZ1); kasten(B, 'edel', -BX, BX, y0 - 0.8, OP, BZ0 - 0.8, BZ0); kasten(B, 'edel', -BX, BX, y0 - 0.8, y0, BZ0, BZ1);
    for (const e of [-1, 1]) kasten(B, 'betond', e * 4 - 0.6, e * 4 + 0.6, FL0, y0 - 0.8, BZ0, BZ1);
    const kopf = canvasTex(128, 128, (g) => { g.fillStyle = '#0f1a26'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i * 5 + j * 3) % 7 < 5 ? '#6f8593' : '#1a2836'; g.fillRect(i * 32 + 5, j * 32 + 5, 22, 22); } }); kopf.wrapS = kopf.wrapT = T.RepeatWrapping;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const x = -3.35 + i * 3.35, z = BZ0 + 1.45 + j * 2.65, m = mat(B, 'weiss', { name: 'gestell' }); if (!m.map) { m.map = kopf; m.map.repeat.set(3, 3); m.metalness = 0.3; } quader(B, m, x - 1.5, x + 1.5, y0 + 0.2, y0 + 4.9, z - 1.2, z + 1.2); }
    const w = new T.MeshPhysicalMaterial({ color: 0x1f6fb5, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false, emissive: 0x0c4a86, emissiveIntensity: 0.35 }); w.userData.lampMat = true; const o = quader(B, w, -BX + 0.01, BX - 0.01, y0 + 0.05, OP - 0.6, BZ0 + 0.01, BZ1 - 0.02); o.renderOrder = 2; o.userData.noShadow = true;
    // Lademaschine: Brücke auf Schienen, Turm mit Geländer, Greifrohr
    for (const e of [-1, 1]) kasten(B, 'stahl', e * 6.5 - 0.12, e * 6.5 + 0.12, OP + 0.01, OP + 0.2, BZ0 - 0.5, -0.4);
    const L = (f, a, b, d, e, g2, h) => quader(B, mat(B, f), a, b, d, e, g2, h, lader), y = OP + 0.2; world.add(lader);
    for (const e of [-1.5, 1.5]) { L('orange', -6.9, 6.9, y + 0.7, y + 1.5, e - 0.25, e + 0.25); for (const x of [-6.5, 6.5]) L('dunkel', x - 0.3, x + 0.3, y, y + 0.69, e - 0.6, e + 0.6); }
    L('orange', -2, 2, y + 1.52, y + 1.75, -1.7, 1.7); for (const a of [-1.8, 1.8]) for (const b of [-1.5, 1.5]) L('orange', a - 0.13, a + 0.13, y + 1.76, y + 6.6, b - 0.13, b + 0.13); for (const h of [4.1, 6.62]) L('orange', -2, 2, y + h, y + h + 0.18, -1.7, 1.7);
    L('gelb', -0.7, 0.7, y + 4.3, y + 5.6, -0.6, 0.6); { const m = lege(netz(new T.CylinderGeometry(0.28, 0.28, 11, 20), mat(B, 'edel'), B, lader), 0, y - 1.5, 0); m.userData.mast = true; }
    for (const h of [2.7, 3.2, 7.4, 7.9]) for (const e of [-1.66, 1.66]) L('gelb', -1.98, 1.98, y + h, y + h + 0.06, e - 0.03, e + 0.03);
    lader.position.z = -12;
  }

  /* =====================================================================
     REAKTORDRUCKBEHÄLTER, KERN, STEUERSTÄBE
     Boden bei 6 m, Trennfuge des Deckels bei 15,9 m, Oberkante 18 m. Vorn aufgeschnitten von 45° bis 135°
     ===================================================================== */
  const SA = 135, SE = 405; const elemente = []; let stabNetz = null, kernM = null; {
    const R = 'rdb', UC = 8.55, unten = (r, d) => bogenprofil(r, r, UC, -90, 0, 14, 0.01).concat([[r, 10], [r, 13.2]]), a = [...unten(2.68, 0), [2.82, 13.3], [2.82, 15.2], [3.0, 15.3], [3.0, 15.88]], i = [...unten(2.45, 0), [2.45, 13.3], [2.45, 15.2], [2.45, 15.3], [2.45, 15.88]];
    koerper(R, 'reaktor', a, i, SA, SE, { sf: 'schnitt' });
    const da = [[3.0, 15.92], [3.0, 16.5], ...bogenprofil(2.72, 1.5, 16.5, 0, 90, 14, 0.01)], di = [[2.45, 15.92], [2.45, 16.5], ...bogenprofil(2.45, 1.27, 16.5, 0, 90, 14, 0.01)]; koerper(R, 'reaktor', da, di, SA, SE, { sf: 'schnitt' });
    for (let w = SA + 5; w < SE; w += 9) stab(R, 'edel', P(2.86, w, 15.4), P(2.86, w, 17), 0.075); // Deckelschrauben
    // Kernbehälter: lenkt das kalte Wasser außen nach unten
    koerper(R, 'edel', ...rohrwand(1.98, 2.05, 8.3, 15.6), SA, SE); koerper(R, 'stahl', ...rohrwand(0.01, 2.0, 8.15, 8.3), SA, SE); koerper(R, 'stahl', ...rohrwand(0.01, 1.96, 15.0, 15.2), SA, SE);
    // Kern: 193 Brennelemente im Raster von 23 cm. Vorn stehen die Reihen frei
    const reihe = [7, 7, 7, 7, 6, 6, 5, 3], TE = 0.23, orte = []; for (let u = -7; u <= 7; u++) for (let v = -7; v <= 7; v++) if (Math.abs(u) <= reihe[Math.abs(v)]) orte.push([u, v]);
    const bild = canvasTex(64, 512, (g) => { g.fillStyle = '#20313d'; g.fillRect(0, 0, 64, 512); for (let k = 0; k < 9; k++) { const v = g.createLinearGradient(k * 7.1, 0, k * 7.1 + 7, 0); v.addColorStop(0, '#5f7583'); v.addColorStop(0.5, '#b9cbd6'); v.addColorStop(1, '#4a5d69'); g.fillStyle = v; g.fillRect(k * 7.1 + 0.8, 0, 5.4, 512); } g.fillStyle = '#7e8d97'; for (let k = 0; k < 9; k++) g.fillRect(0, 22 + k * 58, 64, 9); });
    const licht = canvasTex(8, 128, (g) => { const v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, '#000'); v.addColorStop(0.18, '#444'); v.addColorStop(0.5, '#fff'); v.addColorStop(0.82, '#444'); v.addColorStop(1, '#000'); g.fillStyle = v; g.fillRect(0, 0, 8, 128); });
    kernM = new T.MeshStandardMaterial({ map: bild, roughness: 0.4, metalness: 0.4, emissive: 0x2f9dff, emissiveMap: licht, emissiveIntensity: 0.9 }); kernM.userData.lampMat = true;
    const im = new T.InstancedMesh(new T.BoxGeometry(0.214, 4.83, 0.214), kernM, orte.length); orte.forEach(([u, v], k) => im.setMatrixAt(k, new T.Matrix4().makeTranslation(u * TE, 8.32 + 2.415, v * TE))); im.frustumCulled = false; world.add(im); c.reg(im, 'brennstoff');
    // Steuerelemente: 61 Bündel, Verteilung angenommen. g = Gruppe, d = Tiefe bei Teillast
    const S = 'staebe', ce = orte.filter(([u, v]) => (u % 2 === 0 && v % 2 === 0) || [[3, 3], [1, 5], [5, 1], [1, 1]].some(([a2, b2]) => Math.abs(u) === a2 && Math.abs(v) === b2)); ce.forEach(([u, v]) => elemente.push({ x: u * TE, z: v * TE, g: (Math.abs(u) + Math.abs(v)) % 4 === 0 ? 1 : 0 }));
    const teile = [[0, 0.06, 0.02, 3.72, 0, 0]]; for (const [x, z] of [[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07], [0, -0.085], [0, 0.085], [-0.085, 0], [0.085, 0]]) teile.push([1, 0.011, 0, 3.72, x, z]);
    const geo = verbinde([...teile.slice(1).map(([, r, , h, x, z]) => new T.CylinderGeometry(r, r, h, 6).translate(x, h / 2, z)), new T.BoxGeometry(0.19, 0.05, 0.03).translate(0, 3.74, 0), new T.BoxGeometry(0.03, 0.05, 0.19).translate(0, 3.74, 0)]);
    stabNetz = new T.InstancedMesh(geo, mat(S, 'dunkel'), ce.length); stabNetz.frustumCulled = false; world.add(stabNetz); c.reg(stabNetz, S);
    // Antriebe auf dem Deckel: Gehäuse je Steuerelement, schwarzer Ring darum
    elemente.forEach(({ x, z }) => { const r = Math.hypot(x, z), y = 16.5 + 1.5 * Math.sqrt(1 - (r / 2.72) ** 2) - 0.05; stab(S, 'edel', [x, y, z], [x, 21.4, z], 0.055); stab(S, 'dblau', [x, 18.6, z], [x, 20.4, z], 0.1); });
    koerper(S, 'dblau', ...rohrwand(2.0, 2.1, 18.3, 21.7), SA, SE);
  }

  /* ---------- Vier Stränge: heißer Strang, Dampferzeuger, Pumpenbogen, Pumpe, kalter Strang ---------- */
  const DY = 16; { // DY = Unterkante der Dampferzeuger
    const D = 'dampferzeuger', K = 'pumpen', rr = 0.44;
    const ga = [...bogenprofil(1.8, 1.5, 1.5, -90, 0, 10, 0.01), [1.8, 11.4], [2.45, 13.2], [2.45, 20], ...bogenprofil(2.45, 1.5, 20, 0, 90, 10, 0.01)], gi = ga.map(([r, y], i) => (i < 11 ? [Math.max(0.01, r - 0.12 * r / 1.8), y + 0.12 * (1 - r / 1.8)] : [Math.max(0.01, r - 0.1), y > 20 ? y - 0.1 : y]));
    const heiss = [], kalt = [], bogen = [];
    DE.forEach(([x, z, sx, sz], k) => {
      const offen = k === 0, l = Math.hypot(x, z), u = [x / l, z / l]; if (offen) koerper(D, 'silber', ga, gi, 140, 400, { x, y: DY, z, sf: 'schnitt' }); else koerper(D, 'silber', ga, null, 0, 360, { x, y: DY, z });
      // Rohrboden, Trennwand der Wasserkammer, Rohrbündel, Abscheider
      const [hx, hz] = [x - u[0] * 0.92, z - u[1] * 0.92], [ax, az] = [x + u[0] * 0.92, z + u[1] * 0.92], [px, pz] = HP[k];
      if (offen) {
        koerper(D, 'stahl', ...rohrwand(0.01, 1.66, 1.5, 1.95), 0, 360, { x, y: DY, z }); { const o = quader(D, mat(D, 'stahl'), -0.03, 0.03, 0.12, 1.49, -1.45, 1.45); o.position.x += x; o.position.y += DY; o.position.z += z; o.rotation.y = -Math.atan2(u[1], u[0]); }
        const roh = []; for (const q of [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2]) for (const r of [0.22, 0.5, 0.78, 1.06, 1.34]) { if (Math.hypot(q, r) > 1.5) continue; const p = []; p.push(V3(-r, 1.95, q), V3(-r, 5, q), V3(-r, 9.6, q)); for (let w = 1; w < 8; w++) p.push(V3(-r * Math.cos(w / 8 * Math.PI), 9.6 + r * Math.sin(w / 8 * Math.PI), q)); p.push(V3(r, 9.6, q), V3(r, 5, q), V3(r, 1.95, q)); roh.push(new T.TubeGeometry(new T.CatmullRomCurve3(p, false, 'catmullrom', 0.2), 44, 0.045, 6)); }
        const o = lege(netz(verbinde(roh), mat(D, 'kupfer'), D), x, DY, z); o.rotation.y = -Math.atan2(u[1], u[0]); for (const y of [4, 6, 8]) koerper(D, 'stahl', ...rohrwand(1.52, 1.6, y, y + 0.08), 140, 400, { x, y: DY, z });
        for (let i = 0; i < 7; i++) { const w = i * 60 * RAD, r = i ? 1.35 : 0; stab(D, 'edel', [x + r * Math.cos(w), DY + 13.4, z + r * Math.sin(w)], [x + r * Math.cos(w), DY + 16.4, z + r * Math.sin(w)], 0.42); } for (let i = -2; i <= 2; i++) kasten(D, 'edel', x + i * 0.8 - 0.28, x + i * 0.8 + 0.28, DY + 17.4, DY + 19.4, z - 1.3, z + 1.3);
        // Strömung in den gezeigten Rohren und Dampf darüber
        const cs = u[0], sn = u[1], rohr = (r, q) => { const f = (a, b2, y) => [x + a * cs - b2 * sn, DY + y, z + a * sn + b2 * cs]; const p = [f(-r, q, 2)]; p.push(f(-r, q, 5), f(-r, q, 9.6)); for (let w = 1; w < 8; w++) p.push(f(-r * Math.cos(w / 8 * Math.PI), q, 9.6 + r * Math.sin(w / 8 * Math.PI))); p.push(f(r, q, 9.6), f(r, q, 5), f(r, q, 2)); return p; };
        faden([-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].flatMap((q) => [0.5, 1.06].map((r) => [q, r])).filter(([q, r]) => Math.hypot(q, r) < 1.5).map(([q, r]) => rohr(r, q)), 0.062, HEISS, 5, 0.8, 'primaer', { c2: KALT, deck: true });
        faden([[-0.9, 0.9], [0.1, 1.45], [1.2, 0.9], [-1.4, 0.2], [1.6, 0]].map(([a, b2]) => [[x + a * 0.8, DY + 11.5, z + b2 * 0.8], [x + a, DY + 14.5, z + b2], [x + a, DY + 17, z + b2], [x + a * 0.6, DY + 20, z + b2 * 0.6], [x, DY + 21.4, z]]), 0.07, DAMPF, 4, 0.8, 'dampf', { amp: 0.5 });
      }
      for (const e of [0, 1, 2]) { const w = (e * 120 + 30) * RAD; stab(D, 'stahl', [x + 2.05 * Math.cos(w), FL0, z + 2.05 * Math.sin(w)], [x + 2.05 * Math.cos(w), DY + 4.3, z + 2.05 * Math.sin(w)], 0.22); } koerper(D, 'stahl', ...rohrwand(offen ? 1.82 : 1.82, 2.3, 4.3, 4.7), offen ? 140 : 0, offen ? 400 : 360, { x, y: DY, z });
      heiss.push([[u[0] * 2.8, YL, u[1] * 2.8], [hx, YL, hz], [hx, DY + 0.22, hz]]); bogen.push([[ax, DY + 0.22, az], [ax, 11.6, az], [px, 11.6, pz], [px, 13.4, pz]]);
      const pl = Math.hypot(px, pz); kalt.push([[px - px / pl * 1.05, YL, pz - pz / pl * 1.05], [px / pl * 2.8, YL, pz / pl * 2.8]]);
      // Pumpe: Gehäuse, Laterne, Schwungrad, Motor
      koerper(K, 'edel', [[0.6, 13.3], [1.15, 13.7], [1.3, 14.3], [1.15, 14.9], [0.85, 15.3], [0.01, 15.3]], null, 0, 360, { x: px, z: pz }); koerper(K, 'stahl', [[1.1, 15.31], [1.1, 15.6], [0.7, 15.7], [0.7, 17.2], [1.2, 17.3], [1.2, 17.6], [0.01, 17.6]], null, 0, 360, { x: px, z: pz });
      koerper(K, 'blau', [[1.35, 17.61], [1.35, 22], [1.05, 22.4], [0.01, 22.4]], null, 0, 360, { x: px, z: pz }); koerper(K, 'dblau', [[1.42, 18.3], [1.42, 18.7]], null, 0, 360, { x: px, z: pz }); koerper(K, 'stahl', [[0.9, 22.41], [0.9, 23.1], [0.01, 23.1]], null, 0, 360, { x: px, z: pz });
      for (const e of [0, 1, 2]) { const w = (e * 120 + (sx > 0 ? 80 : 40)) * RAD; stab(K, 'stahl', [px + 1.5 * Math.cos(w), FL0, pz + 1.5 * Math.sin(w)], [px + 1.5 * Math.cos(w), 15.1, pz + 1.5 * Math.sin(w)], 0.16); } koerper(K, 'stahl', ...rohrwand(1.14, 1.7, 15.1, 15.3), 0, 360, { x: px, z: pz });
    });
    leitung(K, heiss, rr, HEISS, { f: 'silber', an: 'primaer', tempo: 3.2, je: 0.45, bogen: 1.2 }); leitung(K, bogen, rr, KALT, { f: 'silber', an: 'primaer', tempo: 3.2, je: 0.45, bogen: 1.0 }); leitung(K, kalt, rr, KALT, { f: 'silber', an: 'primaer', tempo: 3.2, je: 0.45 });
    // Wasser im Reaktor: außen hinab, unten wenden, durch den Kern hinauf, oben hinaus
    const q = []; for (const w of [139, 401]) { const a = P(2.25, w, 14.1); q.push([a, P(2.25, w, 11), P(2.25, w, 8.4), P(1.6, w, 6.9), P(0.7, w, 7.2), P(0.55, w, 8.1)]); } faden(q, 0.06, KALT, 5, 0.7, 'primaer', { deck: true });
    const h = []; for (const [x, z] of [[-1.5, 0.86], [-0.9, 1.33], [-0.35, 1.76], [0.35, 1.76], [0.9, 1.33], [1.5, 0.86]]) h.push([[x, 8.4, z], [x, 10.7, z], [x, 13.2, z], [x * 1.02, 14.2, z]]); faden(h, 0.05, KALT, 5, 0.9, 'primaer', { c2: HEISS, deck: true });
  }
  /* ---------- Druckhalter mit Abblasebehälter ---------- */
  const DH = [17.4, -0.4]; {
    const D = 'druckhalter', [x, z] = DH, pa = [...bogenprofil(1.35, 0.9, 10, -90, 0, 8, 0.01), [1.35, 22.4], ...bogenprofil(1.35, 0.9, 22.4, 0, 90, 8, 0.01)], pi = pa.map(([r, y]) => [Math.max(0.01, r - 0.13 * r / 1.35), y + (y < 10 ? 0.13 : y > 22.4 ? -0.13 : 0)]); koerper(D, 'silber', pa, pi, 140, 400, { x, z, sf: 'schnitt' });
    const w = new T.MeshPhysicalMaterial({ color: 0xff8a50, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }); w.userData.lampMat = true; const o = lege(netz(new T.CylinderGeometry(1.2, 1.2, 7.4, 28), w, D), x, 13.9, z); o.userData.noShadow = true; o.renderOrder = 2;
    for (let i = 0; i < 9; i++) { const a = i * 40 * RAD; stab(D, 'kupfer', [x + 0.75 * Math.cos(a), 9.6, z + 0.75 * Math.sin(a)], [x + 0.75 * Math.cos(a), 12, z + 0.75 * Math.sin(a)], 0.05); } koerper(D, 'stahl', ...rohrwand(1.37, 1.8, 11.4, 11.8), 0, 360, { x, z }); for (const e of [45, 165, 285]) { const a = P(1.65, e, 0); stab(D, 'stahl', [x + a[0], FL0, z + a[2]], [x + a[0], 11.4, z + a[2]], 0.18); }
    // Verbindungsleitung zum heißen Strang des vorderen rechten Dampferzeugers, Abblaseleitung
    const [dx, dz] = DE[0], l = Math.hypot(dx, dz), t = 7.2; leitung(D, [[x, 9.15, z], [x, 7.6, z], [dx / l * t, 7.6, z], [dx / l * t, 7.6, dz / l * t], [dx / l * t, YL - 0.42, dz / l * t]], 0.2, 0, { f: 'silber' });
    leitung(D, [[x, 23.25, z], [x, 24.2, z], [x, 24.2, z - 3.4], [x, 8.2, z - 3.4], [x, 8.2, z - 4.4], [x, 7.6, z - 4.4]], 0.14, 0, { f: 'edel' }); kessel(D, 'edel', x - 1.6, 6.6, 12, z - 5.6, 1.2, 'z'); for (const e of [-7.2, -4]) kasten(D, 'stahl', x - 2.2, x - 1, FL0, 5.6, z + e - 0.2, z + e + 0.2);
  }
  /* ---------- Notkühlung: 8 Druckspeicher, 4 Flutbecken im Ringraum ---------- */
  {
    const S = 'sicherheit'; for (const w of [188, 232, 308, 352]) for (const e of [-4, 4]) { const [x, , z] = P(23.9, w + e, 0); kessel(S, 'gruen', x, 17.6, 24.6, z, 1.25); koerper(S, 'stahl', ...rohrwand(0.9, 1.15, 17.01, 18.2), 0, 360, { x, z }); }
    // Flutbecken: gebogene Tanks im unteren Ringraum
    for (const w of [178, 226, 274, 322]) { koerper(S, 'edel', [[30.3, 0.4], [30.3, 7.4]], [[21.8, 0.4], [23.6, 7.4]], w, w + 38, { sf: 'edel' }); }
    for (const w of [221, 269, 317]) { const [x, , z] = P(28.2, w, 0); stab(S, 'blau', [x, 0.1, z], [x, 2.4, z], 0.7); stab(S, 'stahl', [x, 2.4, z], [x, 3.4, z], 0.4); }
  }
  leeren();

  /* =====================================================================
     DAMPF UND SPEISEWASSER zwischen Reaktorgebäude und Maschinenhaus
     ===================================================================== */
  const HX0 = -128, HX1 = -37.5, HZ0 = -40, HZ1 = 8, HH = 35, AY = 16.5, AZ = -16, DECK = 14; // Maschinenhaus, Turbinenachse, Oberkante Turbinentisch
  const VX = [-48.2, -52.8]; // Ventile am Hochdruckteil
  {
    const D = 'dampf', S = 'speisewasser', r = 0.4, [zs] = [DE[0][1]], xs = DE[0][0], top = DY + 21.3, h = 38.8, xr = 23.2, w0 = Math.asin(zs / xr) / RAD, aus = (z) => 180 + Math.asin(-z / xr) / RAD; // Abgangswinkel aus dem Ringweg bei gegebenem z
    const zum = (z, y, vx, vz) => [[-28, y, z], [vx, y, z], [vx, y, vz], [vx, AY + 1.5, vz]];
    // Westseite direkt, Ostseite hinter der Ringwand nördlich herum. Die Wege liegen in verschiedenen Höhen und kreuzen sich nicht
    const wege = [
      [[-xs, top, zs], [-xs, h, zs], [-xr, h, zs], [-xr, 31, zs], ...zum(zs, 31, VX[1], -10.4)],
      [[-xs, top, -zs], [-xs, h, -zs], [-xr, h, -zs], [-xr, 31, -zs], ...zum(-zs, 31, VX[0], -10.4)],
      [[xs, top, -zs], [xs, h, -zs], [xr, h, -zs], [xr, 33, -zs], ...ringweg(xr, 33, -w0 - 3, aus(-8.5) - 360), ...zum(-8.5, 33, VX[1], -21.6)],
      [[xs, top, zs], [xs, h, zs], [xr, h, zs], [xr, 31, zs], ...ringweg(xr, 31, w0 - 3, aus(-12.5) - 360), ...zum(-12.5, 31, VX[0], -21.6)],
    ];
    leitung(D, wege, r, DAMPF, { f: 'silber', tempo: 5, je: 0.16, bogen: 1.3 });
    // Armaturenkammer: Absperrventile, darüber Abblaseleitungen zu den Schalldämpfern auf dem Dach
    for (const [z, y] of [[zs, 31], [-zs, 31], [-8.5, 33], [-12.5, 31]]) { kasten(D, 'blau', -35.9, -34.3, y - 0.75, y + 0.75, z - 0.75, z + 0.75); stab(D, 'dunkel', [-35.1, y + 0.75, z], [-35.1, y + 1.9, z], 0.38); }
    leitung(D, [[zs, 31], [-zs, 31], [-8.5, 33], [-12.5, 31]].map(([z, y]) => [[-33.4, y + 0.3, z], [-33.4, 36.9, z]]), 0.22, 0, { f: 'silber' });
    for (const z of [zs, -zs, -8.5, -12.5]) { koerper(D, 'grau', [[1.1, 36.9], [1.35, 37.4], [1.35, 40.2], [0.9, 40.8], [0.01, 40.8]], null, 0, 360, { x: -33.6, z }); }
    // Speisewasser: Sammler in der Kammer, vier Leitungen zu den Dampferzeugern
    const f = 0.25, cx = -34.6, e2 = 2.4;
    leitung(S, [[-41.6, 11.9, 2.8], [-41.6, 22, 2.8], [cx, 22, 2.8]], 0.36, SPEISE, { f: 'edel', an: 'dampf', tempo: 3 }); leitung(S, [[cx, 22, zs + 0.3], [cx, 22, -12.8]], 0.36, SPEISE, { f: 'edel', tempo: 3 });
    leitung(S, [
      [[cx, 22, zs], [cx, 28, zs], [-18, 28, zs], [-18, 31, zs], [-xs - e2, 31, zs]], [[cx, 22, -zs], [cx, 28, -zs], [-18, 28, -zs], [-18, 31, -zs], [-xs - e2, 31, -zs]],
      [[cx, 22, -8.5], [cx, 28, -8.5], [-26, 28, -8.5], ...ringweg(xr, 28, aus(-8.5), 360 - w0 - 3), [xr, 28, -zs], [18, 28, -zs], [18, 31, -zs], [xs + e2, 31, -zs]],
      [[cx, 22, -12.5], [cx, 26.5, -12.5], [-26, 26.5, -12.5], ...ringweg(xr, 26.5, aus(-12.5), 360 + w0 - 3), [xr, 26.5, zs], [18, 26.5, zs], [18, 31, zs], [xs + e2, 31, zs]],
    ], f, SPEISE, { f: 'edel', tempo: 3 });
    // Baukörper: unten Beton, oben die Kammer
    const form = (d) => { const s = new T.Shape(), za = -19, zb = 7.8, R = RB + 0.05 + d; s.moveTo(HX1 + 0.05, za); for (let i = 0; i <= 12; i++) { const z = za + (zb - za) * i / 12; s.lineTo(-Math.sqrt(R * R - z * z), z); } s.lineTo(HX1 + 0.05, zb); s.closePath(); return s; }, ex = (y0, y1) => new T.ExtrudeGeometry(form(0), { depth: y1 - y0, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y1, 0);
    netz(ex(0.02, 20.5), mat(D, 'creme'), D); auf(netz(ex(20.52, 36.8), mat(D, 'weiss')), D);
  }

  /* =====================================================================
     MASCHINENHAUS
     ===================================================================== */
  const NDX = [-61, -72.6, -84.2], NL = 10, HDX = -50.5, GX = [-105, -91.5], rotor = new T.Group(); rotor.position.set(0, AY, AZ); world.add(rotor);
  // Drehkörper um die Turbinenachse. Winkel: 0 = unten, 90 = Süden, 180 = oben, 270 = Norden
  const welle = (part, f, A, B, a, b, { sf, x = 0, m, p } = {}) => { const g = dreh(A, B, a, b, 6), dr = (q) => q.rotateZ(-Math.PI / 2), l = [lege(netz(dr(g.haut), m || mat(part, f), part, p), x, p ? 0 : AY, p ? 0 : AZ)]; if (g.schnitt) l.push(lege(netz(dr(g.schnitt), mat(part, sf || f), part, p), x, p ? 0 : AY, p ? 0 : AZ)); return l; };
  const OBEN = [90, 180]; // Viertel, das in der offenen Ansicht fehlt: vorn oben
  const klappe = (part, f, A, B, x) => { const g = dreh(A, B, OBEN[0], OBEN[1], 6); auf(lege(netz(g.haut.rotateZ(-Math.PI / 2), mat(part, f), null), x, AY, AZ), part); };
  // Laufschaufeln: beide Fluten spiegelbildlich, Drehrichtung oben nach Norden
  const schaufeln = (part, x0, reihen, n) => { const m = mat(part, 'edel'), l = [], q = new T.Quaternion(), qt = new T.Quaternion(); for (const [d, h, t, w, tw] of reihen) for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const a = (k + (s > 0 ? 0.5 : 0)) / n * TAU; q.setFromAxisAngle(V3(1, 0, 0), a); qt.setFromAxisAngle(UP, -s * tw); l.push(new T.Matrix4().compose(V3(x0 + s * d, Math.cos(a) * (h + t) / 2, Math.sin(a) * (h + t) / 2), q.clone().multiply(qt), V3(w, t - h, 0.05))); }
    const im = new T.InstancedMesh(wuerfel, m, l.length); l.forEach((x, i) => im.setMatrixAt(i, x)); im.frustumCulled = false; rotor.add(im); c.reg(im, part); };
  const ro = (part, f, prof) => netz(new T.LatheGeometry(prof.map(([x, r]) => new T.Vector2(r, x)), 36).rotateZ(-Math.PI / 2), mat(part, f), part, rotor);
  const spiegel = (l) => [...l.map(([d, r]) => [-d, r]).reverse(), ...l]; // [Abstand von der Mitte, Radius] nach beiden Seiten
  {
    const U = 'turbine';
    // Hochdruckteil: silbern gedämmt, dicke Wände
    const ha = spiegel([[0.01, 2.0], [1.6, 2.0], [2.6, 1.75], [3.3, 1.2], [3.45, 0.7]]).map(([x, r]) => [r, x]), hi = spiegel([[0.01, 1.05], [1.5, 1.2], [2.3, 1.42], [3.0, 1.1], [3.4, 0.62]]).map(([x, r]) => [r, x]);
    welle(U, 'silber', ha, hi, 180, 450, { x: HDX, sf: 'schnitt' }); klappe(U, 'silber', ha, hi, HDX);
    schaufeln(U, HDX, Array.from({ length: 7 }, (_, i) => [0.45 + i * 0.27, 0.72, 0.95 + i * 0.045, 0.16, 0.5]), 44);
    ro(U, 'stahl', [[HDX - 4.6, 0.01], [HDX - 4.6, 0.36], [HDX - 2.6, 0.38], [HDX - 2.4, 0.72], [HDX + 2.4, 0.72], [HDX + 2.6, 0.38], [HDX + 4.2, 0.36], [HDX + 4.2, 0.01]]);
    for (const x of VX) for (const e of [-1, 1]) { const z = AZ + e * 5.6; stab(U, 'dblau', [x, AY - 1.1, z], [x, AY + 1.5, z], 0.75); stab(U, 'grau', [x, AY - 2.4, z], [x, AY - 1.1, z], 0.4); }
    leitung('dampf', VX.flatMap((x) => [-1, 1].map((e) => [[x, AY, AZ + e * 4.86], [x, AY, AZ + e * 3.1], [HDX + (x > HDX ? 0.55 : -0.55), AY, AZ + e * 3.1], [HDX + (x > HDX ? 0.55 : -0.55), AY, AZ + e * 1.95]])), 0.36, DAMPF, { f: 'silber', tempo: 4, je: 0.3 });
    // Niederdruckteile: dunkelgrüne Gehäuse mit Rippen, darin Leitschaufelträger und Läufer
    const R = 4.35, L = NL / 2, wand = 0.12, na = [[0.7, -L], [R, -L], [R, L], [0.7, L]], ni = [[0.7, -L + wand], [R - wand, -L + wand], [R - wand, L - wand], [0.7, L - wand]], tip = [1.62, 1.75, 1.92, 2.14, 2.42, 2.8], ab = [0.7, 1.15, 1.62, 2.12, 2.68, 3.35], hub = (i) => 1.15 + i * 0.05;
    for (const x of NDX) {
      welle(U, 'tgruen', na, ni, 180, 270, { x, sf: 'tgruen' }); klappe(U, 'tgruen', na, ni, x);
      for (let i = 0; i < 6; i++) { const q = -L + 0.9 + i * (NL - 1.8) / 5, A = [[R + 0.16, q - 0.09], [R + 0.16, q + 0.09]], B = [[R + 0.01, q - 0.09], [R + 0.01, q + 0.09]]; welle(U, 'tgruen', A, B, 180, 270, { x }); klappe(U, 'tgruen', A, B, x); }
      const inn = spiegel([[0.35, 1.66], ...ab.map((d, i) => [d, tip[i] + 0.06]), [3.7, 3.1]]).map(([d, r]) => [r, d]), aus = inn.map(([r, d]) => [Math.max(2.5, r + 0.22), d]); welle(U, 'grau', aus, inn, 180, 450, { x, sf: 'schnitt' });
      schaufeln(U, x, ab.map((d, i) => [d, hub(i), tip[i], 0.2 + i * 0.05, 0.42 + i * 0.06]), 48);
      ro(U, 'stahl', [[x - L - 0.8, 0.01], [x - L - 0.8, 0.45], [x - 3.9, 0.5], [x - 3.6, 1.42], [x - 0.5, 1.13], [x + 0.5, 1.13], [x + 3.6, 1.42], [x + 3.9, 0.5], [x + L + 0.8, 0.45], [x + L + 0.8, 0.01]]);
      for (const e of [-1, 1]) kasten(U, 'tgruen', x - L, x + L, DECK + 0.01, AY - 0.01, AZ + e * R - (e > 0 ? wand : 0), AZ + e * R + (e > 0 ? 0 : wand)); // senkrechte Seitenwände unter der Teilfuge
      for (const e of [-1, 1]) for (const s of [-1, 1]) kasten(U, 'tgruen', x + e * L - (e > 0 ? wand : 0), x + e * L + (e > 0 ? 0 : wand), DECK + 0.01, AY - 0.02, Math.min(AZ + s * 0.7, AZ + s * R), Math.max(AZ + s * 0.7, AZ + s * R));
    }
    for (const x of [-46.2, -55.2, -66.8, -78.4, -90.1]) { kasten(U, 'grau', x - 0.6, x + 0.6, DECK + 0.01, AY - 0.55, AZ - 1.2, AZ + 1.2); koerper(U, 'grau', ...rohrwand(0.5, 0.95, -0.55, 0.55), 0, 360, { m: mat(U, 'grau'), p: rotorStand(x) }); } // Lager
    // Dampf in den Fluten eines Niederdruckteils
    for (const x of NDX) faden([-1, 1].flatMap((s) => [100, 130, 160].map((w) => { const p = (d, r) => { const a = w * RAD; return [x + s * d, AY - r * Math.cos(a), AZ + r * Math.sin(a)]; }; return [p(0.2, 1.4), p(1.2, 1.5), p(2.2, 1.75), p(3.3, 2.1), p(4.1, 2.9), p(4.3, 3.8)]; })), 0.05, DAMPF, 4, 0.9, 'dampf', { amp: 0.6 });
  }
  function rotorStand(x) { const g = new T.Group(); g.position.set(x, AY, AZ); g.rotation.z = -Math.PI / 2; world.add(g); return g; }
  /* ---------- Wasserabscheider und Zwischenüberhitzer, Überströmleitungen ---------- */
  {
    const W = 'wazu', X = -43; for (const [e, z] of [[1, -7], [-1, -25]]) {
      kessel(W, 'silber', X, 1.6, 24, z, 2); for (const w of [45, 135, 225, 315]) { const a = P(1.6, w, 0); stab(W, 'stahl', [X + a[0], 0.2, z + a[2]], [X + a[0], 3, z + a[2]], 0.18); } for (const y of [6, 12, 18]) koerper(W, 'edel', ...rohrwand(2.01, 2.08, y, y + 0.25), 0, 360, { x: X, z });
      const xa = e > 0 ? HDX + 3 : HDX - 3; leitung(W, [[xa, AY - 1.4, AZ], [xa, 11.2, AZ], [xa, 11.2, z], [X - 1.95, 11.2, z]], 0.6, DAMPF, { f: 'silber', tempo: 3, je: 0.2 });
      const zr = AZ + e * 6.5, za = z; leitung(W, [[X, 23.9, za], [X, 26.4, za], [-55.4, 26.4, za], [-55.4, AY, za], [-55.4, AY, zr], [NDX[2], AY, zr]], 0.72, 0xff8a6a, { f: 'silber', tempo: 4, je: 0.18, bogen: 1.2 }); leitung(W, NDX.map((x) => [[x, AY, zr], [x, AY, AZ + e * 4.36]]), 0.6, 0xff8a6a, { f: 'silber', tempo: 3, je: 0.3 });
      const k = netz(new T.SphereGeometry(0.72, 20, 14), mat(W, 'silber'), W); k.position.set(NDX[2], AY, zr); for (const x of [-57.2, -66.8, -78.4]) kasten(W, 'stahl', x - 0.2, x + 0.2, DECK + 0.01, AY - 0.71, zr - 0.35, zr + 0.35);
    }
  }
  /* ---------- Kondensatoren mit Kühlwasser ---------- */
  {
    const K = 'kondensator', y0 = 3, y1 = 11.6, bz = 5.2; NDX.forEach((x, i) => {
      const X0 = x - 4.6, X1 = x + 4.6, t = 0.14; kasten(K, 'grau', X0, X1, y0, y0 + t, AZ - bz, AZ + bz); kasten(K, 'grau', X0, X0 + t, y0 + t, y1, AZ - bz, AZ + bz); kasten(K, 'grau', X0 + t, X1, y0 + t, y1, AZ - bz, AZ - bz + t); kasten(K, 'grau', X0 + t, X1, y0 + t, y1, AZ + bz - t, AZ + bz); if (i) kasten(K, 'grau', X1 - t, X1, y0 + t, y1, AZ - bz + t, AZ + bz - t); else auf(quader('', mat(K, 'grau'), X1 - t, X1, y0 + t, y1, AZ - bz + t, AZ + bz - t), K);
      for (const e of [-1, 1]) { kasten(K, 'grau', X0, X1, y1 + 0.01, DECK - 0.02, AZ + e * 4.4 - 0.07, AZ + e * 4.4 + 0.07); if (i || e < 0) kasten(K, 'grau', x + e * 4.53 - 0.07, x + e * 4.53 + 0.07, y1 + 0.01, DECK - 0.02, AZ - 4.32, AZ + 4.32); }
      for (const e of [-1, 1]) for (const h of [5, 7.4, 9.8]) kasten(K, 'stahl', X0, X1, h, h + 0.16, AZ + e * bz + (e > 0 ? 0.01 : -0.16), AZ + e * bz + (e > 0 ? 0.16 : -0.01)); // Rippen
      if (!i) for (let a = 0; a < 15; a++) for (let b = 0; b < 11; b++) if ((a + b) % 2 === 0 && Math.abs(a - 7) > 0) stab(K, 'kupfer', [X0 + 0.6 + a * 0.56, y0 + 1 + b * 0.55, AZ - bz + t], [X0 + 0.6 + a * 0.56, y0 + 1 + b * 0.55, AZ + bz - t], 0.1);
      kasten(K, 'dblau', X0 + 0.2, X1 - 0.2, y0 + 0.5, 6.85, AZ + bz + 0.2, AZ + bz + 1.4); kasten(K, 'dblau', X0 + 0.2, X1 - 0.2, 7.05, y1 - 0.4, AZ + bz + 0.2, AZ + bz + 1.4); kasten(K, 'dblau', X0 + 0.2, X1 - 0.2, y0 + 0.5, y1 - 0.4, AZ - bz - 1.4, AZ - bz - 0.2);
      for (const a of [-3.9, 3.9]) for (const e of [-4.4, 4.4]) kasten(K, 'stahl', x + a - 0.35, x + a + 0.35, 0.2, y0, AZ + e - 0.35, AZ + e + 0.35);
    });
    const zk = -6.3, zw = -2.9, yh = 2.65; leitung(K, [[-97, -0.4, 4.6], [-97, yh, 4.6], [-97, yh, zk], [NDX[0] - 2.4, yh, zk]], 1.2, KW_K, { f: 'blau', an: 'kuehl', tempo: 3, je: 0.16, bogen: 1.5 }); leitung(K, NDX.map((x) => [[x - 2.4, yh, zk], [x - 2.4, 5.4, zk], [x - 2.4, 5.4, AZ + bz + 1.4]]), 0.8, KW_K, { f: 'blau', an: 'kuehl', tempo: 3, bogen: 1.2 });
    leitung(K, [[NDX[0] + 2.4, yh, zw], [-92.4, yh, zw], [-92.4, yh, 4.6], [-92.4, -0.4, 4.6]], 1.2, KW_W, { f: 'blau', an: 'kuehl', tempo: 3, je: 0.16, bogen: 1.5 }); leitung(K, NDX.map((x) => [[x + 2.4, 9.1, AZ + bz + 1.4], [x + 2.4, 9.1, zw], [x + 2.4, yh, zw]]), 0.8, KW_W, { f: 'blau', an: 'kuehl', tempo: 3, bogen: 1.4 });
    for (const [x, z] of [[NDX[0] - 2.4, zk], [NDX[0] + 2.4, zw]]) { const o = netz(new T.SphereGeometry(1.2, 28, 18), mat(K, 'blau'), K); o.position.set(x, yh, z); } for (const x of [-64, -76, -88]) for (const z of [zk, zw]) kasten(K, 'betond', x - 0.4, x + 0.4, 0.2, yh - 1.12, z - 1, z + 1);
  }
  /* ---------- Kondensat- und Speisewasserstrecke ---------- */
  {
    const S = 'speisewasser', y = 0.72, r = 0.3; leitung(S, NDX.map((x) => [[x, 3, -13], [x, y, -13], [x, y, 0.6]]), 0.26, SPEISE, { f: 'edel', tempo: 2 }); leitung(S, [[NDX[2], y, 0.6], [-57.2, y, 0.6], [-57.2, y, 2.6]], r, SPEISE, { f: 'edel', tempo: 2 }); const kg = netz(new T.SphereGeometry(r, 16, 12), mat(S, 'edel'), S); kg.position.set(NDX[2], y, 0.6);
    const pumpe = (x, z) => { stab(S, 'blau', [x, 0.2, z], [x, 2.7, z], 0.6); stab(S, 'stahl', [x, 2.7, z], [x, 3.1, z], 0.35); stab(S, 'blau', [x, 3.1, z], [x, 4.7, z], 0.52); }; pumpe(-57.2, 3.2);
    for (const [a, b] of [[-71, -60.6], [-84.4, -74]]) { kessel(S, 'silber', (a + b) / 2, 2.1, 2.1 + b - a, 3.2, 1.05, 'x'); for (const e of [0.25, 0.75]) kasten(S, 'betond', a + (b - a) * e - 0.3, a + (b - a) * e + 0.3, 0.2, 1.1, 2.5, 3.9); }
    leitung(S, [[-57.8, 2.1, 3.2], [-60.7, 2.1, 3.2]], r, SPEISE, { f: 'edel', tempo: 2 }); leitung(S, [[-70.9, 2.1, 3.2], [-74.1, 2.1, 3.2]], r, SPEISE, { f: 'edel', tempo: 2 });
    leitung(S, [[-84.3, 2.1, 3.2], [-89.9, 2.1, 3.2], [-89.9, 5.8, 3.2], [-89.9, 5.8, -33], [-89.9, 16.6, -33]], r, SPEISE, { f: 'edel', tempo: 2 });
    kessel(S, 'silber', -76, 18.6, 62.6, -33, 2.1, 'x'); for (const x of [-60, -72, -84, -94]) kasten(S, 'stahl', x - 0.3, x + 0.3, DECK + 0.01, 17, -34.6, -31.4); for (const x of [-68, -80]) kessel(S, 'silber', x, 20.6, 23.4, -33, 0.9); // Speisewasserbehälter mit Entgasern
    leitung(S, [[-55.4, 16.6, -33], [-55.4, y, -33], [-55.4, y, 0.6], [-46, y, 0.6]], 0.36, SPEISE, { f: 'edel', tempo: 2 });
    [-53, -49.5, -46].forEach((x, i) => { leitung(S, [[x, y, 0.6], [x, y, 2]], r, i < 2 ? SPEISE : 0, { f: 'edel', tempo: 2 }); kasten(S, 'betond', x - 0.9, x + 0.9, 0.2, 0.36, 1.9, 7.2); { const o = netz(new T.CylinderGeometry(0.62, 0.62, 1.5, 24).rotateX(Math.PI / 2), mat(S, 'blau'), S); o.position.set(x, 1.05, 2.8); const m = netz(new T.CylinderGeometry(0.8, 0.8, 2.6, 24).rotateX(Math.PI / 2), mat(S, 'dblau'), S); m.position.set(x, 1.2, 5.6); stab(S, 'stahl', [x, 1.1, 3.5], [x, 1.1, 4.4], 0.14); } leitung(S, [[x, 1.6, 2.8], [x, 4, 2.8]], 0.24, i < 2 ? SPEISE : 0, { f: 'edel', tempo: 2 }); });
    leitung(S, [[-53.3, 4, 2.8], [-43.1, 4, 2.8]], 0.34, SPEISE, { f: 'edel', tempo: 2.6 }); kessel(S, 'silber', -41.6, 1, 12, 2.8, 1.5); for (const w of [45, 165, 285]) { const a = P(1.2, w, 0); stab(S, 'stahl', [-41.6 + a[0], 0.2, 2.8 + a[2]], [-41.6 + a[0], 2, 2.8 + a[2]], 0.12); }
  }
  /* ---------- Generator: Ständer, Wicklung in drei Farben, vierpoliger Läufer, Erreger, Ableitungen ---------- */
  {
    const G = 'generator', X = (GX[0] + GX[1]) / 2, L = (GX[1] - GX[0]) / 2; const a = [[0.6, -L], [2.2, -L], [2.3, -L + 0.15], [2.3, L - 0.15], [2.2, L], [0.6, L]], b = [[0.6, -L + 0.2], [2.1, -L + 0.2], [2.15, -L + 0.25], [2.15, L - 0.25], [2.1, L - 0.2], [0.6, L - 0.2]];
    welle(G, 'gruen', a, b, 180, 450, { x: X, m: Object.assign(mat(G, 'tgruen', { name: 'gehaeuse' }), { color: new T.Color(0x35695a) }), sf: 'tgruen' }); klappe(G, 'tgruen', a, b, X); huellen[huellen.length - 1].m.color.set(0x35695a);
    welle(G, 'grau', ...rohrwand(1.42, 2.0, -4.4, 4.4), 180, 450, { x: X, sf: 'edel' });
    const ph = ['gelb', 'gruen', 'blau']; for (let k = 0; k < 36; k++) { const w = k * 10 + 5; if (w > 90 && w < 180) continue; const y = AY - 1.34 * Math.cos(w * RAD), z = AZ + 1.34 * Math.sin(w * RAD); stab(G, ph[Math.floor(k / 3) % 3], [X - 5.3, y, z], [X + 5.3, y, z], 0.075); } // vierpolig: je Phase vier Gruppen
    for (const e of [-1, 1]) welle(G, 'kupfer', ...rohrwand(1.26, 1.72, e > 0 ? 4.6 : -5.4, e > 0 ? 5.4 : -4.6), 180, 450, { x: X });
    ro(G, 'stahl', [[X - 7.6, 0.01], [X - 7.6, 0.42], [X - 4.6, 0.42], [X - 4.5, 0.92], [X + 4.5, 0.92], [X + 4.6, 0.42], [X + 7.6, 0.42], [X + 7.6, 0.01]]); for (let p = 0; p < 4; p++) for (let k = -3; k <= 3; k++) { if (!k) continue; const w = p * Math.PI / 2 + Math.PI / 4 + k * 0.15, m = new T.Mesh(new T.BoxGeometry(8.8, 0.05, 0.09), mat(G, 'kupfer')); m.position.set(X, 0.93 * Math.cos(w), 0.93 * Math.sin(w)); m.rotation.x = w; rotor.add(m); c.reg(m, G); }
    welle(G, 'edel', [[0.6, -3], [1.2, -2.9], [1.2, 2.9], [0.6, 3]], [[0.5, -2.9], [1.1, -2.8], [1.1, 2.8], [0.5, 2.9]], 180, 450, { x: -109.6, sf: 'tgruen' }); klappe(G, 'edel', [[0.6, -3], [1.2, -2.9], [1.2, 2.9], [0.6, 3]], [[0.5, -2.9], [1.1, -2.8], [1.1, 2.8], [0.5, 2.9]], -109.6);
    ro(G, 'kupfer', [[-111.6, 0.01], [-111.6, 0.72], [-109.8, 0.72], [-109.8, 0.4], [-109.2, 0.4], [-109.2, 0.72], [-107.6, 0.72], [-107.6, 0.01]]); ro(G, 'stahl', [[-112.8, 0.01], [-112.8, 0.3], [-105.6, 0.3], [-105.6, 0.01]]); for (const x of [-105.8, -113.1]) kasten(G, 'grau', x - 0.35, x + 0.35, DECK + 0.01, AY - 0.45, AZ - 0.9, AZ + 0.9); kasten(G, 'grau', -112.6, -106.6, DECK + 0.01, DECK + 1.15, AZ - 1, AZ + 1); for (const x of [-103, -93.6]) kasten(G, 'grau', x - 0.5, x + 0.5, DECK + 0.01, DECK + 0.3, AZ - 2, AZ + 2);
  }
  /* ---------- Generatorableitungen, zwei Maschinentransformatoren, 380-kV-Leitung ---------- */
  const ZT = [-28, -4]; {
    const G = 'trafo', wege = []; for (let i = 0; i < 3; i++) { const x = -100.6 + i * 2.4, z = AZ - 2.2 + i * 2.2, y = 9.2 + i * 1.5, xi = -131.6 - i * 1.7; wege.push([[x, 14.3, z], [x, y, z], [xi, y, z]]); }
    leitung(G, wege, 0.45, STROM, { f: 'alu', an: 'strom', tempo: 6, je: 0.2, bogen: 0.8 }); const ast = []; for (let i = 0; i < 3; i++) for (const zt of ZT) { const z = AZ - 2.2 + i * 2.2, y = 9.2 + i * 1.5, xi = -131.6 - i * 1.7, zz = zt - 2 + i * 2; ast.push([[xi, y, z], [xi, y, zz], [-139.2, y, zz], [-139.2, 6.6, zz]]); } leitung(G, ast, 0.38, STROM, { f: 'alu', an: 'strom', tempo: 6, je: 0.2, bogen: 0.8 });
    for (let i = 0; i < 3; i++) { const o = netz(new T.SphereGeometry(0.48, 18, 12), mat(G, 'alu'), G); o.position.set(-131.6 - i * 1.7, 9.2 + i * 1.5, AZ - 2.2 + i * 2.2); }
    const BXS = [-162, -170, -178]; for (const zt of ZT) {
      kasten(G, 'betond', -148.5, -136.8, 0.03, 0.5, zt - 5, zt + 5); kasten(G, 'rotbraun', -146, -138, 1, 5.9, zt - 2.9, zt + 2.9); kasten(G, 'dunkel', -145.6, -138.4, 0.5, 1, zt - 2.2, zt + 2.2); for (let k = 0; k < 9; k++) for (const e of [-1, 1]) kasten(G, 'rotbraun', -145.7 + k * 0.9, -145.4 + k * 0.9, 1.4, 5.4, e > 0 ? zt + 2.92 : zt - 4.4, e > 0 ? zt + 4.4 : zt - 2.92); { const o = kessel(G, 'rotbraun', -142.4, 7, 11, zt + 1.6, 0.55, 'z'); void o; } kasten(G, 'rotbraun', -142.6, -142.2, 5.9, 6.6, zt - 0.4, zt + 3);
      for (let i = 0; i < 3; i++) { const z = zt - 2 + i * 2; stab(G, 'porzellan', [-139.2, 5.9, z], [-139.2, 6.7, z], 0.3); stab(G, 'porzellan', [-144.6, 5.9, z], [-144.6, 9.4, z], 0.28); leitung(G, [[-144.6, 9.3, z], [-144.6, 17, z], [BXS[i], 17, z], [BXS[i], 14.1, z]], 0.09, STROM, { f: 'alu', an: 'strom', tempo: 7, je: 0.12, bogen: 0.5 }); }
      for (const e of [-7.6, 7.6]) kasten(G, 'betond', -148.5, -136.8, 0.03, 8, zt + e - 0.2, zt + e + 0.2); // Brandschutzwände
    }
    BXS.forEach((x) => { stab(G, 'alu', [x, 14, -44], [x, 14, 2], 0.13); for (const z of [-40, -16, 0]) { kasten(G, 'grau', x - 0.2, x + 0.2, 0.05, 11, z - 0.2, z + 0.2); stab(G, 'porzellan', [x, 11, z], [x, 13.88, z], 0.16); } });
    // Freileitung zur Schaltanlage im Osten: Portal, Tragmaste, je Phase ein Seil mit Durchhang
    for (const z of [-44]) { for (const x of [-184, -156]) kasten(G, 'grau', x - 0.35, x + 0.35, 0.05, 21, z - 0.35, z + 0.35); kasten(G, 'grau', -184, -156, 21, 21.8, z - 0.35, z + 0.35); }
    const mast = (x, z, qx, qz, h = 44) => { const a = 2.7, o = 0.5; for (const s of [-1, 1]) for (const t of [-1, 1]) stab(G, 'grau', [x + s * a, 0, z + t * a], [x + s * o, h, z + t * o], 0.17); for (let k = 0; k < 7; k++) { const u = (q) => a - (a - o) * q / h, y0 = 1 + k * h / 7.6, y1 = y0 + h / 7.6, p = u(y0), q = u(y1); for (const [e, f, g, i2] of [[-p, -p, q, -q], [p, p, -q, q], [-p, p, -q, -q], [p, -p, q, q]]) stab(G, 'grau', [x + e, y0, z + f], [x + g, y1, z + i2], 0.09); } stab(G, 'grau', [x - qx * 9, 40, z - qz * 9], [x + qx * 9, 40, z + qz * 9], 0.34); };
    const s2 = Math.SQRT1_2, orte = [[-170, 20.6, -44, -1, 0, 8], [-170, 36, -160, -s2, s2, 8], [-14, 36, -160, 0, 1, 8], [150, 36, -160, s2, s2, 8], [196, 20.6, -92, 1, 0, 8]], fern = [[330, 20.6, -92, 1, 0, 8], [420, 36, -230, 0.8, 0.6, 8], [640, 36, -520, 0.8, 0.6, 8], [860, 36, -810, 0.8, 0.6, 8], [1080, 36, -1100, 0.8, 0.6, 8]];
    for (const l of [orte.slice(1, -1), fern.slice(1)]) for (const [x, , z, a, b] of l) mast(x, z, a, b);
    const seile = (l) => { const alle = []; for (let i = 0; i < 3; i++) { const p = l.map(([x, y, z, a, b, w]) => [x - a * w * (i - 1), y, z - b * w * (i - 1)]); l.forEach(([, y], k) => stab(G, 'porzellan', p[k], [p[k][0], y > 30 ? 39.8 : 21, p[k][2]], 0.13)); const q = []; for (let k = 1; k < p.length; k++) { const a = p[k - 1], b = p[k], L = Math.hypot(b[0] - a[0], b[2] - a[2]); for (let t = 0; t <= 10; t++) { if (k > 1 && !t) continue; const f = t / 10; q.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - L * 0.13 * f * (1 - f), a[2] + (b[2] - a[2]) * f]); } } alle.push(q); } netz(verbinde(alle.map((q) => rohrGeo(q, 0.09, 5, 0.1))), mat(G, 'alu'), G); return alle; };
    const a1 = seile(orte); FL.push([flow(verbinde(a1.map((q) => rohrGeo(q, 0.14, 5, 0.1))), 0.14, STROM, world, 0.05, { deck: true, amp: 0.9 }), 1.1, 'strom']); seile(fern); BXS.forEach((x) => stab(G, 'alu', [x, 14, -44], [x, 20.6, -44], 0.09));
    // Schaltanlage: nur grob
    for (const x of [196, 330]) { for (const z of [-92]) { for (const e of [-14, 14]) kasten(G, 'grau', x + e - 0.35, x + e + 0.35, 0.05, 21, z - 0.35, z + 0.35); kasten(G, 'grau', x - 14, x + 14, 21, 21.8, z - 0.35, z + 0.35); } }
    for (const z of [-64, -56, -48, -14, -6, 2]) { stab(G, 'alu', [180, 11, z], [346, 11, z], 0.14); for (let x = 184; x <= 344; x += 32) { kasten(G, 'grau', x - 0.25, x + 0.25, 0.05, 7.6, z - 0.25, z + 0.25); stab(G, 'porzellan', [x, 7.6, z], [x, 10.88, z], 0.17); } }
    for (const x of [196, 330]) [8, 0, -8].forEach((e, i) => { const X = x - e, z = -64 + i * 8; stab(G, 'alu', [X, 20.6, -92], [X, 14, -88], 0.08); stab(G, 'alu', [X, 14, -88], [X, 14, z], 0.08); stab(G, 'alu', [X, 14, z], [X, 11, z], 0.08); kasten(G, 'grau', X - 0.25, X + 0.25, 0.05, 7.6, -80.2, -79.8); stab(G, 'porzellan', [X, 7.6, -80], [X, 13.9, -80], 0.3); }); for (const x of [230, 262, 294]) [0, 1, 2].forEach((i) => { const X = x + i * 6; stab(G, 'alu', [X, 14.5, -64 + i * 8], [X, 14.5, -14 + i * 8], 0.08); for (const z of [-64 + i * 8, -14 + i * 8]) stab(G, 'alu', [X, 11, z], [X, 14.5, z], 0.08); for (const z of [-36, -26]) { kasten(G, 'grau', X - 0.3, X + 0.3, 0.05, 6, z - 0.3, z + 0.3); stab(G, 'porzellan', [X, 6, z], [X, 14.4, z], 0.32); } });
  }
  /* ---------- Halle: Böden, Turbinentisch, Stützen, Kran ---------- */
  {
    const H = 'maschinenhaus', y = [DECK - 0.6, DECK]; kasten(H, 'betond', HX0 + 0.3, HX1 - 0.3, 0.03, 0.2, HZ0 + 0.3, HZ1 - 0.3);
    for (const [a, b, d, e] of [[HX0 + 0.4, HX1 - 0.4, HZ0 + 0.4, -27.3], [HX0 + 0.4, -114, -27.28, -4], [-113.98, -46, -27.28, -23.7]]) kasten(H, 'fliese', a, b, ...y, d, e);
    for (const [a, b, d, e] of [[-113.6, -46, -23.4, -20.6], [-113.6, -46, -11.4, -8.6], [-113.6, -89.4, -20.58, -11.42], [-79.18, -77.62, -20.58, -11.42], [-67.58, -66.02, -20.58, -11.42], [-55.98, -54.4, -20.58, -11.42], [-47.1, -46, -20.58, -11.42]]) kasten(H, 'beton', a, b, DECK - 1.2, DECK, d, e);
    for (const x of [-46.6, -66.8, -78.4, -94, -103, -112]) for (const z of [-22.4, -9.6]) kasten(H, 'beton', x - 0.55, x + 0.55, 0.2, DECK - 1.21, z - 0.6, z + 0.6);
    for (let x = HX0 + 1; x <= HX1; x += 8.85) { kasten(H, 'creme', x - 0.4, x + 0.4, 0.2, HH - 0.6, HZ0 + 0.41, HZ0 + 1.3); kasten(H, 'creme', x - 0.35, x + 0.35, 24, 24.9, HZ0 + 1.31, HZ0 + 2.2); }
    kasten(H, 'stahl', HX0 + 0.6, HX1 - 0.6, 24.91, 25.9, HZ0 + 1.35, HZ0 + 2.1); for (let x = -120; x <= -60; x += 15) kasten(H, 'beton', x - 0.4, x + 0.4, 0.2, DECK - 0.62, -30.4, -29.6);
    // Geländer am Rand des hinteren Bodens
    for (const h of [0.55, 1.1]) stab(H, 'gelb', [-113.9, DECK + h, -23.8], [-46.1, DECK + h, -23.8], 0.03); for (let x = -113.5; x < -46; x += 3.4) stab(H, 'gelb', [x, DECK, -23.8], [x, DECK + 1.1, -23.8], 0.03);
    leeren();
    // Vorn: Boden, Stützen, Kranbahn und Dachträger gehören zur Hülle
    kasten(H, 'fliese', -113.98, -46, ...y, -8.58, HZ1 - 0.4); for (let x = HX0 + 1; x <= HX1; x += 8.85) { kasten(H, 'creme', x - 0.4, x + 0.4, 0.2, HH - 0.6, HZ1 - 1.3, HZ1 - 0.41); kasten(H, 'grau', x - 0.25, x + 0.25, HH - 2.4, HH - 0.6, HZ0 + 1.31, HZ1 - 1.31); } kasten(H, 'stahl', HX0 + 0.6, HX1 - 0.6, 24.91, 25.9, HZ1 - 2.1, HZ1 - 1.35);
    leeren((o, p) => auf(o, p));
    for (const e of [-1.6, 1.6]) kasten(H, 'gelb', -119 + e - 0.45, -119 + e + 0.45, 26.6, 28.8, HZ0 + 1.5, HZ1 - 1.5); for (const z of [HZ0 + 1.72, HZ1 - 1.72]) kasten(H, 'gelb', -122, -116, 25.92, 26.58, z - 0.35, z + 0.35); kasten(H, 'dunkel', -121, -117, 28.82, 30.2, -18, -13.5); for (const q of [-0.3, 0.3]) stab(H, 'schwarz', [-119 + q, 21, -16], [-119 + q, 28.8, -16], 0.05); kasten(H, 'gelb', -119.7, -118.3, 20, 21, -16.5, -15.5);
    // Außenhaut: helle Bleche, Dach mit Lüftern
    const blech = canvasTex(256, 64, (g) => { g.fillStyle = '#d9dcda'; g.fillRect(0, 0, 256, 64); for (let k = 0; k < 32; k++) { g.fillStyle = k % 2 ? 'rgba(255,255,255,.35)' : 'rgba(70,78,84,.16)'; g.fillRect(k * 8, 0, 4, 64); } g.fillStyle = 'rgba(50,56,60,.35)'; g.fillRect(0, 0, 256, 1); }); blech.wrapS = blech.wrapT = T.RepeatWrapping;
    const wand = (x0, x1, z0, z1, n) => { const m = mat(H, 'weiss', { name: 'w' + n.join('') }), t = blech.clone(); t.repeat.set((x1 - x0 + z1 - z0) / 16, HH / 9); m.map = t; auf(quader('', m, x0, x1, 0.05, HH, z0, z1), H, { wand: n }); }; const t = 0.35;
    wand(HX0, HX1, HZ1 - t, HZ1, [0, 0, 1]); wand(HX0, HX1, HZ0, HZ0 + t, [0, 0, -1]); wand(HX0, HX0 + t, HZ0 + t, HZ1 - t, [-1, 0, 0]); wand(HX1 - t, HX1, HZ0 + t, HZ1 - t, [1, 0, 0]);
    auf(quader('', mat(H, 'betond', { name: 'dach' }), HX0 - 0.2, HX1 + 0.05, HH + 0.01, HH + 0.7, HZ0 - 0.2, HZ1 + 0.2), H, { wand: [0, 1, 0] });
    for (let i = 0; i < 10; i++) for (const z of [-32, -16, 0]) { const x = HX0 + 5 + i * 8.9; stab(H, 'dunkel', [x, HH + 0.72, z], [x, HH + 2, z], 1.15); stab(H, 'hell', [x, HH + 2, z], [x, HH + 2.7, z], 1.6); }
    leeren((o, p) => auf(o, p, { wand: [0, 1, 0] }));
  }

  /* =====================================================================
     NEBENGEBÄUDE, KAMIN, KÜHLTURM, GELÄNDE
     ===================================================================== */
  const lamelle = canvasTex(256, 128, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 128); for (let k = 0; k < 32; k++) { g.fillStyle = 'rgba(60,44,30,.30)'; g.fillRect(k * 8, 0, 3, 128); } g.fillStyle = 'rgba(40,30,20,.35)'; g.fillRect(0, 0, 256, 3); }); lamelle.wrapS = lamelle.wrapT = T.RepeatWrapping;
  const haus = (part, x0, x1, y1, z0, z1, { f = 'beige', offen = true, rest = 0.1, attika = true } = {}) => {
    const m = mat(part, f, { name: [x0, z0].join() }); if (f === 'beige') { m.map = lamelle.clone(); m.map.repeat.set((x1 - x0) / 12, y1 / 8); }
    const o = quader('', m, x0, x1, 0.04, y1, z0, z1), d = quader('', mat(part, 'betond', { name: 'd' + [x0, z0].join() }), x0 - 0.15, x1 + 0.15, y1 + 0.01, y1 + (attika ? 0.6 : 0.3), z0 - 0.15, z1 + 0.15); for (const q of [o, d]) { if (offen) auf(q, part || null, { rest }); else if (part) c.reg(q, part); } return o;
  };
  /* ---------- Hilfsanlagengebäude (L-förmig um die Kuppel) mit Behältern und Filtern, Fortluftkamin ---------- */
  {
    const H = 'hilfsanlage'; haus(H, 33.2, 66, 24, -46, 33); haus(H, -8, 33.18, 24, -46, -33.2); haus(H, 40, 60, 27.5, -40, -22);
    kasten(H, 'beton', 33.6, 65.6, 0.06, 0.3, -45.6, 32.6); kasten(H, 'beton', 33.6, 65.6, 11, 11.4, -45.6, 32.6); for (let k = 0; k < 5; k++) kessel(H, 'edel', 39.5, 0.5, 9.5, -16 + k * 6.4, 2.2); for (let k = 0; k < 4; k++) { kessel(H, 'gruen', 60, 0.5, 7, -14 + k * 5, 1.5); kasten(H, 'grau', 45, 55, 11.5, 15.5, -14 + k * 9, -9 + k * 9); }
    leitung(H, [0, 1, 2, 3].map((k) => [[45, 14, -11.5 + k * 9], [42, 14, -11.5 + k * 9], [42, 19, -11.5 + k * 9]]), 0.7, 0, { f: 'alu', bogen: 1 }); leitung(H, [[42, 19, 16.4], [42, 19, -19], [74, 19, -19], [74, 19, -15]], 1, 0xb9d2dd, { f: 'alu', an: 'immer', tempo: 4, je: 0.12, bogen: 1.8 });
    const kx = 74, kz = -15, prof = [[6, 0.03], [4.3, 18], [3.2, 40], [2.5, 70], [2.2, 110], [2.1, 159.4]]; koerper(H, 'hell', prof, prof.map(([r, y]) => [r - 0.3, y]), 0, 360, { x: kx, z: kz, schritt: 12 }); for (const y of [52, 104, 152]) koerper(H, 'grau', ...rohrwand(2.75 + (y < 60 ? 0.6 : 0), 4.2, y, y + 0.25), 0, 360, { x: kx, z: kz }); koerper(H, 'dunkel', ...rohrwand(1.8, 2.25, 159.41, 160.2), 0, 360, { x: kx, z: kz });
  }
  /* ---------- Schaltanlagengebäude mit Warte ---------- */
  {
    const W = 'warte', x0 = -15, x1 = 57, z0 = -72, z1 = -47.2; haus(W, x0, x1, 27, z0, z1, { rest: 0 }); haus(W, 2, 24, 31, -66, -52, { rest: 0 });
    for (const y of [0.05, 6.6, 13.2, 18.6]) kasten(W, 'hell', x0 + 0.5, x1 - 0.5, y, y + 0.35, z0 + 0.5, z1 - 0.5); for (const y of [0.42, 6.97, 13.57]) for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) kasten(W, i % 3 ? 'hell' : 'grau', x0 + 4 + i * 7.4, x0 + 9.4 + i * 7.4, y, y + 2.3, z0 + 4 + j * 5.4, z0 + 5 + j * 5.4);
    // Warte im obersten Geschoss: halbrundes Pult vor halbrunder Wand mit Anzeigen
    const y = 18.97, X = 21, Z = -57; koerper(W, 'creme', ...rohrwand(5.4, 6.4, y, y + 0.95), 180, 360, { x: X, z: Z }); koerper(W, 'dunkel', ...rohrwand(5.5, 6.3, y + 0.96, y + 1.02), 182, 358, { x: X, z: Z });
    const tafel = canvasTex(1024, 128, (g) => { g.fillStyle = '#d8d3c2'; g.fillRect(0, 0, 1024, 128); for (let i = 0; i < 64; i++) for (let j = 0; j < 7; j++) { const v = rnd(); g.fillStyle = v < 0.45 ? '#8d8a7e' : v < 0.6 ? '#2f7f55' : v < 0.68 ? '#c23b2a' : v < 0.8 ? '#e0a92a' : '#efece0'; g.fillRect(i * 16 + 3, j * 17 + 8, 10, 9); } }), tm = mat(W, 'weiss', { name: 'tafel', side: T.DoubleSide }); tm.map = tafel; tm.map.wrapS = T.RepeatWrapping; { const o = netz(new T.CylinderGeometry(9.6, 9.6, 3.4, 48, 1, true, Math.PI / 2, Math.PI), tm, W); o.position.set(X, y + 1.9, Z); o.scale.x = 1; }
    for (const [a, b] of [[-2.2, 0.6], [2.2, 0.6], [0, 1.6]]) kasten(W, 'hell', X + a - 0.9, X + a + 0.9, y, y + 0.78, Z - 1.2 + b, Z - 0.3 + b); for (const w of [205, 240, 270, 300, 335]) { const p = P(4.6, w, 0); stab(W, 'dblau', [X + p[0], y, Z + p[2]], [X + p[0], y + 0.5, Z + p[2]], 0.28); stab(W, 'dblau', [X + p[0], y + 0.5, Z + p[2]], [X + p[0], y + 1.25, Z + p[2]], 0.2); }
  }
  /* ---------- Notstromdiesel im Norden, Notspeisegebäude im Süden ---------- */
  {
    const S = 'sicherheit', diesel = (x, z, d) => { kasten(S, 'betond', x - 1.6, x + 1.6, 0.35, 0.9, z - d * 5.2, z + d * 5.2); kasten(S, 'gruen', x - 1.1, x + 1.1, 0.92, 2.6, Math.min(z, z + d * 4.8), Math.max(z, z + d * 4.8)); for (const e of [-0.65, 0.65]) kasten(S, 'dunkel', x + e - 0.35, x + e + 0.35, 2.61, 3.2, Math.min(z + d * 0.3, z + d * 4.4), Math.max(z + d * 0.3, z + d * 4.4)); const g = netz(new T.CylinderGeometry(1.1, 1.1, 3.4, 24).rotateX(Math.PI / 2), mat(S, 'blau'), S); g.position.set(x, 2.02, z - d * 2.6); leitung(S, [[x, 3.2, z + d * 2.4], [x, 7.4, z + d * 2.4]], 0.3, 0, { f: 'silber' }); };
    haus(S, 7, 39, 13, -117, -87); kasten(S, 'beton', 7.4, 38.6, 0.06, 0.34, -116.6, -87.4); for (let k = 0; k < 4; k++) { diesel(11.4 + k * 7.8, -101, 1); stab(S, 'grau', [11.4 + k * 7.8, 13.7, -98.6], [11.4 + k * 7.8, 18, -98.6], 0.45); }
    haus(S, -22, 39, 9, 58, 97, { f: 'creme' }); kasten(S, 'beton', -21.6, 38.6, 0.06, 0.34, 58.4, 96.6); for (let k = 0; k < 4; k++) { diesel(-14 + k * 15, 76, 1); kessel(S, 'edel', -7 + k * 15, 0.5, 7.4, 68, 2.4); }
  }
  // Übrige Gebäude: nur Baukörper
  for (const [x0, x1, h, z0, z1, f] of [[-132, -72, 11, -132, -98, 'hell'], [-70, -44, 11, -132, -42, 'hell'], [-24, -4, 9, -120, -92, 'hell'], [48, 74, 12, -132, -104, 'beige'], [74, 104, 12, -52, -36, 'beige'], [88, 106, 9, -17, 32, 'hell'], [70, 104, 10, 60, 100, 'beige'], [-76, -44, 8, 62, 92, 'hell'], [-150, -128, 9, 62, 92, 'hell'], [-122, -104, 7, 68, 92, 'beige']]) haus('', x0, x1, h, z0, z1, { f, offen: false, attika: false });
  for (const [x0, x1, h, z0, z1] of [[212, 290, 34, 170, 214], [184, 211, 44, 176, 236], [160, 183, 26, 174, 228]]) haus('', x0, x1, h, z0, z1, { f: 'hell', offen: false }); // Isar 1, nur angedeutet

  /* ---------- Kühlturm: Hyperboloid auf schrägen Stützen ---------- */
  const TX = -78, TZ = 219, KH = 165, YE = 11, rT = (y) => (y < 128 ? 41 * Math.sqrt(1 + ((128 - y) / 87.8) ** 2) : 41 * Math.sqrt(1 + ((y - 128) / 117) ** 2)); let tropfen = null; const schwaden = [], graben = []; {
    const K = 'kuehlturm', aus = [], inn = []; for (let i = 0; i <= 40; i++) { const y = YE + (KH - YE) * i / 40; aus.push([rT(y), y]); inn.push([rT(y) - 0.5, y]); }
    const m = mat(K, 'weiss', { name: 'schale' }); m.color.set(0xc9c5ba); m.map = canvasTex(1024, 1024, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(80,74,64,${0.02 + rnd() * 0.05})`; g.fillRect(rnd() * 1024, 0, 3 + rnd() * 10, 200 + rnd() * 800); } g.fillStyle = 'rgba(60,55,48,.10)'; for (let y = 0; y < 1024; y += 13) g.fillRect(0, y, 1024, 1); }); m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(1 / 90, 1 / KH);
    const g = dreh(aus, inn, 0, 360, 3); auf(lege(netz(g.haut, m), TX, 0, TZ), K, { rest: 0.24 }); koerper(K, 'beton', ...rohrwand(rT(KH) - 0.6, rT(KH) + 0.7, KH - 0.6, KH + 0.4), 0, 360, { x: TX, z: TZ, schritt: 4 });
    for (let k = 0; k < 52; k++) { const a = k / 52 * TAU, b = a + TAU / 52 * 0.5; stab(K, 'beton', [TX + rT(0) * Math.cos(a), 0, TZ + rT(0) * Math.sin(a)], [TX + (rT(YE) - 0.3) * Math.cos(a), YE + 0.4, TZ + (rT(YE) - 0.3) * Math.sin(a)], 0.55); void b; }
    koerper(K, 'betond', ...rohrwand(79, 79.5, 0.03, 4.5), 0, 360, { x: TX, z: TZ, schritt: 4 }); koerper(K, 'beton', ...rohrwand(74.6, 75.2, 0.03, 1.4), 0, 360, { x: TX, z: TZ, schritt: 4 });
    const w = new T.MeshStandardMaterial({ color: 0x24506b, roughness: 0.1, metalness: 0.3 }); { const o = netz(new T.CircleGeometry(74.5, 96).rotateX(-Math.PI / 2), w, K); o.position.set(TX, 0.9, TZ); }
    // Rieselplatten, Verteilrohre auf 18 m, Steigschacht
    const rs = mat(K, 'dblau', { name: 'riesel' }); rs.color.set(0x7c919c); auf(lege(netz(new T.CylinderGeometry(rT(14) - 1.2, rT(12) - 1.2, 3.2, 96), rs), TX, 13.2, TZ), K, { rest: 0.55 }); stab(K, 'beton', [TX, 0.9, TZ], [TX, 18.6, TZ], 3.4); for (let d = -56; d <= 56; d += 8) { const q = Math.sqrt(60 * 60 - d * d); stab(K, 'blau', [TX - q, 18, TZ + d], [TX + q, 18, TZ + d], 0.35); } stab(K, 'blau', [TX, 18.2, TZ - 58], [TX, 18.2, TZ + 58], 1);
    const n = 520, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const r = Math.sqrt((i * 0.61803) % 1) * 66, a = i * 2.39996; pos.set([TX + Math.cos(a) * r, 1 + ((i * 0.754) % 1) * 10, TZ + Math.sin(a) * r], i * 3); } const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); tropfen = { m: new T.PointsMaterial({ color: 0x9fd4ff, size: 0.6, transparent: true, opacity: 0, depthWrite: false }), g: pg, n }; const pp = new T.Points(pg, tropfen.m); pp.frustumCulled = false; world.add(pp);
    haus(K, -110, -58, 9, 127, 140, { f: 'hell', offen: false });
    // Kühlwasserleitungen im Boden zwischen Halle und Kühlturm: in der offenen Ansicht freigelegt
    const e0 = world.children.length; quader('', mat('', 'schwarz', { name: 'graben' }), -99.2, -90.2, 0.03, 0.09, 8.3, 126.9);
    leitung('', [[-92.4, 0.3, 8.4], [-92.4, 0.3, 126.9]], 1.2, KW_W, { f: 'blau', an: 'erd', tempo: 5, je: 0.1 }); leitung('', [[-97, 0.3, 126.9], [-97, 0.3, 8.4]], 1.2, KW_K, { f: 'blau', an: 'erd', tempo: 5, je: 0.1 }); graben.push(...world.children.slice(e0));
    const weich = canvasTex(64, 64, (g2) => { const r = g2.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = r; g2.fillRect(0, 0, 64, 64); }); for (let i = 0; i < 44; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: weich, color: 0xf2f4f6, transparent: true, opacity: 0, depthWrite: false, rotation: i })); s.renderOrder = 5; s.userData = { f: i / 44, a: i * 2.4, r: 6 + (i * 7) % 22 }; world.add(s); schwaden.push(s); }
  }
  leeren();

  /* ---------- Licht für die Nachtansicht ---------- */
  const lampen = [], licht = []; let fleck = null; {
    const lm = M.cab(); lm.color.set(0xfff1d6); lm.emissive.set(0xffe2b0); lm.emissiveIntensity = 0; lm.userData.lampMat = true; lampen.push(lm); const l = []; for (let x = -122; x < -40; x += 9) l.push([x, 32.3, HZ0 + 3, 4, 0.14, 0.7]); for (let w = 190; w < 360; w += 20) { const p = P(19.7, w, 39); l.push([p[0], p[1], p[2], 1.2, 0.2, 1.2]); } for (let i = 0; i < 6; i++) l.push([2 + i * 7.6, 24.4, -60, 3, 0.1, 0.5]); const im = new T.InstancedMesh(wuerfel, lm, l.length); l.forEach(([x, y, z, a, b, d], i) => im.setMatrixAt(i, new T.Matrix4().compose(V3(x, y, z), q0, V3(a, b, d)))); im.frustumCulled = false; im.userData.lamp = true; world.add(im);
    // Laternen an den Werksstraßen, darunter weiche Lichtflecken
    const mast = new T.MeshStandardMaterial({ color: 0x6d757c, roughness: 0.6 }), lat = []; for (let x = -140; x <= 104; x += 30.5) lat.push([x, 44.6, 0, 1], [x, 102.6, 0, 1], [x, -136.6, 0, -1]); for (let z = -108; z <= 24; z += 33) lat.push([-161.4, z, 1, 0], [108.6, z, 1, 0]);
    const im1 = new T.InstancedMesh(duenn, mast, lat.length), im2 = new T.InstancedMesh(wuerfel, lm, lat.length); lat.forEach(([x, z, a, b], i) => { im1.setMatrixAt(i, new T.Matrix4().compose(V3(x, 4, z), q0, V3(0.12, 8, 0.12))); im2.setMatrixAt(i, new T.Matrix4().compose(V3(x + a * 0.6, 8.08, z + b * 0.6), q0, V3(a ? 1.5 : 0.5, 0.14, b ? 1.5 : 0.5))); });
    fleck = new T.InstancedMesh(new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, map: canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.5, '#555'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }) }), lat.length); lat.forEach(([x, z, a, b], i) => fleck.setMatrixAt(i, new T.Matrix4().compose(V3(x + a * 3, 0.12, z + b * 3), q0, V3(15, 1, 15)))); fleck.userData.fx = true; fleck.visible = false; im2.userData.lamp = true; for (const o of [im1, im2, fleck]) { o.frustumCulled = false; world.add(o); }
    const rot = new T.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 0, roughness: 0.3 }); rot.userData.lampMat = true; lampen.push(rot); for (const [x, y, z] of [[74, 160.8, -15], ...[0, 1, 2, 3].map((k) => { const p = P(rT(KH) + 0.4, k * 90 + 45, 0); return [TX + p[0], KH + 0.9, TZ + p[2]]; })]) { const o = new T.Mesh(new T.SphereGeometry(0.7, 12, 8), rot); o.position.set(x, y, z); o.userData.lamp = true; world.add(o); }
    for (const [x, y, z, st, w] of [[-60, 30, -6, 900, 80], [-100, 30, -8, 800, 80], [0, 36, 8, 900, 70], [6, 14, 12, 260, 40]]) { const p = new T.PointLight(0xffe8c8, 0, w, 1.6); p.position.set(x, y, z); p.userData.st = st; p.visible = false; world.add(p); licht.push(p); }
  }

  /* ---------- Gelände: Straßen und befestigte Flächen, Wiese bleibt durchsichtig ---------- */
  const GX0 = -205, GZ0 = -205, GX1 = 365, GZ1 = 310; const boden = canvasTex(2280, 2060, (g, w, h) => {
    const k = 4, X = (x) => (x - GX0) * k, Z = (z) => (z - GZ0) * k, r = (f, a, b, d, e) => { g.fillStyle = f; g.fillRect(X(a), Z(b), (d - a) * k, (e - b) * k); }; g.clearRect(0, 0, w, h);
    const F = '#8d8a83', A = '#45474a'; r(F, -152, -138, 110, 46); r(F, -152, 56, 110, 104); r('#a39f95', 172, -98, 356, 12); r(F, 150, 160, 300, 246); r('#9b9890', -152, -46, -132, 14); r('#a39f95', -186, -46, -152, 6); r(F, -114, 104, -54, 142);
    for (const q of [[-160, -148, 118, -138], [-160, 46, 118, 56], [-160, -148, -152, 112], [110, -148, 118, 310], [-160, 104, 118, 112], [30, -205, 38, -138], [110, 140, 365, 148], [148, -108, 156, 148], [118, -108, 156, -100]]) r(A, ...q);
    g.fillStyle = A; g.beginPath(); g.arc(X(TX), Z(TZ), 92 * k, 0, TAU); g.arc(X(TX), Z(TZ), 85 * k, 0, TAU, true); g.fill(); r(A, 30, 215, 118, 222); r(A, 12, 208, 34, 222);
    g.fillStyle = 'rgba(40,40,38,.05)'; for (let i = 0; i < 1500; i++) { const x = rnd() * w, z = rnd() * h; if (g.getImageData && i < 0) continue; g.globalCompositeOperation = 'source-atop'; g.fillRect(x, z, 4 + rnd() * 26, 2 + rnd() * 10); } g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(240,240,236,.6)'; g.lineWidth = 1.4; g.setLineDash([16, 16]); for (const [a, b, d, e] of [[34, -205, 34, -148], [114, 60, 114, 310], [120, 144, 365, 144]]) { g.beginPath(); g.moveTo(X(a), Z(b)); g.lineTo(X(d), Z(e)); g.stroke(); } });
  const platte = new T.Mesh(new T.PlaneGeometry(GX1 - GX0, GZ1 - GZ0).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: boden, roughness: 0.95, alphaTest: 0.5 })); platte.position.set((GX0 + GX1) / 2, 0.02, (GZ0 + GZ1) / 2); platte.userData.noShadow = true; world.add(platte);

  /* =====================================================================
     LUPE: dunkle Bühne hoch über der Anlage. Darin spaltet ein Neutron einen Urankern
     ===================================================================== */
  const LP = V3(0, 700, 0), lupe = new T.Group(); lupe.position.copy(LP); lupe.visible = false; world.add(lupe);
  const raum = new T.Mesh(new T.SphereGeometry(12, 40, 24), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uA; varying vec3 vP; void main(){ float h = vP.y * .5 + .5; gl_FragColor = vec4(mix(vec3(.020, .035, .055), vec3(.060, .110, .170), smoothstep(.05, .95, h)), uA); }' })); raum.userData.fx = true; raum.renderOrder = 50; lupe.add(raum);
  const buehne = new T.Group(), tafeln = []; lupe.add(buehne); const N = { zeit: 0, im: null, l: [] }, AX = V3(0.86, 0.51, 0).normalize(); {
    // 236 Kernteilchen: Uran-235 und das Neutron. Kr-92 (36 p, 56 n), Ba-141 (56 p, 85 n), 3 freie Neutronen
    const R0 = 0.098, kugel = (n, i, r) => { const q = Math.cbrt((i + 0.5) / n) * r, y = 1 - 2 * ((i * 0.61803) % 1), a = i * 2.39996 * 1.7, s = Math.sqrt(1 - y * y); return V3(q * s * Math.cos(a), q * y, q * s * Math.sin(a)); }, rad = (n) => R0 * 1.12 * Math.cbrt(n);
    const alle = Array.from({ length: 235 }, (_, i) => ({ a: kugel(235, i, rad(235)) })).sort((p, q) => q.a.dot(AX) - p.a.dot(AX)); const kr = alle.slice(0, 92), rest = alle.slice(92), frei = rest.splice(0, 2); const misch = (l, p) => { const o = l.map((_, i) => i).sort((x, y) => Math.sin(x * 12.99) - Math.sin(y * 12.99)); o.forEach((k, i) => { l[k].p = i < p; }); };
    misch(kr, 36); misch(rest, 56); frei.forEach((q) => { q.p = false; }); kr.forEach((q, i) => { q.t = 0; q.b = kugel(92, i, rad(92)); }); rest.forEach((q, i) => { q.t = 1; q.b = kugel(141, i, rad(141)); }); frei.forEach((q, i) => { q.t = 2 + i; q.b = V3(0, 0, 0); }); N.l = [...kr, ...rest, ...frei, { a: V3(0, 0, 0), b: V3(0, 0, 0), p: false, t: 4 }];
    const km = new T.MeshStandardMaterial({ roughness: 0.4, metalness: 0.05, color: 0xffffff }); N.im = new T.InstancedMesh(new T.SphereGeometry(R0, 14, 10), km, N.l.length); N.im.frustumCulled = false; N.im.renderOrder = 55; N.im.userData.noShadow = true; const rot = new T.Color(0xff5a4a), bl = new T.Color(0x6f9fe0); N.l.forEach((q, i) => N.im.setColorAt(i, q.p ? rot : bl)); buehne.add(N.im);
  }
  const mess = document.createElement('canvas').getContext('2d'), SF = 'Geist, system-ui, sans-serif';
  const schild = (text, unter, p, farbe = '#ffffff', b = 0.13) => { mess.font = '600 56px ' + SF; const w = Math.ceil(Math.max(mess.measureText(text).width, mess.measureText(unter).width * 0.82) * 1.06 + 56), h = 150;
    const t = canvasTex(w, h, (g) => { g.fillStyle = 'rgba(10,16,24,.82)'; g.beginPath(); g.roundRect(0, 0, w, h, 24); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = farbe; g.font = '600 56px ' + SF; g.fillText(text, w / 2, 46, w - 24); g.fillStyle = '#cfd8e0'; g.font = '400 44px ' + SF; g.fillText(unter, w / 2, 106, w - 24); });
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.scale.set(b * w / 75, b * h / 75, 1); s.renderOrder = 70; s.userData.gr = s.scale.clone(); s.position.set(...p); tafeln.push(s); buehne.add(s); return s; };
  Object.assign(N, { sn: schild('Neutron', 'langsam', [-2, 0.42, 0], '#a9c9ff'), su: schild('Uran-235', '92 Protonen, 143 Neutronen', [0.6, -1.05, 0]), s1: schild('Krypton-92', 'Bruchstück', [1.4, 1.6, 0], '#ffd0a8'), s2: schild('Barium-141', 'Bruchstück', [-1.2, -1.75, 0], '#ffd0a8'), s3: schild('Drei neue Neutronen', 'eines spaltet den nächsten Kern', [1.35, -1.2, 0], '#a9c9ff') });
  { const t = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,220,160,.5)'); r.addColorStop(1, 'rgba(255,150,90,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); N.blitz = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, toneMapped: false })); N.blitz.renderOrder = 60; buehne.add(N.blitz); }
  const FR = [V3(0.93, -0.36, 0.1).normalize(), V3(-0.42, 0.9, 0.12).normalize(), V3(0.5, -0.86, 0.1).normalize()], m0 = new T.Matrix4(), v0 = V3(0, 0, 0), T1 = 0.24, T2 = 0.46;
  // Ablauf: Neutron trifft (T1), der Kern schwingt und schnürt sich ein, dann zerfällt er (T2). Das leichtere Bruchstück ist schneller (Impulserhaltung)
  function spaltung() {
    const z = N.zeit, e = Math.max(0, Math.min(1, (z - T1) / (T2 - T1))), w = Math.max(0, (z - T2) / (1 - T2)), d = 1.75 * w + 0.35 * e * e, zitt = z > T1 && z < T2 ? Math.sin(z * 150) * 0.03 * e : 0, um = Math.min(1, w * 14);
    const ort = [AX.clone().multiplyScalar(d + 0.32 * um), AX.clone().multiplyScalar(-(d * 92 / 141) - 0.25 * um)];
    N.l.forEach((q, i) => { if (q.t < 2) { v0.copy(q.a).lerp(q.b, um); if (!um) v0.addScaledVector(AX, q.a.dot(AX) * (0.55 * e * e + zitt)); if (um) v0.add(ort[q.t]); else v0.add(AX.clone().multiplyScalar((q.t ? -92 / 141 : 1) * 0.35 * e * e)); }
      else if (q.t === 4 && z < T1) v0.set(-3.2 + 2.6 * (z / T1), 0, 0); else if (!w) { if (q.t === 4) v0.set(-0.6 + 0.6 * e, 0, 0); else v0.copy(q.a); } else v0.copy(FR[q.t - 2]).multiplyScalar(0.2 + 3.4 * w); N.im.setMatrixAt(i, m0.makeTranslation(v0.x, v0.y, v0.z)); }); N.im.instanceMatrix.needsUpdate = true;
    N.sn.visible = z < T1; N.sn.position.x = -3.2 + 2.6 * (z / T1) - 0.2; N.su.visible = z < T2; N.s1.visible = N.s2.visible = N.s3.visible = w > 0.12; N.s1.position.copy(ort[0]).add(v0.set(0.35, 0.82, 0)); N.s2.position.copy(ort[1]).add(v0.set(-0.3, -0.95, 0));
    const b = Math.max(0, 1 - Math.abs(z - T2 - 0.01) / (z < T2 ? 0.02 : 0.12)); N.blitz.scale.setScalar(0.5 + 3 * b); N.blitz.material.opacity = b * 0.9; N.blitz.visible = b > 0.01;
  }
  spaltung();

  /* ---------- Schilder an einzelnen Teilen ---------- */
  const [d0x, d0z] = DE[0], [p0x, p0z] = HP[0], [p1x, p1z] = HP[1], SCHILDER = [
    ['brennstoff', 'Brennelement', '300 Brennstäbe', [0.7, 11, 1.3], 0, [130, -40]], ['brennstoff', 'Blaues Leuchten', 'Tscherenkow-Strahlung', [-0.6, 10.4, 1.5], 0, [-140, 30]],
    ['staebe', 'Antriebe', 'halten die Stäbe magnetisch', [1, 20.6, 0.6], 0, [130, -50]], ['staebe', 'Steuerstäbe', 'fahren von oben ein', [0.6, 14.4, 1.2], 0, [140, 20]],
    ['rdb', 'Deckel', 'verschraubt', P(2.6, 45, 17.2), 0, [110, -60]], ['rdb', 'Kaltes Wasser', 'strömt außen nach unten', P(2.25, 139, 11), 0, [-140, -20]], ['rdb', 'Biologischer Schild', 'Beton gegen Strahlung', P(4.2, 45, 9), 0, [130, 60]],
    ['pumpen', 'Hauptkühlmittelpumpe', 'Motor oben', [p0x, 21, p0z], 0, [80, -80]], ['pumpen', 'Heißer Strang', '328 °C', [d0x * 0.62, YL + 0.4, d0z * 0.62], 0, [60, -120]], ['pumpen', 'Kalter Strang', '294 °C', [p1x * 0.6, YL + 0.4, p1z * 0.6], 0, [-90, 70]],
    ['druckhalter', 'Sprühung', 'senkt den Druck', [DH[0], 22.6, DH[1]], 0, [80, -60]], ['druckhalter', 'Heizstäbe', 'erhöhen den Druck', [DH[0], 11, DH[1] + 0.8], 0, [110, 50]], ['druckhalter', 'Dampfpolster', '', [DH[0], 19.6, DH[1]], 0, [110, 0]],
    ['dampferzeuger', 'U-Rohre', 'innen Reaktorwasser', [d0x, DY + 6, d0z + 1.2], 0, [130, 0]], ['dampferzeuger', 'Abscheider', 'halten Tropfen zurück', [d0x, DY + 15.4, d0z + 1.6], 0, [140, -30]], ['dampferzeuger', 'Dampf zur Turbine', '', [d0x, DY + 21.8, d0z], 0, [60, -70]], ['dampferzeuger', 'Reaktorwasser hinein', '', [d0x - 0.9, YL + 0.8, d0z], 0, [-130, 60]],
    ['becken', 'Lademaschine', 'hebt Brennelemente unter Wasser', [0, OP + 5, -12], 0, [100, -60]], ['becken', 'Lagergestelle', '', [-2.4, 18.6, -7.4], 0, [-120, 60]], ['becken', 'Rundlaufkran', '', [-10, 44, 2.4], 0, [-60, -50]],
    ['huelle', 'Stahlkugel', '56 m innen', P(RK, WA, YK + 8), 0, [110, 30]], ['huelle', 'Betonhülle', '1,80 m dick', P(RB - 0.9, WA, 22), 0, [120, 50]], ['huelle', 'Ringraum', 'wird abgesaugt', P(29.2, WA, 12), 0, [140, 70]],
    ['sicherheit', 'Druckspeicher', '8 mit je 34 m³', P(23.9, 348, 23), 0, [90, -70]], ['sicherheit', 'Notspeisegebäude', '4 Diesel', [8, 5, 78], 0, [80, -60]], ['sicherheit', 'Notstromdiesel', '4 Stück', [23, 8, -101], 0, [60, -60]], ['sicherheit', 'Flutbecken', 'im Ringraum', P(29, 183, 6), 0, [-110, 40]],
    ['dampf', 'Absperrventile', 'schließen in Sekunden', [-35.1, 33, -3.4], 0, [-70, -90]], ['dampf', 'Schalldämpfer', 'für das Abblasen', [-33.6, 40.8, -8.5], 0, [60, -60]], ['dampf', 'Ventile vor der Turbine', '', [VX[0], AY + 1.5, -10.4], 0, [-120, 40]],
    ['turbine', 'Hochdruckteil', '64 auf 11 bar', [HDX, AY + 2, AZ], 0, [60, -90]], ...NDX.map((x, i) => ['turbine', 'Niederdruckteil ' + (i + 1), i ? '' : 'zweiflutig', [x, AY + 4.4, AZ], 0, [0, -60]]), ['turbine', 'Letzte Schaufelreihe', '', [NDX[1] + 3.35, AY + 2.2, AZ + 1.4], 0, [90, 90]],
    ['wazu', 'Nasser Dampf', 'aus dem Hochdruckteil', [-46.5, 11.6, -7], 0, [-110, 70]], ['wazu', 'Trockener Dampf', 'zu den Niederdruckteilen', [-60, AY + 0.7, AZ + 6.5], 0, [-90, 90]],
    ['kondensator', 'Kühlrohre', 'hier wird Dampf zu Wasser', [NDX[0] + 3.4, 7, AZ + 2], 0, [140, 40]], ['kondensator', 'Kalt hinein', '', [-90, 3.9, -6.3], 0, [-60, -100]], ['kondensator', 'Warm zum Kühlturm', '', [-86, 3.9, -2.9], 0, [60, 90]],
    ['speisewasser', 'Speisewasserbehälter', 'entgast und speichert', [-76, 20.8, -33], 0, [0, -60]], ['speisewasser', 'Speisewasserpumpen', '3, davon 2 in Betrieb', [-49.5, 2, 5], 0, [60, 90]], ['speisewasser', 'Vorwärmer', 'mit Dampf aus der Turbine geheizt', [-79, 3.2, 3.2], 0, [-100, 80]], ['speisewasser', 'Kondensatpumpe', '', [-57.2, 4.7, 3.2], 0, [-60, 90]],
    ['generator', 'Ständerwicklung', 'drei Phasen', [-94, AY + 1.3, AZ - 0.6], 0, [60, -100]], ['generator', 'Läufer', 'vierpoliger Elektromagnet', [-100, AY + 0.8, AZ + 0.6], 0, [-70, 100]], ['generator', 'Erreger', 'Gleichstrom für den Läufer', [-109.6, AY + 1.1, AZ], 0, [-90, -60]],
    ['trafo', 'Maschinentransformator', '27 auf 380 kV', [-142, 7.5, ZT[1]], 0, [60, 90]], ['trafo', 'Generatorableitung', 'ein Rohr je Phase', [-133.3, 11.2, -10], 0, [120, -70]], ['trafo', 'Zur Schaltanlage', '', [-170, 32, -100], 0, [-80, -40]],
    ['kuehlturm', 'Rieselplatten', 'Wasser läuft hinunter', [TX + 50, 13, TZ - 30], 0, [120, 40]], ['kuehlturm', 'Luft strömt ein', '', [TX + 66, 5, TZ - 34], 0, [150, 80]], ['kuehlturm', 'Pumpenhaus', 'schickt das Wasser zurück', [-70, 9.5, 133], 0, [60, -90]],
    ['warte', 'Leitstand', '', [21, 21.5, -62], 0, [0, -80]], ['warte', 'Schaltschränke', '', [-6, 9, -66], 0, [90, 70]],
    ['hilfsanlage', 'Fortluftkamin', 'ca. 160 m hoch', [74, 100, -15], 0, [90, -40]], ['hilfsanlage', 'Kuppel des Reaktors', '', [10, 58, 10], 0, [-90, -40]],
    ['maschinenhaus', 'Turbinentisch', 'eigenes Fundament', [-78.4, DECK, -8.6], 0, [-60, 100]], ['maschinenhaus', 'Hallenkran', '', [-119, 28.8, -6], 0, [-80, -60]],
  ];

  /* ---------- Zustand und Animation ---------- */
  let st = kernBetrieb(100), wahl = null, sicht = 0, nacht = 0, offenX = 0, uhr = 0; const lauf = { immer: 1, primaer: 1, dampf: 1, kuehl: 1, strom: 1, erd: 0, welle: 1 }, tief = [0.03, 0.03];
  const seite = () => { const e = renderer.domElement, a = e.clientWidth / Math.max(1, e.clientHeight); return Math.max(1, 1.45 / a); };
  const heim = V3(-38, 44, 62), mitte = V3(-45, 14, -6), v = (cc, dir, d) => ({ c: () => V3(...cc), dir, get d() { return d * Math.min(1.8, seite()); } });
  const stelle = () => { elemente.forEach(({ x, z, g }, i) => stabNetz.setMatrixAt(i, m0.makeTranslation(x, 8.75 + (1 - tief[g]) * 3.95, z))); stabNetz.instanceMatrix.needsUpdate = true; }; stelle();

  return {
    keepColors: true,
    HOME: { t: heim, get p() { return heim.clone().add(V3(-400, 176, 200).multiplyScalar(Math.min(1.75, seite()))); } }, maxDist: 1000, minDist: 2, near: 0.5, shadowMax: 300, minY: 1.6,
    // Isartal bei Landshut, frei gestaltet: Fluss im Süden, Felder und Wäldchen, Zufahrt von Norden
    umgebung: { feld: [GX0, GZ0, GX1, GZ1], seed: 29, mond: [-0.5, 0.24, -0.8], platten: [platte], einzel: 90, fluss: { n: [0.06, 0.998], ab: 392, breit: 125 },
      wege: [{ b: 8, p: [[34, -205], [34, -330], [180, -700], [240, -2700]] }, { b: 8, p: [[365, 144], [620, 160], [1200, 60], [2700, 180]] }, { b: 6, p: [[114, 310], [114, 335], [330, 338], [900, 300], [2700, 330]] }],
      haine: [[-330, 40, 90, 150], [-300, 270, 100, 60], [120, -330, 60, 50], [-160, -330, 130, 70], [480, -60, 80, 120], [560, 270, 140, 50], [-600, 280, 200, 60], [-420, 640, 300, 90], [100, 640, 260, 80], [620, 660, 260, 90], [-700, -400, 240, 160], [500, -620, 240, 160], [-300, -900, 400, 200], [1100, -500, 300, 260], [-1200, 100, 300, 260], [300, 1300, 600, 260]], orte: [[-520, -640, 170, 60], [820, -330, 150, 50], [500, 960, 190, 70], [-900, 900, 180, 60]] },
    VIEW: {
      spaltung: { c: () => LP.clone().add(V3(0, 0, 0)), dir: [0, 0.05, 1], get d() { return 8.6 * seite(); } },
      brennstoff: v([0, 11.2, 0.4], [0.12, 0.2, 1], 13), staebe: v([0, 15.4, 0], [0.16, 0.16, 1], 19), rdb: v([0, 13, 0], [0.1, 0.22, 1], 26), pumpen: v([0, 15.5, 4], [0.12, 0.62, 1], 46), druckhalter: v([DH[0] - 1.5, 16, DH[1]], [0.06, 0.24, 1], 34), dampferzeuger: v([d0x, 26, d0z], [0.35, 0.16, 1], 46), becken: v([0, 25, -8], [0.18, 0.62, 1], 46), huelle: v([0, 28, 0], [0.5, 0.34, 1], 128), sicherheit: v([0, 14, 6], [0.42, 0.85, 1], 250),
      dampf: v([-28, 28, -6], [0.1, 0.62, 1], 88), turbine: v([-68, 15.5, -14], [0.1, 0.62, 1], 66), wazu: v([-52, 15, -13], [0.35, 0.66, 1], 52), kondensator: v([-66, 7, -10], [0.55, 0.42, 1], 58), speisewasser: v([-66, 9, -12], [0.06, 0.62, 1], 82), generator: v([-101, 16, -15], [0.1, 0.6, 1], 34), trafo: v([-148, 10, -20], [-1, 0.5, 0.55], 96), kuehlturm: v([TX, 72, TZ], [-1, 0.24, 0.1], 330), warte: v([21, 19, -60], [0.05, 0.85, 1], 40), hilfsanlage: v([48, 50, -10], [1, 0.42, 0.62], 230), maschinenhaus: v([-82, 14, -14], [-0.1, 0.62, 1], 118),
    },
    anchor: { spaltung: V3(0, 9.4, 1.95), brennstoff: V3(0.9, 11.6, 1.3), staebe: V3(-0.4, 19.6, 0.9), rdb: V3(...P(2.8, 45, 15.6)), pumpen: V3(p1x, 20.5, p1z), druckhalter: V3(DH[0], 20, DH[1]), dampferzeuger: V3(d0x, 33, d0z), becken: V3(3, 27.4, -8), huelle: V3(...P(31, 330, 40)), sicherheit: V3(8, 9.8, 78), dampf: V3(-30.5, 33.6, -8.5), turbine: V3(NDX[1], AY + 4.4, AZ), wazu: V3(-43, 21, -7), kondensator: V3(NDX[1], 8, AZ + 6.6), speisewasser: V3(-86, 20.6, -33), generator: V3(-98.2, AY + 2.3, AZ), trafo: V3(-142, 8, ZT[0]), kuehlturm: V3(TX - 45, 92, TZ - 20), warte: V3(21, 27.8, -60), hilfsanlage: V3(56, 25, 18), maschinenhaus: V3(-119, 30, -14) },
    DOTR: { spaltung: 90, brennstoff: 90, staebe: 110, rdb: 130, pumpen: 180, druckhalter: 180, dampferzeuger: 260, becken: 220, dampf: 260, turbine: 260, wazu: 200, kondensator: 200, speisewasser: 200, generator: 260 },
    innenblick: { ab: 230, c: () => mitte.clone(), dir: [0.3, 0.56, 1], get d() { return 172 * Math.min(1.7, seite()); } },
    solo: () => sicht > 0.4, schilder: SCHILDER,
    set(b) { st = b; },
    night(n) { nacht = n; fleck.material.opacity = 0.42 * n; fleck.visible = n > 0.01; lampen[0].emissiveIntensity = 2.6 * n; lampen[1].emissiveIntensity = 3 * n; for (const l of licht) l.visible = n > 0.01; for (const s of schwaden) s.material.color.setRGB(0.95 - 0.8 * n, 0.96 - 0.8 * n, 0.97 - 0.78 * n); },
    xray(camera, sel, INNER) { wahl = sel; raum.material.uniforms.uA.value = sicht * Math.max(0, Math.min(1, (14 * seite() - camera.position.distanceTo(LP)) / 2)); raum.scale.setScalar(seite()); return sel ? (INNER.has(sel) ? 1 : 0) : camera.position.distanceTo(mitte) < 150 * Math.min(1.6, seite()) ? 1 : 0; },
    // Offen: Vorderwände und Dächer verschwinden ganz, Nebengebäude und Kühlturm werden durchsichtig
    schnitt(x, camera, dt = 0.05) {
      offenX = x; for (const o of graben) o.visible = lauf.erd > 0.04; for (const l of licht) l.intensity = l.userData.st * nacht * x;
      for (const q of huellen) { const w = q.wand, p = camera.position, davor = !w || (w[0] ? (p.x - (w[0] > 0 ? HX1 : HX0)) * w[0] > 0 : w[1] ? p.y > HH : (p.z - (w[2] > 0 ? HZ1 : HZ0)) * w[2] > 0), ziel = davor ? 1 : 0; q.k += (ziel - q.k) * Math.min(1, dt * 6); const o = 1 - x * q.k * (1 - (wahl === 'warte' ? 0 : q.rest)), klar = o < 0.995; if (q.m.transparent !== klar) { q.m.transparent = klar; q.m.needsUpdate = true; } q.m.opacity = o; q.m.depthWrite = o > 0.5; q.o.visible = o > 0.02; q.o.castShadow = o > 0.6; }
    },
    tick(dt) {
      const an = { immer: 1, primaer: st.on ? 1 : 0.12, dampf: st.on ? 0.15 + 0.85 * st.dampf / 2200 : 0, kuehl: st.on ? 0.4 + 0.6 * st.x : 0.1, strom: st.on ? 0.4 + 0.6 * st.x : 0, erd: wahl === 'kuehlturm' || wahl === 'kondensator' ? 1 : offenX * (wahl ? 0 : 0.8), welle: st.on ? 1 : 0 }; for (const k in an) lauf[k] += (an[k] - lauf[k]) * Math.min(1, dt * 2.5);
      for (const [u, tempo, r] of FL) { const a = lauf[r]; if (MOTION) u.uPh.value = (u.uPh.value + dt * tempo * Math.min(1, a)) % 1000; u.uA.value = Math.min(1, a * 4); }
      const zt = [st.on ? 0.03 : 1, st.on ? 0.03 + (1 - st.x) * 0.9 : 1]; let bew = false; zt.forEach((z, i) => { const d = z - tief[i]; if (Math.abs(d) > 0.0005) { tief[i] += Math.sign(d) * Math.min(Math.abs(d), dt * (st.on ? 0.25 : 0.7)); bew = true; } }); if (bew) stelle();
      kernM.emissiveIntensity += ((st.on ? 0.35 + 0.65 * st.x : 0.12) - kernM.emissiveIntensity) * Math.min(1, dt * 2);
      if (MOTION) { uhr += dt; rotor.rotation.x -= dt * 1.1 * lauf.welle; const p = tropfen.g.attributes.position; if (offenX > 0.3) { for (let i = 0; i < tropfen.n; i++) { let y = p.getY(i) - dt * 5; if (y < 1) y += 10.4; p.setY(i, y); } p.needsUpdate = true; } } tropfen.m.opacity = 0.7 * offenX * Math.min(1, lauf.kuehl * 1.5);
      const pl = Math.max(0, lauf.kuehl - 0.1) / 0.9; for (const s of schwaden) { const d = s.userData, f = (d.f + uhr * 0.012) % 1, y = 90 + f * 215, o = Math.max(0, y - KH), sp = y < KH ? 0.7 : 1 + o / 130; s.position.set(TX + Math.cos(d.a) * d.r * sp + o * o * 0.0036, y, TZ + Math.sin(d.a) * d.r * sp - o * 0.15); s.scale.setScalar(40 + o * 0.6); s.material.opacity = 0.34 * pl * Math.min(1, f * 6) * Math.pow(1 - f, 1.1); s.visible = s.material.opacity > 0.004; }
      const ziel = wahl === 'spaltung' ? 1 : 0; sicht += (ziel - sicht) * Math.min(1, dt * (ziel ? 3 : 7)); if (!ziel && sicht < 0.02) sicht = 0; lupe.visible = sicht > 0; if (!lupe.visible) { N.zeit = 0; return; }
      const f = Math.min(1.5, seite()); for (const q of tafeln) q.scale.copy(q.userData.gr).multiplyScalar(f); buehne.scale.setScalar(Math.max(0.001, sicht)); if (!MOTION) N.zeit = 0.75; else if (sicht > 0.8) N.zeit = (N.zeit + dt / 7) % 1; spaltung();
    },
  };
}
