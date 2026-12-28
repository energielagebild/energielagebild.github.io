/* Batteriespeicher nach Vorbild Bollingstedt (Schleswig-Holstein): 3D-Modell für „Kraftwerke von innen“.
   Anordnung nach Luftbildern und Anlagenschema von ECO STOR, Maße in Metern. x = Längsachse (Westen −: Umspannwerk, Osten +: Batteriefeld), z = Süden +.
   Alles Kantige läuft über kasten(): gleiche Quader werden je Bauteil und Material zu einem InstancedMesh gesammelt, sonst wären es Tausende Netze.
   Zelle und Elektroden haben eine eigene Bühne (LUPE) über dem Vorplatz, die nur bei Auswahl erscheint. */
import { speicher, PMAX } from './kraftwerk-batterie-inhalt.js';
export { BATT, BATT_QUELLEN } from './kraftwerk-batterie-inhalt.js';

export function modelBatt(c) {
  const { T, M, world, V3, flow, renderer, scene } = c;
  const TAU = Math.PI * 2;
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Jedes Bauteil bekommt eigene Materialkopien, damit beim Auswählen nur dieses Teil aufleuchtet
  const copies = new Map(), urform = new Map(); // urform: Shader-Anpassung vor dem Einbau der Glasblende
  const own = (m, part) => {
    if (Array.isArray(m)) return m.map((q) => own(q, part));
    let e = copies.get(m); if (!e) copies.set(m, e = { [part]: m });
    if (!e[part]) { const q = m.clone(); q.onBeforeCompile = urform.get(m) || m.onBeforeCompile; q.customProgramCacheKey = m.customProgramCacheKey; e[part] = q; }
    return e[part];
  };
  // Hüllen werden je Bauteil zu Glas: Wer den Wechselrichter wählt, sieht in ihn hinein, die Batteriestationen davor bleiben geschlossen
  const GLAS = {}, glas = (part) => (GLAS[part] ||= { value: 0 }); let knopf = { value: 0 }; // knopf: Stellung der Taste „Innenleben zeigen“
  const huelle = (m, part) => { if (urform.has(m)) return; const u = glas(part), alt = m.onBeforeCompile; urform.set(m, alt); m.onBeforeCompile = (sh) => { alt(sh); knopf = sh.uniforms.uX; sh.uniforms.uX = u; }; Object.defineProperty(m, 'depthWrite', { get: () => u.value < 0.5, set() {} }); };
  const reg = (o, part, opt) => { if (!part) return o; o.material = own(o.material, part); if (opt && opt.shell) for (const m of [].concat(o.material)) huelle(m, part); c.reg(o, part, opt); if (opt && opt.shell) Object.defineProperty(o.userData, 'shell', { get: () => glas(part).value > 0.5 }); return o; };
  const add = (o, x = 0, y = 0, z = 0, p = world) => { o.position.set(x, y, z); p.add(o); return o; };
  const net = (g, m, part, opt) => reg(new T.Mesh(g, m), part, opt);

  /* ---------- Materialien ---------- */
  const paint = (hex, o = {}) => { const m = M.cab(); m.color.set(hex); Object.assign(m, o); return m; };
  const canvasTex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const weiss = paint(0xeceeed, { roughness: 0.42 }), grau = paint(0xa9b0b5), dgrau = paint(0x4b5157), blau = paint(0x2a62ad), dach = paint(0xe3e6e6), tgruen = paint(0x5d6a55, { metalness: 0.25 }), creme = paint(0xd9d1b4),
    stahl = M.steel(), alu = paint(0xc3c8cc, { metalness: 0.8, roughness: 0.32 }), kupfer = M.copper(), porz = paint(0x7a4030, { roughness: 0.25 }), silikon = paint(0x9aa3a8, { roughness: 0.4 }), schwarz = paint(0x17191c, { roughness: 0.6 }), rot = paint(0xb3261e), gelb = paint(0xe9b41c), zaunG = paint(0x24432f), eisen = paint(0x6a7078, { metalness: 0.7, roughness: 0.45 });
  const con = M.concrete(); con.vertexColors = false; con.color.set(0xbab6ac);

  /* ---------- Sammler für Quader und Stäbe ---------- */
  const eimer = new Map(), eins = new T.BoxGeometry(1, 1, 1), stab6 = new T.CylinderGeometry(1, 1, 1, 10);
  // Isolator mit Schirmen, Höhe 1, größter Radius 1
  const isoG = (() => { const p = [[0, 0]]; for (let k = 0; k < 9; k++) { const y = k / 9; p.push([0.55, y], [0.55, y + 0.045], [1, y + 0.06], [0.58, y + 0.1]); } p.push([0.55, 1], [0, 1]); return new T.LatheGeometry(p.map(([r, y]) => new T.Vector2(r, y - 0.5)), 16); })();
  const sammle = (geo, part, mat, m4, opt) => { const k = geo.uuid + part + mat.uuid + (opt ? 's' : ''); let e = eimer.get(k); if (!e) eimer.set(k, e = { geo, part, mat, opt, l: [] }); e.l.push(m4); };
  const q0 = new T.Quaternion(), UP = V3(0, 1, 0);
  let ort = new T.Matrix4(); // Lage des Bauteils, an dem gerade gebaut wird
  const lage = (x, y, z, ry = 0) => { ort = new T.Matrix4().makeRotationY(ry).setPosition(x, y, z); };
  const kasten = (part, mat, x0, x1, y0, y1, z0, z1, opt) => sammle(eins, part, mat, ort.clone().multiply(new T.Matrix4().compose(V3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), q0, V3(x1 - x0, y1 - y0, z1 - z0))), opt);
  const stab = (part, mat, a, b, r, geo = stab6) => { const A = V3(...a), d = V3(...b).sub(A), L = d.length(); sammle(geo, part, mat, ort.clone().multiply(new T.Matrix4().compose(A.addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(UP, d.normalize()), V3(r, L, r)))); };
  const iso = (part, a, b, r, mat = porz) => stab(part, mat, a, b, r, isoG);
  const leeren = (parent = world) => { const out = []; for (const e of eimer.values()) { const im = new T.InstancedMesh(e.geo, e.mat, e.l.length); e.l.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; im.userData.innen = e.opt === 'innen' && e.part; reg(im, e.part, e.opt === 'huelle' ? { shell: true } : {}); parent.add(im); out.push(im); } eimer.clear(); return out; };
  const H = 'huelle', I = 'innen'; // Hülle: wird in der Innenansicht zu Glas. Innen: erst dann gezeichnet
  const hWeiss = M.shell(0xe9ebea), hBlau = M.shell(0x2a62ad), hDach = M.shell(0xdfe3e3), hGruen = M.shell(0x5d6a55);

  /* ---------- Gelände: Schotter, Fahrwege, Wiese (durchsichtig, darunter liegt die Landschaft) ---------- */
  const GX0 = -78, GX1 = 72, GZ0 = -42, GZ1 = 44, PX = 14;
  const X = (x) => (x - GX0) * PX, Z = (z) => (z - GZ0) * PX;
  const boden = canvasTex((GX1 - GX0) * PX, (GZ1 - GZ0) * PX, (g) => {
    const re = (f, x0, x1, z0, z1) => { g.fillStyle = f; g.fillRect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX); };
    re('#4c4e50', -70, 63, -32, 37);
    for (let i = 0; i < 26000; i++) { const v = 52 + rnd() * 62; g.fillStyle = `rgba(${v},${v},${v + 3},.6)`; g.fillRect(X(-70 + rnd() * 133), Z(-32 + rnd() * 69), 1 + rnd() * 2.4, 1 + rnd() * 2.4); }
    // festgefahrene Wege: Mittelgasse, Vorplatz, Umfahrung
    const weg = (x0, x1, z0, z1) => re('rgba(58,57,57,.62)', x0, x1, z0, z1);
    weg(-29, 63, -2.2, 2.2); weg(-29, -20.5, -32, 28); weg(-70, 63, 28, 34);
    re('#2f3134', 63, 72, 27.5, 34.5); re('#2f3134', 57, 63, 28, 34);
    for (const z of [-13.95, 13.95]) for (const x of [-22, 18.1]) for (const d of [-0.75, 0.75]) { re('#8f908c', x + d - 0.62, x + d + 0.62, z - 0.55, z + 0.55); re('#7a7b78', x + d - 0.4, x + d + 0.4, z - 0.35, z + 0.35); } // Kabelschächte
  });
  const platte = add(new T.Mesh(new T.PlaneGeometry(GX1 - GX0, GZ1 - GZ0).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: boden, roughness: 0.95, alphaTest: 0.5 })), (GX0 + GX1) / 2, 0.08, (GZ0 + GZ1) / 2); platte.userData.noShadow = true;
  const Y0 = 0.08;

  /* ---------- 64 Batteriestationen: je 8 Schränke im 20-Fuß-Rahmen ---------- */
  const SX = (i) => -16 + 4.55 * i, REIHE = [-22, -6, 6, 22], F0 = 0.45, KY = F0 + 0.17, KH = 2.521, KD = 1.13, KB = 1.203; // F0 Unterkante Rahmen, KY Unterkante Schrank
  const KZ = [-2.327, -1.124, 1.124, 2.327];
  // Schranktür nach Foto: Lüftungsgitter oben, Griff, sechseckige Druckentlastung, Warnschilder
  const tuerT = canvasTex(256, 512, (g) => {
    g.fillStyle = '#eef0ef'; g.fillRect(0, 0, 256, 512); g.strokeStyle = '#a9aeb0'; g.lineWidth = 3; g.strokeRect(9, 9, 238, 494);
    g.fillStyle = '#c9cdce'; g.fillRect(48, 44, 160, 104); g.fillStyle = '#7d8486'; for (let y = 50; y < 146; y += 9) g.fillRect(52, y, 152, 4);
    const sechs = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(k * TAU / 6) * r, y + Math.sin(k * TAU / 6) * r); g.fill(); };
    sechs(128, 292, 27, '#8f9698'); sechs(128, 292, 21, '#c2c7c8'); g.fillStyle = '#3b4043'; g.fillRect(24, 232, 13, 64);
    g.fillStyle = '#f0b91b'; g.beginPath(); g.moveTo(196, 390); g.lineTo(210, 414); g.lineTo(182, 414); g.fill(); g.fillStyle = '#b9bec0'; g.beginPath(); g.arc(128, 430, 17, 0, TAU); g.fill();
  });
  const hTuer = M.shell(0xffffff); hTuer.map = tuerT;
  const schrankG = new T.BoxGeometry(KD, KH, KB), schraenke = [], DET = { i: 0, r: 2, k: 2 }; // offener Schrank am Vorplatz, dritte Reihe
  const modT = canvasTex(256, 48, (g) => { g.fillStyle = '#c6cbd0'; g.fillRect(0, 0, 256, 48); g.fillStyle = '#7c848c'; for (let k = 0; k < 20; k++) g.fillRect(52 + k * 7.6, 12, 3, 24); g.fillStyle = '#262a2f'; g.fillRect(8, 13, 32, 22); g.fillRect(216, 13, 32, 22); g.fillStyle = '#ff7a1a'; g.fillRect(12, 18, 9, 12); g.fillStyle = '#2f7bff'; g.fillRect(235, 18, 9, 12); });
  const modMat = paint(0xc6cbd0), modFront = new T.MeshStandardMaterial({ map: modT, roughness: 0.5, metalness: 0.2 });
  const modG = new T.BoxGeometry(0.98, 0.186, 1.09), modL = [], modY = (m) => KY + 0.27 + m * 0.206; // 8 Module übereinander
  const WARN = canvasTex(128, 16, (g) => { g.fillStyle = '#e8b51d'; g.fillRect(0, 0, 128, 16); g.fillStyle = '#17191c'; for (let x = -16; x < 128; x += 20) { g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 10, 16); g.lineTo(x + 20, 0); g.lineTo(x + 10, 0); g.fill(); } }), warnM = new T.MeshStandardMaterial({ map: WARN, roughness: 0.5 });
  const m4 = (x, y, z, ry = 0) => new T.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const luefter = []; // sich drehende Lüfter (nur am offenen Schrank)
  for (let i = 0; i < 16; i++) REIHE.forEach((cz, r) => {
    const cx = SX(i), S = 'container'; lage(cx, 0, cz);
    for (const x of [-0.95, 0.95]) for (const z of [-2.75, 0, 2.75]) kasten(S, con, x - 0.24, x + 0.24, 0, F0, z - 0.3, z + 0.3);
    // Rahmen: Längs- und Querträger, Ecksäulen, Dachträger
    for (const x of [-1.219, 1.099]) { kasten(S, weiss, x, x + 0.12, F0, KY - 0.01, -3.029, 3.029); kasten(S, weiss, x, x + 0.12, 3.22, 3.346, -3.029, 3.029); }
    for (const z of [-3.029, 2.959]) { kasten(S, weiss, -1.099, 1.099, F0, KY - 0.01, z, z + 0.07); kasten(S, weiss, -1.099, 1.099, 3.22, 3.346, z, z + 0.07); }
    for (const x of [-1.219, 1.131]) for (const z of [-3.029, 2.941]) kasten(S, weiss, x, x + 0.088, KY - 0.01, 3.22, z, z + 0.088);
    for (const x of [-1.225, 0.725]) for (const z of [-3.035, 3.031]) kasten(S, warnM, x, x + 0.5, 3.235, 3.33, z, z + 0.004); // Warnstreifen an den Ecken
    // Lücke in der Mitte: Sammelkasten für die Gleichstromkabel
    kasten(S, grau, -0.72, 0.72, KY, KY + 1.55, -0.36, 0.36); for (const x of [-0.725, 0.72]) kasten(S, dgrau, x, x + 0.005, KY + 0.1, KY + 1.4, -0.3, 0.3);
    for (const [x, ry] of [[-0.575, Math.PI], [0.575, 0]]) KZ.forEach((z, k) => {
      const det = i === DET.i && r === DET.r && k === DET.k && x < 0;
      kasten(S, hWeiss, x - 0.42, x + 0.42, KY + KH + 0.002, KY + KH + 0.05, z - 0.46, z + 0.46, H); // Dachblech
      if (!det) schraenke.push(m4(cx + x, KY + KH / 2, cz + z, ry));
      const s = Math.sign(x), o = det ? undefined : I;
      // Innenleben: Gestell, Hochvolt-Box unten, Kältegerät oben hinter dem Gitter, Kühlleitungen, Melder und Aerosol
      for (const u of [-0.53, 0.5]) for (const w of [-0.585, 0.56]) kasten('rack', stahl, x + u, x + u + 0.03, KY + 0.03, KY + KH - 0.03, z + w, z + w + 0.025, o);
      kasten('rack', dgrau, x - 0.49, x + 0.49, KY + 0.035, KY + 0.235, z - 0.54, z + 0.54, o); for (const w of [-0.3, 0.3]) kasten('rack', gelb, x + s * 0.5 - 0.008, x + s * 0.5 + 0.008, KY + 0.09, KY + 0.18, z + w - 0.05, z + w + 0.05, o);
      kasten('kuehlung', grau, x - 0.4, x + 0.4, KY + 1.98, KY + 2.36, z - 0.5, z + 0.32, o);
      kasten('brandschutz', rot, x - 0.12, x + 0.12, KY + 2.4, KY + 2.49, z + 0.36, z + 0.45, o); kasten('brandschutz', weiss, x - 0.06, x + 0.06, KY + 2.42, KY + 2.49, z - 0.2, z - 0.08, o);
      for (let m = 0; m < 8; m++) if (!(det && m === 3)) modL.push([m4(cx + x, modY(m) + 0.093, cz + z, ry), det]);
      if (det) { for (const [w, mat] of [[-0.572, paint(0x3f7fd0)], [0.566, paint(0xc8553d)]]) stab('kuehlung', mat, [x + s * 0.525, KY + 0.28, z + w], [x + s * 0.525, KY + 2.02, z + w], 0.016); }
    });
  });
  {
    const im = new T.InstancedMesh(schrankG, [hTuer, hWeiss, hWeiss, hWeiss, hWeiss, hWeiss], schraenke.length); schraenke.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; world.add(reg(im, 'container', { shell: true }));
    for (const det of [true, false]) { const l = modL.filter((q) => q[1] === det), q = new T.InstancedMesh(modG, [modFront, modMat, modMat, modMat, modMat, modMat], l.length); l.forEach(([m], i) => q.setMatrixAt(i, m)); q.frustumCulled = false; q.userData.innen = !det && 'container'; world.add(reg(q, 'modul')); }
  }

  /* ---------- Offener Schrank: Tür aufgeklappt, ein Modul auf dem Montagewagen ---------- */
  const DX = SX(0) - 0.575, DZ = REIHE[2] + KZ[2], front = DX - KD / 2;
  const tuer = new T.Group(); add(tuer, front - 0.03, KY, DZ - KB / 2 + 0.01);
  { const t = net(new T.BoxGeometry(0.05, KH, KB - 0.02), [paint(0xf4f5f4), new T.MeshStandardMaterial({ map: tuerT, roughness: 0.45 }), weiss, weiss, weiss, weiss], 'container'); add(t, 0, KH / 2, (KB - 0.02) / 2, tuer);
    lage(DX, 0, DZ); for (const z of [-0.6, 0.58]) kasten('container', hWeiss, -KD / 2, KD / 2, KY, KY + KH, z, z + 0.02, H); kasten('container', weiss, KD / 2 - 0.02, KD / 2, KY, KY + KH, -0.58, 0.58); kasten('container', weiss, -KD / 2, KD / 2, KY + KH - 0.02, KY + KH, -0.58, 0.58);
    for (const z of [-0.29, 0.11]) { const f = new T.Group(); add(f, DX - 0.415, KY + 2.17, DZ + z); for (let k = 0; k < 7; k++) { const b = net(new T.BoxGeometry(0.012, 0.13, 0.045), schwarz, 'kuehlung'); b.position.set(0, Math.cos(k / 7 * TAU) * 0.08, Math.sin(k / 7 * TAU) * 0.08); b.rotation.x = k / 7 * TAU; f.add(b); } const ring = net(new T.TorusGeometry(0.155, 0.012, 8, 28).rotateY(Math.PI / 2), dgrau, 'kuehlung'); add(ring, DX - 0.415, KY + 2.17, DZ + z); luefter.push(f); }
  }
  const WX = front - 1.75, WY = modY(3); // Wagen: Mitte und Tischhöhe
  {
    lage(WX, 0, DZ); const S = 'modul';
    for (const z of [-0.5, 0.46]) kasten(S, gelb, -0.62, 0.62, WY - 0.09, WY - 0.03, z, z + 0.04); for (let k = 0; k < 6; k++) stab(S, alu, [-0.55 + k * 0.22, WY - 0.03, -0.46], [-0.55 + k * 0.22, WY - 0.03, 0.46], 0.022);
    for (const x of [-0.5, 0.5]) for (const z of [-0.48, 0.48]) { kasten(S, gelb, x - 0.03, x + 0.03, 0.24, WY - 0.09, z - 0.03, z + 0.03); stab(S, schwarz, [x, Y0 + 0.08, z - 0.025], [x, Y0 + 0.08, z + 0.025], 0.08); }
    for (const z of [-0.5, 0.46]) kasten(S, gelb, -0.62, 0.62, 0.2, 0.26, z, z + 0.04);
    // Wanne ohne Deckel
    const y = WY + 0.005; kasten(S, modMat, -0.5, 0.5, y, y + 0.012, -0.55, 0.55); for (const z of [-0.55, 0.538]) kasten(S, modMat, -0.5, 0.5, y + 0.012, y + 0.16, z, z + 0.012); for (const x of [-0.5, 0.488]) kasten(S, modMat, x, x + 0.012, y + 0.012, y + 0.12, -0.538, 0.538);
  }
  // 52 Zellen im Modul, eine davon ist nach oben herausgezogen
  const ZL = 0.94, ZH = 0.158, ZD = 0.0196, folie = new T.MeshStandardMaterial({ color: 0x33557f, roughness: 0.38, metalness: 0.35 }), ZOFF = 12, zLift = 0.36, zy = WY + 0.02 + ZH / 2, zz = (k) => DZ - 0.5236 + 0.01 + k * 0.0202;
  {
    const l = []; for (let k = 0; k < 52; k++) l.push(m4(WX, zy + (k === ZOFF ? zLift : 0), zz(k)));
    const im = new T.InstancedMesh(new T.BoxGeometry(ZL, ZH, ZD), folie, 52); l.forEach((m, k) => im.setMatrixAt(k, m)); im.frustumCulled = false; world.add(reg(im, 'zelle')); lage(0, 0, 0);
    for (let k = 0; k < 52; k++) for (const s of [-1, 1]) { const y = zy + (k === ZOFF ? zLift : 0), x = WX + s * ZL / 2; kasten('zelle', alu, Math.min(x, x + s * 0.004), Math.max(x, x + s * 0.004), y - ZH / 2 + 0.002, y + ZH / 2 - 0.002, zz(k) - 0.009, zz(k) + 0.009); kasten('zelle', (k % 2 ? s : -s) > 0 ? alu : kupfer, Math.min(x, x + s * 0.013), Math.max(x, x + s * 0.013), y + 0.015, y + 0.055, zz(k) - 0.006, zz(k) + 0.006); }
    for (const s of [-1, 1]) for (let k = s > 0 ? 0 : 1; k < 51; k += 2) if (k !== ZOFF && k + 1 !== ZOFF) kasten('modul', alu, WX + s * 0.4835 - 0.0025, WX + s * 0.4835 + 0.0025, zy + 0.018, zy + 0.052, zz(k) - 0.007, zz(k + 1) + 0.007); // Verbinder: abwechselnd links und rechts, also in Reihe
    for (const s of [-1, 1]) stab('modul', schwarz, [WX + s * 0.43, zy + ZH / 2 + 0.002, zz(ZOFF)], [WX + s * 0.43, zy + zLift - ZH / 2, zz(ZOFF)], 0.006); // Haltestifte der Hebehilfe
  }

  /* ---------- 32 Wechselrichter mit Transformator, dazwischen Eigenversorgung ---------- */
  const WR = [-16.6, -11.3, 11.3, 16.6], HC = [SX(3.5), SX(11.5)], SKID = [[-12.6, 1], [-5.3, -1], [5.3, 1], [12.6, -1]]; // Richtung: Wechselrichter zeigen paarweise zueinander
  const wrT = canvasTex(256, 256, (g) => { g.fillStyle = '#eceeed'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#a4a9ab'; g.lineWidth = 3; for (const x of [6, 88, 170]) { g.strokeRect(x, 10, 78, 236); g.fillStyle = '#8b9193'; for (let y = 182; y < 236; y += 9) g.fillRect(x + 12, y, 54, 4); g.fillStyle = '#34393c'; g.fillRect(x + 64, 116, 7, 28); } g.fillStyle = '#f0b91b'; g.fillRect(38, 56, 16, 14); g.fillStyle = '#23282b'; g.fillRect(116, 44, 26, 18); });
  const hWr = M.shell(0xffffff); hWr.map = wrT; const wrG = new T.BoxGeometry(2.5, 2.35, 2.1), wrL = [], NSP = [[], [], []], HSP = [[], [], []]; // Wege der drei Phasen: Wechselrichter zum Transformator, Transformator zum Schaltschrank
  for (const hc of HC) WR.forEach((cz, w) => {
    for (const [dx, s] of SKID) {
      const x0 = hc + dx; lage(x0, 0, cz, s > 0 ? 0 : Math.PI); const P = 'pcs', welt = (l) => l.map(([x, y, z]) => [x0 + s * x, y, cz + s * z]);
      const zd = s * Math.sign(REIHE[w] - cz); // Seite, von der die Gleichstromkabel kommen
      for (const x of [-2.6, 0, 2.6]) for (const z of [-0.85, 0.85]) kasten(P, con, x - 0.25, x + 0.25, 0, 0.4, z - 0.25, z + 0.25);
      for (const z of [-1.1, 0.96]) kasten(P, stahl, -2.95, 2.95, 0.4, 0.55, z, z + 0.14); for (const x of [-2.95, -1.4, 0.15, 2.81]) kasten(P, stahl, x, x + 0.14, 0.4, 0.55, -0.96, 0.96);
      // Wechselrichter mit überstehendem Dach
      wrL.push(ort.clone().multiply(m4(1.55, 0.55 + 1.175, 0))); kasten(P, hDach, 0.2, 2.9, 2.905, 3.2, -1.2, 1.2, H); kasten(P, hWeiss, 0.35, 2.75, 3.2, 3.26, -1.05, 1.05, H);
      // innen: Gleichstromschienen, drei Leistungsblöcke, Drosseln, Lüfter
      // Gleichstrom: Plus- und Minusschiene, von beiden Batteriestationen je ein Kabelpaar, zu jedem Leistungsblock zwei Abgänge
      for (const [q, z] of [[0, 0.8], [1, 0.66]]) { kasten(P, kupfer, 0.5, 2.6, 0.8, 0.9, zd * z - 0.025, zd * z + 0.025, I);
        for (const a of [-0.27, 0.27]) { const x = 1.55 + a + (q ? 0.05 : -0.05); stab(P, schwarz, [x, 0, zd * 0.9], [x, 0.85, zd * 0.9], 0.028); stab(P, schwarz, [x, 0.85, zd * 0.9], [x, 0.85, zd * z], 0.028); }
        for (let k = 0; k < 3; k++) { const x = 0.74 + k * 0.72 + q * 0.26; kasten(P, kupfer, x - 0.02, x + 0.02, 0.9, 1.0, zd * z - 0.02, zd * z + 0.02, I); kasten(P, kupfer, x - 0.02, x + 0.02, 1.0, 1.03, Math.min(zd * 0.43, zd * (z + 0.02)), Math.max(zd * 0.43, zd * (z + 0.02)), I); kasten(P, kupfer, x - 0.02, x + 0.02, 1.03, 1.15, zd * 0.45 - 0.02, zd * 0.45 + 0.02, I); } }
      // Drehstrom: je Phase ein Leistungsblock, eine Drossel und eine Leitung zur Unterspannungsseite des Transformators
      for (let k = 0; k < 3; k++) { const xd = 0.87 + k * 0.72, bahn = -0.3 - k * 0.12, xt = -0.32 - k * 0.38, l = [[xd, 0.66, 0.15], [xd, 0.62, 0.15], [xd, 0.62, bahn], [0.12, 0.62, bahn], [0.12, 2.3, bahn], [xt, 2.3, bahn], ...(k ? [[xt, 2.3, -0.3]] : [])]; for (let q = 1; q < l.length; q++) stab(P, kupfer, l[q - 1], l[q], 0.028); NSP[k].push(welt(l));
        // Oberspannungsseite: Kabel vom Transformator in den Schaltschrank
        const xo = -1.08 + k * 0.38, bo = 0.3 + k * 0.12, h = [[xo, 2.44, 0.3], ...(k ? [[xo, 2.44, bo]] : []), [-1.9, 2.44, bo], [-1.9, 2.3, bo]]; stab('trafo', schwarz, [xo, 2.38, 0.3], [xo, 2.44, 0.3], 0.024); for (let q = 1; q < h.length; q++) stab('trafo', schwarz, h[q - 1], h[q], 0.024); HSP[k].push(welt(h)); }
      for (let k = 0; k < 3; k++) { const u = 0.62 + k * 0.72; kasten(P, dgrau, u, u + 0.5, 1.15, 2.05, -0.6, 0.55, I); for (let q = 0; q < 6; q++) kasten(P, alu, u + 0.03 + q * 0.08, u + 0.05 + q * 0.08, 1.2, 2, 0.55, 0.72, I); stab(P, kupfer, [u + 0.25, 0.66, 0.15], [u + 0.25, 1.05, 0.15], 0.2); kasten(P, rot, u + 0.05, u + 0.45, 2.1, 2.16, -0.5, 0.45, I); stab(P, schwarz, [u + 0.25, 2.5, 0], [u + 0.25, 2.62, 0], 0.27); }
      // Transformator mit Kühlrippen, Durchführungen unter Hauben
      kasten('trafo', hGruen, -1.3, -0.1, 0.6, 2, -0.62, 0.62, H); kasten('trafo', hGruen, -1.36, -0.04, 2, 2.05, -0.68, 0.68, H);
      for (let k = 0; k < 9; k++) for (const [a, b] of [[-1.02, -0.62], [0.62, 1.02]]) kasten('trafo', tgruen, -1.26 + k * 0.137, -1.235 + k * 0.137, 0.75, 1.85, a, b);
      kasten('trafo', eisen, -1.2, -0.2, 0.72, 0.92, -0.16, 0.16, I); kasten('trafo', eisen, -1.2, -0.2, 1.66, 1.86, -0.16, 0.16, I); for (let k = 0; k < 3; k++) { stab('trafo', eisen, [-1.08 + k * 0.38, 0.92, 0], [-1.08 + k * 0.38, 1.66, 0], 0.09); stab('trafo', kupfer, [-1.08 + k * 0.38, 0.98, 0], [-1.08 + k * 0.38, 1.6, 0], 0.175); }
      for (let k = 0; k < 3; k++) { iso('trafo', [-1.08 + k * 0.38, 2.05, 0.3], [-1.08 + k * 0.38, 2.4, 0.3], 0.07); iso('trafo', [-1.08 + k * 0.38, 2.05, -0.3], [-1.08 + k * 0.38, 2.28, -0.3], 0.06, silikon); }
      // Schaltschrank für das 20-kV-Kabel
      kasten('trafo', grau, -2.8, -1.65, 0.55, 2.25, -0.85, 0.85); kasten('trafo', dgrau, -2.83, -2.8, 0.7, 2.1, -0.75, -0.05); kasten('trafo', dgrau, -2.83, -2.8, 0.7, 2.1, 0.05, 0.75); kasten('trafo', dach, -2.88, -1.6, 2.25, 2.32, -0.92, 0.92);
    }
    lage(hc, 0, cz); const E = 'eigen'; kasten(E, con, -1.2, 1.2, 0, 0.3, -1.6, 1.6); kasten(E, blau, -1.15, 1.15, 0.3, 2.55, -1.55, 1.55); kasten(E, dach, -1.28, 1.28, 2.55, 2.72, -1.7, 1.7);
    for (const s of [-1, 1]) { kasten(E, grau, s * 1.165 - 0.015, s * 1.165 + 0.015, 0.4, 2.35, -1.2, -0.25); for (let k = 0; k < 6; k++) kasten(E, dgrau, s * 1.165 - 0.02, s * 1.165 + 0.02, 1.4 + k * 0.12, 1.45 + k * 0.12, 0.2, 1.1); }
  });
  { const im = new T.InstancedMesh(wrG, [hWeiss, hWeiss, hWeiss, hWeiss, hWr, hWr], wrL.length); wrL.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; world.add(reg(im, 'pcs', { shell: true })); }

  /* ---------- Schallschutzwand auf drei Seiten, Blitzfangmasten, Zaun ---------- */
  const WX0 = -19, WX1 = 57, WZ = 25.8;
  {
    const P = 'wand', bret = [[0.4, 2.2, paint(0x2f5b3a)], [2.2, 4.1, paint(0x4f8a58)], [4.1, 6, paint(0x9ccbaa, { roughness: 0.3 })]], n = 19, L = (WX1 - WX0) / n; lage(0, 0, 0);
    const feld = (x0, x1, z0, z1) => { const q = Math.abs(x1 - x0) > Math.abs(z1 - z0); const d = 0.06; if (q) { kasten(P, con, x0, x1, 0, 0.4, z0 - 0.12, z0 + 0.12); for (const [a, b, m] of bret) { kasten(P, m, x0 + 0.1, x1 - 0.1, a + 0.02, b - 0.02, z0 - d, z0 + d); for (let y = a + 0.3; y < b - 0.1; y += 0.3) kasten(P, m, x0 + 0.1, x1 - 0.1, y - 0.03, y + 0.03, z0 - d - 0.03, z0 + d + 0.03); } } else { kasten(P, con, x0 - 0.12, x0 + 0.12, 0, 0.4, z0, z1); for (const [a, b, m] of bret) { kasten(P, m, x0 - d, x0 + d, a + 0.02, b - 0.02, z0 + 0.1, z1 - 0.1); for (let y = a + 0.3; y < b - 0.1; y += 0.3) kasten(P, m, x0 - d - 0.03, x0 + d + 0.03, y - 0.03, y + 0.03, z0 + 0.1, z1 - 0.1); } } };
    const post = (x, z) => { for (const s of [-1, 1]) kasten(P, eisen, x - 0.1, x + 0.1, 0, 6.15, z + s * 0.11 - 0.015, z + s * 0.11 + 0.015); kasten(P, eisen, x - 0.015, x + 0.015, 0, 6.15, z - 0.09, z + 0.09); };
    for (const z of [-WZ, WZ]) for (let k = 0; k <= n; k++) { post(WX0 + k * L, z); if (k < n) feld(WX0 + k * L, WX0 + (k + 1) * L, z, z); }
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const a = 4 + k * 4.36, b = a + 4.36; post(WX1, s * a); feld(WX1, WX1, Math.min(s * a, s * b), Math.max(s * a, s * b)); } // in der Mitte bleibt die Durchfahrt frei
    const mast = (x, z, h = 10) => { kasten(P, con, x - 0.3, x + 0.3, 0, 0.2, z - 0.3, z + 0.3); stab(P, alu, [x, 0.2, z], [x, h * 0.55, z], 0.045); stab(P, alu, [x, h * 0.55, z], [x, h, z], 0.02); };
    for (const z of [-24.9, -13.95, -2.7, 2.7, 13.95, 24.9]) for (let k = 0; k < 8; k++) mast(SX(2 * k + (Math.abs(z) > 20 ? 0.5 : 1.5)), z);
    for (const x of [-63.5, -49.8, -32.4]) for (const z of [-15, 0, 15]) mast(x, z, 13);
    // Zäune
    const mt = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(40,78,54,.95)'; g.lineWidth = 3; for (const k of [0, 32]) { g.beginPath(); g.moveTo(k + 1, 0); g.lineTo(k + 1, 64); g.stroke(); } g.lineWidth = 4; g.beginPath(); g.moveTo(0, 2); g.lineTo(64, 2); g.stroke(); });
    const zaun = (pts, h) => { for (let k = 0; k < pts.length - 1; k++) { const [a, b] = [pts[k], pts[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / 2.5)); for (let q = 0; q <= m; q++) { const x = a[0] + (b[0] - a[0]) * q / m, z = a[1] + (b[1] - a[1]) * q / m; kasten('', zaunG, x - 0.03, x + 0.03, 0, h, z - 0.03, z + 0.03); }
      const t = mt.clone(); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(l / 0.22, h / 0.3); const f = new T.Mesh(new T.PlaneGeometry(l, h - 0.1), new T.MeshStandardMaterial({ map: t, transparent: true, side: T.DoubleSide, roughness: 0.7, depthWrite: false })); f.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); f.userData.noShadow = true; add(f, (a[0] + b[0]) / 2, h / 2 + 0.05, (a[1] + b[1]) / 2); } };
    zaun([[63, 28], [63, -32], [-70, -32], [-70, 37], [63, 37], [63, 34.4]], 2.2); zaun([[-30, 2.5], [-30, 15.6], [-66, 15.6], [-66, -15.6], [-30, -15.6], [-30, -2.5]], 1.9); // Umspannwerk mit Tor zum Vorplatz
  }

  /* ---------- Umspannwerk: zwei gleiche 110-kV-Felder mit Transformator ---------- */
  const BAY = [-7.2, 7.2], PH = [-1.9, 0, 1.9], LY = 4.75, TX = -36.2; // LY Höhe der Leiter
  const uluefter = [];
  for (const bz of BAY) {
    lage(0, 0, bz); const N = 'netz', U = 'utrafo';
    const fuss = (x, z, b = 0.55) => kasten(N, con, x - b, x + b, 0, 0.3, z - b, z + b);
    const stuetze = (x, z, h = 2.35) => { fuss(x, z); stab(N, stahl, [x, 0.3, z], [x, h, z], 0.09); kasten(N, stahl, x - 0.2, x + 0.2, h, h + 0.06, z - 0.2, z + 0.2); };
    for (const z of PH) {
      stuetze(-60.5, z); iso(N, [-60.5, 2.41, z], [-60.5, LY - 0.1, z], 0.2, silikon); stab(N, schwarz, [-60.72, 0, z], [-60.72, 1.9, z], 0.06); stab(N, schwarz, [-60.72, 1.9, z], [-60.5, 2.38, z], 0.06); // Kabelendverschluss
      stuetze(-55.2, z); stab(N, grau, [-55.2, 2.41, z], [-55.2, 3, z], 0.27); iso(N, [-55.2, 3, z], [-55.2, LY - 0.1, z], 0.22, silikon); // Spannungswandler
      for (const x of [-52.7, -51.3]) { stuetze(x, z); iso(N, [x, 2.41, z], [x, LY - 0.1, z], 0.15); } stab(N, stahl, [-52.7, 2.2, z], [-51.3, 2.2, z], 0.06); // Trennschalter mit Schaltarm
      stuetze(-48.3, z); iso(N, [-48.3, 2.41, z], [-48.3, 3.55, z], 0.17, silikon); iso(N, [-48.3, 3.6, z], [-48.3, LY - 0.1, z], 0.21, silikon); // Leistungsschalter
      stuetze(-45.4, z); iso(N, [-45.4, 2.41, z], [-45.4, 4.2, z], 0.19); stab(N, grau, [-45.75, 4.5, z], [-45.05, 4.5, z], 0.28); // Stromwandler
      stuetze(-42.9, z); iso(N, [-42.9, 2.41, z], [-42.9, LY - 0.1, z], 0.13, silikon); // Überspannungsableiter
      stab(N, alu, [-60.5, LY, z], [-52.7, LY, z], 0.035); stab(N, rot, [-52.7, LY, z], [-52.05, LY, z], 0.045); stab(N, rot, [-51.95, LY, z], [-51.3, LY, z], 0.045); kasten(N, eisen, -52.07, -51.93, LY - 0.07, LY + 0.07, z - 0.06, z + 0.06); // geschlossener Kontakt
      stab(N, alu, [-51.3, LY, z], [-48.3, LY, z], 0.035); stab(N, alu, [-48.3, 3.575, z], [-47.2, 3.575, z], 0.035); stab(N, alu, [-47.2, 3.575, z], [-47.2, LY, z], 0.035); stab(N, alu, [-47.2, LY, z], [-45.75, LY, z], 0.035); // oben hinein, durch die Schaltkammer, in der Mitte heraus
      stab(N, alu, [-45.05, LY, z], [-42.9, LY, z], 0.035);
      stab(N, alu, [-42.9, LY, z], [TX - 0.95, 5.72, z], 0.03);
      iso(N, [-57.8, 8.95, z], [-57.8, 7.7, z], 0.13); stab(N, alu, [-57.8, 7.7, z], [-57.8, LY, z], 0.025); // Abspannung am Portal
      iso(U, [TX - 0.8, 4.02, z], [TX - 0.95, 5.6, z], 0.17); // 110-kV-Durchführung
      iso(U, [TX + 0.75, 4.02, z * 0.45], [TX + 0.8, 4.6, z * 0.45], 0.1); stab(U, schwarz, [TX + 0.8, 4.6, z * 0.45], [TX + 1.75, 4.45, z * 0.45], 0.05); stab(U, schwarz, [TX + 1.75, 4.45, z * 0.45], [TX + 1.75, 0, z * 0.45], 0.05); // 20-kV-Seite
    }
    kasten(N, grau, -48.65, -47.95, 1.15, 2.05, -0.6, 0.6); kasten(N, grau, -53, -52.6, 1.0, 1.7, 0.7, 1.2); // Antriebe
    // Auffangwanne
    for (const z of [-5.6, 5.4]) kasten(U, con, -41.6, -31.6, 0, 0.55, z, z + 0.2); for (const x of [-41.6, -31.8]) kasten(U, con, x, x + 0.2, 0, 0.55, -5.4, 5.4); kasten(U, paint(0x64757f, { roughness: 0.9 }), -41.4, -31.8, 0.05, 0.16, -5.4, 5.4);
    for (const z of [-1.7, 1.5]) kasten(U, con, TX - 1.7, TX + 1.7, 0.16, 0.85, z, z + 0.4);
    // Kessel, Deckel, Kern und Wicklungen
    kasten(U, hGruen, TX - 1.25, TX + 1.25, 0.95, 3.95, -2.9, 2.9, H); kasten(U, hGruen, TX - 1.35, TX + 1.35, 3.95, 4.02, -3, 3, H); kasten(U, dgrau, TX - 1.3, TX + 1.3, 0.85, 0.95, -2.95, 2.95);
    for (let k = 0; k < 7; k++) for (const s of [-1, 1]) kasten(U, tgruen, TX + s * 1.29 - 0.04, TX + s * 1.29 + 0.04, 1, 3.9, -2.55 + k * 0.85 - 0.05, -2.55 + k * 0.85 + 0.05);
    kasten(U, eisen, TX - 0.36, TX + 0.36, 1.1, 1.65, -2.35, 2.35, I); kasten(U, eisen, TX - 0.36, TX + 0.36, 3.2, 3.72, -2.35, 2.35, I);
    for (const z of [-1.72, 0, 1.72]) {
      stab(U, eisen, [TX, 1.65, z], [TX, 3.2, z], 0.36); const cu = paint(0xa8714a, { metalness: 0.6, roughness: 0.42, side: T.DoubleSide });
      const w1 = net(new T.CylinderGeometry(0.52, 0.52, 1.44, 36), cu, U), w2 = net(new T.CylinderGeometry(0.78, 0.78, 1.36, 40, 1, true, -0.35, TAU * 0.72), paint(0xb58a62, { metalness: 0.45, roughness: 0.5, side: T.DoubleSide }), U); // Oberspannungswicklung aufgeschnitten
      for (const w of [w1, w2]) { w.userData.innen = U; add(w, TX, 2.425, bz + z); }
      for (let k = 0; k < 9; k++) { const t = net(new T.TorusGeometry(0.785, 0.016, 5, 36, TAU * 0.72).rotateX(Math.PI / 2), kupfer, U); t.userData.innen = U; add(t, TX, 1.82 + k * 0.15, bz + z); }
    }
    // Kühler an beiden Enden mit Lüftern, Ausdehnungsgefäß
    for (const s of [-1, 1]) { for (let k = 0; k < 12; k++) kasten(U, tgruen, TX - 1.15 + k * 0.2, TX - 1.11 + k * 0.2, 1.25, 3.7, s > 0 ? 3.15 : -4.15, s > 0 ? 4.15 : -3.15); for (const y of [1.35, 3.6]) { stab(U, tgruen, [TX - 1.2, y, s * 3.65], [TX + 1.15, y, s * 3.65], 0.08); stab(U, tgruen, [TX, y, s * 2.9], [TX, y, s * 3.65], 0.08); }
      for (const x of [-0.6, 0.55]) { const f = new T.Group(); add(f, TX + x, 1.12, bz + s * 3.65); for (let k = 0; k < 4; k++) { const b = net(new T.BoxGeometry(0.4, 0.015, 0.11), dgrau, U); b.position.set(Math.cos(k * TAU / 4) * 0.22, 0, -Math.sin(k * TAU / 4) * 0.22); b.rotation.set(0, k * TAU / 4, 0); f.add(b); } uluefter.push(f); } }
    stab(U, creme, [TX + 0.55, 5.35, -2.1], [TX + 0.55, 5.35, 2.1], 0.5); for (const z of [-1.5, 1.5]) kasten(U, tgruen, TX + 0.35, TX + 0.75, 4.02, 4.95, z - 0.08, z + 0.08); stab(U, tgruen, [TX + 0.1, 4.02, -0.95], [TX + 0.1, 5.2, -0.95], 0.05); kasten(U, rot, TX + 0.02, TX + 0.18, 4.4, 4.58, -1.05, -0.85);
    kasten(U, grau, TX + 1.36, TX + 1.75, 1.5, 3, 1.5, 2.5); // Stufenschalter
  }
  { lage(0, 0, 0); const N = 'netz'; for (const z of [-13.2, 0, 13.2]) { kasten(N, con, -58.8, -56.8, 0, 0.45, z - 1, z + 1); kasten(N, creme, -58.05, -57.55, 0.45, 9.4, z - 0.25, z + 0.25); stab(N, alu, [-57.8, 9.4, z], [-57.8, 14, z], 0.04); } kasten(N, creme, -58, -57.6, 8.95, 9.35, -13.2, 13.2); }

  /* ---------- Gebäude: je Block Leitwarte, Mittelspannungsschaltanlage, Nebengebäude, Lager ---------- */
  const fenster = [];
  for (const s of [-1, 1]) {
    const zc = s * 21.5; lage(0, 0, zc);
    const haus = (P, x0, x1, h, b) => { kasten(P, con, x0 - 0.05, x1 + 0.05, 0, 0.35, -b - 0.05, b + 0.05); kasten(P, hBlau, x0, x1, 0.35, h, -b, b, H); kasten(P, hDach, x0 - 0.2, x1 + 0.2, h, h + 0.22, -b - 0.2, b + 0.2, H); };
    haus('msv', -47.5, -38, 3.4, 1.55); haus('ems', -58, -48.5, 3.4, 1.55); haus('eigen', -36.6, -33.4, 3.1, 1.5);
    const vz = -s; // Türen zeigen zum Umspannwerk
    for (const [P, x] of [['msv', -46.6], ['msv', -39.4], ['ems', -49.8], ['eigen', -35.6]]) kasten(P, grau, x, x + 1.05, 0.4, 2.6, vz * 1.575 - 0.025, vz * 1.575 + 0.025);
    for (const x of [-56.8, -54.6, -52.4]) { const f = net(new T.PlaneGeometry(1.4, 0.95), new T.MeshStandardMaterial({ color: 0x20303d, roughness: 0.08, metalness: 0.3, emissive: 0xffd9a0, emissiveIntensity: 0 }), 'ems'); f.material.userData.lampMat = true; f.rotation.y = vz > 0 ? 0 : Math.PI; add(f, x, 2, zc + vz * 1.56); fenster.push(f); }
    // Schaltanlage innen: 7 Felder
    for (let k = 0; k < 7; k++) { const x = -45.9 + k * 1.0; kasten('msv', weiss, x, x + 0.9, 0.38, 2.75, -0.75, 0.45, I); kasten('msv', paint(0x1aa3c4), x + 0.08, x + 0.82, 2.1, 2.6, vz > 0 ? 0.45 : -0.78, vz > 0 ? 0.48 : -0.75, I); kasten('msv', dgrau, x + 0.3, x + 0.6, 1.3, 1.75, vz > 0 ? 0.45 : -0.78, vz > 0 ? 0.48 : -0.75, I); for (const q of [-1, 0, 1]) stab('msv', schwarz, [x + 0.45 + q * 0.14, 0, -0.15], [x + 0.45 + q * 0.14, 0.4, -0.15], 0.035); }
    for (const z of [-0.45, -0.15, 0.15]) { stab('msv', dgrau, [-45.8, 2.86, z], [-39.1, 2.86, z], 0.055); for (let k = 0; k < 7; k++) stab('msv', dgrau, [-45.45 + k, 2.75, z], [-45.45 + k, 2.86, z], 0.05); } // Sammelschiene: drei einzeln isolierte Leiter
    // Leitwarte innen: Schutzschränke, Tisch, Bildschirme
    for (let k = 0; k < 4; k++) kasten('ems', dgrau, -51.6 + k * 0.62, -51.03 + k * 0.62, 0.38, 2.5, vz > 0 ? -1.4 : 0.6, vz > 0 ? -0.6 : 1.4, I);
    kasten('ems', paint(0xc9a877), -57, -53, 1.08, 1.13, -0.35, 0.45, I); for (const x of [-56.8, -53.25]) kasten('ems', dgrau, x, x + 0.06, 0.38, 1.08, -0.25, 0.35, I);
    for (let k = 0; k < 3; k++) { const t = canvasTex(128, 80, (g) => { g.fillStyle = '#0c1722'; g.fillRect(0, 0, 128, 80); g.strokeStyle = ['#5ee6b0', '#ffb347', '#6cc6ff'][k]; g.lineWidth = 3; g.beginPath(); for (let x = 4; x < 124; x += 4) g.lineTo(x, 42 + Math.sin(x * 0.07 + k * 2) * 17 + Math.sin(x * 0.21) * 5); g.stroke(); g.fillStyle = 'rgba(255,255,255,.25)'; for (let y = 16; y < 76; y += 16) g.fillRect(4, y, 120, 1); });
      const b = net(new T.PlaneGeometry(1, 0.62), new T.MeshBasicMaterial({ map: t }), 'ems'); b.userData.innen = 'ems'; b.rotation.y = vz > 0 ? 0 : Math.PI; add(b, -56.2 + k * 1.15, 1.62, zc); kasten('ems', schwarz, -56.72 + k * 1.15, -55.68 + k * 1.15, 1.29, 1.95, vz > 0 ? -0.05 : 0.015, vz > 0 ? -0.015 : 0.05, I); }
    // Lagercontainer
    kasten('', grau, -31.5, -29.1, 0.1, 2.7, -3, 3); for (let k = 0; k < 20; k++) for (const x of [-31.53, -29.1]) kasten('', grau, x, x + 0.03, 0.2, 2.6, -2.9 + k * 0.3, -2.75 + k * 0.3);
  }

  const lampM = new T.MeshStandardMaterial({ color: 0xf5f1e4, emissive: 0xffe3b0, emissiveIntensity: 0 }); lampM.userData.lampMat = true;
  const schein = [], softT = canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
  { lage(0, 0, 0); for (const [x, z] of [[-25, -13], [-25, 14], [-8, 0], [13.5, 0], [35, 0], [54, 0], [-64, -17.5], [-64, 17.5], [-10, 30.5], [28, 30.5]]) { const s = Math.abs(z) < 1 ? 2.75 : 0, zz0 = z + s; stab('', alu, [x, 0, zz0], [x, 5, zz0], 0.05); const k = new T.Mesh(new T.BoxGeometry(0.5, 0.1, 0.25), lampM); k.userData.lamp = true; add(k, x, 5.02, zz0 - (s ? 0.4 : 0));
    const f = new T.Mesh(new T.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softT, color: 0xffcf8a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); f.userData.fx = true; f.renderOrder = 3; f.visible = false; add(f, x, 0.14, z); schein.push(f); } }
  leeren();
  world.traverse((o) => { if (o.userData.innen) o.visible = false; });

  /* ---------- Energiefluss: Gleichstrom, 20 kV und 110 kV. Die Kabel liegen im Boden, die Streifen zeigen ihren Weg ---------- */
  const FL = [];
  {
    // Drehstrom läuft in drei Leitern: je Phase ein eigenes Netz, die Streifen um ein Drittel versetzt. 20 kV: vier Kabelstrecken je Block (angenommen), jede mit vier Wechselrichtern
    const y = 0.2, dc = [], stich = [[], [], []], strecke = [[], [], []], ab = [[], [], []];
    HC.forEach((hc, h) => WR.forEach((wz, w) => { const cz = REIHE[w], ri = Math.sign(wz - cz), aussen = Math.sign(wz), zu = Math.sign(wz - aussen * 13.95), zl = aussen * 13.95 + zu * (h ? 0.45 : 0.9), rang = aussen * zu * (h ? 1 : 2); // rang: Reihenfolge von innen nach außen, damit sich keine Strecken kreuzen
      SKID.forEach(([dx, s], k) => { const xw = hc + dx + s * 1.55; for (const o of [-2.275, 2.275]) { const xc = hc + [-13.65, -4.55, 4.55, 13.65][k] + o, xe = xw + Math.sign(o) * 0.27; dc.push([[xc, y, cz + ri * 3.1], [xc, y, cz + ri * 3.7], [xe, y, cz + ri * 3.7], [xe, y, wz - ri * 0.9], [xe, 0.85, wz - ri * 0.9]]); }
        const xt = hc + dx - s * 2.2; for (const c of [-1, 0, 1]) stich[c + 1].push([[xt - zu * aussen * c * 0.14, y, wz - zu * 0.95], [xt - zu * aussen * c * 0.14, y, zl + aussen * c * 0.14]]); });
      const n = rang > 0 ? rang + 1 : rang + 2; // 0 innen … 3 außen
      for (const c of [-1, 0, 1]) { const q = c * 0.15, xk = -26.75 + n * 0.45 + q, zk = aussen * (17 + n * 0.4 + q); strecke[c + 1].push([[hc + 14.8, y, zl + aussen * q], [xk, y, zl + aussen * q], [xk, y, zk], [-42.45 + n + q, y, zk], [-42.45 + n + q, y, aussen * 19.85]]); } }));
    for (const s of [-1, 1]) for (const c of [-1, 0, 1]) { const x = TX + 1.75, z = s * 7.2 + c * 0.855, q = s * c; ab[c + 1].push([[-45.45 + q * 0.24, y, s * 19.85], [-45.45 + q * 0.24, y, s * (16.3 - q * 0.24)], [x - 0.42 + q * 0.24, y, s * (16.3 - q * 0.24)], [x - 0.42 + q * 0.24, y, z], [x, y, z], [x, 4.45, z], [TX + 0.8, 4.6, z]]); }
    // Leitungslänge → gleiche Strichlänge: je Gruppe eigene Wiederholung
    const GELB = 0xffd36b, 
      // Stützpunkte dicht an den Ecken halten die Strecken gerade und die Ecken rechtwinklig
      eckig = (l) => l.flatMap((p, i) => { if (!i || i === l.length - 1) return [p]; const nah = (q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), t = Math.min(0.12, d * 0.3) / (d || 1); return p.map((v, j) => v + (q[j] - v) * t); }; return [nah(l[i - 1]), p, nah(l[i + 1])]; }),
      dreh = (wege, r, farbe, rep, tempo) => wege.forEach((l, k) => { const u = flow(l.map(eckig), r, farbe, world, rep, { soft: true }); u.uPh.value = k / 3; FL.push([u, tempo, 1]); });
    FL.push([flow(dc.map(eckig), 0.05, 0x5ee6b0, world, 2), 0.5, 1]);
    dreh(NSP, 0.042, GELB, 2, 0.5); dreh(HSP, 0.038, GELB, 1, 0.5); dreh(stich, 0.034, GELB, 1, 0.5); dreh(strecke, 0.03, GELB, 14, 0.9); dreh(ab, 0.055, GELB, 6, 0.9);
    // 110 kV: durch Überspannungsableiter-Abzweig, Stromwandler, Leistungsschalter und Trennschalter zum Kabelendverschluss, dann im Boden zum Netz
    dreh(PH.map((z) => BAY.map((bz) => [[TX - 0.95, 5.72, bz + z], [-42.9, LY, bz + z], [-47.2, LY, bz + z], [-47.2, 3.575, bz + z], [-48.3, 3.575, bz + z], [-48.3, LY, bz + z], [-60.5, LY, bz + z]])), 0.075, 0xff9a4a, 5, 0.9);
    dreh(PH.map((z) => BAY.map((bz) => [[-60.72, 2, bz + z], [-60.72, y, bz + z], [-120, y, bz + z]])), 0.08, 0xff9a4a, 9, 0.9);
  }
  // Kühlmittel am offenen Schrank: ruhende Pfeile, blau hinunter, rot hinauf
  const pfeile = (() => { const g = new T.ConeGeometry(0.036, 0.1, 12), im = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: 0.4 }), 10); for (let k = 0; k < 10; k++) { const auf = k >= 5; im.setMatrixAt(k, new T.Matrix4().compose(V3(DX - 0.525, KY + 0.45 + (k % 5) * 0.34, DZ + (auf ? 0.566 : -0.572)), new T.Quaternion().setFromAxisAngle(V3(1, 0, 0), auf ? 0 : Math.PI), V3(1, 1, 1))); im.setColorAt(k, new T.Color(auf ? 0xd6492f : 0x2f77dd)); } im.frustumCulled = false; world.add(c.reg(im, 'kuehlung')); return im; })();
  pfeile.material.userData.lampMat = true;

  /* ---------- Bewuchs, Nachbarn, Windräder in der Ferne ---------- */
  {
    const kugel = new T.IcosahedronGeometry(1, 1), l = [], st = [], herbst = [0x4d6b35, 0x5b7638, 0x6f7f3c, 0x86853a, 0x415f33];
    const busch = (x, z, r, h) => { l.push([x, h * 0.62, z, r, h * 0.5, r]); };
    for (let k = 0; k < 46; k++) { const x = -75.5 + rnd() * 2.6, z = -38 + k * 1.72, h = 2 + rnd() * 2.4; busch(x, z, 1.1 + rnd() * 0.9, h); }
    for (let k = 0; k < 30; k++) busch(-70 + k * 1.6 + rnd(), 40.5 + rnd() * 2, 0.9 + rnd() * 0.7, 1.3 + rnd() * 1.1);
    for (const [x, z, h] of [[-74, -28, 9], [-75, -2, 8], [-74.5, 34, 6], [-66, 41, 7], [-30, 41.5, 6], [-19, 41.8, 7], [68, -10, 9], [68.5, 12, 8]]) { for (let k = 0; k < 4; k++) l.push([x + (rnd() - 0.5) * 2.4, h * (0.55 + rnd() * 0.3), z + (rnd() - 0.5) * 2.4, h * 0.2 + rnd(), h * 0.22 + rnd() * 0.6, h * 0.2 + rnd()]); st.push([x, z, h * 0.55, 0.17]); }
    for (let k = 0; k < 12; k++) { const x = -14 + k * 5.6; l.push([x, 2.3, 39.6, 0.7, 0.95, 0.7]); st.push([x, 39.6, 1.8, 0.05]); } // junge Baumreihe an der Umfahrung
    const im = new T.InstancedMesh(kugel, new T.MeshLambertMaterial({ flatShading: true }), l.length); l.forEach(([x, y, z, a, b, d], i) => { im.setMatrixAt(i, new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromAxisAngle(UP, rnd() * 6), V3(a, b, d))); im.setColorAt(i, new T.Color(herbst[Math.floor(rnd() * 5)])); }); im.frustumCulled = false; world.add(im);
    lage(0, 0, 0); const rinde = paint(0x5a4736); for (const [x, z, h, r] of st) stab('', rinde, [x, 0, z], [x, h, z], r); leeren();
  }
  const raeder = [];
  {
    const wm = new T.MeshLambertMaterial({ color: 0xd5dde4 }), bl = new T.CylinderGeometry(0.35, 1.7, 56, 6).translate(0, 29, 0).scale(1, 1, 0.35);
    for (const [x, z, h] of [[-420, -980, 105], [-90, -1180, 105], [260, -1040, 105], [620, -1220, 110], [980, -760, 105], [1240, -380, 110], [-900, -700, 105], [1100, 520, 105]]) { const g = new T.Group(); g.userData.noShadow = true; add(g, x, 0, z); const t = new T.Mesh(new T.CylinderGeometry(1.4, 2.6, h, 10), wm); t.position.y = h / 2; const go = new T.Mesh(new T.BoxGeometry(4, 4, 11), wm); go.position.set(0, h + 1.5, 0); const ro = new T.Group(); ro.position.set(0, h + 1.5, 6.4); for (let k = 0; k < 3; k++) { const b = new T.Mesh(bl, wm); b.rotation.z = k * TAU / 3; ro.add(b); } ro.rotation.z = rnd() * 6; g.add(t, go, ro); g.rotation.y = -0.5; g.traverse((o) => { o.userData.noShadow = true; }); raeder.push(ro); }
  }

  /* =====================================================================
     LUPE: dunkle Bühne über dem Vorplatz. Darin die aufgeklappte Zelle und der Schnitt durch die Elektroden.
     ===================================================================== */
  const LP = V3(-29, 27, 7), lupe = new T.Group(); lupe.position.copy(LP); lupe.visible = false; world.add(lupe);
  const raum = new T.Mesh(new T.SphereGeometry(12, 40, 24), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uA; varying vec3 vP; void main(){ float h = vP.y * .5 + .5; vec3 c = mix(vec3(.030, .036, .050), vec3(.115, .135, .175), smoothstep(.05, .95, h)); gl_FragColor = vec4(c, uA); }' }));
  raum.userData.fx = true; raum.renderOrder = 50; lupe.add(raum);
  const leucht = []; // Farben der Bühne bleiben auch nachts lesbar
  const lm = (hex, o = {}) => { const m = new T.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.1, ...o }); m.userData.lampMat = true; m.emissive.set(hex); m.emissiveIntensity = 0.1; leucht.push(m); return m; };
  // Schild: b = Höhe einer Textzeile in Metern, die Breite folgt dem Text
  const schilder = [], mess = document.createElement('canvas').getContext('2d'), SF = 'Geist, system-ui, sans-serif';
  const schild = (text, unter, x, y, z, p, b = 0.05, farbe = '#ffffff') => { mess.font = '600 56px ' + SF; const w = Math.ceil(Math.max(mess.measureText(text).width, unter ? mess.measureText(unter).width * 0.82 : 0) * 1.06 + 56), h = unter ? 150 : 88;
    const t = canvasTex(w, h, (g) => { g.fillStyle = 'rgba(12,14,20,.78)'; g.beginPath(); g.roundRect(0, 0, w, h, 24); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = farbe; g.font = '600 56px ' + SF; g.fillText(text, w / 2, 46, w - 24); if (unter) { g.fillStyle = '#cfcfd8'; g.font = '400 44px ' + SF; g.fillText(unter, w / 2, 106, w - 24); } });
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.scale.set(b * w / 75, b * h / 75, 1); s.position.set(x, y, z); s.renderOrder = 70; s.userData.gr = s.scale.clone(); schilder.push(s); p.add(s); return s; };
  const linie = (a, b, p) => { const g = new T.BufferGeometry().setFromPoints([V3(...a), V3(...b)]), l = new T.Line(g, new T.LineBasicMaterial({ color: 0xcfd6e0, transparent: true, opacity: 0.7, depthTest: false })); l.renderOrder = 69; p.add(l); return l; };

  /* ---------- Zelle, aufgeklappt: Hülle, Separator, Anode, Kathode in echter Reihenfolge ---------- */
  const zelleG = new T.Group(); lupe.add(zelleG); const teile = []; // [Objekt, Ziel z, Ziel x] beim Aufklappen
  {
    const L = 0.96, Hh = 0.16, al = lm(0xc9ced3, { metalness: 0.75, roughness: 0.3 }), blauF = lm(0x3d679c, { metalness: 0.2, roughness: 0.4 }), gr = lm(0x3a3d43, { roughness: 0.85 }), cu = lm(0xc77b3b, { metalness: 0.7, roughness: 0.35 }), lf = lm(0x6d6a5c, { roughness: 0.85 }), se = lm(0xf0f1ee, { transparent: true, opacity: 0.86, roughness: 0.7 }), pl = lm(0x202328);
    const q = (g, m, x, y, z, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.renderOrder = 55; p.add(o); return o; };
    const B = (a, b, d) => new T.BoxGeometry(a, b, d);
    const lage1 = (z, x = 0) => { const g = new T.Group(); zelleG.add(g); teile.push([g, z, x]); return g; };
    // Hülle: Vorder- und Rückschale mit umlaufendem Rand
    for (const [z, s] of [[0.5, 1], [-0.44, -1]]) { const g = lage1(z), x1 = s > 0 ? -0.29 : L / 2; const w = x1 + L / 2; q(B(w, Hh, 0.002), blauF, -L / 2 + w / 2, 0, s * 0.009, g); for (const y of [-1, 1]) q(B(w, 0.002, 0.008), al, -L / 2 + w / 2, y * Hh / 2, s * 0.005, g); }
    // Blätter: vorn kurz geschnitten, hinten in voller Länge, damit jede Schicht sichtbar bleibt. Außen liegt auf beiden Seiten eine Anode, wie in der zerlegten Zelle (39 Anoden, 38 Kathoden)
    const lang = [0.26, 0.345, 0.41, 0.495, 0.56, 0.645, 0.71, 0.88, 0.9, 0.9, 0.9], art = ['s', 'a', 's', 'k', 's', 'a', 's', 'k', 's', 'a', 's'];
    art.forEach((a, i) => { const g = lage1(0.42 - i * 0.081), w = lang[i], x0 = -0.45, cx = x0 + w / 2;
      if (a === 's') q(B(w, 0.15, 0.0014), se, cx, 0, 0, g);
      else { const M1 = a === 'a' ? gr : lf, fo = a === 'a' ? cu : al, h = a === 'a' ? 0.144 : 0.14; q(B(w - 0.001, h - 0.001, 0.001), fo, cx, 0, 0, g); q(B(w, h, 0.0022), M1, cx, 0, -0.0018, g);
        // vorn beschichtet bis auf ein Fenster, in dem man die Folie sieht
        const x1 = x0 + w - 0.062, x2 = x0 + w - 0.018, hf = i < 7 ? 0.045 : 0; if (hf) { q(B(x1 - x0, h, 0.0022), M1, (x0 + x1) / 2, 0, 0.0018, g); q(B(0.018, h, 0.0022), M1, x0 + w - 0.009, 0, 0.0018, g); for (const e of [-1, 1]) q(B(x2 - x1, h / 2 - hf, 0.0022), M1, (x1 + x2) / 2, e * (h / 4 + hf / 2), 0.0018, g); } else q(B(w, h, 0.0022), M1, cx, 0, 0.0018, g);
        if (a === 'a') q(B(0.05, 0.1, 0.0016), cu, x0 - 0.022, 0, 0, g); else if (i === 7) q(B(0.05, 0.1, 0.0016), al, x0 + w + 0.022, 0, 0, g); } });
    // Deckel mit Polen
    for (const s of [-1, 1]) { const g = lage1(-0.02, s * 0.17); q(B(0.006, Hh, 0.0205), al, s * L / 2, 0, 0, g); q(B(0.006, 0.07, 0.017), pl, s * (L / 2 + 0.006), 0.025, 0, g); q(B(0.012, 0.05, 0.013), s < 0 ? cu : al, s * (L / 2 + 0.014), 0.025, 0, g); if (s > 0) q(new T.CylinderGeometry(0.0085, 0.0085, 0.004, 20).rotateZ(Math.PI / 2), pl, s * (L / 2 + 0.004), -0.045, 0, g); }
    // Darunter dieselbe Zelle geschlossen, mit Maßen: So kommt sie aus der Fabrik
    const ganz = new T.Group(); ganz.position.set(0.12, -0.55, 0.12); zelleG.add(ganz); zelleG.userData.ganz = ganz;
    q(B(L - 0.006, Hh, 0.02), blauF, 0, 0, 0, ganz); q(B(0.17, 0.085, 0.0008), lm(0xf1f2f0, { roughness: 0.6 }), -0.25, 0, 0.0106, ganz); for (let k = 0; k < 15; k++) q(B(k % 4 ? 0.0032 : 0.006, 0.04, 0.0006), pl, -0.31 + k * 0.0088, 0.008, 0.0113, ganz); // Etikett
    for (const s of [-1, 1]) { q(B(0.005, Hh, 0.0205), al, s * L / 2, 0, 0, ganz); q(B(0.005, 0.07, 0.017), pl, s * (L / 2 + 0.005), 0.025, 0, ganz); q(B(0.012, 0.05, 0.013), s < 0 ? cu : al, s * (L / 2 + 0.013), 0.025, 0, ganz); }
    zelleG.traverse((o) => { o.userData.noShadow = true; }); // die Blätter sollen sich nicht gegenseitig verschatten
    const S = new T.Group(); zelleG.add(S); zelleG.userData.S = S;
    const zu = (t, u, x, y, z, ziel, b = 0.04) => { schild(t, u, x, y, z, S, b); linie([x, y - Math.sign(y) * 0.03, z], ziel, S); };
    zu('Aluminiumhülle', 'mit Isolierfolie', -0.4, -0.2, 0.5, [-0.4, -0.08, 0.51]); zu('Separator', 'Kunststofffolie', -0.19, -0.25, 0.4, [-0.19, -0.06, 0.4]); zu('Anode', 'Kupfer + Graphit', -0.05, 0.25, 0.31, [-0.09, 0.07, 0.31]); zu('Kathode', 'Aluminium + LFP', 0.09, -0.2, 0.124, [0.09, -0.06, 0.124]);
    schild('Zelle geschlossen', '96 cm lang, 2 cm dick (angenommen)', 0.12, -0.75, 0.13, S, 0.04);
    zu('Minuspol', 'Kupfer', -0.72, 0.2, -0.02, [-0.665, 0.055, -0.02]); zu('Pluspol', 'Aluminium', 0.74, -0.24, -0.02, [0.665, 0, -0.02]);
  }

  /* ---------- Schnitt durch die Elektroden, 10.000-fach: 1 m im Modell = 0,1 mm ---------- */
  const schnittG = new T.Group(); lupe.add(schnittG); const IONEN = {}, richtung = [];
  {
    const G = schnittG, Hh = 0.95, Dd = 0.5, W = [0.1, 0.65, 0.12, 0.7, 0.2], x0 = -W.reduce((a, b) => a + b) / 2, K = [x0]; W.forEach((w, i) => K.push(K[i] + w)); // Grenzen der Schichten
    const q = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.renderOrder = 55; G.add(o); return o; };
    const cu = lm(0xc77b3b, { metalness: 0.7, roughness: 0.35 }), al = lm(0xc9ced3, { metalness: 0.75, roughness: 0.32 });
    q(new T.BoxGeometry(W[0], Hh + 0.12, Dd), cu, x0 + W[0] / 2, 0.06, 0); q(new T.BoxGeometry(W[4], Hh + 0.12, Dd), al, K[4] + W[4] / 2, 0.06, 0);
    const e = new T.Euler(), qq = new T.Quaternion(), farbe = new T.Color();
    const koerner = (geo, mat, n, xa, xb, r, dreh, ton) => { const im = new T.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { const s = r(); e.set((rnd() - 0.5) * dreh, rnd() * 6, (rnd() - 0.5) * dreh); im.setMatrixAt(i, new T.Matrix4().compose(V3(xa + s[0] + rnd() * (xb - xa - s[0] * 2), -Hh / 2 + 0.02 + rnd() * (Hh - 0.04), -Dd / 2 + rnd() * (Dd - 0.02)), qq.setFromEuler(e), V3(...s))); const t = ton[0] + rnd() * ton[1]; im.setColorAt(i, farbe.setRGB(t, t, t)); } im.frustumCulled = false; im.renderOrder = 55; G.add(im); return im; };
    koerner(new T.DodecahedronGeometry(1, 0), lm(0x6a707a, { roughness: 0.6, metalness: 0.25 }), 620, K[1], K[2], () => { const s = 0.045 + rnd() * 0.04; return [s, s * 0.42, s * 0.9]; }, 1.1, [0.45, 0.45]); // Graphit: flache Plättchen
    koerner(new T.IcosahedronGeometry(1, 1), lm(0x9a9072, { roughness: 0.8 }), 3600, K[3], K[4], () => { const s = 0.013 + rnd() * 0.017; return [s, s, s]; }, 6, [0.5, 0.5]); // LFP: viel feinere Körner
    const poren = canvasTex(256, 1024, (g) => { g.fillStyle = '#f2f3f0'; g.fillRect(0, 0, 256, 1024); for (let i = 0; i < 1500; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(70,84,104,.75)' : 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(rnd() * 256, rnd() * 1024, 2 + rnd() * 7, 2 + rnd() * 4, rnd() * 3, 0, TAU); g.fill(); } });
    { const m = lm(0xffffff, { roughness: 0.9 }); m.map = poren; m.emissiveMap = poren; q(new T.BoxGeometry(W[2] - 0.012, Hh + 0.03, Dd), m, K[2] + W[2] / 2, 0, 0); }
    // Elektrolyt füllt alle Zwischenräume
    { const m = new T.MeshBasicMaterial({ color: 0x4aa3ff, transparent: true, opacity: 0.09, depthWrite: false }); q(new T.BoxGeometry(K[4] - K[1] - 0.004, Hh, Dd + 0.09), m, (K[1] + K[4]) / 2, 0, 0.04).renderOrder = 60; }
    // Lithium-Ionen: ruhende zeigen den Ladezustand, wandernde den Strom
    const ig = new T.SphereGeometry(1, 14, 10), im = new T.MeshBasicMaterial({ color: 0x5ee6b0, toneMapped: false });
    const mk = (n, m, o = 62) => { const a = new T.InstancedMesh(ig, m, n); a.frustumCulled = false; a.renderOrder = o; G.add(a); return a; };
    IONEN.ruh = mk(170, new T.MeshBasicMaterial({ color: 0x35b985, toneMapped: false })); IONEN.sitz = Array.from({ length: 170 }, () => [K[1] + 0.04 + rnd() * (W[1] - 0.08), K[3] + 0.04 + rnd() * (W[3] - 0.08), -Hh / 2 + 0.05 + rnd() * (Hh - 0.1), Dd / 2 - 0.005 + rnd() * 0.02, -Hh / 2 + 0.05 + rnd() * (Hh - 0.1)]); IONEN.f = new Float32Array(170);
    IONEN.geh = mk(46, im, 63); IONEN.weg = Array.from({ length: 46 }, (_, i) => ({ y: -Hh / 2 + 0.06 + ((i * 0.618) % 1) * (Hh - 0.12), f: rnd(), a: K[1] + 0.08 + rnd() * 0.42, b: K[3] + 0.12 + rnd() * 0.45, p: rnd() * 6, z: Dd / 2 + 0.03 + rnd() * 0.04, v: 0.8 + rnd() * 0.4 }));
    // Außen herum: Elektronen durch Leiter und Wechselrichter
    const yo = 0.86, xl = x0 + W[0] / 2, xr = K[4] + W[4] / 2, pf = [V3(xl, Hh / 2 + 0.12, 0), V3(xl, yo, 0), V3(xr, yo, 0), V3(xr, Hh / 2 + 0.1, 0)], dr = lm(0x7d8894, { metalness: 0.6, roughness: 0.35 });
    for (let k = 0; k < 3; k++) { const a = pf[k], d = pf[k + 1].clone().sub(a), l = d.length(), o = q(new T.CylinderGeometry(0.018, 0.018, l + (k === 1 ? 0.036 : 0), 12), dr, 0, 0, 0); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.clone().normalize()); }
    IONEN.pf = pf; IONEN.len = [0, 1, 2].map((k) => pf[k].distanceTo(pf[k + 1])); IONEN.el = mk(26, new T.MeshBasicMaterial({ color: 0x6cc6ff, toneMapped: false }), 64);
    schild('Äußerer Stromkreis: Wechselrichter', '', 0, yo, 0.05, G, 0.055);
    richtung.push(schild('Entladen: Ionen nach rechts', '', 0, -0.93, 0.3, G, 0.066, '#5ee6b0'), schild('Laden: Ionen nach links', '', 0, -0.93, 0.3, G, 0.066, '#5ee6b0'), schild('Pause: alles ruht', '', 0, -0.93, 0.3, G, 0.066, '#cfcfd8'));
    schild('Elektronen e⁻', '', -0.5, yo - 0.13, 0.05, G, 0.06, '#6cc6ff'); schild('Lithium-Ionen Li⁺', '', 0.02, 0.6, 0.3, G, 0.06, '#5ee6b0');
    [['Kupfer', '10 µm', -1.0, -0.62], ['Graphit', '65 µm', (K[1] + K[2]) / 2, -0.62], ['Separator', '12 µm', K[2] + W[2] / 2, -0.76], ['LFP', '70 µm', (K[3] + K[4]) / 2, -0.62], ['Aluminium', '20 µm', 0.98, -0.62]].forEach(([a, b, x, y], i) => { schild(a, b, x, y, 0.27, G, 0.055); linie([x, y + 0.05, 0.27], [[K[0] + 0.05, x, x, x, K[4] + 0.1][i], -Hh / 2 + 0.01, 0.27], G); });
  }

  /* ---------- Anzeige über dem Wechselrichter: Gleichspannung, getaktete Spannung einer Phase, Drehstrom (wie beim Solarpark) ---------- */
  const PX0 = HC[0] - 12.6, PZ = 16.6, anzeige = (() => {
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 252; const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.scale.set(3.1, 3.1 * 252 / 768, 1); s.position.set(PX0 + 1.1, 4.75, PZ); s.renderOrder = 80; s.visible = false; world.add(s);
    const FA = ['#ff5a4a', '#f2c230', '#4aa8ff'];
    const male = (ph, p) => { const q = cv.getContext('2d'); q.clearRect(0, 0, 768, 252); q.fillStyle = 'rgba(12,14,20,.84)'; q.beginPath(); q.roundRect(0, 0, 768, 252, 26); q.fill();
      q.font = '600 26px ' + SF; q.fillStyle = '#fff'; q.textAlign = 'center'; ['Gleichstrom', 'Getaktet', 'Drehstrom'].forEach((w, i) => q.fillText(w, 128 + i * 256, 36)); q.font = '500 18px ' + SF; q.fillStyle = '#c9ccd6'; q.fillText('gut 1.300 V', 128, 196); q.fillText('hier eine Phase', 384, 196); q.textAlign = 'left'; q.fillText('je 120° versetzt', 604, 196); FA.forEach((f, k) => { q.fillStyle = f; q.fillText('L' + (k + 1), 528 + k * 25, 196); });
      q.textAlign = 'center'; q.font = '600 21px ' + SF; q.fillStyle = p ? '#5ee6b0' : '#cfcfd8'; q.fillText(p > 0 ? 'Entladen: Energie fließt nach rechts ins Netz' : p < 0 ? 'Laden: Energie fließt nach links in die Batterie' : 'Pause: keine Leistung, die Netzspannung steht weiter an', 384, 233);
      q.strokeStyle = 'rgba(255,255,255,.25)'; q.lineWidth = 1; q.beginPath(); q.moveTo(24, 118); q.lineTo(744, 118); q.stroke(); q.lineWidth = 4; q.strokeStyle = '#5ee6b0'; q.beginPath(); q.moveTo(24, 76); q.lineTo(232, 76); q.stroke();
      const f = (x) => Math.sin((x / 104 - ph) * Math.PI); q.lineWidth = 2.5; q.strokeStyle = '#fff'; q.beginPath(); for (let x = 0; x <= 208; x++) { const tr = Math.abs(((x / 11) % 1) * 2 - 1), v = f(x), yy = 118 - (p !== 0 && Math.abs(v) > tr ? Math.sign(v) * 42 : 0); x ? q.lineTo(280 + x, yy) : q.moveTo(280, yy); } q.stroke();
      FA.forEach((c0, k) => { q.lineWidth = 4; q.strokeStyle = c0; q.beginPath(); for (let x = 0; x <= 208; x += 3) { const yy = 118 - 42 * Math.sin((x / 104 - ph) * Math.PI - k * TAU / 3); x ? q.lineTo(536 + x, yy) : q.moveTo(536, yy); } q.stroke(); }); t.needsUpdate = true; };
    return { s, male, ph: 0, alt: null };
  })();
  // Schilder an den Komponenten (Anzeige übernimmt kraftwerk.js)
  const NZ = 7.2 + 1.9, SCHILDER = [
    ['pcs', 'Drehstrom L1, L2, L3', 'drei Leiter zum Transformator', [PX0 + 0.12, 1.9, PZ - 0.42], 0, [-120, -20]], ['pcs', 'Leistungshalbleiter', 'je Phase ein Block', [PX0 + 1.59, 2.16, PZ - 0.2], 0, [-130, -40]], ['pcs', 'Gleichstromschienen', 'Plus und Minus der Batterie', [PX0 + 2.5, 0.92, PZ + 0.73], 0, [110, 20]], ['pcs', 'Drosseln', 'glätten den Strom, je Phase eine', [PX0 + 1.59, 0.8, PZ - 0.04], 0, [-60, 120]],
    ['trafo', 'Unterspannung', 'drei Leiter vom Wechselrichter', [PX0 - 0.32, 2.32, PZ - 0.32], 0, [-110, -10]], ['trafo', 'Oberspannung 20 kV', 'drei Kabel in den Schaltschrank', [PX0 - 1.4, 2.46, PZ + 0.42], 0, [40, -70]], ['trafo', 'Schaltschrank', 'trennt das 20-kV-Kabel', [PX0 - 2.2, 2.34, PZ - 0.4], 0, [0, -10]],
    ['msv', 'Sammelschiene', 'drei isolierte Leiter', [-43.4, 2.92, 21.35], 0, [-150, -10]], ['msv', 'Zum Umspanntrafo', 'ein Feld', [-45.45, 2.3, 20.7], 0, [60, 150]], ['msv', 'Von den Wechselrichtern', 'vier Felder', [-40.9, 2.3, 20.7], 0, [-60, 150]],
    ['utrafo', '110 kV', 'eine Durchführung je Phase', [TX - 0.95, 5.75, 7.2], 0, [-110, -20]], ['utrafo', '20 kV', 'drei Durchführungen', [TX + 0.8, 4.65, 7.2 + 0.85], 0, [150, 30]], ['utrafo', 'Kühler', 'Lüfter ab 60 % Last', [TX, 3.7, 7.2 + 4.15], 0, [60, 160]],
    ['netz', 'Kabelendverschluss', '', [-60.5, LY, NZ], 0, [-30, -130]], ['netz', 'Spannungswandler', '', [-55.2, LY, NZ], 0, [0, 190]], ['netz', 'Trennschalter', '', [-52, LY, NZ], 0, [0, -160]], ['netz', 'Leistungsschalter', '', [-48.3, LY, NZ], 0, [10, 160]], ['netz', 'Stromwandler', '', [-45.4, LY, NZ], 0, [20, -110]], ['netz', 'Überspannungsableiter', '', [-42.9, LY, NZ], 0, [60, 120]],
  ];

  /* ---------- Zustand und Animation ---------- */
  const BEHAELTER = { modul: 'container', rack: 'container', kuehlung: 'container', brandschutz: 'container' }; // Teile in der Batteriestation
  let st = speicher(0.6, 70), pNow = 0, wahl = null, zeig = null, auf = 0, sicht = 0, innen = 0, tuerA = 0, nacht = 0, uhrE = 0;
  const m0 = new T.Matrix4(), v0 = V3(0, 0, 0), v1 = V3(0, 0, 0), innenTeile = []; world.traverse((o) => { if (o.userData.innen) innenTeile.push(o); });
  const setze = (im, i, x, y, z, r) => im.setMatrixAt(i, m0.compose(v0.set(x, y, z), q0, v1.set(r, r, r)));
  const seite = () => { const e = renderer.domElement, a = e.clientWidth / Math.max(1, e.clientHeight); return Math.max(1, 1.45 / a); }; // schmale Bühne (Handy): weiter weg
  const v = (cc, dir, d) => ({ c: () => V3(...cc), dir, get d() { return d * Math.min(1.6, seite()); } });
  const DS = [DX, KY + 1.3, DZ];
  const ruheLage = () => { const { ruh, sitz, f } = IONEN; for (let i = 0; i < sitz.length; i++) { const s = sitz[i], k = f[i]; setze(ruh, i, s[1] + (s[0] - s[1]) * k, s[4] + (s[2] - s[4]) * k, s[3] + 0.06 * Math.sin(k * Math.PI), 0.0125); } ruh.instanceMatrix.needsUpdate = true; };
  IONEN.f.forEach((_, i) => { IONEN.f[i] = st.soc / 100 > (i + 0.5) / IONEN.f.length ? 1 : 0; }); ruheLage();

  return {
    eigenesGlas: true, // userData.shell meldet nur die Hüllen, die gerade durchsichtig sind
    keepColors: true, // Auswahl hellt nur auf, die echten Farben der Bauteile bleiben sichtbar
    HOME: { t: V3(-7, 5, 1), p: V3(-112, 40, 80) }, maxDist: 520, minDist: 0.7, near: 0.15, shadowMax: 120,
    // Schleswiger Geest: flaches Land, Felder, Knicks, Dörfer, Windräder. Nebenan ein Gewerbegebiet
    umgebung: { feld: [-76, -40, 70, 42], seed: 41, mond: [0.55, 0.2, -0.8], platten: [platte],
      wege: [{ b: 7, p: [[72, 31], [110, 31], [165, 20], [190, -60], [190, -700], [260, -2700]] }, { b: 7, p: [[-2600, 190], [-500, 150], [200, 140], [900, 190], [2700, 90]] }, { b: 7, p: [[165, 22], [176, 90], [170, 142]] }],
      haine: [[-190, -150, 60, 30], [-240, 60, 40, 60], [300, 60, 60, 40], [40, 300, 130, 40], [-420, -420, 150, 60], [480, -380, 120, 70], [-700, 260, 170, 80], [820, 380, 200, 90], [100, -620, 190, 50], [-1100, -300, 240, 110], [1400, -300, 260, 120], [-300, 900, 260, 90]],
      hallen: [[118, -48, 44, 7, 24, 0xc9cfd2], [122, 78, 40, 6, 22, 0x7fae83], [246, -20, 36, 8, 50, 0xb7a08c], [6, -122, 46, 7, 22, 0x9c6a52]],
      orte: [[-640, -190, 190, 80], [560, 700, 220, 90], [900, -120, 190, 70], [-200, 1500, 240, 80]] },
    VIEW: {
      zelle: { c: () => LP.clone().add(V3(0.05, -0.2, 0)), get dir() { return seite() > 1.4 ? [0.75, 0.5, 1] : [0.42, 0.3, 1]; }, get d() { return (seite() > 1.4 ? 2.1 : 2.15) * seite(); } }, schichten: { c: () => LP.clone().add(V3(0, 0.02, 0)), dir: [0.16, 0.14, 1], get d() { return 3.75 * seite(); } },
      modul: v([WX, WY + 0.15, DZ], [-0.55, 0.62, 0.75], 3), rack: v([DX - 0.3, KY + 1.2, DZ + 0.1], [-1, 0.16, 0.52], 6.2), container: v([SX(0), 1.9, 6], [-1, 0.42, 0.75], 13), kuehlung: v([DX - 0.4, KY + 1.7, DZ], [-1, 0.12, 0.36], 3.6), brandschutz: v([SX(0) + 2, 1.8, 6], [-1, 0.5, 0.5], 10),
      pcs: v([HC[0] - 12.6 + 1.1, 2.55, 16.6], [-0.5, 0.72, -0.95], 10.2), trafo: v([HC[0] - 12.6 - 1, 1.4, 16.6], [-0.35, 1.05, -0.85], 7), eigen: v([HC[0], 1.5, 16.6], [-0.5, 0.8, 0.8], 13), msv: v([-42.7, 1.7, 21.5], [0.25, 0.42, -1], 15), ems: v([-53.6, 1.6, 21.5], [-0.25, 0.42, -1], 14),
      utrafo: v([TX, 2.9, 7.2], [-0.75, 0.38, 0.85], 17), netz: v([-49, 3.8, 0], [-0.55, 0.42, 1], 42), wand: v([20, 3, 25.8], [-0.35, 0.42, 1], 62),
    },
    anchor: {
      zelle: V3(WX, zy + zLift + 0.1, zz(ZOFF)), schichten: V3(WX + 0.35, zy + zLift + 0.1, zz(ZOFF)), modul: V3(WX, WY + 0.05, DZ + 0.56), rack: V3(front, KY + 1.1, DZ), container: V3(SX(0), 3.5, 6), kuehlung: V3(front, KY + 2.2, DZ), brandschutz: V3(DX, KY + 2.6, DZ + 0.4),
      pcs: V3(HC[0] - 11.1, 3.4, 16.6), trafo: V3(HC[0] - 13.3, 2.5, 16.6), eigen: V3(HC[0], 2.9, 16.6), msv: V3(-42.7, 3.8, 21.5), ems: V3(-53.2, 3.8, 21.5), utrafo: V3(TX + 0.5, 6, 7.2), netz: V3(-57.8, 9.8, 0), wand: V3(20, 6.2, 25.8),
    },
    DOTR: { schichten: 9, modul: 26, rack: 26, kuehlung: 16, brandschutz: 16, trafo: 45, eigen: 80 },
    solo: () => sicht > 0.4, schilder: SCHILDER,
    set(b) { st = b; },
    night(n) {
      nacht = n; lampM.emissiveIntensity = 3.5 * n; for (const f of fenster) f.material.emissiveIntensity = 1.1 * n; for (const m of leucht) m.emissiveIntensity = 0.1 + 0.55 * n;
      for (const f of schein) { f.visible = n > 0.01; f.material.opacity = 0.42 * n; }
    },
    xray(camera, sel, INNER) {
      wahl = sel; innen = sel && INNER.has(sel) ? 1 : 0; // aus der Nähe bleiben die Hüllen stehen, der offene Schrank zeigt das Innere
      const d = camera.position.distanceTo(LP); raum.material.uniforms.uA.value = sicht * Math.max(0, Math.min(1, (12 - d) / 2)); return 0; // Glas steuert das Modell selbst, siehe GLAS
    },
    tick(dt) {
      pNow += (st.P / PMAX - pNow) * Math.min(1, dt * 3); const s = Math.abs(pNow), an = Math.min(1, s * 3);
      const alle = knopf.value > 0.5, xr = alle || innen > 0;
      for (const [part, u] of Object.entries(GLAS)) { const z = alle || (innen && (part === wahl || part === BEHAELTER[wahl])) ? 1 : 0; u.value += (z - u.value) * Math.min(1, dt * 5); }
      for (const o of innenTeile) o.visible = glas(BEHAELTER[o.userData.innen] || o.userData.innen).value > 0.02;
      for (const f of fenster) f.visible = glas('ems').value < 0.5;
      tuerA += (1 - tuerA) * Math.min(1, dt * 2); tuer.rotation.y = -tuerA * 1.95;
      for (const [u, tempo, a] of FL) { if (c.MOTION) u.uPh.value += dt * pNow * tempo; u.uA.value = an * a * (0.55 + 0.45 * Math.max(xr ? 1 : 0, nacht)); }
      if (c.MOTION) { for (const f of luefter) f.rotation.x += dt * (0.8 + 5 * s); for (const f of uluefter) f.rotation.y += dt * 8 * Math.max(0, s - 0.6); for (const r of raeder) r.rotation.z -= dt * 0.7; }
      anzeige.s.visible = wahl === 'pcs'; if (anzeige.s.visible) { const z = Math.sign(st.P); if (c.MOTION || anzeige.alt !== z) { anzeige.ph += c.MOTION ? dt * 0.35 : 0; anzeige.alt = z; anzeige.male(anzeige.ph, z); } }
      // Bühne ein- und ausblenden, Zelle auf- und zuklappen
      const ziel = wahl === 'zelle' || wahl === 'schichten' ? 1 : 0; if (ziel) { zeig = wahl; const f = Math.min(1.55, seite()); for (const q of schilder) q.scale.copy(q.userData.gr).multiplyScalar(f); } // Handy: größere Schrift
      sicht += (ziel - sicht) * Math.min(1, dt * (ziel ? 3 : 7)); if (!ziel && sicht < 0.02) sicht = 0; lupe.visible = sicht > 0; if (!lupe.visible) { auf = 0; return; }
      zelleG.visible = zeig === 'zelle'; schnittG.visible = zeig === 'schichten'; for (const g of [zelleG, schnittG]) g.scale.setScalar(Math.max(0.001, sicht));
      if (zelleG.visible) { auf = Math.min(1, auf + dt * (c.MOTION ? 0.55 : 60) * (sicht > 0.8 ? 1 : 0)); const k = auf * auf * (3 - 2 * auf); teile.forEach(([g, z, x]) => g.position.set(x * k, 0, z * k)); zelleG.userData.S.visible = auf > 0.96; return; }
      auf = 0; const { f, geh, weg, el, pf, len } = IONEN, soc = st.soc / 100; let neu = false;
      for (let i = 0; i < f.length; i++) { const z = soc > (i + 0.5) / f.length ? 1 : 0; if (f[i] !== z) { f[i] = Math.abs(z - f[i]) < 0.02 ? z : f[i] + Math.sign(z - f[i]) * Math.min(dt * 0.45, Math.abs(z - f[i])); neu = true; } } if (neu) ruheLage();
      const dir = pNow; weg.forEach((w, i) => { if (c.MOTION) w.f = (w.f + dt * 0.2 * dir * w.v + 1) % 1; const k = w.f, r = 0.017 * Math.min(1, k * 9, (1 - k) * 9) * an; setze(geh, i, w.a + (w.b - w.a) * k, w.y + 0.022 * Math.sin(k * 21 + w.p), w.z, Math.max(1e-4, r)); }); geh.instanceMatrix.needsUpdate = true;
      const ges = len[0] + len[1] + len[2]; for (let i = 0; i < 26; i++) { let l = (((i / 26 + uhrE) % 1) + 1) % 1 * ges, k = 0; while (k < 2 && l > len[k]) { l -= len[k]; k++; } v1.copy(pf[k + 1]).sub(pf[k]).normalize(); const x = pf[k].x + v1.x * l, y = pf[k].y + v1.y * l; setze(el, i, x, y, 0.022, 0.017); } el.instanceMatrix.needsUpdate = true; if (c.MOTION) uhrE += dt * 0.09 * dir;
      richtung[0].visible = st.P > 0; richtung[1].visible = st.P < 0; richtung[2].visible = st.P === 0;
    },
  };
}
