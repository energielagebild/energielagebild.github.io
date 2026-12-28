/* Windenergieanlage nach Vorbild Nordex N163/5.X auf Hybridturm TCS164: 3D-Modell für „Kraftwerke von innen“.
   Maße in Metern, Nullpunkt = Turmachse auf Geländehöhe. Der Wind kommt aus −x, x = Osten, z = Süden.
   Aufbau: Gelände und Fundament, Turm (innen begehbar), Gondel, Triebstrang, Rotor, Blatt im Schnitt, Strömung, Betrieb.
   Schnitte: Hüllen bekommen per sek() einen Sektor, der sich um die Achse öffnet, die Schnittflächen drehen mit. */
import { betrieb } from './kraftwerk-inhalt.js';

const TAU = Math.PI * 2;

/* ---------- Rotorblatt: Profilpunkte und Netz ---------- */
const BL = 79.7; // Blattlänge
const tab = (t, r) => { for (let i = 1; i < t.length; i++) if (r <= t[i][0]) { const [a, va] = t[i - 1], [b, vb] = t[i], f = (r - a) / (b - a), s = f * f * (3 - 2 * f); return va + (vb - va) * (i === 1 || i === t.length - 1 ? f : (s + f) / 2); } return t[t.length - 1][1]; };
const TIEFE = [[0, 3.0], [1.6, 3.0], [8.2, 4.15], [18, 3.6], [33, 2.75], [48, 2.0], [60, 1.5], [69.45, 1.11], [76.5, 0.7], [79.2, 0.32], [79.7, 0.08]];
const DICKE = [[0, 1.0], [1.6, 1.0], [8.2, 0.42], [18, 0.3], [33, 0.24], [48, 0.21], [79.7, 0.18]];
const DREH = [[0, 14], [8.2, 13], [18, 8], [33, 4], [48, 1.8], [79.7, -1]];
/* Punkt auf der Blattoberfläche: r = Abstand von der Wurzel, ph = 0..2π um das Profil (0 = Vorderkante, bis π Saugseite), ein = Versatz nach innen.
   Lokal: y = Blattachse, +z = Vorderkante, −x = gegen den Wind (Druckseite, dorthin ist das Blatt vorgebogen). */
function blattPunkt(r, ph, ein = 0) {
  const c = tab(TIEFE, r), t = tab(DICKE, r), tw = tab(DREH, r) * Math.PI / 180, bend = 3.95 * (r / BL) ** 2;
  const k = Math.min(1, Math.max(0, (t - 0.45) / 0.55)), cb = k * k * (3 - 2 * k); // 1 = Kreis an der Wurzel, 0 = Tragflügelprofil
  const u = (1 - Math.cos(ph)) / 2, up = ph <= Math.PI ? 1 : -1;
  const yt = 5 * t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4), w = 0.022 * 4 * u * (1 - u) * (1 - cb);
  const zA = (u - 0.32) * c, xA = (up * yt + w) * c, zC = -Math.cos(ph) * c / 2, xC = Math.sin(ph) * c / 2;
  const z = zA + (zC - zA) * cb, x = xA + (xC - xA) * cb - up * ein, cs = Math.cos(tw), sn = Math.sin(tw);
  return [x * cs + z * sn - bend, r, x * sn - z * cs];
}
function blattNetz(T, offen, von = 0, bis = BL) { // offen: [r0, r1] = Druckseite dort weglassen, damit man hineinsieht; von, bis: nur dieses Stück
  let st = []; for (let r = 0; r < BL; r += r < 10 || r > 72 ? 0.5 : 1.5) st.push(r); st.push(BL);
  for (const b of [BL - 18, BL - 12, BL - 6]) st.push(b - 1e-4, b + 1e-4); // harte Farbkanten
  if (offen) st.push(...offen); if (von || bis < BL) st = [von, bis, ...st.filter((x) => x > von + 0.01 && x < bis - 0.01)]; st.sort((a, b) => a - b);
  const N = 56, pos = [], col = [], idx = [], rot = [0.78, 0.06, 0.14], grau = [0.78, 0.79, 0.78], weiss = [0.91, 0.92, 0.9];
  st.forEach((r) => { const d = BL - r, c = d < 6 ? rot : d < 12 ? grau : d < 18 ? rot : weiss; for (let k = 0; k < N; k++) { pos.push(...blattPunkt(r, k / N * TAU)); col.push(...c); } });
  for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < N; k++) {
    if (offen && st[i] >= offen[0] && st[i + 1] <= offen[1] && k > N / 2 + 5 && k < N - 6) continue;
    const a = i * N + k, b = i * N + (k + 1) % N, c = a + N, d = b + N; idx.push(a, b, c, b, d, c);
  }
  if (bis === BL) { const l = (st.length - 1) * N, m = pos.length / 3; pos.push(...blattPunkt(BL, Math.PI / 2)); pos[pos.length - 2] += 0.02; col.push(...rot);
  for (let k = 0; k < N; k++) idx.push(l + k, l + (k + 1) % N, m); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function modelWind(c) {
  const { T, D, M, world, reg, annulus, instRing, flow, V3 } = c, UP = V3(0, 1, 0);

  /* ---------- Werkzeug ----------
     Feste Teile werden gesammelt und je Gruppe, Material und Bauteil zu einem Netz verschmolzen: viel Detail, wenige Zeichenaufrufe. */
  const mats = new Map(), sammel = new Map();
  const std = (color, roughness = 0.5, metalness = 0.1, o = {}) => () => new T.MeshStandardMaterial({ color, roughness, metalness, ...o });
  const F = { // eigene Farben neben den gemeinsamen Materialien M
    zahn: std(0xb9c0c8, 0.3, 0.8), zahn2: std(0x97a1ad, 0.32, 0.8), traeger: std(0x3f7fb8, 0.5, 0.3), schnitt: std(0x9c3b30, 0.7, 0, { side: T.DoubleSide }), gelb: std(0xd9b021, 0.5), blech: std(0x24303a, 0.55, 0.4),
    beton: std(0xbdb8ad, 0.92, 0), innen: std(0xb3aea4, 0.95, 0, { side: T.DoubleSide }), innenStahl: std(0xd5d7d4, 0.7, 0.1, { side: T.DoubleSide }), seil: std(0x30363d, 0.45, 0.5), rost: std(0x5d666f, 0.6, 0.5, { side: T.DoubleSide }),
    messing: std(0xc9993c, 0.35, 0.75), rolle: std(0xdfe4ea, 0.16, 0.9), ringrot: std(0xc7664a, 0.65, 0, { side: T.DoubleSide }),
    stab: std(0x8a5a3c, 0.75, 0.4), erde: std(0x6b5138, 1, 0, { side: T.DoubleSide }), harz: std(0xc9a26a, 0.6), warm: std(0xc25a3a, 0.45, 0.2), kalt: std(0x3f7fc4, 0.45, 0.2), oel: std(0x6b4a22, 0.45, 0.3), gruen: std(0x3f6b4c, 0.6), glas: std(0x16202a, 0.15, 0.4),
    mantel: std(0x20252c, 0.55, 0.05), schelle: std(0x8d959e, 0.5, 0.25),
    ph0: std(0xc4483a, 0.5), ph1: std(0xc9a23a, 0.5), ph2: std(0x3f78bd, 0.5), carbon: std(0x23272c, 0.45, 0.2, { side: T.DoubleSide }), steg: std(0xf0ede0, 0.7, 0, { side: T.DoubleSide }), gfk: std(0xb9c4a0, 0.7, 0, { side: T.DoubleSide }), balsa: std(0xd2a96c, 0.85, 0, { side: T.DoubleSide }), weiss: std(0xe9eae6, 0.45),
  };
  const PHC = [0xff6a5a, 0xffe08a, 0x8ac6ff]; // Leuchtfarben der drei Phasen
  const stoff = (k, part, U) => { const id = k + '|' + part + (U ? '|' + U.id : ''); let m = mats.get(id); if (!m) { m = (M[k] || F[k])(); if (U) sek(m, U); mats.set(id, m); } return m; };
  const add = (parent, g, k, part, x = 0, y = 0, z = 0, U) => {
    if (x || y || z) g.translate(x, y, z); const mat = stoff(k, part, U); let l = sammel.get(parent); if (!l) sammel.set(parent, l = new Map());
    let e = l.get(mat); if (!e) l.set(mat, e = { part, g: [], U }); if (g.index) g = g.toNonIndexed(); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n); e.g.push(g);
  };
  const fertig = () => { for (const [p, l] of sammel) for (const [mat, e] of l) { const m = reg(new T.Mesh(e.g.length > 1 ? T.mergeGeometries(e.g) : e.g[0], mat), e.part); if (e.U) e.U.netze.push(m); p.add(m); } sammel.clear(); };
  const quader = (p, x0, x1, y0, y1, z0, z1, k, part, r = 0, U) => add(p, r ? new T.RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 2, r) : new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), k, part, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, U);
  const zyl = (p, r, y0, y1, x, z, k, part, seg = 16, r2 = r) => add(p, new T.CylinderGeometry(r2, r, y1 - y0, seg), k, part, x, (y0 + y1) / 2, z); // stehend
  const walze = (p, r, x0, x1, y, z, k, part, seg = 32, r2 = r, U) => add(p, new T.CylinderGeometry(r2, r, x1 - x0, seg).rotateZ(-Math.PI / 2), k, part, (x0 + x1) / 2, y, z, U); // liegend entlang x
  const stange = (p, a, b, r, k, part, seg = 6, U) => { const A = V3(...a), d = V3(...b).sub(A), L = d.length(); add(p, new T.CylinderGeometry(r, r, L, seg).applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.normalize())), k, part, ...A.addScaledVector(d, L / 2).toArray(), U); };
  // Rohrweg: gerade Strecken, Ecken als Bögen
  const weg = (pts, R) => { const q = pts.map((v) => V3(...v)), w = new T.CurvePath(); let a = q[0]; for (let i = 1; i < q.length - 1; i++) { const d1 = q[i].clone().sub(q[i - 1]), d2 = q[i + 1].clone().sub(q[i]), h = Math.min(R, d1.length() * 0.45, d2.length() * 0.45), e = q[i].clone().addScaledVector(d1.normalize(), -h), f = q[i].clone().addScaledVector(d2.normalize(), h); w.add(new T.LineCurve3(a, e)); w.add(new T.QuadraticBezierCurve3(e, q[i], f)); a = f; } w.add(new T.LineCurve3(a, q[q.length - 1])); return w; };
  const rohr = (p, pts, r, k, part, seg = 8) => { const w = weg(pts, Math.max(0.12, r * 3)); add(p, new T.TubeGeometry(w, pts.length * 14, r, seg), k, part); return w; };
  const pfeile = (p, pts, q, color, gap) => { const l = []; for (let i = 0; i < pts.length - 1; i++) { const a = V3(...pts[i]), d = V3(...pts[i + 1]).sub(a), L = d.length(); if (L < q * 9) continue; const n = Math.max(1, Math.round(L / gap)); for (let j = 0; j < n; j++) l.push([a.clone().addScaledVector(d, (j + 0.5) / n), d.clone().normalize()]); }
    const im = new T.InstancedMesh(new T.ConeGeometry(q * 2.1, q * 5, 14), new T.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: 0.35 }), l.length), m4 = new T.Matrix4(), o = new T.Quaternion(), e = V3(1, 1, 1); l.forEach(([s, d], i) => im.setMatrixAt(i, m4.compose(s, o.setFromUnitVectors(UP, d), e))); im.computeBoundingSphere(); im.userData.noShadow = true; p.add(im); };

  /* Schnitt: U.o = halber Öffnungswinkel, dir = Mitte des Sektors, Achse x (Winkel von y nach z) oder y (Winkel von x nach z) */
  const SEK = {};
  const schnitt = (id, achse, dir, halb) => (SEK[id] = { id, achse, dir, halb, ziel: 0, v: 0, uO: { value: 0 }, uD: { value: dir }, netze: [], flaechen: [] });
  function sek(m, U) {
    const alt = m.onBeforeCompile, key = m.customProgramCacheKey(); m.side = T.DoubleSide;
    m.onBeforeCompile = (sh, r) => { alt.call(m, sh, r); sh.uniforms.uO = U.uO; sh.uniforms.uSd = U.uD;
      sh.vertexShader = 'varying vec3 vLo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLo = position;');
      sh.fragmentShader = 'varying vec3 vLo; uniform float uO, uSd;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        { float w = ${U.achse === 'x' ? 'atan(vLo.z, vLo.y)' : 'atan(vLo.z, vLo.x)'} - uSd; w = abs(mod(w + 3.14159265, 6.2831853) - 3.14159265); if (w < uO) discard; }`); };
    m.customProgramCacheKey = () => 'sek' + U.achse + key; return m;
  }
  // Drehkörper mit Wandstärke aus einem geschlossenen Querschnitt [[Radius, Lage auf der Achse]], samt Schnittflächen
  const dreh = (p, poly, U, k, part, seg = 64, kante = 'schnitt') => {
    poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; if (a[0] < 1e-3 && b[0] < 1e-3) return; const g = new T.LatheGeometry([new T.Vector2(...a), new T.Vector2(...b)], seg); if (U.achse === 'x') g.rotateZ(-Math.PI / 2); add(p, g, k, part, 0, 0, 0, U); });
    flaeche(p, poly, U, kante, part);
  };
  const flaeche = (p, poly, U, k, part) => { const g = new T.ShapeGeometry(new T.Shape(poly.map(([r, a]) => (U.achse === 'x' ? new T.Vector2(a, r) : new T.Vector2(r, a)))));
    for (const s of [-1, 1]) { const m = reg(new T.Mesh(g, stoff(k, part)), part); m.visible = false; p.add(m); U.flaechen.push([m, s]); } };
  const inSek = (U, a, b) => { if (U.v < 0.05) return false; const w = Math.atan2(b, a) - U.dir; return Math.abs(((w + Math.PI) % TAU + TAU) % TAU - Math.PI) < U.v; };
  const uTurm = schnitt('turm', 'y', 0.75 * Math.PI, 0.25 * Math.PI), uFund = schnitt('fund', 'y', 0.75 * Math.PI, 0.25 * Math.PI);
  const uTrieb = schnitt('trieb', 'x', -63 * D, 62 * D), uGen = schnitt('gen', 'x', -63 * D, 62 * D);

  /* =====================================================================
     Gelände: Kranstellfläche 45 × 35 m, Zuwegung 4,5 m, Übergabestation
     ===================================================================== */
  const FELD = [-70, -60, 85, 60], KR = [21, -19, 66, 16];
  const platte = (() => {
    const [x0, z0, x1, z1] = FELD, S = 10, cv = document.createElement('canvas'); cv.width = (x1 - x0) * S; cv.height = (z1 - z0) * S; const g = cv.getContext('2d'); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const X = (x) => (x - x0) * S, Z = (z) => (z - z0) * S, K = '#a39b8b';
    g.fillStyle = K; g.beginPath(); g.roundRect(X(KR[0]), Z(KR[1]), (KR[2] - KR[0]) * S, (KR[3] - KR[1]) * S, 12); g.fill();
    g.beginPath(); g.moveTo(X(66), Z(2)); g.lineTo(X(72), Z(7.75)); g.lineTo(X(85), Z(7.75)); g.lineTo(X(85), Z(12.25)); g.lineTo(X(72), Z(12.25)); g.lineTo(X(66), Z(16)); g.closePath(); g.fill(); // Zuwegung
    g.fillRect(X(17), Z(-1.4), 5 * S, 2.8 * S); // Fußweg zur Tür
    g.fillRect(X(54.5), Z(-27.5), 11 * S, 9 * S); // Platz der Übergabestation
    g.globalCompositeOperation = 'source-atop'; // Schotter: Körnung und Fahrspuren nur auf den befestigten Flächen
    for (let i = 0; i < 26000; i++) { const v = 118 + rnd() * 80; g.fillStyle = `rgba(${v},${v - 6},${v - 18},.5)`; const r = 1 + rnd() * 2; g.fillRect(rnd() * cv.width, rnd() * cv.height, r, r); }
    g.fillStyle = 'rgba(92,84,72,.22)'; for (const z of [9, 11]) g.fillRect(X(40), Z(z) - 3, 45 * S, 6);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: t })); m.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2); m.userData.noShadow = true; reg(m, 'kranplatz'); world.add(m); return m;
  })();
  { // Übergabestation: Betonkompaktstation mit Türen, Lüftungsgittern und Dachüberstand
    quader(world, 57, 63, 0, 2.7, -25.5, -22.5, 'beton', 'netz'); quader(world, 56.8, 63.2, 2.7, 2.9, -25.7, -22.3, 'blech', 'netz');
    for (const x of [57.5, 59.1, 61.1]) { quader(world, x, x + 1.45, 0.15, 2.35, -22.5, -22.44, 'gruen', 'netz'); for (let k = 0; k < 5; k++) quader(world, x + 0.2, x + 1.25, 1.6 + k * 0.12, 1.66 + k * 0.12, -22.44, -22.41, 'blech', 'netz'); }
    // Servicewagen auf dem Kranplatz
    const V = new T.Group(); V.position.set(30, 0, 8); V.rotation.y = 0.12; world.add(V);
    quader(V, -2.9, 1.7, 0.45, 2.5, -1, 1, 'weiss', 'kranplatz', 0.12); quader(V, 1.5, 2.9, 0.45, 1.35, -0.98, 0.98, 'weiss', 'kranplatz', 0.12);
    add(V, new T.BoxGeometry(0.06, 1.15, 1.75).rotateZ(0.55), 'glas', 'kranplatz', 2.02, 1.85, 0); quader(V, 0.5, 1.45, 1.45, 2.15, -1.01, 1.01, 'glas', 'kranplatz');
    for (const x of [-1.9, 2]) for (const z of [-0.92, 0.92]) add(V, new T.CylinderGeometry(0.36, 0.36, 0.25, 20).rotateX(Math.PI / 2), 'seil', 'kranplatz', x, 0.36, z);
  }

  /* =====================================================================
     Fundament Ø 24 m mit Erdüberschüttung, im Schnitt mit Bewehrung
     ===================================================================== */
  const oben = (r) => 1.31 - (r - 5.45) * (1.5 / 6.55); // Oberseite des Sporns
  {
    const fp = [[0, -0.89], [12, -0.89], [12, -0.19], [5.45, 1.31], [5.45, 1.91], [0, 1.91]]; dreh(world, fp, uFund, 'beton', 'fundament', 96, 'innen');
    const hp = [[5.47, 1.34], [12.02, -0.17], [12.02, -1], [13.05, -1], [13.05, 0], [18.5, 0], [12.5, 0.72], [7, 1.52], [5.47, 1.56]]; flaeche(world, hp, uFund, 'erde', 'fundament');
    // Überschüttung als Wiese, mit Schotterweg zur Tür
    const g = new T.LatheGeometry([[5.45, 1.56], [7, 1.52], [9.5, 1.18], [12.5, 0.72], [15.5, 0.27], [18.5, 0.02]].map(([r, y]) => new T.Vector2(r, y)), 120), P = g.attributes.position, col = new Float32Array(P.count * 3), w = new T.Color(), a = new T.Color(0x7a9058), b = new T.Color(0xa39b8b);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); w.copy(x > 0 && Math.abs(z) < 1.5 ? b : a); col.set([w.r, w.g, w.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(col, 3));
    // Halme und Körner als feine Körnung, damit die Wiese an die Umgebung anschließt
    const kv = document.createElement('canvas'); kv.width = kv.height = 256; { const q = kv.getContext('2d'); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; q.fillStyle = '#dcdcdc'; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { const v = Math.floor(170 + rnd() * 85); q.fillStyle = `rgba(${v},${v},${v},.55)`; q.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 2, 2 + rnd() * 2); } }
    const kt = new T.CanvasTexture(kv); kt.wrapS = kt.wrapT = T.RepeatWrapping; kt.anisotropy = 8; const uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / 34, P.getZ(i) / 34);
    const hm = sek(new T.MeshLambertMaterial({ vertexColors: true, map: kt }), uFund); hm.userData.lampMat = true; const h = reg(new T.Mesh(g, hm), 'fundament'); uFund.netze.push(h); world.add(h);
    // Baugrube im geöffneten Viertel
    quader(world, -13, 0, -1.05, -0.95, 0, 13, 'erde', 'fundament'); quader(world, -13.1, -13, -1.05, 0, 0, 13, 'erde', 'fundament'); quader(world, -13.1, 0, -1.05, 0, 13, 13.1, 'erde', 'fundament');
    // Bewehrungskorb: radiale Stäbe unten und oben, Ringe, Bügel
    const rad = (n, f) => { for (let k = 0; k <= n; k++) f((90 + k / n * 90) * D); }, ring = (r, y) => { const pts = []; for (let k = 0; k <= 10; k++) { const w = (90.5 + k * 8.9) * D; pts.push(V3(Math.cos(w) * r, y, Math.sin(w) * r)); } add(world, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 20, 0.03, 5), 'stab', 'fundament'); };
    rad(26, (w) => { const cx = Math.cos(w), sz = Math.sin(w), q = (r, y) => [cx * r, y, sz * r]; stange(world, q(2.2, -0.8), q(11.85, -0.8), 0.028, 'stab', 'fundament', 5); stange(world, q(5.3, 1.22), q(11.85, oben(11.85) - 0.09), 0.028, 'stab', 'fundament', 5); for (const r of [6, 7.5, 9, 10.5, 11.8]) stange(world, q(r, -0.8), q(r, oben(r) - 0.09), 0.018, 'stab', 'fundament', 4); stange(world, q(5.3, -0.8), q(5.3, 1.82), 0.03, 'stab', 'fundament', 5); });
    for (let r = 2.6; r < 11.9; r += 0.72) ring(r, -0.75); for (let r = 5.8; r < 11.9; r += 0.72) ring(r, oben(r) - 0.13); for (const y of [0, 0.5, 1, 1.5]) ring(5.33, y);
  }

  /* =====================================================================
     Turm: Betonringe bis 102 m, Adapter, zwei Stahlsektionen, innen Aufzug, Leiter, Spannglieder, Kabel
     ===================================================================== */
  const TT = 161.1; // Turmkopf (Oberkante Flansch), Nabe dann auf 164 m
  const rAt = (y) => (y <= 102 ? 4.75 + (2.25 - 4.75) * Math.pow((y - 1.91) / (102 - 1.91), 0.85) : 2.2 + (1.78 - 2.2) * (y - 102) / (TT - 102)), wand = (y) => (y <= 102 ? 0.3 : 0.05);
  {
    const cuts = new Set([1.91, 38.5, 41.5, 102, 131.5, TT]); for (let y = 1.91 + 3.85; y < 102; y += 3.85) cuts.add(+y.toFixed(2)); const ys = [...cuts].sort((a, b) => a - b), prof = [], tag = [];
    ys.forEach((y, i) => { const r = rAt(y); if (i > 0) { prof.push(new T.Vector2(r, y)); tag.push(ys[i - 1]); } if (i < ys.length - 1) { prof.push(new T.Vector2(r, y)); tag.push(y); } });
    const g = new T.LatheGeometry(prof, 96), n = g.attributes.position.count, col = new Float32Array(n * 3), pc = prof.length;
    for (let i = 0; i < n; i++) { const y0 = tag[i % pc], k = Math.round((y0 - 1.91) / 3.85) % 2 ? 0.015 : -0.015; col.set(y0 >= 38.5 && y0 < 41.5 ? [0.78, 0.06, 0.14] : y0 < 102 ? [0.76 + k, 0.745 + k, 0.71 + k] : [0.88, 0.89, 0.875], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
    const tm = reg(new T.Mesh(g, sek(M.concrete(), uTurm)), 'turm'); uTurm.netze.push(tm); world.add(tm);
    const yb = ys.filter((y) => y <= 102), yi = [102.001, 131.5, TT - 0.06];
    const inn = (l, k) => { const q = new T.LatheGeometry(l.map((y) => new T.Vector2(rAt(y) - wand(y), y)), 72); add(world, q, k, 'turminnen', 0, 0, 0, uTurm); }; inn(yb, 'innen'); inn(yi, 'innenStahl');
    flaeche(world, [...yb.map((y) => [rAt(y), y]), ...[...yb].reverse().map((y) => [rAt(y) - 0.3, y])], uTurm, 'schnitt', 'turm'); flaeche(world, [...yi.map((y) => [rAt(y), y]), ...[...yi].reverse().map((y) => [rAt(y) - 0.05, y])], uTurm, 'schnitt', 'turm');
    // Fugen der Betonringe außen, Flansche der Stahlsektionen innen
    for (const y of yb.slice(1, -1)) if (Math.abs(y - 40) > 1.6) { const r = rAt(y) + 0.004, q = new T.CylinderGeometry(r, r, 0.035, 72, 1, true); add(world, q, 'innen', 'turm', 0, y, 0, uTurm); }
    for (const y of [102.2, 131.5]) add(world, annulus(rAt(y) - 0.32, rAt(y) - 0.05, y - 0.09, y + 0.09, 72), 'steel', 'turminnen', 0, 0, 0, uTurm);
    add(world, annulus(1.22, rAt(TT), TT - 0.06, TT), 'steel', 'turm');
    // Adapter: hier sind die Spannglieder verankert
    add(world, annulus(1.42, 1.94, 101.2, 101.75, 72), 'dark', 'turminnen');
    for (let k = 0; k < 24; k++) { const a = (k + 0.5) / 24 * TAU, cs = Math.cos(a), sn = Math.sin(a); stange(world, [cs * 4.02, -0.4, sn * 4.02], [cs * 1.68, 101.2, sn * 1.68], 0.055, 'seil', 'turminnen', 6, uTurm); add(world, new T.CylinderGeometry(0.1, 0.1, 0.3, 10), 'gelb', 'turminnen', cs * 1.66, 101.05, sn * 1.66, uTurm); add(world, new T.CylinderGeometry(0.12, 0.12, 0.14, 10), 'steel', 'turminnen', cs * 3.97, 1.98, sn * 3.97); }
    // Boden und Plattformen mit Durchstieg für Aufzug, Leiter und Kabel
    for (const y of [26, 51, 76, 99.6, 130.2, 156]) {
      const r = y < 102 ? Math.min(rAt(y) - 0.42, 4.02 - 2.34 * (y + 0.4) / 101.6 - 0.12) : rAt(y) - 0.15, s = new T.Shape(); s.absarc(0, 0, r, 0, TAU);
      const h = new T.Path(); h.moveTo(-1.02, 0.28); h.lineTo(-1.02, 1.2); h.lineTo(0.86, 1.2); h.lineTo(0.86, 0.28); h.closePath(); s.holes.push(h); // Form liegt in x/−z
      const h1 = new T.Path(); if (y > 150) h1.absarc(0, 0, 0.24, 0, TAU, true); else { h1.moveTo(1.06, -0.42); h1.lineTo(1.24, -0.42); h1.lineTo(1.24, 0.2); h1.lineTo(1.06, 0.2); h1.closePath(); } s.holes.push(h1); // Kabel: oben frei in der Mitte, darunter an der Trasse
      add(world, new T.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2), 'rost', 'turminnen', 0, y, 0);
      for (const h2 of [0.55, 1.1]) stange(world, [-1.06, y + h2, -0.24], [0.9, y + h2, -0.24], 0.02, 'gelb', 'turminnen'); for (const x of [-1.06, -0.08, 0.9]) stange(world, [x, y, -0.24], [x, y + 1.1, -0.24], 0.02, 'gelb', 'turminnen');
    }
    // Leiter mit Fallschutzschiene, Führungsseile des Aufzugs
    for (const x of [-0.95, -0.55]) stange(world, [x, 1.95, -0.98], [x, 158.5, -0.98], 0.025, 'gelb', 'turminnen', 5);
    { const n = 500, im = new T.InstancedMesh(new T.CylinderGeometry(0.014, 0.014, 0.4, 5).rotateZ(Math.PI / 2), stoff('gelb', 'turminnen'), n), m4 = new T.Matrix4(); for (let k = 0; k < n; k++) im.setMatrixAt(k, m4.makeTranslation(-0.75, 2.2 + k * 0.312, -0.98)); reg(im, 'turminnen'); world.add(im); }
    for (const x of [-0.08, 0.78]) stange(world, [x, 1.95, -0.72], [x, 155.8, -0.72], 0.012, 'steel', 'turminnen', 5);
    // Turmfuß: Schaltanlage (3 Felder), Steuerschrank
    for (let k = 0; k < 3; k++) { const x = -1.2 + k * 0.8; quader(world, x, x + 0.78, 1.93, 4.1, -3.2, -2.35, 'cab', 'netz'); quader(world, x + 0.08, x + 0.7, 2.9, 3.95, -2.35, -2.33, 'dark', 'netz'); quader(world, x + 0.08, x + 0.7, 2.05, 2.8, -2.35, -2.335, 'weiss', 'netz'); add(world, new T.CylinderGeometry(0.07, 0.07, 0.05, 14).rotateX(Math.PI / 2), k ? 'gelb' : 'red', 'netz', x + 0.39, 3.45, -2.31); quader(world, x + 0.3, x + 0.48, 3.7, 3.82, -2.33, -2.32, 'ph2', 'netz'); }
    quader(world, 1.85, 2.75, 1.93, 3.95, -2.6, -1.95, 'cab', 'netz'); quader(world, 1.95, 2.65, 3.2, 3.6, -1.95, -1.935, 'glas', 'netz');
    // Tür auf der Ostseite mit Podest und Treppe
    const r = rAt(1.95); quader(world, r - 0.3, r + 0.03, 2.0, 4.3, -0.55, 0.55, 'gruen', 'turm'); for (const z of [-0.68, 0.55]) quader(world, r - 0.3, r + 0.08, 2.0, 4.43, z, z + 0.13, 'steel', 'turm'); quader(world, r - 0.3, r + 0.45, 4.43, 4.5, -0.75, 0.75, 'steel', 'turm');
    quader(world, 4.8, 6.2, 1.93, 2.0, -0.85, 0.85, 'rost', 'turm'); for (let k = 0; k < 2; k++) quader(world, 6.2 + k * 0.32, 6.52 + k * 0.32, 1.78 - k * 0.16, 1.83 - k * 0.16, -0.85, 0.85, 'rost', 'turm');
    for (const z of [-0.85, 0.85]) { stange(world, [5.5, 3.05, z], [6.2, 3.05, z], 0.025, 'gelb', 'turm'); stange(world, [6.2, 3.05, z], [6.95, 2.6, z], 0.025, 'gelb', 'turm'); for (const [x, y0, y1] of [[5.5, 1.95, 3.05], [6.2, 1.95, 3.05], [6.95, 1.5, 2.6]]) stange(world, [x, y0, z], [x, y1, z], 0.025, 'gelb', 'turm'); }
  }
  const lift = new T.Group(); world.add(lift); // Kabine der Befahranlage
  quader(lift, -0.04, 0.74, 0, 0.06, -1.14, -0.32, 'blech', 'turminnen'); quader(lift, -0.04, 0.74, 2.1, 2.16, -1.14, -0.32, 'blech', 'turminnen'); quader(lift, -0.04, 0.74, 0.06, 2.1, -1.14, -1.11, 'gelb', 'turminnen'); for (const x of [-0.04, 0.71]) quader(lift, x, x + 0.03, 0.06, 2.1, -1.11, -0.32, 'gelb', 'turminnen'); quader(lift, -0.01, 0.71, 0.06, 1.0, -0.35, -0.32, 'gelb', 'turminnen');
  // Turmbefeuerung: sechs rote Dauerlichter auf ca. 102 m
  const lampen = { dach: [], turm: [] };
  const lampe = (p, r, x, y, z, art) => { const l = reg(new T.Mesh(new T.SphereGeometry(r, 14, 10), M.lamp()), 'befeuerung'); l.position.set(x, y, z); l.userData.lamp = art; p.add(l); lampen[art].push(l); };
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, r = rAt(102.6); stange(world, [Math.cos(a) * (r - 0.02), 102.6, Math.sin(a) * (r - 0.02)], [Math.cos(a) * (r + 0.3), 102.6, Math.sin(a) * (r + 0.3)], 0.04, 'steel', 'befeuerung'); lampe(world, 0.14, Math.cos(a) * (r + 0.42), 102.6, Math.sin(a) * (r + 0.42), 'turm'); }

  /* =====================================================================
     Gondel. Ursprung = Turmachse auf Flanschoberkante, x zeigt mit dem Wind nach hinten.
     ===================================================================== */
  const yaw = new T.Group(); yaw.position.y = TT; world.add(yaw);
  const NL = -4.6, NR = 8.2, NH = 4.0, NW = 4.3; // Maschinenhaus 12,8 × 4,3 × 4,0 m
  /* Innenansicht: Die Hälfte der Hülle, die zur Kamera zeigt, verschwindet ganz (von oben nach unten), die andere bleibt als feste Wand stehen.
     uAuf.x = Seite −z, uAuf.y = Seite +z, jeweils 0 zu bis 1 offen. Gerechnet in Gondelkoordinaten, damit es auch für die drehende Nabenhaube gilt. */
  const uAuf = { value: new T.Vector2() }, uGon = { value: new T.Matrix4() }, halb = [new T.Group(), new T.Group()]; yaw.add(...halb); // halb: Anbauten je Seite, verschwinden mit ihrer Dachhälfte
  const huelle = (color, streifen, loch) => { const m = new T.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.2, side: T.DoubleSide });
    m.onBeforeCompile = (sh) => { sh.uniforms.uAuf = uAuf; sh.uniforms.uGon = uGon;
      sh.vertexShader = 'varying vec3 vG, vL; varying float vLx; uniform mat4 uGon;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG = (uGon * modelMatrix * vec4(position, 1.)).xyz; vL = position; vLx = position.x;');
      sh.fragmentShader = 'varying vec3 vG, vL; varying float vLx; uniform vec2 uAuf;\n' + sh.fragmentShader.replace('#include <color_fragment>', `{ float o = vG.z < 0. ? uAuf.x : uAuf.y; if (o > .001 && vG.y > 5.7 - 7. * o) discard; }
        ${loch ? `for (int k = 0; k < 3; k++) { float w = float(k) * -2.0943951; vec3 d = vec3(${(-Math.sin(4 * D)).toFixed(5)}, ${Math.cos(4 * D).toFixed(5)} * cos(w), ${Math.cos(4 * D).toFixed(5)} * sin(w)); float t = dot(vL, d); if (t > 0. && length(vL - d * t) < ${loch.toFixed(2)}) discard; } // Durchlässe der drei Blätter` : ''}
        #include <color_fragment>
        ${streifen ? `if (abs(vLx) < ${streifen.toFixed(2)}) diffuseColor.rgb = vec3(.58, .006, .03);` : ''}
        if (!gl_FrontFacing) diffuseColor.rgb = vec3(.40, .42, .43);`); };
    m.customProgramCacheKey = () => 'huelle' + (streifen || 0) + '|' + (loch || 0); return m; };
  const rand = new T.Group();
  const TH = -5 * D, cT = Math.cos(TH), sT = Math.sin(TH), T2Y = (x, y) => [0.5 + x * cT - y * sT, 2.2 + x * sT + y * cT]; // Triebstrang → Gondel
  {
    // Hülle: Boden offen (Turmdurchgang), Front mit Öffnung für die Rotorwelle, roter Streifen per Shader
    const hb = new T.RoundedBoxGeometry(NR - NL, NH, NW, 4, 0.5), hn = hb.index ? hb.toNonIndexed() : hb, P = hn.attributes.position, keep = [], hx = (NR - NL) / 2, hy = NH / 2;
    for (let i = 0; i < P.count; i += 3) { let boden = true, front = true; for (let j = 0; j < 3; j++) { if (Math.abs(P.getY(i + j) + hy) > 1e-3) boden = false; if (Math.abs(P.getX(i + j) + hx) > 1e-3) front = false; } if (!boden && !front) keep.push(i); }
    const cut = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = hn.attributes[k], q = 3 * a.itemSize, arr = new Float32Array(keep.length * q); keep.forEach((i, n) => arr.set(a.array.subarray(i * a.itemSize, i * a.itemSize + q), n * q)); cut.setAttribute(k, new T.BufferAttribute(arr, a.itemSize)); }
    const fs = new T.Shape(); fs.moveTo(-NW / 2 + 0.5, -hy + 0.5); fs.lineTo(NW / 2 - 0.5, -hy + 0.5); fs.lineTo(NW / 2 - 0.5, hy - 0.5); fs.lineTo(-NW / 2 + 0.5, hy - 0.5);
    const loch = new T.Path(); loch.absarc(0, T2Y(-5.1, 0)[1] - hy, 0.85, 0, TAU, true); fs.holes.push(loch); const fg = new T.ShapeGeometry(fs, 24).rotateY(-Math.PI / 2).toNonIndexed(); fg.translate(-hx, 0, 0);
    const hg = T.mergeGeometries([cut, fg]), h = reg(new T.Mesh(hg, huelle(0xe6e7e3, 1.0)), 'gondel', { shell: true }); h.userData.schnitt = true; h.position.set((NL + NR) / 2, hy, 0); yaw.add(h);
{ // Schnittkante der Hülle in der Mitte: Dach, Rückwand und das Stück über der Rotorwelle
      const w = 0.07, bogen = (x, y, r, a0, a1, l) => { for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; l.push(new T.Vector2(x + Math.cos(a) * r, y + Math.sin(a) * r)); } return l; }, l = [new T.Vector2(NL, 3.46)];
      bogen(NL + 0.5, NH - 0.5, 0.5, Math.PI, Math.PI / 2, l); bogen(NR - 0.5, NH - 0.5, 0.5, Math.PI / 2, 0, l); l.push(new T.Vector2(NR, 0.42), new T.Vector2(NR - w, 0.42)); bogen(NR - 0.5, NH - 0.5, 0.5 - w, 0, Math.PI / 2, l); bogen(NL + 0.5, NH - 0.5, 0.5 - w, Math.PI / 2, Math.PI, l); l.push(new T.Vector2(NL + w, 3.46));
      rand.add(reg(new T.Mesh(new T.ExtrudeGeometry(new T.Shape(l), { depth: 0.02, bevelEnabled: false }).translate(0, 0, -0.01), stoff('schnitt', 'gondel')), 'gondel')); rand.visible = false; yaw.add(rand); }
    // Plattenstöße, Lüftungslamellen und Heckluke auf der Hülle, werden mit ihr durchsichtig
    const fug = [], hb2 = (x0, x1, y0, y1, z0, z1) => fug.push(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
    for (const x of [-1.6, 5.0]) { for (const s of [-1, 1]) hb2(x, x + 0.03, 0.5, NH - 0.5, s * 2.15 - 0.012, s * 2.15 + 0.012); hb2(x, x + 0.03, NH - 0.012, NH + 0.012, -1.65, 1.65); }
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) hb2(5.6, 7.4, 1.0 + k * 0.17, 1.07 + k * 0.17, s * 2.165 - 0.02, s * 2.165 + 0.02); for (let k = 0; k < 7; k++) hb2(8.18, 8.225, 2.0 + k * 0.17, 2.07 + k * 0.17, -1.2, 1.2);
    hb2(0.6, 1.6, NH, NH + 0.12, -0.45, 0.45); hb2(1.7, 5.0, NH, NH + 0.02, -0.5, 0.5); // Dachluke und Trittfläche
    const span = []; for (const x of [-3.2, -1.2, 0.3, 2.45, 7.75]) { for (const s of [-1, 1]) span.push(new T.BoxGeometry(0.07, 2.9, 0.07).translate(x, 2.0, s * 2.1)); span.push(new T.BoxGeometry(0.07, 0.06, 3.2).translate(x, NH - 0.045, 0)); } // Spanten innen
    for (const [g, c] of [[fug, 0x59616a], [span, 0x8d969e]]) { const m = reg(new T.Mesh(T.mergeGeometries(g), huelle(c)), 'gondel', { shell: true }); m.userData.schnitt = true; yaw.add(m); }

    // Azimut: Drehlager auf dem Turmflansch, Zahnkranz fest am Turm, sechs Antriebe drehen mit der Gondel
    add(world, zahnrad(140, 1.5566, 0.245, 'y', 0, 1.24), 'steel', 'azimut', 0, TT, 0);
  }
  const ritzel = [], wange = new T.Group(), kw = new T.Group(); yaw.add(wange, kw); /* kw: Kühl- und Ölleitungen, beim Azimutsystem ebenfalls ausgeblendet */ // Wange auf der Schnittseite, beim Azimutsystem ausgeblendet
  const AZW = [14, 30, 46], AZR = 1.69, AZI = 140 / 12; // Winkel der Antriebe hinter der Turmachse, Achsabstand, Übersetzung Zahnkranz zu Ritzel
  [...AZW.map((w) => -w), ...AZW].forEach((w) => { const a = w * D, x = Math.cos(a) * AZR, z = Math.sin(a) * AZR, g = new T.Group(); g.position.set(x, 0, z); yaw.add(g); ritzel.push(g);
    g.userData.r0 = -(a + Math.PI + AZI * a) - Math.PI / 12; // Zahnlücke steht einem Zahn des Kranzes gegenüber
    add(g, zahnrad(12, 0.13, 0.2, 'y'), 'zahn', 'azimut', 0, 0.02, 0); zyl(yaw, 0.17, 0.66, 0.92, x, z, 'gelb', 'azimut', 20); for (const y of [0.71, 0.81]) zyl(yaw, 0.182, y, y + 0.04, x, z, 'gelb', 'azimut', 20); zyl(yaw, 0.15, 0.92, 1.12, x, z, 'dark', 'azimut', 18); zyl(yaw, 0.12, 1.12, 1.17, x, z, 'steel', 'azimut', 14); zyl(yaw, 0.06, 0.22, 0.66, x, z, 'steel', 'azimut', 10); });
  {
    // Maschinenträger (Guss) mit Durchstieg zum Turm, Lagerbock vorn, Seitenwangen für die Getriebestützen
    // Zwei Hälften: Die vordere verschwindet beim Azimutsystem, damit man Zahnkranz und Ritzel sieht
    for (const h of [-1, 1]) { const p = h < 0 ? wange : yaw, s = new T.Shape(); s.moveTo(-4.5, 0); s.lineTo(-1, 0); s.absarc(-0.05, 0, 0.95, Math.PI, 0, h < 0); s.lineTo(1.9, 0); s.lineTo(1.9, -h * 1.5); s.lineTo(1.4, -h * 1.5); s.lineTo(1.4, -h * 1.9); s.lineTo(-4.5, -h * 1.9); s.closePath();
      for (const w of AZW) { const q = new T.Path(); q.absarc(Math.cos(w * D) * AZR, -h * Math.sin(w * D) * AZR, 0.1, 0, TAU, true); s.holes.push(q); }
      add(p, new T.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2), 'cast', 'gondel', 0, 0.25, 0);
      for (let k = 0; k < 30; k++) { const a = (k + 0.5) / 30 * Math.PI, x = Math.cos(a) * 1.78, z = h * Math.sin(a) * 1.78; if (x < 0.9 && Math.abs(z) < 1.5) zyl(p, 0.045, 0.65, 0.71, x, z, 'steel', 'azimut', 6); } }
    quader(yaw, -4.42, -3.45, 0.65, 1.12, -1.4, 1.4, 'cast', 'gondel', 0.03);
    for (const z of [-1, 1]) { quader(z < 0 ? wange : yaw, -3.45, 1.4, 0.65, 1.7, z < 0 ? -1.9 : 1.55, z < 0 ? -1.55 : 1.9, 'cast', 'gondel', 0.06); quader(yaw, 1.4, 8.0, 0.35, 0.65, z < 0 ? -1.9 : 1.55, z < 0 ? -1.55 : 1.9, 'cast', 'gondel'); }
    for (const x of [4.0, 7.8]) quader(yaw, x, x + 0.2, 0.35, 0.65, -1.55, 1.55, 'cast', 'gondel'); quader(yaw, 1.9, 8.0, 0.65, 0.69, -1.55, 1.55, 'rost', 'gondel'); for (const z of [-1.55, 1.05]) quader(z < 0 ? wange : yaw, 1.4, 1.9, 0.65, 0.69, z, z + 0.5, 'rost', 'gondel');
    // Brückentraverse mit Laufkatze und Kettenzug
    for (const z of [-1.62, 1.12]) quader(yaw, 1.6, 7.9, 3.8, 3.9, z - 0.05, z + 0.05, 'gelb', 'gondel'); quader(yaw, 7.45, 7.6, 3.68, 3.8, -1.7, 1.2, 'gelb', 'gondel'); quader(yaw, 7.38, 7.67, 3.42, 3.66, -1.55, -1.2, 'red', 'gondel'); stange(yaw, [7.52, 3.42, -1.38], [7.52, 2.9, -1.38], 0.015, 'steel', 'gondel');
    // Dach: gelbes Geländer mit Knieleiste
    
    for (const z of [-1.55, 1.55]) { const g = halb[z < 0 ? 0 : 1]; for (const y of [0.55, 1.02]) { stange(g, [0.2, NH + y, z], [4.2, NH + y, z], 0.022, 'gelb', 'gondel'); stange(g, [0.2, NH + y, z], [0.2, NH + y, 0], 0.022, 'gelb', 'gondel'); } for (let k = 0; k < 5; k++) stange(g, [0.2 + k, NH, z], [0.2 + k, NH + 1.02, z], 0.022, 'gelb', 'gondel'); }
  }

  /* ---------- Umrichter: drei Schränke, der mittlere und vordere mit offenen Türen ---------- */
  const tueren = [];
  for (let k = 0; k < 3; k++) {
    const x = 3.3 + k * 0.8, U = 'umrichter'; quader(yaw, x, x + 0.78, 0.69, 0.79, 1.25, 1.95, 'cab', U); quader(yaw, x, x + 0.78, 2.8, 2.89, 1.25, 1.95, 'cab', U); quader(yaw, x, x + 0.03, 0.79, 2.8, 1.25, 1.95, 'cab', U); quader(yaw, x + 0.75, x + 0.78, 0.79, 2.8, 1.25, 1.95, 'cab', U); quader(yaw, x + 0.03, x + 0.75, 0.79, 2.8, 1.25, 1.28, 'cab', U);
    if (k < 2) for (let j = 0; j < 3; j++) { const y = 0.95 + j * 0.6; // je Phase: Kühlplatte, zwei IGBT-Module, Kondensatoren, Schiene in Phasenfarbe
      quader(yaw, x + 0.08, x + 0.7, y, y + 0.42, 1.34, 1.42, 'steel', U); for (const q of [0.12, 0.42]) { quader(yaw, x + q, x + q + 0.24, y + 0.06, y + 0.36, 1.42, 1.5, 'weiss', U); quader(yaw, x + q + 0.05, x + q + 0.19, y + 0.17, y + 0.25, 1.5, 1.53, 'dark', U); } for (let i = 0; i < 4; i++) zyl(yaw, 0.055, y - 0.03, y + 0.17, x + 0.15 + i * 0.16, 1.68, 'blech', U, 14); quader(yaw, x + 0.06, x + 0.72, y + 0.44, y + 0.49, 1.42, 1.6, 'ph' + j, U); }
    else for (let j = 0; j < 5; j++) quader(yaw, x + 0.1, x + 0.68, 0.9 + j * 0.36, 1.16 + j * 0.36, 1.3, 1.7, j % 2 ? 'blech' : 'gruen', U); // Steuerung und Schütze
    const t = new T.Group(); t.position.set(x + 0.01, 0, 1.955); yaw.add(t); tueren.push(t); quader(t, 0, 0.76, 0.8, 2.79, 0, 0.03, 'cab', U); for (let j = 0; j < 5; j++) quader(t, 0.15, 0.6, 1.0 + j * 0.08, 1.04 + j * 0.08, 0.03, 0.04, 'dark', U); quader(t, 0.66, 0.7, 1.7, 1.95, 0.03, 0.06, 'dark', U); quader(t, 0.2, 0.55, 2.2, 2.45, 0.03, 0.036, 'glas', U);
  }

  /* ---------- Transformator: Kessel mit Kühlrippen, vorn geöffnet mit Kern und drei Wicklungen ---------- */
  const deckel = new T.Group(); yaw.add(deckel);
  {
    const U = 'trafo'; quader(yaw, 6.3, 7.9, 0.69, 0.79, -1.0, 1.0, 'dark', U); quader(yaw, 6.3, 7.9, 2.5, 2.59, -1.0, 1.0, 'dark', U); quader(yaw, 6.3, 6.35, 0.79, 2.5, -1.0, 1.0, 'dark', U); quader(yaw, 7.85, 7.9, 0.79, 2.5, -1.0, 1.0, 'dark', U); quader(yaw, 6.35, 7.85, 0.79, 2.5, 0.95, 1.0, 'dark', U); quader(deckel, 6.35, 7.85, 0.79, 2.5, -1.0, -0.95, 'dark', U);
    for (let k = 0; k < 14; k++) for (const z of [-1, 1]) quader(z < 0 ? deckel : yaw, 6.42 + k * 0.105, 6.44 + k * 0.105, 0.95, 2.35, z < 0 ? -1.25 : 1.0, z < 0 ? -1.0 : 1.25, 'dark', U);
    for (const y of [0.88, 2.16]) quader(yaw, 6.42, 7.78, y, y + 0.22, -0.18, 0.18, 'steel', U); [6.62, 7.1, 7.58].forEach((x, k) => { quader(yaw, x - 0.11, x + 0.11, 1.1, 2.16, -0.16, 0.16, 'steel', U); zyl(yaw, 0.17, 1.15, 2.1, x, 0, 'copper', U, 28); for (let j = 0; j < 6; j++) zyl(yaw, 0.225, 1.17 + j * 0.155, 1.3 + j * 0.155, x, 0, 'ph' + k, U, 28); });
    for (const k of [0, 1, 2]) { zyl(yaw, 0.06, 2.59, 2.95, 6.55, -0.5 + k * 0.5, 'cab', U, 12); for (const y of [2.65, 2.75, 2.85]) zyl(yaw, 0.1, y, y + 0.03, 6.55, -0.5 + k * 0.5, 'cab', U, 14); }
  }

  /* ---------- Kühlung: Rückkühler auf dem Dach, warmer Vorlauf und kalter Rücklauf rechtwinklig ---------- */
  {
    const U = 'kuehlung', k0 = new T.Group(); k0.position.set(6.6, NH, 0); yaw.add(k0);
    for (const z of [-1.6, 1.5]) { quader(k0, -1.3, 1.3, 0, 0.12, z, z + 0.1, 'steel', U); for (const x of [-1.3, 1.2]) quader(k0, x, x + 0.1, 0.12, 2.67, z, z + 0.1, 'paint', U); for (const s of [-1, 1]) stange(k0, [-1.22, s > 0 ? 0.2 : 2.6, z + 0.05], [1.22, s > 0 ? 2.6 : 0.2, z + 0.05], 0.025, 'steel', U); } quader(k0, -1.3, 1.3, 2.67, 2.77, -1.6, 1.6, 'paint', U);
    for (const x of [-0.55, 0.55]) { quader(k0, x - 0.12, x + 0.12, 0.2, 0.36, -1.45, 1.45, 'kalt', U); quader(k0, x - 0.12, x + 0.12, 2.42, 2.58, -1.45, 1.45, 'warm', U); for (let i = 0; i < 24; i++) quader(k0, x - 0.09, x + 0.09, 0.36, 2.42, -1.42 + i * 0.1225, -1.4 + i * 0.1225, 'steel', U); }
    for (const x of [-1.3, 1.2]) quader(k0, x, x + 0.1, 0, 0.12, -1.5, 1.5, 'steel', U); quader(yaw, 4.53, 4.67, NH + 0.02, NH + 0.1, -1.28, 1.28, 'steel', 'messung'); // Querträger im Dach, tragen Kühler und Messmasten
    // Wärmetauscher Getriebeöl/Wasser und Pumpe
    quader(kw, 1.75, 2.35, 0.78, 1.7, -1.5, -1.12, 'steel', U); for (let i = 0; i < 9; i++) quader(kw, 1.8 + i * 0.06, 1.82 + i * 0.06, 0.85, 1.63, -1.52, -1.1, 'dark', U); quader(kw, 1.68, 1.75, 0.69, 1.78, -1.54, -1.08, 'kalt', U); quader(kw, 2.35, 2.42, 0.69, 1.78, -1.54, -1.08, 'kalt', U);
    const warm = [[2.55, 1.5, -1.3], [2.75, 1.5, -1.3], [2.75, 3.6, -1.3], [5.08, 3.6, -1.3], [5.08, NH + 2.5, -1.3], [6.0, NH + 2.5, -1.3]], kalt = [[6.0, NH + 0.28, -1.0], [5.08, NH + 0.28, -1.0], [5.08, 3.4, -1.0], [5.08, 3.4, -1.55], [2.95, 3.4, -1.55], [2.95, 1.0, -1.55], [2.95, 1.0, -1.3], [2.42, 1.0, -1.3]];
    rohr(kw, [[2.42, 1.5, -1.3], ...warm.slice(1)], 0.055, 'warm', U); rohr(kw, kalt, 0.055, 'kalt', U); pfeile(kw, warm, 0.055, 0xff8a5a, 1.1); pfeile(kw, kalt, 0.055, 0x7ec8ff, 1.1);
    rohr(kw, [[4.7, 2.6, -0.98], [4.7, 2.6, -1.3], [4.7, 3.6, -1.3]], 0.045, 'warm', U); rohr(kw, [[3.7, 3.4, -1.55], [3.7, 2.7, -1.55], [3.7, 2.7, -0.98]], 0.045, 'kalt', U); // Mantel des Generators
    const o1 = [[0.95, 1.55, -1.02], [0.95, 1.55, -1.3], [1.68, 1.55, -1.3]], o2 = [[1.68, 0.95, -1.3], [1.5, 0.95, -1.3], [1.5, 1.3, -1.3], [0.6, 1.3, -1.3], [0.6, 1.55, -1.3], [0.6, 1.55, -1.02]]; rohr(kw, o1, 0.045, 'oel', U); rohr(kw, o2, 0.045, 'oel', U);
  }

  /* ---------- Windmessung und Gefahrenfeuer ---------- */
  const schalen = new T.Group();
  {
    const U = 'messung'; for (const [z, art] of [[-1.2, 0], [1.2, 1]]) { const g = new T.Group(); g.position.set(4.6, NH, z); yaw.add(g); zyl(g, 0.07, 0, 3, 0, 0, 'paint', U, 10, 0.05);
      if (!art) { zyl(g, 0.03, 3, 3.12, 0, 0, 'steel', U, 8); schalen.position.y = 3.14; g.add(schalen); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; stange(schalen, [0, 0, 0], [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32], 0.012, 'steel', U, 5); add(schalen, new T.SphereGeometry(0.07, 12, 8, 0, TAU, 0, Math.PI / 2).rotateZ(Math.PI / 2).rotateY(-a - Math.PI / 2), 'dark', U, Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36); }
        quader(g, -0.02, 0.5, 2.7, 2.73, -0.015, 0.015, 'steel', U); quader(g, 0.5, 0.9, 2.62, 2.9, -0.008, 0.008, 'red', U); }
      else { zyl(g, 0.12, 3, 3.08, 0, 0, 'paint', U); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; zyl(g, 0.015, 3.08, 3.38, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 'dark', U, 6); } zyl(g, 0.12, 3.38, 3.44, 0, 0, 'paint', U); } }
    for (const z of [-1.3, 1.3]) { zyl(yaw, 0.05, NH + 2.77, NH + 3.32, 7.6, z, 'paint', 'befeuerung', 8); lampe(yaw, 0.15, 7.6, NH + 3.45, z, 'dach'); }
  }

  /* =====================================================================
     Triebstrang, um 5° geneigt, Achse = x. Dreipunktlagerung: Hauptlager vorn, Getriebe hinten auf zwei Stützen.
     ===================================================================== */
  /* Zahnrad mit z Zähnen, Teilkreis r, Breite b. Zahn 0 zeigt auf Winkel 0. innen: Hohlrad mit Außenradius innen. */
  function zahnrad(z, r, b, achse = 'x', innen = 0, bohr = 0) {
    const m = 2 * r / z, pts = [], zahn = innen ? [[-0.32, 1.2], [-0.15, -0.95], [0.15, -0.95], [0.32, 1.2]] : [[-0.36, -1.2], [-0.16, 0.95], [0.16, 0.95], [0.36, -1.2]];
    for (let k = 0; k < z; k++) for (const [w, h] of zahn) { const a = (k + w) / z * TAU, q = r + h * m; pts.push(new T.Vector2(Math.cos(a) * q, Math.sin(a) * q)); }
    let s; if (innen) { s = new T.Shape(); s.absarc(0, 0, innen, 0, TAU); s.holes.push(new T.Path(pts)); } else { s = new T.Shape(pts); if (bohr) { const h = new T.Path(); h.absarc(0, 0, bohr, 0, TAU, true); s.holes.push(h); } }
    const g = new T.ExtrudeGeometry(s, { depth: b, bevelEnabled: false, curveSegments: 48 }); g.applyMatrix4(achse === 'x' ? new T.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0)) : new T.Matrix4().makeBasis(V3(1, 0, 0), V3(0, 0, -1), V3(0, 1, 0))); return g;
  }
  const tilt = new T.Group(); tilt.position.set(0.5, 2.2, 0); tilt.rotation.z = TH; yaw.add(tilt);
  const HX = -8.1, dreher = (y = 0) => { const g = new T.Group(); g.position.y = y; tilt.add(g); return g; }; // Nabenmitte auf der Wellenachse
  const FETT = [[-3.35, 1.74, -1.725], [-3.72, 1.74, -1.725], [-3.72, 1.74, -0.9]]; // Schmierleitung zum Hauptlager
  const langsam = dreher(), kaefig = dreher(), sonne1 = dreher(), sonne2 = dreher(), schnell = dreher(0.9), planeten = [];
  // Getriebestufen: Zähnezahlen selbst gewählt, sodass genau 1 : 121,5 herauskommt: (1 + 88/20) · (1 + 90/18) · 90/24
  const ST = [{ zs: 20, zp: 34, zr: 88, n: 4, m: 0.0268, x: -1.98, b: 0.5, auf: 1.36 }, { zs: 18, zp: 36, zr: 90, n: 3, m: 0.0216, x: -0.78, b: 0.36, auf: 1.1 }];
  const I1 = 5.4, I2 = 32.4, IG = 121.5;
  {
    const U = 'welle'; walze(langsam, 0.62, -5.7, -5.4, 0, 0, 'steel', U, 48); walze(langsam, 1.24, -5.7, -5.5, 0, 0, 'steel', U, 64); walze(langsam, 0.6, -5.4, -4.9, 0, 0, 'steel', U, 64); walze(langsam, 0.583, -4.9, -3.76, 0, 0, 'steel', U, 64); walze(langsam, 0.583, -3.76, -2.6, 0, 0, 'steel', U, 64, 0.5); walze(langsam, 0.72, -2.75, -2.42, 0, 0, 'steel', U, 48); // Hohlwelle mit Flanschen, Schrumpfscheibe
    langsam.add(reg(instRing(new T.CylinderGeometry(0.04, 0.04, 0.1, 6).rotateZ(Math.PI / 2), stoff('dark', U), 40, (k, p) => { const a = k / 40 * TAU; p.set(-5.46, Math.cos(a) * 1.12, Math.sin(a) * 1.12); }), U)); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; walze(langsam, 0.05, -2.42, -2.36, Math.cos(a) * 0.62, Math.sin(a) * 0.62, 'dark', U, 6); }
    /* Hauptlager: zweireihiges Pendelrollenlager. Querschnitt um die Lagermitte C: Der Außenring hat eine kugelige Laufbahn (Radius RK um C),
       darin wälzen zwei Reihen tonnenförmiger Rollen, schräg um AL angestellt. Jeder Punkt der Bahn: n = Richtung zur Rolle, t = entlang der Rolle. */
    const C = -4.4, RK = 0.905, AL = 10.5 * D, RA = 0.815, RR = 0.0875, HL = 0.117, NRO = 26, ca = Math.cos(AL), sa = Math.sin(AL);
    const bahn = (d, t, s) => [d * ca - t * sa, C + s * (d * sa + t * ca)], kontur = (t) => Math.sqrt(RK * RK - t * t) - (RK - RR); // Halbmesser der Rolle
    // Welle: Bund vor dem Lager, Sitz, Wellenmutter mit Nuten dahinter
    walze(langsam, 0.65, C - 0.5, C - 0.305, 0, 0, 'steel', U, 64); walze(langsam, 0.65, C + 0.305, C + 0.52, 0, 0, 'steel', U, 64); walze(langsam, 0.7, C + 0.52, C + 0.64, 0, 0, 'zahn2', U, 48); for (let k = 0; k < 8; k++) add(langsam, new T.BoxGeometry(0.125, 0.05, 0.11).translate(C + 0.58, 0.69, 0).rotateX(k / 8 * TAU), 'dark', U);
    for (const x of [C - 0.56, C + 0.5]) walze(langsam, 0.665, x, x + 0.045, 0, 0, 'dark', U, 64); // Dichtlippen laufen mit
    // Innenring mit zwei Laufbahnen und Mittelbord
    { const q = []; for (const s of [-1, 1]) { const l = []; for (let i = 0; i <= 8; i++) { const t = -0.121 + i / 8 * 0.242; l.push(bahn(RA - kontur(t), t, s)); } q.push(...(s < 0 ? l.reverse() : l)); if (s < 0) q.push([0.757, C - 0.011], [0.757, C + 0.011]); }
      const pr = [[0.585, C - 0.3], [0.716, C - 0.3], [0.716, C - 0.262], ...q, [0.716, C + 0.262], [0.716, C + 0.3], [0.585, C + 0.3]]; add(langsam, new T.LatheGeometry(pr.map(([a, b]) => new T.Vector2(a, b)), 96).rotateZ(-Math.PI / 2), 'zahn2', U); }
    // Außenring: kugelige Bahn, Schmiernut außen
    { const q = []; for (let i = 0; i <= 14; i++) { const x = 0.3 - i / 14 * 0.6; q.push([Math.sqrt(RK * RK - x * x), C + x]); } dreh(tilt, [[1.0, C - 0.3], [1.0, C - 0.03], [0.982, C - 0.03], [0.982, C + 0.03], [1.0, C + 0.03], [1.0, C + 0.3], ...q], uTrieb, 'zahn2', U, 96, 'ringrot'); }
    // Tonnenrollen und Messingkäfig
    { const pr = [[0, -HL], [0.03, -HL], [0.034, -HL + 0.006], [0.062, -HL + 0.006], [0.074, -HL + 0.004]]; for (let i = 0; i <= 10; i++) { const t = (HL - 0.007) * (i / 5 - 1); pr.push([kontur(t), t]); } pr.push([0.074, HL - 0.004], [0.062, HL - 0.006], [0.034, HL - 0.006], [0.03, HL], [0, HL]);
      const lage = (d, versatz) => (k, p, q) => { const s = k < NRO ? -1 : 1, a = (k + versatz + (s > 0 ? 0.5 : 0)) / NRO * TAU, ra = d * ca; p.set(C + s * d * sa, Math.cos(a) * ra, Math.sin(a) * ra); q.setFromEuler(new T.Euler(a, 0, -s * AL)); };
      kaefig.add(reg(instRing(new T.LatheGeometry(pr.map(([a, b]) => new T.Vector2(a, b)), 28).rotateZ(-Math.PI / 2), stoff('rolle', U), NRO * 2, lage(RA, 0)), U));
      kaefig.add(reg(instRing(new T.BoxGeometry(0.262, 0.052, 0.012), stoff('messing', U), NRO * 2, lage(RA + 0.018, 0.5)), U));
      for (const [x, b, r0, r1] of [[0, 0.024, 0.775, 0.852], [-0.289, 0.014, 0.762, 0.83], [0.289, 0.014, 0.762, 0.83]]) add(kaefig, new T.LatheGeometry([[r0, -b / 2], [r1, -b / 2], [r1, b / 2], [r0, b / 2], [r0, -b / 2]].map((v) => new T.Vector2(...v)), 96).rotateZ(-Math.PI / 2), 'messing', U, C + x, 0, 0); }
    // Gehäuse: Gussring mit Füßen, auf beiden Seiten ein verschraubter Deckel mit Labyrinth
    dreh(tilt, [[1.0, C - 0.33], [1.16, C - 0.33], [1.16, C + 0.33], [1.0, C + 0.33]], uTrieb, 'cast', U, 96);
    for (const s of [-1, 1]) { const q = [[0.672, 0.49], [0.76, 0.49], [0.76, 0.42], [1.13, 0.42], [1.13, 0.332], [0.99, 0.332], [0.99, 0.302], [0.93, 0.302], [0.93, 0.36], [0.672, 0.36]].map(([a, b]) => [a, C + s * b]); dreh(tilt, s < 0 ? q : q.reverse(), uTrieb, 'traeger', U, 96);
      for (let k = 0; k < 28; k++) { const a = (k + 0.5) / 28 * TAU; add(tilt, new T.CylinderGeometry(0.026, 0.026, 0.04, 6).rotateZ(Math.PI / 2), 'dark', U, C + s * 0.44, Math.cos(a) * 1.06, Math.sin(a) * 1.06, uTrieb); } }
    quader(tilt, C - 0.45, C + 0.45, -1.55, -1.27, -1.4, 1.4, 'cast', U, 0.03); for (const z of [-1, 1]) { quader(tilt, C - 0.32, C + 0.32, -1.27, -0.98, z < 0 ? -1.36 : 0.62, z < 0 ? -0.62 : 1.36, 'cast', U, 0.03); for (const x of [-0.19, 0.19]) { zyl(tilt, 0.075, -0.98, -0.96, C + x, z * 1.2, 'steel', U, 20); zyl(tilt, 0.055, -0.96, -0.89, C + x, z * 1.2, 'dark', U, 6); } }
    // Arretierung: zwei Bolzen im vorderen Deckel, davor die Löcher im Wellenflansch
    for (let k = 0; k < 12; k++) { const a = (k + 0.5) / 12 * TAU; walze(langsam, 0.062, -5.503, -5.497, Math.cos(a) * 0.9, Math.sin(a) * 0.9, 'dark', U, 20); }
    for (const w of [-140, 160]) { const y = Math.cos(w * D) * 0.9, z = Math.sin(w * D) * 0.9; walze(tilt, 0.085, C - 0.66, C - 0.42, y, z, 'gelb', U, 24); walze(tilt, 0.052, C - 0.86, C - 0.66, y, z, 'steel', U, 20); }
    // Fettschmierung: Pumpe auf dem Maschinenträger, Leitung zum Gehäuse
    quader(wange, -3.35, -3.05, 1.7, 1.78, -1.85, -1.6, 'dark', U); zyl(wange, 0.1, 1.78, 2.12, -3.2, -1.725, 'glas', U, 20); zyl(wange, 0.11, 2.12, 2.17, -3.2, -1.725, 'gelb', U, 20);
    rohr(wange, FETT, 0.022, 'gruen', U);
  }
  {
    const U = 'getriebe';
    dreh(tilt, [[1.36, -2.25], [1.45, -2.25], [1.45, -1.02], [1.36, -1.02]], uTrieb, 'steel', U, 72); dreh(tilt, [[0.76, -2.32], [1.45, -2.32], [1.45, -2.25], [0.76, -2.25]], uTrieb, 'steel', U, 72);
    dreh(tilt, [[1.1, -1.02], [1.2, -1.02], [1.2, -0.1], [1.1, -0.1]], uTrieb, 'steel', U, 72); dreh(tilt, [[1.12, -1.09], [1.52, -1.09], [1.52, -0.97], [1.12, -0.97]], uTrieb, 'dark', U, 72); dreh(tilt, [[1.36, -2.36], [1.52, -2.36], [1.52, -2.24], [1.36, -2.24]], uTrieb, 'dark', U, 72);
    quader(tilt, -0.08, 1.05, -0.9, 1.35, -0.92, 0.92, 'steel', U, 0.12, uTrieb);
    ST.forEach((s, i) => { const P = i ? sonne1 : langsam, S = i ? sonne2 : sonne1, rs = s.m * s.zs / 2, rp = s.m * s.zp / 2, rr = s.m * s.zr / 2, A = rs + rp; s.A = A;
      const ring = new T.Group(); tilt.add(ring); // Hohlrad steht fest, Zahnlücken passend zum ersten Planeten gedreht
      const u0 = 0, tp = Math.PI - (0.5 - u0) * TAU / s.zp, xx = -tp * s.zp / TAU; add(tilt, zahnrad(s.zr, rr, s.b, 'x', s.auf).rotateX(-(xx - 0.5) * TAU / s.zr), 'zahn2', U, s.x, 0, 0, uTrieb);
      walze(P, A + rp * 0.55, s.x - 0.13, s.x - 0.05, 0, 0, 'traeger', U, 48); add(P, annulus(rs + 0.05, A + rp * 0.55, s.x + s.b + 0.05, s.x + s.b + 0.12, 48).rotateZ(-Math.PI / 2), 'traeger', U); if (i) walze(P, 0.12, -1.42, s.x - 0.13, 0, 0, 'zahn', U, 24); else walze(P, 0.5, -2.42, s.x - 0.13, 0, 0, 'steel', U, 40);
      add(S, zahnrad(s.zs, rs, s.b + 0.02, 'x'), 'zahn', U, s.x - 0.01, 0, 0); walze(S, 0.12, s.x + s.b, i ? 0.95 : s.x + s.b + 0.2, 0, 0, 'zahn', U, 24);
      for (let k = 0; k < s.n; k++) { const a = k / s.n * TAU, g = new T.Group(); g.position.set(0, Math.cos(a) * A, Math.sin(a) * A); P.add(g); planeten.push({ g, s, a }); add(g, zahnrad(s.zp, rp, s.b, 'x', 0, rp * 0.45), 'zahn', U, s.x, 0, 0); walze(P, rp * 0.4, s.x - 0.05, s.x + s.b + 0.16, Math.cos(a) * A, Math.sin(a) * A, 'traeger', U, 24); } });
    add(sonne2, zahnrad(90, 0.7105, 0.34), 'zahn', U, 0.3, 0, 0); walze(sonne2, 0.2, 0.2, 0.74, 0, 0, 'zahn2', U, 28); add(schnell, zahnrad(24, 0.1895, 0.36), 'zahn', U, 0.29, 0, 0); walze(schnell, 0.1, 0.05, 1.05, 0, 0, 'zahn', U, 20); for (const x of [0.02, 0.86]) { walze(tilt, 0.2, x, x + 0.1, 0.9, 0, 'dark', U, 28); walze(tilt, 0.24, x, x + 0.1, 0, 0, 'dark', U, 28); }
    // Drehmomentstützen: Gussarme ruhen über Elastomerlager auf den Seitenwangen
    const aY = (1.76 - 2.2 + 1.625 * sT) / cT; for (const z of [-1, 1]) { quader(tilt, -2.0, -1.25, aY, aY + 0.48, z < 0 ? -1.85 : 1.38, z < 0 ? -1.38 : 1.85, 'cast', U, 0.05); const [px, py] = T2Y(-1.625, aY); quader(yaw, px - 0.32, px + 0.32, 1.7, py, z < 0 ? -1.85 : 1.55, z < 0 ? -1.55 : 1.85, 'dark', U); }
  }
  {
    const U = 'bremse'; walze(schnell, 0.11, 1.05, 2.42, 0, 0, 'steel', U, 24); walze(schnell, 0.6, 1.37, 1.44, 0, 0, 'steel', U, 56); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; walze(schnell, 0.045, 1.365, 1.445, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 'dark', U, 12); } // Bremsscheibe mit Bohrungen
    for (const x of [1.85, 2.13]) walze(schnell, 0.26, x, x + 0.1, 0, 0, 'gelb', U, 32); walze(schnell, 0.16, 1.95, 2.13, 0, 0, 'dark', U, 24); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; walze(schnell, 0.025, 1.82, 2.26, Math.cos(a) * 0.21, Math.sin(a) * 0.21, 'steel', U, 8); } // Kupplung
    quader(tilt, 1.24, 1.355, 1.18, 1.6, -0.2, 0.2, 'red', U); quader(tilt, 1.455, 1.57, 1.18, 1.6, -0.2, 0.2, 'red', U); quader(tilt, 1.24, 1.57, 1.53, 1.62, -0.2, 0.2, 'red', U); quader(tilt, 1.03, 1.24, 1.2, 1.33, -0.12, 0.12, 'steel', U);
  }
  const gen = new T.Group(); gen.position.set(3.7, 0.9, 0); tilt.add(gen); const laeufer = new T.Group(); gen.add(laeufer);
  {
    const U = 'generator'; dreh(gen, [[0.86, -1.2], [0.94, -1.2], [0.94, 1.2], [0.86, 1.2]], uGen, 'blech', U, 72); for (const x of [-1.2, 1.12]) dreh(gen, [[0.16, x], [0.94, x], [0.94, x + 0.08], [0.16, x + 0.08]], uGen, 'cast', U, 72);
    for (let k = 0; k < 28; k++) { const a = k / 28 * TAU; add(gen, new T.BoxGeometry(2.0, 0.1, 0.03).translate(0, 0.98, 0).rotateX(a), 'blech', U, 0, 0, 0, uGen); }
    dreh(gen, [[0.57, -0.75], [0.86, -0.75], [0.86, 0.75], [0.57, 0.75]], uGen, 'zahn2', U, 72); for (let k = 0; k < 54; k++) { const a = k / 54 * TAU; add(gen, new T.BoxGeometry(1.86, 0.1, 0.034).translate(0, 0.625, 0).rotateX(a), 'copper', U, 0, 0, 0, uGen); } // Ständer: Blechpaket mit Wicklung
    for (const s of [-1, 1]) add(gen, new T.TorusGeometry(0.66, 0.1, 12, 72).rotateY(Math.PI / 2), 'copper', U, s * 0.9, 0, 0, uGen);
    walze(laeufer, 0.53, -0.75, 0.75, 0, 0, 'zahn2', U, 60); for (let k = 0; k < 72; k++) { const a = k / 72 * TAU; add(laeufer, new T.BoxGeometry(1.72, 0.03, 0.024).translate(0, 0.535, 0).rotateX(a), 'copper', U); } for (const s of [-1, 1]) add(laeufer, new T.TorusGeometry(0.45, 0.075, 10, 60).rotateY(Math.PI / 2), 'copper', U, s * 0.84, 0, 0);
    walze(laeufer, 0.13, -1.3, 1.78, 0, 0, 'steel', U, 28); // Welle mit drei Schleifringen und Bürsten
    dreh(gen, [[0.36, 1.2], [0.42, 1.2], [0.42, 1.85], [0.36, 1.85]], uGen, 'cab', U, 40); dreh(gen, [[0.0, 1.8], [0.42, 1.8], [0.42, 1.85], [0.0, 1.85]], uGen, 'cab', U, 40);
    for (let k = 0; k < 3; k++) { const x = 1.34 + k * 0.15; walze(laeufer, 0.21, x, x + 0.08, 0, 0, 'ph' + k, U, 32); quader(gen, x + 0.005, x + 0.075, 0.21, 0.35, -0.04, 0.04, 'dark', U); }
    quader(gen, -1.0, 1.0, -1.35, -1.03, -0.8, 0.8, 'cast', U, 0.04); for (const lx of [-0.65, 0.65]) { const [px, py] = T2Y(3.7 + lx, -0.45); quader(yaw, px - 0.2, px + 0.2, 0.69, py - 0.06, -0.7, 0.7, 'cast', U); quader(yaw, px - 0.2, px + 0.2, py - 0.06, py + 0.01, -0.7, 0.7, 'dark', U); }
    quader(yaw, 4.55, 5.2, 3.62, 3.86, -0.62, 0.62, 'cab', U); // Klemmenkasten des Ständers
  }

  /* =====================================================================
     Rotor: Nabe, Pitchantriebe, Blätter
     ===================================================================== */
  const rotor = new T.Group(); rotor.position.set(HX, 0, 0); tilt.add(rotor);
  const pitchG = [], pitchR = [], blattG = blattNetz(T), blattB = blattG.attributes.position.array.slice(); let blattL = null;
  {
    const U = 'nabe', axes = [0, 1, 2].map((k) => V3(-Math.sin(4 * D), Math.cos(4 * D), 0).applyAxisAngle(V3(1, 0, 0), -k * TAU / 3)); // 4° Konus gegen den Wind
    const sp = []; for (let i = 0; i <= 28; i++) { const x = -3.05 + i / 28 * 5.47, r = x < 0.8 ? 2.85 * Math.sqrt(Math.max(0, 1 - ((x - 0.8) / 3.85) ** 2)) : 2.85; sp.push(new T.Vector2(Math.max(r, 0.001), x)); }
    const sg0 = new T.LatheGeometry(sp, 128).rotateZ(-Math.PI / 2).toNonIndexed(), P = sg0.attributes.position, keep = [], m = V3(), v = V3();
    for (let i = 0; i < P.count; i += 3) { m.set(0, 0, 0); for (let j = 0; j < 3; j++) m.add(v.fromBufferAttribute(P, i + j)); m.multiplyScalar(1 / 3); if (!axes.some((d) => { const t = m.dot(d); return t > 0 && m.clone().addScaledVector(d, -t).length() < 1.55; })) keep.push(i); }
    const sg = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = sg0.attributes[k], q = 3 * a.itemSize, arr = new Float32Array(keep.length * q); keep.forEach((i, n) => arr.set(a.array.subarray(i * a.itemSize, i * a.itemSize + q), n * q)); sg.setAttribute(k, new T.BufferAttribute(arr, a.itemSize)); }
    const spin = reg(new T.Mesh(sg, huelle(0xe6e7e3, 0, 1.68)), U, { shell: true }); spin.userData.schnitt = true; rotor.add(spin);
    add(rotor, new T.SphereGeometry(1.8, 48, 32), 'cast', U); walze(rotor, 1.25, 1.2, 2.4, 0, 0, 'cast', U, 64);
    for (let k = 0; k < 3; k++) {
      const a = k * TAU / 3 + Math.PI / 3, g = new T.Group(); g.rotation.x = a; rotor.add(g); quader(g, -2.37, -1.93, 0.62, 1.18, -0.24, 0.24, 'cab', U, 0.03); walze(g, 0.06, -1.93, -1.53, 0.9, 0, 'steel', U, 10); // Pitchschrank mit Batterien
      const arm = new T.Group(); arm.rotation.x = -k * TAU / 3; rotor.add(arm); const kon = new T.Group(); kon.rotation.z = 4 * D; arm.add(kon);
      zyl(kon, 1.5, 0.8, 1.75, 0, 0, 'cast', U, 64); zyl(kon, 1.52, 1.75, 1.84, 0, 0, 'steel', U, 64);
      // Pitchantrieb: Motor mit Getriebe hinten am Hals, Ritzel greift in den Zahnkranz des Blattlagers
      zyl(kon, 0.15, 1.35, 1.6, 1.78, 0, 'dark', U, 18); zyl(kon, 0.18, 1.6, 1.78, 1.78, 0, 'gelb', U, 18); quader(kon, 1.4, 1.95, 1.72, 1.79, -0.22, 0.22, 'cast', U);
      const rz = new T.Group(); rz.position.set(1.78, 0, 0); kon.add(rz); add(rz, zahnrad(16, 0.18, 0.16, 'y'), 'zahn', U, 0, 1.87, 0); pitchR.push(rz);
      const pg = new T.Group(); pg.position.y = 2.1; kon.add(pg); pitchG.push(pg); add(pg, zahnrad(142, 1.6, 0.2, 'y', 0, 1.2), 'zahn2', U, 0, -0.25, 0); zyl(pg, 1.5, -0.05, 0, 0, 0, 'steel', U, 64);
      const b = reg(new T.Mesh(blattG, blattL || (blattL = M.blade())), 'blatt'); pg.add(b);
    }
  }

  /* =====================================================================
     Blatt im Schnitt: ein zweites Blatt liegt auf der Lagerfläche. Oben (Druckseite) ist es zwischen 12 und 19 m geöffnet,
     bei 22 m durchgesägt. Bei Auswahl rückt der vordere Teil weg und gibt den Querschnitt frei.
     ===================================================================== */
  const bl = new T.Group(), blVorn = new T.Group(); world.add(blVorn);
  {
    const U = 'blattbau', R0 = 12, R1 = 19, E = 22, N = 16, bv = new T.Group(); world.add(bl); blVorn.add(bv); for (const g of [bl, bv]) { g.position.set(-38, 2.55, 36); g.rotation.z = -Math.PI / 2; }
    bl.add(reg(new T.Mesh(blattNetz(T, [R0, R1], 0, E), M.blade()), U)); bv.add(reg(new T.Mesh(blattNetz(T, null, E, BL), M.blade()), U));
    const netz = (p, pos, idx, k) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(p, g, k, U); };
    // Fläche zwischen zwei Kurven a(r), b(r) entlang des Blatts
    const band = (r0, r1, n, a, b, k) => { const pos = [], idx = []; for (let i = 0; i <= n; i++) { const r = r0 + (r1 - r0) * i / n; pos.push(...a(r), ...b(r)); if (i) { const j = i * 2; idx.push(j - 2, j - 1, j, j - 1, j + 1, j); } } netz(bl, pos, idx, k); };
    const W = (u) => Math.acos(1 - 2 * u), S = (u, e) => (r) => blattPunkt(r, W(u), e), DS = (u, e) => (r) => blattPunkt(r, TAU - W(u), e); // u = Lage auf der Profiltiefe, S Saugseite, DS Druckseite
    // Innenseiten der Schalen: Balsakern vorn und hinten, dazwischen der tragende Gurt aus Kohlefaser. Die Druckschale ist nur vor dem Querschnitt geschlossen.
    const G0 = 0.2, G1 = 0.42, D1 = 0.07, D2 = 0.13;
    const teile = (F, r0, u0, u1, n, e, k) => { for (let i = 0; i < n; i++) band(r0, E, N, F(u0 + (u1 - u0) * i / n, e), F(u0 + (u1 - u0) * (i + 1) / n, e), k); };
    for (const [F, r0] of [[S, R0 - 0.4], [DS, R1]]) { teile(F, r0, 0.03, G0, 5, D1, 'balsa'); teile(F, r0, G0, G1, 5, D2, 'carbon'); teile(F, r0, G1, 0.9, 9, D1, 'balsa'); for (const u of [G0, G1]) band(r0, E, N, F(u, D1), F(u, D2), 'carbon'); }
    // Gurt der Druckseite ragt als Streifen in die Öffnung hinein
    teile(DS, 16, G0, G1, 5, 0.02, 'carbon'); teile(DS, 16, G0, G1, 5, D2, 'carbon'); for (const u of [G0, G1]) band(16, E, N, DS(u, 0.02), DS(u, D2), 'carbon'); netz(bl, [...DS(G0, 0.02)(16), ...DS(G1, 0.02)(16), ...DS(G0, D2)(16), ...DS(G1, D2)(16)], [0, 1, 2, 1, 3, 2], 'carbon');
    // zwei Stege zwischen den Gurten, je mit Dicke
    const STEG = [0.23, 0.375], SB = 0.016, hoch = (u) => (r) => { const a = S(u, D2)(r), b = DS(u, D2)(r), f = 0.3 + 0.7 * Math.min(1, Math.max(0, (r - 12.5) / 3)); return a.map((v, i) => v + (b[i] - v) * f); };
    for (const u of STEG) { for (const d of [0, SB]) band(R0 - 0.4, E, 24, S(u + d, D2), hoch(u + d), 'steg'); band(R0 - 0.4, E, 24, hoch(u), hoch(u + SB), 'steg'); }
    // Schnittkanten der Öffnung: Sandwich aus Glasfaser und Balsa
    for (const k of [33, 50]) { const ph = k / 56 * TAU; band(R0, R1, N, (r) => blattPunkt(r, ph, 0), (r) => blattPunkt(r, ph, D1), 'balsa'); }
    for (const r of [R0, R1]) for (let k = 33; k < 50; k++) { const q = (i, e) => blattPunkt(r, i / 56 * TAU, e); netz(bl, [...q(k, 0), ...q(k + 1, 0), ...q(k, D1), ...q(k + 1, D1)], [0, 1, 2, 1, 3, 2], 'balsa'); }
    // Querschnitt an der Sägestelle, auf beiden Seiten: Glasfaserhaut, Balsakern, Gurte, Stege. An Vorder- und Hinterkante laufen die Schalen zusammen.
    for (const [p, r] of [[bl, E + 0.004], [bv, E - 0.004]]) {
      const dick = (u) => Math.hypot(...S(u, 0)(r).map((v, i) => v - DS(u, 0)(r)[i])), ring = (F, u0, u1, n, e0, e1, k) => { const pos = [], idx = []; for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, m = dick(u) * 0.5; pos.push(...F(u, Math.min(e0, m))(r), ...F(u, Math.min(e1, m))(r)); if (i) { const j = i * 2; idx.push(j - 2, j - 1, j, j - 1, j + 1, j); } } netz(p, pos, idx, k); };
      for (const F of [S, DS]) { ring(F, 0, 1, 60, 0, 0.018, 'gfk'); ring(F, 0.001, G0, 24, 0.018, 0.055, 'balsa'); ring(F, G1, 0.99, 24, 0.018, 0.055, 'balsa'); ring(F, 0.001, G0, 24, 0.055, D1, 'gfk'); ring(F, G1, 0.99, 24, 0.055, D1, 'gfk'); ring(F, G0, G1, 12, 0.018, D2, 'carbon'); }
      for (const u of STEG) netz(p, [...S(u, D2)(r), ...S(u + SB, D2)(r), ...DS(u, D2)(r), ...DS(u + SB, D2)(r)], [0, 1, 2, 1, 3, 2], 'steg');
    }
    // Blitzableiter: Kupferseil am hinteren Steg, Rezeptoren an der Schale
    { const q = []; for (let r = R0 - 0.4; r <= E + 0.3; r += 1.09) q.push(V3(...S(0.44, 0.13)(r))); add(bl, new T.TubeGeometry(new T.CatmullRomCurve3(q), 40, 0.035, 8), 'copper', U); }
    for (const r of [36, 52, 66, 78.4]) { const [x, y, z] = blattPunkt(r, TAU - W(0.35)); add(bv, new T.CylinderGeometry(0.07, 0.07, 0.03, 16).rotateZ(Math.PI / 2), 'copper', U, x - 0.012, y, z); }
    add(bl, annulus(1.38, 1.5, -0.02, 0.0, 64), 'steel', U); bl.add(reg(instRing(new T.CylinderGeometry(0.03, 0.03, 0.16, 8), stoff('steel', U), 60, (k, p) => { const a = k / 60 * TAU; p.set(Math.cos(a) * 1.44, -0.1, Math.sin(a) * 1.44); }), U));
    // Lagerböcke
    for (const [r, g] of [[0.8, world], [20.4, world], [50, blVorn]]) { let u = 9; for (let k = 0; k <= 56; k++) u = Math.min(u, 2.55 - blattPunkt(r, k / 56 * TAU)[0]); const x = -38 + r; quader(g, x - 0.45, x + 0.45, u - 0.25, u, 34.6, 37.4, 'blech', U); for (const z of [34.7, 37.1]) quader(g, x - 0.35, x + 0.35, 0.12, u - 0.25, z, z + 0.2, 'gelb', U); quader(g, x - 0.8, x + 0.8, 0, 0.12, 34.2, 37.8, 'beton', U); }
  }

  /* =====================================================================
     Stromweg: Ständer direkt zum Trafo, Läufer über den Umrichter, dann mit Mittelspannung durch den Turm
     ===================================================================== */
  const strom = { netz: [], laeufer: [], ms: [], erde: [] };
  const streifen = (p, g, k, ziel, L) => { /* Fließstreifen in Phasenfarbe, dicht auf dem Kabel */ const u = flow(g, 1, PHC[k], p, 1 / L, { deck: true, soft: true, amp: 0.95 }); u.off = k / 3; ziel.push(u); Object.assign(p.children[p.children.length - 1].material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); };
  /* Kabelweg mit echten Bögen. Punkte [x, y, z, { R Biegeradius, w Richtung der Kabelreihe, q Abstand der Phasen, f 0 nebeneinander … 1 im Dreieck }].
     Die Reihe wandert ohne Verdrehen durch jeden Bogen, dadurch bleiben alle Phasen gleich weit auseinander und kreuzen sich nie. w, q und f ändern sich nur auf der Geraden vor dem Punkt. */
  function strang(wp, w0, q = 0.1, f = 0) {
    const P = wp.map((v) => V3(v[0], v[1], v[2])), S = [], W = V3(...w0).normalize(), bogen = []; let a = P[0].clone(), l = 0, d = P[1].clone().sub(P[0]).normalize();
    const setz = (p, t) => S.push({ p: p.clone(), T: t.clone(), W: W.clone(), N: t.clone().cross(W), l, q, f }); setz(a, d);
    for (let i = 1; i < P.length; i++) {
      const o = wp[i][3] || {}, d2 = i < P.length - 1 ? P[i + 1].clone().sub(P[i]).normalize() : null, phi = d2 ? d.angleTo(d2) : 0, R = o.R || 0.3, e = P[i].clone().addScaledVector(d, -R * Math.tan(phi / 2)), len = e.clone().sub(a).dot(d);
      let dw = 0; if (o.w) { const z = V3(...o.w); z.addScaledVector(d, -z.dot(d)).normalize(); dw = Math.atan2(W.clone().cross(z).dot(d), W.dot(z)); }
      if (len > 1e-4) { const neu = o.w || o.q || o.f !== undefined, n = neu ? Math.ceil(len / 0.12) : 1, W0 = W.clone(), q0 = q, f0 = f, l0 = l, s0 = a.clone(); for (let j = 1; j <= n; j++) { const t = j / n, g = t * t * (3 - 2 * t); W.copy(W0).applyAxisAngle(d, dw * g); q = q0 + ((o.q ?? q0) - q0) * g; f = f0 + ((o.f ?? f0) - f0) * g; l = l0 + len * t; setz(s0.clone().addScaledVector(d, len * t), d); } }
      if (d2 && phi > 1e-3) { const ax = d.clone().cross(d2).normalize(), n = Math.max(3, Math.ceil(phi / (7 * D))), v = d.clone().cross(ax).multiplyScalar(R), c = e.clone().sub(v), W0 = W.clone(), l0 = l; for (let j = 1; j <= n; j++) { const w = phi * j / n; W.copy(W0).applyAxisAngle(ax, w); l = l0 + R * w; setz(c.clone().add(v.clone().applyAxisAngle(ax, w)), d.clone().applyAxisAngle(ax, w)); } bogen.push([l0, l]); a = S[S.length - 1].p.clone(); } else a = e;
      if (d2) d = d2;
    }
    return { S, L: l, bogen };
  }
  const bei = ({ S }, l) => { let i = 1; while (i < S.length - 1 && S[i].l < l) i++; const a = S[i - 1], b = S[i], t = Math.min(1, Math.max(0, (l - a.l) / (b.l - a.l || 1))), v = (n) => a[n].clone().lerp(b[n], t); return { p: v('p'), T: v('T').normalize(), W: v('W').normalize(), N: v('N').normalize(), l, q: a.q + (b.q - a.q) * t, f: a.f + (b.f - a.f) * t }; };
  const teil = (w, l0, l1) => [bei(w, l0), ...w.S.filter((m) => m.l > l0 + 1e-3 && m.l < l1 - 1e-3), bei(w, l1)];
  const DREI = [[-0.866, -0.5], [0, 1], [0.866, -0.5]].map((v) => v.map((x) => x * 0.056)), phase = (k) => (m) => [(k - 1) * m.q * (1 - m.f) + DREI[k][0] * m.f, DREI[k][1] * m.f];
  // Schlauch um den Weg, um (a, b) aus der Mitte versetzt. uv.x = Meter ab Anfang der Leitung
  const schlauch = (S, ab, r, seg, l0 = 0) => { const pos = [], nor = [], uv = [], idx = []; S.forEach((m, i) => { const [a, b] = ab(m), c = m.p.clone().addScaledVector(m.W, a).addScaledVector(m.N, b); for (let j = 0; j <= seg; j++) { const w = j / seg * TAU, n = m.W.clone().multiplyScalar(Math.cos(w)).addScaledVector(m.N, Math.sin(w)); pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); nor.push(n.x, n.y, n.z); uv.push(m.l + l0, j / seg); if (i && j) { const q = i * (seg + 1) + j, u = q - seg - 1; idx.push(u - 1, u, q - 1, u, q, q - 1); } } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; };
  // Rechteckprofil entlang des Wegs, Querschnitt a0..a1 (in der Reihe) mal b0..b1 (quer dazu)
  const profil = (p, S, a0, a1, b0, b1, k, part) => { const pos = [], idx = [], E = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]; S.forEach((m, i) => { const e = E.map(([a, b]) => m.p.clone().addScaledVector(m.W, a).addScaledVector(m.N, b)); for (let j = 0; j < 4; j++) pos.push(...e[j].toArray(), ...e[(j + 1) % 4].toArray()); if (i) for (let j = 0; j < 4; j++) { const q = i * 8 + j * 2, u = q - 8; idx.push(u, u + 1, q, u + 1, q + 1, q); } });
    for (const [o, w] of [[0, 1], [(S.length - 1) * 8, 0]]) { const n = pos.length / 3; for (let j = 0; j < 4; j++) pos.push(...pos.slice((o + j * 2) * 3, (o + j * 2) * 3 + 3)); idx.push(...(w ? [n, n + 2, n + 1, n, n + 3, n + 2] : [n, n + 1, n + 2, n, n + 2, n + 3])); }
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); add(p, g, k, part); };
  // Quader oder anderes Teil quer auf den Weg gesetzt (x = Reihe, y = quer, z = Laufrichtung)
  const setzen = (p, w, l, g, k, part) => { const m = bei(w, l); g.applyMatrix4(new T.Matrix4().makeBasis(m.W, m.N, m.T).setPosition(m.p)); add(p, g, k, part); }, klotz = (p, w, l, a0, a1, b0, b1, t, k, part) => setzen(p, w, l, new T.BoxGeometry(a1 - a0, b1 - b0, t).translate((a0 + a1) / 2, (b0 + b1) / 2, 0), k, part);
  const LAGE1 = [[0, 0]], LAGE2 = [[-0.021, 0], [0.021, 0]], LAGE6 = [-0.046, 0, 0.046].flatMap((a) => [[a, -0.022], [a, 0.022]]); // parallele Kabel je Phase
  const leitung = (p, w, k, r, dl, part, ziel, { L = 0.6, l0 = 0, ph = phase(k), band = [] } = {}) => { const g = dl.map(([a, b]) => (m) => { const o = ph(m); return [o[0] + a, o[1] + b]; });
    for (const q of g) { add(p, schlauch(w.S, q, r, 9), 'mantel', part); for (const l of band) add(p, schlauch([bei(w, l - 0.035), bei(w, l + 0.035)], q, r + 0.003, 12), 'ph' + k, part); } // Farbmanschette der Phase
    streifen(p, T.mergeGeometries(g.map((q) => schlauch(w.S, q, r + 0.003, 9, l0))), k, ziel, L); };
  // Kabelleiter: zwei Holme und Sprossen auf der Seite s der Kabel, h = Abstand der Sprossen von der Kabelmitte
  const leiter = (p, w, l0, l1, b, h, s, part, stufe = 0.25) => { const S = teil(w, l0, l1), o = (x) => s * x; for (const e of [-1, 1]) profil(p, S, Math.min(e * b, e * (b - 0.012)), Math.max(e * b, e * (b - 0.012)), Math.min(o(h - 0.035), o(h + 0.035)), Math.max(o(h - 0.035), o(h + 0.035)), 'steel', part);
    const n = Math.max(1, Math.round((l1 - l0) / stufe)); for (let i = 0; i < n; i++) klotz(p, w, l0 + (i + 0.5) / n * (l1 - l0), -b + 0.006, b - 0.006, Math.min(o(h), o(h + 0.018)), Math.max(o(h), o(h + 0.018)), 0.03, 'steel', part); };
  // Schelle über alle Kabel, mit zwei Schrauben. Unterteil auf der Seite s
  const schelle = (p, w, l, b, r, s, part) => { klotz(p, w, l, -b, b, -r - 0.012, r + 0.012, 0.05, 'schelle', part); for (const e of [-1, 1]) setzen(p, w, l, new T.CylinderGeometry(0.009, 0.009, 0.016, 6).translate(e * (b - 0.016), -s * (r + 0.018), 0), 'dark', part); };
  // Abstandhalter der frei hängenden Kabel: Scheibe mit drei Durchlässen
  const stern = (p, w, l, r, part) => { const s = new T.Shape(); s.absarc(0, 0, 0.118, 0, TAU); for (const [a, b] of DREI) { const h = new T.Path(); h.absarc(a, b, r + 0.001, 0, TAU, true); s.holes.push(h); } setzen(p, w, l, new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -0.025), 'schelle', part); };
  const kabel = (p, pts, r, k, part, ziel, L, tief) => { const w = weg(pts, Math.max(0.12, r * 3)); add(p, new T.TubeGeometry(w, pts.length * 14, r, 7), 'seil', part); const u = flow(w, r * 1.25, PHC[k], p, Math.max(1, w.getLength() / L), { deck: true, amp: 0.95 }); u.off = k / 3; ziel.push(u); const m = p.children[p.children.length - 1]; m.material.depthTest = false; m.renderOrder = 8; m.visible = false; return m; }; // Erdkabel, scheinen durch den Boden
  /* Leitungsschilder wie in der Anlage: Medium und Pfeil in Fließrichtung (beide: Doppelpfeil, Richtung wechselt), von beiden Seiten lesbar.
     o = Mitte, d = Fließrichtung, n = Blickseite, b = Breite in Metern */
  const TAFEL = { warm: '#a3352a', kalt: '#1f5796', oel: '#6b4a22', strom: '#17191d', fett: '#2f6b45' };
  const tafel = (p, part, text, o, d, n, farbe, b = 0.62, beide = false) => {
    const F = '600 60px Geist, system-ui, sans-serif', h = 104, N = V3(...n).normalize();
    const seite = (vorn) => { const q = document.createElement('canvas'); q.width = 512; q.height = h; const g = q.getContext('2d'), nn = N.clone().multiplyScalar(vorn), X = UP.clone().cross(nn).normalize(), Y = nn.clone().cross(X), dv = V3(...d), dx = dv.dot(X), dy = dv.dot(Y);
      g.fillStyle = TAFEL[farbe]; g.fillRect(0, 0, 512, h); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5; g.strokeRect(5, 5, 502, h - 10); g.fillStyle = '#fff'; g.font = F; g.textBaseline = 'middle'; g.textAlign = 'center';
      const links = Math.abs(dx) > Math.abs(dy) && dx < 0, ax = links ? 52 : 460; g.fillText(text, links ? 290 : 222, h / 2 + 3, 380);
      g.save(); g.translate(ax, h / 2); g.rotate(Math.atan2(-dy, dx)); g.fillRect(beide ? -10 : -30, -7, beide ? 20 : 34, 14); for (const q of beide ? [1, -1] : [1]) { g.beginPath(); g.moveTo(q * (beide ? 6 : 0), -24); g.lineTo(q * 32, 0); g.lineTo(q * (beide ? 6 : 0), 24); g.fill(); } g.restore();
      const t = new T.CanvasTexture(q); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = reg(new T.Mesh(new T.PlaneGeometry(b, b * h / 512), new T.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 })), part);
      m.material.userData.lampMat = true; m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, nn)); m.position.set(...o).addScaledVector(nn, 0.004); m.userData.noShadow = true; p.add(m); };
    seite(1); seite(-1);
  };
  { const K = 'kuehlung', V = [0, 0, -1];
    tafel(kw, K, 'Kühlwasser warm', [3.92, 3.6, -1.385], [1, 0, 0], V, 'warm'); tafel(kw, K, 'Kühlwasser warm', [5.08, NH + 1.52, -1.385], [0, 1, 0], V, 'warm');
    tafel(kw, K, 'Kühlwasser kalt', [4.05, 3.4, -1.635], [-1, 0, 0], V, 'kalt'); tafel(kw, K, 'Kühlwasser kalt', [2.95, 2.35, -1.635], [0, -1, 0], V, 'kalt', 0.5);
    tafel(kw, K, 'vom Generator', [4.7, 3.0, -1.375], [0, 1, 0], V, 'warm', 0.42); tafel(kw, K, 'zum Generator', [3.7, 3.0, -1.625], [0, -1, 0], V, 'kalt', 0.42);
    tafel(kw, K, 'Öl heiß', [1.3, 1.64, -1.34], [1, 0, 0], [0, 0.8, -0.6], 'oel', 0.36); tafel(kw, K, 'Öl gekühlt', [1.02, 1.36, -1.36], [-1, 0, 0], [0, 0.7, -0.7], 'oel', 0.4);
    tafel(wange, 'welle', 'Schmierfett', [-3.55, 1.8, -1.765], [-1, 0, 0], [0, 0.7, -0.7], 'fett', 0.3);
    tafel(yaw, 'generator', 'Drehstrom 750 V', [5.75, 3.74, -0.612], [1, 0, 0], V, 'strom', 0.5); tafel(yaw, 'umrichter', 'Läuferstrom', [5.05, 3.2, 1.362], [-1, 0, 0], [0, 0.3, -1], 'strom', 0.42, true);
    tafel(yaw, 'umrichter', 'Umrichter / Trafo', [6.1, 3.2, 1.95], [1, 0, 0], [0, 0, 1], 'strom', 0.62, true); tafel(yaw, 'trafo', 'Mittelspannung', [4.2, 0.85, 0.705], [-1, 0, 0], V, 'strom', 0.62); tafel(yaw, 'trafo', 'Mittelspannung', [1.45, 0.86, -0.148], [-1, 0, 0], V, 'strom', 0.5);
    for (const y of [13, 34, 60, 110, 140]) tafel(world, 'turminnen', 'Mittelspannung', [1.08, y, 0.1], [0, -1, 0], [-1, 0, 0], 'strom', 0.62);
  }
  const erdkabel = [], RL = 0.019, RM = 0.026; // Halbmesser der 750-V- und der Mittelspannungskabel
  { // Ständer → Trafo, 750 V: sechs Kabel je Phase vom Klemmenkasten auf die Durchführungen
    const U = 'generator'; for (let k = 0; k < 3; k++) {
      const z = (k - 1) * 0.5, w = strang([[5.2, 3.74, z], [6.55, 3.74, z, { R: 0.38 }], [6.55, 3.03, z]], [0, 0, 1]);
      leitung(yaw, w, k, RL, LAGE6, U, strom.netz, { ph: () => [0, 0], band: [0.14, w.L - 0.14] });
      leiter(yaw, w, 0.0, w.bogen[0][0] - 0.02, 0.1, 0.062, -1, U, 0.2); schelle(yaw, w, 0.3, 0.085, 0.042, -1, U); schelle(yaw, w, w.bogen[0][0] - 0.12, 0.085, 0.042, -1, U); schelle(yaw, w, w.bogen[0][1] + 0.1, 0.085, 0.042, -1, U);
      stange(yaw, [5.2, 3.5, z - 0.09], [5.85, 3.66, z - 0.09], 0.012, 'steel', U); stange(yaw, [5.2, 3.5, z + 0.09], [5.85, 3.66, z + 0.09], 0.012, 'steel', U); quader(yaw, 5.18, 5.2, 3.45, 3.64, z - 0.11, z + 0.11, 'steel', U);
      for (const [a, b] of LAGE6) { setzen(yaw, w, 0.03, new T.CylinderGeometry(0.0225, 0.0225, 0.06, 6).rotateX(Math.PI / 2).translate(a, b, 0), 'messing', U); setzen(yaw, w, w.L + 0.01, new T.CylinderGeometry(0.014, 0.014, 0.08, 10).rotateX(Math.PI / 2).translate(a, b, 0), 'zahn', U); } // Verschraubungen und Kabelschuhe
      quader(yaw, 6.49, 6.61, 2.95, 2.985, z - 0.075, z + 0.075, 'copper', 'trafo'); // Anschlussfahne
    }
  }
  { // Läufer → Umrichter → Trafo, zwei Kabel je Phase
    const U = 'umrichter', G = 'generator', kr = (y0, z) => [5.79, y0, z];
    quader(yaw, 5.5, 6.08, 2.08, 2.42, 0.37, 0.66, 'cab', G, 0.015); quader(yaw, 5.56, 6.02, 2.13, 2.37, 0.66, 0.668, 'weiss', G); quader(yaw, 5.73, 5.85, 0.69, 2.08, 0.46, 0.56, 'steel', G); quader(yaw, 5.66, 5.92, 0.69, 0.71, 0.4, 0.62, 'steel', G); // Klemmenkasten der Schleifringe auf eigenem Ständer
    for (let k = 0; k < 3; k++) { const x = 1.38 + k * 0.15, q = []; for (let i = 0; i <= 8; i++) { const a = (6 + i / 8 * 129) * D; q.push(V3(...T2Y(3.7 + x, 0.9 + Math.cos(a) * 0.325), Math.sin(a) * 0.325)); } q.push(V3(...T2Y(3.7 + x, 0.9 - 0.33), 0.39)); add(yaw, new T.TubeGeometry(new T.CatmullRomCurve3(q), 40, 0.014, 8), 'ph' + k, G); } // von den Bürsten zum Klemmenkasten
    const w1 = strang([[...kr(2.25, 0.668)], [...kr(2.25, 0.97), { R: 0.22 }], [...kr(3.2, 0.97), { R: 0.22 }], [...kr(3.2, 1.5), { R: 0.3 }], [4.5, 3.2, 1.5, { R: 0.22 }], [4.5, 2.89, 1.5]], [1, 0, 0], 0.085);
    const w2 = strang([[3.7, 2.89, 1.8], [3.7, 3.2, 1.8, { R: 0.22 }], [7.2, 3.2, 1.8, { R: 0.3 }], [7.2, 3.2, 1.22], [7.2, 3.2, 0.7, { R: 0.22, q: 0.16 }], [7.2, 2.84, 0.7]], [0, 0, 1], 0.085);
    for (let k = 0; k < 3; k++) { leitung(yaw, w1, k, RL, LAGE2, U, strom.laeufer, { L: 0.5, band: [0.12, w1.L - 0.1] }); leitung(yaw, w2, k, RL, LAGE2, U, strom.laeufer, { L: 0.5, l0: 0.1, band: [0.1, w2.L - 0.1] }); }
    for (const [w, s, l0, l1, sch] of [[w1, 1, w1.bogen[2][1], w1.bogen[3][0], [0.5, 1.05, w1.bogen[1][1] + 0.02, w1.bogen[2][1] + 0.25, w1.bogen[3][0] - 0.12]], [w2, 1, w2.bogen[0][1], w2.bogen[1][1] + 0.26, [w2.bogen[0][1] + 0.12, 1.4, 2.1, 2.8, w2.bogen[1][0] - 0.08, w2.bogen[1][1] + 0.1, w2.bogen[2][0] - 0.05]]]) { const y = Math.sign(bei(w, l0 + 0.1).N.y); leiter(yaw, w, l0 + 0.02, l1 - 0.02, 0.145, RL + 0.012, -y * s, U); for (const l of sch) schelle(yaw, w, l, l > w2.bogen[1][1] + 0.4 && w === w2 ? 0.2 : 0.142, RL, -y * s, U); }
    for (const [x, z] of [[5.3, 1.5], [4.85, 1.5], [4.1, 1.8], [4.7, 1.8], [5.4, 1.8]]) for (const e of [-0.127, 0.127]) quader(yaw, x - 0.02, x + 0.02, 2.89, 3.15, z + e - 0.01, z + e + 0.01, 'steel', U); // Füße der Kabelleitern auf den Schränken
    for (const x of [6.45, 7.1]) { quader(yaw, x - 0.02, x + 0.02, 0.69, 3.13, 1.9, 1.94, 'steel', U); quader(yaw, x - 0.02, x + 0.02, 3.1, 3.13, 1.64, 1.94, 'steel', U); }
    for (const [w, l] of [[w1, 0.02], [w1, w1.L - 0.02], [w2, 0.02]]) for (let k = 0; k < 3; k++) for (const [a] of LAGE2) setzen(yaw, w, l, new T.CylinderGeometry(0.0225, 0.0225, 0.05, 6).rotateX(Math.PI / 2).translate((k - 1) * bei(w, l).q + a, 0, 0), 'messing', U);
    for (let k = 0; k < 3; k++) { const x = 7.2 + (bei(w2, w2.L).W.x) * (k - 1) * 0.16; zyl(yaw, 0.032, 2.59, 2.78, x, 0.7, 'cab', 'trafo', 14); for (const y of [2.63, 2.7]) zyl(yaw, 0.055, y, y + 0.02, x, 0.7, 'cab', 'trafo', 18); quader(yaw, x - 0.045, x + 0.045, 2.78, 2.8, 0.66, 0.74, 'copper', 'trafo'); for (const [a] of LAGE2) zyl(yaw, 0.013, 2.8, 2.86, x + a, 0.7, 'zahn', 'trafo', 10); }
  }
  /* Mittelspannung: Winkelstecker am Trafo, Kabelleiter am Boden, über einen Umlenkbogen mit 60 cm Radius genau in die Drehachse der Gondel.
     Im Turm hängen die drei Kabel frei im Dreieck und können sich verdrehen, bilden eine Schlaufe und laufen dann an der Kabelleiter nach unten. */
  const HK = -8.2, W1 = V3(Math.cos(118 * D), 0, Math.sin(118 * D)).toArray();
  {
    const U = 'trafo', z0 = 0.85, w = strang([[6.12, 1.3, z0], [6.12, 0.85, z0, { R: 0.27, q: 0.085 }], [2.6, 0.85, z0, { R: 0.425 }], [2.6, 0.85, 0, { R: 0.425 }], [0, 0.85, 0, { R: 0.6 }], [0, -1.7, 0, { f: 1 }], [0, HK, 0, { w: W1 }]], [0, 0, 1], 0.12), [b1, b2, b3, b4] = w.bogen;
    for (let k = 0; k < 3; k++) { leitung(yaw, w, k, RM, LAGE1, U, strom.ms, { L: 1.1, band: [0.12, b1[1] + 0.3, b4[0] - 0.62] });
      const z = z0 + (k - 1) * 0.12; walze(yaw, 0.034, 6.12, 6.3, 1.4, z, 'cab', U, 16); walze(yaw, 0.05, 6.2, 6.3, 1.4, z, 'cab', U, 16); walze(yaw, 0.04, 6.04, 6.2, 1.4, z, 'blech', U, 16); zyl(yaw, 0.03, 1.22, 1.4, 6.12, z, 'blech', U, 16, 0.042); walze(yaw, 0.026, 6.02, 6.04, 1.4, z, 'gelb', U, 12); } // Winkelstecker
    leiter(yaw, w, b1[1] + 0.02, b4[0] - 0.02, 0.135, RM + 0.004, -1, U); for (let l = b1[1] + 0.1; l < b4[0] - 0.05; l += 0.52) if (![b2, b3].some(([a, b]) => l > a - 0.02 && l < b + 0.02)) schelle(yaw, w, l, 0.12, RM, -1, U); for (const b of [b2, b3]) schelle(yaw, w, (b[0] + b[1]) / 2, 0.12, RM, -1, U);
    for (const l of [b1[1] + 0.2, b2[0] - 0.9, b2[0] - 0.05, b3[1] + 0.15]) { const m = bei(w, l); for (const e of [-0.128, 0.128]) { const o = m.p.clone().addScaledVector(m.W, e); quader(yaw, o.x - 0.015, o.x + 0.015, 0.69, 0.79, o.z - 0.006, o.z + 0.006, 'steel', U); } } for (const e of [-0.128, 0.128]) quader(yaw, 0.95, 0.98, 0.65, 0.79, e - 0.006, e + 0.006, 'steel', U);
    // Umlenkbogen: gebogenes Blech mit Rändern, darüber drei Schellen, auf dem Maschinenträger verschraubt
    const B = teil(w, b4[0], b4[1] + 0.12); profil(yaw, B, -0.14, 0.14, -RM - 0.02, -RM - 0.003, 'steel', U); for (const e of [-1, 1]) profil(yaw, B, e > 0 ? 0.14 : -0.155, e > 0 ? 0.155 : -0.14, -0.1, -0.012, 'gelb', U);
    for (const t of [0.12, 0.5, 0.88]) schelle(yaw, w, b4[0] + (b4[1] - b4[0]) * t, 0.13, RM, -1, U);
    for (const e of [-1, 1]) { quader(yaw, 0.56, 1.2, 0.65, 0.68, e * 0.19 - 0.04, e * 0.19 + 0.04, 'gelb', U); quader(yaw, 0.56, 0.68, 0.66, 0.82, e * 0.162 - 0.007, e * 0.162 + 0.007, 'gelb', U); for (const x of [1.0, 1.12]) zyl(yaw, 0.02, 0.68, 0.7, x, e * 0.19, 'dark', U, 6); }
    // Zugentlastung unter dem Bogen trägt das Gewicht der hängenden Kabel
    { const l = b4[1] + 0.28; klotz(yaw, w, l, -0.155, 0.155, -0.055, 0.055, 0.12, 'schelle', U); for (const e of [-1, 1]) { stange(yaw, [0.03, 0.2, e * 0.147], [0.03, -0.12, e * 0.147], 0.01, 'steel', U, 8); for (const x of [-0.06, 0.06]) setzen(yaw, w, l, new T.CylinderGeometry(0.01, 0.01, 0.13, 6).translate(e * 0.043, 0, x * 0.6), 'dark', U); } }
    for (let l = b4[1] + 2.1; l < w.L - 0.3; l += 1.25) if (Math.abs(bei(w, l).p.y + 5.07) > 0.25) stern(yaw, w, l, RM, U);
    // Im Turm: Schlaufe, zurück nach oben, über den zweiten Bogen auf die Kabelleiter
    const X = 1.13, Z = 0.1, PX = 0.75, PZ = 1.1, Q = Math.hypot(PX, PZ), R1 = Q / 2, dx = X - PX, dz = Z - PZ, R2 = Math.hypot(dx, dz) / 2, n1 = [-PZ / Q, 0, PX / Q], u2 = [-dx / R2 / 2, 0, -dz / R2 / 2], V = 'turminnen', yb = TT - 16.6;
    const t1 = strang([[0, TT + HK, 0], [0, yb, 0, { R: R1, w: n1 }], [PX, yb, PZ, { R: R1 }], [PX, yb + R1 + 1.3, PZ, { w: n1, f: 0, q: 0.085 }], [PX, TT - 11.3, PZ, { R: R2 - 1e-4, w: u2 }], [X, TT - 11.3, Z, { R: R2 - 1e-4 }], [X, TT - 13.4, Z, { w: [0, 0, -1] }], [X, 4.75, Z, { R: 0.45 }], [X, 4.75, -1.5, { R: 0.5 }], [0.79, 4.75, -2.12, { R: 0.5 }], [0.79, 4.75, -2.78, { R: 0.35 }], [0.79, 4.1, -2.78]], W1, 0.085, 1), E = t1.bogen;
    for (let k = 0; k < 3; k++) leitung(world, t1, k, RM, LAGE1, V, strom.ms, { L: 1.1, l0: w.L, band: [E[1][1] + 2.4, E[3][1] + 2.8, t1.L - 0.2] });
    for (let l = 0.7; l < E[1][1] + 0.4; l += 1.1) stern(world, t1, l, RM, V);
    const lo = E[3][1] + 0.35, lu0 = E[4][1], lm = E[5][0]; leiter(world, t1, lo, E[4][0], 0.135, RM + 0.004, 1, V, 0.33); leiter(world, t1, E[4][0], lm - 0.05, 0.135, RM + 0.004, 1, V, 0.2);
    for (const l of [E[1][1] + 1.5, E[2][0] - 0.12, E[2][1], E[3][1] - 0.1]) schelle(world, t1, l, 0.12, RM, 1, V); for (let l = lo + 0.2; l < E[4][0]; l += 1.32) schelle(world, t1, l, 0.12, RM, 1, V); for (const l of [(E[4][0] + E[4][1]) / 2, lu0 + 0.3, lm - 0.12, E[7][0] - 0.1, E[7][1] + 0.1]) schelle(world, t1, l, 0.12, RM, 1, V);
    // Halterungen: Ausleger der Schlaufe an der Turmwand, Stützen am Turmfuß, Verschraubungen am Schaltfeld
    for (const l of [E[1][1] + 1.5, E[2][0] - 0.12]) { const m = bei(t1, l), r = (rAt(m.p.y) - 0.06) / Q; stange(world, [PX * 1.03, m.p.y, PZ * 1.03], [PX * r, m.p.y, PZ * r], 0.022, 'steel', V, 8); stange(world, [PX * 1.03, m.p.y - 0.02, PZ * 1.03], [PX * r, m.p.y - 0.3, PZ * r], 0.014, 'steel', V, 8); }
    for (const z of [-0.65, -1.2]) { quader(world, 1.19, 1.23, 1.93, 4.88, z - 0.02, z + 0.02, 'steel', V); quader(world, 1.13, 1.29, 1.92, 1.94, z - 0.08, z + 0.08, 'steel', V); }
    for (let k = 0; k < 3; k++) { const m = bei(t1, t1.L), o = m.p.clone().addScaledVector(m.W, (k - 1) * m.q); zyl(world, 0.034, 4.1, 4.15, o.x, o.z, 'messing', V, 6); }
  }
  // Erdkabel zur Übergabestation und weiter zum Umspannwerk, nur bei Auswahl durch den Boden sichtbar
  for (let k = 0; k < 3; k++) { const d = k - 1;
    erdkabel.push(kabel(world, [[-0.3 + k * 0.3, 1.9, -2.9], [-0.3 + k * 0.3, -1.2, -2.9], [-0.3 + k * 0.3, -1.2, -24 + d * 0.3], [58.5, -1.2, -24 + d * 0.3]], 0.09, k, 'netz', strom.erde, 4, true), kabel(world, [[61.5, -1.2, -24 + d * 0.3], [82 - k * 0.3, -1.2, -24 + d * 0.3], [82 - k * 0.3, -1.2, 5 + d * 0.3], [420, -1.2, 5 + d * 0.3]], 0.09, k, 'netz', strom.erde, 4, true));
  }
  fertig();

  const U0 = 0.48, U1 = 1.1; // Farbskala: Anteil der Windgeschwindigkeit auf Nabenhöhe, blau bis rot
  /* =====================================================================
     Strömung. Farbe = Windgeschwindigkeit an dieser Stelle (blau langsam, rot schnell), gerechnet aus drei Teilen:
     Strahltheorie (der Rotor bremst, der Schlauch weitet sich), Jensen-Nachlauf (weiter hinten mischt sich schnelle Luft von außen ein)
     und Höhenprofil (am Boden weht es schwächer, Potenzgesetz mit 0,2).
     Gezeichnet werden Fäden, die Wirbelzöpfe der drei Blattspitzen und die Wirbel, in die sie zerfallen.
     In der Innenansicht wird die Strömung längs durchgeschnitten: Dann zeigt eine Fläche durch die Turmachse das ganze Geschwindigkeitsfeld.
     ===================================================================== */
  let profilNetz = null;
  const lu = { uA: { value: 0.27 }, uS: { value: 0 }, uO: { value: 0 }, uN: { value: 0 }, uH: { value: V3(HX, 164, 0) }, uW: { value: 0 }, uTip: { value: 0 }, uOm: { value: 0.1 }, uZopf: { value: 0 }, uSchnitt: { value: 0 } };
  {
    const RECHNUNG = `uniform float uA, uS, uW, uTip, uOm; uniform vec3 uH; const float R = 81.5, D = 163.;
      float bremse(float s){ return uA * (1. + tanh(s / 38.)); } // Anteil, um den die Luft im Schlauch langsamer ist
      float weite(float s){ return sqrt((1. - uA) / (1. - bremse(s))) + .00035 * max(0., s); } // Aufweitung des Schlauchs
      float weg(float s){ float c = 1. - uA, y = min(s / 38., 20.); return 38. * (c * y + uA * log(max(1e-4, c * cosh(y) - uA * sinh(y)))) / (1. - 2. * uA) + (s / 38. - y) * 38. / (1. - 2. * uA); } // Laufzeit ab Rotor mal Windgeschwindigkeit
      vec3 wirbel(vec3 p){ p.x -= uS * .7; return vec3(sin(p.y * .043 + p.x * .031 + 1.3) + .6 * sin(p.x * .083 - p.z * .07) + .3 * sin(p.x * .19 + p.y * .13),
        sin(p.x * .052 + p.z * .037) + .6 * sin(p.x * .11 + p.y * .06 + 2.) + .3 * sin(p.x * .21 - p.z * .12), sin(p.x * .047 - p.y * .041 + 4.) + .6 * sin(p.x * .097 + p.z * .05 + .7) + .3 * sin(p.x * .17 + p.y * .16)) / 1.6; }
      float unruhe(float s, float q){ return smoothstep(90., 420., s) * (1. - smoothstep(1., 1.6, q)) * min(1., uA * 5.); } // Stärke der Turbulenz, q = Abstand von der Achse
      float mittel(vec3 p){ float s = p.x - uH.x, q = length(p.yz - uH.yz) / (R * weite(s)), m = smoothstep(0., 480., s);
        float k = (1. - smoothstep(mix(.98, .45, m), mix(1.04, 1.5, m), q)) * pow(D / (D + .15 * max(0., s - 120.)), 2.);
        return pow(clamp(p.y, 3., 400.) / 164., .2) * (1. - bremse(s) * k); } // zeitlicher Mittelwert
      float tempo(vec3 p){ float s = p.x - uH.x; return mittel(p) + .15 * unruhe(s, length(p.yz - uH.yz) / (R * weite(s))) * wirbel(p * 1.3 + 40.).x; }`;
    const LUFT = 'varying float vT, vU, vE;' + RECHNUNG + `
      vec4 band(vec3 p, vec3 d, float seite, float b){ vec3 s = normalize(cross(d, cameraPosition - p)); return projectionMatrix * viewMatrix * vec4(p + s * seite * max(b, length(cameraPosition - p) * b * .0065), 1.); }`;
    const SKALA = `uniform float uO, uN;
      vec3 farbe(float u){ float t = clamp((u - ${U0.toFixed(2)}) / ${(U1 - U0).toFixed(2)}, 0., 1.) * 5.; vec3 a = mix(vec3(.12, .36, .94), vec3(.10, .74, .86), clamp(t, 0., 1.)); a = mix(a, vec3(.34, .84, .42), clamp(t - 1., 0., 1.)); a = mix(a, vec3(.96, .86, .16), clamp(t - 2., 0., 1.)); a = mix(a, vec3(1., .45, .08), clamp(t - 3., 0., 1.)); return mix(a, vec3(.92, .10, .14), clamp(t - 4., 0., 1.)); }`, FARBE = 'varying float vT, vU, vE;' + SKALA;
    const fx = (g, vs, fs) => { const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: lu, vertexShader: LUFT + vs, fragmentShader: FARBE + fs })); m.frustumCulled = false; m.renderOrder = 6; m.userData.fx = true; world.add(m); return m; };
    // Bänder: je Linie S+1 Stützstellen, a = (Lage 0..1, Seite), b = Kennwerte der Linie
    const linien = (l, S) => { const pos = [], a = [], idx = []; for (const w of l) for (let j = 0; j <= S; j++) for (const s of [-1, 1]) { pos.push(...w); a.push(j / S, s); if (j && s > 0) { const q = a.length / 2 - 1; idx.push(q - 3, q - 2, q - 1, q - 2, q, q - 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('a', new T.Float32BufferAttribute(a, 2)); g.setIndex(idx); return g; };
    // Fäden: Kennwerte Radius am Rotor (Anteil), Winkel, Versatz der Striche
    const fd = []; for (const [f, k] of [[0.2, 4], [0.48, 8], [0.74, 11], [0.97, 14], [1.34, 13]]) for (let i = 0; i < k; i++) fd.push([f, (i + (fd.length % 3) * 0.33) / k * TAU, (fd.length * 0.618) % 1]);
    fx(linien(fd, 180), `attribute vec2 a;
      vec3 bahn(float x){ float s = x - uH.x, r = position.x, w = position.y, k = pow(weite(s), 2.), q = r < 1. ? r * weite(s) : sqrt(r * r + k - 1.);
        if (r < 1.) w -= uA * 1.1 * (1.15 - r) * (1. - exp(-max(0., s) / 160.)) * smoothstep(0., 60., s); // Nachlauf dreht sich gegen den Rotor
        vec3 p = vec3(x, uH.y + cos(w) * q * R, uH.z + sin(w) * q * R); return p + wirbel(p) * 11. * unruhe(s, q / weite(s)); }
      void main(){ float x = mix(-230., 720., a.x); vec3 p = bahn(x); float s = x - uH.x; vU = tempo(p); vT = (position.x < 1. ? weg(s) : s) / 62. + position.z - uS / 62.;
        vE = smoothstep(-230., -120., x) * (1. - smoothstep(430., 720., x)) * (position.x < 1. ? 1. : .8); gl_Position = band(p, normalize(bahn(x + 2.) - p), a.y, .3); }`,
    'void main(){ float f = fract(vT), k = smoothstep(0., .5, f) * (1. - smoothstep(.56, .62, f)); gl_FragColor = vec4(farbe(vU), (.13 + .82 * k) * vE * uO); }');
    // Wirbelzöpfe: Jede Blattspitze zieht einen Wirbel hinter sich her, zusammen bilden sie eine Schraube. In der Gesamtansicht nur kurz angedeutet.
    fx(linien([0, 1, 2].map((k) => [k * TAU / 3, 0, 0]), 420), `attribute vec2 a; uniform float uZopf;
      vec3 kern(float s){ float w = uW - position.x - uOm * weg(s), q = R * weite(s); vec3 p = vec3(uH.x + (uTip + cos(w) * 7.1) * exp(-s / 90.) + s, uH.y + cos(w) * q, uH.z + sin(w) * q); return p + wirbel(p) * 15. * smoothstep(70., 300., s); }
      void main(){ float L = mix(120., 270., uZopf), s = a.x * L; vec3 p = kern(s); vT = 0.; vU = 0.; vE = smoothstep(0., 2., s) * (1. - smoothstep(L * .25, L, s)) * smoothstep(.04, .2, uA) * mix(.55, .8, uZopf); gl_Position = band(p, normalize(kern(s + .3) - p), a.y, .16); }`,
    'void main(){ gl_FragColor = vec4(mix(vec3(1.), vec3(.8, .88, 1.), uN), vE * uO); }');
    // Zerfallende Wirbel: kurze Spiralen, die mit der Luft davontreiben, sich drehen, wachsen und vergehen
    const wb = []; for (let i = 0; i < 64; i++) wb.push([(i * 0.618034) % 1, (i * 0.754878) % 1, (i * 0.569840) % 1]);
    fx(linien(wb, 34), `attribute vec2 a;
      vec3 ort(float t, vec3 m, vec3 e1, vec3 e2, float r, float h){ return m + (e1 * cos(h + t * 8.2) + e2 * sin(h + t * 8.2)) * r * (1. - .78 * t); }
      void main(){ vec3 z = position; float L = 560., u = fract(z.x + uS * .7 / L), s = 130. + u * L, w = z.y * 6.2832, q = mix(.98, .25 + .85 * z.z, smoothstep(0., .5, u));
        vec3 m = vec3(uH.x + s, uH.y + cos(w) * q * R * weite(s), uH.z + sin(w) * q * R * weite(s)); m += wirbel(m) * 9. * unruhe(s, q); m.y = max(m.y, 24.);
        float r = mix(4., 15., smoothstep(0., .8, u)) * (.7 + .6 * fract(z.z * 7.3)), dreh = z.y > .5 ? 1. : -1., h = -dreh * uS * .9 / r + z.x * 40.;
        vec3 ax = normalize(vec3(.5 * sin(z.x * 50.), sin(z.y * 90.), 1.6 * cos(z.z * 70.))), e1 = normalize(cross(ax, vec3(.31, .9, .17))), e2 = cross(ax, e1) * dreh;
        vec3 p = ort(a.x, m, e1, e2, r, h * dreh), p2 = ort(a.x + .02, m, e1, e2, r, h * dreh); vec3 d = normalize(p2 - p);
        vU = tempo(p) - .2 * d.x; vT = a.x; vE = smoothstep(0., .14, u) * (1. - smoothstep(.55, 1., u)) * smoothstep(.04, .2, uA); gl_Position = band(p, d, a.y, .26); }`,
    'void main(){ gl_FragColor = vec4(farbe(vU), smoothstep(1., .55, vT) * smoothstep(0., .08, vT) * .9 * vE * uO); }');
    /* Längsschnitt: senkrechte Fläche durch die Turmachse, in Windrichtung. Jeder Bildpunkt trägt die Farbe der Windgeschwindigkeit an dieser Stelle.
       Die Schlieren folgen den Stromlinien und treiben mit der örtlichen Geschwindigkeit. Am Rand des Nachlaufs schneidet die Fläche die Wirbelschraube, dort sitzen die Wirbelkerne.
       Darüber liegen vier Windprofile: Pfeillänge = mittlere Geschwindigkeit in dieser Höhe. */
    const g = new T.PlaneGeometry(950, 344).translate(245, 172.3, 0), m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: lu, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 vP; uniform float uSchnitt;' + SKALA + RECHNUNG + `
      float wurf(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y * 3.7); }
      float rausch(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wurf(i), wurf(i + vec2(1., 0.)), f.x), mix(wurf(i + vec2(0., 1.)), wurf(i + 1.), f.x), f.y); }
      float strom(vec2 p){ return 34. * rausch(p / 74.) + 13. * rausch(p / 33. + 4.3) + 2.5 * rausch(p / 15. + 8.1); } // Stromfunktion der Turbulenz: ihre Ableitungen ergeben Wirbel
      vec2 wandern(vec2 p){ p.x -= uS * .75; float a = strom(p); return vec2(strom(p + vec2(0., 1.5)) - a, a - strom(p + vec2(1.5, 0.))) * 17.; }
      float strich(float d, float b, float w){ return 1. - smoothstep(w, w + 1., abs(d) / max(1e-5, b)); }
      void main(){
        vec3 p = vP; if (p.y < 161.2 ? abs(p.x) < (p.y < 102. ? 4.75 - 2.5 * pow(max(0., p.y - 1.91) / 100.09, .85) : 2.2 - .42 * (p.y - 102.) / 59.1) : p.y < 168.2 && p.x > -10.6 && p.x < 8.3) discard; // Anlage selbst
        float s = p.x - uH.x, dy = p.y - uH.y, w = weite(s), v = mittel(p);
        // Wirbelkerne der Blattspitzen: drei Zöpfe, je Umdrehung also drei Kerne oben und drei unten
        float da = max(1e-4, uOm * 3. / 6.2832 / (1. - bremse(s))), a = (fract((uW - uOm * weg(s) - (dy > 0. ? 0. : 3.14159)) * 3. / 6.2832 + .5) - .5) / da, e = abs(dy) - R * w, rc = min(3.6 + max(0., s) * .014, .19 / da);
        float kern = smoothstep(-1., 6., s) * (1. - smoothstep(110., 300., s)) * smoothstep(.04, .2, uA) * exp(-(a * a + e * e) / (2. * rc * rc)); v += .5 * kern * e / rc;
        float dw = kern * 2.6, c = cos(dw), sn = sin(dw); vec2 z = vec2(a * c - e * sn - a, a * sn + e * c - e); p.x += z.x; p.y += z.y * sign(dy);
        p.xy += wandern(p.xy) * unruhe(s, abs(dy) / (R * w)); v += mittel(p) - mittel(vP); s = p.x - uH.x; dy = p.y - uH.y; w = weite(s);
        float q = abs(dy) / R, r = q < w ? q / w : sqrt(max(1., q * q - w * w + 1.)), h = pow(clamp(p.y, 3., 400.) / 164., .2), t = (r < 1. ? weg(s) : s) / h - uS, l = sign(dy) * r * R;
        float n = .6 * rausch(vec2(l / 5.2, t / 46.)) + .4 * rausch(vec2(l / 2.3 + 9., t / 27.));
        vec3 f = farbe(v); f = mix(vec3(dot(f, vec3(.3, .59, .11))), f, .88) * (.64 + .56 * n) + .12 * smoothstep(.62, .82, n);
        f = mix(f, vec3(1.), .55 * smoothstep(.72, 1., kern));
        // Windprofile
        float hell = 0., y = vP.y, bx = fwidth(vP.x), by = fwidth(vP.y); for (int i = 0; i < 4; i++) { float x0 = uH.x + (i == 0 ? -170. : i == 1 ? 163. : i == 2 ? 326. : 489.), x = vP.x - x0; if (y > 306. || x < -6. || x > 96.) continue;
          float u = 72. * mittel(vec3(x0, y, 0.)), d = x - u, bd = length(vec2(bx, by * (72. * mittel(vec3(x0, y + 1., 0.)) - u))), yk = (floor(y / 21.) + .5) * 21., uk = 72. * mittel(vec3(x0, yk, 0.)), k = uk - x, dk = y - yk;
          hell = max(hell, max(strich(d, bd, .9), .7 * strich(x, bx, .4))); if (x > 0. && x < u) hell = max(hell, .13); if (x > 0. && k > 0.) hell = max(hell, max(.8 * strich(dk, by, .3), k < 9. ? .95 * smoothstep(0., .6, k * .36 - abs(dk)) : 0.)); }
        f = mix(f, vec3(1.), hell); f *= mix(1., .82, uN);
        gl_FragColor = vec4(f, uSchnitt * .95 * smoothstep(-230., -200., vP.x) * (1. - smoothstep(660., 720., vP.x)) * (1. - smoothstep(312., 344., vP.y))); }` }));
    m.renderOrder = 5; m.userData.fx = true; m.visible = false; world.add(m); profilNetz = m;
  }

  /* ---------- Windpark, rote Lichter, Flugzeug für die bedarfsgesteuerte Befeuerung ---------- */
  const PARK = [[160, -640], [860, -290], [720, -980], [1120, 330], [-420, 760], [1650, -760]], park = { orte: PARK, dreh: 0 };
  const rl = { uDach: { value: 0 }, uTurm: { value: 0 } };
  { const pos = [], art = []; for (const [x, z] of [[0, 0], ...PARK]) { for (const s of [-1.3, 1.3]) { pos.push(x + 7.6, TT + NH + 3.45, z + s); art.push(0); } for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; pos.push(x + Math.cos(a) * 2.75, 102.6, z + Math.sin(a) * 2.75); art.push(1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('t', new T.Float32BufferAttribute(art, 1));
    const p = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: rl, vertexShader: 'attribute float t; uniform float uDach, uTurm; varying float vI; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); q.xyz *= 1. - 1.2 / length(q.xyz); gl_Position = projectionMatrix * q; float d = -q.z; vI = (t < .5 ? uDach : uTurm * .7) * clamp(1.2 - d / 5000., .3, 1.); gl_PointSize = clamp((t < .5 ? 9000. : 4200.) / d, t < .5 ? 9. : 5., 46.); }',
      fragmentShader: 'varying float vI; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .10, .06) * (pow(max(0., 1. - r), 2.2) * 1.3 + smoothstep(.3, .1, r)) * vI, 1.); }' })); p.frustumCulled = false; p.renderOrder = 9; p.userData.fx = true; world.add(p); }
  const flieger = new T.Group(); flieger.visible = false; world.add(flieger); const flGlow = [];
  { const m = new T.MeshLambertMaterial({ color: 0x9aa4b4 }); for (const [w, h, d, x, y] of [[11, 1.4, 1.3, 0, 0], [1.7, 0.18, 14, 1, 0.8], [1.2, 0.15, 4.4, -5, 0.4], [1.4, 1.9, 0.16, -5, 1]]) { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, 0); q.userData.noShadow = true; flieger.add(q); }
    for (const [x, y, z, f, b] of [[1, 0.8, -7.2, 0xff2a1a, 0], [1, 0.8, 7.2, 0x22ff66, 0], [-5.6, 1, 0, 0xffffff, 1]]) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([x, y, z], 3)); const q = new T.Points(g, new T.PointsMaterial({ color: f, size: 5, sizeAttenuation: false, transparent: true, depthWrite: false })); q.userData.fx = true; q.frustumCulled = false; flieger.add(q); if (b) flGlow.push(q); } }

  /* =====================================================================
     Betrieb
     ===================================================================== */
  let wind = betrieb(9), nNow = 0, pitchNow = 0, ang = 0, vNow = wind.v, aInd = 0.25, biegt = 0, biegZ = 0, wahl = null, nah = 0, lupe = 1, nacht = 0, tFlug = 0, schwenk = 0, tSch = 0, tLift = 0, tuer = 0, innen = 0, luft = false, laengs = false;
  const arbeit = new T.PointLight(0xfff1dc, 0, 40, 1); yaw.add(arbeit); // Arbeitslicht: beleuchtet nachts das offene Maschinenhaus
  const blick = V3(); let seite = -1; // Seite der Gondel, auf der die Kamera steht
  let SX = 0, SY = 0; for (let i = 0; i < blattB.length; i += 3) if (blattB[i + 1] > SY) { SX = blattB[i]; SY = blattB[i + 1]; }
  const hubW = V3(), nacC = V3(), LUPE = new Set(['nabe', 'welle', 'getriebe', 'bremse', 'generator']), TURMAUF = new Set(['turminnen', 'netz']);
  const biegen = (b) => { const p = blattG.attributes.position, a = p.array; for (let i = 0; i < a.length; i += 3) a[i] = blattB[i] + b * Math.max(0, blattB[i + 1] / BL) ** 2.3; p.needsUpdate = true; }; // Schub biegt die Blätter zum Turm
  // Punkte der Bauteile in der Gondel wandern mit, wenn sie sich dreht
  const mit = {}; world.updateMatrixWorld(true); for (const id of ['welle', 'getriebe', 'bremse', 'generator', 'umrichter', 'trafo', 'kuehlung', 'messung', 'azimut']) { const b = new T.Box3(); for (const m of c.PARTS[id].meshes) if (m.visible) b.expandByObject(m); const q = yaw.worldToLocal(b.getCenter(V3())); mit[id] = (v) => yaw.localToWorld(v.copy(q)); }
  mit.welle = (v) => tilt.localToWorld(v.set(-5.3, -0.1, -0.65)); // neben dem Lager, damit der Name die Rollen nicht verdeckt
  mit.trafo = (v) => yaw.localToWorld(v.set(6.6, 1.9, 0)); // die Kabel des Trafos reichen bis in den Turm
  const naheTeile = {}; ['welle', 'getriebe', 'bremse', 'generator', 'umrichter', 'trafo', 'kuehlung', 'messung', 'azimut'].forEach((id) => { naheTeile[id] = 70; });
  /* ---------- Schilder an den Komponenten: [Bauteil, Name, Aufgabe, Ort, auch ohne Auswahl bis zu diesem Abstand] ---------- */
  const ort = (g, x, y, z) => (v) => g.localToWorld(v.set(x, y, z)), Y = (...a) => ort(yaw, ...a), YS = (s, ...a) => { const o = Y(...a); return (v) => (o(v), s === seite); }, /* nur von dieser Seite aus */ S = (...a) => ort(tilt, ...a), blS = (u, e, r, druck) => { const q = blattPunkt(r, druck ? TAU - Math.acos(1 - 2 * u) : Math.acos(1 - 2 * u), e); return ort(bl, ...q); };
  const PS = (s, y) => (v) => { if (lu.uSchnitt.value < 0.6 || (s > 0 && lu.uA.value < 0.08)) return false; /* bei Sturm gibt es kaum Nachlauf, dann auch keine Schilder dazu */ v.set(hubW.x + s, y, 0); }; // Punkte im Längsschnitt der Strömung
  const SCHILDER = [
    ['nachlauf', 'Vor dem Rotor', 'oben weht es stärker als am Boden', PS(-125, 309), 4000], ['nachlauf', '1 Rotordurchmesser dahinter', 'innen ist die Luft gebremst', PS(200, 309), 4000], ['nachlauf', '2 Rotordurchmesser', 'die Ränder mischen sich', PS(366, 309), 4000], ['nachlauf', '3 Rotordurchmesser', 'der Wind erholt sich', PS(525, 309), 4000],
    ['nachlauf', 'Blattspitzenwirbel', 'je Blatt ein Kern, hier durchgeschnitten', PS(48, 76), 4000],
    ['welle', 'Tonnenrollen', 'zwei Reihen, tragen Gewicht und Schub', S(-4.55, 0.3, -0.76), 0, [205, -10]], ['welle', 'Außenring', 'fest im Gehäuse', S(-4.4, 0.95, -0.05), 0, [70, -40]], ['welle', 'Käfig', 'hält die Rollen auf Abstand', S(-4.11, 0.42, -0.68), 0, [-150, -60]],
    ['welle', 'Lagergehäuse', 'mit dem Maschinenträger verschraubt', S(-4.72, -0.82, -0.74), 0, [200, 0]], ['welle', 'Wellenmutter', 'hält den Innenring fest', S(-3.82, -0.1, -0.7), 0, [-170, 0]],
    ['welle', 'Wellenflansch', 'hier sitzt die Nabe', S(-5.6, 1.24, 0)], ['welle', 'Schmierleitung', 'drückt Fett ins Lager', ort(wange, -3.6, 1.76, -1.75), 0, [-170, 10]],
    ['getriebe', '1. Planetenstufe', '1 : 5,4', S(-1.75, 1.36, -0.1)], ['getriebe', '2. Planetenstufe', '1 : 6', S(-0.6, 1.1, -0.1)], ['getriebe', 'Stirnradstufe', '1 : 3,75', S(0.47, 0.4, -0.65)], ['getriebe', 'Rotorwelle', 'langsam, 6 bis 10 U/min', S(-3.0, 0.55, -0.2)], ['getriebe', 'Schnelle Welle', '121,5-mal so schnell', S(1.15, 1.02, -0.05)], ['getriebe', 'Drehmomentstütze', 'fängt das Gegendrehmoment ab', S(-1.62, -0.1, -1.7)], ['getriebe', 'Ölleitungen', 'zum Kühler und zurück', Y(1.3, 1.6, -1.3)],
    ['bremse', 'Bremsscheibe', '', S(1.4, 1.5, -0.05)], ['bremse', 'Bremssattel', 'drückt Beläge an die Scheibe', S(1.4, 1.62, 0.1)], ['bremse', 'Kupplung', 'gleicht Versatz aus', S(2.0, 1.16, -0.1)], ['bremse', 'Schnelle Welle', 'vom Getriebe zum Generator', S(2.35, 1.0, 0)],
    ['generator', 'Ständerwicklung', 'liefert Drehstrom mit 750 V und 50 Hz', S(3.7, 1.55, -0.2)], ['generator', 'Läufer', 'dreht mit 650 bis 1.500 U/min', S(3.6, 1.05, -0.5)], ['generator', 'Schleifringe', 'verbinden Läufer und Umrichter', S(5.2, 1.12, -0.05)], ['generator', 'Ständerkabel', 'Drehstrom, 750 V, zum Trafo', Y(5.9, 3.82, -0.5), 20], ['generator', 'Kühlwasser', 'nimmt die Wärme mit', Y(4.7, 3.3, -1.32)],
    ['umrichter', 'Läuferkabel', 'zwischen Schleifringen und Umrichter', YS(1, 5.2, 3.24, 1.4), 20], ['umrichter', 'Netzseite', 'zwischen Umrichter und Trafo', YS(1, 6.6, 3.24, 1.86), 20, [60, -40]], ['umrichter', 'Leistungsteil', 'Halbleiter schalten den Strom', Y(3.7, 2.3, 1.7)], ['umrichter', 'Steuerung', '', Y(5.3, 2.6, 1.98)], ['umrichter', 'Transformator', '', Y(7.1, 2.6, 0.9)],
    ['trafo', 'Durchführungen', 'Anschluss der Ständerkabel', Y(6.55, 2.85, -0.55)], ['trafo', 'Winkelstecker', 'hier beginnt die Mittelspannung', YS(1, 6.12, 1.45, 0.9)], ['trafo', 'Wicklungen', 'innen 750 V, außen Mittelspannung', Y(7.1, 1.6, -0.6), 0, [-150, 20]], ['trafo', 'Mittelspannungskabel', 'Drehstrom, 20 bis 34 kV', YS(-1, 5.3, 0.92, 0.8), 20, [165, 8]], ['trafo', 'Kabel zum Umrichter', '750 V', Y(7.2, 3.24, 1.2)], ['trafo', 'Ständerkabel', '750 V vom Generator', Y(5.9, 3.82, -0.5)],
    ['kuehlung', 'Rückkühler', 'der Wind kühlt das Wasser', Y(6.6, NH + 2.77, -0.6)], ['kuehlung', 'Warmes Kühlwasser', 'zum Rückkühler', Y(5.08, NH + 1.0, -1.35), 20], ['kuehlung', 'Kaltes Kühlwasser', 'zurück zu den Bauteilen', YS(-1, 3.3, 3.42, -1.58), 20, [90, -40]], ['kuehlung', 'Ölkühler', 'Getriebeöl gibt Wärme ab', Y(2.05, 1.7, -1.4)], ['kuehlung', 'Ölleitungen', 'vom Getriebe und zurück', YS(-1, 1.2, 1.58, -1.3), 20], ['kuehlung', 'Anschluss Generator', '', Y(4.7, 2.8, -1.32)],
    ['messung', 'Schalensternanemometer', 'misst das Windtempo', Y(4.6, NH + 3.25, -1.2)], ['messung', 'Ultraschall-Anemometer', 'zweites, unabhängiges System', Y(4.6, NH + 3.44, 1.2)], ['messung', 'Windfahne', 'misst die Richtung', Y(5.1, NH + 2.9, -1.2), 0, [-170, 0]],
    ['azimut', 'Azimutmotoren', 'sechs Antriebe drehen die Gondel', Y(1.17, 1.17, -1.22)], ['azimut', 'Zahnkranz', 'fest mit dem Turm verbunden', ort(world, -0.6, TT + 0.22, -1.42)], ['azimut', 'Umlenkbogen', 'führt die drei Kabel in die Drehachse', Y(0.2, 0.75, -0.15), 0, [150, -30]], ['azimut', 'Mittelspannungskabel', 'hängen frei und verdrehen sich', Y(0, -0.25, 0), 0, [-190, 40]],
    ['nabe', 'Pitchmotor', 'dreht das Blatt', (v) => pitchR[0].localToWorld(v.set(0, 1.5, 0))], ['nabe', 'Blattlager', '', (v) => pitchG[1].localToWorld(v.set(0, -0.1, 0))], ['nabe', 'Batterieschrank', 'Notstrom für die Blattverstellung', (v) => rotor.localToWorld(v.set(-2.37, 0.9 * Math.cos(Math.PI / 3), 0.9 * Math.sin(Math.PI / 3))), 0, [170, 70]],
    ['blattbau', 'Gurt', 'Kohlefaser, trägt die Biegung', blS(0.31, 0, 17, 1)], ['blattbau', 'Stege', 'halten die Gurte auf Abstand', (v) => { const a = blattPunkt(22, Math.acos(1 - 2 * 0.38), 0.45); return bl.localToWorld(v.set(...a)); }], ['blattbau', 'Schale', 'Glasfaser mit leichtem Kern', blS(0.75, 0.02, 22, 1)], ['blattbau', 'Blitzableiter', 'Kupferseil', blS(0.44, 0.13, 22.3)],
    ['turminnen', 'Mittelspannungskabel', 'Strom von der Gondel nach unten', [1.13, 14.5, 0.1], 20], ['turminnen', 'Kabelschlaufe', 'Reserve zum Verdrehen', [0.4, TT - 16.5, 0.6], 25], ['turminnen', 'Spannglieder', 'Stahlseile drücken den Beton zusammen', [-2.98, 11, -2.29]], ['turminnen', 'Aufzug', '', (v) => lift.localToWorld(v.set(0.35, 2.16, -0.4))], ['turminnen', 'Leiter', 'mit Fallschutz', [-0.75, 7, -0.98]], ['turminnen', 'Schaltanlage', 'trennt die Anlage vom Netz', [-0.4, 4.1, -2.4]],
    ['fundament', 'Bewehrung', 'Stahlstäbe nehmen den Zug auf', [-6, 0.9, 6]], ['fundament', 'Sockel', 'hier steht der Turm', [-3.85, 1.92, 3.85]],
    ['netz', 'Schaltanlage', 'im Turmfuß', [-0.4, 4.1, -2.4]], ['netz', 'Erdkabel zur Übergabestation', '20 bis 34 kV', [26, 0, -24]], ['netz', 'Erdkabel zum Umspannwerk', '', [81.7, 0, -10]], ['netz', 'Übergabestation', 'misst und schaltet', [60, 2.9, -24]], ['netz', 'Mittelspannungskabel', 'aus der Gondel', [1.13, 12, 0.1]],
  ];
  const hoch = () => window.innerWidth < window.innerHeight;
  return {
    schilder: SCHILDER, innenblick: { ab: 90, c: () => V3(hoch() ? 110 : 225, 150, 0), dir: [-0.2, 0.05, 1], get d() { return hoch() ? 1150 : 860; } }, // von der Seite auf den Längsschnitt der Strömung
    HOME: { t: V3(34, 114, 0), p: V3(-262, 134, 420) }, maxDist: 1500, shadowMax: 210, near: 0.6, keepColors: true,
    umgebung: { feld: FELD, seed: 53, mond: [0.52, 0.16, -0.84], platten: [platte], loch: [-13, 0, 0, 13], einzel: 26, windpark: park,
      wege: [{ b: 4.5, kies: true, p: [[85, 10], [190, 10], [330, 60], [480, 196]] }, { b: 6, p: [[-2600, 330], [-900, 300], [-200, 236], [480, 200], [1200, 120], [2700, 260]] }, { b: 4.5, kies: true, p: [[480, 204], [700, 60], [860, -250]] }],
      haine: [[-460, -420, 150, 80], [380, -430, 120, 60], [560, 560, 170, 80], [-760, 40, 90, 130], [-300, 520, 110, 55], [1000, -640, 200, 110], [-1200, -700, 260, 130], [200, -1250, 280, 100], [1500, 500, 240, 130], [-900, 1000, 220, 100], [300, 1150, 240, 90]],
      orte: [[1500, 40, 210, 80], [-1250, 420, 220, 90], [-350, -1350, 230, 90], [900, 1300, 240, 80]], leitung: { x: 420, z: 420, dz: 330, n: 8 } },
    // Farbskala der Strömung in m/s, wird unten links eingeblendet
    legende: { titel: 'Wind', werte: () => (luft ? [U0 * wind.v, U1 * wind.v] : null) },
    VIEW: {
      nachlauf: { c: () => V3(170, 140, 0), dir: [-0.42, 0.2, 1], d: 560 },
      blatt: { c: () => rotor.getWorldPosition(V3()), dir: [-1, 0.18, 0.42], d: 290 }, blattbau: { c: () => V3(-17.1, 2.75, 36.0), dir: [0.98, 0.56, 0.3], d: 7.4 },
      nabe: { dir: [-1, 0.3, -0.3], d: 24 }, welle: { c: () => yaw.localToWorld(V3(-4.0, 2.4, 0)), dir: [0.2, 0.36, -1], d: 7.6 }, getriebe: { c: () => yaw.localToWorld(V3(-0.35, 2.4, 0)), dir: [-0.12, 0.34, -1], d: 9.5 }, bremse: { dir: [0.15, 0.25, -1], d: 7 }, generator: { c: () => yaw.localToWorld(V3(4.4, 2.7, 0)), dir: [0.12, 0.3, -1], d: 9 },
      umrichter: { dir: [0.18, 0.3, 1], d: 10 }, trafo: { c: () => yaw.localToWorld(V3(6.9, 1.9, 0)), dir: [0.35, 0.28, -1], d: 9.5 }, kuehlung: { c: () => yaw.localToWorld(V3(4.6, 3.6, -0.6)), dir: [-0.25, 0.42, -1], d: 16 }, messung: { c: () => yaw.localToWorld(V3(4.7, NH + 2.7, -0.2)), dir: [-1, 0.22, -0.75], d: 6.5 },
      befeuerung: { c: () => V3(0, 140, 0), dir: [-0.62, 0.12, 1], d: 320 }, azimut: { c: () => V3(0.7, TT + 0.5, -0.3), dir: [0.3, 0.5, -1], d: 7.5 }, gondel: { c: () => yaw.localToWorld(V3(1.2, 2, 0)), dir: [0.7, 0.5, -1], d: 30 },
      turm: { c: () => V3(0, 85, 0), dir: [-0.62, 0.2, 1], d: 380 }, turminnen: { c: () => V3(0, 9, 0), dir: [-1, 0.16, 1], d: 34 }, fundament: { c: () => V3(-3, 0.4, 3), dir: [-0.8, 0.75, 1], d: 40 }, netz: { c: () => V3(22, 0, -8), dir: [-0.75, 0.8, 0.7], d: 82 }, kranplatz: { c: () => V3(38, 0, -2), dir: [-0.55, 0.75, 1], d: 105 },
    },
    anchor: { nachlauf: V3(150, 178, 0), turm: V3(0, 70, 0), turminnen: V3(0.35, 14, -0.7), fundament: V3(-3.4, 1.0, 6.6), netz: V3(60, 3, -24), kranplatz: V3(42, 0.4, 4), blattbau: V3(-17.6, 3.25, 36.4) },
    dyn: { ...mit, blatt: (v) => pitchG[0].localToWorld(v.set(0, 46, 0)), nabe: (v) => rotor.localToWorld(v.set(-2.2, 0, 0)), gondel: (v) => yaw.localToWorld(v.set(1.8, NH + 0.1, NW / 2)), befeuerung: (v) => lampen.dach[1].getWorldPosition(v) },
    DOTR: { ...naheTeile, gondel: 170, befeuerung: 170, netz: 330, kranplatz: 330, fundament: 330, blattbau: 330, turminnen: 110 },
    // Punkte im weggeschnittenen Sektor zählen beim Anklicken nicht
    hidden(p) {
      if (inSek(uFund, p.x, p.z) && p.y < 1.92 && p.y > -0.9 && Math.hypot(p.x, p.z) < 18.5) return true; if (p.y > 1.92 && p.y < TT && inSek(uTurm, p.x, p.z) && Math.hypot(p.x, p.z) > rAt(p.y) - wand(p.y) - 0.02) return true;
      if (p.y > TT) { const q = tilt.worldToLocal(p.clone()); if (q.x > -5.05 && q.x < 1.06 && inSek(uTrieb, q.y, q.z)) { const l = Math.abs(q.x + 4.4); return Math.hypot(q.y, q.z) > (l < 0.33 ? 0.912 : l < 0.51 ? 0.67 : 1.08); } q.y -= 0.9; if (q.x > 2.4 && q.x < 5.6 && inSek(uGen, q.y, q.z)) return Math.hypot(q.y, q.z) > 0.56; } return false;
    },
    wand: (p) => { const q = yaw.worldToLocal(p.clone()); return (q.z < 0 ? uAuf.value.x : uAuf.value.y) < 0.5; }, // stehende Hälfte bleibt anklickbar
    schnitt(x, camera, dt) {
      yaw.updateWorldMatrix(true, false); uGon.value.copy(yaw.matrixWorld).invert(); const z = blick.copy(camera.position).applyMatrix4(uGon.value).z; if (Math.abs(z) > 0.8) seite = Math.sign(z);
      const a = uAuf.value, k = Math.min(1, dt * 5); a.x += ((seite < 0 ? x : 0) - a.x) * k; a.y += ((seite > 0 ? x : 0) - a.y) * k; if (a.x < 0.002) a.x = 0; if (a.y < 0.002) a.y = 0;
      halb[0].visible = a.x < 0.2; halb[1].visible = a.y < 0.2; rand.visible = Math.max(a.x, a.y) > 0.25;
      for (const U of [uTrieb, uGen]) { const w = seite * 63 * D; if (Math.abs(w - U.dir) > 1e-3) { U.dir += (w - U.dir) * k; U.uD.value = U.dir; U.neu = true; } } // Schnitt durch Getriebe, Lager und Generator folgt dem Blick
    },
    set(b) {
      wind = b; const cp = Math.min(0.5926, b.cp / 0.82); // Axialer Induktionsfaktor aus cP = 4a(1−a)² (Strahltheorie), kleine Lösung. 0,82: Verluste an Blättern, Getriebe und Generator (Annahme)
      let lo = 0, hi = 1 / 3; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (4 * m * (1 - m) ** 2 < cp) lo = m; else hi = m; } aInd = lo; biegZ = 8 * Math.min(1, b.v ** 2 * 4 * aInd * (1 - aInd) / 88);
    },
    xray(camera, sel, INNER, alles) {
      wahl = sel; yaw.localToWorld(nacC.set(1.8, 2, 0)); nah = camera.position.distanceTo(nacC);
      const an = alles || nah < 75 || (sel && INNER.has(sel)) ? 1 : 0; innen = an;
      uTrieb.ziel = uGen.ziel = an; uTurm.ziel = alles || TURMAUF.has(sel) ? 1 : 0; uFund.ziel = alles || sel === 'fundament' ? 1 : 0; laengs = alles && nah > 110 && (!sel || ['nachlauf', 'blatt', 'turm'].includes(sel)); return an; // laengs: Strömung im Längsschnitt
    },
    night(n) { nacht = n; lu.uN.value = n; },
    tick(dt, now) {
      const ruht = !c.MOTION; if (ruht) now = 500; // ohne Animationen brennt die Befeuerung ruhig
      // Zeitlupe, sobald man den Triebstrang aus der Nähe ansieht: sonst verschwimmen die schnellen Zahnräder
      const zl = LUPE.has(wahl) || nah < 26 ? 0.1 : 1; lupe += (zl - lupe) * Math.min(1, dt * 3);
      nNow += (wind.n - nNow) * Math.min(1, dt * 0.6); const pv = pitchNow; pitchNow += Math.sign(wind.pitch - pitchNow) * Math.min(Math.abs(wind.pitch - pitchNow), dt * 7); vNow += (wind.v - vNow) * Math.min(1, dt * 1.5);
      if (c.MOTION) {
        ang += nNow * TAU / 60 * dt * lupe; rotor.rotation.x = langsam.rotation.x = ang; sonne1.rotation.x = ang * I1; sonne2.rotation.x = ang * I2; schnell.rotation.x = laeufer.rotation.x = Math.PI / 24 - ang * IG; /* Zahnlücke des Ritzels gegenüber dem Zahn des Rades */ kaefig.rotation.x = ang * 0.447; /* Rollenkranz: (1 − d·cos α / D) / 2 */ // im Uhrzeigersinn, von vorn gesehen
        park.dreh += nNow * TAU / 60 * dt; schalen.rotation.y += vNow / 3 / 0.36 * dt; /* gewölbte Seite voraus, gut ein Drittel des Windtempos */
        // Planeten: Stellung folgt aus Sonne und Träger, sodass die Zähne immer ineinandergreifen
        for (const { g, s, a } of planeten) { const T0 = s === ST[0] ? ang : ang * I1, S0 = s === ST[0] ? ang * I1 : ang * I2; const u = (a + T0 - S0) * s.zs / TAU; g.rotation.x = a + Math.PI - (0.5 - u) * TAU / s.zp; }
      }
      if (Math.abs(pv - pitchNow) > 1e-4 || pitchG[0].rotation.y !== -pitchNow * D) { pitchG.forEach((p) => { p.rotation.y = -pitchNow * D; }); pitchR.forEach((p) => { p.rotation.y = Math.PI / 16 + pitchNow * D * 142 / 16; }); } // Vorderkante dreht in den Wind
      const bz = biegt + (biegZ - biegt) * Math.min(1, dt * 1.2); if (Math.abs(bz - biegt) > 0.004) { biegt = bz; biegen(bz); }
      // Zur Ansicht des Azimutsystems schwenkt die Gondel langsam hin und her
      if (wahl === 'azimut') { if (ruht) tSch = 3; else tSch += dt; } else if (Math.abs(schwenk) < 0.003) tSch = 0; const sz = wahl === 'azimut' ? Math.sin(tSch * 0.22) * 14 * D : 0; schwenk += (sz - schwenk) * Math.min(1, dt * 1.2); yaw.rotation.y = schwenk; ritzel.forEach((r) => { r.rotation.y = r.userData.r0 + schwenk * AZI; });
      // Schnitte öffnen und schließen
      for (const U of Object.values(SEK)) { if (Math.abs(U.ziel * U.halb - U.v) < 1e-3) { if (U.v === U.ziel * U.halb && !U.neu) continue; U.v = U.ziel * U.halb; U.neu = false; } else U.v += (U.ziel * U.halb - U.v) * Math.min(1, dt * 4.5); U.uO.value = U.v; for (const m of U.netze) m.castShadow = U.v < 0.05; for (const [m, s] of U.flaechen) { m.visible = U.v > 0.02; m.castShadow = false; if (U.achse === 'x') m.rotation.x = U.dir + s * U.v; else m.rotation.y = -(U.dir + s * U.v); } }
      const tz = wahl === 'umrichter' && seite > 0 ? 1 : 0; tuer += (tz - tuer) * Math.min(1, dt * 3); tueren[0].rotation.y = -tuer * 1.9; tueren[1].visible = tuer < 0.5; deckel.visible = !innen; wange.visible = kw.visible = wahl !== 'azimut'; const da = innen || nah < 130; for (const g of [kaefig, sonne1, sonne2, schnell, gen]) g.visible = da; // hinter der geschlossenen Hülle nichts zeichnen
      { const z = wahl === 'blattbau' ? 16 : 0; blVorn.position.x += (z - blVorn.position.x) * Math.min(1, dt * 2.5); }
      arbeit.position.set(0.5, 6.5, seite * 8); arbeit.intensity += (nacht * innen * 26 - arbeit.intensity) * Math.min(1, dt * 4);
      // Aufzug fährt nur, wenn man in den Turm sieht
      if (uTurm.v > 0.02 && !ruht) tLift += dt; lift.position.y = 2.0 + 21 * (1 - Math.cos(tLift * 0.17));
      // Strom: Der Läuferkreis kehrt seine Richtung bei 1.000 U/min um (Schlupf)
      const an = wind.P > 0.02 ? 1 : 0, sl = wind.ng / 1000 - 1, lauf = (l, v, a) => { for (const u of l) { u.uPh.value = u.ph = (u.ph ?? u.off) + (ruht ? 0 : v * dt); u.uA.value += (a - u.uA.value) * Math.min(1, dt * 3); } };
      { lauf(strom.netz, 0.9, an); lauf(strom.laeufer, Math.sign(sl) * (0.25 + Math.min(0.7, Math.abs(sl) * 2.4)), an * Math.min(1, 0.35 + Math.abs(sl) * 4)); lauf(strom.ms, 0.8, an); lauf(strom.erde, 0.55, an); } for (const m of erdkabel) m.visible = wahl === 'netz';
      // Befeuerung: nachts nur, wenn ein Flugzeug in der Nähe ist (BNK). Am Tag aus, bei Auswahl zur Ansicht an.
      tFlug = nacht > 0.5 ? (tFlug + (ruht ? 0 : dt)) % 34 : 2; const fx = -2600 + tFlug / 34 * 5600, fnah = Math.abs(fx) < 1250; flieger.visible = nacht > 0.5; flieger.position.set(fx, 330, -820);
      const ph = (now / 1000) % 4, blink = ph < 1 || (ph >= 1.5 && ph < 2.5), hell = nacht > 0.5 ? (fnah ? 1 : 0) : wahl === 'befeuerung' ? 0.8 : 0; for (const q of flGlow) q.visible = (now / 1000) % 1.2 < 0.1;
      rl.uTurm.value += (hell - rl.uTurm.value) * Math.min(1, dt * 6); rl.uDach.value += ((blink ? hell : 0) - rl.uDach.value) * Math.min(1, dt * 14);
      for (const l of lampen.dach) l.material.emissiveIntensity = 0.05 + 1.6 * rl.uDach.value; for (const l of lampen.turm) l.material.emissiveIntensity = 0.05 + 1.2 * rl.uTurm.value;
      // Strömung
      rotor.getWorldPosition(hubW); lu.uH.value.copy(hubW); lu.uA.value += (aInd - lu.uA.value) * Math.min(1, dt * 1.5); if (c.MOTION) lu.uS.value += vNow * dt;
      lu.uW.value = ang; lu.uOm.value = nNow * TAU / 60 / Math.max(2, vNow); lu.uTip.value = biegt + SX - 81.5 * Math.sin(4 * D); // Blattspitze gegen die Nabe: Vorbiegung, Konus, Durchbiegung
      lu.uZopf.value += ((wahl === 'nachlauf' ? 1 : 0) - lu.uZopf.value) * Math.min(1, dt * 1.5);
      luft = wind.v >= 0.5 && (laengs || !(innen || uTurm.ziel || uFund.ziel || ['kranplatz', 'blattbau'].includes(wahl))); const zo = luft && !laengs ? Math.min(0.95, 0.5 + vNow / 18) : 0; lu.uO.value += (zo - lu.uO.value) * Math.min(1, dt * 4);
      lu.uSchnitt.value += ((luft && laengs ? 1 : 0) - lu.uSchnitt.value) * Math.min(1, dt * 3); profilNetz.visible = lu.uSchnitt.value > 0.01;
    },
  };
}
