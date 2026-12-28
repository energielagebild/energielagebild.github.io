/* Fusionsreaktor ITER (Cadarache, Südfrankreich): 3D-Modell für „Kraftwerke von innen“, gezeigt im geplanten fertigen Zustand.
   Maße in Metern. Maschinenachse bei x = z = 0, y = Höhe über Gelände, die Mittelebene der Maschine liegt bei YM.
   Anordnung der Gebäude wie vor Ort: x = Süden (Diagnostik), −x = Norden (Tritium), z = Westen (Neutralstrahlen), −z = Osten (Montagehalle).
   Die Maschine ist aufgeschnitten: Der Winkelbereich WA bis WE (von oben im Uhrzeigersinn, 0 = x-Achse) fehlt in allen Hüllen und Spulen.
   gitter() erzeugt alle Drehkörper aus zwei Profillinien, mit Öffnungen für die Stutzen und sauberen Schnittflächen.
   Spulenlagen: arXiv 2507.18324, Tabelle 1. D-Form der Spulen, Gefäß- und Wandkontur sind nach Hauptmaßen angenähert. */
import { puls } from './kraftwerk-iter-inhalt.js';
export { ITER, ITER_QUELLEN } from './kraftwerk-iter-inhalt.js';

export function modelIter(c) {
  const { T, M, world, V3, flow, renderer } = c;
  const zahl1 = (x) => x.toLocaleString('de-DE', { maximumFractionDigits: 0 }), TAU = Math.PI * 2, RAD = Math.PI / 180, UP = V3(0, 1, 0), q0 = new T.Quaternion();
  let seed = 41; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const add = (o, x = 0, y = 0, z = 0, p = world) => { o.position.set(x, y, z); p.add(o); return o; };
  const canvasTex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const YM = 1, WA = 30, WE = 120; // Schnitt: WA geht mitten durch eine Spule, WE mitten durch die Stutzen
  const VON = WE, BIS = WA + 360; // sichtbarer Winkelbereich in Grad

  /* ---------- Materialien: je Bauteil eine eigene Kopie, damit beim Auswählen nur dieses Teil aufleuchtet ---------- */
  const FARBEN = { weiss: [0xe6e8e7, 0.05, 0.45], hell: [0xb9bfc3, 0.2, 0.45], grau: [0x8c949a, 0.3, 0.45], dunkel: [0x3b4147, 0.35, 0.5], schwarz: [0x191b1e, 0.1, 0.6], edel: [0x9aa3aa, 0.7, 0.34], stahl: [0x69727a, 0.65, 0.42], kupfer: [0xb87333, 0.8, 0.36], alu: [0xc3c8cc, 0.75, 0.32],
    beton: [0xa9a69e, 0, 0.92], betond: [0x85837d, 0, 0.94], gelb: [0xe3b01c, 0.05, 0.5], blau: [0x2a62ad, 0.1, 0.45], gruen: [0x3f8f5f, 0.1, 0.45], wolfram: [0x4b4e55, 0.6, 0.38], silber: [0xd8dde1, 0.9, 0.2], spule: [0x4f6f9c, 0.35, 0.42], ring: [0x6d8f7a, 0.3, 0.45], solenoid: [0xb07a3c, 0.4, 0.42], gefaess: [0xa7b0b7, 0.6, 0.34], fuell: [0x5f86a8, 0.2, 0.55], kryo: [0x8f989e, 0.55, 0.4], tgruen: [0x5d6a55, 0.25, 0.5], porzellan: [0x7a4030, 0, 0.25] };
  const mats = new Map(), mat = (part, f, o = {}) => { const k = part + '|' + f + JSON.stringify(o); let m = mats.get(k); if (!m) { m = M.cab(); const [hex, me, ro] = FARBEN[f]; m.color.set(hex); m.metalness = me; m.roughness = ro; Object.assign(m, o); mats.set(k, m); } return m; };
  const netz = (geo, m, part, p = world) => { const o = new T.Mesh(geo, m); p.add(o); if (part) c.reg(o, part); return o; };

  /* ---------- Sammler für Kästen und Stäbe ---------- */
  const eimer = new Map(), wuerfel = new T.BoxGeometry(1, 1, 1), zyl = new T.CylinderGeometry(1, 1, 1, 28), duenn = new T.CylinderGeometry(1, 1, 1, 10);
  const sammle = (geo, part, m, m4) => { const k = geo.uuid + part + m.uuid; let e = eimer.get(k); if (!e) eimer.set(k, e = { geo, part, m, l: [] }); e.l.push(m4); };
  const kasten = (part, f, x0, x1, y0, y1, z0, z1) => sammle(wuerfel, part, mat(part, f), new T.Matrix4().compose(V3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), q0, V3(x1 - x0, y1 - y0, z1 - z0)));
  const stab = (part, f, a, b, r, o = {}) => { const A = V3(...a), d = V3(...b).sub(A), L = d.length(); sammle(o.geo || (r > 0.12 ? zyl : duenn), part, mat(part, f), new T.Matrix4().compose(A.addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(UP, d.normalize()), V3(r, L, r))); };
  const leeren = () => { for (const e of eimer.values()) { const im = new T.InstancedMesh(e.geo, e.m, e.l.length); e.l.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; if (e.part) c.reg(im, e.part); world.add(im); } eimer.clear(); };
  const kessel = (part, f, x, y0, y1, z, r, liegend = 0) => { // Behälter mit gewölbten Böden, stehend oder liegend (Länge y1 − y0, dann Achse in x, Mitte x)
    const h = r * 0.5, L = y1 - y0, p = []; for (let k = 0; k <= 8; k++) p.push([r * Math.sin(k / 8 * Math.PI / 2), h * (1 - Math.cos(k / 8 * Math.PI / 2))]); for (let k = 8; k >= 0; k--) p.push([r * Math.sin(k / 8 * Math.PI / 2), L - h * (1 - Math.cos(k / 8 * Math.PI / 2))]);
    const g = new T.LatheGeometry(p.map(([a, b]) => new T.Vector2(a, b)), 32); if (liegend) g.translate(0, -L / 2, 0).rotateZ(Math.PI / 2); const o = netz(g, mat(part, f), part); o.position.set(x, liegend || y0, z); return o; };

  /* ---------- Rohre: gerade Strecken mit Kreisbögen, uv.x = Meter (so erwartet es flow) ---------- */
  function rohrGeo(pts, r, seg = 12, bogen = Math.max(0.12, r * 2.2)) {
    const P = pts.map((p) => V3(...p)), L = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1].clone().sub(P[i]), b = P[i + 1].clone().sub(P[i]), la = a.length(), lb = b.length(), d = Math.min(bogen, la * 0.48, lb * 0.48); a.normalize(); b.normalize();
      const w = a.angleTo(b); if (Math.PI - w < 0.01) continue;
      const rad = d * Math.tan(w / 2), m = P[i].clone().addScaledVector(a.clone().add(b).normalize(), rad / Math.sin(w / 2)), s = P[i].clone().addScaledVector(a, d).sub(m), n = P[i].clone().addScaledVector(b, d).sub(m), ges = s.angleTo(n);
      for (let k = 0; k <= 6; k++) { const t = k / 6; L.push(m.clone().addScaledVector(s, Math.sin((1 - t) * ges) / Math.sin(ges)).addScaledVector(n, Math.sin(t * ges) / Math.sin(ges))); }
    }
    L.push(P[P.length - 1]);
    const pos = [], nor = [], uv = [], idx = []; let N = null, len = 0; const t = V3(0, 0, 0), B = V3(0, 0, 0);
    L.forEach((p, i) => { t.copy(L[Math.min(i + 1, L.length - 1)]).sub(L[Math.max(i - 1, 0)]).normalize(); if (!N) N = Math.abs(t.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0); N.addScaledVector(t, -N.dot(t)).normalize(); B.crossVectors(t, N); if (i) len += p.distanceTo(L[i - 1]);
      for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, cs = Math.cos(a), sn = Math.sin(a), nx = N.x * cs + B.x * sn, ny = N.y * cs + B.y * sn, nz = N.z * cs + B.z * sn; pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); nor.push(nx, ny, nz); uv.push(len, k / seg); }
      if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * (seg + 1) + k, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } });
    return bau(pos, nor, uv, idx);
  }
  function bau(pos, nor, uv, idx) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
  const verbinde = (gs) => (gs.length === 1 ? gs[0] : T.mergeGeometries(gs));
  // Farben der Stoffe: heißes Wasser orange, kaltes blau, Helium türkis, Brennstoff grün, Abgas violett, Drehstrom und Gleichstrom gelb, Mikrowellen rot
  const WARM = 0xff7a4a, KALT = 0x2f8fff, HELIUM = 0x63e6e2, DT = 0x6fe07a, ABGAS = 0xb48cff, STROM = 0xffd36b, WELLE = 0xff4f5e;
  const FL = []; // [Uniforms, Tempo, Antrieb]
  const leitung = (part, wege, r, farbe, { f = 'edel', tempo = 1.2, je = 0.35, an = 'immer', bogen } = {}) => {
    const l = Array.isArray(wege[0][0]) ? wege : [wege], seg = r > 0.2 ? 18 : 10;
    if (f) netz(verbinde(l.map((w) => rohrGeo(w, r, seg, bogen))), mat(part, f), part);
    if (farbe) FL.push([flow(verbinde(l.map((w) => rohrGeo(w, r + Math.max(0.012, r * 0.03), seg, bogen))), r, farbe, world, je, { deck: true, amp: 0.92 }), tempo * je, an]);
  };

  /* ---------- Drehkörper: P(R, Z, φ, s) = Punkt der Maschine, s = Versatz quer zum Radius ---------- */
  const P = (R, Z, w, s = 0) => { const a = w * RAD, cs = Math.cos(a), sn = Math.sin(a); return [R * cs - s * sn, Z + YM, R * sn + s * cs]; };
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], skal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  // Viereck a b c d mit Außenrichtung aus; n = vier Normalen oder eine flache
  const viereck = (o, a, b, c2, d, aus, n = null, uv = null) => {
    let f = norm(kreuz(sub3(c2, a), sub3(d, b))); const dreh = skal(f, aus) < 0; if (dreh) f = f.map((v) => -v);
    const i = o.pos.length / 3; o.pos.push(...a, ...b, ...c2, ...d); for (let k = 0; k < 4; k++) o.nor.push(...(n ? n[k] : f)); o.uv.push(...(uv || [0, 0, 1, 0, 1, 1, 0, 1]));
    if (dreh) o.idx.push(i, i + 2, i + 1, i, i + 3, i + 2); else o.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const leer = () => ({ pos: [], nor: [], uv: [], idx: [] }), fertig = (o) => bau(o.pos, o.nor, o.uv, o.idx);
  // Normalen einer Profillinie, von der Gegenlinie weg; an scharfen Ecken null (dann flach)
  const profilN = (A, B, zu) => { const n = A.length, kante = (j) => { const a = A[(j + n) % n], b = A[(j + 1 + n) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let e = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; const m = B[(j + n) % n]; if (e[0] * (a[0] - m[0]) + e[1] * (a[1] - m[1]) < 0) e = [-e[0], -e[1]]; return e; };
    return A.map((_, j) => { const e = j > 0 || zu ? kante(j - 1) : null, f = j < n - 1 || zu ? kante(j) : null; if (!e || !f) return e || f; if (e[0] * f[0] + e[1] * f[1] < 0.8) return null; const s = [e[0] + f[0], e[1] + f[1]], l = Math.hypot(...s); return [s[0] / l, s[1] / l]; }); };
  /* A, B: Profillinien [R, Z] mit gleich vielen Punkten, phi: Winkelliste, voll(i, j): Zelle vorhanden?, facette: Winkelteilung ebener Flächen.
     Liefert { haut, schnitt }: schnitt = Flächen am Anfang und Ende des Winkelbereichs, uv in Metern (R, Z) */
  function gitter(A, B, phi, { zu = false, voll = () => true, facette = 0, versatz = 0 } = {}) {
    const haut = leer(), schnitt = leer(), nj = zu ? A.length : A.length - 1, ni = phi.length - 1, nA = profilN(A, B, zu), nB = profilN(B, A, zu), da = (i, j) => i >= 0 && i < ni && voll(i, zu ? (j + nj) % nj : j);
    const k = (w) => { if (!facette) return 1; const m = Math.round((w - versatz) / facette) * facette + versatz; return Math.cos(facette / 2 * RAD) / Math.cos((w - m) * RAD); };
    const pt = (L, j, i) => { const q = L[j % L.length]; return P(q[0] * (facette ? k(phi[i] + (i === 0 ? 1e-4 : -1e-4)) : 1), q[1], phi[i]); }, nr = (e, w) => [e[0] * Math.cos(w * RAD), e[1], e[0] * Math.sin(w * RAD)];
    for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
      if (!da(i, j) || (!zu && j >= nj)) continue; const j1 = (j + 1) % A.length, w0 = phi[i], w1 = phi[i + 1], a0 = pt(A, j, i), a1 = pt(A, j1, i), a2 = pt(A, j1, i + 1), a3 = pt(A, j, i + 1), b0 = pt(B, j, i), b1 = pt(B, j1, i), b2 = pt(B, j1, i + 1), b3 = pt(B, j, i + 1), raus = sub3(a0, b0), glatt = !facette;
      const wm = (w0 + w1) / 2 * RAD, tang = [-Math.sin(wm), 0, Math.cos(wm)], u = [w0 * RAD * A[j][0], A[j][1], w0 * RAD * A[j][0], A[j1][1], w1 * RAD * A[j][0], A[j1][1], w1 * RAD * A[j][0], A[j][1]];
      viereck(haut, a0, a1, a2, a3, raus, glatt && nA[j] && nA[j1] ? [nr(nA[j], w0), nr(nA[j1], w0), nr(nA[j1], w1), nr(nA[j], w1)] : null, u);
      viereck(haut, b0, b1, b2, b3, raus.map((v) => -v), glatt && nB[j] && nB[j1] ? [nr(nB[j], w0), nr(nB[j1], w0), nr(nB[j1], w1), nr(nB[j], w1)] : null, u);
      const uR = [...A[j], ...A[j1], ...B[j1], ...B[j]];
      if (!da(i - 1, j)) viereck(i === 0 ? schnitt : haut, a0, a1, b1, b0, tang.map((v) => -v), null, uR);
      if (!da(i + 1, j)) viereck(i === ni - 1 ? schnitt : haut, a3, a2, b2, b3, tang, null, uR);
      const lang = sub3(a1, a0); if (zu ? !da(i, j - 1) : (j === 0 || !da(i, j - 1))) viereck(haut, a0, a3, b3, b0, lang.map((v) => -v)); if (zu ? !da(i, j + 1) : (j === nj - 1 || !da(i, j + 1))) viereck(haut, a1, a2, b2, b1, lang);
    }
    return { haut: fertig(haut), schnitt: fertig(schnitt) };
  }
  // Prisma: Vieleck in der R-Z-Ebene beim Winkel w, quer von s0 bis s1
  function prisma(poly, s0, s1, w) {
    const o = leer(), n = poly.length, a = w * RAD, t = [-Math.sin(a), 0, Math.cos(a)], mR = poly.reduce((q, p) => q + p[0], 0) / n, mZ = poly.reduce((q, p) => q + p[1], 0) / n;
    for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n], m = P((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, w), z = P(mR, mZ, w); viereck(o, P(...p, w, s0), P(...q, w, s0), P(...q, w, s1), P(...p, w, s1), sub3(m, z)); }
    for (const s of [s0, s1]) for (let i = 1; i < n - 1; i += 2) viereck(o, P(...poly[0], w, s), P(...poly[i], w, s), P(...poly[i + 1], w, s), P(...poly[(i + 2) % n], w, s), s === s1 ? t : t.map((v) => -v));
    return fertig(o);
  }
  const winkel = (von, bis, schritt, extra = []) => { const s = new Set(); const n = Math.round((bis - von) / schritt); for (let i = 0; i <= n; i++) s.add(+(von + (bis - von) * i / n).toFixed(4)); for (const e of extra) if (e > von && e < bis) s.add(+e.toFixed(4)); return [...s].sort((a, b) => a - b); };
  const koerper = (part, f, A, B, phi, o = {}) => { const g = gitter(A, B, phi, o), m = mat(part, f), h = netz(g.haut, m, part), s = netz(g.schnitt, o.schnittM || mat(part, o.sf || f), part); return [h, s]; };
  const rechteck = (r0, r1, z0, z1) => [[[r1, z0], [r1, z1]], [[r0, z0], [r0, z1]]]; // A außen, B innen

  /* ---------- Konturen ---------- */
  // D-Form: innen gerade bis ±zg, dann Viertelellipsen zum Scheitel bei Rm = 5,2 und zur Außenseite. TH = Winkel mit Stützstellen an den Stutzen
  const RM = 5.2, TH = [...new Set([-90, -82, -74, -66, -58, -50, -42, -35, -28, -21, -13, -5, 1, 6, 12, 17.4, 24, 30, 36, 42, 49, 56, 65, 73, 82, 90])];
  const dform = (ri, ra, zt, zg) => { const l = TH.map((t) => [RM + (ra - RM) * Math.cos(t * RAD), zt * Math.sin(t * RAD)]); for (let k = 1; k <= 8; k++) { const t = k / 8 * 90 * RAD; l.push([RM - (RM - ri) * Math.sin(t), zg + (zt - zg) * Math.cos(t)]); } for (let k = 1; k < 8; k++) l.push([ri, zg - 2 * zg * k / 8]); for (let k = 0; k < 8; k++) { const t = (90 - k / 8 * 90) * RAD; l.push([RM - (RM - ri) * Math.sin(t), -zg - (zt - zg) * Math.cos(t)]); } return l; };
  const GA = dform(3.25, 9.7, 5.7, 3.55), GI = dform(3.59, 8.95, 5.3, 3.55); // Vakuumgefäß außen und innen
  const misch = (A, B, k) => A.map((p, i) => [p[0] + (B[i][0] - p[0]) * k, p[1] + (B[i][1] - p[1]) * k]), J = (t) => TH.indexOf(t);
  const nach = (L, d) => L.map((p, j) => { const n = L.length, a = L[(j - 1 + n) % n], b = L[(j + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] + (b[1] - a[1]) / l * d, p[1] - (b[0] - a[0]) / l * d]; }); // nach außen versetzt
  // Erste Wand: 18 Reihen von unten innen über den Scheitel nach unten außen
  const WAND = [[4.11, -2.51], [4.11, -1.48], [4.11, -0.47], [4.11, 0.54], [4.11, 1.56], [4.11, 2.57], [4.11, 3.58], [4.32, 4.33], [4.9, 4.71], [5.76, 4.53], [6.59, 3.88], [7.46, 3.17], [7.89, 2.45], [8.27, 1.68], [8.39, 0.62], [8.3, -0.43], [7.89, -1.35], [7.27, -2.26], [6.26, -3.05]];

  /* ---------- Stutzen: Winkel der 18 Lücken zwischen den Spulen ---------- */
  const LUECKEN = Array.from({ length: 18 }, (_, k) => 40 + k * 20), da = (w) => w >= WE && w <= BIS, NB = [140, 160], RES = 180, OHNE = 200; // zwei Neutralstrahlen, ein Reserveplatz, eine Lücke ohne äquatorialen Stutzen
  const AEQ = LUECKEN.filter((w) => da(w) && !NB.includes(w) && w !== RES && w !== OHNE), OBEN = LUECKEN.filter(da), UNTEN = LUECKEN.filter((w) => da(w) && (w / 20) % 2 === 0);
  const HB = 5.3, HBN = 7; // halbe Öffnungswinkel in Grad
  const kanten = [...LUECKEN.filter(da).flatMap((w) => [w - HB, w + HB]), ...NB.flatMap((w) => [w + 5 - HBN, w + 5 + HBN])];
  const oeffnung = (w, t) => { const n = (l, h) => l.some((x) => Math.abs(w - x) < h); return t > -5 && t < 17.4 ? n(AEQ, HB) || n(NB.map((x) => x + 5), HBN) : t > 42 && t < 56 ? n(OBEN, HB) : t > -58 && t < -42 ? n(UNTEN, HB) : false; };
  const gefaessPhi = winkel(VON, BIS, 5, kanten), offen = (phi) => (i, j) => j >= TH.length - 1 || !oeffnung((phi[i] + phi[i + 1]) / 2, (TH[j] + TH[j + 1]) / 2);

  /* =====================================================================
     MASCHINE
     ===================================================================== */
  /* ---------- Vakuumgefäß: zwei Stahlwände, dazwischen Wasser und Abschirmblöcke ---------- */
  {
    const o = { zu: true, voll: offen(gefaessPhi) }, k = 0.1;
    koerper('gefaess', 'gefaess', GA, misch(GA, GI, k), gefaessPhi, o); koerper('gefaess', 'gefaess', misch(GA, GI, 1 - k), GI, gefaessPhi, o);
    const g = gitter(misch(GA, GI, k), misch(GA, GI, 1 - k), gefaessPhi, o), bl = canvasTex(64, 64, (q) => { q.fillStyle = '#4f7ea6'; q.fillRect(0, 0, 64, 64); q.fillStyle = '#8d969d'; q.fillRect(4, 4, 56, 56); }); bl.wrapS = bl.wrapT = T.RepeatWrapping; bl.repeat.set(3.4, 3.4);
    const m = mat('gefaess', 'weiss', { name: 'fuellung' }); m.map = bl; netz(g.haut, m, 'gefaess').visible = false; netz(g.schnitt, m, 'gefaess');
    // Jamben der Stutzen schließen den Zwischenraum
    netz(gitterRand(misch(GA, GI, k), misch(GA, GI, 1 - k), gefaessPhi, o), mat('gefaess', 'gefaess'), 'gefaess');
  }
  function gitterRand(A, B, phi, o) { // nur die Laibungen der Öffnungen
    const r = leer(), n = A.length, ni = phi.length - 1, v = (i, j) => i >= 0 && i < ni && o.voll(i, (j + n) % n);
    for (let i = 0; i < ni; i++) for (let j = 0; j < n; j++) { if (!v(i, j)) continue; const j1 = (j + 1) % n, a = phi[i], b = phi[i + 1], w = (a + b) / 2 * RAD, t = [-Math.sin(w), 0, Math.cos(w)];
      if (i > 0 && !v(i - 1, j)) viereck(r, P(...A[j], a), P(...A[j1], a), P(...B[j1], a), P(...B[j], a), t.map((q) => -q)); if (i < ni - 1 && !v(i + 1, j)) viereck(r, P(...A[j], b), P(...A[j1], b), P(...B[j1], b), P(...B[j], b), t);
      const l = sub3(P(...A[j1], a), P(...A[j], a)); if (!v(i, j - 1)) viereck(r, P(...A[j], a), P(...A[j], b), P(...B[j], b), P(...B[j], a), l.map((q) => -q)); if (!v(i, j + 1)) viereck(r, P(...A[j1], a), P(...A[j1], b), P(...B[j1], b), P(...B[j1], a), l); }
    return fertig(r);
  }

  /* ---------- Stutzen: Kanäle vom Gefäß bis hinter den Bioschild ---------- */
  const RE = 18.1, HW = 0.86, WS = 0.07; // Ende der Kanäle, halbe lichte Breite, Wandstärke
  const kanal = (w, u, o, su, so, part = 'gefaess', f = 'edel') => { // u, o: Anfang unten und oben am Gefäß, su, so: Steigung
    const halb = w === WE, U = (R, d = 0) => [R, u[1] + (R - u[0]) * su - d], O = (R, d = 0) => [R, o[1] + (R - o[0]) * so + d], s0 = halb ? 0 : -HW, gs = [prisma([U(u[0], WS), U(RE, WS), U(RE), U(u[0])], s0, HW, w), prisma([O(o[0]), O(RE), O(RE, WS), O(o[0], WS)], s0, HW, w)];
    const seite = [U(u[0], WS), U(RE, WS), O(RE, WS), O(o[0], WS)]; gs.push(prisma(seite, HW, HW + WS, w)); if (!halb) gs.push(prisma(seite, -HW - WS, -HW, w)); netz(verbinde(gs), mat(part, f), part);
  };
  const aU = [9.66, -0.42], aO = [9.25, 1.62], oU = GA[J(42)], oO = GA[J(56)], uO = GA[J(-42)], uU = GA[J(-58)];
  for (const w of AEQ) kanal(w, aU, aO, 0, 0); for (const w of OBEN) kanal(w, oU, oO, 0.2, 0.11); for (const w of UNTEN) kanal(w, uU, uO, -0.02, -0.1);

  /* ---------- Blanket: 440 Module in 18 Reihen, vorn die erste Wand aus Wolfram ---------- */
  {
    const nn = WAND.map((p, i) => { const a = WAND[Math.max(0, i - 1)], b = WAND[Math.min(18, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), aus = (i, d) => [WAND[i][0] + nn[i][0] * d, WAND[i][1] + nn[i][1] * d];
    const block = [], platte = [], sB = [], sP = [], teil = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    // Reihen 14 und 15 liegen auf Höhe der mittleren Stutzen: dort füllen die Module den Platz zwischen den Öffnungen
    const loch = [...AEQ.map((x) => [x - 5.45, x + 5.45]), ...NB.map((x) => [x - 2.15, x + 12.15])].sort((a, b) => a[0] - b[0]), zwischen = []; { let a = VON; for (const [x, y] of [...loch, [BIS, BIS]]) { if (x - a > 1) { const n = Math.max(1, Math.round((x - a) / 10.5)); for (let k = 0; k < n; k++) zwischen.push([a + (x - a) * k / n, a + (x - a) * (k + 1) / n]); } a = Math.max(a, y); } }
    for (let r = 0; r < 18; r++) {
      const st = r < 10 ? 20 : 10, f = 0.045 / (WAND[r][0] * RAD), phi = [], frei = [], M0 = []; if (r === 13 || r === 14) M0.push(...zwischen); else for (let w = VON; w < BIS - 0.01; w += st) M0.push([w, Math.min(BIS, w + st)]);
      M0.forEach(([a, b], k) => { if (k) frei.push(true); phi.push(a + (a > VON ? f / 2 : 0), b - (b < BIS ? f / 2 : 0)); frei.push(false); });
      const voll = (i) => !frei[i];
      const l = Math.hypot(WAND[r + 1][0] - WAND[r][0], WAND[r + 1][1] - WAND[r][1]), g = 0.022 / l, zeile = (d) => { const a = aus(r, d), b = aus(r + 1, d); return [teil(a, b, g), teil(a, b, 1 - g)]; };
      const v = gitter(zeile(0), zeile(0.09), phi, { voll }), h = gitter(zeile(0.105), zeile(0.45), phi, { voll }); platte.push(v.haut); sP.push(v.schnitt); block.push(h.haut); sB.push(h.schnitt);
    }
    netz(verbinde(platte.concat(sP)), mat('blanket', 'wolfram'), 'blanket'); netz(verbinde(block.concat(sB)), mat('blanket', 'edel'), 'blanket');
  }

  /* ---------- Divertor: 54 Kassetten am Boden ---------- */
  {
    const st = 360 / 54, phi = [], frei = []; for (let k = 0; k * st < BIS - VON - 0.01; k++) { const a = VON + k * st, b = Math.min(BIS, a + st); phi.push(a + (k ? 0.13 : 0)); frei.push(false); phi.push(b - (b < BIS ? 0.13 : 0)); frei.push(true); } const o = { voll: (i) => !frei[i] };
    const a = [[4.02, -2.75], [4, -3.5], [4.28, -4.05], [4.55, -4.42], [5, -4.45], [5.5, -4.66], [5.76, -4.55], [6.05, -3.9], [6.32, -3.25]], b = [[3.74, -2.82], [3.72, -3.6], [3.87, -4.2], [4.25, -4.72], [5, -5.05], [5.6, -5.08], [6.15, -4.85], [6.48, -4.3], [6.72, -3.42]];
    koerper('divertor', 'edel', a, b, phi, o);
    const vor = (l, d) => l.map((p, i) => { const q = l[Math.max(0, i - 1)], r = l[Math.min(l.length - 1, i + 1)], e = Math.hypot(r[0] - q[0], r[1] - q[1]); return [p[0] - (r[1] - q[1]) / e * d, p[1] + (r[0] - q[0]) / e * d]; });
    for (const l of [a.slice(0, 4), a.slice(5)]) { const u = vor(l, 0.012); koerper('divertor', 'wolfram', vor(l, 0.11), u, phi, o); }
    const dom = [[4.66, -4.24], [4.86, -3.99], [5.22, -3.99], [5.42, -4.3]]; koerper('divertor', 'wolfram', dom, dom.map(([r, z], i) => [r + [0.09, 0.03, -0.03, -0.09][i], z - 0.1]), phi, o); koerper('divertor', 'edel', ...rechteck(4.98, 5.1, -4.45, -4.09), phi, o);
  }

  /* ---------- Toroidalfeldspulen: 18, D-förmig. Eine ist in der Mitte durchgeschnitten und zeigt ihre Wicklung ---------- */
  const SA = dform(2.16, 11.15, 7, 4), SI = dform(3.12, 10.08, 6.12, 3.9);
  {
    const breit = (R) => Math.min(0.5, R * Math.tan(10 * RAD) * 0.985), n = SA.length;
    const spule = (w, s0 = -1, s1 = 1, A = SA, B = SI, o = leer()) => { const pA = (j, s) => P(...A[j], w, s * breit(A[j][0])), pB = (j, s) => P(...B[j], w, s * breit(B[j][0])), t = P(0, -YM, w, 1), nA = profilN(A, B, true), nB = profilN(B, A, true), rn = (e) => [e[0] * Math.cos(w * RAD), e[1], e[0] * Math.sin(w * RAD)];
      for (let j = 0; j < n; j++) { const k = (j + 1) % n; viereck(o, pA(j, s0), pA(k, s0), pA(k, s1), pA(j, s1), sub3(pA(j, 0), pB(j, 0)), [rn(nA[j]), rn(nA[k]), rn(nA[k]), rn(nA[j])]); viereck(o, pB(j, s0), pB(k, s0), pB(k, s1), pB(j, s1), sub3(pB(j, 0), pA(j, 0)), [rn(nB[j]), rn(nB[k]), rn(nB[k]), rn(nB[j])]);
        for (const s of [s0, s1]) viereck(o, pA(j, s), pA(k, s), pB(k, s), pB(j, s), s === s1 ? t : t.map((v) => -v)); } return o; };
    const alle = leer(); for (let w = 130; w < BIS; w += 20) spule(w, -1, 1, SA, SI, alle); spule(BIS, -1, 0, SA, SI, alle); netz(fertig(alle), mat('tf', 'spule'), 'tf');
    // Wicklung auf der Schnittfläche: Windungen liegen als D ineinander
    const lagen = canvasTex(16, 256, (g) => { g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, 16, 256); for (let k = 0; k < 11; k++) { g.fillStyle = '#c98a4a'; g.fillRect(0, 6 + k * 22.4, 16, 16); g.fillStyle = '#e9b06e'; g.fillRect(0, 9 + k * 22.4, 16, 4); } }), o = leer(), a = misch(SA, SI, 0.2), b = misch(SA, SI, 0.86), t = P(0, -YM, WA, 1);
    for (let j = 0; j < n; j++) { const k = (j + 1) % n; viereck(o, P(...a[j], WA, 0.012), P(...a[k], WA, 0.012), P(...b[k], WA, 0.012), P(...b[j], WA, 0.012), t, null, [0, 0, 1, 0, 1, 1, 0, 1]); } const m = mat('tf', 'weiss', { name: 'wicklung' }); m.map = lagen; m.metalness = 0.35; netz(fertig(o), m, 'tf');
    // Verbindung der Spulen untereinander: Stahlfelder zwischen den Stutzenreihen; Füße auf dem Ring des Kryostaten
    const phi = winkel(VON, BIS, 5), ma = misch(SA, SI, 0.4), mb = misch(SA, SI, 0.6), feld = (von, bis) => { const j0 = J(von), j1 = J(bis); koerper('tf', 'spule', ma.slice(j0, j1 + 1), mb.slice(j0, j1 + 1), phi); }; feld(24, 36); feld(-28, -13); feld(65, 82); feld(-82, -66);
    for (let w = 130; w <= BIS; w += 20) netz(prisma([[9.75, -9.1], [10.45, -9.1], [10.45, -3.6], [9.75, -4.35]], -0.36, w === BIS ? 0 : 0.36, w), mat('tf', 'edel'), 'tf');
  }

  /* ---------- Poloidalfeldspulen (Lage belegt), Korrekturspulen, Zentralsolenoid ---------- */
  const leiter = (f1, f2, nx, ny) => canvasTex(128, 128, (g) => { g.fillStyle = f1; g.fillRect(0, 0, 128, 128); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = 128 / nx, b = 128 / ny; g.fillStyle = '#8c949b'; g.fillRect(i * a + 1.5, j * b + 1.5, a - 3, b - 3); g.fillStyle = f2; g.beginPath(); g.ellipse((i + 0.5) * a, (j + 0.5) * b, a * 0.33, b * 0.33, 0, 0, TAU); g.fill(); } });
  const PF = [['PF1', 3.95, 7.56, 0.97, 0.98], ['PF2', 8.31, 6.53, 0.65, 0.6], ['PF3', 11.94, 3.27, 0.71, 1.13], ['PF4', 11.91, -2.24, 0.65, 1.13], ['PF5', 8.4, -6.73, 0.82, 0.95], ['PF6', 4.29, -7.56, 1.63, 0.98]];
  // Schnittflächen mit Leitern: uv auf das Rechteck beziehen
  const ringspule = (part, f, r0, r1, z0, z1, tex) => { const g = gitter(...rechteck(r0, r1, z0, z1), winkel(VON, BIS, 3)); netz(g.haut, mat(part, f), part); const u = g.schnitt.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) - r0) / (r1 - r0), (u.getY(i) - z0) / (z1 - z0)); netz(g.schnitt, tex, part); };
  {
    const phi = winkel(VON, BIS, 3);
    for (const [n, R, Z, b, h] of PF) { const m = mat('pf', 'weiss', { name: n }); m.map = leiter('#2f3a35', '#c98a4a', Math.round(b / 0.06), Math.round(h / 0.06)); m.metalness = 0.3; ringspule('pf', 'ring', R - b / 2, R + b / 2, Z - h / 2, Z + h / 2, m); }
    // Halter an jeder Toroidalfeldspule
    for (let w = 130; w < BIS; w += 20) { const h = (poly) => netz(prisma(poly, -0.3, 0.3, w), mat('pf', 'stahl'), 'pf'); h([[11.05, 2.9], [11.58, 2.9], [11.58, 3.65], [10.6, 3.65]]); h([[11.0, -2.65], [11.58, -2.65], [11.58, -1.85], [11.0, -1.85]]); h([[8.05, 5.9], [8.6, 5.6], [8.6, 6.22], [8.05, 6.22]]); h([[8.05, -6.24], [8.75, -6.24], [8.75, -5.5], [8.05, -5.9]]); h([[3.6, 6.4], [4.3, 6.7], [4.3, 7.06], [3.6, 7.06]]); h([[3.6, -7.06], [4.9, -7.06], [4.9, -6.8], [3.6, -6.3]]); }
    // Seitliche Korrekturspulen: sechs Rahmen zu je 60°
    for (let k = 0; k < 5; k++) { const a = Math.max(VON, 90 + k * 60 + 0.8), b = Math.min(BIS, 150 + k * 60 - 0.8), q = winkel(a, b, 3); for (const [z0, z1] of [[2.22, 2.4], [-1.42, -1.24]]) koerper('pf', 'kupfer', ...rechteck(11.24, 11.42, z0, z1), q); for (const w of [90 + k * 60 + 0.8, 150 + k * 60 - 1.7]) if (w >= VON && w < BIS) koerper('pf', 'kupfer', ...rechteck(11.24, 11.42, -1.24, 2.22), [w, w + 0.9]); }
    // Zentralsolenoid: sechs Module, je 40 Lagen übereinander
    for (let k = 0; k < 6; k++) { const z = -5 + 2 * k, m = mat('cs', 'weiss', { name: 'cs' + (k % 2) }); if (!m.map) { m.map = leiter('#3a2a1c', '#d79a55', 14, 40); m.metalness = 0.3; } ringspule('cs', 'solenoid', 1.315, 2.065, z - 0.97, z + 0.97, m); if (k < 5) koerper('cs', 'edel', ...rechteck(1.33, 2.05, z + 0.975, z + 1.025), phi); }
    koerper('cs', 'edel', ...rechteck(1.2, 2.09, 5.98, 6.6), phi); koerper('cs', 'edel', ...rechteck(1.2, 2.09, -6.6, -5.98), phi);
    for (let w = VON + 10; w < BIS; w += 40) koerper('cs', 'edel', ...rechteck(1.2, 1.3, -5.98, 5.98), [w - 7, w + 7]); // Zuganker innen
  }

  /* ---------- Wärmeschilde und Kryostat ---------- */
  const kPhi = winkel(VON, BIS, 5, LUECKEN.filter(da).flatMap((w) => [w - 3.9, w + 3.9]).concat(NB.flatMap((w) => [w - 10.8, w - 4.8])));
  const loecher = (Z, phi, dz = 0.12) => (i, j) => { const w = (phi[i] + phi[i + 1]) / 2, z = (Z[j][1] + Z[j + 1][1]) / 2, n = (l, h) => l.some((x) => Math.abs(w - x) < h); if (Z[j][0] < 12.5) return true; return !((z > ZL[2] - dz && z < ZL[3] + dz && (n(AEQ, 3.9) || NB.some((x) => w > x - 10.8 && w < x - 4.8))) || (z > ZL[4] && z < ZL[5] && n(OBEN, 3.9)) || (z > ZL[0] && z < ZL[1] && n(UNTEN, 3.9))); };
  const ZL = [-5.35, -4.05, -0.6, 1.8, 4.85, 5.95]; // Höhen der Öffnungen im Kryostaten: unten, äquatorial, oben
  {
    // Schild zwischen Gefäß und Spulen
    const s = nach(GA, 0.13), s2 = nach(GA, 0.17); koerper('kryostat', 'silber', s2, s, gefaessPhi, { zu: true, voll: offen(gefaessPhi) });
    const zs = [-9.5, ZL[0], ZL[1], ZL[2], ZL[3], ZL[4], ZL[5], 8, 10.5];
    const kup = []; for (let k = 1; k <= 8; k++) { const t = k / 8 * 90 * RAD; kup.push([14.1 * Math.cos(t) + 0.001, 10.5 + 5.2 * Math.sin(t)]); }
    const A = [[0.02, -13.2], [10, -13.2], [10, -9.9], [14.1, -9.9], ...zs.map((z) => [14.1, z]), ...kup], B = [[0.02, -13.05], [9.9, -13.05], [9.9, -9.5], [13.98, -9.5], [13.98, -9.49], ...zs.slice(1).map((z) => [13.98, z]), ...kup.map(([r, z]) => [Math.max(0.01, r - 0.1 * r / 14.1), z - 0.11])];
    koerper('kryostat', 'kryo', A, B, kPhi, { voll: loecher(A, kPhi) });
    const C = [...zs.slice(1).map((z) => [13.5, z])], D = C.map(([r, z]) => [r - 0.04, z]); koerper('kryostat', 'silber', C, D, kPhi, { voll: loecher(C, kPhi) });
    for (const z of [-8, -6.4, -2.4, 3.3, 7.2, 9]) koerper('kryostat', 'stahl', ...rechteck(14.1, 14.4, z - 0.05, z + 0.05), winkel(VON, BIS, 5));
    koerper('kryostat', 'edel', ...rechteck(9.95, 13.97, -9.5, -9.1), winkel(VON, BIS, 5)); // Ring, der die Maschine trägt
    for (const r of [4, 7]) koerper('kryostat', 'stahl', ...rechteck(r, r + 0.12, -13.6, -13.2), winkel(VON, BIS, 5));
  }

  /* ---------- Plasma: leuchtende Hülle, Temperatur auf den Schnittflächen, Bahnen entlang der Feldlinien ---------- */
  const AX = [6.45, 0.5], bez = (a, b, c2, t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c2[i]), XP = [5.1, -3.4];
  const PL = (() => { const l = []; for (let k = 0; k <= 32; k++) { const t = k / 32 * Math.PI; l.push([6.2 + 2 * Math.cos(t + 0.51 * Math.sin(t)), 0.3 + 3.7 * Math.sin(t)]); } for (let k = 1; k <= 14; k++) l.push(bez([4.2, 0.3], [4.2, -2.2], XP, k / 14)); for (let k = 13; k >= 1; k--) l.push(bez([8.2, 0.3], [8.2, -1.9], XP, k / 14)); return l; })();
  const fluss = (r) => PL.map(([R, Z]) => [AX[0] + (R - AX[0]) * r, AX[1] + (Z - AX[1]) * r]);
  const pU = { uA: { value: 1 }, uH: { value: 1 }, uT: { value: 0 } }; // uA Helligkeit, uH Temperatur 0 bis 1
  {
    const o = leer(), phi = winkel(VON, BIS, 3), n = PL.length, nP = profilN(PL, PL.map(() => AX), true).map((e, j) => e || norm([PL[j][0] - AX[0], PL[j][1] - AX[1]]));
    phi.forEach((w, i) => { PL.forEach((p, j) => { o.pos.push(...P(...p, w)); o.nor.push(nP[j][0] * Math.cos(w * RAD), nP[j][1], nP[j][0] * Math.sin(w * RAD)); o.uv.push(w / 360, j / n); }); if (i) for (let j = 0; j < n; j++) { const a = (i - 1) * n + j, b = (i - 1) * n + (j + 1) % n; o.idx.push(a, b, a + n, b, b + n, a + n); } });
    const hm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: pU, vertexShader: 'varying vec3 vN, vV; varying vec2 vU; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -q.xyz; vU = uv; gl_Position = projectionMatrix * q; }',
      fragmentShader: `varying vec3 vN, vV; varying vec2 vU; uniform float uA, uH, uT; void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV))), b = .5 + .5 * sin((vU.x * 18. - vU.y * 6. + uT * .25) * 6.2832);
        vec3 c = mix(vec3(.95, .25, .62), vec3(.72, .38, 1.), .35 * b); gl_FragColor = vec4(c * uA * (.10 + .75 * pow(f, 2.4)) * (.86 + .14 * b), 1.); }` });
    const h = netz(fertig(o), hm, 'plasma'); h.userData.noShadow = true; h.userData.fx = true; h.renderOrder = 5;
    // Schnittflächen: Farbe nach Temperatur, Mitte am heißesten
    const s = leer(), K = 14; for (const w of [VON, BIS]) { const i0 = s.pos.length / 3; for (let k = 0; k <= K; k++) fluss(k / K).forEach((p) => { s.pos.push(...P(...p, w, w === VON ? -0.004 : 0.004)); s.nor.push(0, 1, 0); s.uv.push(k / K, 0); }); for (let k = 0; k < K; k++) for (let j = 0; j < n; j++) { const a = i0 + k * n + j, b = i0 + k * n + (j + 1) % n; s.idx.push(a, b, a + n, b, b + n, a + n); } }
    const sm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: pU, vertexShader: 'varying float vR; void main(){ vR = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying float vR; uniform float uA, uH; void main(){ float t = pow(max(0., 1. - vR * vR), 1.35) * uH; vec3 c = mix(vec3(.36, .10, .52), vec3(.86, .16, .46), smoothstep(.0, .22, t)); c = mix(c, vec3(1., .47, .14), smoothstep(.2, .5, t)); c = mix(c, vec3(1., .86, .42), smoothstep(.48, .78, t)); c = mix(c, vec3(1., .985, .93), smoothstep(.76, 1., t)); gl_FragColor = vec4(c, uA * (.93 - .5 * smoothstep(.86, 1., vR))); }` });
    const q = netz(fertig(s), sm, 'plasma'); q.userData.noShadow = true; q.userData.fx = true; q.renderOrder = 6;
  }
  // Punkt auf einer Flussfläche: r = 0 Achse bis 1 Rand, t = Anteil des Umlaufs von außen über oben
  const aufFluss = (r, t) => { const n = PL.length, u = ((t % 1) + 1) % 1 * n, i = Math.floor(u), k = u - i, a = PL[i], b = PL[(i + 1) % n]; return [0, 1].map((x) => AX[x] + (a[x] + (b[x] - a[x]) * k - AX[x]) * r); };
  // Plasmastrom und Toroidalfeld laufen von oben gesehen im Uhrzeigersinn (Winkel wächst). Rechte-Hand-Regel: außen zeigt das Poloidalfeld dann nach oben, t wächst also mit. Sicherheitsfaktor rund 3 nahe dem Rand
  { const w = []; for (let k = 0; k < 14; k++) { const l = []; for (let a = VON + 1; a <= BIS - 1; a += 5.96) l.push(P(...aufFluss(0.95, k / 14 + (a - VON) / 360 / 3), a)); w.push(new T.CatmullRomCurve3(l.map((p) => V3(...p)))); } FL.push([flow(w, 0.022, 0xffc4e4, world, 9, { amp: 0.8 }), 1.1, 'plasma']); }

  /* ---------- Neutronen: fliegen geradeaus bis in das Blanket, Magnetfelder halten sie nicht ---------- */
  const inWand = (x, y, z) => { const R = Math.hypot(x, z), Z = y - YM; let innen = false; const Q = WAND.concat([[5.6, -4.4], [4.5, -4.2]]); for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > Z) !== (Q[j][1] > Z) && R < (Q[j][0] - Q[i][0]) * (Z - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) innen = !innen; return innen; };
  const NEU = { n: 70, im: null, l: [] }; {
    NEU.im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }), NEU.n); NEU.im.frustumCulled = false; NEU.im.userData.fx = true; NEU.im.renderOrder = 7; world.add(NEU.im); }
  const neutron = (o) => { const w = VON + 4 + rnd() * (BIS - VON - 8), p = P(...aufFluss(Math.sqrt(rnd()) * 0.45, rnd()), w), u = rnd() * 2 - 1, a = rnd() * TAU, s = Math.sqrt(1 - u * u), d = V3(s * Math.cos(a), u, s * Math.sin(a)); let L = 0.2; while (L < 9 && inWand(p[0] + d.x * L, p[1] + d.y * L, p[2] + d.z * L)) L += 0.1; const e = [p[0] + d.x * L, p[2] + d.z * L], we = (Math.atan2(e[1], e[0]) / RAD + 360) % 360; o.p = V3(...p); o.d = d; o.L = we > WA && we < WE ? 0 : L; o.t = 0; o.v = 5 + rnd(); o.q = new T.Quaternion().setFromUnitVectors(V3(0, 0, 1), d); return o; };
  for (let i = 0; i < NEU.n; i++) { const o = neutron({}); o.t = rnd() * 0.6; NEU.l.push(o); }


  /* =====================================================================
     GEBÄUDE UND ANLAGE
     ===================================================================== */
  const KX = 60, KZ = 40, TX = 33, YB = -13, BR = 15, BA = 17.8; // Komplex 120 × 80 m, Tokamakgebäude ±33 m, Boden des Kellers, Bioschild innen und außen
  /* ---------- Bioschild: Betonschacht mit 18 ebenen Seiten ---------- */
  {
    const nb = NB.flatMap((w) => [w - 13.6, w - 6]), phi = winkel(VON, BIS, 10, [...LUECKEN.filter(da).flatMap((w) => [w - 3.4, w + 3.4]), ...nb]), zs = [YB - YM, -5.9, -4.35, -0.7, 1.9, 4.9, 6.35, 15.5], A = zs.map((z) => [BA, z]), B = zs.map((z) => [BR, z]);
    const voll = (i, j) => { const w = (phi[i] + phi[i + 1]) / 2, n = (l) => l.some((x) => Math.abs(w - x) < 3.4); return !((j === 1 && n(UNTEN)) || (j === 3 && (n(AEQ) || NB.some((x) => w > x - 13.6 && w < x - 6))) || (j === 5 && n(OBEN))); };
    koerper('gebaeude', 'beton', A, B, phi, { voll, facette: 20, versatz: 0, sf: 'betond' });
    koerper('gebaeude', 'betond', ...rechteck(0.05, 15.2, 15.6, 17), winkel(VON, BIS, 10), { facette: 20 }); // Deckel aus Beton
  }
  /* ---------- Geschossdecken rings um den Schacht. weg = [von, bis] offener Winkelbereich ---------- */
  const rand = (w) => { const x = Math.cos(w * RAD), z = Math.sin(w * RAD), t = Math.min(KX / Math.abs(x || 1e-9), KZ / Math.abs(z || 1e-9)); return [x * t, z * t]; };
  const decke = (y, d, a, b, x1 = KX) => { const s = new T.Shape(), E = [Math.atan2(KZ, KX), Math.PI - Math.atan2(KZ, KX), Math.PI + Math.atan2(KZ, KX), TAU - Math.atan2(KZ, KX)].map((v) => v / RAD).flatMap((v) => [v, v + 360]), l = [b, ...E.filter((v) => v > b && v < a + 360), a + 360].map(rand); l.forEach(([x, z], i) => { x = Math.max(-KX, Math.min(x1, x)); i ? s.lineTo(x, z) : s.moveTo(x, z); }); for (let w = a + 360; w >= b - 0.01; w -= 5) { const m = Math.round(w / 20) * 20, r = (BA + 0.02) * Math.cos(10 * RAD) / Math.cos((w - m) * RAD); s.lineTo(Math.cos(w * RAD) * r, Math.sin(w * RAD) * r); } s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).rotateX(Math.PI / 2); netz(g, mat('gebaeude', 'beton'), 'gebaeude').position.y = y; };
  const EB = [-7.6, -2, 4.2, 10.4, 16.6]; // Oberkanten: Keller 1, Erdgeschoss (Mittelebene), Stutzen oben, darüber
  decke(EB[0], 0.6, WA, WE); decke(EB[1], 0.7, WA, WE); decke(EB[2], 0.6, -4, 212); decke(EB[3], 0.6, -4, 212); decke(EB[4], 0.6, -4, 212); // die oberen drei sind vorn offen gezeichnet
  {
    const G = 'gebaeude', frei = (x, z, a, b) => { const w = (Math.atan2(z, x) / RAD + 360) % 360; return !(w > a && w < b) && Math.hypot(x, z) > 22; };
    kasten(G, 'beton', -KX, KX, YB - 1.5, YB, -KZ, KZ); kasten('', 'betond', -KX - 2, KX + 2, -17.6, -16, -KZ - 2, KZ + 2); // Bodenplatte des Komplexes und Boden der Grube
    for (let i = 0; i < 29; i++) for (let j = 0; j < 17; j++) { const x = -KX + 1.4 + i * (2 * KX - 2.8) / 28, z = -KZ + 1.4 + j * (2 * KZ - 2.8) / 16; stab(G, 'betond', [x, -16, z], [x, -14.75, z], 0.6); kasten(G, 'schwarz', x - 0.45, x + 0.45, -14.75, YB - 1.5, z - 0.45, z + 0.45); } // 493 Säulen mit Erdbebenlagern
    for (const s of [-1, 1]) { kasten('', 'betond', s * (KX + 2) - (s < 0 ? 0.8 : 0), s * (KX + 2) + (s > 0 ? 0.8 : 0), -17.6, 0.12, -KZ - 2.8, KZ + 2.8); kasten('', 'betond', -KX - 2, KX + 2, -17.6, 0.12, s * (KZ + 2) - (s < 0 ? 0.8 : 0), s * (KZ + 2) + (s > 0 ? 0.8 : 0)); }
    // Stützen in den Geschossen
    const Y = [YB, ...EB]; for (let e = 0; e < 5; e++) for (const x of [-58, -46, -34, -22, 0, 22, 34, 46, 58]) for (const z of [-38, -24, 0, 24, 38]) if (e < 2 ? frei(x, z, WA, WE) : frei(x, z, -1, 212) && frei(x, z, 356, 361)) kasten(G, 'beton', x - 0.45, x + 0.45, Y[e], Y[e + 1] - (e === 1 ? 0.7 : 0.6), z - 0.45, z + 0.45);
  }
  /* ---------- Fassaden: poliertes Edelstahlblech im Wechsel mit grau lackiertem Metall. In der Innenansicht durchsichtig ---------- */
  const bahn = canvasTex(256, 64, (g) => { for (let k = 0; k < 4; k++) { const x = k * 64, p = k % 2; const v = g.createLinearGradient(x, 0, x + 64, 0); v.addColorStop(0, p ? '#747c84' : '#cfd8df'); v.addColorStop(0.5, p ? '#7d858d' : '#f3f7fa'); v.addColorStop(1, p ? '#6f777f' : '#d3dce3'); g.fillStyle = v; g.fillRect(x, 0, 64, 64); g.fillStyle = 'rgba(30,36,42,.35)'; g.fillRect(x, 0, 1.5, 64); } g.fillStyle = 'rgba(30,36,42,.22)'; g.fillRect(0, 0, 256, 1.5); }); bahn.wrapS = bahn.wrapT = T.RepeatWrapping;
  const glasteile = [];
  const huelle = (x0, x1, y0, y1, z0, z1, l, o = {}) => { const m = M.shell(o.farbe || 0xffffff); if (l) { m.map = bahn.clone(); m.map.repeat.set(l / 18, (y1 - y0) / 6); m.metalness = 0.5; m.roughness = 0.24; } const q = netz(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); q.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); c.reg(q, 'gebaeude', { shell: true }); q.userData.wand = [0, 0, 0]; glasteile.push(q); return q; };
  const haus = (x0, x1, y0, y1, z0, z1, ohne = '') => { const t = 0.35, D = { dach: () => huelle(x0, x1, y1, y1 + 0.5, z0, z1, 0, { farbe: 0xaab0b4 }), w: () => huelle(x0, x0 + t, y0, y1, z0 + t, z1 - t, z1 - z0), o: () => huelle(x1 - t, x1, y0, y1, z0 + t, z1 - t, z1 - z0), n: () => huelle(x0, x1, y0, y1, z0, z0 + t, x1 - x0), s: () => huelle(x0, x1, y0, y1, z1 - t, z1, x1 - x0) }; for (const k in D) if (!ohne.split(' ').includes(k)) D[k]().userData.wand = { dach: [0, 1, 0], w: [-1, 0, 0], o: [1, 0, 0], n: [0, 0, -1], s: [0, 0, 1] }[k]; };
  haus(-TX, TX, YB, 60, -KZ + 0.4, KZ - 0.4, 'n'); haus(-KX, -TX - 0.05, YB, 34, -KZ + 0.4, KZ - 0.4, 'o'); haus(TX + 0.05, KX, YB, 34, -KZ + 0.4, KZ - 0.4, 'w');
  const MZ0 = -139; haus(-30, 30, 0.12, 60, MZ0, -KZ - 2.9, 's'); // Montagehalle, zum Tokamakgebäude hin offen: gemeinsame Kranbahn
  huelle(-TX, -30, YB, 60, -KZ + 0.4, -KZ + 0.75, 12); huelle(30, TX, YB, 60, -KZ + 0.4, -KZ + 0.75, 12); huelle(-30, 30, YB, 17, -KZ + 0.4, -KZ + 0.75, 60);
  {
    const G = 'gebaeude'; kasten(G, 'betond', -30, 30, 0.02, 0.14, MZ0, -KZ - 2.9);
    for (const s of [-1, 1]) { kasten(G, 'gelb', s * 27.6 - 0.6, s * 27.6 + 0.6, 42.6, 44, MZ0 + 0.6, KZ - 1); for (let z = MZ0 + 2; z < -KZ - 3; z += 10.6) kasten(G, 'grau', s * 28.9 - 0.45, s * 28.9 + 0.45, 0.14, 59.8, z - 0.5, z + 0.5); for (let z = MZ0 + 2; z < -KZ - 3; z += 10.6) kasten(G, 'grau', s * 28 - 0.5, s * 28 + 0.5, 41.4, 42.6, z - 0.4, z + 0.4); for (const z of [-36, -24, -12, 0, 12]) kasten(G, 'grau', s * 28.9 - 0.45, s * 28.9 + 0.45, EB[4], 59.8, z - 0.5, z + 0.5); }
    for (const z of [-118, -100]) { for (const e of [-3.4, 3.4]) kasten(G, 'gelb', -28, 28, 44.1, 47.2, z + e - 0.7, z + e + 0.7); kasten(G, 'dunkel', -4, 4, 47.2, 49.4, z - 4.2, z + 4.2); for (const x of [-2, 2]) stab(G, 'schwarz', [x, 30, z], [x, 47.2, z], 0.12); kasten(G, 'gelb', -2.8, 2.8, 28.6, 30, z - 0.7, z + 0.7); } // zwei Brückenkrane zu je 750 t
    for (let z = MZ0 + 4; z < 12; z += 10.6) kasten(G, 'grau', -28.4, 28.4, 57.6, 58.8, z - 0.3, z + 0.3); // Dachträger
  }

  /* ---------- Heizung mit Neutralstrahlen: zwei Injektoren, tangential in Richtung des Plasmastroms ---------- */
  const strahl = []; {
    const N = 'nbi', RT = 5.3, Z = 0.62;
    for (const wp of NB) {
      const wt = (wp + 60) * RAD, u = V3(Math.cos(wt), 0, Math.sin(wt)), d = V3(-Math.sin(wt), 0, Math.cos(wt)), T0 = u.clone().multiplyScalar(RT), g = new T.Group(); g.position.set(T0.x, YM + Z, T0.z); g.quaternion.setFromUnitVectors(V3(1, 0, 0), d.clone().negate()); world.add(g); // örtliche x-Achse: vom Berührpunkt zur Quelle
      const kst = (f, x0, x1, y0, y1, z0, z1, part = N) => { const o = netz(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat(part, f), part, g); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return o; };
      const rohr = (f, x0, x1, r, seg = 28) => { const o = netz(new T.CylinderGeometry(r, r, x1 - x0, seg).rotateZ(Math.PI / 2), mat(N, f), N, g); o.position.x = (x0 + x1) / 2; return o; };
      const kn = (x0, x1, b, h, t) => { kst('edel', x0, x1, -h - t, -h, -b, b); kst('edel', x0, x1, h, h + t, -b, b); kst('edel', x0, x1, -h - t, h + t, -b - t, -b); kst('edel', x0, x1, -h - t, h + t, b, b + t); };
      const s0 = 8.05, s1 = 18.7; kn(s0, s1, 0.5, 0.72, 0.07); kst('stahl', s1, s1 + 0.25, -1.25, 1.25, -1.1, 1.1); kn(s1 + 0.25, 19.9, 0.62, 0.8, 0.08); kst('blau', 19.9, 20.7, -1.9, 1.9, -1.2, 1.2); kn(20.7, 21.3, 0.62, 0.8, 0.08);
      // Strahlgefäß 10,3 × 4,6 × 3,8 m, vorn offen gezeigt: Kalorimeter, Restionenfänger, Neutralisator
      const x0 = 21.3, x1 = 31.6; kst('edel', x0, x1, -1.98, -1.9, -2.3, 2.3); kst('edel', x0, x1, -1.9, 1.9, 2.22, 2.3); kst('edel', x0, x0 + 0.1, -1.9, 1.9, 1.0, 2.22); kst('edel', x0, x0 + 0.1, -1.9, 1.9, -2.3, -1.0); kst('edel', x0, x0 + 0.1, 0.95, 1.9, -1, 1); kst('edel', x0, x0 + 0.1, -1.9, -0.95, -1, 1);
      for (let k = 0; k < 5; k++) kst('stahl', x0 + 1 + k * 2, x0 + 1.15 + k * 2, -1.9, 1.9, 2.3, 2.42);
      for (const e of [-1, 1]) { const k = netz(new T.BoxGeometry(2.4, 1.3, 0.06), mat(N, 'kupfer'), N, g); k.position.set(x0 + 2, 0, e * 0.72); k.rotation.y = e * 0.06; }
      for (let k = 0; k < 5; k++) kst('kupfer', x0 + 3.9, x0 + 5.7, -0.75, 0.75, -0.5 + k * 0.25 - 0.012, -0.5 + k * 0.25 + 0.012); for (let k = 0; k < 5; k++) kst('alu', x0 + 6.2, x0 + 9.2, -0.78, 0.78, -0.5 + k * 0.25 - 0.03, -0.5 + k * 0.25 + 0.03);
      for (const [a, b] of [[x0 + 1, x0 + 3.2], [x0 + 3.9, x0 + 5.7], [x0 + 6.2, x0 + 9.2]]) kst('dunkel', a, b, -1.9, -0.84, -0.6, 0.6);
      kst('silber', x0 + 0.8, x0 + 9.4, -1.5, 1.5, 1.75, 2.1); // Kryopumpe an der Rückwand
      // Quelle: Ionenquelle und fünfstufiger Beschleuniger im eigenen Gefäß, dahinter die Hochspannungsdurchführung
      const a = x1, b = x1 + 4.9; kst('edel', a, b, -2.73, -2.65, -2.5, 2.5); kst('edel', a, b, -2.65, 2.65, 2.42, 2.5); kst('edel', b - 0.08, b, -2.65, 2.65, -2.5, 2.42); kst('edel', a, a + 0.08, 1, 2.65, -2.5, 2.42); kst('edel', a, a + 0.08, -2.65, -1, -2.5, 2.42); kst('edel', a, a + 0.08, -1, 1, 0.8, 2.42); kst('edel', a, a + 0.08, -1, 1, -2.5, -0.8);
      for (let k = 0; k < 6; k++) kst(k === 5 ? 'kupfer' : 'silber', a + 0.7 + k * 0.42, a + 0.8 + k * 0.42, -1.05, 1.05, -0.75, 0.75); kst('dunkel', a + 3.1, a + 3.7, -1.0, 1.0, -0.7, 0.7); for (const y of [-0.6, 0, 0.6]) for (const q of [-0.35, 0.35]) { const o = netz(new T.CylinderGeometry(0.2, 0.2, 0.3, 16).rotateZ(Math.PI / 2), mat(N, 'gelb'), N, g); o.position.set(a + 3.85, y, q); }
      for (let k = 0; k < 5; k++) { const o = netz(new T.CylinderGeometry(0.62 - 0.05 * (k % 2), 0.62 - 0.05 * (k % 2), 0.5, 24), mat(N, 'porzellan'), N, g); o.position.set(a + 3.4, 1.4 + k * 0.5 + 0.0, 0); }
      const lt = netz(new T.CylinderGeometry(0.45, 0.45, 2.3, 24), mat(N, 'hell'), N, g); lt.position.set(a + 3.4, 4.8, 0);
      for (const q of [x0 + 1, x0 + 5, x0 + 9, a + 1, a + 4]) for (const e of [-1.9, 1.9]) kst('dunkel', q - 0.2, q + 0.2, -YM - Z + EB[1], q < a ? -1.98 : -2.73, e - 0.2, e + 0.2);
      // Strahl: Ionen bis zum Neutralisator, danach neutrale Atome bis in das Plasma
      const sm = (hex, o) => new T.MeshBasicMaterial({ color: hex, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }), bl = (p, q, m) => { const o = netz(new T.BoxGeometry(q - p, 1.1, 0.8), m, null, g); o.position.x = (p + q) / 2; o.userData.fx = true; o.renderOrder = 5; strahl.push([m, m.opacity]); }; bl(x0 + 9.2, a + 2.7, sm(0xff9a4a, 0.3)); bl(-1.2, x0 + 9.2, sm(0x59b8ff, 0.24));
      const q = []; for (const y of [-0.4, 0, 0.4]) for (const z of [-0.25, 0.25]) q.push(new T.LineCurve3(V3(a + 2.6, y, z), V3(-1, y, z))); FL.push([flow(q, 0.045, 0xbfe4ff, g, 12, { amp: 0.9 }), 7, 'nbi']);
    }
  }

  /* ---------- Heizung mit Mikrowellen und Radiowellen: Sender im Gebäude neben der Montagehalle ---------- */
  const HX0 = 36, HX1 = 86, HZ0 = -96, HZ1 = -53; {
    const W = 'wellen', gx = (i) => HX0 + 7 + i * 3.4, gz = (j) => HZ1 - 6 - j * 8.6;
    kasten(W, 'betond', HX0, HX1, 0.02, 0.2, HZ0, HZ1); kasten(W, 'hell', HX0, HX1, 0.2, 12, HZ0, HZ0 + 0.35); kasten(W, 'hell', HX1 - 0.35, HX1, 0.2, 12, HZ0, HZ1); for (const [a, b, d, e] of [[HX0, HX0 + 0.35, HZ0, HZ1], [HX0, HX1, HZ1 - 0.35, HZ1]]) huelle(a, b, 0.2, 12, d, e, b - a > 1 ? 50 : 43); huelle(HX0, HX1, 12, 12.4, HZ0, HZ1, 0, { farbe: 0xaab0b4 });
    for (let j = 0; j < 4; j++) { for (let i = 0; i < 12; i++) { const x = gx(i), z = gz(j); stab(W, 'dunkel', [x, 0.2, z], [x, 1, z], 0.75); stab(W, 'blau', [x, 1, z], [x, 2.1, z], 0.62); stab(W, 'edel', [x, 2.1, z], [x, 2.9, z], 0.3); stab(W, 'kupfer', [x, 2.9, z], [x, 4.4, z], 0.36); stab(W, 'porzellan', [x, 4.4, z], [x, 4.7, z], 0.3); kasten(W, 'hell', x - 1.1, x + 1.1, 0.2, 2.5, z + 2.6, z + 3.8); }
      kasten(W, 'edel', gx(0) - 2.4, gx(11) + 0.4, 5.9, 6.0, gz(j) - 2.1, gz(j) - 0.9); }
    // Hohlleiter: aus jeder Senderreihe ein Bündel, über die Montagehalle hinweg zu den Stutzen an der Rückseite
    const hohl = (w, y, x, reihe, n) => { const l = [], e = P(18.3, 0, w), a = P(23.5, 0, w); for (let k = 0; k < n; k++) { const q = (k % 4 - 1.5) * 0.22, h = Math.floor(k / 4) * 0.22, yy = y + h, zz = gz(reihe) - 1.5 + q, t = V3(-Math.sin(w * RAD), 0, Math.cos(w * RAD)); l.push([[gx(11), 6.2 + h, zz], [x + q, 6.2 + h, zz], [x + q, 6.2 + h, -47 + q], [x + q, yy, -47 + q], [x + q, yy, a[2] + t.z * q], [a[0] + t.x * q, yy, a[2] + t.z * q], [e[0] + t.x * q, yy, e[2] + t.z * q]]); } leitung(W, l, 0.045, WELLE, { f: 'kupfer', tempo: 6, je: 0.3, an: 'ecrh', bogen: 0.35 }); };
    hohl(320, 7.4, 33.8, 0, 8); hohl(300, 7.9, 35.2, 1, 8); hohl(280, 8.4, 32.2, 2, 8); hohl(340, 1.4, 31, 3, 12);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) stab(W, 'kupfer', [gx(i), 3.4, gz(j)], [gx(i), 3.4, gz(j) - 1.5], 0.05), stab(W, 'kupfer', [gx(i), 3.4, gz(j) - 1.5], [gx(i), 6.1, gz(j) - 1.5], 0.05);
    // Antennen im Stutzen: Mikrowellenspiegel oben und in der Mitte, Radiowellenantenne in der Mitte
    for (const w of [280, 300, 320]) netz(prisma([[8.7, 3.85], [17.6, 5.65], [17.6, 6.25], [8.1, 4.75]], -0.6, 0.6, w), mat(W, 'edel'), W);
    netz(prisma([[8.75, -0.3], [11.4, -0.3], [11.4, 1.5], [8.75, 1.5]], -0.7, 0.7, 340), mat(W, 'edel'), W);
    for (let a = -3; a <= 3; a += 2) netz(prisma([[8.55, -0.35], [8.72, -0.35], [8.72, 1.5], [8.55, 1.5]], a * 0.18 - 0.13, a * 0.18 + 0.13, 360), mat(W, 'kupfer'), W); netz(prisma([[8.75, -0.3], [11.4, -0.3], [11.4, 1.5], [8.75, 1.5]], -0.7, 0.7, 360), mat(W, 'stahl'), W);
    leitung(W, [-0.35, 0.35].map((q) => [[11.4, YM + 0.6, q], [27, YM + 0.6, q], [27, YM + 0.6, -36 + q], [38 + q, YM + 0.6, -36 + q], [38 + q, YM + 0.6, -52], [38 + q, YM + 0.6, -58]]), 0.15, WELLE, { f: 'alu', tempo: 4, je: 0.3, an: 'icrh' }); kasten(W, 'grau', 36.8, 40.2, 0.2, 3.2, -61, -58);
  }

  /* ---------- Brennstoff und Vakuum: Tritiumgebäude, Pellet- und Gaszufuhr, Kryopumpen an den unteren Stutzen ---------- */
  {
    const B = 'brennstoff', y0 = EB[1];
    const PU = [120, 160, 240, 280, 320, 360]; // untere Stutzen mit Kryopumpe
    for (const w of PU) { const g = netz(new T.CylinderGeometry(0.42, 0.42, 1.9, 24).rotateZ(Math.PI / 2), mat(B, 'silber'), B), p = P(13.1, -4.72, w, w === WE ? 0.43 : 0); g.position.set(...p); g.rotation.set(0, -w * RAD, -0.07, 'YXZ'); }
    // Säulen der Isotopentrennung, Speicherbetten, Handschuhkästen
    for (let k = 0; k < 4; k++) { stab(B, 'silber', [-54 + k * 1.7, y0 + 0.8, -30], [-54 + k * 1.7, y0 + 5.2, -30], 0.32); stab(B, 'edel', [-54 + k * 1.7, y0, -30], [-54 + k * 1.7, y0 + 0.8, -30], 0.45); }
    for (let k = 0; k < 6; k++) { kasten(B, 'hell', -55 + k * 3, -52.8 + k * 3, y0, y0 + 0.9, -20, -18.6); kasten(B, 'gruen', -54.9 + k * 3, -52.9 + k * 3, y0 + 0.9, y0 + 2.2, -19.9, -18.7); }
    for (let k = 0; k < 5; k++) kessel(B, 'gruen', -54 + k * 2.6, y0, y0 + 2.6, -10, 0.7);
    // Abgas vom Plasma: gesammelt im Keller, dann ins Tritiumgebäude
    const yA = -9.6, ab = PU.map((w) => { const p = P(17.9, -5.2, w, w === WE ? 0.43 : 0), q = P(21, 0, w, w === WE ? 0.43 : 0), l = [p, [q[0], p[1], q[2]], [q[0], yA, q[2]]]; if (w === WE) l.push([-24.5, yA, q[2]], [-24.5, yA, -27]); else l.push([q[0], yA, -27]); return l; });
    leitung(B, ab, 0.16, ABGAS, { an: 'brenn', tempo: 1.6 }); leitung(B, [[21.2, yA, -27.0], [-40, yA, -27.0], [-40, y0 + 1.2, -27.0], [-49.5, y0 + 1.2, -27.0], [-49.5, y0 + 1.2, -29.7]], 0.2, ABGAS, { an: 'brenn', tempo: 1.6 });
    // Brennstoff zurück: Pellets in den unteren Stutzen, Gas an den oberen
    const pw = 200, e = P(18, -5.35, pw); leitung(B, [[-46, y0 + 1.4, -18.6], [-46, y0 + 1.4, -13], [-38, y0 + 1.4, -13], [-38, -9, -13], [-28, -9, -13], [-28, -9, e[2]], [e[0] - 3.4, -9, e[2]], [e[0] - 3.4, e[1], e[2]], [e[0] - 1.4, e[1], e[2]]], 0.1, DT, { an: 'brenn', tempo: 1.6 });
    kasten(B, 'gruen', e[0] - 1.4, e[0] - 0.1, e[1] - 0.7, e[1] + 0.7, e[2] - 0.6, e[2] + 0.6); // Pelletinjektor in der Stutzenzelle
    { const q = [[17.9, -5.2], [14, -4.85], [10.2, -4.5], [7.5, -5.18], [5.2, -5.2], [4.1, -4.75], [3.66, -3.8], [3.62, -2.6]].map(([r, z]) => V3(...P(r, z, pw))); const k = new T.CatmullRomCurve3(q, false, 'catmullrom', 0.3); netz(new T.TubeGeometry(k, 60, 0.035, 8), mat(B, 'gruen'), B); }
  }

  /* ---------- Kühlwasser: Primärkreislauf im Gebäude, Zwischenkreis, Kühltürme im Norden ---------- */
  const luefter = []; {
    const K = 'kuehlung', y = EB[3], yy = y + 3.2;
    // Verteilerringe über den oberen Stutzen, Abzweige zu den Stutzen
    for (const [r, h, f, s] of [[20.2, 8.9, WARM, 1], [21.4, 8.3, KALT, -1]]) { const l = []; for (let w = 215; w <= 351; w += 4) { const p = P(r, 0, w); l.push(V3(p[0], h, p[2])); } { const e = netz(new T.SphereGeometry(0.3, 18, 12), mat(K, 'edel'), K); e.position.copy(l[l.length - 1]); } if (s > 0) l.reverse(); const k = new T.CatmullRomCurve3(l), g = new T.TubeGeometry(k, 120, 0.3, 16); netz(g, mat(K, 'edel'), K); FL.push([flow(new T.CatmullRomCurve3(l), 0.315, f, world, 16, { deck: true, amp: 0.9 }), 0.6, 'warm']);
      leitung(K, OBEN.filter((w) => w >= 220 && w <= 345).map((w) => { const a = P(r, 0, w, s * 0.95), b = P(18.2, 0, w, s * 0.95), q = [[a[0], h, a[2]], [a[0], YM + 5.6, a[2]], [b[0], YM + 5.6, b[2]]]; return s > 0 ? q.reverse() : q; }), 0.12, f, { an: 'warm' }); }
    const a1 = P(20.2, 0, 215), a2 = P(21.4, 0, 215); // Anschluss der Ringe
    leitung(K, [[a1[0], 8.9, a1[2]], [a1[0] - 5, 8.9, a1[2]], [a1[0] - 5, yy, a1[2]], [a1[0] - 5, yy, -17], [-40.4, yy, -17]], 0.42, WARM, { an: 'warm' });
    leitung(K, [[-40.4, yy - 1.6, -21], [-26, yy - 1.6, -21], [-26, 8.3, -21], [-26, 8.3, a2[2] - 0], [a2[0], 8.3, a2[2]]].map((p) => p), 0.42, KALT, { an: 'warm' });
    kessel(K, 'edel', -44, 0, 9, -19, 1.5, yy - 0.6); // Wärmetauscher
    kasten(K, 'dunkel', -47.5, -46.9, y, yy - 1.9, -20, -18); kasten(K, 'dunkel', -41.1, -40.5, y, yy - 1.9, -20, -18);
    kessel(K, 'hell', -36.5, y, y + 5.6, -13, 0.95); leitung(K, [[-36.5, yy - 0, -14], [-36.5, yy, -16.6]], 0.14, 0, {}); // Druckhalter
    for (const x of [-31.5, -35.5]) { stab(K, 'blau', [x, y + 0.2, -21], [x, yy - 1.2, -21], 0.6); stab(K, 'grau', [x, yy - 1.2, -21], [x, yy + 0.8, -21], 0.45); } // Umwälzpumpen
    // Zwischenkreis nach draußen zu den Wärmetauschern am Kühlturmbecken
    const TX1 = -108, wege = (z, d) => [[-48.6, yy - 0.6 + d, -19 + d * 2], [-52, yy - 0.6 + d, -19 + d * 2], [-52, yy - 0.6 + d, z], [-64, yy - 0.6 + d, z], [-64, 5.4, z], [TX1 + 4, 5.4, z], [TX1 + 4, 1.6, z], [TX1 - 1, 1.6, z]];
    leitung(K, wege(-6, 0.4), 0.55, WARM, { an: 'warm', tempo: 2 }); leitung(K, wege(-3.6, -0.4).reverse(), 0.55, KALT, { an: 'warm', tempo: 2 });
    for (let x = -100; x < -66; x += 8) { kasten(K, 'grau', x - 0.2, x + 0.2, 0.1, 4.7, -6.8, -6.4); kasten(K, 'grau', x - 0.2, x + 0.2, 0.1, 4.7, -3.2, -2.8); kasten(K, 'grau', x - 0.2, x + 0.2, 4.5, 4.8, -7, -2.6); }
    kasten(K, 'hell', TX1 - 13, TX1 - 1, 0.1, 6, -12, 2); // Pumpenhaus mit Wärmetauschern
    // Kühltürme: 10 Zellen zu 16 × 16 m, 20 m hoch, Becken davor
    const X0 = -206, Z0 = -24; for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const x = X0 + i * 16, z = Z0 + j * 16; kasten(K, 'hell', x + 0.1, x + 15.9, 6, 15.5, z + 0.1, z + 15.9); for (const [a, b] of [[0.6, 0.6], [15.4, 0.6], [0.6, 15.4], [15.4, 15.4], [8, 0.6], [8, 15.4]]) kasten(K, 'beton', x + a - 0.4, x + a + 0.4, 0.4, 6, z + b - 0.4, z + b + 0.4); kasten(K, 'dunkel', x + 1.4, x + 14.6, 4.6, 5.9, z + 1.4, z + 14.6);
      const m = netz(new T.CylinderGeometry(5.4, 5.9, 4.5, 32, 1, true), mat(K, 'weiss', { side: T.DoubleSide }), K); m.position.set(x + 8, 17.75, z + 8); const f = new T.Group(); for (let q = 0; q < 6; q++) { const b = new T.Mesh(new T.BoxGeometry(5, 0.08, 0.8).translate(2.5, 0, 0).rotateX(0.35), mat(K, 'dunkel')); b.rotation.y = q * TAU / 6; f.add(b); } f.position.set(x + 8, 18.2, z + 8); world.add(f); luefter.push(f); }
    const bw = (x0, x1, z0, z1) => { kasten(K, 'beton', x0, x1, 0.05, 0.9, z0, z0 + 0.4); kasten(K, 'beton', x0, x1, 0.05, 0.9, z1 - 0.4, z1); kasten(K, 'beton', x0, x0 + 0.4, 0.05, 0.9, z0, z1); kasten(K, 'beton', x1 - 0.4, x1, 0.05, 0.9, z0, z1); const o = netz(new T.BoxGeometry(x1 - x0 - 0.8, 0.1, z1 - z0 - 0.8), mat(K, 'blau', { roughness: 0.08, metalness: 0.2 }), K); o.position.set((x0 + x1) / 2, 0.6, (z0 + z1) / 2); }; bw(X0 - 1, X0 + 81, Z0 - 1, Z0 + 33);
    leitung(K, [[TX1 - 13, 2, -9], [-118.6, 2, -9], [-118.6, 13, -9], [-126.1, 13, -9]].map(([x, h, z], i) => [i ? x - 3 + (i === 3 ? 0.2 : 0) : x, h, z]), 0.7, WARM, { an: 'warm', tempo: 2, je: 0.25 }); leitung(K, [[-125, 1.4, 1], [TX1 - 13, 1.4, 1]], 0.7, KALT, { an: 'warm', tempo: 2, je: 0.25 });
  }

  /* ---------- Kälteanlage: Heliumverflüssiger und Tanks, Leitungsbrücke zur Maschine ---------- */
  {
    const H = 'kaelte', X = 104, Z = -96; kasten(H, 'betond', X, X + 62, 0.02, 0.2, Z, Z + 46); kasten(H, 'hell', X, X + 0.35, 0.2, 16, Z, Z + 46); kasten(H, 'hell', X, X + 62, 0.2, 16, Z, Z + 0.35); kasten(H, 'hell', X + 61.65, X + 62, 0.2, 16, Z, Z + 46); for (let k = 0; k <= 8; k++) kasten(H, 'grau', X + k * 7.7, X + 0.4 + k * 7.7, 0.2, 16, Z + 45.6, Z + 46);
    for (let k = 0; k < 3; k++) { const o = kessel(H, 'weiss', X + 13 + k * 18, 0, 13, Z + 34, 2.1, 3.1); kasten(H, 'dunkel', X + 9 + k * 18, X + 10 + k * 18, 0.2, 1.4, Z + 32.5, Z + 35.5); kasten(H, 'dunkel', X + 16 + k * 18, X + 17 + k * 18, 0.2, 1.4, Z + 32.5, Z + 35.5); kessel(H, 'weiss', X + 13 + k * 18, 0.2, 10.5, Z + 24, 1.7); for (let j = 0; j < 3; j++) { kasten(H, 'blau', X + 7.5 + k * 18 + j * 5, X + 10.5 + k * 18 + j * 5, 0.2, 2.4, Z + 9, Z + 13); stab(H, 'grau', [X + 9 + k * 18 + j * 5, 1.4, Z + 13], [X + 9 + k * 18 + j * 5, 1.4, Z + 16], 0.8); } }
    for (let k = 0; k < 4; k++) { stab(H, 'weiss', [X + 6 + k * 9, 0.4, Z + 54], [X + 6 + k * 9, 21, Z + 54], 2.2); kasten(H, 'betond', X + 3 + k * 9, X + 9 + k * 9, 0.05, 0.5, Z + 51, Z + 57); } // Gastanks
    // Leitungsbrücke, Verteilkästen neben dem Schacht, Zuleitung in den Kryostaten
    const y = 12.4, ko = (z, yk) => [[X + 49 - 18, 10, Z + 24], [X + 49 - 18, y + yk, Z + 24], [X + 49 - 18, y + yk, z], [48, y + yk, z], [48, y + yk, -8 + (z + 48)], [26.6, y + yk, -8 + (z + 48)]];
    leitung(H, ko(-48, 0), 0.3, HELIUM, { f: 'silber', tempo: 1.5 }); leitung(H, ko(-46.6, 0.0).reverse(), 0.3, 0x9fb6ff, { f: 'silber', tempo: 1.5 });
    for (let x = 68; x < 132; x += 11) { kasten(H, 'grau', x - 0.2, x + 0.2, 0.1, 11.9, -48.6, -48.2); kasten(H, 'grau', x - 0.2, x + 0.2, 0.1, 11.9, -46.4, -46); kasten(H, 'grau', x - 0.2, x + 0.2, 11.7, 12, -48.8, -45.8); }
    kessel(H, 'silber', 25, EB[3], EB[3] + 4.4, -7.3, 1.5); leitung(H, [[23.5, 12, -7.3], [18.4, 12, -7.3], [13.2, 12, -7.3]], 0.32, HELIUM, { f: 'silber', tempo: 1.2 });
  }

  /* ---------- Stromversorgung: 400-kV-Schaltfeld, Transformatoren, Stromrichter, Schienen zu den Spulen ---------- */
  {
    const S = 'strom', Z = 62, X = 92; const iso = (x, y0, y1, z, r = 0.16) => { stab(S, 'porzellan', [x, y0, z], [x, y1, z], r); };
    // Drei Abgänge: Portal, Sammelschiene, Trafo 400/66 kV
    for (const z of [Z - 7, Z, Z + 7]) stab(S, 'alu', [X - 4, 11, z], [X + 66, 11, z], 0.12); for (let x = X - 2; x <= X + 64; x += 22) for (const z of [Z - 7, Z, Z + 7]) { kasten(S, 'grau', x - 0.25, x + 0.25, 0.1, 7.4, z - 0.25, z + 0.25); iso(x, 7.4, 10.88, z); }
    for (let k = 0; k < 3; k++) { const x = X + 9 + k * 22, z = 40; kasten(S, 'betond', x - 6, x + 6, 0.05, 0.4, z - 4.6, z + 4.6); kasten(S, 'tgruen', x - 4, x + 4, 0.9, 5.2, z - 2, z + 2); kasten(S, 'dunkel', x - 4, x + 4, 0.4, 0.9, z - 1.6, z + 1.6); for (let q = 0; q < 8; q++) { kasten(S, 'tgruen', x - 3.8 + q, x - 3.6 + q, 1.2, 4.6, z - 3.4, z - 2.1); }
      for (let p = 0; p < 3; p++) { const xx = x - 2.6 + p * 2.6, zz = Z - 7 + p * 7; iso(xx, 5.2, 8.4, z + 1); stab(S, 'alu', [xx, 8.4, z + 1], [xx, 8.7, z + 1], 0.09); leitung(S, [[xx, 11, zz], [xx, 14.6, zz], [xx, 14.6, z + 5], [xx, 8.6, z + 5], [xx, 8.6, z + 1]], 0.07, STROM, { f: 'alu', tempo: 5, je: 0.25, an: 'strom' }); iso(xx, 5.2, 6.2, z - 1.2, 0.12); } }
    // Freileitung vom 400-kV-Netz: Portal am Ende der Sammelschienen, dann Masten nach Süden
    const PX = X + 66, seil = [[-7], [0], [7]].map(() => []); for (const z of [Z - 13, Z + 13]) kasten(S, 'grau', PX - 0.5, PX + 0.5, 0.1, 19, z - 0.5, z + 0.5); kasten(S, 'grau', PX - 0.45, PX + 0.45, 19, 19.9, Z - 13.5, Z + 13.5);
    const orte = [[PX, 19, Z, 7], [280, 36, 36, 9], [420, 36, -6, 9], [560, 36, -48, 9], [700, 36, -90, 9]], quer = norm([42, 0, 140]);
    for (const [x, , z] of orte.slice(1)) { for (const a of [-1, 1]) for (const b of [-1, 1]) stab(S, 'grau', [x + a * 2.6, 0, z + b * 2.6], [x + a * 0.5, 44, z + b * 0.5], 0.16); for (let k = 0; k < 7; k++) { const u = (q) => 2.6 - 2.1 * q / 44, y0 = 1 + k * 6, y1 = y0 + 6, a = u(y0), b = u(y1); for (const [q, w, e, f] of [[-a, -a, b, -b], [a, a, -b, b], [-a, a, -b, -b], [a, -a, b, b]]) stab(S, 'grau', [x + q, y0, z + w], [x + e, y1, z + f], 0.09); } stab(S, 'grau', [x - quer[0] * 10, 40, z - quer[2] * 10], [x + quer[0] * 10, 40, z + quer[2] * 10], 0.32); }
    for (let k = 0; k < 3; k++) { const p = orte.map(([x, y, z, b], i) => (i ? [x + quer[0] * b * (k - 1), y, z + quer[2] * b * (k - 1)] : [x, y - 3.2, z + b * (k - 1)])); p.forEach((q, i) => stab(S, 'porzellan', q, [q[0], q[1] + (i ? 4 : 3.2), q[2]], 0.13)); stab(S, 'alu', p[0], [PX, 11, Z + 7 * (k - 1)], 0.08);
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; for (let q = 0; q <= 12; q++) { const t = q / 12; seil[k].push(V3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 16 * t * (1 - t), a[2] + (b[2] - a[2]) * t)); } seil[k].pop(); } seil[k].push(V3(...p[p.length - 1])); }
    { const g = seil.map((l) => { const n = []; l.forEach((q, i) => { if (!i || q.distanceTo(l[i - 1]) > 0.1) n.push(q); }); return new T.TubeGeometry(new T.CatmullRomCurve3(n, false, 'catmullrom', 0.2), 160, 0.07, 5); }); netz(verbinde(g), mat(S, 'alu'), S); }
    // Zwei Stromrichtergebäude, davor die Stromrichtertransformatoren
    for (const z0 of [-34, 2]) { const m = (a, b, d, e, y0, y1, f = 'hell') => kasten(S, f, a, b, y0, y1, d, e); m(X, X + 66, z0, z0 + 22, 0.1, 11); m(X - 0.2, X + 66.2, z0 - 0.2, z0 + 22.2, 11, 11.5, 'grau'); for (let k = 0; k < 9; k++) m(X + 3 + k * 7, X + 7 + k * 7, z0 + 22, z0 + 22.12, 0.2, 5, 'grau'); for (let k = 0; k < 7; k++) { const x = X + 7 + k * 9; m(x - 2.2, x + 2.2, z0 + 23.6, z0 + 26.6, 0.6, 3.6, 'tgruen'); m(x - 2.6, x + 2.6, z0 + 23.2, z0 + 27, 0.05, 0.6, 'betond'); } }
    leitung(S, [0, 1, 2].map((k) => [[X + 10 + k * 22, 6.1, 38.8], [X + 10 + k * 22, 8.6, 38.8], [X + 10 + k * 22, 8.6, 33.5 + k * 0], [X + 10 + k * 22, 8.6, 24.1]]), 0.12, STROM, { f: 'alu', tempo: 5, je: 0.25, an: 'strom' });
    // Schienenbrücke zum Komplex, im Keller weiter zu den Zuführungen der Spulen
    const y = 7.4, b = [-0.9, 0, 0.9].map((d) => [[X, y, -6 + d], [64, y, -6 + d], [56 + d, y, -6 + d], [56 + d, -10.2, -6 + d], [23, -10.2, -6 + d], [23, -10.2, -6.3 + d]].slice(0, 5)); leitung(S, b, 0.22, STROM, { f: 'alu', tempo: 5, je: 0.25, an: 'magnet' });
    kasten(S, 'grau', 63, X, y - 0.7, y - 0.4, -7.6, -4.4); for (let x = 68; x < X; x += 8) kasten(S, 'grau', x - 0.2, x + 0.2, 0.1, y - 0.7, -6.2, -5.8);
    kasten(S, 'silber', 20.4, 23, -11.6, -8.8, -7.8, -4.2); leitung(S, [[20.4, -10.2, -6], [15.2, -10.2, -6], [11.2, -10.2, -6]], 0.42, HELIUM, { f: 'silber', tempo: 1 }); // Kasten mit den Stromzuführungen aus Hochtemperatursupraleitern, dahinter supraleitend im Rohr
  }

  /* ---------- Messtechnik: Stutzen mit Diagnosen, Rohre und Schränke im Diagnostikgebäude ---------- */
  {
    const D = 'diagnostik'; for (const w of AEQ.filter((x) => ![340, 360].includes(x) && x !== WE)) netz(prisma([[8.62, -0.32], [11.3, -0.32], [11.3, 1.52], [8.62, 1.52]], -0.78, 0.78, w), mat(D, 'stahl'), D);
    netz(prisma([[8.62, -0.32], [11.3, -0.32], [11.3, 1.52], [8.62, 1.52]], 0.0, 0.78, WE), mat(D, 'stahl'), D);
    for (const w of [20 + 360]) { const e = P(18.2, 0.6, w), p = P(24, 0.6, w); leitung(D, [-0.5, 0, 0.5].map((q) => [[e[0], e[1] + q, e[2]], [p[0], p[1] + q, p[2]], [37, p[1] + q, p[2]]]), 0.09, 0, { f: 'gruen' }); }
    for (const w of [20 + 360]) { const p = P(24, 0.6, w); for (let k = 0; k < 3; k++) for (let j = 0; j < 6; j++) kasten(D, 'dunkel', 37 + j * 3, 39.2 + j * 3, EB[1], EB[1] + 2.2, p[2] - 5 + k * 5 - 0.5, p[2] - 5 + k * 5 + 0.5), kasten(D, 'gruen', 37.2 + j * 3, 39 + j * 3, EB[1] + 1.5, EB[1] + 1.8, p[2] - 5 + k * 5 + 0.5, p[2] - 5 + k * 5 + 0.52); }
    for (const w of [260]) { const g = netz(new T.CylinderGeometry(0.16, 0.16, 3.2, 16).rotateZ(Math.PI / 2), mat(D, 'gelb'), D); const m = P(17.2, 5.5, w); g.position.set(...m); g.rotation.set(0, -w * RAD, 0.15, 'YXZ'); } // Pelletinjektor für die Notabschaltung
  }

  /* ---------- Licht für die Nachtansicht ---------- */
  const lampen = [], licht = []; {
    const lm = M.cab(); lm.color.set(0xfff1d6); lm.emissive.set(0xffe2b0); lm.emissiveIntensity = 0; lm.userData.lampMat = true; lampen.push(lm); const l = []; for (let z = MZ0 + 9.3; z < 10; z += 10.6) for (const x of [-18, 0, 18]) l.push([x, 57.45, z, 5, 0.12, 0.6]); for (const y of [EB[1] - 0.72, EB[2] - 0.62, EB[3] - 0.62, EB[4] - 0.62]) for (const x of [-52, -40, 40, 52]) for (const z of [-31, -12, 12, 31]) if ((w => (y < EB[1] ? w > WE || w < WA : w > 212 && w < 356))((Math.atan2(z, x) / RAD + 360) % 360)) l.push([x, y - 0.03, z, 3, 0.06, 0.25]);
    const im = new T.InstancedMesh(wuerfel, lm, l.length); l.forEach(([x, y, z, a, b, d], i) => im.setMatrixAt(i, new T.Matrix4().compose(V3(x, y, z), q0, V3(a, b, d)))); im.frustumCulled = false; im.userData.lamp = true; world.add(im);
    for (const [x, y, z, st, w] of [[6, 26, 26, 900, 70], [0, 50, -90, 1400, 90], [-46, 9, 8, 260, 40], [46, 9, 8, 260, 40]]) { const p = new T.PointLight(0xffe8c8, 0, w, 1.6); p.position.set(x, y, z); p.userData.st = st; p.visible = false; world.add(p); licht.push(p); }
  }
  leeren();

  /* ---------- Gelände: Platte rings um die Grube, Straßen angedeutet ---------- */
  const GX0 = -250, GZ0 = -175, GX1 = 200, GZ1 = 115, LO = [-KX - 2.8, -KZ - 2.8, KX + 2.8, KZ + 2.8];
  const boden = canvasTex(1800, 1160, (g, w, h) => { const k = 4, X = (x) => (x - GX0) * k, Z = (z) => (z - GZ0) * k, r = (f, a, b, d, e) => { g.fillStyle = f; g.fillRect(X(a), Z(b), (d - a) * k, (e - b) * k); };
    g.fillStyle = '#b3aa98'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const v = rnd(); g.fillStyle = v < 0.5 ? 'rgba(120,112,98,.12)' : 'rgba(214,206,190,.14)'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 9, 2 + rnd() * 5); }
    const A = '#77787a'; r(A, -250, 58, 200, 68); r(A, -90, -160, -80, 68); r(A, 88, -125, 91.5, 68); r(A, -90, -160, 91.5, -150); r('#8c8c8b', -66, -47, 66, 47); r('#9d9a92', 89, 26, 160, 72); r('#a7a49b', -214, -32, -118, 16); r('#a7a49b', 98, -104, 172, -36);
    g.strokeStyle = 'rgba(240,240,236,.55)'; g.lineWidth = 1; g.setLineDash([14, 14]); for (const [a, b, d, e] of [[-250, 63, 200, 63], [-85, -155, -85, 58], [-85, -155, 88, -155]]) { g.beginPath(); g.moveTo(X(a), Z(b)); g.lineTo(X(d), Z(e)); g.stroke(); } g.clearRect(X(LO[0]), Z(LO[1]), (LO[2] - LO[0]) * k, (LO[3] - LO[1]) * k); });
  const platte = new T.Mesh(new T.PlaneGeometry(GX1 - GX0, GZ1 - GZ0).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: boden, roughness: 0.95, alphaTest: 0.5 })); platte.position.set((GX0 + GX1) / 2, 0.02, (GZ0 + GZ1) / 2); platte.userData.noShadow = true; world.add(platte);

  /* =====================================================================
     LUPE: dunkle Bühne hoch über der Anlage. Darin verschmelzen Deuterium und Tritium
     ===================================================================== */
  const LP = V3(0, 160, 0), lupe = new T.Group(); lupe.position.copy(LP); lupe.visible = false; world.add(lupe);
  const raum = new T.Mesh(new T.SphereGeometry(12, 40, 24), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uA; varying vec3 vP; void main(){ float h = vP.y * .5 + .5; vec3 c = mix(vec3(.045, .022, .060), vec3(.150, .070, .165), smoothstep(.05, .95, h)); gl_FragColor = vec4(c, uA); }' }));
  raum.userData.fx = true; raum.renderOrder = 50; lupe.add(raum);
  const buehne = new T.Group(); lupe.add(buehne);
  const leuchtM = (hex) => { const m = new T.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.05, emissive: hex, emissiveIntensity: 0.18 }); m.userData.lampMat = true; return m; }, PM = leuchtM(0xff5a4a), NM = leuchtM(0x6f9fe0), kug = new T.SphereGeometry(0.15, 28, 20);
  const kern = (art) => { const g = new T.Group(); const O = art.length === 1 ? [[0, 0, 0]] : art.length === 2 ? [[-0.12, 0, 0], [0.12, 0, 0]] : art.length === 3 ? [[-0.13, -0.075, 0], [0.13, -0.075, 0], [0, 0.15, 0]] : [[0.1, 0.1, 0.1], [-0.1, -0.1, 0.1], [-0.1, 0.1, -0.1], [0.1, -0.1, -0.1]]; [...art].forEach((a, i) => { const m = new T.Mesh(kug, a === 'p' ? PM : NM); m.position.set(...O[i]); m.renderOrder = 55; m.userData.noShadow = true; g.add(m); }); buehne.add(g); return g; };
  const mess = document.createElement('canvas').getContext('2d'), SF = 'Geist, system-ui, sans-serif', tafeln = [];
  const schild = (text, unter, p, b = 0.13, farbe = '#ffffff') => { mess.font = '600 56px ' + SF; const w = Math.ceil(Math.max(mess.measureText(text).width, mess.measureText(unter).width * 0.82) * 1.06 + 56), h = 150;
    const t = canvasTex(w, h, (g) => { g.fillStyle = 'rgba(14,10,20,.8)'; g.beginPath(); g.roundRect(0, 0, w, h, 24); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = farbe; g.font = '600 56px ' + SF; g.fillText(text, w / 2, 46, w - 24); g.fillStyle = '#d6d0dc'; g.font = '400 44px ' + SF; g.fillText(unter, w / 2, 106, w - 24); });
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.scale.set(b * w / 75, b * h / 75, 1); s.renderOrder = 70; s.userData.gr = s.scale.clone(); s.position.set(...p); tafeln.push(s); buehne.add(s); return s; };
  const K = { d: kern('pn'), t: kern('pnn'), he: kern('pnpn'), n: kern('n'), zeit: 0 };
  Object.assign(K, { sd: schild('Deuterium', '1 Proton, 1 Neutron', [-1.5, -0.62, 0]), st: schild('Tritium', '1 Proton, 2 Neutronen', [1.5, -0.62, 0]), sh: schild('Heliumkern', '3,5 MeV, heizt das Plasma', [-0.75, -0.85, 0], 0.13, '#ffb0a6'), sn: schild('Neutron', '14,1 MeV, fliegt in die Wand', [1.1, 1.28, 0], 0.13, '#a9c9ff') });
  const softT = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,214,150,.55)'); r.addColorStop(1, 'rgba(255,150,90,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const blitz = new T.Sprite(new T.SpriteMaterial({ map: softT, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, toneMapped: false })); blitz.renderOrder = 60; buehne.add(blitz);
  const spurM = (hex) => new T.LineBasicMaterial({ color: hex, transparent: true, opacity: 0.55 }), spur = (hex) => { const l = new T.Line(new T.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(1, 0, 0)]), spurM(hex)); l.renderOrder = 54; l.frustumCulled = false; buehne.add(l); return l; }; K.lh = spur(0xffb0a6); K.ln = spur(0xa9c9ff);
  // Nach dem Stoß fliegen beide entgegengesetzt auseinander, das Neutron viermal so schnell (Impulserhaltung, vierfache Masse des Heliumkerns)
  const RN = V3(0.86, 0.51, 0).normalize();
  function reaktion() { const z = K.zeit, vor = z < 0.42, k = Math.min(1, z / 0.42), w = Math.max(0, (z - 0.42) / 0.58), x = 1.9 * (1 - k * k); K.d.visible = K.t.visible = K.sd.visible = K.st.visible = vor; K.he.visible = K.n.visible = K.sh.visible = K.sn.visible = K.lh.visible = K.ln.visible = !vor;
    K.d.position.set(-x - 0.2, 0, 0); K.t.position.set(x * 2 / 3 + 0.2, 0, 0); K.sd.position.x = Math.min(-0.95, -x - 0.2); K.st.position.x = Math.max(0.95, x * 2 / 3 + 0.2); const s = 2.6 * w; K.n.position.copy(RN).multiplyScalar(s); K.he.position.copy(RN).multiplyScalar(-s / 4); K.d.rotation.z = z * 3; K.t.rotation.z = -z * 3; K.he.rotation.set(z * 2, z * 3, 0);
    K.ln.scale.setScalar(Math.max(0.001, s)); K.ln.quaternion.setFromUnitVectors(V3(1, 0, 0), RN); K.lh.scale.setScalar(Math.max(0.001, s / 4)); K.lh.quaternion.setFromUnitVectors(V3(1, 0, 0), RN.clone().negate()); const b = z > 0.4 ? Math.max(0, 1 - Math.abs(z - 0.43) / (z < 0.43 ? 0.03 : 0.16)) : 0; blitz.scale.setScalar(0.4 + 2.4 * b); blitz.material.opacity = b; blitz.visible = b > 0.01; }
  reaktion();

  /* ---------- Schilder an einzelnen Teilen ---------- */
  const S3 = (R, Z, w, s = 0) => P(R, Z, w, s), SCHILDER = [
    ['plasma', 'Kern', 'heißeste Stelle', S3(6.45, 0.5, WE), 0, [-120, -40]], ['plasma', 'Rand', 'nur hier leuchtet es sichtbar', S3(8.1, 0.6, WE), 0, [-130, 60]], ['plasma', 'X-Punkt', 'hier kreuzen sich die Feldlinien', S3(5.1, -3.35, WA), 0, [120, 70]],
    ['blanket', 'Erste Wand', 'Wolfram', S3(4.15, 1, WE), 0, [-110, -80]], ['blanket', 'Abschirmblock', 'Stahl, wassergekühlt', S3(8.55, -0.9, WA), 0, [130, 60]],
    ['divertor', 'Inneres Prallblech', '', S3(4.25, -3.7, WA), 0, [-120, -60]], ['divertor', 'Dom', 'schützt die Pumpöffnung', S3(5.04, -4.0, WA), 0, [10, -120]], ['divertor', 'Äußeres Prallblech', '', S3(5.95, -3.9, WA), 0, [130, -50]],
    ['gefaess', 'Wasser und Abschirmung', 'zwischen zwei Stahlwänden', S3(8.9, 2.6, WE), 0, [-140, -60]], ['gefaess', 'Oberer Stutzen', '', S3(12.5, 5.6, WE), 0, [-110, -60]], ['gefaess', 'Mittlerer Stutzen', '', S3(12.5, 1.6, WE), 0, [-140, 20]], ['gefaess', 'Unterer Stutzen', 'Zugang zum Divertor', S3(12.5, -4.4, WE), 0, [-120, 90]],
    ['tf', 'Wicklung', 'Niob-Zinn', S3(10.6, 0.2, WA), 0, [120, -50]], ['tf', 'Stahlgehäuse', '', S3(6, 6.9, WA), 0, [60, -80]], ['tf', 'Fuß', 'steht auf dem Kryostatboden', S3(10.1, -7.6, WA), 0, [110, 80]],
    ...PF.map(([n, R, Z]) => ['pf', n, zahl1(R * 2) + ' m Durchmesser', S3(R, Z, R < 5 && Z < 0 ? WA : WA), 0, [Z > 0 ? 90 : 100, Z > 0 ? -50 : 60]]), ['pf', 'Korrekturspule', '', S3(11.35, 2.35, WE), 0, [-120, -50]],
    ['cs', 'Modul', '6 Stück übereinander', S3(1.7, 3, WE), 0, [-120, -50]], ['cs', 'Tragwerk', 'presst die Module zusammen', S3(1.7, 6.4, WE), 0, [70, -70]],
    ['kryostat', 'Deckel', '665 t', S3(8, 14.5, WA), 0, [80, -60]], ['kryostat', 'Wärmeschild', 'silbern beschichtet, ca. 80 K', S3(13.5, 7.2, WE), 0, [-140, -30]], ['kryostat', 'Boden', '1.250 t', S3(6, -13, WA), 0, [90, 70]],
    ['kuehlung', 'Wärmetauscher', '', [-44, 15, -19], 0, [-60, -90]], ['kuehlung', 'Druckhalter', '', [-36.5, 15.6, -13], 0, [60, -60]], ['kuehlung', 'Warm hinaus', '', [-80, 5.9, -6], 0, [30, -60]], ['kuehlung', 'Kalt zurück', '', [-92, 5.9, -3.6], 0, [-30, 90]], ['kuehlung', 'Ventilatoren', '', [-150, 20, -16], 0, [0, -40]],
    ['kaelte', 'Kältebox', '', [117, 8, -62], 0, [-60, -90]], ['kaelte', 'Verdichter', '', [113, 2.4, -85], 0, [-90, 40]], ['kaelte', 'Heliumtanks', '', [128, 21, -42], 0, [80, -30]],
    ['strom', 'Netztransformatoren', '400 auf 66 kV', [101, 8.4, 41], 0, [-80, -80]], ['strom', 'Sammelschienen', '', [140, 11, 62], 0, [60, -60]], ['strom', 'Stromrichter', 'Drehstrom zu Gleichstrom', [125, 11.5, 13], 0, [80, -60]], ['strom', 'Schienen zu den Spulen', '', [78, 7.8, -6], 0, [-120, 60]],
    ['wellen', 'Gyrotrons', '48 Senderöhren', [62, 5, -59], 0, [70, -80]], ['wellen', 'Hohlleiter', 'ein Rohr je Sender', [50, 6.5, -60.5], 0, [-60, -90]],
    ['brennstoff', 'Trennsäulen', 'sortieren die Wasserstoffsorten', [-51, 3.2, -30], 0, [-60, -80]], ['brennstoff', 'Speicherbetten', '', [-48, -0.2, -10], 0, [40, 90]], ['brennstoff', 'Leitung zum Pelletinjektor', '', [-42, -0.5, -13], 0, [90, 60]],
    ['gebaeude', 'Bioschild', 'Beton, 18 Seiten', S3(16.4, 8, WE), 0, [-60, -90]], ['gebaeude', 'Erdbebenlager', '493 Säulen', [6, -14.8, 38], 0, [90, 60]], ['gebaeude', 'Tritiumgebäude', '', [-47, 34, 20], 0, [-30, -50]], ['gebaeude', 'Diagnostikgebäude', '', [47, 34, 20], 0, [40, -50]], ['gebaeude', 'Montagehalle', '', [0, 60, -90], 0, [0, -30]],
  ];
  { const w = (NB[0] + 60) * RAD, u = [Math.cos(w) * 5.3, Math.sin(w) * 5.3], d = [Math.sin(w), -Math.cos(w)], q = (s, y) => [u[0] + d[0] * s, YM + 0.62 + y, u[1] + d[1] * s]; SCHILDER.push(['nbi', 'Ionenquelle', '', q(35.2, 1), 0, [-70, -90]], ['nbi', 'Beschleuniger', '1 Mio. V', q(33.3, 1), 0, [60, -110]], ['nbi', 'Neutralisator', 'nimmt die Ladung', q(29, 0.8), 0, [-90, 90]], ['nbi', 'Restionenfänger', '', q(26.1, 0.75), 0, [90, 100]], ['nbi', 'Kanal zum Plasma', '', q(15, 0.7), 0, [80, -70]]); }
  { const p = P(17, 5.6, 260); SCHILDER.push(['diagnostik', 'Injektor Notabschaltung', '', p, 0, [80, -60]], ['diagnostik', 'Messschränke', '', [44, 0.4, P(24, 0, 380)[2]], 0, [60, -70]]); }

  /* ---------- Zustand und Animation ---------- */
  let st = puls(300), wahl = null, sicht = 0, nacht = 0, auf = 0, kam = null, dreh = 0; const lauf = { immer: 1, plasma: 1, nbi: 1, ecrh: 1, icrh: 0, brenn: 1, warm: 1, strom: 1, magnet: 1 };
  const seite = () => { const e = renderer.domElement, a = e.clientWidth / Math.max(1, e.clientHeight); return Math.max(1, 1.45 / a); };
  const heim = V3(-5, 8, 2), v = (cc, dir, d) => ({ c: () => V3(...cc), dir, get d() { return d * Math.min(1.8, seite()); } }), m0 = new T.Matrix4(), s0 = V3(0, 0, 0), p0 = V3(0, 0, 0);
  const neutronen = (dt) => { const n = NEU.n * Math.min(1, st.fus / 500) * (auf > 0.4 ? 1 : 0); NEU.l.forEach((o, i) => { if (c.MOTION) { o.t += dt; if (o.t * o.v > o.L + 0.7 || !o.L) neutron(o); } const a = Math.max(0, o.t * o.v - 0.7), b = Math.min(o.L, o.t * o.v), l = i < n ? Math.max(0, b - a) : 0; NEU.im.setMatrixAt(i, m0.compose(p0.copy(o.p).addScaledVector(o.d, (a + b) / 2), o.q, s0.set(l > 0.01 ? 0.024 : 0, l > 0.01 ? 0.024 : 0, l))); }); NEU.im.instanceMatrix.needsUpdate = true; };
  neutronen(0);

  return {
    keepColors: true, startOffen: true,
    HOME: { t: heim, get p() { return heim.clone().add(V3(27, 40, 79).multiplyScalar(Math.min(1.9, seite()))); } }, maxDist: 620, minDist: 1.5, near: 0.3, shadowMax: 200,
    // In der offenen Ansicht darf die Kamera bis vor den Kellerschnitt, sonst bleibt sie über dem Boden
    get minY() { const p = kam; return p && auf > 0.5 && p.x > LO[0] && p.x < LO[2] && p.z > LO[1] && p.z < LO[3] ? -12 : 1.6; },
    // Hügeliges Waldland an der Durance, frei gestaltet
    umgebung: { feld: [GX0, GZ0, GX1, GZ1], seed: 47, mond: [0.4, 0.2, -0.88], platten: [platte], loch: LO, einzel: 120, fluss: { n: [-0.96, 0.28], ab: 1500, breit: 90 },
      wege: [{ b: 8, p: [[200, 63], [420, 80], [620, 300], [900, 1200], [1100, 2700]] }, { b: 8, p: [[-250, 63], [-420, 120], [-700, 700], [-800, 2700]] }],
      haine: [[-360, -140, 90, 190], [330, -160, 100, 170], [-60, -290, 230, 80], [40, 230, 260, 80], [-430, 330, 150, 130], [450, 300, 150, 110], [260, -420, 240, 140], [-420, -480, 260, 160], [900, -300, 320, 320], [-1000, 200, 260, 320], [200, 760, 420, 200], [-300, -1000, 500, 260], [1300, 500, 300, 400], [600, 1300, 500, 260]],
      hallen: [[-20, 92, 110, 14, 26, 0xc9cdd0], [-150, -130, 100, 16, 46, 0xaab2b8]] },
    VIEW: {
      plasma: v([1.5, 1.4, 3], [0.36, 0.4, 1], 19), blanket: v([1.5, 1.4, 2], [0.3, 0.34, 1], 21), divertor: v(P(5.1, -3.8, 33), [0.2, 0.42, 1], 7), gefaess: v([1, 1.4, 1], [0.34, 0.42, 1], 27), tf: v([1, 1, 0], [0.2, 0.42, 1], 34), pf: v([1, 1, 0], [0.2, 0.6, 1], 38), cs: v([0, 1.4, 0], [0.3, 0.3, 1], 21), kryostat: v([0, 1, 0], [0.2, 0.42, 1], 47),
      reaktion: { c: () => LP.clone().add(V3(0.25, 0.15, 0)), dir: [0.05, 0.06, 1], get d() { return 6.9 * seite(); } },
      nbi: v([-14, 0.5, 19], [0.66, 0.85, 0.75], 38), wellen: v([56, 4, -68], [0.42, 0.85, 1], 66), brennstoff: v([-30, -4, -3], [-0.3, 0.8, 1], 74), kuehlung: v([-108, 4, -8], [-0.18, 0.62, 1], 185), kaelte: v([114, 5, -74], [0.1, 1.15, 1], 100), strom: v([112, 4, 28], [-0.35, 0.72, 1], 135), diagnostik: v([36, 1, 8], [0.45, 0.75, 1], 46), gebaeude: v([0, 12, -30], [0.6, 0.62, 1], 185),
    },
    anchor: { plasma: V3(...P(6.45, 0.9, WE)), reaktion: V3(...P(6.45, 0.4, WA)), blanket: V3(...P(8.5, 2.2, WA)), divertor: V3(...P(5, -4, WA)), gefaess: V3(...P(9.5, -2.2, WE)), tf: V3(...P(7, 6.8, WA)), pf: V3(...P(11.94, 3.9, WA)), cs: V3(...P(1.7, 5.6, 75)), kryostat: V3(...P(14.1, 9, WE)), nbi: V3(...(() => { const w = (NB[1] + 60) * RAD; return [Math.cos(w) * 5.3 + Math.sin(w) * 28, 4.2, Math.sin(w) * 5.3 - Math.cos(w) * 28]; })()), wellen: V3(60, 12.8, -74), brennstoff: V3(-50, 4, -28), kuehlung: V3(-166, 21, -8), kaelte: V3(135, 17, -74), strom: V3(125, 12, 10), diagnostik: V3(46, 1.2, 9), gebaeude: V3(0, 60.8, -100) },
    DOTR: { reaktion: 60, divertor: 90, blanket: 90, gefaess: 110, cs: 130 },
    innenblick: { ab: 150, c: () => V3(2, 4, 0), dir: [0.36, 0.52, 1], d: 105 },
    solo: () => sicht > 0.4, schilder: SCHILDER,
    set(b) { st = b; },
    night(n) { nacht = n; for (const m of lampen) m.emissiveIntensity = 2.6 * n; for (const l of licht) l.visible = n > 0.01; PM.emissiveIntensity = NM.emissiveIntensity = 0.18 + 0.5 * n; },
    xray(camera, sel, INNER) { wahl = sel; kam = camera.position; raum.material.uniforms.uA.value = sicht * Math.max(0, Math.min(1, (12 * seite() - camera.position.distanceTo(LP)) / 2)); raum.scale.setScalar(seite()); return sel ? (INNER.has(sel) ? 1 : 0) : camera.position.distanceTo(heim) < 150 * Math.min(1.9, seite()) ? 1 : 0; },
    // Offen: Wände zwischen Kamera und Innenraum verschwinden ganz, die übrigen werden zu Glas
    schnitt(x, camera) { auf = x; for (const l of licht) l.intensity = l.userData.st * nacht * x; for (const q of glasteile) { const w = q.userData.wand; q.visible = x < 0.5 || (w[0] ? (camera.position.x - q.position.x) * w[0] < 0 : w[1] ? camera.position.y < q.position.y : (camera.position.z - q.position.z) * w[2] < 0); } },
    tick(dt) {
      const an = { immer: 1, plasma: st.I / 15, nbi: st.nbi / 33, ecrh: st.ecrh / 20, icrh: st.icrh / 20, brenn: st.I > 0.4 ? 0.4 + 0.6 * Math.min(1, st.fus / 500) : 0, warm: 0.15 + 0.85 * Math.min(1, st.waerme / 550), strom: 0.5 + 0.5 * Math.min(1, st.heiz / 50), magnet: 1 }; for (const k in an) lauf[k] += (an[k] - lauf[k]) * Math.min(1, dt * 3);
      for (const [u, tempo, r] of FL) { const a = lauf[r]; if (c.MOTION) u.uPh.value = (u.uPh.value + dt * tempo * Math.min(1, a)) % 1000; u.uA.value = Math.min(1, a * 4); }
      pU.uA.value += ((st.I > 0.4 ? 0.55 + 0.45 * Math.min(1, st.I / 15) : 0) - pU.uA.value) * Math.min(1, dt * 3); pU.uH.value += (Math.min(1, st.T / 150) - pU.uH.value) * Math.min(1, dt * 3); if (c.MOTION) pU.uT.value += dt;
      for (const [m, o] of strahl) m.opacity = o * lauf.nbi; if (c.MOTION) { dreh += dt * 2.2 * lauf.warm; for (const f of luefter) f.rotation.y = dreh; } neutronen(dt);
      const ziel = wahl === 'reaktion' ? 1 : 0; sicht += (ziel - sicht) * Math.min(1, dt * (ziel ? 3 : 7)); if (!ziel && sicht < 0.02) sicht = 0; lupe.visible = sicht > 0; if (!lupe.visible) { K.zeit = 0; return; }
      const f = Math.min(1.5, seite()); for (const q of tafeln) q.scale.copy(q.userData.gr).multiplyScalar(f); buehne.scale.setScalar(Math.max(0.001, sicht)); if (!c.MOTION) K.zeit = 0.75; else if (sicht > 0.8) K.zeit = (K.zeit + dt / 6) % 1; reaktion();
    },
  };

}
