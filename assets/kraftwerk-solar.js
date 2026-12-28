/* Solarpark: ein kompletter Trafo-Block mit 260 Modultischen, zehn Wechselrichtern, Trafostation, Übergabestation und 20-kV-Leitung.
   3D-Modell für „Kraftwerke von innen“. Maße in Metern, x = Osten, z = Süden, y = Höhe. Module nach Süden um 20° geneigt.
   Modul, Wechselrichter und Trafostation haben die Maße aus den Datenblättern; Reihenabstand und Lage der Gebäude sind so gewählt,
   dass der Flächenbedarf neuer Parks herauskommt (0,88 ha je MW). Es gibt kein einzelnes Vorbild. */
import { PV, pvBetrieb } from './kraftwerk-solar-inhalt.js';
export { PV, PV_QUELLEN, pvBetrieb, pvSchatten } from './kraftwerk-solar-inhalt.js';

export function modelPV(c) {
  const { T, D, M, renderer, world, scene, sun, mesh, reg, span, at, flow, V3 } = c;
  const TAU = Math.PI * 2, UP = V3(0, 1, 0);
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ---------- Raster des Parks ---------- */
  const TILT = 20 * D, ML = 2.278, MW = 1.134, MT = 0.03, GAP = 0.02, NC = 13;
  const TL = NC * MW + (NC - 1) * GAP, SL = 2 * ML + GAP;            // Tisch: 14,98 m lang, 4,58 m Schräge
  const NR = 26, PITCH = 7, LOW = 0.8, X0 = 3.6;                      // 26 Reihen, je 5 Tische links und rechts vom Weg
  const zLow = (i) => -91 + i * PITCH, xTab = (s, k) => s * (X0 + TL / 2 + k * (TL + 0.25));
  const FE = { x: 84, z0: -100, z1: 106, tor: 3 };                    // Zaun
  const ST = V3(16, 0, 95), UE = V3(-16, 0, 102.6), MA = V3(-16, 0, 128); // Trafostation, Übergabestation, Abzweigmast
  const PIT = [5, 89.5, 9, 91.3];                                     // aufgeschnittener Kabelgraben

  /* ---------- Materialien: je Bauteil eigene Kopie, damit beim Auswählen nur dieses Teil aufleuchtet ---------- */
  const memo = new Map();
  const own = (part, key, make) => { const k = part + '|' + key; if (!memo.has(k)) memo.set(k, make()); return memo.get(k); };
  const col = (m, hex, o) => { m.color.set(hex); return Object.assign(m, o); };
  const zink = (p) => own(p, 'zink', () => col(M.steel(), 0xa9afb5, { roughness: 0.48, metalness: 0.7 }));
  const lack = (p, hex) => own(p, 'lack' + hex, () => col(M.cab(), hex));
  const dunkel = (p) => own(p, 'dunkel', () => col(M.dark(), 0x24272c));
  const kupfer = (p) => own(p, 'kupfer', () => M.copper());
  const beton = (p) => own(p, 'beton', () => { const m = M.concrete(); m.vertexColors = false; m.color.set(0xb4b0a7); return m; });
  const glasklar = (o) => new T.MeshPhysicalMaterial({ color: 0xcfe6f2, roughness: 0.06, clearcoat: 1, transparent: true, depthWrite: false, side: T.DoubleSide, ...o });

  const canvasTex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const inst = (geo, mat, n, part, place, parent = world) => { const im = new T.InstancedMesh(geo, mat, n), o = new T.Object3D(); for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, i); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } parent.add(part ? reg(im, part) : im); return im; };
  // Gerade Leitungen mit engen Bögen
  const rohr = (pts, r, mat, part, parent = world, seg = 8) => {
    const v = pts.map((p) => V3(...p)), cp = new T.CurvePath();
    let a = v[0]; for (let i = 1; i < v.length; i++) { if (i === v.length - 1) { cp.add(new T.LineCurve3(a, v[i])); break; }
      const R = Math.min(r * 5, v[i].distanceTo(v[i - 1]) * 0.45, v[i].distanceTo(v[i + 1]) * 0.45), p = v[i].clone().lerp(v[i - 1], R / v[i].distanceTo(v[i - 1])), q = v[i].clone().lerp(v[i + 1], R / v[i].distanceTo(v[i + 1]));
      cp.add(new T.LineCurve3(a, p)); cp.add(new T.QuadraticBezierCurve3(p, v[i], q)); a = q; }
    const m = mesh(new T.TubeGeometry(cp, (pts.length - 1) * 10, r, seg), mat, part); parent.add(m); return m;
  };

  // Stromstreifen auf geraden Strecken: dünnes Prisma je Teilstück, uv.x in Metern, alle `ab` Meter ein Streifen
  const strom = (list, r, hex, ab, parent = world, o = {}) => {
    const po = [], uv = [], ix = [], a = V3(0, 0, 0), b = V3(0, 0, 0), d = V3(0, 0, 0), u = V3(0, 0, 0), w = V3(0, 0, 0);
    for (const q of (Array.isArray(list[0][0]) ? list : [list])) { let l = 0;
      for (let i = 1; i < q.length; i++) { a.set(...q[i - 1]); b.set(...q[i]); d.subVectors(b, a); const len = d.length(); if (len < 1e-5) continue; d.normalize(); a.addScaledVector(d, -r * 0.4); b.addScaledVector(d, r * 0.4);
        u.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(); w.crossVectors(d, u); const n = po.length / 3;
        for (let k = 0; k < 6; k++) { const c1 = Math.cos(k * TAU / 6) * r, s1 = Math.sin(k * TAU / 6) * r; for (const [e, m] of [[a, l], [b, l + len]]) { po.push(e.x + u.x * c1 + w.x * s1, e.y + u.y * c1 + w.y * s1, e.z + u.z * c1 + w.z * s1); uv.push(m, 0); } }
        for (let k = 0; k < 6; k++) { const e = n + k * 2, f = n + ((k + 1) % 6) * 2; ix.push(e, f, e + 1, f, f + 1, e + 1); } l += len; } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(po, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    return flow(g, r, hex, parent, 1 / ab, { deck: true, soft: true, ...o });
  };

  /* ---------- Beschriftung: nur sichtbar, solange das Bauteil gewählt ist ---------- */
  const LBL = {};
  const label = (part, txt, x, y, z, parent, h = 0.12, side = 0) => { // side −1: Text endet am Punkt, +1: beginnt dort
    const f = 44, cv = document.createElement('canvas'), g = cv.getContext('2d'), font = `600 ${f}px system-ui, "Segoe UI", sans-serif`; g.font = font;
    cv.width = Math.ceil(g.measureText(txt).width) + 44; cv.height = 72; g.font = font; g.fillStyle = 'rgba(12,14,20,.78)'; g.beginPath(); g.roundRect(0, 0, cv.width, 72, 22); g.fill(); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(txt, 22, 38);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, opacity: 0, toneMapped: false }));
    s.scale.set(h * cv.width / 72, h, 1); s.center.set(side < 0 ? 1 : side > 0 ? 0 : 0.5, 0.5); s.position.set(x, y, z); s.renderOrder = 12; s.visible = false; parent.add(s); (LBL[part] ||= []).push(s); return s;
  };

  /* ---------- Gelände: Wiese bleibt durchsichtig (darunter liegt die Landschaft), nur Schotterwege sind gezeichnet ---------- */
  const GX = [-95, -112, 95, 147], platten = [];
  {
    const S = 8, tex = canvasTex((GX[2] - GX[0]) * S, (GX[3] - GX[1]) * S, (g) => {
      const X = (x) => (x - GX[0]) * S, Z = (z) => (z - GX[1]) * S, feld = (x0, z0, x1, z1, r) => { g.beginPath(); g.roundRect(X(x0), Z(z0), (x1 - x0) * S, (z1 - z0) * S, r * S); g.fill(); };
      g.fillStyle = '#8f897d'; feld(-2.3, -96, 2.3, 147, 0.5); feld(-24, 86.6, 24, 91.8, 1.5); feld(11.5, 88, 20.5, 98.5, 1); feld(-19.5, 89, -12.5, 105.4, 1); feld(-20, 107, 3, 111, 1);
      const px = g.getImageData(0, 0, g.canvas.width, g.canvas.height), d = px.data; // Körnung nur auf dem Schotter
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 90) { const v = (rnd() - 0.5) * 46; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
      g.putImageData(px, 0, 0);
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(70,64,54,.28)'; for (const x of [-1.25, 0.75]) g.fillRect(X(x), Z(-96), 0.5 * S, 243 * S); // Fahrspuren
    });
    const platte = (x0, z0, x1, z1) => { const g = new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < 4; i++) { const x = p.getX(i) + (x0 + x1) / 2, z = p.getZ(i) + (z0 + z1) / 2; uv.setXY(i, (x - GX[0]) / (GX[2] - GX[0]), 1 - (z - GX[1]) / (GX[3] - GX[1])); }
      const m = at(new T.Mesh(g, new T.MeshLambertMaterial({ map: tex })), (x0 + x1) / 2, 0.03, (z0 + z1) / 2); m.userData.noShadow = true; world.add(m); platten.push(m); return m; };
    platte(GX[0], GX[1], GX[2], PIT[1]); platte(GX[0], PIT[3], GX[2], GX[3]); platte(GX[0], PIT[1], PIT[0], PIT[3]); platte(PIT[2], PIT[1], GX[2], PIT[3]);
  }
  const deckel = (() => { const [x0, z0, x1, z1] = PIT, src = platten[0].material.map, g = new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), p = g.attributes.position; // Deckel über dem Graben
    for (let i = 0; i < 4; i++) g.attributes.uv.setXY(i, (p.getX(i) + (x0 + x1) / 2 - GX[0]) / (GX[2] - GX[0]), 1 - (p.getZ(i) + (z0 + z1) / 2 - GX[1]) / (GX[3] - GX[1]));
    const m = at(new T.Mesh(g, new T.MeshLambertMaterial({ map: src })), (x0 + x1) / 2, 0.03, (z0 + z1) / 2); m.userData.noShadow = true; world.add(m); platten.push(m); return m; })();

  /* ---------- Module ---------- */
  // Eine Halbzelle: feine Silberfinger quer, 16 dünne Sammeldrähte längs
  const zelle = (g, x, y, w, h, fein) => {
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#15213f'); gr.addColorStop(1, '#0c1429'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    if (fein) { g.fillStyle = 'rgba(190,200,220,.20)'; for (let k = 1; k < 44; k++) g.fillRect(x, y + k * h / 44, w, 0.8); }
    g.fillStyle = fein ? 'rgba(214,220,230,.85)' : 'rgba(200,208,222,.2)'; for (let k = 0; k < 16; k++) g.fillRect(x + (k + 0.5) * w / 16 - (fein ? 0.7 : 0.35), y, fein ? 1.4 : 0.7, h);
  };
  const CW = 0.182, CH = 0.091, cx = (k) => (k - 2.5) * (CW + 0.002), cz = (r) => (r < 12 ? -1 : 1) * (0.012 + (r < 12 ? 11.5 - r : r - 11.5) * (CH + 0.0016)); // Zellmitten im Modul
  const modTex = canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#aeb4bd'; g.fillRect(0, 0, w, h); const e = 5; g.fillStyle = '#2b3344'; g.fillRect(e, e, w - 2 * e, h - 2 * e);
    for (let r = 0; r < 24; r++) for (let k = 0; k < 6; k++) zelle(g, (cx(k) - CW / 2) / MW * w + w / 2, (cz(r) - CH / 2) / ML * h + h / 2, CW / MW * w, CH / ML * h, false);
  });
  const vorn = new T.MeshPhysicalMaterial({ map: modTex, emissiveMap: modTex, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.6 });
  const hinten = new T.MeshPhysicalMaterial({ map: modTex, emissiveMap: modTex, roughness: 0.32, color: 0x9aa3b2 });
  const alu = new T.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.36, metalness: 0.85 });
  const modMats = [alu, alu, vorn, hinten, alu, alu], modGeo = new T.BoxGeometry(MW, MT, ML);
  const tables = [];
  for (let i = 0; i < NR; i++) for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const g = new T.Group(); g.position.set(xTab(s, k), LOW, zLow(i)); g.rotation.x = TILT; world.add(g); g.updateMatrixWorld(true); tables.push({ g, i, s, k, xc: g.position.x }); }
  const hero = tables.find((t) => t.i === NR - 1 && t.s === -1 && t.k === 0), HK = 7; // Schaumodul: vorderste Reihe, erster Tisch links vom Weg, obere Modulreihe
  const mx = (k) => -TL / 2 + MW / 2 + k * (MW + GAP), mz = (r) => -ML / 2 - r * (ML + GAP);
  const im = new T.InstancedMesh(modGeo, modMats, tables.length * NC * 2 - 1);
  { const m4 = new T.Matrix4(), o = new T.Matrix4(); let n = 0; for (const t of tables) for (let r = 0; r < 2; r++) for (let k = 0; k < NC; k++) { if (t === hero && r === 1 && k === HK) continue; im.setMatrixAt(n++, m4.multiplyMatrices(t.g.matrixWorld, o.makeTranslation(mx(k), MT / 2, mz(r)))); } }
  im.frustumCulled = false; world.add(reg(im, 'modul'));

  /* ---------- Schaumodul: hebt ab, öffnet sich in seine Schichten oder zeigt die Rückseite ---------- */
  const P = new T.Group(); P.position.set(mx(HK), MT / 2, mz(1)); hero.g.add(P);
  const zu = mesh(modGeo, modMats, 'modul'); P.add(zu);
  const L = []; // Schichten: { g, y0 (geschlossen), y1 (geöffnet) }
  const schicht = (y0, y1) => { const g = new T.Group(); P.add(g); L.push({ g, y0, y1 }); return g; };
  const auf = new T.Group(); P.add(auf);
  const zellMat = (() => { const t = canvasTex(256, 128, (g, w, h) => zelle(g, 0, 0, w, h, true)); return new T.MeshPhysicalMaterial({ map: t, emissiveMap: t, roughness: 0.3, clearcoat: 0.6 }); })();
  const silber = own('modul', 'silber', () => new T.MeshStandardMaterial({ color: 0xd5dae0, roughness: 0.3, metalness: 0.85 }));
  const boxen = [], klar2 = [];
  {
    const rahmen = schicht(0, 0), q = 0.012; // Alurahmen, innen hohl
    for (const s of [-1, 1]) { span(s < 0 ? -MW / 2 : MW / 2 - q, s < 0 ? -MW / 2 + q : MW / 2, -MT / 2, MT / 2, -ML / 2, ML / 2, alu, 'modul', rahmen); span(-MW / 2 + q, MW / 2 - q, -MT / 2, MT / 2, s < 0 ? -ML / 2 : ML / 2 - q, s < 0 ? -ML / 2 + q : ML / 2, alu, 'modul', rahmen); }
    const platte = (g, d, m, part = 'modul') => { klar2.push(m); m.userData.o = m.opacity; const o = mesh(new T.BoxGeometry(MW - 0.026, d, ML - 0.026), m, part); o.userData.noShadow = true; g.add(o); return o; };
    const rueck = schicht(0.0035, 0.3); platte(rueck, 0.002, glasklar({ opacity: 0.2 })).renderOrder = 1;
    platte(schicht(0.0052, 0.52), 0.0006, glasklar({ color: 0xf6efdf, opacity: 0.2, roughness: 0.6, clearcoat: 0 })).renderOrder = 2;
    const zl = schicht(0.0066, 0.76);
    inst(new T.BoxGeometry(CW, 0.0014, CH), zellMat, 144, 'modul', (o, i) => o.position.set(cx(i % 6), 0, cz(Math.floor(i / 6))), zl);
    for (let k = 0; k < 3; k++) for (const e of [-1, 1]) span(cx(2 * k) - CW / 2 + 0.01, cx(2 * k + 1) + CW / 2 - 0.01, -0.0005, 0.0005, e * 1.117 - 0.003, e * 1.117 + 0.003, silber, 'modul', zl); // Querverbinder außen
    for (const [a, b] of [[0, 0], [1, 2], [3, 4], [5, 5]]) span(cx(a) - 0.08, cx(b) + 0.08, -0.0005, 0.0005, -0.003, 0.003, silber, 'modul', zl); // Mitte: Minus, zwei Verbindungen von Teilstrang zu Teilstrang, Plus
    platte(schicht(0.0082, 1.0), 0.0006, glasklar({ color: 0xf6efdf, opacity: 0.2, roughness: 0.6, clearcoat: 0 })).renderOrder = 3;
    platte(schicht(0.0102, 1.24), 0.002, glasklar({ opacity: 0.22 })).renderOrder = 5;
    // Drei Anschlussdosen in der Modulmitte, je eine Bypass-Diode, durchsichtiger Deckel
    const du = own('dose', 'du', () => col(M.dark(), 0x17191d, { metalness: 0.1 })), diode = own('dose', 'diode', () => new T.MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.35 })), cu = kupfer('dose');
    for (let k = 0; k < 3; k++) { const x = (cx(2 * k) + cx(2 * k + 1)) / 2, b = new T.Group(); b.position.set(x, -0.001, 0); rueck.add(b); boxen.push(x);
      span(-0.06, 0.06, -0.003, 0, -0.032, 0.032, du, 'dose', b); for (const s of [-1, 1]) { span(s < 0 ? -0.06 : 0.056, s < 0 ? -0.056 : 0.06, -0.02, -0.003, -0.032, 0.032, du, 'dose', b); span(-0.056, 0.056, -0.02, -0.003, s < 0 ? -0.032 : 0.028, s < 0 ? -0.028 : 0.032, du, 'dose', b); span(s < 0 ? -0.048 : 0.02, s < 0 ? -0.02 : 0.048, -0.0055, -0.003, -0.02, 0.02, cu, 'dose', b); }
      const dk = mesh(new T.CylinderGeometry(0.006, 0.006, 0.028, 16).rotateZ(Math.PI / 2), k ? diode : own('dose', 'aktiv', () => new T.MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.35 })), 'dose'); b.add(at(dk, 0, -0.011, 0)); if (!k) boxen.aktiv = dk.material;
      b.add(at(mesh(new T.CylinderGeometry(0.0063, 0.0063, 0.004, 16).rotateZ(Math.PI / 2), own('dose', 'ring', () => new T.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.4 })), 'dose'), 0.008, -0.011, 0));
      for (const s of [-1, 1]) b.add(at(mesh(new T.CylinderGeometry(0.0012, 0.0012, 0.02, 8).rotateZ(Math.PI / 2), own('dose', 'silber', () => silber.clone()), 'dose'), s * 0.023, -0.011, 0));
      const lid = mesh(new T.BoxGeometry(0.12, 0.0015, 0.064), glasklar({ opacity: 0.16 }), 'dose'); lid.userData.noShadow = true; b.add(at(lid, 0, -0.0208, 0)); }
    // Anschlussleitungen mit Steckern (Plus 400 mm, Minus 200 mm)
    const kab = own('dose', 'kabel', () => new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6 }));
    for (const [x, s, len] of [[boxen[0], -1, 0.2], [boxen[2], 1, 0.4]]) { const y = -0.011; rohr([[x + s * 0.06, y, 0.015], [x + s * 0.1, y, 0.015], [x + s * 0.1, y, 0.015 + len]], 0.003, kab, 'dose', rueck);
      rueck.add(at(mesh(new T.CylinderGeometry(0.008, 0.008, 0.045, 14).rotateX(Math.PI / 2), kab, 'dose'), x + s * 0.1, y, 0.035 + len)); rueck.add(at(mesh(new T.CylinderGeometry(0.0098, 0.0098, 0.012, 6).rotateX(Math.PI / 2), kab, 'dose'), x + s * 0.1, y, 0.03 + len)); }
  }
  boxen.klar = klar2; boxen.aktiv.userData.lampMat = true;
  for (const l of L) { P.remove(l.g); auf.add(l.g); }
  const zellSch = L[3].g, rueckSch = L[1].g;
  // Strom im Modul: drei Teilstränge, jeder in der oberen und unteren Modulhälfte parallel
  const teil = (k, y) => [-1, 1].map((e) => { const a = cx(2 * k), b = cx(2 * k + 1); return [...(k ? [[(cx(2 * k - 1) + a) / 2, y, e * 0.02]] : []), [a, y, e * 0.02], [a, y, e * 1.1], [b, y, e * 1.1], [b, y, e * 0.02], ...(k < 2 ? [[(b + cx(2 * k + 2)) / 2, y, e * 0.02]] : [])]; }); // technische Richtung: von Minus (Dose 1) nach Plus (Dose 3)
  const FM = { t1: strom(teil(0, 0.012), 0.0085, 0xffb52e, 0.45, zellSch), t23: strom([...teil(1, 0.012), ...teil(2, 0.012)], 0.0085, 0xffb52e, 0.45, zellSch),
    r23: strom([...teil(1, -0.008), ...teil(2, -0.008)], 0.0085, 0xffb52e, 0.45, rueckSch), diode: strom([[boxen[0] - 0.13, -0.012, 0], [boxen[2] - 0.45, -0.012, 0]], 0.0075, 0xff7a1a, 0.12, rueckSch) };
  // Schatten auf dem ersten Teilstrang (nur in der Ansicht der Anschlussdosen)
  const schatten = new T.Mesh(new T.PlaneGeometry(2 * CW + 0.004, 2.2).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })); schatten.position.set(boxen[0], -0.0012, 0); schatten.renderOrder = 6; schatten.userData.fx = true; rueckSch.add(schatten);
  ['Alurahmen', 'Rückglas, 2 mm', 'Einbettfolie', '144 Halbzellen', 'Einbettfolie', 'Frontglas, 2 mm'].forEach((t, i) => label('modul', t, -MW / 2 - 0.06, 0, ML / 2 - 0.1, L[i].g, 0.13, -1));
  label('dose', 'verschatteter Teilstrang', boxen[0], -0.03, 0.62, rueckSch, 0.062); label('dose', 'Diode leitet Strom vorbei', boxen[0] + 0.02, -0.05, -0.1, rueckSch, 0.062);

  /* ---------- Zelle unter der Lupe: Schnitt durch eine TOPCon-Zelle, Dicken nicht maßstäblich ---------- */
  const Z = new T.Group(), zM = []; world.add(Z);
  const ZW = 2.4, ZT = 1.44, NX = 40, NZ = 24, PY = 0.055;                                       // Breite, Tiefe, Netz, Höhe der Pyramiden
  const pyr = (i, j) => (i % 2 && j % 2 ? PY : 0);
  const Y = { fr: 0, sn: 0.07, po: 0.12, ox: 0.24, si: 0.27, em: 0.92, ar: 1.0, top: 1.05 };     // Unterkanten der Schichten
  {
    const block = (y0, y1, z0, z1) => { const po = [], ix = [], w = NX + 1, id = (i, j, o) => (j * w + i) * 2 + o; // geschlossener Körper mit Pyramidenflächen
      for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = (i / NX - 0.5) * ZW, z = (j / NZ - 0.5) * ZT, p = pyr(i, j); po.push(x, y0 + (z0 ? p : 0), z, x, y1 + (z1 ? p : 0), z); }
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = id(i, j, 1), b = id(i + 1, j, 1), e = id(i, j + 1, 1), f = id(i + 1, j + 1, 1); if ((i + j) % 2) ix.push(a, e, b, b, e, f, a - 1, b - 1, e - 1, b - 1, f - 1, e - 1); else ix.push(a, e, f, a, f, b, a - 1, f - 1, e - 1, a - 1, b - 1, f - 1); }
      for (let i = 0; i < NX; i++) { let a = id(i, NZ, 0), b = id(i + 1, NZ, 0); ix.push(a, b, b + 1, a, b + 1, a + 1); a = id(i, 0, 0); b = id(i + 1, 0, 0); ix.push(a, b + 1, b, a, a + 1, b + 1); }
      for (let j = 0; j < NZ; j++) { let a = id(NX, j, 0), b = id(NX, j + 1, 0); ix.push(a, a + 1, b + 1, a, b + 1, b); a = id(0, j, 0); b = id(0, j + 1, 0); ix.push(a, b + 1, a + 1, a, b, b + 1); }
      let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(po, 3)); g.setIndex(ix); g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
    const lage = (y0, y1, a, b, hex, o = {}) => { const m = mesh(block(y0, y1, a, b), new T.MeshPhysicalMaterial({ color: hex, roughness: 0.45, ...o }), 'zelle'); m.userData.noShadow = !!o.transparent; Z.add(m); return m; };
    lage(Y.sn, Y.po, 0, 0, 0x3f6fc4); lage(Y.po, Y.ox, 0, 0, 0x4b93c9); lage(Y.ox, Y.si, 0, 0, 0xf2f3ee);
    lage(Y.si, Y.em, 0, 1, 0x8791ab, { transparent: true, opacity: 0.55, depthWrite: false }).renderOrder = 3;
    lage(Y.em, Y.ar, 1, 1, 0xe0714a, { transparent: true, opacity: 0.8, depthWrite: false }).renderOrder = 7; lage(Y.ar, Y.top, 1, 1, 0x2b57c0, { transparent: true, opacity: 0.6, depthWrite: false }).renderOrder = 8;
    const ag = own('zelle', 'ag', () => new T.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.3, metalness: 0.8 }));
    for (const x of [-0.84, 0, 0.84]) { span(x - 0.05, x + 0.05, Y.em + 0.05, Y.top + 0.14, -ZT / 2, ZT / 2, ag, 'zelle', Z); span(x - 0.05, x + 0.05, Y.fr - 0.02, Y.ox - 0.03, -ZT / 2, ZT / 2, ag, 'zelle', Z); }
    for (const [y0, y1] of [[Y.top + 0.14, Y.top + 0.2], [Y.fr - 0.08, Y.fr - 0.02]]) span(-ZW / 2, ZW / 2, y0, y1, 0.3, 0.42, ag, 'zelle', Z); // Sammeldraht
    const X = ZW / 2, yo = Y.top + 0.17, yu = Y.fr - 0.05, W = [[X, yu, 0.36], [X + 0.4, yu, 0.36], [X + 0.4, yo, 0.36], [X, yo, 0.36]];
    rohr(W, 0.022, kupfer('zelle'), 'zelle', Z);
    FM.draht = strom(W, 0.034, 0x59b4ff, 0.5, Z);
    const li = [['Silberfinger vorn (+)', 1.2], ['Antireflexschicht', 1.07], ['p-Schicht, Bor', 0.94], ['n-Silizium, ca. 0,13 mm', 0.58], ['Tunneloxid, ca. 1,5 nm', 0.31], ['n-Polysilizium, Phosphor', 0.19], ['Antireflexschicht hinten', 0.07], ['Silberfinger hinten (−)', -0.05]];
    li.forEach(([t, y]) => label('zelle', t, -ZW / 2 - 0.06, y, ZT / 2, Z, 0.105, -1));
    label('zelle', 'Elektronen im äußeren Kreis', X + 0.45, yo + 0.17, 0.36, Z, 0.1, -1);
  }
  // Teilchen: Elektronen (blau, −) nach hinten, Löcher (rot, +) nach vorn; Licht als Wellenpakete
  const NP = 14, IR = [6, 12]; // zwei Wellenpakete sind Infrarot: zu wenig Energie, sie gehen hindurch
  const zeichen = (f, t) => canvasTex(64, 64, (g) => { g.fillStyle = f; g.beginPath(); g.arc(32, 32, 28, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#fff'; g.fillRect(16, 28, 32, 8); if (t) g.fillRect(28, 16, 8, 32); });
  const punkte = (tex) => { const p = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(NP * 3), 3)), new T.PointsMaterial({ map: tex, size: 0.42, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); p.renderOrder = 9; p.frustumCulled = false; p.userData.fx = true; Z.add(p); return p; };
  const el = punkte(zeichen('#2f7fe8', 0)), lo = punkte(zeichen('#e2452f', 1));
  const welle = new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => { const t = i / 32; return V3(Math.sin(t * 5 * TAU) * 0.035 * Math.sin(t * Math.PI), t * 0.42, 0); })), 64, 0.009, 5);
  const licht = new T.InstancedMesh(welle, new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NP); licht.frustumCulled = false; licht.userData.fx = true; licht.renderOrder = 9; Z.add(licht);
  const photon = Array.from({ length: NP }, (_, i) => { const ir = IR.includes(i), t = rnd(), x = (((i * 5) % NP + 0.5) / NP - 0.5) * (ZW - 0.3); // blaues Licht wird oben geschluckt, rotes erst tief im Silizium
    licht.setColorAt(i, new T.Color(ir ? 0x9b2d3c : t < 0.33 ? 0x58a6ff : t < 0.66 ? 0xffe14d : 0xff7a4d)); return { ir, lang: ir ? 1.6 : t < 0.33 ? 0.72 : t < 0.66 ? 0.9 : 1.05, x: Math.abs(x - Math.round(x / 0.84) * 0.84) < 0.09 ? x + 0.16 : x, z: (rnd() - 0.5) * (ZT - 0.3), y: Y.em - 0.06 - t * 0.5, f: i / NP }; });
  const faden = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(24), 3)), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })); faden.frustumCulled = false; world.add(faden);
  Z.traverse((o) => { if (o !== Z) zM.push(o); });
  const mP = hero.g.localToWorld(V3(mx(HK), MT, mz(1))), Zpos = mP.clone().add(V3(0, 1.25, 0.9));
  { const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]], a = faden.geometry.attributes.position; e.forEach(([sx, sz], i) => { const p = hero.g.localToWorld(V3(mx(HK) + cx(2) + sx * CW / 2, MT + 0.002, mz(1) + cz(18) + sz * CH / 2)); a.setXYZ(i * 2, p.x, p.y, p.z); a.setXYZ(i * 2 + 1, Zpos.x + sx * ZW / 2, Zpos.y - 0.08, Zpos.z + sz * ZT / 2); }); }
  Z.position.copy(Zpos);
  const teilchen = (ph) => { const m4 = new T.Matrix4(), q = new T.Quaternion(), e = el.geometry.attributes.position, h = lo.geometry.attributes.position, s = V3(1, 1, 1), p = V3(0, 0, 0), weg = (a, b, t) => a + (b - a) * t;
    photon.forEach((o, i) => { const f = (o.f + ph) % 1, A = o.ir ? 1 : 0.38, t = Math.min(1, f / A), y0 = Y.top + 1.1, y = weg(y0, o.ir ? -0.9 : o.y, t); s.setScalar(f < A ? 1 : 0.0001); s.y *= o.lang; licht.setMatrixAt(i, m4.compose(p.set(o.x, y, o.z), q, s));
      if (o.ir || f < A) { e.setXYZ(i, 0, -99, 0); h.setXYZ(i, 0, -99, 0); return; }
      const u = (f - A) / (1 - A), a = Math.min(1, u / 0.62), b = Math.max(0, (u - 0.62) / 0.38), xf = Math.round(o.x / 0.84) * 0.84; // erst senkrecht zur Schicht, dann seitlich zum Finger
      e.setXYZ(i, weg(o.x - 0.05 * a, xf, b), weg(o.y, Y.po + 0.06, a), o.z); h.setXYZ(i, weg(o.x + 0.05 * a, xf, b), weg(o.y, Y.em + 0.06, a), o.z); });
    e.needsUpdate = h.needsUpdate = licht.instanceMatrix.needsUpdate = true; };
  teilchen(0.3);

  /* ---------- Unterkonstruktion: gerammte Pfosten, Sparren, Pfetten, Streben, Klemmen ---------- */
  {
    const st = zink('gestell'), nT = tables.length, PX = [-6.4, -3.2, 0, 3.2, 6.4], ZP = [-0.45, -ML + 0.45, -ML - GAP - 0.45, -SL + 0.45], ZF = [-0.95, -3.55];
    const rest = tables.filter((t) => t !== hero), m4 = new T.Matrix4(), o = new T.Object3D();
    const amTisch = (geo, list, per, place, mat = st) => { const q = new T.InstancedMesh(geo, mat, list.length * per); let n = 0; for (const t of list) for (let k = 0; k < per; k++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, k); o.updateMatrix(); q.setMatrixAt(n++, m4.multiplyMatrices(t.g.matrixWorld, o.matrix)); } q.frustumCulled = false; world.add(reg(q, 'gestell')); };
    const kopf = (z) => LOW - z * Math.sin(TILT) - 0.21 * Math.cos(TILT), fuss = (z) => z * Math.cos(TILT) - 0.21 * Math.sin(TILT); // Pfostenkopf unter dem Sparren
    const pfosten = (geo, list) => { const n = PX.length * 2, q = new T.InstancedMesh(geo, st, list.length * n); let i = 0; for (const t of list) for (const x of PX) for (const z of ZF) { const h = kopf(z) + 0.25; o.rotation.set(0, 0, 0); o.position.set(t.xc + x, h / 2 - 0.25, zLow(t.i) + fuss(z)); o.scale.set(1, h, 1); o.updateMatrix(); q.setMatrixAt(i++, o.matrix); } q.frustumCulled = false; world.add(reg(q, 'gestell')); };
    // C-Profil: Steg, zwei Flansche, umgebogene Kanten (Achse y, Länge 1)
    const cProfil = (b, h, t) => { const s = new T.Shape([[0, 0], [b, 0], [b, t * 5], [b - t, t * 5], [b - t, t], [t, t], [t, h - t], [b - t, h - t], [b - t, h - t * 5], [b, h - t * 5], [b, h], [0, h]].map(([x, y]) => new T.Vector2(x - b / 2, y - h / 2))); return new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateX(Math.PI / 2); };
    pfosten(new T.BoxGeometry(0.07, 1, 0.1), rest); pfosten(cProfil(0.07, 0.12, 0.004), [hero]);
    amTisch(new T.BoxGeometry(TL + 0.1, 0.06, 0.05), rest, 4, (q, k) => q.position.set(0, -0.031, ZP[k])); amTisch(cProfil(0.05, 0.06, 0.003).rotateZ(Math.PI / 2), [hero], 4, (q, k) => { q.position.set(0, -0.031, ZP[k]); q.scale.x = TL + 0.1; });
    amTisch(new T.BoxGeometry(0.07, 0.14, SL - 0.3), rest, 5, (q, k) => q.position.set(PX[k], -0.132, -SL / 2)); amTisch(cProfil(0.07, 0.14, 0.004).rotateX(Math.PI / 2), [hero], 5, (q, k) => { q.position.set(PX[k], -0.132, -SL / 2); q.scale.z = SL - 0.3; });
    { // Schrägstrebe vom hinteren Pfosten zum Sparren
      const y1 = kopf(ZF[1]) - 0.75, z1 = fuss(ZF[1]), zs = -2.25, y2 = kopf(zs) + 0.09, z2 = fuss(zs), dy = y2 - y1, dz = z2 - z1, len = Math.hypot(dy, dz), n = 5, q = new T.InstancedMesh(new T.BoxGeometry(0.05, 0.05, len), st, nT * n); let i = 0;
      for (const t of tables) for (const x of PX) { o.scale.set(1, 1, 1); o.position.set(t.xc + x + 0.062, (y1 + y2) / 2, zLow(t.i) + (z1 + z2) / 2); o.rotation.set(-Math.atan2(dy, dz), 0, 0); o.updateMatrix(); q.setMatrixAt(i++, o.matrix); } q.frustumCulled = false; world.add(reg(q, 'gestell')); }
    // Klemmen zwischen den Modulen, nur in den beiden vordersten Reihen neben dem Weg
    amTisch(new T.BoxGeometry(0.045, 0.012, 0.07), tables.filter((t) => t.i > NR - 3 && t.k < 2), 48, (q, k) => q.position.set(-TL / 2 + (Math.floor(k / 4) + 1) * (MW + GAP) - GAP / 2, MT + 0.006, ZP[k % 4]), own('gestell', 'klemme', () => col(M.steel(), 0xc9ced4)));
    label('gestell', 'Pfette', -1.6, -0.06, ZP[1], hero.g, 0.13); label('gestell', 'Sparren', PX[2] - 0.0, -0.2, -1.1, hero.g, 0.13); label('gestell', 'Rammpfosten', hero.xc + PX[1], 0.45, zLow(hero.i) + fuss(ZF[0]), world, 0.13); label('gestell', 'Strebe', hero.xc + PX[3], 1.15, zLow(hero.i) + fuss(-2.8), world, 0.13);
  }

  /* ---------- Strings: Solarkabel unter den Tischen zum Weg, dort im Kabelkanal zum Wechselrichter ---------- */
  const wrZ = (j) => zLow(2 + 5 * j) - 5.65, wrX = 2.95, zKab = -3.7, XK = 4.86; // Wechselrichter j = 0..4 je Seite; die Kabel laufen an den hinteren Pfosten hinunter
  const FS = [];
  {
    const ka = own('string', 'kabel', () => new T.MeshStandardMaterial({ color: 0x141519, roughness: 0.6 })), rinne = zink('string');
    const kp = V3(0, -0.25, zKab).applyAxisAngle(V3(1, 0, 0), TILT), yk = LOW + kp.y, dz = kp.z, X1 = X0 + 5 * TL + 1, rows = [];
    for (let i = 0; i < NR; i++) for (const s of [-1, 1]) rows.push([i, s]);
    inst(new T.CylinderGeometry(0.028, 0.028, 1, 7).rotateZ(Math.PI / 2), ka, rows.length, 'string', (o, n) => { const [i, s] = rows[n]; o.position.set(s * (XK + X1 - 1) / 2, yk, zLow(i) + dz); o.scale.x = X1 - 1 - X0 - 0.2; }); // Kabelbündel je Reihe
    inst(new T.CylinderGeometry(0.02, 0.02, 1, 7), ka, rows.length, 'string', (o, n) => { const [i, s] = rows[n]; o.position.set(s * (XK), (yk + 0.1) / 2, zLow(i) + dz); o.scale.y = yk - 0.1; });
    const jr = (i, k) => Math.floor((i * 5 + k) / 26), ziele = (i) => [...new Set([jr(i, 0), jr(i, 4)])]; // je Seite 130 Strings, 26 für jeden Wechselrichter; jede fünfte Reihe teilt sich auf zwei Geräte auf
    for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { const r = rows.filter(([i, q]) => q === s && ziele(i).includes(j)).map(([i]) => zLow(i) + dz); span(s * (XK) - 0.11, s * (XK) + 0.11, 0.03, 0.13, Math.min(...r) - 0.15, Math.max(...r, wrZ(j)) + 0.15, rinne, 'string', world); // Kabelkanal
      span(Math.min(s * wrX, s * XK), Math.max(s * wrX, s * XK), 0.03, 0.13, wrZ(j) - 0.35, wrZ(j) + 0.35, rinne, 'string', world); }
    FS.push(strom(rows.flatMap(([i, s]) => { const x = s * (XK), z = zLow(i) + dz; return ziele(i).map((j, n) => [...(n ? [] : [[s * (X1 - 1), yk, z], [x, yk, z]]), [x, 0.17, z], [x, 0.17, wrZ(j)], [s * (wrX + 0.1), 0.17, wrZ(j)]]); }), 0.045, 0xffb52e, 9));
    // Ein String im Detail: der Strom läuft durch alle 26 Module des Tisches, untere Reihe hin, obere Reihe zurück
    const y = MT + 0.02, a = -mx(0), pfad = [[-hero.xc - XK, -0.26, zKab + 0.12], [a + 0.25, -0.26, zKab + 0.12], [a + 0.25, -0.06, mz(0)], [a, y, mz(0)], [-a, y, mz(0)], [-a, y, mz(1)], [a, y, mz(1)], [a, -0.26, zKab], [-hero.xc - XK, -0.26, zKab]]; // vom Minuskabel durch alle Module zum Pluskabel
    FM.string = strom(pfad, 0.03, 0xff8a1a, 2.4, hero.g);
    const v2 = (k, r) => V3(mx(k), -0.02, mz(r)); // Modulleitungen: Plusdose des einen zur Minusdose des nächsten Moduls
    const leit = []; for (let r = 0; r < 2; r++) for (let k = 0; k < NC - 1; k++) { const p = v2(k, r).add(V3(0.42, 0, 0)), q = v2(k + 1, r).add(V3(-0.42, 0, 0)); leit.push(new T.TubeGeometry(new T.QuadraticBezierCurve3(p, p.clone().add(q).multiplyScalar(0.5).add(V3(0, -0.06, 0.05)), q), 8, 0.007, 5)); }
    for (const g of leit) hero.g.add(mesh(g, ka, 'string'));
    rohr([[mx(0) - 0.42, -0.02, mz(0)], [mx(0) - 0.48, -0.06, mz(0)], [mx(0) - 0.48, -0.06, mz(1)], [mx(0) - 0.42, -0.02, mz(1)]], 0.007, ka, 'string', hero.g, 5); // von der unteren zur oberen Modulreihe
    rohr([[mx(NC - 1) + 0.42, -0.02, mz(0)], [a + 0.5, -0.06, mz(0)], [a + 0.5, -0.24, zKab + 0.06]], 0.007, ka, 'string', hero.g, 5); rohr([[mx(NC - 1) + 0.42, -0.02, mz(1)], [a + 0.5, -0.06, mz(1)], [a + 0.5, -0.24, zKab - 0.06]], 0.007, ka, 'string', hero.g, 5); // Minus und Plus des Strings zum Kabelbündel
    inst(new T.BoxGeometry(0.11, 0.022, 0.06), own('string', 'dose', () => col(M.dark(), 0x17191d)), 78, 'string', (o, n) => { const r = Math.floor(n / 39), k = Math.floor((n % 39) / 3); o.position.set(mx(k) + (n % 3 - 1) * 0.368, -0.012, mz(r)); if (r === 1 && k === HK) o.scale.setScalar(0.001); }, hero.g);
    label('string', '26 Module in Reihe: ca. 1.100 V', 0, 0.3, mz(0), hero.g, 0.3); label('string', 'Kabelkanal', -XK, 0.75, zLow(NR - 1) - 5.6, world, 0.26);
  }

  /* ---------- Wechselrichter: zehn Geräte an den Reihenenden, eines mit Innenleben ---------- */
  const HW = { x: -wrX, z: wrZ(4) }, WR = new T.Group(), led = own('wechselrichter', 'led', () => new T.MeshStandardMaterial({ color: 0x0c3318, emissive: 0x39ff7a, emissiveIntensity: 0.6 })); led.userData.lampMat = true;
  let wellen = null;
  {
    const p = 'wechselrichter', st = zink(p), hell = lack(p, 0xdfe2e5), dk = dunkel(p);
    for (const s of [-1, 1]) for (let j = 0; j < 5; j++) {
      const da = s === -1 && j === 4, g = da ? WR : new T.Group(); g.position.set(s * wrX, 0, wrZ(j)); g.rotation.y = -s * Math.PI / 2; world.add(g); // Front zum Weg
      for (const x of [-0.62, 0.62]) span(x - 0.035, x + 0.035, 0.03, 1.95, -0.3, -0.23, st, p, g);
      for (const y of [0.78, 1.42]) span(-0.585, 0.585, y - 0.03, y + 0.03, -0.29, -0.24, st, p, g);
      const dach = span(-0.72, 0.72, 1.95, 1.975, -0.34, 0.5, st, p, g); dach.rotation.x = 0.1; dach.position.y += 0.05;
      const hs = 0.13; // Kühlkörper hinten, davor das Gehäuse (1.048 × 732 × 395 mm)
      inst(new T.BoxGeometry(0.006, 0.6, hs - 0.02), dk, da ? 58 : 20, p, (o, k) => o.position.set(-0.47 + k * 0.94 / (da ? 57 : 19), 1.05, -0.24 + hs / 2), g);
      const geh = da ? mesh(new T.RoundedBoxGeometry(1.048, 0.732, 0.265, 3, 0.03), Object.assign(M.shell(0xdfe2e5), {}), p, { shell: true }) : mesh(new T.RoundedBoxGeometry(1.048, 0.732, 0.265, 3, 0.03), hell, p); g.add(at(geh, 0, 1.05, -0.11 + 0.1325));
      span(-0.08, 0.08, 1.24, 1.245, 0.1555, 0.158, dk, p, g); for (let k = 0; k < 3; k++) { const l = at(mesh(new T.CylinderGeometry(0.008, 0.008, 0.004, 10).rotateX(Math.PI / 2), led, p), -0.05 + k * 0.05, 1.21, 0.158); g.add(l); }
      inst(new T.CylinderGeometry(0.009, 0.009, 0.05, 8), dk, 56, p, (o, k) => o.position.set(-0.46 + (k % 28) * 0.025, 0.66, 0.0 + Math.floor(k / 28) * 0.05), g); // 28 Eingänge, je Plus und Minus
      for (const x of [-0.3, 0.0]) g.add(at(mesh(new T.CylinderGeometry(0.03, 0.03, 0.03, 16), lack(p, 0xc23a2c), p), x, 0.668, 0.11)); // DC-Trennschalter
      g.add(at(mesh(new T.CylinderGeometry(0.05, 0.05, 0.1, 18), dk, p), 0.38, 0.634, 0.03)); rohr([[0.38, 0.6, 0.03], [0.38, 0.35, 0.03], [0.38, 0.35, -0.06], [0.38, 0.0, -0.06]], 0.036, dk, p, g);
      rohr([[-0.12, 0.63, 0.02], [-0.12, 0.16, 0.02]], 0.06, own('string', 'kabel', () => 0), 'string', g);
    }
    const g = WR, cu = kupfer(p), gruen = lack(p, 0x1f6b45), blau = lack(p, 0x2b5f9e), gelb = lack(p, 0xd9a92a);
    span(-0.49, 0.49, 0.72, 1.38, -0.105, -0.095, lack(p, 0xaab0b6), p, g);                               // Montageplatte
    for (let k = 0; k < 6; k++) { const x = -0.44 + (k % 3) * 0.12, y = 0.86 + Math.floor(k / 3) * 0.17; span(x - 0.045, x + 0.045, y - 0.055, y + 0.055, -0.093, 0.0, dk, p, g, 0.008); g.add(at(mesh(new T.TorusGeometry(0.032, 0.013, 10, 24), cu, p), x, y, 0.016)); } // sechs Hochsetzsteller mit Drosseln
    inst(new T.CylinderGeometry(0.022, 0.022, 0.09, 16).rotateX(Math.PI / 2), blau, 21, p, (o, k) => o.position.set(-0.075 + (k % 3) * 0.05, 0.82 + Math.floor(k / 3) * 0.05, -0.047), g); // Zwischenkreis
    for (let k = 0; k < 3; k++) { const y = 0.83 + k * 0.145; span(0.1, 0.235, y - 0.055, y + 0.055, -0.093, -0.06, lack(p, 0x33373d), p, g, 0.005); for (const x of [0.125, 0.168, 0.21]) span(x - 0.014, x + 0.014, y - 0.02, y + 0.02, -0.06, -0.052, cu, p, g); // drei Halbbrücken
      span(0.3, 0.44, y - 0.05, y + 0.05, -0.093, -0.02, gelb, p, g, 0.006); for (const x of [0.33, 0.37, 0.41]) span(x - 0.013, x + 0.013, y - 0.053, y + 0.053, -0.02, -0.004, cu, p, g); } // Filterdrosseln
    span(-0.44, 0.44, 1.27, 1.37, -0.093, -0.085, gruen, p, g); inst(new T.BoxGeometry(0.03, 0.02, 0.012), dk, 14, p, (o, k) => o.position.set(-0.39 + k * 0.06, 1.3 + (k % 2) * 0.04, -0.078), g); // Steuerung
    for (const x of [-0.3, 0, 0.3]) { g.add(at(mesh(new T.TorusGeometry(0.075, 0.01, 8, 28).rotateX(Math.PI / 2), dk, p), x, 0.73, -0.195)); }
    const DCi = [0, 1, 2, 3, 4, 5].map((k) => { const x = -0.44 + (k % 3) * 0.12, y = 0.86 + Math.floor(k / 3) * 0.17; return [[x, 0.7, 0.04], [x, y, 0.04], [-0.1, y, 0.04], [0.1, 0.83 + (k % 3) * 0.145, 0.0]]; });
    FM.wrDc = strom(DCi, 0.007, 0xffb52e, 0.22, g);
    [0xff5a4a, 0xf2c230, 0x4aa8ff].forEach((f, k) => { const y = 0.83 + k * 0.145; FM['wr' + k] = strom([[0.17, y, -0.03], [0.37, y, 0.02], [0.465, y, 0.03], [0.465, 0.76, 0.03], [0.38 + (k - 1) * 0.03, 0.74, 0.04], [0.38 + (k - 1) * 0.03, 0.4, 0.075]], 0.008, f, 0.22, g); });
    label(p, 'MPP-Tracker', -0.32, 1.135, 0.09, g, 0.045); label(p, 'Zwischenkreis', -0.02, 0.785, 0.06, g, 0.045); label(p, 'Halbleiter-Brücke', 0.16, 1.215, 0.06, g, 0.045); label(p, 'Filter', 0.4, 0.785, 0.1, g, 0.045);
    // Anzeige über dem Gerät: Gleichspannung, getaktete Spannung einer Phase, Drehstrom (drei Sinuskurven, je 120° versetzt)
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 216; const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, opacity: 0, toneMapped: false })); s.scale.set(1.2, 0.3375, 1); s.position.set(0, 2.2, 0.1); s.renderOrder = 12; s.visible = false; g.add(s); (LBL[p] ||= []).push(s);
    wellen = (ph) => { const q = cv.getContext('2d'); q.clearRect(0, 0, 768, 216); q.fillStyle = 'rgba(12,14,20,.78)'; q.beginPath(); q.roundRect(0, 0, 768, 216, 26); q.fill(); q.font = '600 26px system-ui, "Segoe UI", sans-serif'; q.fillStyle = '#fff'; q.textAlign = 'center'; ['Gleichstrom', 'Getaktet', 'Drehstrom'].forEach((w, i) => q.fillText(w, 128 + i * 256, 34));
      q.font = '500 18px system-ui, "Segoe UI", sans-serif'; q.fillStyle = '#c9ccd6'; q.fillText('von den Modulen', 128, 196); q.fillText('hier eine Phase', 384, 196); q.textAlign = 'left'; q.fillText('je 120° versetzt', 604, 196);
      ['#ff5a4a', '#f2c230', '#4aa8ff'].forEach((f, k) => { q.fillStyle = f; q.fillText('L' + (k + 1), 528 + k * 25, 196); });
      q.lineWidth = 4; q.strokeStyle = '#ffb52e'; q.beginPath(); q.moveTo(24, 76); q.lineTo(232, 76); q.stroke(); q.strokeStyle = 'rgba(255,255,255,.25)'; q.lineWidth = 1; q.beginPath(); q.moveTo(24, 118); q.lineTo(744, 118); q.stroke();
      const f = (x) => Math.sin((x / 104 + ph) * Math.PI); q.lineWidth = 2.5; q.strokeStyle = '#fff'; q.beginPath(); for (let x = 0; x <= 208; x++) { const tr = Math.abs(((x / 11) % 1) * 2 - 1), v = f(x), y = 118 - (Math.abs(v) > tr ? Math.sign(v) * 42 : 0); x ? q.lineTo(280 + x, y) : q.moveTo(280, y); } q.stroke();
      ['#ff5a4a', '#f2c230', '#4aa8ff'].forEach((c0, k) => { q.lineWidth = 4; q.strokeStyle = c0; q.beginPath(); for (let x = 0; x <= 208; x += 3) { const y = 118 - 42 * Math.sin((x / 104 + ph) * Math.PI - k * TAU / 3); x ? q.lineTo(536 + x, y) : q.moveTo(536, y); } q.stroke(); }); t.needsUpdate = true; };
    wellen(0);
  }

  /* ---------- 800-V-Kabel im Boden, am Weg zur Trafostation einmal aufgeschnitten ---------- */
  const acWeg = []; for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { const n = acWeg.length, zq = 90.4 + (n - 4.5) * 0.15, xw = s * (2.45 - j * 0.07), xs = ST.x - 2.75 + n * 0.1; acWeg.push([[s * (wrX - 0.1), 0.09, wrZ(j) + s * 0.38], [xw, 0.09, wrZ(j) + s * 0.38], [xw, 0.09, zq], [xs, 0.09, zq], [xs, 0.09, ST.z - 1.2]]); }
  const grube = [];
  {
    const p = 'kabel', [x0, z0, x1, z1] = PIT, erde = own(p, 'erde', () => new T.MeshLambertMaterial({ color: 0x5d4632 })), sand = own(p, 'sand', () => new T.MeshLambertMaterial({ color: 0xc9b283 })), H = 0.85;
    const w = (...a) => grube.push(span(...a));
    w(x0, x1, -H - 0.1, -H, z0, z1, erde, p, world); w(x0 - 0.05, x0, -H, 0.02, z0, z1, erde, p, world); w(x1, x1 + 0.05, -H, 0.02, z0, z1, erde, p, world); w(x0, x1, -H, 0.02, z0 - 0.05, z0, erde, p, world); w(x0, x1, -H, 0.02, z1, z1 + 0.05, erde, p, world);
    w(x0, x1, -H, -0.72, z0, z1, sand, p, world); w(x0, x0 + 1.5, -0.72, -0.5, z0, z1, sand, p, world); w(x0, x0 + 0.6, -0.5, -0.02, z0, z1, erde, p, world); // Sandbett, Überdeckung, Verfüllung
    w(x0 + 0.6, x0 + 2.7, -0.42, -0.415, 90.15, 90.65, own(p, 'band', () => new T.MeshLambertMaterial({ color: 0xf2c11a, side: T.DoubleSide })), p, world);
    const ma = own(p, 'mantel', () => new T.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.55 })), al = own(p, 'alu', () => new T.MeshStandardMaterial({ color: 0xcdd2d8, roughness: 0.35, metalness: 0.8 })), iso = own(p, 'iso', () => new T.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.6 }));
    const im2 = inst(new T.CylinderGeometry(0.034, 0.034, 1, 14).rotateZ(Math.PI / 2), ma, 10, p, (o, k) => { const xe = k === 9 ? x1 - 1.2 : x1; o.position.set((x0 + xe) / 2, -0.685, 90.4 + (k - 4.5) * 0.15); o.scale.x = xe - x0; }); grube.push(im2); // zehn Kabel, eines abgesetzt
    const kz = 90.4 + 4.5 * 0.15; for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + 0.5, y = -0.685 + Math.cos(a) * 0.016, z = kz + Math.sin(a) * 0.016; const q = at(mesh(new T.CylinderGeometry(0.0145, 0.0145, 0.35, 12).rotateZ(Math.PI / 2), iso, p), x1 - 1.03, y, z), r = at(mesh(new T.CylinderGeometry(0.009, 0.009, 0.25, 12).rotateZ(Math.PI / 2), al, p), x1 - 0.73, y, z); world.add(q, r); grube.push(q, r); }
    const acG = new T.Group(); world.add(acG); FM.acG = acG; FM.ac = strom(acWeg, 0.045, 0x7fd0ff, 9, acG);
    label(p, 'Trassenwarnband', x0 + 1.9, -0.2, 90.4, world, 0.13); label(p, 'Sandbett', x0 + 1.0, -0.42, z0 + 0.3, world, 0.13); label(p, '10 × 800-V-Kabel, je 217 A', x1 - 0.9, -0.3, z0 + 0.2, world, 0.13);
  }

  /* ---------- Trafostation: 20-Fuß-Container mit Niederspannung, Öltrafo und Mittelspannung ---------- */
  const lampen = own('trafostation', 'lampe', () => new T.MeshStandardMaterial({ color: 0xfff1d8, emissive: 0xffe0a8, emissiveIntensity: 0 })); lampen.userData.lampMat = true;
  const lamellen = canvasTex(64, 128, (g) => { g.fillStyle = '#c9ced2'; g.fillRect(0, 0, 64, 128); for (let y = 0; y < 128; y += 16) { g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(0, y, 64, 5); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, y + 6, 64, 3); } }); lamellen.wrapS = lamellen.wrapT = T.RepeatWrapping; lamellen.repeat.set(1, 3);
  {
    const p = 'trafostation', g = new T.Group(); g.position.copy(ST); world.add(g); const st = lack(p, 0x9aa1a7), dk = dunkel(p), cu = kupfer(p);
    for (const x of [-2.6, 0, 2.6]) span(x - 0.3, x + 0.3, -0.1, 0.35, -1.3, 1.3, beton(p), p, g); span(-1.15, 1.15, 0.36, 0.5, -1.1, 1.1, lack(p, 0x5d646b), p, g); // Streifenfundamente, Ölwanne
    const A0 = 0.36, B0 = 3.256; for (const x of [-3.0, 3.0]) for (const z of [-1.19, 1.19]) span(x - 0.03, x + 0.03, A0, B0, z - 0.03, z + 0.03, st, p, g); for (const y of [A0 + 0.06, B0 - 0.06]) for (const z of [-1.19, 1.19]) span(-2.97, 2.97, y - 0.06, y + 0.06, z - 0.03, z + 0.03, st, p, g);
    const raum = (x0, x1, lam) => { const m = M.shell(lam ? 0xffffff : 0xe2e5e6); if (lam) m.map = lamellen; const q = mesh(new T.BoxGeometry(x1 - x0, B0 - A0 - 0.14, 2.3), m, p, { shell: true }); g.add(at(q, (x0 + x1) / 2, (A0 + B0) / 2, 0)); };
    raum(-2.95, -1.24); raum(-1.2, 1.2, true); raum(1.24, 2.95);
    for (const x of [-2.5, -1.7, 1.7, 2.5]) { span(x - 0.36, x + 0.36, 0.55, 2.9, 1.152, 1.165, own(p, 'tuer', () => { const m = M.shell(0xd3d7da); return m; }), p, g).userData.shell = true; }
    for (const x of [-2.1, 2.1]) g.add(at(mesh(new T.BoxGeometry(0.3, 0.07, 0.1), lampen, p), x, 3.06, 1.27));
    const blitz = canvasTex(64, 64, (q) => { q.fillStyle = '#f7cf1b'; q.beginPath(); q.moveTo(32, 4); q.lineTo(62, 58); q.lineTo(2, 58); q.fill(); q.strokeStyle = '#111'; q.lineWidth = 4; q.stroke(); q.fillStyle = '#111'; q.beginPath(); q.moveTo(36, 18); q.lineTo(23, 38); q.lineTo(32, 38); q.lineTo(27, 53); q.lineTo(42, 32); q.lineTo(33, 32); q.fill(); });
    const wm = new T.MeshLambertMaterial({ map: blitz, alphaTest: 0.5 }); for (const x of [-2.5, 2.5]) { const q = new T.Mesh(new T.PlaneGeometry(0.22, 0.22), wm); q.position.set(x, 2.1, 1.172); g.add(q); }
    // Niederspannung: Sammelschiene, Hauptschalter, 11 Abgangsschalter zu 400 A (10 belegt)
    span(-2.88, -1.36, 0.5, 2.75, -0.75, -0.3, lack(p, 0xc4c9cd), p, g); inst(new T.BoxGeometry(0.17, 0.3, 0.12), dk, 11, p, (o, k) => o.position.set(-2.7 + (k % 6) * 0.23, k < 6 ? 0.95 : 1.42, -0.23), g); span(-2.35, -1.9, 1.85, 2.4, -0.3, -0.1, dk, p, g, 0.01); span(-2.2, -2.05, 2.02, 2.2, -0.1, -0.07, lack(p, 0xc23a2c), p, g);
    for (let k = 0; k < 3; k++) { const y = 2.5 + k * 0.09; span(-2.8, -0.55, y - 0.03, y + 0.03, -0.2 + k * 0.12, -0.185 + k * 0.12, cu, p, g); span(-0.6, -0.55, 2.13, y, -0.2 + k * 0.12, -0.185 + k * 0.12, cu, p, g); g.add(at(mesh(new T.CylinderGeometry(0.035, 0.045, 0.12, 14), lack(p, 0x8a4b32), p), -0.575, 2.08, -0.19 + k * 0.12)); } // Durchführungen auf dem Trafodeckel
    // Öltransformator: Kessel mit Radiatoren, Ausdehnungsgefäß, innen Kern und Wicklungen
    const oel = M.shell(0x7e8a87), kes = mesh(new T.RoundedBoxGeometry(1.5, 1.45, 0.86, 2, 0.04), oel, p, { shell: true }); g.add(at(kes, 0, 1.25, 0)); span(-0.78, 0.78, 1.985, 2.02, -0.46, 0.46, lack(p, 0x76827f), p, g);
    inst(new T.BoxGeometry(0.02, 1.15, 0.26), lack(p, 0x76827f), 44, p, (o, k) => o.position.set(-0.66 + (k % 22) * 0.063, 1.24, (k < 22 ? -1 : 1) * 0.58), g);
    g.add(at(mesh(new T.CylinderGeometry(0.17, 0.17, 1.2, 24).rotateZ(Math.PI / 2), lack(p, 0x76827f), p), 0.05, 2.72, -0.42)); for (const x of [-0.4, 0.5]) span(x - 0.03, x + 0.03, 2.02, 2.56, -0.45, -0.39, lack(p, 0x76827f), p, g);
    for (let k = 0; k < 3; k++) { const x = (k - 1) * 0.46; g.add(at(mesh(new T.CylinderGeometry(0.2, 0.2, 0.86, 28), cu, p), x, 1.22, 0)); span(x - 0.09, x + 0.09, 0.62, 1.82, -0.09, 0.09, lack(p, 0x3c4147), p, g); g.add(at(mesh(new T.CylinderGeometry(0.045, 0.06, 0.3, 14), lack(p, 0x8a4b32), p), 0.62, 2.17, -0.26 + k * 0.26)); }
    for (const y of [[0.6, 0.78], [1.66, 1.84]]) span(-0.58, 0.58, y[0], y[1], -0.1, 0.1, lack(p, 0x3c4147), p, g);
    // Mittelspannung: drei Felder, Kabel vom Trafo
    for (let k = 0; k < 3; k++) { const x = 1.62 + k * 0.45; span(x - 0.21, x + 0.21, 0.5, 2.2, -0.65, 0.05, lack(p, 0xd9dcde), p, g, 0.01); span(x - 0.14, x + 0.14, 1.5, 1.95, 0.05, 0.07, lack(p, 0x3f6f9e), p, g); rohr([[0.62, 2.32, -0.26 + k * 0.26], [0.62, 2.75 + k * 0.08, -0.26 + k * 0.26], [1.5 + k * 0.09, 2.75 + k * 0.08, -0.26 + k * 0.26], [1.5 + k * 0.09, 2.2, -0.26 + k * 0.1]], 0.025, own(p, 'ms', () => new T.MeshStandardMaterial({ color: 0xb03326, roughness: 0.5 })), p, g); }
    [-0.2, -0.08, 0.04].forEach((z, k) => { FM['ns' + k] = strom([[-2.7, 1.5, -0.12], [-2.12, 1.6, -0.02], [-2.12, 2.52 + k * 0.09, z + 0.03], [-0.58, 2.52 + k * 0.09, z + 0.03], [-0.58, 1.9, z], [(k - 1) * 0.46, 1.6, 0.24]], 0.03, 0x7fd0ff, 1.1, g); });
    for (let k = 0; k < 3; k++) FM['ms' + k] = strom([[(k - 1) * 0.46, 1.0, 0.24], [0.62, 1.95, -0.26 + k * 0.26], [0.62, 2.75 + k * 0.08, -0.26 + k * 0.26], [1.5 + k * 0.09, 2.75 + k * 0.08, -0.26 + k * 0.26], [1.5 + k * 0.09, 2.0, 0.09], [2.5, 0.9, 0.09], [2.5, 0.45, 0.09]], 0.034, 0xff6a4a, 1.1, g);
    label(p, 'Niederspannung, 800 V', -2.1, 3.5, 0.6, g, 0.2); label(p, 'Öltransformator', 0, 3.75, 0.6, g, 0.2); label(p, '20-kV-Schaltanlage', 2.1, 3.5, 0.6, g, 0.2);
  }

  /* ---------- Übergabestation an der Grundstücksgrenze und 20-kV-Freileitung ---------- */
  {
    const p = 'uebergabe', g = new T.Group(); g.position.copy(UE); world.add(g); const be = M.shell(0xc9c4b8); be.roughness = 0.85; be.clearcoat = 0;
    span(-1.95, 1.95, -0.1, 0.15, -1.4, 1.4, beton(p), p, g); g.add(at(mesh(new T.BoxGeometry(3.7, 2.45, 2.6), be, p, { shell: true }), 0, 1.375, 0)); const da = M.shell(0x6f7478); g.add(at(mesh(new T.BoxGeometry(4.0, 0.16, 2.9), da, p, { shell: true }), 0, 2.68, 0));
    for (const x of [-0.95, 0.85]) { const m = own(p, 'tuer', () => M.shell(0x5f7a6a)); span(x - 0.5, x + 0.5, 0.18, 2.25, 1.302, 1.33, m, p, g).userData.shell = true; }
    ['Netz', 'Übergabe', 'Messung', 'Park'].forEach((t, k) => { const x = -1.3 + k * 0.62; span(x - 0.29, x + 0.29, 0.16, 2.1, -1.15, -0.35, lack(p, 0xd9dcde), p, g, 0.01); span(x - 0.18, x + 0.18, 1.4, 1.85, -0.35, -0.33, k === 2 ? dunkel(p) : lack(p, 0x3f6f9e), p, g); label(p, t, x, 2.3 + (k % 2) * 0.24, 0, g, 0.17); });
    span(1.25, 1.75, 0.16, 1.9, -1.1, -0.7, lack(p, 0xb9bfc4), p, g, 0.01); // Schutz und Fernwirktechnik
    FM.ue = strom([[0.56, 0.3, -0.31], [0.56, 1.95, -0.31], [-1.3, 1.95, -0.31], [-1.3, 0.3, -0.31]], 0.04, 0xff6a4a, 1.2, g);
    const zq = 99; FM.kabel20 = strom([[[ST.x + 2.5, 0.09, ST.z + 1.3], [ST.x + 2.5, 0.09, zq], [UE.x + 0.56, 0.09, zq], [UE.x + 0.56, 0.09, UE.z - 1.4]], [[UE.x - 1.3, 0.09, UE.z + 1.4], [UE.x - 1.3, 0.09, UE.z + 6], [MA.x + 0.2, 0.09, UE.z + 6], [MA.x + 0.2, 0.09, MA.z - 0.4]]], 0.07, 0xff6a4a, 5);
  }
  {
    const p = 'netz', holz = own(p, 'holz', () => col(M.dark(), 0x6a5138, { metalness: 0, roughness: 0.9 })), st = zink(p), ker = lack(p, 0x7a3f2b), N = 21, dx = 85, HM = 10.6, px = (i) => MA.x + (i - 10) * dx, phase = [[-1, 0.42], [0, 0.95], [1, 0.42]];
    inst(new T.CylinderGeometry(0.11, 0.17, HM + 0.6, 12), holz, N, p, (o, i) => o.position.set(px(i), (HM + 0.6) / 2, MA.z)); inst(new T.BoxGeometry(0.1, 0.12, 2.3), st, N, p, (o, i) => o.position.set(px(i), HM, MA.z));
    inst(new T.CylinderGeometry(0.06, 0.085, 0.34, 12), ker, N * 3, p, (o, i) => { const [z, y] = phase[i % 3]; o.position.set(px(Math.floor(i / 3)), HM + y - 0.18, MA.z + z); });
    const seil = [], f = (t) => -1.3 * 4 * t * (1 - t); for (let i = 0; i < N - 1; i++) for (const [z, y] of phase) for (let k = 0; k < 10; k++) seil.push(px(i) + dx * k / 10, HM + y + f(k / 10), MA.z + z, px(i) + dx * (k + 1) / 10, HM + y + f((k + 1) / 10), MA.z + z);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(seil, 3)); const sl = new T.LineSegments(sg, new T.LineBasicMaterial({ color: 0x2c3238 })); sl.frustumCulled = false; world.add(sl);
    // Abzweigmast: Erdkabel steigt auf, Endverschlüsse, Masttrennschalter
    rohr([[MA.x + 0.2, -0.3, MA.z - 0.16], [MA.x + 0.2, HM - 1.5, MA.z - 0.16]], 0.05, own(p, 'kab', () => new T.MeshStandardMaterial({ color: 0x8e2a20, roughness: 0.55 })), p); span(MA.x + 0.12, MA.x + 0.28, 0, 2.5, MA.z - 0.24, MA.z - 0.08, st, p, world);
    span(MA.x + 0.12, MA.x + 0.22, HM - 1.35, HM - 1.25, MA.z - 1.15, MA.z + 1.15, st, p, world);
    for (const [z, y] of phase) { world.add(at(mesh(new T.CylinderGeometry(0.045, 0.07, 0.42, 12), ker, p), MA.x + 0.17, HM - 1.04, MA.z + z)); rohr([[MA.x + 0.17, HM - 0.83, MA.z + z], [MA.x + 0.17, HM + y + 0.02, MA.z + z]], 0.012, kupfer(p), p); }
    FM.mast = strom([[MA.x + 0.2, 0.1, MA.z - 0.16], [MA.x + 0.2, HM - 1.5, MA.z - 0.16]], 0.075, 0xff6a4a, 2.4);
    FM.frei = strom(phase.flatMap(([z, y]) => [-1, 1].map((s) => Array.from({ length: 11 }, (_, k) => [MA.x + s * dx * k / 10, HM + y + f(k / 10), MA.z + z]))), 0.045, 0xff6a4a, 12);
    label(p, '20-kV-Netz des Verteilnetzbetreibers', MA.x, HM + 2.1, MA.z, world, 0.42); label(p, 'Erdkabel aus dem Park', MA.x + 0.5, 3.6, MA.z, world, 0.42, 1);
  }

  /* ---------- Wetterstation und Überwachung ---------- */
  const WS = V3(-27, 0, 88.6);
  let wind = null;
  {
    const p = 'wetter', g = new T.Group(); g.position.copy(WS); world.add(g); const st = zink(p), hell = lack(p, 0xe6e8ea);
    g.add(at(mesh(new T.CylinderGeometry(0.04, 0.05, 3.2, 14), st, p), 0, 1.6, 0)); span(-1.0, 1.0, 2.5, 2.55, -0.025, 0.025, st, p, g);
    for (const [x, t] of [[-0.9, 0], [-0.45, 20], [0.5, 0]]) { const q = new T.Group(); q.position.set(x, 2.55, 0); q.rotation.x = t * D; g.add(q); // Pyranometer waagerecht, in Modulneigung und (kopfüber) für das Bodenlicht
      const u = x > 0 ? -1 : 1; if (u < 0) q.position.y = 2.5; q.add(at(mesh(new T.CylinderGeometry(0.075, 0.075, 0.05, 24), hell, p), 0, u * 0.03, 0)); const dom = mesh(new T.SphereGeometry(0.045, 20, 10, 0, TAU, 0, Math.PI / 2), glasklar({ opacity: 0.45 }), p); if (u < 0) dom.rotation.x = Math.PI; q.add(at(dom, 0, u * 0.055, 0)); q.add(at(mesh(new T.CylinderGeometry(0.016, 0.016, 0.004, 14), dunkel(p), p), 0, u * 0.057, 0)); }
    inst(new T.CylinderGeometry(0.075, 0.09, 0.018, 20), hell, 7, p, (o, k) => o.position.set(0.88, 2.25 + k * 0.032, 0), g); // Strahlenschutz des Temperaturfühlers
    wind = new T.Group(); wind.position.set(0, 3.3, 0); g.add(wind); g.add(at(mesh(new T.CylinderGeometry(0.02, 0.02, 0.12, 10), dunkel(p), p), 0, 3.25, 0)); for (let k = 0; k < 3; k++) { const a = k * TAU / 3, arm = mesh(new T.CylinderGeometry(0.006, 0.006, 0.14, 6).rotateZ(Math.PI / 2), dunkel(p), p); arm.position.set(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07); arm.rotation.y = -a; wind.add(arm); const s = mesh(new T.SphereGeometry(0.035, 12, 8, 0, Math.PI), own(p, 'schale', () => new T.MeshStandardMaterial({ color: 0x2a2d33, side: T.DoubleSide })), p); s.position.set(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16); s.rotation.y = -a; wind.add(s); }
    span(-0.22, 0.22, 1.0, 1.55, 0.05, 0.27, hell, p, g, 0.02); const pv = mesh(modGeo, modMats, 'modul'); pv.scale.set(0.42, 0.7, 0.3); pv.rotation.x = 40 * D; pv.position.set(0, 1.95, 0.36); g.add(pv);
    label(p, 'Pyranometer', -0.68, 2.82, 0, g, 0.11); label(p, 'Bodenreflexion', 0.5, 2.28, 0.1, g, 0.11); label(p, 'Temperatur', 0.95, 2.62, 0, g, 0.11); label(p, 'Wind', 0, 3.5, 0, g, 0.11);
    // Kameramasten an zwei Ecken
    for (const [x, z] of [[-81.5, 103.5], [81.5, -97.5]]) { world.add(at(mesh(new T.CylinderGeometry(0.05, 0.07, 5, 10), st, p), x, 2.5, z)); const k = mesh(new T.BoxGeometry(0.12, 0.12, 0.34), hell, p); k.position.set(x, 5.05, z); k.lookAt(0, 1, 0); world.add(k); }
  }

  /* ---------- Zaun, Hecke, Schafe ---------- */
  const schafe = [];
  {
    const p = 'zaun', st = zink(p), mt = canvasTex(64, 64, (g) => { g.strokeStyle = 'rgba(190,197,202,1)'; g.lineWidth = 4; g.strokeRect(0, 0, 64, 64); }); mt.wrapS = mt.wrapT = T.RepeatWrapping;
    const pf = [], seite = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), t = mt.clone(); t.needsUpdate = true; t.repeat.set(l / 0.1, 10); const q = mesh(new T.PlaneGeometry(l, 1.9), new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide, roughness: 0.5 }), p); q.userData.noShadow = true; q.position.set((x0 + x1) / 2, 0.18 + 0.95, (z0 + z1) / 2); q.rotation.y = -Math.atan2(z1 - z0, x1 - x0); world.add(q); const n = Math.round(l / 2.5); for (let k = 0; k <= n; k++) pf.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n]); };
    const { x: X, z0, z1, tor } = FE; seite(-X, z0, X, z0); seite(X, z0, X, z1); seite(X, z1, tor, z1); seite(-tor, z1, UE.x + 2.1, z1); seite(UE.x - 2.1, z1, -X, z1); seite(-X, z1, -X, z0); seite(UE.x + 2.1, z1, UE.x + 2.1, UE.z); seite(UE.x - 2.1, z1, UE.x - 2.1, UE.z);
    inst(new T.BoxGeometry(0.06, 2.1, 0.04), st, pf.length, p, (o, i) => o.position.set(pf[i][0], 1.05, pf[i][1]));
    for (const s of [-1, 1]) { world.add(at(mesh(new T.BoxGeometry(0.14, 2.3, 0.14), st, p), s * tor, 1.15, z1)); for (const y of [0.2, 1.1, 2.0]) span(s < 0 ? -tor + 0.1 : 0.04, s < 0 ? -0.04 : tor - 0.1, y - 0.025, y + 0.025, z1 - 0.025, z1 + 0.025, st, p, world); for (let k = 0; k < 20; k++) { const x = s * (0.06 + k * 0.148); span(x - 0.01, x + 0.01, 0.2, 2.0, z1 - 0.01, z1 + 0.01, st, p, world); } }
    // Hecke außen vor dem Zaun, im Süden bleibt sie wegen des Schattens niedrig
    const hk = []; const reihe = (x0, z0, x1, z1, h) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5); for (let k = 0; k <= n; k++) hk.push([x0 + (x1 - x0) * k / n + rnd() * 0.8, z0 + (z1 - z0) * k / n + rnd() * 0.8, h * (0.8 + rnd() * 0.45)]); };
    reihe(-88, -104, 88, -104, 2.6); reihe(-88, -104, -88, 104, 2.0); reihe(88, -104, 88, 104, 2.0); reihe(-86, 109.5, -24, 109.5, 1.1); reihe(8, 109.5, 86, 109.5, 1.1);
    const hm = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), hi = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), hm, hk.length), o = new T.Object3D(); hk.forEach(([x, z, h], i) => { o.position.set(x, h * 0.42, z); o.rotation.set(0, rnd() * 6, 0); o.scale.set(1.2, h * 0.58, 1.2); o.updateMatrix(); hi.setMatrixAt(i, o.matrix); hi.setColorAt(i, new T.Color([0x3d5c30, 0x4a6b36, 0x36522b, 0x587040][i % 4])); }); hi.frustumCulled = false; world.add(reg(hi, p)); hm.userData.lampMat = true;
    // Schafherde: weidet in den Gassen zwischen den Reihen, geht ab und zu ein Stück
    const lagen = [[25, -1, 20], [25, -1, 24], [25, -1, 27.5], [25, -1, 38], [24, -1, 22], [24, -1, 33], [24, -1, 36], [23, -1, 29], [25, 1, 34], [25, 1, 38], [24, 1, 30], [22, -1, 41], [22, 1, 25], [21, -1, 18]];
    for (const [i, s, x] of lagen) { const vor = i === NR - 1; schafe.push({ x: s * x, z: zLow(i) + (vor ? 1.4 : 1.1) + rnd() * 0.6, r: s, f: rnd() * 30, lauf: 0, richt: rnd() < 0.5 ? 1 : -1, g: 0.88 + rnd() * 0.2 }); }
    const n = schafe.length, wolle = new T.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 1, flatShading: true }), haut = new T.MeshStandardMaterial({ color: 0x3a342f, roughness: 0.9 }); wolle.userData.lampMat = haut.userData.lampMat = true;
    schafe.koerper = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), wolle, n); schafe.kopf = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), haut, n); schafe.hals = new T.InstancedMesh(new T.CylinderGeometry(0.07, 0.1, 1, 8), wolle, n); schafe.bein = new T.InstancedMesh(new T.CylinderGeometry(0.028, 0.022, 0.36, 6), haut, n * 4);
    for (const q of [schafe.koerper, schafe.kopf, schafe.hals, schafe.bein]) { q.frustumCulled = false; world.add(reg(q, p)); }
  }
  const legeSchafe = (dt) => { const m = new T.Matrix4(), B = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), t = V3(0, 0, 0), s = V3(1, 1, 1);
    schafe.forEach((a, i) => { a.f += dt; const geht = (a.f % 26) > 19; a.lauf += ((geht ? 1 : 0) - a.lauf) * Math.min(1, dt * 1.5); a.x += a.richt * a.lauf * 0.32 * dt; if (Math.abs(a.x) < 10) a.richt = a.r; if (Math.abs(a.x) > 60) a.richt = -a.r;
      const w = Math.sin(a.f * 6) * a.lauf, ry = a.richt > 0 ? 0 : Math.PI, dr = a.dr ?? ry; a.dr = dr + (ry - dr) * Math.min(1, dt * 1.2 || 1); B.compose(t.set(a.x, 0, a.z), q.setFromEuler(e.set(0, a.dr, 0)), s.setScalar(a.g)); // Blickrichtung +x
      schafe.koerper.setMatrixAt(i, m.compose(t.set(0, 0.52, 0), q.setFromEuler(e.set(0, 0, 0)), s.set(0.42, 0.25, 0.23)).premultiply(B));
      const u = 1 - a.lauf, hy = 0.68 - 0.52 * u + Math.sin(a.f * 2.2) * 0.02 * u; schafe.kopf.setMatrixAt(i, m.compose(t.set(0.5 + 0.02 * u, hy, 0), q.setFromEuler(e.set(0, 0, -0.5 - 0.7 * u)), s.set(0.15, 0.085, 0.075)).premultiply(B));
      { const hx = 0.44 + 0.02 * u, dx = hx - 0.28, dy = hy - 0.58; schafe.hals.setMatrixAt(i, m.compose(t.set(0.28 + dx / 2, 0.58 + dy / 2, 0), q.setFromEuler(e.set(0, 0, Math.atan2(dy, dx) - Math.PI / 2)), s.set(1, Math.hypot(dx, dy), 1)).premultiply(B)); }
      for (let k = 0; k < 4; k++) schafe.bein.setMatrixAt(i * 4 + k, m.compose(t.set((k < 2 ? 0.24 : -0.24) + (k % 3 ? w : -w) * 0.05, 0.18, k % 2 ? 0.1 : -0.1), q.setFromEuler(e.set(0, 0, (k % 3 ? w : -w) * 0.3)), s.setScalar(1)).premultiply(B)); });
    schafe.koerper.instanceMatrix.needsUpdate = schafe.kopf.instanceMatrix.needsUpdate = schafe.hals.instanceMatrix.needsUpdate = schafe.bein.instanceMatrix.needsUpdate = true; };
  legeSchafe(0);

  /* ---------- Zustand und Animation ---------- */
  let st = pvBetrieb(700), k = 0, sel = null, nacht = 0, klar = 1, ph = 0;
  const A = { hoch: 0, auf: 0, dreh: 0, lupe: 0, glas: 0 }, zeigt = {};
  const zug = (key, ziel, dt, v = 3) => { A[key] += (ziel - A[key]) * Math.min(1, dt * (c.MOTION ? v : 60)); if (Math.abs(A[key] - ziel) < 0.002) A[key] = ziel; return A[key]; };
  const vis = (list, on) => { for (const o of list) o.visible = on; };
  const offen = new Set(['wechselrichter', 'trafostation', 'uebergabe']), INNEN = new Set(['modul', 'zelle', 'dose']);
  vis(zM, false); vis(grube, false); faden.visible = false; const aufM = []; auf.traverse((o) => { if (o.isMesh && !o.userData.fx) aufM.push(o); });
  const nah = (p, x, z, d) => Math.hypot(p.x - x, p.y - 1.4, p.z - z) < d;
  const mitte = mP.clone();
  // Schmale Bühnen (Hochformat) brauchen mehr Abstand, damit die Breite ins Bild passt
  const enge = () => { const e = renderer.domElement.parentElement, a = e ? e.clientWidth / Math.max(1, e.clientHeight) : 1; return Math.min(1.9, Math.max(1, 1.15 / a)); };
  const sicht = (o) => { for (const v of Object.values(o)) { const d = v.d; Object.defineProperty(v, 'd', { get: () => d * enge() }); } return o; };
  const heim = V3(-12, 0, 16), punkt = { zelle: mP.clone().add(V3(0.3, 0.15, 0.3)), dose: mP.clone().add(V3(1.6, 0.1, 0)) }, beiseite = { zelle: mP.clone().add(V3(1.5, -0.4, 1.9)), dose: mP.clone().add(V3(2.7, -0.4, 1.9)) };
  const DOTR = { zelle: 45, dose: 30, gestell: 45, string: 90, kabel: 90 };
  return {
    keepColors: true, minDist: 1.1, minY: 0.45,
    HOME: { t: heim, get p() { return heim.clone().add(V3(-0.62, 0.42, 1).normalize().multiplyScalar(215 * enge())); } }, maxDist: 620,
    umgebung: { feld: [-94, -112, 94, 138], seed: 71, mond: [0.35, 0.16, -0.9], platten, loch: PIT,
      wege: [{ b: 6.5, p: [[-2600, 90], [-900, 190], [-300, 150], [300, 150], [1000, 60], [2600, 120]] }],
      haine: [[-330, -260, 120, 60], [260, -330, 150, 70], [-520, 40, 80, 60], [420, 330, 130, 60], [-260, 420, 110, 70], [620, -120, 120, 90], [-900, -500, 240, 120], [900, -800, 260, 140], [100, -900, 240, 90], [-1300, 500, 250, 130], [1300, 600, 240, 120], [0, 900, 200, 80], [-700, 1000, 260, 120]],
      orte: [[620, -520, 190, 90], [-1050, -120, 220, 100], [900, 420, 200, 80], [-300, -1300, 260, 100], [-500, 700, 170, 70]] },
    VIEW: sicht({
      modul: { c: () => mitte.clone().add(V3(-0.3, 1.45, 0.5)), dir: [-0.62, 0.3, 1], d: 5.8 },
      zelle: { c: () => Zpos.clone().add(V3(-0.45, 0.75, 0)), dir: [-0.22, 0.2, 1], d: 6.5 },
      dose: { c: () => mitte.clone().add(V3(0, 1.75, 0)), dir: [-0.12, 0.62, 1], d: 4.0 },
      gestell: { c: () => V3(hero.xc + 1.2, 1.0, zLow(NR - 1) - 2), dir: [0.55, 0.32, 1], d: 10.5 },
      string: { c: () => V3(hero.xc + 2.5, 1.0, zLow(NR - 1) - 4), dir: [0.35, 0.75, 1], d: 24 },
      wechselrichter: { c: () => V3(HW.x, 1.5, HW.z), dir: [1, 0.12, 0.22], d: 3.5 },
      kabel: { c: () => V3(7, -0.2, 90.6), dir: [0.25, 0.85, 1], d: 7.5 },
      trafostation: { c: () => V3(ST.x, 1.9, ST.z), dir: [-0.28, 0.32, 1], d: 14 },
      uebergabe: { c: () => V3(UE.x, 1.5, UE.z), dir: [0.3, 0.32, 1], d: 11 },
      netz: { c: () => V3(MA.x, 6.2, MA.z), dir: [0.62, 0.16, 1], d: 30 },
      wetter: { c: () => V3(WS.x, 2.3, WS.z), dir: [-0.3, 0.12, 1], d: 5.6 },
      zaun: { c: () => V3(-26, 0.6, 88), dir: [-0.35, 0.3, 1], d: 24 },
    }),
    anchor: { modul: V3(-34, 2, zLow(NR - 1) - 2.4), gestell: V3(hero.xc - 6.4, 0.5, zLow(NR - 1) - 1), string: V3(-XK, 0.3, zLow(24) - 4), wechselrichter: V3(HW.x, 1.5, HW.z), kabel: V3(7, 0.1, 90.4),
      trafostation: V3(ST.x, 3.5, ST.z), uebergabe: V3(UE.x, 3.0, UE.z), netz: V3(MA.x, 11.2, MA.z), wetter: V3(WS.x, 3.5, WS.z), zaun: V3(-60, 1.6, FE.z1) },
    // Ist das Schaumodul offen, rücken die Punkte zur Seite
    dyn: { zelle: (v) => v.copy((sel === 'modul' || sel === 'dose' ? beiseite : punkt).zelle), dose: (v) => v.copy((INNEN.has(sel) ? beiseite : punkt).dose) },
    DOTR,
    set(b) { st = b; },
    night(n) { const um = (n > 0.5) !== (nacht > 0.5); nacht = n; lampen.emissiveIntensity = 3 * n; led.emissiveIntensity = 0.6 + 2 * n;
      if (um) { PV.ctl.nacht = n > 0.5; const r = document.getElementById('pp-ws-pv'); if (r) r.dispatchEvent(new Event('pp-neu')); } }, // nachts liefert der Park nichts, die Anzeige folgt
    trueb: () => (1 - Math.min(1, klar / 0.65)) + (klar < 0.12 ? 1 - klar / 0.12 : 0) * 0.8,
    xray(camera, s) { sel = s; DOTR.string = INNEN.has(s) ? 0 : 90; DOTR.gestell = INNEN.has(s) ? 0 : 45; DOTR.wechselrichter = INNEN.has(s) ? 0 : 1e9; const p = camera.position; return s ? (offen.has(s) ? 1 : 0) : nah(p, ST.x, ST.z, 7.5) || nah(p, UE.x, UE.z, 6) || nah(p, HW.x, HW.z, 2.6) ? 1 : 0; },
    tick(dt) {
      const an = st.dc / (PV.kWp || 1); k += (Math.min(1, an) - k) * Math.min(1, dt * 3); klar += ((nacht > 0.5 ? 0.7 : st.G / 1000) - klar) * Math.min(1, dt * 4); if (c.MOTION) ph += dt;
      const hl = Math.min(1.05, klar); sun.intensity = (0.85 + 1.85 * hl) * Math.min(1, 0.12 + klar / 0.12) * (1 - 0.93 * nacht); scene.environmentIntensity = (0.38 + 0.42 * hl) * Math.min(1, 0.25 + klar / 0.12) * (1 - 0.85 * nacht);
      // Schaumodul
      const h = zug('hoch', sel === 'modul' ? 0.55 : sel === 'dose' ? 1.75 : 0, dt), a = zug('auf', sel === 'modul' ? 1 : 0, dt), d = zug('dreh', sel === 'dose' ? 1 : 0, dt, 2.4), l = zug('lupe', sel === 'zelle' ? 1 : 0, dt), gl = zug('glas', sel === 'gestell' || sel === 'string' ? 1 : 0, dt, 5);
      P.position.y = MT / 2 + h * Math.cos(TILT); P.position.z = mz(1) + h * Math.sin(TILT) * -1 + 0; P.rotation.x = -2.6 * d;
      const da = h > 0.004; zu.visible = !da; vis(aufM, da); auf.visible = da; for (const q of L) q.g.position.y = q.y0 + (q.y1 - q.y0) * a;
      for (const m of klar2) m.opacity = m.userData.o * (0.12 + 0.88 * a);
      schatten.material.opacity = 0.62 * d;
      // Lupe
      const zv = l > 0.01; if (zv !== zeigt.z) { zeigt.z = zv; vis(zM, zv); faden.visible = zv; } if (zv) { Z.scale.setScalar(0.05 + 0.95 * l); faden.material.opacity = 0.55 * l; if (c.MOTION && k > 0.005) teilchen((ph * 0.1 * 1) % 1); const nur = k > 0.005; el.visible = lo.visible = licht.visible = nur; }
      // Glasklare Module, wenn darunterliegende Teile gefragt sind
      for (const m of modMats) if (m !== alu) { m.opacity = 1 - 0.86 * gl; if (m.transparent !== gl > 0.01) { m.transparent = gl > 0.01; m.needsUpdate = true; } m.depthWrite = gl < 0.5; } im.castShadow = gl < 0.5; zu.castShadow = gl < 0.5;
      im.raycast = gl > 0.5 ? () => {} : T.InstancedMesh.prototype.raycast;
      const gr = sel === 'kabel'; if (gr !== zeigt.g) { zeigt.g = gr; vis(grube, gr); deckel.visible = !gr; FM.acG.position.y = gr ? -0.765 : 0; }
      for (const [id, list] of Object.entries(LBL)) { const on = id === sel; for (const s of list) { const m = s.material; m.opacity += ((on ? 1 : 0) - m.opacity) * Math.min(1, dt * (on ? 2.2 : 9)); s.visible = m.opacity > 0.02; } }
      if (sel === 'wechselrichter' && c.MOTION && k > 0.005) wellen(ph * 0.5);
      // Ströme: Stärke folgt der Leistung, Tempo bleibt ruhig
      const v = (0.25 + 0.55 * k) * dt, s0 = Math.min(1, k * 1.8), im1 = (...w) => (w.includes(sel) ? 1 : 0), boden = sel ? 0.0 : 0.75;
      const stark = { t1: im1('modul'), t23: im1('modul'), r23: d > 0.6 ? 1 : 0, diode: d > 0.6 ? 1 : 0, draht: im1('zelle'), string: im1('string'), ac: im1('kabel', 'trafostation', 'wechselrichter') || boden, kabel20: im1('trafostation', 'uebergabe', 'netz') || boden, ns: im1('trafostation') || 0.6, ms: im1('trafostation') || 0.6, ue: im1('uebergabe') || 0.6, wrDc: 1, mast: 1, frei: im1('netz') || 0.6 };
      for (const [n, u] of Object.entries(FM)) { if (!u.uPh) continue; if (c.MOTION) u.uPh.value += v * (n === 'draht' ? 0.8 : 1); const m = /^(wr|ns|ms)([012])$/.exec(n); // Drehstrom: die Leistung jeder Phase pulsiert mit sin², je 120° versetzt; zusammen ist sie konstant
        u.uA.value = s0 * (m ? (stark[m[1]] ?? 1) * (c.MOTION ? 0.25 + 0.75 * Math.sin(ph * 0.5 * Math.PI - m[2] * TAU / 3) ** 2 : 1) : stark[n] ?? 1); }
      for (const u of FS) { if (c.MOTION) u.uPh.value += v; u.uA.value = s0 * (im1('string') || (sel ? 0.3 : 0.8)); }
      boxen.aktiv.emissive.set(0xff7a1a); boxen.aktiv.emissiveIntensity = d * s0 * 1.2;
      if (c.MOTION) { wind.rotation.y -= dt * 2.2; legeSchafe(dt); }
    },
  };
}
