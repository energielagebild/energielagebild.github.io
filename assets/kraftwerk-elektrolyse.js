/* PEM-Elektrolyseur nach Vorbild Trailblazer (Oberhausen): 3D-Modell für „Kraftwerke von innen“.
   Ein Array mit 24 Stacks (15,0 × 7,5 × 3,7 m laut Hersteller) in einer Halle, davor Stromversorgung (Westen), dahinter Kühlung (Norden),
   Wasserstoffstrecke (Nordosten) und Sauerstoffstrecke (Südosten). Maße in Metern, x = Osten, z = Süden. Gebäude und Rohrwege sind angenommen.
   Kantiges und Stäbe werden je Bauteil und Material zu InstancedMesh gesammelt (kasten, stab), Rohre sind Netze mit Viertelkreisbögen (leitung).
   Zelle und Schnitt haben eine eigene Bühne (LUPE), die nur bei Auswahl erscheint. */
import { elektrolyse, REIHE } from './kraftwerk-elektrolyse-inhalt.js';
export { ELY, ELY_QUELLEN } from './kraftwerk-elektrolyse-inhalt.js';

export function modelEly(c) {
  const { T, M, world, V3, flow, renderer } = c;
  const TAU = Math.PI * 2, UP = V3(0, 1, 0), q0 = new T.Quaternion();
  let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const add = (o, x = 0, y = 0, z = 0, p = world) => { o.position.set(x, y, z); p.add(o); return o; };
  const canvasTex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

  /* ---------- Materialien: je Bauteil eine eigene Kopie, damit beim Auswählen nur dieses Teil aufleuchtet ---------- */
  const FARBEN = { weiss: [0xe6e8e7, 0.05, 0.45], hell: [0xb9bfc3, 0.2, 0.45], grau: [0x8c949a, 0.3, 0.45], dunkel: [0x3b4147, 0.35, 0.5], schwarz: [0x191b1e, 0.1, 0.6], edel: [0x868f96, 0.75, 0.34], stahl: [0x69727a, 0.7, 0.42], kupfer: [0xb87333, 0.85, 0.34], alu: [0xc3c8cc, 0.8, 0.32],
    beton: [0xa9a69e, 0, 0.92], tgruen: [0x5d6a55, 0.25, 0.5], porzellan: [0x7a4030, 0, 0.25], gelb: [0xe3b01c, 0.05, 0.5], rot: [0xb3261e, 0.05, 0.45], blau: [0x2a62ad, 0.1, 0.45], eisen: [0x565c64, 0.6, 0.5], titan: [0x9aa0a4, 0.7, 0.4], mskabel: [0x9c2f26, 0, 0.6], gummi: [0x23262a, 0, 0.7], platine: [0x2c6e49, 0.1, 0.5], harz: [0x8a3b22, 0, 0.4] };
  const mats = new Map(), mat = (part, f) => { const k = part + '|' + f; let m = mats.get(k); if (!m) { m = M.cab(); const [hex, me, ro] = FARBEN[f]; m.color.set(hex); m.metalness = me; m.roughness = ro; mats.set(k, m); } return m; };
  const glasM = new Map(), glas = (part, hex) => { const k = part + hex; let m = glasM.get(k); if (!m) glasM.set(k, m = M.shell(hex)); return m; };

  /* ---------- Sammler ---------- */
  const eimer = new Map(), wuerfel = new T.BoxGeometry(1, 1, 1), zyl = new T.CylinderGeometry(1, 1, 1, 28), duenn = new T.CylinderGeometry(1, 1, 1, 10);
  const isoG = (() => { const p = [[0, 0]]; for (let k = 0; k < 7; k++) { const y = k / 7; p.push([0.55, y], [0.55, y + 0.05], [1, y + 0.07], [0.58, y + 0.12]); } p.push([0.55, 1], [0, 1]); return new T.LatheGeometry(p.map(([r, y]) => new T.Vector2(r, y - 0.5)), 16); })();
  const sammle = (geo, part, m, m4, o = {}) => { const k = geo.uuid + part + m.uuid + (o.innen ? 'i' : ''); let e = eimer.get(k); if (!e) eimer.set(k, e = { geo, part, m, o, l: [] }); e.l.push(m4); };
  const kasten = (part, f, x0, x1, y0, y1, z0, z1, o = {}) => sammle(wuerfel, part, o.m || mat(part, f), new T.Matrix4().compose(V3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), q0, V3(x1 - x0, y1 - y0, z1 - z0)), o);
  const stab = (part, f, a, b, r, o = {}) => { const A = V3(...a), d = V3(...b).sub(A), L = d.length(); sammle(o.geo || (r > 0.12 ? zyl : duenn), part, o.m || mat(part, f), new T.Matrix4().compose(A.addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(UP, d.normalize()), V3(r, L, r)), o); };
  const iso = (part, a, b, r) => stab(part, 'porzellan', a, b, r, { geo: isoG });
  const innenTeile = []; // nur in der Innenansicht gezeichnet
  const leeren = (p = world) => { for (const e of eimer.values()) { const im = new T.InstancedMesh(e.geo, e.m, e.l.length); e.l.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; if (e.part) c.reg(im, e.part, e.o.huelle ? { shell: true } : {}); if (e.o.innen) innenTeile.push(im); p.add(im); } eimer.clear(); };
  const I = { innen: true }, hk = (part, hex) => ({ m: glas(part, hex), huelle: true });
  const kessel = (part, f, x, y0, y1, z, r, o = {}) => { // stehender Behälter mit gewölbten Böden
    const h = r * 0.5, p = [[0, 0]]; for (let k = 1; k <= 8; k++) p.push([r * Math.sin(k / 8 * Math.PI / 2), h * (1 - Math.cos(k / 8 * Math.PI / 2))]); for (let k = 8; k >= 0; k--) p.push([r * Math.sin(k / 8 * Math.PI / 2), y1 - y0 - h * (1 - Math.cos(k / 8 * Math.PI / 2))]);
    const g = new T.LatheGeometry(p.map(([a, b]) => new T.Vector2(a, b)), 36); const m = new T.Mesh(g, o.m || mat(part, f)); add(m, x, y0, z); c.reg(m, part, o.huelle ? { shell: true } : {}); if (o.fuesse !== false) for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.78; stab(part, 'stahl', [x + Math.cos(a) * r * 0.8, 0.1, z + Math.sin(a) * r * 0.8], [x + Math.cos(a) * r * 0.8, y0 + h * 0.7, z + Math.sin(a) * r * 0.8], 0.05); } return m; };

  /* ---------- Rohre: gerade Strecken mit Viertelkreisbögen, uv.x = Meter (so erwartet es flow) ---------- */
  function rohrGeo(pts, r, seg = 12, bogen = Math.max(0.12, r * 2.2)) {
    const P = pts.map((p) => V3(...p)), L = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1].clone().sub(P[i]), b = P[i + 1].clone().sub(P[i]), la = a.length(), lb = b.length(), d = Math.min(bogen, la * 0.48, lb * 0.48); a.normalize(); b.normalize();
      const w = a.angleTo(b), rad = d * Math.tan(w / 2), m = P[i].clone().addScaledVector(a.clone().add(b).normalize(), rad / Math.sin(w / 2)), s = P[i].clone().addScaledVector(a, d).sub(m), n = P[i].clone().addScaledVector(b, d).sub(m), ges = s.angleTo(n);
      for (let k = 0; k <= 6; k++) { const t = k / 6; L.push(m.clone().addScaledVector(s, Math.sin((1 - t) * ges) / Math.sin(ges)).addScaledVector(n, Math.sin(t * ges) / Math.sin(ges))); }
    }
    L.push(P[P.length - 1]);
    const pos = [], nor = [], uv = [], idx = []; let N = null, len = 0; const t = V3(0, 0, 0), B = V3(0, 0, 0);
    L.forEach((p, i) => { t.copy(L[Math.min(i + 1, L.length - 1)]).sub(L[Math.max(i - 1, 0)]).normalize(); if (!N) N = Math.abs(t.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0); N.addScaledVector(t, -N.dot(t)).normalize(); B.crossVectors(t, N); if (i) len += p.distanceTo(L[i - 1]);
      for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, cs = Math.cos(a), sn = Math.sin(a), nx = N.x * cs + B.x * sn, ny = N.y * cs + B.y * sn, nz = N.z * cs + B.z * sn; pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); nor.push(nx, ny, nz); uv.push(len, k / seg); }
      if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * (seg + 1) + k, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }
  const verbinde = (gs) => { if (gs.length === 1) return gs[0]; const out = {}, idx = []; let o = 0; for (const n of ['position', 'normal', 'uv']) out[n] = []; for (const g of gs) { for (const n of ['position', 'normal', 'uv']) for (const v of g.attributes[n].array) out[n].push(v); for (const i of g.index.array) idx.push(i + o); o += g.attributes.position.count; g.dispose(); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out.position, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(out.normal, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(out.uv, 2)); g.setIndex(idx); return g; };
  // Stofffarben im ganzen Modell: Wasser blau, Sauerstoff weiß, Wasserstoff rosa, Gleichstrom grün, Drehstrom gelb
  const WASSER = 0x2f8fff, WARM = 0xff7a4a, O2 = 0xffffff, H2 = 0xff4f86, DC = 0x5ee6b0, AC = 0xffd36b;
  const FL = []; // [Uniforms, Tempo, Reihe: 0 alle, 1 Süd, −1 Nord]
  // wege: ein Weg oder mehrere gleichartige; das Rohr und die Streifen darauf haben dieselben Bögen
  const leitung = (part, wege, r, farbe, { f = 'edel', reihe = 0, tempo = 0.8, je = 0.7, m = null } = {}) => {
    const l = Array.isArray(wege[0][0]) ? wege : [wege], seg = r > 0.12 ? 18 : 10, bogen = Math.max(0.12, r * 2.2);
    if (f) { const o = new T.Mesh(verbinde(l.map((w) => rohrGeo(w, r, seg, bogen))), m || mat(part, f)); world.add(c.reg(o, part)); }
    if (farbe) { const u = flow(verbinde(l.map((w) => rohrGeo(w, r + 0.008, seg, bogen))), r, farbe, world, je, { deck: true, amp: 0.92 }); FL.push([u, tempo, reihe]); }
  };
  // Kabel: wie Rohre, aber mit weiteren Bögen und ohne Streifen
  const kabel = (part, wege, r, f = 'gummi', o = {}) => { const l = Array.isArray(wege[0][0]) ? wege : [wege], m = new T.Mesh(verbinde(l.map((w) => rohrGeo(w, r, 8, o.bogen || 0.2))), mat(part, f)); world.add(m); if (part) c.reg(m, part); if (o.innen) innenTeile.push(m); };
  const ende = (part, x, y, z, o = {}) => { stab(part, 'harz', [x, y, z], [x, y + 0.42, z], 0.075, { geo: isoG, ...o }); stab(part, 'alu', [x, y + 0.42, z], [x, y + 0.5, z], 0.028, o); }; // Kabelendverschluss
  // Kabelkanal auf dem Gelände: zwei Betonborde links und rechts des Wegs; deckel = Anteil der Strecke unter Platten
  const kanal = (weg, b, deckel = [0, 0]) => {
    const n = weg.length, R = weg.slice(1).map((q, i) => [Math.sign(q[0] - weg[i][0]), Math.sign(q[1] - weg[i][1])]);
    for (const e of [-1, 1]) { const P = weg.map((q, i) => { const a = R[Math.max(0, i - 1)], d = R[Math.min(n - 2, i)], k = i === 0 || i === n - 1 ? 0.5 : 1; return a === d ? [q[0] - a[1] * e * b / 2, q[1] + a[0] * e * b / 2] : [q[0] - (a[1] + d[1]) * k * e * b / 2, q[1] + (a[0] + d[0]) * k * e * b / 2]; }); for (let i = 1; i < n; i++) kasten('', 'beton', Math.min(P[i - 1][0], P[i][0]) - 0.04, Math.max(P[i - 1][0], P[i][0]) + 0.04, 0.08, 0.3, Math.min(P[i - 1][1], P[i][1]) - 0.04, Math.max(P[i - 1][1], P[i][1]) + 0.04); }
    const ges = weg.slice(1).reduce((q, w, i) => q + Math.abs(w[0] - weg[i][0]) + Math.abs(w[1] - weg[i][1]), 0); let l = 0;
    for (let i = 1; i < n; i++) { const [a, d] = [weg[i - 1], weg[i]], L = Math.abs(d[0] - a[0]) + Math.abs(d[1] - a[1]), [u, w] = R[i - 1]; kasten('', 'dunkel', Math.min(a[0], d[0]) - (w ? b / 2 : 0), Math.max(a[0], d[0]) + (w ? b / 2 : 0), 0.085, 0.1, Math.min(a[1], d[1]) - (u ? b / 2 : 0), Math.max(a[1], d[1]) + (u ? b / 2 : 0));
      for (let t = b / 2; t + 0.96 < L - b / 2; t += 1) { const g = (l + t) / ges; if (g < deckel[0] || g > deckel[1]) continue; const x = a[0] + u * t, z = a[1] + w * t; kasten('', 'beton', Math.min(x, x + u * 0.96) - (w ? b / 2 + 0.04 : 0), Math.max(x, x + u * 0.96) + (w ? b / 2 + 0.04 : 0), 0.3, 0.35, Math.min(z, z + w * 0.96) - (u ? b / 2 + 0.04 : 0), Math.max(z, z + w * 0.96) + (u ? b / 2 + 0.04 : 0)); } l += L; }
  };
  const flansch = (part, p, achse, r, f = 'stahl') => { const d = { x: [0.035, 0, 0], y: [0, 0.035, 0], z: [0, 0, 0.035] }[achse]; stab(part, f, p.map((v, i) => v - d[i]), p.map((v, i) => v + d[i]), r * 1.5, { geo: zyl }); };

  // Absperrventil in einer Leitung: Körper, zwei Flansche, Spindel und Handrad
  const ventil = (part, p, achse, r, hoch = [0, 1, 0]) => { const d = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[achse], l = r * 1.7, q = (a, k) => a.map((v, i) => v + d[i] * k), h = (k) => p.map((v, i) => v + hoch[i] * k); stab(part, 'blau', q(p, -l), q(p, l), r * 1.35, { geo: zyl }); flansch(part, q(p, -l), achse, r); flansch(part, q(p, l), achse, r); stab(part, 'stahl', h(r), h(r * 2 + 0.16), Math.max(0.014, r * 0.18)); stab(part, 'rot', h(r * 2 + 0.16), h(r * 2 + 0.185), r * 1.1 + 0.03, { geo: zyl }); };

  /* ---------- Gelände ---------- */
  const GX0 = -46, GX1 = 58, GZ0 = -28, GZ1 = 26, PX = 16, X = (x) => (x - GX0) * PX, Z = (z) => (z - GZ0) * PX;
  const boden = canvasTex((GX1 - GX0) * PX, (GZ1 - GZ0) * PX, (g) => {
    const re = (f, x0, x1, z0, z1) => { g.fillStyle = f; g.fillRect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX); };
    re('#5b5d5e', -42, 54, -24, 20); for (let i = 0; i < 22000; i++) { const v = 66 + rnd() * 60; g.fillStyle = `rgba(${v},${v},${v + 3},.5)`; g.fillRect(X(-42 + rnd() * 96), Z(-24 + rnd() * 44), 1 + rnd() * 2.2, 1 + rnd() * 2.2); }
    re('#3f4245', -42, 58, 13, 19); re('#3f4245', 48.5, 53.5, -24, 19); g.strokeStyle = 'rgba(235,235,230,.55)'; g.lineWidth = 2; g.setLineDash([36, 40]); g.beginPath(); g.moveTo(X(-42), Z(16)); g.lineTo(X(58), Z(16)); g.stroke(); g.setLineDash([]);
    for (const [a, b, d, e] of [[-16, 16, -10, 10], [-24.5, -16, -4.5, 4.5], [-35.5, -26, -4.2, 4.2], [-35, -27, 5.5, 11.5], [-9.5, 10, -21, -10.5], [17.5, 27.5, -10, -3], [28.5, 36.5, -9.5, -3], [37.5, 45, -9.5, -3], [17.5, 34, 3, 10]]) { re('#8b8c88', a, b, d, e); g.strokeStyle = 'rgba(40,42,44,.4)'; g.strokeRect(X(a), Z(d), (b - a) * PX, (e - d) * PX); }
  });
  const platte = add(new T.Mesh(new T.PlaneGeometry(GX1 - GX0, GZ1 - GZ0).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: boden, roughness: 0.94, alphaTest: 0.5 })), (GX0 + GX1) / 2, 0.08, (GZ0 + GZ1) / 2); platte.userData.noShadow = true;
  const Y0 = 0.1;

  /* ---------- Halle: 30 × 18 × 8 m. In der Innenansicht verschwinden Dach und vordere Hälfte, die Rückwand bleibt ---------- */
  const HX = 15, HZ = 9, HH = 8, TY = 3.95, vorn = []; // vorn: wird ausgeblendet
  {
    const P = 'sicherheit', rippe = canvasTex(128, 16, (g) => { for (let x = 0; x < 128; x += 16) { const v = g.createLinearGradient(x, 0, x + 16, 0); v.addColorStop(0, '#c4cacd'); v.addColorStop(0.45, '#eef1f2'); v.addColorStop(0.55, '#dfe3e5'); v.addColorStop(1, '#b4babd'); g.fillStyle = v; g.fillRect(x, 0, 16, 16); } }); rippe.wrapS = rippe.wrapT = T.RepeatWrapping;
    const blech = (l, hex) => { const t = rippe.clone(); t.repeat.set(l / 2, 1); return new T.MeshStandardMaterial({ map: t, color: hex, roughness: 0.5, metalness: 0.25 }); };
    const wand = (x0, x1, y0, y1, z0, z1, v, hex = 0xf2f4f4, m = null) => { const o = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m || blech(Math.max(x1 - x0, z1 - z0), hex)); add(o, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); if (v) { o.material.transparent = true; c.reg(o, 'halle', { shell: true }); vorn.push(o); } return o; };
    const fens = () => new T.MeshPhysicalMaterial({ color: 0x9fb9c6, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false }), t = 0.12;
    wand(-HX, HX, Y0, 0.7, -HZ, -HZ + t, false, 0x9a9d9f); wand(-HX, HX, 0.7, HH, -HZ, -HZ + t, false); // Rückwand
    for (const s of [-1, 1]) { const a = s > 0 ? HX - t : -HX, b = a + t; wand(a, b, Y0, HH, -HZ + t, 0, false); wand(a, b, Y0, HH, 0, HZ - t, true); }
    wand(-HX, HX, Y0, 0.7, HZ - t, HZ, true, 0x9a9d9f); wand(-HX, -9, 0.7, HH, HZ - t, HZ, true); wand(-9, HX, 5.2, HH, HZ - t, HZ, true, 0x3d6f9e);
    { const f = wand(-9, HX, 0.7, 5.2, HZ - 0.08, HZ - 0.04, true, 0, fens()); f.userData.fenster = true; f.userData.noShadow = true; } for (let k = 0; k <= 12; k++) { const x = -9 + k * 2, o = wand(x - 0.04, x + 0.04, 0.7, 5.2, HZ - 0.1, HZ, true, 0, new T.MeshStandardMaterial({ color: 0x3b4147, roughness: 0.5 })); o.userData.pfosten = true; }
    wand(-HX - 0.15, HX + 0.15, HH, HH + 0.25, -HZ - 0.15, HZ + 0.15, true, 0xc9ced0);
    // Bodenplatte, Stützen der Rückwand, Trennwand zum Elektroraum (nur hintere Hälfte bleibt stehen)
    kasten('', 'beton', -HX, HX, 0.05, Y0 + 0.04, -HZ, HZ); for (let k = 0; k <= 5; k++) { const x = -HX + 0.25 + k * (2 * HX - 0.5) / 5; kasten('', 'stahl', x - 0.1, x + 0.1, 0.14, HH, -HZ + 0.12, -HZ + 0.36); }
    const tw = (z0, z1, y0, y1, v) => wand(-9.1, -8.95, y0, y1, z0, z1, v, 0xd9dcdc, new T.MeshStandardMaterial({ color: 0xd3d7d8, roughness: 0.75 })); tw(-HZ + 0.12, -3.7, 0.14, HH, false); tw(-3.7, -1.9, 1.9, HH, false); tw(-1.9, 0, 0.14, HH, false); tw(0, 1.9, 0.14, HH, true); tw(1.9, 3.7, 1.9, HH, true); tw(3.7, HZ - 0.12, 0.14, HH, true); // Durchlass für die Gleichstromschienen
    for (const e of [-1, 1]) wand(-HX - 0.05, -HX + 0.17, TY - 0.32, TY + 0.32, e > 0 ? 0.5 : -1.85, e > 0 ? 1.85 : -0.5, e > 0, 0, new T.MeshStandardMaterial({ color: 0x9aa2a7, roughness: 0.4, metalness: 0.6 })); // Durchführungsplatten für die Drehstromschienen
    kasten('', 'dunkel', -9.18, -8.87, 5.02, 5.5, -8.72, -8.08); // Brandschott der Kabelpritsche
    // Dachlüfter
    for (const x of [-4, 1.5, 7, 12]) { const o = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 0.7, 28), new T.MeshStandardMaterial({ color: 0xb4bbbf, roughness: 0.45, metalness: 0.4, transparent: true })), d = new T.Mesh(new T.ConeGeometry(1.05, 0.35, 28), new T.MeshStandardMaterial({ color: 0x8c949a, roughness: 0.5, metalness: 0.4, transparent: true })); add(o, x, HH + 0.6, 0); add(d, x, HH + 1.25, 0); for (const q of [o, d]) { c.reg(q, P, { shell: true }); vorn.push(q); } }
    // Wasserstoffsensoren an der Rückwand unter dem Dach
    for (const x of [-6, 0, 6, 12]) { kasten(P, 'gelb', x - 0.12, x + 0.12, 7.2, 7.5, -HZ + 0.12, -HZ + 0.26); stab(P, 'schwarz', [x, 7.05, -HZ + 0.2], [x, 7.2, -HZ + 0.2], 0.05); }
  }
  leeren();

  /* ---------- Array: 24 Stacks in zwei Reihen, darüber der Sauerstoffabscheider ---------- */
  const SX = (i) => -5.6 + i * 1.2, SZ = 2.6, SY = 1.27, RX0 = -6.2, SL = 0.44, RZ = 3.3; // SL Länge der Zellen im Stack, RZ Lage der Rückleiterschiene
  {
    const zellen = canvasTex(512, 64, (g) => { g.fillStyle = '#20242a'; g.fillRect(0, 0, 512, 64); for (let k = 0; k < 50; k++) { const x = 6 + k * 10; g.fillStyle = '#a7adb2'; g.fillRect(x, 0, 5, 64); g.fillStyle = '#d9dde0'; g.fillRect(x + 1, 0, 1.4, 64); } });
    const zm = new T.MeshStandardMaterial({ map: zellen, roughness: 0.42, metalness: 0.5 }), im = new T.InstancedMesh(new T.BoxGeometry(SL, 0.8, 0.8), zm, 24); let n = 0; const S = 'stack', R = 'array';
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
      const x = SX(i), z = s * SZ; im.setMatrixAt(n++, new T.Matrix4().setPosition(x, SY, z));
      for (const e of [-1, 1]) { kasten(S, 'stahl', x + e * (SL / 2 + 0.05) - 0.045, x + e * (SL / 2 + 0.05) + 0.045, SY - 0.46, SY + 0.46, z - 0.46, z + 0.46); kasten(S, 'kupfer', x + e * (SL / 2 + 0.1) - 0.005, x + e * (SL / 2 + 0.1) + 0.02, SY - 0.09, SY + 0.09, z - 0.16, z + 0.16); }
      for (const a of [-0.43, 0.43]) for (const b of [-0.3, 0, 0.3]) { stab(S, 'edel', [x - 0.36, SY + a, z + b], [x + 0.36, SY + a, z + b], 0.014); stab(S, 'edel', [x - 0.36, SY + b, z + a], [x + 0.36, SY + b, z + a], 0.014); }
      for (const e of [-1, 1]) for (const b of [-0.34, 0.34]) stab(S, 'porzellan', [x + e * 0.27, 0.62, z + b], [x + e * 0.27, SY - 0.46, z + b], 0.045, { geo: isoG }); /* Stacks stehen unter Spannung, deshalb auf Isolatoren */
      for (const a of [-0.43, 0.43]) for (const b of [-0.3, 0, 0.3]) for (const e of [-1, 1]) { stab(S, 'stahl', [x + e * 0.32, SY + a, z + b], [x + e * 0.345, SY + a, z + b], 0.03); stab(S, 'stahl', [x + e * 0.32, SY + b, z + a], [x + e * 0.345, SY + b, z + a], 0.03); } // Muttern der Zuganker
      for (const e of [-1, 1]) for (const b of [-0.22, 0.22]) kasten(S, 'stahl', x + e * 0.315 - 0.02, x + e * 0.315 + 0.02, SY - 0.38, SY + 0.38, z + b - 0.02, z + b + 0.02); // Rippen der Endplatten
      kasten(S, 'platine', x - SL / 2 + 0.02, x + SL / 2 - 0.02, SY - 0.12, SY + 0.02, z + s * 0.405 - 0.008, z + s * 0.405 + 0.008); kasten(S, 'dunkel', x - 0.07, x + 0.07, SY - 0.16, SY - 0.02, z + s * 0.43 - 0.018, z + s * 0.43 + 0.018); // Messleiste der Zellspannungen
      kabel(S, [[x, SY - 0.15, z + s * 0.43], [x, 0.6, z + s * 0.43], [x, 0.6, z + s * 0.52]], 0.012, 'gummi', { bogen: 0.05 });
      kasten(R, 'dunkel', x - 0.33, x + 0.33, 0.52, 0.62, z - 0.42, z - 0.28); kasten(R, 'dunkel', x - 0.33, x + 0.33, 0.52, 0.62, z + 0.28, z + 0.42);
    }
    im.frustumCulled = false; world.add(c.reg(im, S));
    for (const s of [-1, 1]) { for (const z of [s * SZ - 0.38, s * SZ + 0.32]) kasten(R, 'dunkel', RX0, 8.2, 0.42, 0.52, z, z + 0.06); for (let k = 0; k < 7; k++) { const x = -6.15 + k * 2.37; for (const z of [s * SZ - 0.38, s * SZ + 0.32]) kasten(R, 'dunkel', x, x + 0.08, 0.14, 0.42, z, z + 0.06); } }
    // Abscheider: liegender Behälter, in der Innenansicht mit Wasserstand
    const VY = 2.95, VR = 0.6, prof = []; for (let k = 0; k <= 8; k++) prof.push([VR * Math.sin(k / 8 * Math.PI / 2), 0.3 * (1 - Math.cos(k / 8 * Math.PI / 2))]); for (let k = 8; k >= 0; k--) prof.push([VR * Math.sin(k / 8 * Math.PI / 2), 13.8 - 0.3 * (1 - Math.cos(k / 8 * Math.PI / 2))]);
    const v = new T.Mesh(new T.LatheGeometry(prof.map(([a, b]) => new T.Vector2(a, b)), 40).rotateZ(-Math.PI / 2), glas(R, 0xb4bcc2)); add(v, -5.9, VY, 0); c.reg(v, R, { shell: true });
    { const g = new T.Shape(), h = -0.02; const a = Math.asin(h / 0.57); g.absarc(0, 0, 0.57, Math.PI - a, TAU + a, false); const w = new T.Mesh(new T.ExtrudeGeometry(g, { depth: 13.2, bevelEnabled: false, curveSegments: 24 }).rotateY(Math.PI / 2), new T.MeshStandardMaterial({ color: 0x2f7fd6, transparent: true, opacity: 0.55, roughness: 0.15, depthWrite: false })); add(w, -5.6, VY, 0); w.userData.noShadow = true; world.add(c.reg(w, R)); innenTeile.push(w); }
    for (const x of [-4.9, 0.4, 6.9]) { for (const s of [-1, 1]) { kasten(R, 'dunkel', x - 0.07, x + 0.07, 0.14, 2.55, s * 0.75 - 0.05, s * 0.75 + 0.05); } kasten(R, 'dunkel', x - 0.07, x + 0.07, 2.24, 2.34, -0.7, 0.7); }
    // Rohre am Stack: unten Wasser hinein, oben Wasser und Sauerstoff zum Abscheider, daneben Wasserstoff in die Sammelleitung
    for (const s of [-1, 1]) {
      const z = s * SZ, r = { reihe: s }; const ix = Array.from({ length: 12 }, (_, i) => SX(i));
      leitung(R, [[2.5, 0.3, 0], [2.5, 0.3, z]], 0.1, WASSER, { ...r, tempo: 0.6 });
      leitung(R, [[[2.5, 0.3, z], [-5.72, 0.3, z]], [[2.5, 0.3, z], [7.48, 0.3, z]]], 0.1, WASSER, { ...r, tempo: 0.6 });
      leitung(R, ix.map((x) => [[x - 0.12, 0.3, z], [x - 0.12, SY - 0.4, z]]), 0.05, WASSER, { ...r, tempo: 0.6, je: 1.6 });
      leitung(R, ix.map((x) => [[x - 0.12, SY + 0.4, z - s * 0.2], [x - 0.12, 2.95, z - s * 0.2], [x - 0.12, 2.95, s * 0.57]]), 0.06, 0xa9dcff, { ...r, tempo: 1.1, je: 0.9 });
      leitung('h2', ix.map((x) => [[x + 0.12, SY + 0.4, z + s * 0.15], [x + 0.12, 2.1, z + s * 0.15]]), 0.035, H2, { ...r, tempo: 0.9, je: 1.8 });
      leitung('h2', [[-5.6, 2.1, z + s * 0.15], [10.6, 2.1, z + s * 0.15], [10.6, 2.1, s * 0.42]], 0.085, H2, { ...r, tempo: 1.1 });
      for (const x of ix) { flansch(R, [x - 0.12, 1.86, z - s * 0.2], 'y', 0.06); flansch('h2', [x + 0.12, 1.86, z + s * 0.15], 'y', 0.035); }
    }
    // Isolierstücke: Die Stacks stehen unter Spannung, die Metallrohre sind geerdet
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const x = SX(i), z = s * SZ; for (const [xx, zz, y, l, q] of [[x - 0.12, z, 0.56, 0.16, 0.058], [x - 0.12, z - s * 0.2, 1.96, 0.24, 0.07], [x + 0.12, z + s * 0.15, 1.72, 0.1, 0.045]]) { stab(R, 'weiss', [xx, y, zz], [xx, y + l, zz], q); for (const e of [y, y + l]) stab(R, 'stahl', [xx, e - 0.012, zz], [xx, e + 0.012, zz], q + 0.01); } }
    // Messkabel der Zellspannungen: je Reihe eine Rinne, durch die Trennwand zu den Leittechnikschränken
    for (const s of [-1, 1]) { const z = s * (SZ + 0.52), xe = s > 0 ? -9.3 : -9.45, ze = s > 0 ? -8.35 : -8.15; kasten(R, 'alu', RX0 - 0.1, 8, 0.555, 0.57, z - 0.05, z + 0.05); kabel(R, [[7.65, 0.6, z], [xe, 0.6, z], [xe, 0.2, z], [xe, 0.2, ze], [-10.05, 0.2, ze]], 0.026); }
    kasten(R, 'alu', -9.53, -9.22, 0.14, 0.17, -8.42, 3.2);
    ventil(R, [2.5, 0.3, 1.3], 'z', 0.1); ventil(R, [2.5, 0.3, -1.3], 'z', 0.1);
    // Fallrohr, Wärmetauscher, Verteilung unter den Stacks
    leitung(R, [[6.2, 2.38, 0], [6.2, 1.22, 0]], 0.14, WASSER, { tempo: 0.6 }); stab(R, 0, [2.05, 0.9, 0], [6.65, 0.9, 0], 0.34, hk(R, 0x8c949a)); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a * a + b * b < 7) stab(R, 'edel', [2.05, 0.9 + a * 0.11, b * 0.11], [6.45, 0.9 + a * 0.11, b * 0.11], 0.028, I); for (let k = 0; k < 6; k++) kasten(R, 'stahl', 2.95 + k * 0.55, 2.965 + k * 0.55, k % 2 ? 0.66 : 0.8, k % 2 ? 1.0 : 1.14, -0.24, 0.24, I); for (const x of [2.05, 6.65]) flansch(R, [x, 0.9, 0], 'x', 0.27); stab(R, 'grau', [1.45, 0.9, 0], [2.02, 0.9, 0], 0.32);
    for (const x of [2.7, 5.9]) kasten(R, 'dunkel', x - 0.08, x + 0.08, 0.14, 0.62, -0.28, 0.28); leitung(R, [[2.5, 0.6, 0], [2.5, 0.3, 0]], 0.13, WASSER, { tempo: 0.6 });
  }

  /* ---------- Gleichstrom: Pluspol vom Gleichrichter an den ersten Stack, durch alle zwölf, vom letzten zurück ---------- */
  for (const s of [-1, 1]) {
    const z = s * SZ, G = 'gleichrichter', x1 = SX(0) - 0.34, x2 = SX(11) + 0.34, h = 0.09;
    const xa = -10.1, yr = 0.72; // yr Höhe des Rückleiters
    kasten(G, 'kupfer', xa, x1, SY - h, SY + h, z - 0.03, z + 0.03); for (let i = 0; i < 11; i++) { for (let q = 0; q < 5; q++) kasten('stack', 'kupfer', SX(i) + 0.34, SX(i + 1) - 0.34, SY - 0.075, SY + 0.075, z - 0.062 + q * 0.027, z - 0.046 + q * 0.027); for (const x of [SX(i) + 0.38, SX(i + 1) - 0.38]) for (const y of [-0.04, 0.04]) stab('stack', 'stahl', [x, SY + y, z - 0.085], [x, SY + y, z + 0.085], 0.014); } // Dehnungsbänder, verschraubt
    kasten(G, 'kupfer', x2, x2 + 0.22, SY - h, SY + h, z - 0.03, z + 0.03); kasten(G, 'kupfer', x2 + 0.16, x2 + 0.22, yr - h, SY + h, z - 0.03, z + 0.03); kasten(G, 'kupfer', x2 + 0.16, x2 + 0.22, yr - h, yr + h, Math.min(z, s * RZ) - 0.03, Math.max(z, s * RZ) + 0.03); kasten(G, 'kupfer', xa, x2 + 0.22, yr - h, yr + h, s * RZ - 0.03, s * RZ + 0.03);
    for (let k = 0; k < 7; k++) stab(G, 'porzellan', [-7.4 + k * 2.35, 0.14, s * RZ], [-7.4 + k * 2.35, yr - h, s * RZ], 0.05, { geo: isoG });
    const DCW = [[[-10.6, SY, z], [x1, SY, z]], ...Array.from({ length: 11 }, (_, i) => [[SX(i) + 0.34, SY, z], [SX(i + 1) - 0.34, SY, z]]), [[x2, SY, z], [x2 + 0.19, SY, z], [x2 + 0.19, yr, z], [x2 + 0.19, yr, s * RZ], [-10.6, yr, s * RZ]]];
    const g = verbinde(DCW.map((w) => rohrGeo(w, 0.125, 4, 0.02))); FL.push([flow(g, 0.1, DC, world, 0.7, { deck: true, amp: 0.95 }), 0.9, s]);
  }

  /* ---------- Gleichrichter im Elektroraum ---------- */
  const XK = (k) => -11.2 - k * 0.95, TZ = (s, k) => s * (0.75 + k * 0.42), GRX0 = -13.9, GRX1 = -10.3; // XK Phasenanschlüsse über dem Schrank
  for (const s of [-1, 1]) {
    const G = 'gleichrichter', z = s * SZ, z0 = Math.min(z - s * 0.6, z + s * 0.95), z1 = Math.max(z - s * 0.6, z + s * 0.95);
    kasten(G, 'dunkel', GRX0, GRX1, 0.14, 0.3, z0, z1); kasten(G, 0, GRX0, GRX1, 0.3, 2.45, z0, z1, hk(G, 0xdfe3e4)); kasten(G, 0, GRX0 - 0.05, GRX1 + 0.05, 2.45, 2.53, z0 - 0.05, z1 + 0.05, hk(G, 0xb9c0c3));
    // drei Zweigpaare: oben Thyristoren zur Plusschiene, unten von der Minusschiene; dazwischen kommt die Phase an
    kasten(G, 'kupfer', GRX0 + 0.3, -10.75, 2.02, 2.12, z - 0.03, z + 0.03, I); kasten(G, 'kupfer', GRX0 + 0.3, -10.6, 0.67, 0.77, z + s * 0.45 - 0.03, z + s * 0.45 + 0.03, I);
    for (let k = 0; k < 3; k++) { const x = XK(k), zp = z + s * 0.45; 
      kasten(G, 'kupfer', x - 0.05, x + 0.05, 1.3, 1.4, Math.min(z, zp) - 0.05, Math.max(z, zp) + 0.05, I); // Phasenschiene
      for (const [zz, a, b] of [[z, 1.4, 2.02], [zp, 0.77, 1.3]]) { stab(G, 'kupfer', [x, a, zz], [x, b, zz], 0.035, I); const m = (a + b) / 2; stab(G, 'weiss', [x, m - 0.05, zz], [x, m + 0.05, zz], 0.13, I); for (const e of [-1, 1]) kasten(G, 'alu', x - 0.17, x + 0.17, m + e * 0.12 - 0.05, m + e * 0.12 + 0.05, zz - 0.15, zz + 0.15, I); }
      stab(G, 'kupfer', [x, 1.4, z + s * 0.24], [x, 2.6, z + s * 0.24], 0.035, I); }
    // Glättungsdrossel in der Plusleitung: Schiene hinunter, durch die Spule, hinaus zum Stack
    kasten(G, 'kupfer', -10.8, -10.7, 1.7, 2.12, z - 0.03, z + 0.03, I); { const q = []; for (let i = 0; i <= 140; i++) { const a = i / 140 * TAU * 7; q.push(V3(-10.75 + Math.sin(a) * 0.2, 1.68 - i / 140 * 0.72, z + Math.cos(a) * 0.2)); } const o = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(q), 280, 0.036, 7), mat(G, 'kupfer')); world.add(c.reg(o, G)); innenTeile.push(o); } // Spule mit sieben Windungen: oben hinein, unten hinaus
    kasten(G, 'kupfer', -10.8, -10.7, 1.64, 1.72, z - 0.03, z + 0.24, I); kasten(G, 'kupfer', -10.8, -10.36, 0.9, 0.98, z + 0.14, z + 0.2, I); kasten(G, 'kupfer', -10.42, -10.36, 0.9, SY + 0.09, z + 0.14, z + 0.2, I); kasten(G, 'kupfer', -10.42, -10.36, SY - 0.09, SY + 0.09, z - 0.03, z + 0.2, I); kasten(G, 'kupfer', -10.42, -10.1, SY - 0.09, SY + 0.09, z - 0.03, z + 0.03, I); kasten(G, 'kupfer', -10.6, -10.1, 0.63, 0.81, s * RZ - 0.03, s * RZ + 0.03, I); kasten(G, 'kupfer', -10.65, -10.55, 0.63, 0.81, Math.min(z + s * 0.45, s * RZ) - 0.03, Math.max(z + s * 0.45, s * RZ) + 0.03, I);
    // Ansteuerkarte je Zweigpaar mit Zündleitungen zu beiden Thyristoren, dazu der Stromwandler um die Minusschiene
    for (let k = 0; k < 3; k++) { const x = XK(k) + 0.42, zc = z - s * 0.42; kasten(G, 'platine', x - 0.14, x + 0.14, 1.15, 1.6, zc - 0.012, zc + 0.012, I); for (let q = 0; q < 3; q++) kasten(G, 'schwarz', x - 0.1 + q * 0.08, x - 0.05 + q * 0.08, 1.25, 1.45, zc, zc + s * 0.04, I); kabel(G, [[[x, 1.58, zc], [x, 1.71, zc], [x, 1.71, z], [XK(k) + 0.13, 1.71, z]], [[x, 1.17, zc], [x, 1.035, zc], [x, 1.035, z + s * 0.45], [XK(k) + 0.13, 1.035, z + s * 0.45]]], 0.01, 'weiss', { bogen: 0.05, innen: true }); }
    kasten(G, 'dunkel', -10.27, -10.13, 0.55, 0.62, s * RZ - 0.12, s * RZ + 0.12, I); kasten(G, 'dunkel', -10.27, -10.13, 0.82, 0.89, s * RZ - 0.12, s * RZ + 0.12, I); for (const e of [-1, 1]) kasten(G, 'dunkel', -10.27, -10.13, 0.62, 0.82, s * RZ + e * 0.085 - 0.035, s * RZ + e * 0.085 + 0.035, I);
    for (let k = 0; k < 3; k++) stab(G, 'porzellan', [XK(k), 2.5, z + s * 0.24], [XK(k), 2.72, z + s * 0.24], 0.11, { geo: isoG });
  }
  for (let k = 0; k < 4; k++) kasten('gleichrichter', 'hell', -14.6 + k * 1.15, -13.55 + k * 1.15, 0.14, 2.3, -8.7, -8.0); // Leittechnik und Niederspannung
  for (let k = 0; k < 4; k++) { kasten('gleichrichter', 'dunkel', -14.1 + k * 1.15, -14.06 + k * 1.15, 0.3, 2.2, -8.0, -7.985); kasten('gleichrichter', 'blau', -13.95 + k * 1.15, -13.7 + k * 1.15, 1.6, 1.8, -8.0, -7.985); }
  for (const s of [-1, 1]) { for (const z of [0.5, 1.85]) kasten('trafo', 'stahl', -14.35, -14.25, 0.14, TY - 0.15, s * z - 0.05, s * z + 0.05); kasten('trafo', 'stahl', -14.35, -14.25, TY - 0.25, TY - 0.15, Math.min(s * 0.45, s * 1.9), Math.max(s * 0.45, s * 1.9)); for (let k = 0; k < 3; k++) { stab('trafo', 'porzellan', [-14.3, TY - 0.15, TZ(s, k)], [-14.3, TY - 0.06, TZ(s, k)], 0.05); stab('trafo', 'porzellan', [-15.3, TY, TZ(s, k)], [-14.6, TY, TZ(s, k)], 0.12, { geo: isoG }); } }

  /* ---------- Transformator: je Schenkel innen zwei Unterspannungswicklungen übereinander, außen die Oberspannung in zwei parallelen Hälften ----------
     Oberspannung im Stern. Obere Unterspannungswicklungen im Stern zum südlichen, untere im Dreieck zum nördlichen Gleichrichter */
  const TX = -20.2, ACW = [[], [], []], XB = (s) => TX + (s > 0 ? 0.6 : 0.9), ZS = [-1.5, 0, 1.5], YT = 3.35; // XB Durchführungen je System, ZS Schenkel, YT Deckel
  {
    const P = 'trafo'; for (const z of [-4.3, 4.1]) kasten(P, 'beton', -23.6, -16.9, 0.08, 0.5, z, z + 0.2); for (const x of [-23.6, -17.1]) kasten(P, 'beton', x, x + 0.2, 0.08, 0.5, -4.1, 4.1); for (const z of [-1.6, 1.3]) kasten(P, 'beton', TX - 1.3, TX + 1.3, 0.08, 0.55, z, z + 0.3);
    kasten(P, 0, TX - 1.15, TX + 1.15, 0.55, YT - 0.08, -2.45, 2.45, hk(P, 0x7b8a86)); kasten(P, 0, TX - 1.23, TX + 1.23, YT - 0.08, YT, -2.53, 2.53, hk(P, 0x6d7b78)); for (let k = 0; k < 7; k++) for (const e of [-1, 1]) kasten(P, 0, TX + e * 1.19 - 0.04, TX + e * 1.19 + 0.04, 0.65, YT - 0.1, -2.2 + k * 0.72, -2.14 + k * 0.72, hk(P, 0x6d7b78));
    for (const [a, b] of [[0.72, 1.17], [2.78, 3.2]]) { kasten(P, 'eisen', TX - 0.26, TX + 0.26, a, b, -1.8, 1.8, I); for (const e of [-1, 1]) kasten(P, 'dunkel', TX + e * 0.3 - 0.04, TX + e * 0.3 + 0.04, a + 0.12, a + 0.3, -1.9, 1.9, I); } // Joche mit Pressbalken
    const cu = (...w) => { for (const l of w) for (let i = 1; i < l.length; i++) { stab(P, 'kupfer', l[i - 1], l[i], 0.028, I); if (i < l.length - 1) kasten(P, 'kupfer', l[i][0] - 0.032, l[i][0] + 0.032, l[i][1] - 0.032, l[i][1] + 0.032, l[i][2] - 0.032, l[i][2] + 0.032, I); } };
    ZS.forEach((z, k) => {
      stab(P, 'eisen', [TX, 1.17, z], [TX, 2.78, z], 0.26, I);
      for (const [a, b] of [[1.27, 1.88], [2.07, 2.68]]) { stab(P, 'kupfer', [TX, a, z], [TX, b, z], 0.45, I); for (let q = 1; q < 6; q++) stab(P, 'dunkel', [TX, a + (b - a) * q / 6 - 0.006, z], [TX, a + (b - a) * q / 6 + 0.006, z], 0.453, I); const w = new T.Mesh(new T.CylinderGeometry(0.66, 0.66, b - a, 40, 1, true, 0.4, TAU * 0.68), new T.MeshStandardMaterial({ color: 0x9a6038, metalness: 0.55, roughness: 0.45, side: T.DoubleSide })); add(w, TX, (a + b) / 2, z); c.reg(w, P); innenTeile.push(w); }
      // Oberspannung: Zuleitung in die Mitte, beide Enden an die Sternpunktschienen
      cu([[TX - 0.92, YT, z], [TX - 0.92, 1.975, z], [TX - 0.66, 1.975, z]]); for (const [y, e] of [[1.89, -1], [2.06, 1]]) cu([[TX - 0.66, 1.975, z], [TX - 0.66, 1.975 + e * 0.1, z]]); for (const y of [1.24, 2.71]) cu([[TX - 0.66, y, z], [TX - 0.74, y, z]]);
      // Stern: Anfang oben zur Durchführung, Ende in der Mitte an die Sternpunktschiene
      const ys = k === 1 ? 3.0 : 3.15, zb = TZ(1, k), x1 = XB(1); cu([[x1, YT, zb], [x1, ys, zb], [x1, ys, z], [x1, 2.72, z], [TX + 0.4, 2.72, z], [TX + 0.4, 2.66, z]], [[TX + 0.42, 2.03, z + 0.12], [TX + 0.75, 2.03, z + 0.12]]);
      // Dreieck: Anfang in der Mitte zur Durchführung, Ende unten zum Anfang des nächsten Schenkels
      const zd = TZ(-1, 2 - k), x2 = XB(-1), za = z - 0.1; cu([[x2, YT, zd], [x2, ys, zd], [x2, ys, za], [x2, 1.92, za], [TX + 0.42, 1.92, za]]);
      if (k < 2) cu([[TX + 0.42, 1.24, z + 0.2], [TX + 0.8, 1.24, z + 0.2], [TX + 0.8, 1.24, ZS[k + 1] - 0.1], [TX + 0.8, 1.92, ZS[k + 1] - 0.1]]); else cu([[TX + 0.42, 1.24, z + 0.2], [TX + 1.02, 1.24, z + 0.2], [TX + 1.02, 1.24, ZS[0] - 0.1], [TX + 1.02, 1.92, ZS[0] - 0.1], [x2, 1.92, ZS[0] - 0.1]]);
    });
    cu([[TX + 0.75, 2.03, ZS[0] + 0.12], [TX + 0.75, 2.03, ZS[2] + 0.12]], [[TX - 0.74, 1.24, ZS[0]], [TX - 0.74, 1.24, 2.28], [TX - 0.74, 2.71, 2.28], [TX - 0.74, 2.71, ZS[0]]]);
    for (const s of [-1, 1]) { for (let k = 0; k < 15; k++) kasten(P, 0, TX - 1.07 + k * 0.15, TX - 1.03 + k * 0.15, 0.95, 3.0, s > 0 ? 2.75 : -3.65, s > 0 ? 3.65 : -2.75, hk(P, 0x8c949a)); for (const y of [1.08, 2.88]) { stab(P, 'grau', [TX - 1.1, y, s * 3.2], [TX + 1.1, y, s * 3.2], 0.07); stab(P, 'grau', [TX, y, s * 2.45], [TX, y, s * 3.2], 0.08); } }
    // Ausdehnungsgefäß mit Buchholzrelais in der Verbindungsleitung, Ölstandsanzeige, Luftentfeuchter
    stab(P, 'hell', [TX - 0.3, 4.4, -1.7], [TX - 0.3, 4.4, 0.9], 0.32); for (const z of [-1.5, 0.7]) kasten(P, 'grau', TX - 0.37, TX - 0.23, YT, 4.12, z - 0.05, z + 0.05); stab(P, 'grau', [TX - 0.3, YT, -0.4], [TX - 0.3, 4.12, -0.4], 0.04); kasten(P, 'rot', TX - 0.38, TX - 0.22, 3.62, 3.82, -0.5, -0.3); stab(P, 'weiss', [TX - 0.3, 4.4, 0.9], [TX - 0.3, 4.4, 0.93], 0.12); stab(P, 'grau', [TX - 0.3, 4.1, -1.62], [TX - 0.3, 3.95, -1.62], 0.02); stab(P, 'gelb', [TX - 0.3, 3.7, -1.62], [TX - 0.3, 3.95, -1.62], 0.06);
    // Mittelspannung: Kabel im Gerüst hoch, Endverschluss, kurzes Seil zur Durchführung
    for (const z of ZS) { iso(P, [TX - 0.92, YT, z], [TX - 0.92, 3.98, z], 0.13); ende(P, TX - 1.9, 3.5, z); stab(P, 'alu', [TX - 1.9, 4.02, z], [TX - 0.92, 4.02, z], 0.03); kasten(P, 'dunkel', TX - 1.98, TX - 1.82, 2.6, 2.68, z - 0.08, z + 0.08); stab(P, 'alu', [TX - 0.92, 3.96, z], [TX - 0.92, 4.05, z], 0.04); }
    for (const z of [-2, 2]) kasten(P, 'stahl', TX - 2.05, TX - 1.95, 0.08, 3.5, z - 0.05, z + 0.05); for (const y of [1.4, 2.6, 3.4]) kasten(P, 'stahl', TX - 2.05, TX - 1.95, y, y + 0.08, -2, 2); for (const y of [1.42, 2.62, 3.42]) for (const z of ZS) kasten(P, 'dunkel', TX - 1.97, TX - 1.83, y, y + 0.05, z - 0.09, z + 0.09); 
    // Schienen zur Halle: je Gleichrichter drei Phasen. Die innerste geht am weitesten nach Osten, so kreuzt keine die andere
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const z = TZ(s, k), xb = XB(s), zr = s * (SZ + 0.24), w = [[xb, YT, z], [xb, TY, z], [XK(k), TY, z], [XK(k), TY, zr], [XK(k), 2.6, zr]]; iso(P, [xb, YT, z], [xb, YT + 0.36, z], 0.1); const o = new T.Mesh(rohrGeo(w, 0.06, 10, 0.12), mat(P, 'alu')); world.add(c.reg(o, P)); ACW[k].push([s, w]); }
    for (const x of [-17.6, -15.6]) { for (const z of [-1.85, 1.85]) kasten(P, 'stahl', x - 0.05, x + 0.05, 0.08, TY - 0.15, z - 0.05, z + 0.05); kasten(P, 'stahl', x - 0.05, x + 0.05, TY - 0.25, TY - 0.15, -1.85, 1.85); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) stab(P, 'porzellan', [x, TY - 0.15, TZ(s, k)], [x, TY - 0.06, TZ(s, k)], 0.05); }
  }
  for (const s of [-1, 1]) ACW.forEach((l, k) => { const u = flow(rohrGeo(l.find((q) => q[0] === s)[1], 0.075, 8, 0.12), 0.07, AC, world, 0.45, { soft: true }); u.uPh.value = s > 0 ? k / 3 : (2 - k) / 3 + 1 / 12; FL.push([u, 0.9, s]); }); // Nordseite: L3 innen, L1 außen, um 30° versetzt

  /* ---------- Mittelspannung: Schaltanlage und Oberschwingungsfilter ----------
     Felder von Nord nach Süd: Eigenbedarf, Einspeisung, Filter, Transformator, Sauerstoffstrecke, Wasserstoffverdichter. So kreuzt sich im Kabelboden nichts */
  {
    const P = 'msv', XP = -30.5, ZF = (k) => -2.28 + k * 0.9, ZL = (k, i) => ZF(k) + (i - 1) * 0.22, XS = (i) => -31.2 + i * 0.2, ys = 2.42, yk = 0.2;
    kasten(P, 'beton', -35, -26.5, 0.08, 0.12, -3.6, 3.6); for (const e of [-1, 1]) { kasten(P, 'beton', -35, -26.5, 0.12, 0.35, e * 3.5 - 0.1, e * 3.5 + 0.1); } for (const [x, l] of [[-34.9, [-3.4, -1.75, -1.0, 3.4]], [-26.6, [-3.4, -2.4, -2.15, 0.05, 0.8, 1.2, 1.44, 2.1, 2.34, 3.4]]]) for (let k = 0; k < l.length; k += 2) kasten(P, 'beton', x - 0.1, x + 0.1, 0.12, 0.35, l[k], l[k + 1]);
    kasten(P, 0, -34.8, -26.7, 0.31, 0.35, -3.4, 3.4, hk(P, 0x8f9698)); // Doppelboden, darunter die Kabel
    kasten(P, 0, -34.8, -26.7, 0.35, 3.5, -3.4, 3.4, hk(P, 0xd5dadc)); kasten(P, 0, -35, -26.5, 3.5, 3.72, -3.6, 3.6, hk(P, 0x9ea6aa)); kasten(P, 0, -28.9, -27.6, 0.4, 2.7, 3.4, 3.46, hk(P, 0x8c949a));
    for (let i = 0; i < 3; i++) stab(P, 'kupfer', [XS(i), ys, -2.65], [XS(i), ys, 2.6], 0.03, I); // Sammelschienen L1, L2, L3
    for (let k = 0; k < 6; k++) { const z = ZF(k); kasten(P, 0, -31.45, -29.8, 0.36, 2.65, z - 0.42, z + 0.42, hk(P, 0xc3c9cc)); kasten(P, 'hell', -30.1, -29.79, 2.12, 2.65, z - 0.4, z + 0.4, I); kasten(P, 'blau', -29.79, -29.77, 2.2, 2.56, z - 0.34, z + 0.34, I); for (const e of [-0.41, 0.41]) for (const x of [-31.42, -29.86]) kasten(P, 'dunkel', x - 0.02, x + 0.02, 0.36, 2.65, z + e - 0.015, z + e + 0.015, I);
      kasten(P, 'dunkel', -30.2, -29.98, 0.95, 1.42, z - 0.3, z + 0.3, I); // Antrieb des Leistungsschalters
      for (let i = 0; i < 3; i++) { const q = ZL(k, i); stab(P, 'kupfer', [XS(i), ys, q], [XS(i), 2.05, q], 0.022, I); stab(P, 'kupfer', [XS(i), 2.05, q], [XP, 2.05, q], 0.022, I); stab(P, 'kupfer', [XP, 2.05, q], [XP, 1.88, q], 0.022, I); stab(P, 'harz', [XP, 1.3, q], [XP, 1.88, q], 0.075, I); stab(P, 'kupfer', [XP, 1.22, q], [XP, 1.3, q], 0.022, I); ende(P, XP, 0.74, q, I); stab(P, 'stahl', [XP, 1.36, q], [-30.2, 1.36, q], 0.02, I); }
      if (k > 3) { for (let i = 0; i < 3; i++) stab(P, 'mskabel', [XP, 0.74, ZL(k, i)], [XP, 0.5, z], 0.03, I); } }
    // Hauptweg: Netzkabel – Einspeisefeld – Sammelschiene – Trafofeld – Transformator, je Phase ein Kabel
    for (let i = 0; i < 3; i++) { const ze = ZL(1, i), zt = ZL(3, i), xf = [-23.05, -22.75, -22.75][i], x = TX - 1.9;
      const ein = [[-46, yk, ze], [XP, yk, ze], [XP, 0.75, ze]], aus = [[XP, 0.75, zt], [XP, yk, zt], [xf, yk, zt], [xf, yk, ZS[i]], [x, yk, ZS[i]], [x, 3.52, ZS[i]]]; kabel(P, [ein, aus], 0.042, 'mskabel');
      const u = flow(rohrGeo([ein[0], ein[1], [XP, 2.05, ze], [XS(i), 2.05, ze], [XS(i), ys, ze], [XS(i), ys, zt], [XS(i), 2.05, zt], [XP, 2.05, zt], ...aus.slice(1, 5), [x, 4.02, ZS[i]], [TX - 0.92, 4.02, ZS[i]], [TX - 0.92, YT, ZS[i]]], 0.058, 8, 0.12), 0.05, 0xff9a4a, world, 0.35, { soft: true }); u.uPh.value = i / 3; FL.push([u, 0.9, 0]); }
    kanal([[-46, ZF(1)], [-35, ZF(1)]], 0.7); kanal([[-26.5, ZF(3)], [-23.6, ZF(3)]], 0.7);
    // Filterkabel: nach Westen, dann nach Süden, je Phase bis zu ihrem Kondensatorgestell
    const ZG = [10.4, 8.5, 6.6], XF = (i) => -34.55 + i * 0.2; for (let i = 0; i < 3; i++) { const q = ZL(2, i), x = XF(i); kabel(P, [[XP, 0.75, q], [XP, yk, q], [x, yk, q], [x, yk, ZG[i]], [x, 1.62, ZG[i]]], 0.036, 'mskabel'); kasten(P, 'stahl', x - 0.16, x - 0.1, 0.08, 1.7, ZG[i] - 0.05, ZG[i] + 0.05); kasten(P, 'dunkel', x - 0.12, x + 0.06, 1.5, 1.56, ZG[i] - 0.07, ZG[i] + 0.07); ende(P, x, 1.6, ZG[i]); }
    kanal([[-34.35, 3.6], [-34.35, 10.8]], 0.62);
    // Filter: je Phase fünf parallele Kondensatoren, dahinter die Luftspule; die drei Spulen treffen sich am isolierten Sternpunkt
    ZG.forEach((z, i) => { for (const x of [-33.5, -32.1]) iso(P, [x, 0.1, z], [x, 1.1, z], 0.1); kasten(P, 'stahl', -33.7, -31.9, 1.1, 1.18, z - 0.35, z + 0.35); for (let q = 0; q < 5; q++) { const x = -33.51 + q * 0.36; kasten(P, 'hell', x - 0.14, x + 0.14, 1.18, 1.95, z - 0.28, z + 0.28); for (const e of [-0.14, 0.14]) stab(P, 'porzellan', [x, 1.95, z + e], [x, 2.15, z + e], 0.04); }
      stab(P, 'alu', [XF(i), 2.12, z], [XF(i), 2.12, z + 0.14], 0.025); stab(P, 'alu', [XF(i), 2.12, z + 0.14], [-33.8, 2.12, z + 0.14], 0.025); stab(P, 'alu', [-33.8, 2.12, z + 0.14], [-33.8, 2.17, z + 0.14], 0.025); stab(P, 'alu', [-33.8, 2.17, z + 0.14], [-32.07, 2.17, z + 0.14], 0.025);
      stab(P, 'alu', [-33.51, 2.17, z - 0.14], [-29.4, 2.17, z - 0.14], 0.025); stab(P, 'alu', [-29.4, 2.17, z - 0.14], [-29.4, 2.17, z], 0.025);
      for (let q = 0; q < 3; q++) { const a = q * TAU / 3; iso(P, [-29.4 + Math.cos(a) * 0.45, 0.1, z + Math.sin(a) * 0.45], [-29.4 + Math.cos(a) * 0.45, 1.0, z + Math.sin(a) * 0.45], 0.08); } for (const q of [0.34, 0.5, 0.66]) { const o = new T.Mesh(new T.CylinderGeometry(q, q, 1.0, 32, 1, true), new T.MeshStandardMaterial({ color: 0x3f78a8, roughness: 0.6, side: T.DoubleSide })); add(o, -29.4, 1.52, z); c.reg(o, P); } kasten(P, 'alu', -30.1, -28.7, 2.02, 2.08, z - 0.03, z + 0.03); kasten(P, 'alu', -29.43, -29.37, 2.02, 2.08, z - 0.66, z + 0.66); stab(P, 'alu', [-29.4, 2.05, z], [-29.4, 2.17, z], 0.03);
      kasten(P, 'alu', -30.06, -28.42, 0.98, 1.02, z - 0.03, z + 0.03); iso(P, [-28.45, 0.1, z], [-28.45, 0.98, z], 0.07); });
    stab(P, 'alu', [-28.45, 1.0, 6.6], [-28.45, 1.0, 10.4], 0.028);
    for (const [a, b, d, e] of [[-35.3, -27.6, 5.4, 5.4], [-35.3, -27.6, 11.6, 11.6], [-35.3, -35.3, 5.4, 11.6], [-27.6, -27.6, 5.4, 11.6]]) { const L = Math.hypot(b - a, e - d), n = Math.round(L / 1.55); for (let k = 0; k <= n; k++) { const x = a + (b - a) * k / n, z = d + (e - d) * k / n; stab('', 'stahl', [x, 0.08, z], [x, 1.8, z], 0.03); } for (const y of [0.5, 1.1, 1.75]) stab('', 'stahl', [a, y, d], [b, y, e], 0.015); }
    // Eigenbedarf: Gießharztransformator und Niederspannungskabel zu den Schränken im Elektroraum
    const ZC = [-2.78, -2.28, -1.78], XT = -28.05; for (const [a, b] of [[0.45, 0.62], [1.42, 1.59]]) kasten(P, 'eisen', XT - 0.09, XT + 0.09, a, b, -2.95, -1.61, I); kasten(P, 'dunkel', XT - 0.3, XT + 0.3, 0.36, 0.45, -3.0, -1.56, I);
    ZC.forEach((z, i) => { stab(P, 'eisen', [XT, 0.62, z], [XT, 1.42, z], 0.08, I); stab(P, 'harz', [XT, 0.68, z], [XT, 1.36, z], 0.22, I); const q = ZL(0, i), xz = -28.75; const w = [[XP, 0.75, q], [XP, yk, q], [xz, yk, q]]; if (Math.abs(q - z) > 0.01) w.push([xz, yk, z]); kabel(P, [...w, [xz, 1.2, z], [XT - 0.2, 1.2, z]], 0.026, 'mskabel', { innen: true, bogen: 0.1 }); stab(P, 'kupfer', [XT + 0.2, 0.85, z], [-27.4, 0.85, z], 0.025, I); });
    kasten(P, 'hell', -27.4, -27.1, 0.36, 1.35, -2.95, -1.6, I); kabel(P, [[[-27.2, 0.4, -2.34], [-27.2, yk, -2.34], [-25.8, yk, -2.34], [-25.8, yk, -5.6], [-14.4, yk, -5.6], [-14.4, yk, -7.99]], [[-27.2, 0.4, -2.22], [-27.2, yk, -2.22], [-25.68, yk, -2.22], [-25.68, yk, -5.48], [-14.28, yk, -5.48], [-14.28, yk, -7.99]]], 0.036);
    kanal([[-26.5, -2.28], [-25.74, -2.28], [-25.74, -5.54], [-15, -5.54]], 0.44, [0.3, 0.92]);
    // Dreiadrige Kabel zur Sauerstoffstrecke und zum Wasserstoffverdichter, am Südrand der Halle entlang
    kabel('sauerstoff', [[XP, 0.52, ZF(4)], [XP, yk, ZF(4)], [-26, yk, ZF(4)], [-26, yk, 10.8], [25, yk, 10.8], [25, yk, 8.72], [25, 0.52, 8.72]], 0.042, 'mskabel'); kabel('verdichter', [[XP, 0.52, ZF(5)], [XP, yk, ZF(5)], [-26.2, yk, ZF(5)], [-26.2, yk, 11], [36.3, yk, 11], [36.3, yk, -5.2], [36.3, 0.75, -5.2], [34.3, 0.75, -5.2], [34.3, 0.97, -5.2]], 0.042, 'mskabel');
    kasten('', 'beton', -25.84, -25.76, 0.08, 0.3, 1.0, 2.7); kasten('', 'beton', -26.5, -25.76, 0.08, 0.3, 0.96, 1.04); kanal([[-26.1, 2.6], [-26.1, 10.9], [36.3, 10.9], [36.3, -5.5]], 0.6, [0.05, 0.86]); kanal([[25, 10.6], [25, 8.62]], 0.36);
    kasten('sauerstoff', 'hell', 24.7, 25.3, 0.5, 1.6, 8.44, 8.9); kasten('sauerstoff', 'gelb', 24.92, 25.08, 1.25, 1.4, 8.9, 8.91); kasten('verdichter', 'grau', 34.05, 34.55, 0.95, 1.4, -5.68, -5.05, I);
  }

  /* ---------- Kabelpritsche an der Hallenrückwand: von den Schränken zu Pumpen, Ventilatoren und Sensoren ---------- */
  {
    const y = 5.28, x0 = -13; for (const z of [-8.62, -8.22]) kasten('', 'alu', x0, 12.4, 5.2, 5.3, z - 0.012, z + 0.012); for (let x = x0 + 0.1; x < 12.4; x += 0.35) kasten('', 'alu', x - 0.015, x + 0.015, 5.21, 5.235, -8.62, -8.22); for (const z of [-8.62, -8.22]) kasten('', 'alu', -12.95 + (z + 8.62) * 0, -12.93, 2.3, 5.2, z - 0.012, z + 0.012); for (let k = 0; k <= 5; k++) { const x = -HX + 0.25 + k * (2 * HX - 0.5) / 5; if (x < 12.4 && x > x0) kasten('', 'stahl', x - 0.04, x + 0.04, 5.1, 5.2, -8.7, -8.2); }
    kabel('kuehlung', [[-12.85, 2.28, -8.55], [-12.85, y, -8.55], [-8.4, y, -8.55], [-8.4, y, -9.35], [-8.4, 0.5, -9.35], [-8.4, 0.5, -11.8], [-8.4, 0.86, -11.8], [-8.04, 0.86, -11.8]], 0.024);
    kabel('wasser', [[-12.65, 2.28, -8.46], [-12.65, y, -8.46], [-2.15, y, -8.46], [-2.15, 1.5, -8.46], [-2.15, 1.5, -7.3], [-2.33, 1.5, -7.3]], 0.024, 'gummi', { bogen: 0.08 }); kabel('wasser', [[-12.45, 2.28, -8.37], [-12.45, y, -8.37], [5.02, y, -8.37], [5.02, 0.85, -8.37], [5.02, 0.85, -7.49]], 0.024);
    kabel('kuehlung', [[-12.25, 2.28, -8.28], [-12.25, y, -8.28], [10.2, y, -8.28], [10.2, y, -15.1], [10.2, 4.05, -15.1], [9.78, 4.05, -15.1]], 0.03); kasten('kuehlung', 'hell', 9.5, 9.8, 3.7, 4.4, -15.4, -14.8); for (const x of [10.05, 10.35]) kasten('kuehlung', 'alu', x - 0.012, x + 0.012, 5.17, 5.24, -14.95, -9); for (let z = -14.8; z < -9; z += 0.35) kasten('kuehlung', 'alu', 10.05, 10.35, 5.18, 5.2, z - 0.015, z + 0.015); kasten('kuehlung', 'stahl', 10.15, 10.25, 0.08, 5.17, -12.05, -11.95);
    // Ventilatoren: ein Strang auf dem Kühler, je Ventilator ein Schalter am Ring
    kabel('kuehlung', [[9.65, 4.38, -15.1], [9.65, 4.6, -15.1], [9.65, 4.6, -17], [-5, 4.6, -17]], 0.022, 'gummi', { bogen: 0.08 }); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) kasten('kuehlung', 'gelb', -4.97 + i * 3.2, -4.83 + i * 3.2, 4.56, 4.74, e < 0 ? -17.13 : -16.97, e < 0 ? -17.03 : -16.87);
    for (const x of [-6, 0, 6, 12]) stab('sicherheit', 'gummi', [x, 5.24, -8.78], [x, 7.2, -8.78], 0.012); for (const x of [-6, 0, 6, 12]) stab('sicherheit', 'gummi', [x, 5.24, -8.78], [x, 5.24, -8.6], 0.012); 
    // Messkabel der Sensoren auf der Pritsche zurück zur Leittechnik
    kabel('sicherheit', [[12, 5.24, -8.6], [-13.0, 5.24, -8.6], [-13.0, 2.28, -8.6]], 0.012, 'gummi', { bogen: 0.08 });
  }

  /* ---------- Wasseraufbereitung an der Rückwand ---------- */
  {
    const P = 'wasser', z = -7.3; kasten(P, 'dunkel', -6.6, -2.9, 0.14, 0.3, z - 0.6, z + 0.6); for (const x of [-6.5, -3.05]) for (const e of [-0.5, 0.45]) kasten(P, 'dunkel', x, x + 0.06, 0.3, 2.05, z + e, z + e + 0.06);
    for (let r = 0; r < 4; r++) for (const e of [-0.24, 0.24]) stab(P, 'weiss', [-6.3, 0.6 + r * 0.42, z + e], [-3.2, 0.6 + r * 0.42, z + e], 0.13); stab(P, 'edel', [-2.5, 0.14, z], [-2.5, 1.3, z], 0.13); kasten(P, 'blau', -2.68, -2.32, 1.3, 1.75, z - 0.18, z + 0.18); // Hochdruckpumpe
    for (const x of [-1.2, 0]) { kessel(P, 'blau', x, 0.4, 2.3, z, 0.4); } kessel(P, 'edel', 2.6, 0.35, 3.6, z, 1.05);
    leitung(P, [[-7.2, 2.5, -8.86], [-7.2, 2.5, z], [-2.5, 2.5, z], [-2.5, 1.75, z]], 0.05, WASSER, { tempo: 0.5 });
    leitung(P, [[-2.5, 0.45, z], [-2.5, 0.45, z + 0.95], [-6.9, 0.45, z + 0.95], [-6.9, 0.45, z], [-6.3, 0.45, z]], 0.045, WASSER, { tempo: 0.5 });
    leitung(P, [[-3.2, 1.9, z], [-1.75, 1.9, z], [-1.75, 2.55, z], [-1.2, 2.55, z], [-1.2, 2.28, z]], 0.045, WASSER, { tempo: 0.5 }); leitung(P, [[-1.2, 0.42, z], [-1.2, 0.25, z], [-0.62, 0.25, z], [-0.62, 2.55, z], [0, 2.55, z], [0, 2.28, z]], 0.045, WASSER, { tempo: 0.5 }); leitung(P, [[0, 0.42, z], [0, 0.25, z], [0.85, 0.25, z], [0.85, 3.85, z], [2.6, 3.85, z], [2.6, 3.58, z]], 0.045, WASSER, { tempo: 0.5 });
    leitung(P, [[-6.3, 1.9, z + 0.24], [-7.6, 1.9, z + 0.24], [-7.6, 1.9, -8.86]], 0.035, null); // salzreiches Restwasser der Umkehrosmose, zum Abwasser
    // Speisepumpe und Nachfüllleitung in den Abscheider
    leitung(P, [[3.62, 0.8, z], [4.5, 0.8, z]], 0.06, WASSER, { tempo: 0.5 }); stab(P, 'blau', [4.5, 0.8, z], [5.15, 0.8, z], 0.2); kasten(P, 'dunkel', 4.4, 5.3, 0.14, 0.58, z - 0.22, z + 0.22); leitung(P, [[4.7, 0.98, z], [4.7, 4.1, z], [4.7, 4.1, 0], [4.7, 3.52, 0]], 0.045, WASSER, { tempo: 0.5 });
    leitung(P, [[10.6, 0.62, 0], [10.6, 0.25, 0], [10.6, 0.25, -6.2], [6.4, 0.25, -6.2], [6.4, 0.25, z], [6.4, 4.4, z], [2.9, 4.4, z], [2.9, 3.57, z]], 0.035, WASSER, { tempo: 0.35 }); // Kondensat vom Wasserstoffabscheider
  }

  /* ---------- Kühlung: getrennter Kreislauf zu den Rückkühlern ---------- */
  const luefter = [], KF = [];
  {
    const P = 'kuehlung', kx = -7.3, wx = -7.75, zk = -11.6; // kalt / warm
    for (const [y, x] of [[0.74, kx], [1.08, wx]]) flansch(P, [1.42, y, 0], 'x', 0.09);
    leitung(P, [[kx, 0.74, zk], [kx, 0.74, 0], [1.45, 0.74, 0]], 0.09, WASSER, { tempo: 0.8 }); leitung(P, [[1.45, 1.08, 0], [wx, 1.08, 0], [wx, 1.08, zk]], 0.09, WARM, { tempo: 0.8 });
    ventil(P, [kx, 0.74, -10.2], 'z', 0.09); ventil(P, [wx, 1.08, -10.7], 'z', 0.09);
    // Pumpen im warmen Strang, danach hinauf auf den Rückkühler; kalt an der Nordseite zurück
    kasten(P, 'beton', -8.6, -6.6, 0.08, 0.3, -12.9, -11.2); stab(P, 'blau', [wx, 0.86, -12.05], [wx, 0.86, -11.6], 0.3); stab(P, 'grau', [wx, 0.86, -12.7], [wx, 0.86, -12.05], 0.2); 
    leitung(P, [[wx, 1.1, -11.85], [wx, 3.35, -11.85], [wx, 3.35, -14.3], [9.2, 3.35, -14.3]], 0.09, WARM, { tempo: 0.8 }); leitung(P, [[9.2, 3.35, -19.7], [-9.3, 3.35, -19.7], [-9.3, 3.35, -13.6], [-9.3, 0.74, -13.6], [kx, 0.74, -13.6], [kx, 0.74, zk]], 0.09, WASSER, { tempo: 0.8 });
    kasten(P, 'hell', -6.5, 9.5, 3.55, 4.55, -19.5, -14.5); for (const z of [-19.53, -14.5]) for (let k = 0; k < 40; k++) kasten(P, 'dunkel', -6.35 + k * 0.4, -6.18 + k * 0.4, 3.65, 4.45, z, z + 0.03); for (const x of [-6.4, -1.2, 4, 9.2]) for (const z of [-19.3, -14.8]) kasten(P, 'stahl', x, x + 0.16, 0.08, 3.55, z, z + 0.16);
    for (const x of [-5.2, -2.2, 0.8, 3.8, 6.8]) { for (const [z, z2] of [[-14.3, -14.6], [-19.7, -19.4]]) stab(P, 'edel', [x + 0.6, 3.35, z], [x + 0.6, 3.9, z2], 0.05); }
    for (let i = 0; i < 5; i++) for (const z of [-18.2, -15.8]) { const x = -4.9 + i * 3.2, ring = new T.Mesh(new T.CylinderGeometry(1.02, 1.08, 0.4, 32, 1, true), new T.MeshStandardMaterial({ color: 0x8c949a, roughness: 0.5, metalness: 0.4, side: T.DoubleSide })); add(ring, x, 4.74, z); c.reg(ring, P); const f = new T.Group(); add(f, x, 4.72, z); for (let k = 0; k < 5; k++) { const b = new T.Mesh(new T.BoxGeometry(0.86, 0.03, 0.26), mat(P, 'schwarz')); b.position.set(Math.cos(k * TAU / 5) * 0.5, 0, -Math.sin(k * TAU / 5) * 0.5); b.rotation.set(0, k * TAU / 5, 0); b.rotateX(0.45); f.add(b); } stab(P, 'dunkel', [x, 4.6, z], [x, 4.85, z], 0.13); luefter.push(f); }
  }

  /* ---------- Wasserstoff: Abscheider, Puffer, Verdichter, Reinigung, Pipeline ---------- */
  const kolben = [];
  {
    const P = 'h2'; kessel(P, 0, 10.6, 0.6, 3.4, 0, 0.46, hk(P, 0x868f96));
    stab(P, 'edel', [10.6, 2.78, 0], [10.6, 2.96, 0], 0.42, I); stab(P, 'grau', [10.6, 2.76, 0], [10.6, 2.78, 0], 0.435, I); { const w = new T.Mesh(new T.CylinderGeometry(0.435, 0.435, 0.42, 32), new T.MeshStandardMaterial({ color: 0x2f7fd6, transparent: true, opacity: 0.55, roughness: 0.15, depthWrite: false })); add(w, 10.6, 1.02, 0); w.userData.noShadow = true; c.reg(w, P); innenTeile.push(w); } // Tropfenabscheider und Wasservorlage
    for (const y of [0.95, 1.75]) stab(P, 'edel', [11.04, y, 0], [11.2, y, 0], 0.018); stab(P, 'weiss', [11.2, 0.9, 0], [11.2, 1.8, 0], 0.028); for (const s of [-1, 1]) ventil(P, [10.6, 2.1, s * 1.5], 'z', 0.085); // Füllstandsanzeige, Absperrung je Reihe
    const HL = -3.6; // Achse der Wasserstoffstrecke
    leitung(P, [[10.6, 3.38, 0], [10.6, 4.6, 0], [17.4, 4.6, 0], [17.4, 4.6, HL], [27.6, 4.6, HL]], 0.085, H2, { tempo: 1.1 });
    for (const x of [19.6, 22.6, 25.6]) { kessel(P, 'weiss', x, 0.8, 7.2, -7.2, 1.05); kasten(P, 'beton', x - 1.2, x + 1.2, 0.08, 0.2, -8.4, -6); leitung(P, [[x, 4.6, HL], [x, 4.6, -6.17]], 0.07, H2, { tempo: 0.4 }); ventil(P, [x, 4.6, -5], 'z', 0.07);
      for (const e of [-0.2, 0.2]) { stab(P, 'stahl', [x + e, 0.2, -5.98], [x + e, 7, -5.98], 0.02); for (const y of [1.6, 3.6, 6.4]) stab(P, 'stahl', [x + e, y, -6.17], [x + e, y, -5.98], 0.016); } for (let y = 0.5; y < 4.2; y += 0.3) stab(P, 'stahl', [x - 0.2, y, -5.98], [x + 0.2, y, -5.98], 0.012); for (let y = 5; y < 7; y += 0.3) stab(P, 'stahl', [x - 0.2, y, -5.98], [x + 0.2, y, -5.98], 0.012);
      stab(P, 'edel', [x, 7.18, -7.2], [x, 7.5, -7.2], 0.05); stab(P, 'gelb', [x, 7.5, -7.2], [x, 7.75, -7.2], 0.07); }
    for (const x of [18.4, 24.1]) { kasten(P, 'stahl', x - 0.06, x + 0.06, 0.08, 4.4, HL - 0.06, HL + 0.06); kasten(P, 'stahl', x - 0.2, x + 0.2, 4.4, 4.5, HL - 0.15, HL + 0.15); }
    // Verdichter: Boxermaschine mit vier Zylindern, Motor, zwei Zwischenkühler
    const V = 'verdichter', cz = -6.2, cy = 1.15; kasten(V, 'beton', 28.8, 36, 0.08, 0.3, -9, -3.4); kasten(V, 0, 29, 35.8, 0.3, 3.3, -8.8, HL, hk(V, 0xe1e5e6)); kasten(V, 0, 28.9, 35.9, 3.3, 3.45, -8.9, HL + 0.1, hk(V, 0x3d6f9e)); for (const x of [30, 31.2, 32.4]) kasten(V, 0, x, x + 0.9, 1.7, 2.7, HL + 0.01, HL + 0.05, hk(V, 0x3b4147));
    leitung(P, [[27.6, 4.6, HL], [30.2, 4.6, HL], [30.2, 4.6, -4.95], [30.2, 1.43, -4.95]], 0.085, H2, { tempo: 1.1 });
    kasten(V, 'dunkel', 29.7, 32.6, 0.3, 0.7, cz - 0.7, cz + 0.7, I); kasten(V, 'blau', 29.8, 32.5, 0.7, 1.55, cz - 0.45, cz + 0.45, I); stab(V, 'grau', [33.1, cy, cz], [34.9, cy, cz], 0.55, I); stab(V, 'stahl', [32.5, cy, cz], [33.1, cy, cz], 0.1, I); kasten(V, 'dunkel', 33.2, 34.8, 0.3, 0.65, cz - 0.45, cz + 0.45, I);
    [[30.2, 1, 0.3], [30.2, -1, 0.3], [31.9, 1, 0.22], [31.9, -1, 0.16]].forEach(([x, s, r], k) => { stab(V, 'stahl', [x, cy, cz + s * 0.95], [x, cy, cz + s * 1.65], r, I); const st = new T.Mesh(duenn, mat(V, 'edel')); st.scale.set(0.05, 0.62, 0.05); st.rotation.x = Math.PI / 2; add(st, x, cy, cz + s * 0.72); c.reg(st, V); innenTeile.push(st); kolben.push([st, s, k > 1 ? Math.PI / 2 : 0]); });
    for (const [x, y] of [[30.6, 2.35], [30.6, 2.85], [32.6, 1.85]]) stab(V, 'grau', [x, y, cz - 1.9], [34.6, y, cz - 1.9], 0.18, I); for (const x of [33, 34.2]) kasten(V, 'dunkel', x - 0.05, x + 0.05, 0.3, 3.1, cz - 2.2, cz - 2.12, I);
    // Gasweg: Stufe 1 (zwei Zylinder) – Kühler – Stufe 2 – Kühler – Stufe 3 – Kühler. Ansaugen innen, Auslass außen am Zylinder
    const s1 = -4.95, s2 = -7.45, d1 = -4.7, d2 = -7.72, kz = cz - 1.9, vr = (w, r = 0.05) => leitung(V, w, r, H2, { tempo: 0.7, je: 1 });
    leitung(V, [[30.2, 2.1, s1], [30.2, 2.1, s2], [30.2, 1.43, s2]], 0.07, H2, { tempo: 0.8, je: 1 });
    vr([[30.2, 1.43, d1], [30.2, 1.8, d1], [29.5, 1.8, d1], [29.5, 1.8, d2], [30.2, 1.8, d2]]); vr([[30.2, 1.43, d2], [30.2, 2.35, d2], [30.2, 2.35, kz], [30.6, 2.35, kz]]);
    vr([[34.6, 2.35, kz], [34.95, 2.35, kz], [34.95, 2.35, -7.15], [31.9, 2.35, -7.15], [31.9, 2.35, s1], [31.9, 1.35, s1]]);
    vr([[31.9, 1.35, d1], [31.9, 1.8, d1], [35.2, 1.8, d1], [35.2, 2.85, d1], [35.2, 2.85, kz], [34.6, 2.85, kz]]);
    vr([[30.6, 2.85, kz], [30.3, 2.85, kz], [30.3, 2.85, s2], [31.9, 2.85, s2], [31.9, 1.3, s2]]); vr([[31.9, 1.3, d2], [31.9, 1.85, d2], [31.9, 1.85, kz], [32.6, 1.85, kz]]);
    const RN = 'reinigung', zz = -6.2; vr([[34.6, 1.85, kz], [35.2, 1.85, kz], [35.2, 1.85, zz], [36.6, 1.85, zz]]);
    kasten(RN, 'dunkel', 37.7, 44.8, 0.08, 0.3, -7.4, -4.9); kessel(RN, 'edel', 38.7, 0.6, 3.5, zz, 0.5); leitung(RN, [[36.6, 1.85, zz], [37.5, 1.85, zz], [37.5, 3.85, zz], [38.7, 3.85, zz], [38.7, 3.48, zz]], 0.05, H2, { tempo: 0.7 });
    stab(RN, 'grau', [39.9, 0.75, zz], [41.3, 0.75, zz], 0.2); leitung(RN, [[38.7, 0.62, zz], [38.7, 0.45, zz], [39.5, 0.45, zz], [39.5, 0.75, zz], [39.9, 0.75, zz]], 0.05, H2, { tempo: 0.7 });
    const D1 = 42.2, D2 = 43.9; for (const x of [D1, D2]) kessel(RN, 'weiss', x, 0.6, 4.4, zz, 0.48);
    // Der linke Turm trocknet (Gas von unten nach oben), der rechte wird gerade ausgeheizt und bekommt keinen Hauptstrom
    leitung(RN, [[41.3, 0.75, zz], [41.55, 0.75, zz], [41.55, 0.42, zz], [D1, 0.42, zz], [D1, 0.62, zz]], 0.05, H2, { tempo: 0.7 }); leitung(RN, [[D1, 0.42, zz], [D2, 0.42, zz], [D2, 0.62, zz]], 0.05, null);
    leitung(RN, [[D1, 4.38, zz], [D1, 4.75, zz], [D1, 4.75, HL], [46.4, 4.75, HL], [46.4, 0.95, HL], [48, 0.95, HL]], 0.05, H2, { tempo: 0.7 }); leitung(RN, [[D2, 4.38, zz], [D2, 4.75, zz], [D2, 4.75, HL - 0.05]], 0.05, null);
    for (const x of [D1, D2]) { kasten(RN, 'gelb', x + 0.22, x + 0.42, 0.3, 0.54, zz - 0.1, zz + 0.1); kasten(RN, 'gelb', x - 0.1, x + 0.1, 4.62, 4.88, zz + 0.9, zz + 1.1); }
    const PL = 'pipeline'; leitung(PL, [[48, 0.95, HL], [54.6, 0.95, HL], [54.6, -0.6, HL]], 0.075, H2, { tempo: 0.7, m: mat(PL, 'gelb') }); for (const x of [48.6, 53.6]) kasten(PL, 'beton', x - 0.2, x + 0.2, 0.08, 0.86, HL - 0.2, HL + 0.2);
    stab(PL, 'blau', [49.5, 0.95, HL], [50.1, 0.95, HL], 0.15); kasten(PL, 'dunkel', 49.65, 49.95, 1.1, 1.5, HL - 0.13, HL + 0.13); stab(PL, 'rot', [51.8, 0.95, HL], [52.3, 0.95, HL], 0.17); stab(PL, 'stahl', [52.05, 1.1, HL], [52.05, 1.55, HL], 0.04); kasten(PL, 'rot', 51.8, 52.3, 1.55, 1.85, HL - 0.2, HL + 0.2); for (const x of [48.05, 49.45, 50.15, 51.75, 52.35]) flansch(PL, [x, 0.95, HL], 'x', 0.09);
  }

  /* ---------- Sauerstoff: vom Abscheider zum Verdichter, Reinigung, Leitung ---------- */
  {
    const P = 'sauerstoff', z = 6.4; leitung(P, [[7, 3.52, 0], [7, 5.4, 0], [12.6, 5.4, 0], [12.6, 5.4, z], [19.6, 5.4, z], [19.6, 3.05, z]], 0.13, O2, { tempo: 1 }); kasten(P, 'beton', 18.2, 25.6, 0.08, 0.3, 4.2, 8.6);
    kasten(P, 'weiss', 18.4, 25.4, 0.3, 3, 4.4, 8.4); kasten(P, 'blau', 18.3, 25.5, 3, 3.15, 4.3, 8.5); for (const x of [20.6, 21.9, 23.2]) kasten(P, 'dunkel', x, x + 1, 1.4, 2.5, 8.4, 8.44); kasten(P, 'grau', 18.8, 19.7, 0.35, 2.5, 8.4, 8.44); stab(P, 'grau', [23.8, 3.15, 6.4], [23.8, 3.7, 6.4], 0.5);
    leitung(P, [[25.4, 1.6, z], [27.2, 1.6, z], [27.2, 3.95, z], [28.6, 3.95, z], [28.6, 3.58, z]], 0.09, O2, { tempo: 0.9 }); for (const x of [28.6, 30.8]) kessel(P, 'edel', x, 0.6, 3.6, z, 0.6); leitung(P, [[28.6, 0.62, z], [28.6, 0.36, z], [29.7, 0.36, z], [29.7, 3.95, z], [30.8, 3.95, z], [30.8, 3.58, z]], 0.09, O2, { tempo: 0.9 });
    leitung(P, [[30.8, 0.62, z], [30.8, 0.36, z], [32.4, 0.36, z], [32.4, 0.95, z], [54.6, 0.95, z], [54.6, -0.6, z]], 0.09, O2, { tempo: 0.9 }); for (let x = 34.5; x < 54; x += 4.7) kasten(P, 'beton', x - 0.18, x + 0.18, 0.08, 0.85, z - 0.2, z + 0.2);
  }

  /* ---------- Abblasemaste, Licht, Umland ---------- */
  const lampM = new T.MeshStandardMaterial({ color: 0xf5f1e4, emissive: 0xffe3b0, emissiveIntensity: 0 }), schein = []; lampM.userData.lampMat = true;
  {
    const P = 'sicherheit'; leitung(P, [[14.2, 4.6, 0], [14.2, 4.6, -8.4], [14.2, 13, -8.4]], 0.05, null); leitung(P, [[13.6, 5.4, 6.4], [13.6, 13, 6.4]], 0.07, null); for (const [x, z] of [[14.2, -8.4], [13.6, 6.4]]) stab(P, 'rot', [x, 12.6, z], [x, 13.05, z], 0.09);
    const softT = canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
    for (const [x, z] of [[-38, 11.8], [-20, 11.8], [0, 11.8], [16.5, 11.8], [36, 11.8], [47.5, -14], [27, -14], [-14, -14], [-38, -10]]) { stab('', 'alu', [x, 0.08, z], [x, 5.5, z], 0.05); const k = new T.Mesh(new T.BoxGeometry(0.5, 0.1, 0.25), lampM); k.userData.lamp = true; add(k, x, 5.52, z);
      const f = new T.Mesh(new T.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softT, color: 0xffcf8a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); f.userData.fx = true; f.renderOrder = 3; f.visible = false; add(f, x, 0.16, z); schein.push(f); }
    const f = new T.Mesh(new T.PlaneGeometry(26, 15).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: softT, color: 0xfff0d2, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); f.userData.fx = true; f.renderOrder = 3; f.visible = false; add(f, 1, 0.17, 0); schein.push(f);
    for (const x of [-12, -5, 2, 9]) { const k = new T.Mesh(new T.BoxGeometry(2.4, 0.08, 0.18), lampM); k.userData.lamp = true; add(k, x, 7.3, -8.4); }
    // Büsche am Rand
    const g = new T.IcosahedronGeometry(1, 1), l = []; for (let k = 0; k < 60; k++) { const oben = k < 40, x = oben ? -44 + k * 2.5 + rnd() : -44.5 + rnd() * 1.5, z = oben ? -26.5 + rnd() * 1.6 : -24 + (k - 40) * 1.6; const r = 0.9 + rnd() * 0.9; l.push([x, r * 0.8, z, r, r * (0.9 + rnd() * 0.6), r]); }
    const im = new T.InstancedMesh(g, new T.MeshLambertMaterial({ flatShading: true }), l.length), fa = [0x4d6b35, 0x5b7638, 0x6f7f3c, 0x415f33]; l.forEach(([x, y, z, a, b, d], i) => { im.setMatrixAt(i, new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromAxisAngle(UP, rnd() * 6), V3(a, b, d))); im.setColorAt(i, new T.Color(fa[Math.floor(rnd() * 4)])); }); im.frustumCulled = false; world.add(im);
  }
  leeren();
  for (const o of innenTeile) o.visible = false;

  /* =====================================================================
     LUPE: dunkle Bühne über der Halle. Darin die auseinandergezogene Zelle und der Schnitt mit der Reaktion.
     ===================================================================== */
  const LP = V3(1, 70, 10), lupe = new T.Group(); lupe.position.copy(LP); lupe.visible = false; world.add(lupe);
  const raum = new T.Mesh(new T.SphereGeometry(12, 40, 24), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uA; varying vec3 vP; void main(){ float h = vP.y * .5 + .5; vec3 c = mix(vec3(.030, .036, .050), vec3(.115, .135, .175), smoothstep(.05, .95, h)); gl_FragColor = vec4(c, uA); }' }));
  raum.userData.fx = true; raum.renderOrder = 50; lupe.add(raum);
  const leucht = [], lm = (hex, o = {}) => { const m = new T.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.1, ...o }); m.userData.lampMat = true; m.emissive.set(hex); m.emissiveIntensity = 0.1; leucht.push(m); return m; };
  const schilder = [], mess = document.createElement('canvas').getContext('2d'), SF = 'Geist, system-ui, sans-serif';
  const schild = (text, unter, x, y, z, p, b = 0.05, farbe = '#ffffff') => { mess.font = '600 56px ' + SF; const w = Math.ceil(Math.max(mess.measureText(text).width, unter ? mess.measureText(unter).width * 0.82 : 0) * 1.06 + 56), h = unter ? 150 : 88;
    const t = canvasTex(w, h, (g) => { g.fillStyle = 'rgba(12,14,20,.78)'; g.beginPath(); g.roundRect(0, 0, w, h, 24); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = farbe; g.font = '600 56px ' + SF; g.fillText(text, w / 2, 46, w - 24); if (unter) { g.fillStyle = '#cfcfd8'; g.font = '400 44px ' + SF; g.fillText(unter, w / 2, 106, w - 24); } });
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.scale.set(b * w / 75, b * h / 75, 1); s.position.set(x, y, z); s.renderOrder = 70; s.userData.gr = s.scale.clone(); schilder.push(s); p.add(s); return s; };
  const linie = (a, b, p) => { const l = new T.Line(new T.BufferGeometry().setFromPoints([V3(...a), V3(...b)]), new T.LineBasicMaterial({ color: 0xcfd6e0, transparent: true, opacity: 0.7, depthTest: false })); l.renderOrder = 69; p.add(l); };

  /* ---------- Zelle, auseinandergezogen. Links Anode (Sauerstoff), rechts Kathode (Wasserstoff) ---------- */
  const zelleG = new T.Group(), teile = []; lupe.add(zelleG);
  {
    const q = (g, m, x, y, z, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.renderOrder = 55; p.add(o); return o; }, B = (a, b, d) => new T.BoxGeometry(a, b, d), Q = 1, AK = 0.7; // Q Kantenlänge, AK aktive Fläche
    const titan = lm(0xa3a9ae, { metalness: 0.7, roughness: 0.38 }), rille = lm(0x4c5258, { metalness: 0.5, roughness: 0.5 }), dicht = lm(0x23272c, { roughness: 0.8 });
    const lage = (x) => { const g = new T.Group(); zelleG.add(g); teile.push([g, x]); return g; };
    // Lochbild: vier Durchgänge in den Ecken für Wasser hinein, Sauerstoff mit Wasser heraus und Wasserstoff heraus
    const LO = [[-0.42, -0.2, WASSER], [-0.42, 0.2, WASSER], [0.42, 0.2, 0xa9dcff], [0.42, -0.2, H2]], rahmenG = (d, offen) => { const s = new T.Shape(); s.moveTo(-Q / 2, -Q / 2); s.lineTo(Q / 2, -Q / 2); s.lineTo(Q / 2, Q / 2); s.lineTo(-Q / 2, Q / 2); s.closePath(); for (const [y, z] of LO) { const h = new T.Path(); h.absellipse(-z, y, 0.11, 0.035, 0, TAU); s.holes.push(h); } if (offen) { const h = new T.Path(); h.moveTo(-AK / 2, -AK / 2); h.lineTo(-AK / 2, AK / 2); h.lineTo(AK / 2, AK / 2); h.lineTo(AK / 2, -AK / 2); h.closePath(); s.holes.push(h); } return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -d / 2).rotateY(Math.PI / 2); };
    const platteQ = (x) => { const g = lage(x); q(rahmenG(0.03, false), titan, 0, 0, 0, g); for (let k = 0; k < 17; k++) for (const e of [-1, 1]) q(B(0.002, AK, 0.02), rille, e * 0.016, 0, -0.32 + k * 0.04, g); return g; };
    platteQ(-1.05); platteQ(1.05);
    const korn = canvasTex(256, 256, (g) => { g.fillStyle = '#8d9398'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = 70 + rnd() * 130; g.fillStyle = `rgba(${v},${v + 3},${v + 6},.8)`; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 0, TAU); g.fill(); } }), faser = canvasTex(256, 256, (g) => { g.fillStyle = '#1b1d20'; g.fillRect(0, 0, 256, 256); g.lineWidth = 1.3; for (let i = 0; i < 520; i++) { const v = 45 + rnd() * 75; g.strokeStyle = `rgba(${v},${v},${v + 4},.8)`; const a = rnd() * TAU, x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x - Math.cos(a) * 90, y - Math.sin(a) * 90); g.lineTo(x + Math.cos(a) * 90, y + Math.sin(a) * 90); g.stroke(); } });
    const tm = (t, o) => { const m = lm(0xffffff, o); m.map = t; m.emissiveMap = t; return m; };
    for (const [x, m] of [[-0.58, tm(korn, { roughness: 0.7, metalness: 0.35 })], [0.58, tm(faser, { roughness: 0.9 })]]) { const g = lage(x); q(B(0.02, AK - 0.01, AK - 0.01), m, 0, 0, 0, g); q(rahmenG(0.014, true), dicht, 0, 0, 0, g); }
    { const g = lage(0); q(rahmenG(0.006, true), lm(0xd8b26a, { transparent: true, opacity: 0.45, roughness: 0.3 }), 0, 0, 0, g); q(B(0.006, AK, AK), lm(0xd8b26a, { transparent: true, opacity: 0.8, roughness: 0.3 }), 0, 0, 0, g); q(B(0.004, AK - 0.06, AK - 0.06), lm(0x2b3140, { roughness: 0.85 }), -0.006, 0, 0, g); q(B(0.004, AK - 0.06, AK - 0.06), lm(0x4a4d52, { roughness: 0.85 }), 0.006, 0, 0, g); }
    const S = new T.Group(); zelleG.add(S); zelleG.userData.S = S;
    const zu = (t, u, x, y, ziel, b = 0.068) => { schild(t, u, x, y, 0.5, S, b); linie([x, y - Math.sign(y) * 0.05, 0.5], ziel, S); };
    zu('Bipolarplatte', 'Titan, Kanäle für Wasser', -1.05, -0.74, [-1.05, -0.45, 0.5]); zu('Poröse Titanschicht', 'Wasser hinein, Sauerstoff heraus', -0.78, 0.84, [-0.58, 0.4, 0.5]); zu('Membran', 'beidseitig mit Katalysator', 0, -0.74, [0, -0.45, 0.5]); zu('Kohlenstoffvlies', 'führt Wasserstoff ab', 0.8, 0.84, [0.58, 0.4, 0.5]); zu('Bipolarplatte', 'nächste Zelle beginnt hier', 1.05, -0.74, [1.05, -0.45, 0.5]);
    schild('Anode +', 'Iridium', -0.27, 0.68, 0, S, 0.062); schild('Kathode −', 'Platin', 0.27, 0.68, 0, S, 0.062);
    zelleG.traverse((o) => { o.userData.noShadow = true; });
  }

  /* ---------- Schnitt, 2.500-fach: 1 m im Modell = 0,4 mm. Teilchen als Zeichen, nicht im Maßstab ---------- */
  const schnittG = new T.Group(), RK = {}; lupe.add(schnittG);
  {
    const G = schnittG, Hh = 1.2, Dd = 0.4, W = [0.75, 0.025, 0.45, 0.025, 0.75], K = [-1]; W.forEach((w, i) => K.push(K[i] + w)); const KA = 0.24, PL = 0.12; // KA Kanaltiefe, PL sichtbare Plattendicke
    const q = (g, m, x, y, z, o = 55) => { const e = new T.Mesh(g, m); e.position.set(x, y, z); e.renderOrder = o; G.add(e); return e; }, qq = new T.Quaternion(), e = new T.Euler(), fc = new T.Color();
    const titan = lm(0xa3a9ae, { metalness: 0.7, roughness: 0.38 });
    for (const s of [-1, 1]) q(new T.BoxGeometry(PL, Hh + 0.16, Dd), titan, s * (1 + KA + PL / 2), 0, 0); for (const s of [-1, 1]) q(new T.BoxGeometry(KA, Hh, Dd * 0.4), titan, s * (1 + KA / 2), 0, -Dd * 0.3); // hinter dem Kanal liegt der Steg der Platte an
    const im = (geo, m, n, setze) => { const a = new T.InstancedMesh(geo, m, n); for (let i = 0; i < n; i++) { const [p, s] = setze(i); a.setMatrixAt(i, new T.Matrix4().compose(p, qq.setFromEuler(e), s)); const t = 0.5 + rnd() * 0.5; a.setColorAt(i, fc.setRGB(t, t, t)); } a.frustumCulled = false; a.renderOrder = 55; G.add(a); return a; };
    im(new T.IcosahedronGeometry(1, 1), lm(0xb4babf, { metalness: 0.55, roughness: 0.45 }), 520, () => { const s = 0.032 + rnd() * 0.03; e.set(rnd() * 6, rnd() * 6, 0); return [V3(K[0] + s + rnd() * (W[0] - s * 2), -Hh / 2 + s + rnd() * (Hh - s * 2), -Dd / 2 + rnd() * (Dd - 0.08)), V3(s, s * 0.9, s)]; }); // gesintertes Titan
    im(new T.CylinderGeometry(1, 1, 1, 6), lm(0x5a5f66, { roughness: 0.8 }), 230, () => { const l = 0.3 + rnd() * 0.6, a = rnd() * Math.PI; e.set(a, 0, 0); const zmax = Math.abs(Math.sin(a)) * l / 2, ymax = Math.abs(Math.cos(a)) * l / 2; const L = zmax > Dd / 2 - 0.02 ? (Dd - 0.04) / Math.abs(Math.sin(a)) : l, y2 = Math.abs(Math.cos(a)) * L / 2, z2 = Math.abs(Math.sin(a)) * L / 2; return [V3(K[4] + 0.02 + rnd() * (W[4] - 0.04), (rnd() - 0.5) * (Hh - 2 * y2), (rnd() - 0.5) * Math.max(0, Dd - 0.04 - 2 * z2)), V3(0.011, L, 0.011)]; }); // Kohlenstofffasern, 9 µm dick
    q(new T.BoxGeometry(W[1], Hh, Dd), lm(0x323a4d, { roughness: 0.8 }), K[1] + W[1] / 2, 0, 0); q(new T.BoxGeometry(W[3], Hh, Dd), lm(0x55585e, { roughness: 0.8 }), K[3] + W[3] / 2, 0, 0);
    q(new T.BoxGeometry(W[2], Hh, Dd), lm(0xc89a4c, { transparent: true, opacity: 0.6, roughness: 0.3, depthWrite: false }), K[2] + W[2] / 2, 0, 0, 56);
    q(new T.BoxGeometry(K[1] - K[0] + KA - 0.004, Hh, Dd + 0.03), new T.MeshBasicMaterial({ color: 0x4aa3ff, transparent: true, opacity: 0.13, depthWrite: false }), (K[1] + K[0] - KA) / 2, 0, 0.02, 60); // Wasser füllt Kanal und Poren der Anodenseite
    // Äußerer Stromkreis
    const yo = 0.95, xl = -(1 + KA + PL / 2), xr = -xl, dr = lm(0x7d8894, { metalness: 0.6, roughness: 0.35 }), zw = Dd / 2 + 0.03, PF = [V3(xl, Hh / 2 + 0.02, zw), V3(xl, yo, zw), V3(xr, yo, zw), V3(xr, Hh / 2 + 0.02, zw)]; for (const x of [xl, xr]) q(new T.BoxGeometry(PL, 0.06, 0.05), titan, x, Hh / 2 + 0.03, zw - 0.01); // Drähte vor den Platten, dort laufen auch die Elektronen
    for (let k = 0; k < 3; k++) { const d = PF[k + 1].clone().sub(PF[k]), l = d.length(), o = q(new T.CylinderGeometry(0.016, 0.016, l + (k === 1 ? 0.03 : 0), 12), dr, 0, 0, 0); o.position.copy(PF[k]).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); }
    // Teilchen: Orte mit je einer vollständigen Reaktion: 2 H₂O → O₂ + 4 H⁺ + 4 e⁻, dann 4 H⁺ + 4 e⁻ → 2 H₂
    const N = 6, ku = new T.SphereGeometry(1, 16, 12), mk = (n, hex) => { const a = new T.InstancedMesh(ku, new T.MeshBasicMaterial({ color: hex, toneMapped: false }), n); a.frustumCulled = false; a.renderOrder = 64; G.add(a); return a; };
    Object.assign(RK, { N, K, KA, yo, xl, xr, Hh, Z: Dd / 2 + 0.06, sauer: mk(N * 4, 0xffffff), wasserst: mk(N * 8 + N * 4 + N * 4, H2), wO: mk(N * 2, WASSER), wH: mk(N * 4, 0x9fd0ff), el: mk(N * 4, DC), ort: Array.from({ length: N }, (_, i) => ({ y: -0.46 + i * 0.184, t: (i * 0.382) % 1 })) });
    schild('Gleichrichter', 'schiebt die Elektronen an', 0, yo, zw, G, 0.066); schild('Anode +', '', -1.24, -0.74, 0.27, G, 0.066); schild('Kathode −', '', 1.24, -0.74, 0.27, G, 0.066);
    schild('Elektronen e⁻', '', -0.82, yo - 0.13, 0.05, G, 0.06, '#5ee6b0'); schild('Wasser hinein, Sauerstoff heraus', '', -0.85, -0.97, 0.3, G, 0.058, '#a9dcff'); schild('Wasserstoff heraus', '', 0.95, -0.97, 0.3, G, 0.058, '#ff8fb2'); schild('Protonen H⁺', '', 0, 0.7, 0.3, G, 0.058, '#ff8fb2');
    [['Titan, porös', '300 µm', -0.62], ['Membran', '180 µm', 0], ['Kohlenstoffvlies', '300 µm', 0.62]].forEach(([a, b, x]) => schild(a, b, x, -0.76, 0.27, G, 0.062));
    schnittG.traverse((o) => { o.userData.noShadow = true; });
  }
  const m0 = new T.Matrix4(), v0 = V3(0, 0, 0), v1 = V3(0, 0, 0), setze = (im, i, x, y, z, r) => im.setMatrixAt(i, m0.compose(v0.set(x, y, z), q0, v1.set(r, r, r)));
  const glatt = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, misch = (a, b, k) => a + (b - a) * k;
  function reaktion() {
    const { N, K, KA, yo, xl, xr, Hh, Z: z, sauer, wasserst, wO, wH, el, ort } = RK, xA = K[1] - 0.03, xC = K[4] + 0.03, kan = 1 + KA / 2, R = 0.024, r = 0.014;
    for (let i = 0; i < N; i++) {
      const { y, t } = ort[i];
      // 0 bis 0,3: zwei Wassermoleküle kommen von unten im Kanal und durch das Titan zum Katalysator
      for (let a = 0; a < 2; a++) { const k = glatt(0.08, 0.28, t), ho = glatt(0, 0.09, t), x = misch(-kan, xA, k), yy = misch(-Hh / 2 - 0.1, y + (a - 0.5) * 0.09, ho), g = t < 0.29 ? Math.min(1, t * 25) : 0; setze(wO, i * 2 + a, x, yy, z, R * g || 1e-4); for (const s of [-1, 1]) setze(wH, i * 4 + a * 2 + (s + 1) / 2, x + s * 0.024, yy - 0.018, z + 0.006, r * g || 1e-4); }
      // ab 0,3: ein Sauerstoffmolekül perlt zurück und im Kanal nach oben
      for (const s of [0, 1]) { const g = t > 0.29 ? Math.min(1, (t - 0.29) * 25, (1 - t) * 25) : 0, x = misch(xA, -kan, glatt(0.3, 0.6, t)), yy = misch(y, Hh / 2 + 0.12, glatt(0.6, 0.98, t)); setze(sauer, i * 4 + s, x + (s - 0.5) * 0.036, yy, z, R * g || 1e-4); setze(sauer, i * 4 + 2 + s, 0, 0, 0, 1e-4); }
      // vier Protonen durch die Membran, vier Elektronen außen herum; beide sind bei 0,66 an der Kathode
      for (let a = 0; a < 4; a++) { const dy = (a - 1.5) * 0.034, k = glatt(0.3, 0.64, t), g = t > 0.29 && t < 0.66 ? 1 : 0; setze(wasserst, i * 4 + a, misch(xA, xC, k), y + dy, z, r * g || 1e-4);
        const u = Math.min(1, Math.max(0, (t - 0.3 - a * 0.008) / 0.33)), weg = [[xA, y], [xl, y], [xl, yo], [xr, yo], [xr, y], [xC, y]]; let l = 0; const len = weg.slice(1).map((p, q) => Math.hypot(p[0] - weg[q][0], p[1] - weg[q][1])); for (const q of len) l += q; l *= u; let q = 0; while (q < 4 && l > len[q]) { l -= len[q]; q++; } const f = Math.min(1, l / len[q]); setze(el, i * 4 + a, misch(weg[q][0], weg[q + 1][0], f), misch(weg[q][1], weg[q + 1][1], f), z, 0.015 * g || 1e-4); }
      // ab 0,66: zwei Wasserstoffmoleküle durch das Vlies in den Kanal und hinaus
      for (let a = 0; a < 2; a++) for (const s of [0, 1]) { const g = t > 0.655 ? Math.min(1, (t - 0.655) * 25, (1 - t) * 25) : 0, x = misch(xC, kan, glatt(0.66, 0.85, t)), yy = misch(y + (a - 0.5) * 0.07, Hh / 2 + 0.12, glatt(0.85, 0.99, t)); setze(wasserst, N * 4 + i * 4 + a * 2 + s, x + (s - 0.5) * 0.024, yy, z, 0.017 * g || 1e-4); }
    }
    for (let i = N * 8; i < wasserst.count; i++) setze(wasserst, i, 0, 0, 0, 1e-4);
    for (const a of [sauer, wasserst, wO, wH, el]) a.instanceMatrix.needsUpdate = true;
  }
  reaktion();

  /* ---------- Anzeige über dem Gleichrichter: Drehstrom hinein, wellige Gleichspannung heraus ---------- */
  const anzeige = (() => {
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 290; const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.scale.set(3.6, 3.6 * 290 / 768, 1); s.position.set(-12.1, 5.3, SZ + 0.2); s.renderOrder = 80; s.visible = false; world.add(s);
    const FA = ['#ff5a4a', '#f2c230', '#4aa8ff'];
    const male = (ph, b) => { const q = cv.getContext('2d'), al = b.alpha * Math.PI / 180, an = b.n > 0, SP = Math.SQRT2 * REIHE.u2, yv = (u) => 196 - u / SP * 62; q.clearRect(0, 0, 768, 290); q.fillStyle = 'rgba(12,14,20,.84)'; q.beginPath(); q.roundRect(0, 0, 768, 290, 26); q.fill();
      q.textAlign = 'center'; q.font = '600 26px ' + SF; q.fillStyle = '#fff'; q.fillText('Drehstrom hinein', 192, 38); q.fillText('Gleichspannung heraus', 576, 38); q.font = '500 19px ' + SF; q.fillStyle = '#c9ccd6'; q.fillText('drei Phasen, je 120° versetzt', 192, 66); q.fillText('6 Wellen je Netzperiode', 576, 66);
      q.strokeStyle = 'rgba(255,255,255,.25)'; q.lineWidth = 1; q.beginPath(); q.moveTo(28, 164); q.lineTo(356, 164); q.moveTo(412, 196); q.lineTo(740, 196); q.stroke();
      FA.forEach((f, k) => { q.lineWidth = 4; q.strokeStyle = f; q.beginPath(); for (let x = 0; x <= 328; x += 3) { const y = 164 - 52 * Math.sin((x / 328 * 2 - ph) * TAU - k * TAU / 3); x ? q.lineTo(28 + x, y) : q.moveTo(28, y); } q.stroke(); });
      if (an) { const m = b.Ud; q.setLineDash([8, 8]); q.lineWidth = 2; q.strokeStyle = 'rgba(255,255,255,.7)'; q.beginPath(); q.moveTo(412, yv(m)); q.lineTo(740, yv(m)); q.stroke(); q.setLineDash([]); q.lineWidth = 4; q.strokeStyle = '#5ee6b0'; q.beginPath(); for (let x = 0; x <= 328; x++) { const w = (((x / 328 * 2 - ph) * TAU - al) % (TAU / 6) + TAU / 6) % (TAU / 6), y = yv(SP * Math.cos(w - TAU / 12 + al)); x ? q.lineTo(412 + x, y) : q.moveTo(412, y); } q.stroke(); }
      q.font = '600 21px ' + SF; q.fillStyle = an ? '#5ee6b0' : '#cfcfd8'; q.fillText(an ? `Mittelwert ${(Math.round(b.Ud / 10) * 10).toLocaleString('de-DE')} V, Zündwinkel ${Math.round(b.alpha)}°` : 'Anlage steht bereit, Thyristoren gesperrt', 384, 268); t.needsUpdate = true; };
    return { s, male, ph: 0, alt: '' };
  })();

  /* ---------- Schilder ---------- */
  const SCHILDER = [
    ['stack', 'Endplatte', 'hält das Zellpaket unter Druck', [SX(6) + 0.27, SY + 0.46, SZ + 0.3], 0, [120, -60]], ['stack', 'Zellen', 'im Modell 50 je Stack', [SX(6), SY, SZ + 0.4], 0, [-40, 130]], ['stack', 'Zellüberwachung', 'misst jede Spannung', [SX(7), SY - 0.08, SZ + 0.45], 0, [130, 90]], ['stack', 'Reihenschaltung', 'Minus an Plus des nächsten', [SX(5) + 0.6, SY + 0.06, SZ], 0, [-150, -70]],
    ['array', 'Sauerstoffabscheider', 'Gas oben, Wasser unten', [-2, 3.5, 0], 0, [-60, -50]], ['array', 'Steigrohr', 'Wasser mit Sauerstoffblasen', [SX(4) - 0.12, 2.4, SZ - 0.2], 0, [-150, 40]], ['array', 'Fallrohr', 'gasfreies Wasser sinkt', [6.2, 1.8, 0], 0, [150, -60]], ['array', 'Wärmetauscher', 'kühlt das Wasser', [4.4, 0.9, 0.34], 0, [90, 150]],
    ['wasser', 'Umkehrosmose', '', [-4.7, 2, -7.05], 0, [-60, -40]], ['wasser', 'Ionenaustauscher', '', [-0.6, 2.2, -7.1], 0, [0, -60]], ['wasser', 'Reinstwassertank', '', [2.6, 3.5, -7.3], 0, [70, -40]], ['wasser', 'Speisepumpe', '', [4.8, 0.95, -7.2], 0, [90, 60]],
    ['kuehlung', 'Warm zum Rückkühler', '', [-1, 3.45, -14.25], 0, [-30, 110]], ['kuehlung', 'Kalt zurück', '', [-9.3, 2.2, -13.6], 0, [-90, 40]], ['kuehlung', 'Ventilatoren', 'saugen Außenluft durch', [4.7, 4.9, -15.8], 0, [40, -60]],
    ['msv', 'Schaltanlage', 'Leistungsschalter je Abgang', [-30.6, 2.7, 0], 0, [60, -90]], ['msv', 'Kabel zum Trafo', 'ein Kabel je Phase', [-25, 0.25, 0.64], 0, [80, 80]], ['msv', 'Kondensatoren', '', [-32.8, 2.1, 10.4], 0, [-90, 80]], ['msv', 'Luftspule', 'eine je Phase', [-29.4, 2.05, 10.4], 0, [70, 80]],
    ['trafo', 'Mittelspannung', 'drei Phasen', [TX - 1.4, 4.02, 0], 0, [-120, -40]], ['trafo', 'Schienen zum Gleichrichter', '2 × 3 Phasen', [-17.4, TY, 1.6], 0, [70, -60]], ['trafo', 'Wicklungen', 'außen Mittelspannung, innen Stern und Dreieck', [TX - 0.3, 1.7, 2.1], 0, [-30, 150]],
    ['gleichrichter', 'Drehstrom L1, L2, L3', '', [XK(1), TY, SZ + 0.2], 0, [-150, -20]], ['gleichrichter', 'Pluspol', 'zum ersten Stack', [-9.6, SY, SZ], 0, [130, -50]], ['gleichrichter', 'Minuspol', 'kommt vom letzten Stack', [-9.6, 0.72, RZ], 0, [130, 70]], ['gleichrichter', 'Thyristoren', 'zwei je Phase', [XK(1), 1.7, SZ + 0.1], 0, [-110, 90]],
    ['h2', 'Abscheider', 'Tropfen fallen aus', [10.6, 3.3, 0], 0, [-110, -40]], ['h2', 'Niederdruckpuffer', '', [22.6, 7.1, -7.2], 0, [40, -30]], ['h2', 'Sammelleitung', 'eine je Stackreihe', [9.4, 2.1, SZ + 0.15], 0, [-60, 120]],
    ['verdichter', 'Zylinder', 'drei Druckstufen auf vier Zylinder', [30.2, 1.4, -4.8], 0, [-70, 130]], ['verdichter', 'Elektromotor', '', [34, 1.7, -6.2], 0, [90, -50]], ['verdichter', 'Zwischenkühler', '', [33.4, 2.95, -8.1], 0, [20, -70]],
    ['reinigung', 'DeOxo', 'entfernt Sauerstoff', [38.7, 3.4, -6.2], 0, [-100, -30]], ['reinigung', 'Trockner in Betrieb', '', [42.2, 3.2, -5.72], 0, [-130, 90]], ['reinigung', 'Trockner in Regeneration', '', [43.9, 3.2, -5.72], 0, [130, 70]],
    ['pipeline', 'Messung', '', [49.8, 1.5, -3.6], 0, [-50, -50]], ['pipeline', 'Absperrhahn', '', [52.05, 1.85, -3.6], 0, [60, -50]],
    ['sauerstoff', 'Verdichter', 'auf 4 bar', [22, 3.15, 6.4], 0, [-60, -50]], ['sauerstoff', 'Feinreinigung', '', [29.7, 3.9, 6.4], 0, [50, -50]],
    ['sicherheit', 'Abblasemast Wasserstoff', '', [14.2, 13, -8.4], 0, [40, -10]], ['sicherheit', 'Abblasemast Sauerstoff', '', [13.6, 13, 6.4], 0, [-60, -10]], ['sicherheit', 'Dachlüfter', '', [1.5, 9.4, 0], 0, [-60, -60]],
  ];

  /* ---------- Zustand und Animation ---------- */
  let st = elektrolyse(85), wahl = null, zeig = null, sicht = 0, auf = 0, nacht = 0, kw = 0, lauf = { 0: 1, 1: 1, '-1': 1 }, offen = 0;
  const seite = () => { const e = renderer.domElement, a = e.clientWidth / Math.max(1, e.clientHeight); return Math.max(1, 1.45 / a); };
  const heim = V3(9, 0.5, -1);
  const v = (cc, dir, d) => ({ c: () => V3(...cc), dir, get d() { return d * Math.min(1.7, seite()); } });

  return {
    keepColors: true,
    HOME: { t: heim, get p() { return heim.clone().add(V3(35, 34.5, 59).multiplyScalar(Math.min(1.9, seite()))); } }, maxDist: 420, minDist: 0.8, near: 0.15, shadowMax: 90,
    // Chemiestandort am Nordrand des Ruhrgebiets: Hallen, Siedlungen, Kanal. Frei gestaltet
    umgebung: { feld: [-46, -28, 58, 26], seed: 57, mond: [0.5, 0.2, -0.85], platten: [platte], fluss: { n: [0.1, -0.995], ab: 420, breit: 55 },
      wege: [{ b: 7, p: [[58, 16], [120, 16], [180, 60], [200, 400], [260, 2600]] }, { b: 9, p: [[-2600, 260], [-300, 210], [190, 220], [900, 160], [2700, 260]] }],
      haine: [[-160, -120, 60, 30], [-260, 90, 50, 60], [330, -90, 70, 50], [60, 340, 140, 50], [-480, 420, 150, 70], [560, 420, 140, 80], [-900, -300, 240, 110], [1200, -260, 260, 120]],
      hallen: [[100, -40, 52, 11, 30, 0xb9c0c4], [104, 62, 44, 9, 26, 0x8a9aa6], [-96, -30, 40, 12, 44, 0xc4b9a8], [-104, 60, 56, 8, 26, 0xaeb6ba], [10, -96, 70, 13, 32, 0x9fa9ae], [190, -60, 46, 15, 60, 0xb4aca0], [-190, 10, 50, 10, 50, 0xc2c8cb]],
      orte: [[-560, 520, 260, 110], [620, 640, 260, 110], [900, -520, 240, 90], [-1100, 200, 260, 100]] },
    VIEW: {
      zelle: { c: () => LP.clone().add(V3(0.02, -0.1, 0)), get dir() { return seite() > 1.4 ? [-0.55, 0.32, 1] : [-0.5, 0.26, 1]; }, get d() { return 4.35 * seite(); } }, schichten: { c: () => LP.clone().add(V3(0, 0, 0)), dir: [0.05, 0.08, 1], get d() { return 4.15 * seite(); } },
      stack: v([SX(6), 1.5, SZ], [0.55, 0.42, 1], 4.6), array: v([0.8, 1.7, 0], [0.42, 0.55, 1], 17), wasser: v([-0.4, 1.8, -7.3], [0.12, 0.5, 1], 12), kuehlung: v([-0.5, 2.8, -15], [-0.62, 0.62, -0.75], 27), msv: v([-30.8, 1.8, 3.6], [0.85, 0.7, 1], 19), trafo: v([-19.6, 2.2, 0], [-0.62, 0.5, 1], 12.5), gleichrichter: v([-11.6, 3.0, SZ], [0.42, 0.42, 1], 12),
      h2: v([17.5, 3.2, -2.4], [0.3, 0.5, 1], 26), verdichter: v([32.4, 1.8, -6], [0.35, 0.62, 1], 12), reinigung: v([41.4, 2.4, -5.6], [0.25, 0.28, 1], 13), pipeline: v([51, 0.9, -3.6], [0.35, 0.42, 1], 9.5), sauerstoff: v([25, 2.4, 5.6], [0.4, 0.5, 1], 24), sicherheit: v([5, 7.6, 0], [0.55, 0.42, 1], 44),
    },
    anchor: { zelle: V3(SX(2), SY + 0.1, SZ + 0.42), schichten: V3(SX(3), SY - 0.15, SZ + 0.42), stack: V3(SX(6), SY + 0.5, SZ), array: V3(-1, 3.6, 0), wasser: V3(0, 2.6, -7.3), kuehlung: V3(1.5, 5.1, -17), msv: V3(-30.6, 4, 0), trafo: V3(TX, 4.85, 0), gleichrichter: V3(-12, 2.8, SZ), h2: V3(22.6, 7.5, -7.2), verdichter: V3(32.4, 3.8, -6.2), reinigung: V3(41.4, 4.9, -6.2), pipeline: V3(52, 2, -3.6), sauerstoff: V3(22, 3.6, 6.4), sicherheit: V3(13.6, 13.3, 6.4) },
    DOTR: { zelle: 22, schichten: 22, wasser: 60 },
    innenblick: { ab: 40, c: () => V3(0, 1.8, 0), dir: [0.45, 0.62, 1], d: 30 },
    solo: () => sicht > 0.4, schilder: SCHILDER,
    set(b) { st = b; },
    night(n) { nacht = n; lampM.emissiveIntensity = 3.5 * n; for (const m of leucht) m.emissiveIntensity = 0.1 + 0.55 * n; for (const f of schein) { f.visible = n > 0.01; f.material.opacity = 0.42 * n; } },
    xray(camera, sel, INNER) { wahl = sel; const d = camera.position.distanceTo(LP); raum.material.uniforms.uA.value = sicht * Math.max(0, Math.min(1, (12 * seite() - d) / 2)); raum.scale.setScalar(seite()); return sel && INNER.has(sel) ? 1 : 0; },
    schnitt(x) { offen = x; for (const o of vorn) { const m = o.material; m.opacity = (o.userData.fenster ? 0.28 : 1) * (1 - x); o.visible = x < 0.98; } for (const o of innenTeile) o.visible = x > 0.02; },
    tick(dt) {
      const soll = { 0: st.n ? 0.35 + 0.65 * st.last : 0, 1: st.n ? st.I / 7.6 : 0, '-1': st.n > 1 ? st.I / 7.6 : 0 }; for (const k in soll) lauf[k] += (soll[k] - lauf[k]) * Math.min(1, dt * 3);
      for (const [u, tempo, r] of FL) { const a = lauf[r]; if (c.MOTION) u.uPh.value += dt * tempo * a; u.uA.value = Math.min(1, a * 4) * (0.8 + 0.2 * nacht); }
      if (c.MOTION) { for (const f of luefter) f.rotation.y += dt * 7 * lauf[0]; kw += dt * 7 * lauf[0]; } for (const [o, s, p] of kolben) o.position.z = -6.2 + s * (0.72 + 0.07 * s * Math.sin(kw + p) * s);
      anzeige.s.visible = wahl === 'gleichrichter'; if (anzeige.s.visible) { const k = st.n + '|' + st.alpha.toFixed(1); if (c.MOTION || k !== anzeige.alt) { if (c.MOTION) anzeige.ph += dt * 0.25; anzeige.alt = k; anzeige.male(anzeige.ph, st); } }
      const ziel = wahl === 'zelle' || wahl === 'schichten' ? 1 : 0; if (ziel) { if (zeig !== wahl) { zeig = wahl; auf = 0; } const f = Math.min(1.5, seite()); for (const q of schilder) q.scale.copy(q.userData.gr).multiplyScalar(f); }
      sicht += (ziel - sicht) * Math.min(1, dt * (ziel ? 3 : 7)); if (!ziel && sicht < 0.02) sicht = 0; lupe.visible = sicht > 0; if (!lupe.visible) { auf = 0; return; }
      zelleG.visible = zeig === 'zelle'; schnittG.visible = zeig === 'schichten'; for (const g of [zelleG, schnittG]) g.scale.setScalar(Math.max(0.001, sicht));
      if (zelleG.visible) { auf = Math.min(1, auf + dt * (c.MOTION ? 0.55 : 60) * (sicht > 0.8 ? 1 : 0)); const k = auf * auf * (3 - 2 * auf); for (const [g, x] of teile) g.position.x = x * (0.04 + 0.96 * k); zelleG.userData.S.visible = auf > 0.96; return; }
      if (c.MOTION) { const l = st.n ? st.j / 2.55 : 0; for (const o of RK.ort) o.t = (o.t + dt * 0.13 * l) % 1; reaktion(); }
    },
  };
}
