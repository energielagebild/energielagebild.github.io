/* Bauteile für den GuD-Block Lausward (modelGas in kraftwerk.js): Luftansaugung und aufgeschnittener Generator.
   k = Helfer aus modelGas: { T, M, world, mesh, reg, span, at, cylAB, alongX, P, V3, SY, MH, dk, vorn, rotor }.
   Gruppen: west = Westseite der Ansaugung (weg, sobald das Ansaughaus gewählt ist), zu = vordere obere Hälfte des Generators (weg im Skelett-Modus) */

/* Netze gleicher Art zu einem zusammenfassen (nur Position, Normale, uv) */
export function vereint(T, geos) {
  const pos = [], nor = [], uv = [], idx = []; let o = 0;
  for (const g of geos) {
    const n = g.attributes.position.count, p = g.attributes.position.array, q = g.attributes.normal.array, u = g.attributes.uv ? g.attributes.uv.array : new Float32Array(n * 2);
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(q[i]); } for (let i = 0; i < n * 2; i++) uv.push(u[i]);
    if (g.index) for (const i of g.index.array) idx.push(i + o); else for (let i = 0; i < n; i++) idx.push(i + o);
    o += n; g.dispose();
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

/* ---------- Ansaugung ----------
   Vorbild: Luftbilder der Rückseite und Hallenfotos von Lausward, dazu die Siemens-Schnittzeichnung des Blocks:
   Filterhaus auf dem Sockelbau – breiter Schalldämpferkasten durch die Hallenwand – Übergang, der schmaler wird und sich absenkt –
   flaches, oben gewölbtes Ansauggehäuse zwischen Generator und Gasturbine – Einlauftrichter vor dem Verdichter. Maße nach den Fotos geschätzt. */
export function ansaugung(k) {
  const { T, M, world, mesh, reg, at, P, SY, MH, dk, vorn, alongX } = k, A = 'ansaug';
  const west = new T.Group(); world.add(west);
  const creme = M.cab(); creme.color.set(0xe3decb); creme.roughness = 0.4; creme.side = T.DoubleSide;
  const kant = M.cab(); kant.color.set(0xbdb7a2); const haus = M.cab(); haus.color.set(0xd9d8d0); haus.side = T.DoubleSide;
  const innen = M.cab(); innen.color.set(0x9aa1a8);
  // viele gleiche Quader in einem Netz: Liste [x0, x1, y0, y1, z0, z1]
  const viele = (mat, L, parent = world) => { const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat, L.length), m = new T.Matrix4(), q = new T.Quaternion();
    L.forEach(([a, b, c, d, e, f], i) => im.setMatrixAt(i, m.compose(new T.Vector3((a + b) / 2, (c + d) / 2, (e + f) / 2), q, new T.Vector3(b - a, d - c, f - e)))); parent.add(reg(im, A)); return im; };
  const flaeche = (p, mat, parent = world) => { // ebenes Blech aus vier Punkten
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
    const m = mesh(g, mat, A); parent.add(m); return m; };

  /* Filterhaus: Kasten mit Walmdach, außen fünf Reihen Wetterschutzhauben, die Luft strömt von unten hinein */
  const FZ0 = -MH.z - 9.2, FZ1 = -MH.z - 0.5, FX0 = -14.5, FX1 = 2.5, FY0 = 12.12, FY1 = 21.6;
  const KX0 = -10.9, KX1 = -3.9, KY0 = 12.7, KY1 = 18.3; // Schalldämpferkasten
  const wd = M.cab(); wd.color.set(0x5f656d);
  viele(wd, [[FX0, FX1, FY0, FY0 + 0.25, FZ0, FZ1], [FX0 + 0.2, FX1 - 0.2, FY1 - 0.2, FY1 - 0.02, FZ0 + 0.2, FZ1 - 0.2],
    [FX0, FX1, FY0 + 0.25, KY0, FZ1 - 0.2, FZ1], [FX0, FX1, KY1, FY1 - 0.2, FZ1 - 0.2, FZ1], [FX0, KX0, KY0, KY1, FZ1 - 0.2, FZ1], [KX1, FX1, KY0, KY1, FZ1 - 0.2, FZ1]]);
  // Dach: ringsum abgeschrägt wie auf den Luftbildern
  { const a = 1.0, e = 2.2, y0 = FY1 - 0.1, y1 = FY1 + 1.15, U = [[FX0 - a, y0, FZ0 - a], [FX1 + a, y0, FZ0 - a], [FX1 + a, y0, FZ1], [FX0 - a, y0, FZ1]], O = [[FX0 + e, y1, FZ0 + e], [FX1 - e, y1, FZ0 + e], [FX1 - e, y1, FZ1 - 0.1], [FX0 + e, y1, FZ1 - 0.1]];
    const pos = [], nor = [], v = (q) => new T.Vector3(...q), tri = (x, y, z) => { const n = v(y).sub(v(x)).cross(v(z).sub(v(x))).normalize(); for (const q of [x, y, z]) { pos.push(...q); nor.push(n.x, n.y, n.z); } };
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(U[i], O[i], U[j]); tri(U[j], O[i], O[j]); } tri(O[0], O[3], O[1]); tri(O[1], O[3], O[2]); tri(U[0], U[1], U[3]); tri(U[1], U[2], U[3]);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    world.add(mesh(g, haus, A));
    viele(kant, Array.from({ length: 11 }, (_, i) => { const x = O[0][0] + 0.6 + i * 1.14; return [x, x + 0.1, y1, y1 + 0.09, FZ0 + e + 0.1, FZ1 - 0.2]; })); }
  // Hauben: schräg nach außen und unten gezogene Bleche, unten offen, dahinter Tropfenabscheider
  const NR = 5, RH = (FY1 - 0.35 - FY0 - 0.25) / NR, ab = M.cab(); ab.color.set(0x2c3238);
  const haube = (L) => { const s = new T.Shape(); s.moveTo(0, RH * 0.98); s.lineTo(0, RH * 0.9); s.lineTo(1.18, 0.02); s.lineTo(1.27, 0.02); s.lineTo(1.27, 0.1); s.lineTo(0, RH * 0.98); return new T.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); };
  for (let i = 0; i < NR; i++) { const y = FY0 + 0.25 + i * RH, set = (L, x, z, ry, parent) => { const m = at(mesh(haube(L), haus, A), x, y, z); m.rotation.y = ry; parent.add(m); };
    set(FX1 - FX0 - 1.9, FX0 + 1.9, FZ0, Math.PI / 2, world); set(FZ1 - FZ0 - 0.1, FX1, FZ0, 0, world); set(FZ1 - FZ0 - 2.1, FX0, FZ1 - 0.1, Math.PI, west); }
  const lam = (y) => [y, y + 0.05];
  { const N = [], W = []; for (let y = FY0 + 0.35; y < FY1 - 0.3; y += 0.3) { N.push([FX0, FX1, ...lam(y), FZ0 - 0.02, FZ0 + 0.18], [FX1 - 0.18, FX1 + 0.02, ...lam(y), FZ0, FZ1]); W.push([FX0 - 0.02, FX0 + 0.18, ...lam(y), FZ0, FZ1]); } viele(ab, N); viele(ab, W, west); }
  // Wartungsbühnen mit Leiter an der freien Nordwestecke und Treppenturm am Ostende
  { const L = []; for (let i = 0; i < NR; i++) { const y = FY0 + 0.3 + i * RH; L.push([FX0 - 1.2, FX0 + 1.75, y, y + 0.08, FZ0 - 1.2, FZ0 - 0.05], [FX0 - 1.2, FX0 - 0.05, y, y + 0.08, FZ0 - 0.05, FZ0 + 1.9]);
      for (const h of [0.55, 1.05]) L.push([FX0 - 1.2, FX0 + 1.75, y + h, y + h + 0.05, FZ0 - 1.2, FZ0 - 1.15], [FX0 - 1.2, FX0 - 1.15, y + h, y + h + 0.05, FZ0 - 1.15, FZ0 + 1.9]); }
    for (const [x, z] of [[FX0 - 1.2, FZ0 - 1.2], [FX0 + 1.7, FZ0 - 1.2], [FX0 - 1.2, FZ0 + 1.85]]) L.push([x, x + 0.08, FY0, FY1, z, z + 0.08]);
    viele(dk, L, west);
    const S = [], x0 = 4.4, x1 = 7.6, z0 = -28.2, z1 = -25.4, h = 22; for (const x of [x0, x1 - 0.2]) for (const z of [z0, z1 - 0.2]) S.push([x, x + 0.2, 0.1, h, z, z + 0.2]);
    for (let y = 3; y < h; y += 3) { S.push([x0, x1, y, y + 0.12, z0, z1]); for (const u of [0.55, 1.05]) S.push([x0, x1, y + u, y + u + 0.05, z0, z0 + 0.05], [x0, x0 + 0.05, y + u, y + u + 0.05, z0, z1]); }
    for (let y = 0.1, i = 0; y < h - 3.2; y += i ? 3 : 2.9, i++) for (let s = 0; s < 10; s++) { const f = s / 10, x = i % 2 ? x1 - 0.5 - f * 2.2 : x0 + 0.5 + f * 2.2; S.push([x - 0.15, x + 0.15, y + f * 3, y + f * 3 + 0.05, i % 2 ? z0 + 0.3 : z1 - 1.3, i % 2 ? z0 + 1.3 : z1 - 0.3]); }
    viele(dk, S); }
  viele(haus, [[FX0 - 0.02, FX0 + 0.02, FY0 + 0.25, FY1 - 0.2, FZ0 + 0.2, FZ1 - 0.2]], west); // Seitenwand hinter den Hauben
  // Zwei Filterstufen: vorn Taschenfilter für grobes, dahinter Kassettenfilter für feines
  { const v = [], f = [], r = [], ny = 11, nx = 20, dy = (FY1 - FY0 - 0.9) / ny, dx = (FX1 - FX0 - 0.8) / nx;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = FX0 + 0.4 + i * dx, y = FY0 + 0.45 + j * dy; v.push([x + 0.07, x + dx - 0.07, y + 0.07, y + dy - 0.07, FZ0 + 1.6, FZ0 + 2.3]); f.push([x + 0.05, x + dx - 0.05, y + 0.05, y + dy - 0.05, FZ0 + 3.8, FZ0 + 4.2]); }
    for (const z of [FZ0 + 1.52, FZ0 + 3.72]) { for (let i = 0; i <= nx; i++) { const x = FX0 + 0.4 + i * dx; r.push([x - 0.04, x + 0.04, FY0 + 0.4, FY1 - 0.4, z, z + 0.1]); } for (let j = 0; j <= ny; j++) { const y = FY0 + 0.45 + j * dy; r.push([FX0 + 0.36, FX1 - 0.36, y - 0.04, y + 0.04, z + 0.005, z + 0.095]); } }
    const vm = M.cab(); vm.color.set(0xb9d0de); const fm = M.cab(); fm.color.set(0xf4f2ea); viele(vm, v); viele(fm, f); viele(innen, r); }

  /* Kanal: Querschnitte [z, x0, x1, y0, y1] von der Hallenwand bis zum Ansauggehäuse */
  const GX0 = -8.72, GX1 = -6.34, Q = [[-MH.z - 0.5, KX0, KX1, KY0, KY1], [-10.2, KX0, KX1, KY0, KY1], [-6, GX0, GX1, 8.9, 15.6]];
  for (let i = 0; i < 2; i++) { const [a, ax0, ax1, ay0, ay1] = Q[i], [b, bx0, bx1, by0, by1] = Q[i + 1];
    flaeche([[ax0, ay1, a], [bx0, by1, b], [bx1, by1, b], [ax1, ay1, a]], creme); flaeche([[ax0, ay0, a], [ax1, ay0, a], [bx1, by0, b], [bx0, by0, b]], creme);
    flaeche([[ax1, ay0, a], [ax1, ay1, a], [bx1, by1, b], [bx1, by0, b]], creme); flaeche([[ax0, ay0, a], [bx0, by0, b], [bx0, by1, b], [ax0, ay1, a]], creme, west); }
  // Versteifungsrahmen und Flansche außen
  const rahmen = (z, x0, x1, y0, y1, w = 0.1, d = 0.14) => [[x0 - d, x1 + d, y1 - 0.01, y1 + d, z - w / 2, z + w / 2], [x0 - d, x1 + d, y0 - d, y0 + 0.01, z - w / 2, z + w / 2], [x1 - 0.01, x1 + d, y0, y1, z - w / 2, z + w / 2], [x0 - d, x0 + 0.01, y0, y1, z - w / 2, z + w / 2]];
  { const L = [], z0 = -MH.z + 0.3; for (let i = 0; i < 5; i++) L.push(...rahmen(z0 + i * (-10.2 - z0) / 4, KX0, KX1, KY0, KY1)); L.push(...rahmen(-6.05, GX0, GX1, 8.92, 15.62, 0.14, 0.16));
    for (const f of [0.35, 0.7]) { const l = (i) => Q[1][i] + (Q[2][i] - Q[1][i]) * f; L.push(...rahmen(l(0), l(1), l(2), l(3), l(4), 0.08, 0.1)); } viele(kant, L); }
  // Schalldämpfer: senkrechte Kulissen, dazwischen strömt die Luft
  { const n = 6, L = []; for (let i = 0; i < n; i++) { const x = KX0 + (i + 0.5) * (KX1 - KX0) / n; L.push([x - 0.24, x + 0.24, KY0 + 0.03, KY1 - 0.03, -16.2, -11]); } const m = M.cab(); m.color.set(0x7e8a94); viele(m, L);
    for (let i = 0; i < n; i++) { const g = new T.CylinderGeometry(0.24, 0.24, KY1 - KY0 - 0.06, 14, 1, false, Math.PI / 2, Math.PI); world.add(at(mesh(g, m, A), KX0 + (i + 0.5) * (KX1 - KX0) / n, (KY0 + KY1) / 2, -16.2)); } }

  /* Ansauggehäuse: schmal, oben gewölbt (Umriss in der Ebene quer zur Welle), umschließt die Welle und lenkt die Luft in den Verdichter */
  const U = new T.CatmullRomCurve3([[-6, 15.6], [-4.4, 15.0], [-2.4, 14.0], [-0.4, 12.85], [1.4, 11.5], [2.7, 9.9], [3.2, 8.2], [3.1, 6.6], [2.7, 5.66]].map(([z, y]) => new T.Vector3(0, y, z)), false, 'catmullrom', 0.5).getPoints(56).map((q) => [q.z, q.y]);
  let iS = U.findIndex((q) => q[0] > 0); { const [a, b] = [U[iS - 1], U[iS]], f = -a[0] / (b[0] - a[0]); U.splice(iS, 0, [0, a[1] + f * (b[1] - a[1])]); } // Punkt genau über der Welle
  const hinten = U.slice(0, iS + 1), vorne = U.slice(iS), boden = [[-2.5, 5.66], [-3.4, 6.5], [-4.6, 7.8], [-6, 8.9]];
  const band = (L, parent) => { const pos = [], idx = []; L.forEach(([z, y], i) => { pos.push(GX0, y, z, GX1, y, z); if (i) { const o = 2 * i; idx.push(o - 2, o, o - 1, o - 1, o, o + 1); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(L.length * 4), 2)); g.setIndex(idx); g.computeVertexNormals(); parent.add(mesh(g, creme, A)); };
  band(hinten, world); band(vorne, vorn); band([[0, 5.66], ...boden], world); band([[2.7, 5.66], [0, 5.66]], vorn);
  const wand = (x, R, L, seite, parent) => { // Seitenwand mit halbkreisförmigem Ausschnitt für Welle bzw. Einlauf
    const s = new T.Shape(); s.moveTo(-L[0][0], L[0][1]); for (const [z, y] of L.slice(1)) s.lineTo(-z, y);
    s.lineTo(0, SY + (seite < 0 ? -R : -R)); for (let i = 1; i <= 24; i++) { const a = Math.PI - i / 24 * Math.PI; s.lineTo(-seite * Math.sin(a) * R, SY + Math.cos(a) * R); } s.closePath();
    const g = new T.ShapeGeometry(s); g.rotateY(Math.PI / 2); parent.add(at(mesh(g, creme, A), x, 0, 0)); };
  const uH = [...hinten].reverse(), umrH = [...uH, ...[...boden].reverse(), [0, 5.66]], umrV = [...vorne, [0, 5.66]];
  wand(GX1, 2.2, umrH, -1, world); wand(GX1, 2.2, umrV, 1, vorn); wand(GX0, 0.66, umrH, -1, west); wand(GX0, 0.66, umrV, 1, vorn);
  // Winkelrahmen entlang der Kanten
  const leiste = (x, L, parent) => parent.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(L.map(([z, y]) => new T.Vector3(x, y, z)), false, 'catmullrom', 0.2), L.length * 2, 0.06, 6), kant, A));
  for (const x of [GX0, GX1]) { leiste(x, hinten, world); leiste(x, vorne, vorn); leiste(x, boden, world); }
  // Einlauftrichter und Wellenverkleidung mit Streben, rostrot wie beim Original
  const rot = M.paint(); rot.color.set(0x9c4a36); rot.side = T.DoubleSide; const dreh = (prof, half) => alongX(new T.LatheGeometry(prof.map(([r, x]) => new T.Vector2(r, x)), 40, half ? Math.PI / 2 : -Math.PI / 2, Math.PI));
  for (const [prof] of [[[[2.2, -6.26], [2.22, -6.5], [2.34, -6.78], [2.56, -6.98], [2.72, -7.04]]], [[[0.5, -8.68], [0.56, -8.3], [0.74, -7.7], [0.9, -7.1], [0.96, -6.6], [0.92, -5.98]]]]) for (const h of [true, false]) (h ? world : vorn).add(at(mesh(dreh(prof, h), rot, A), 0, SY, 0));
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI * 2, m = mesh(new T.BoxGeometry(0.42, 1.36, 0.09).rotateX(a), rot, A), [x, y, z] = P(-6.55, 1.59, a); (z < 0 ? world : vorn).add(at(m, x, y, z)); }

  /* Strömung: unter den Hauben hinein, durch Filter und Schalldämpfer, im Ansauggehäuse um die Welle herum und von allen Seiten in den Verdichter */
  const luft = vereint(T, Array.from({ length: 22 }, (_, i) => {
    const a = -Math.PI + (i + 0.5) / 22 * Math.PI * 2, u = i / 21, hoch = a > -0.35, q = (((i * 7) % 22) + 0.5) / 22, x0 = FX0 + 2.4 + q * (FX1 - FX0 - 3), row = Math.round(u * 4), y0 = FY0 + 0.7 + row * RH;
    const xi = Math.min(5, Math.floor(q * 6)), xk = KX0 + (xi + (xi < 5 ? 1 : 0.02)) * (KX1 - KX0) / 6, yk = KY0 + 0.5 + u * (KY1 - KY0 - 1), xg = GX0 + 0.5 + q * 1.1, yg = 9.6 + u * 5.3;
    const p = [[x0, y0 - 0.55, FZ0 - 1.5], [x0, y0 - 0.1, FZ0 - 0.75], [x0, y0 + 0.45, FZ0 + 0.3], [x0, y0 + 0.5, FZ0 + 4.6], [xk, yk, -16.6], [xk, yk, -10.8], [xg, yg, -5.6]];
    if (hoch) { for (let w = -0.45; w < a - 0.25; w += 0.55) { const [, y, z] = P(0, 3.0 - 0.18 * Math.max(0, w), w); p.push([-7.9, y, z]); } } else { const [, y, z] = P(0, 2.7, a); p.push([-7.9, y, z]); }
    p.push(P(-7.55, 2.3, a), P(-6.95, 1.75, a), P(-6.1, 1.5, a)); return new T.TubeGeometry(new T.CatmullRomCurve3(p.map((v) => new T.Vector3(...v)), false, 'centripetal'), 200, 0.04, 4);
  }));
  return { west, luft, oeffnung: [KX0, KX1, KY0, KY1] };
}

/* ---------- Generator SGen5-3000W, aufgeschnitten ----------
   Zweipoliger Drehstrom-Synchrongenerator: Gehäuse mit Wasserstoff gefüllt, Ständer aus Blechpaketen mit 42 Nuten und dreiphasiger Wicklung (wassergekühlt),
   Läufer mit Erregerwicklung und Kappenringen. Außenmaße laut Faltblatt SWD, der innere Aufbau in üblichen Verhältnissen angenommen. */
export function generator(k) {
  const { T, M, world, mesh, reg, at, P, SY, dk, rotor, alongX, cylAB } = k, G = 'generator', TAU = Math.PI * 2;
  const zu = new T.Group(); world.add(zu);
  const fest = (m) => { m.userData.keepColor = true; return m; };
  const gm = M.paint(); gm.color.set(0x5c7f9e); const blech = fest(M.cast()); blech.color.set(0x858d96); const stahl = fest(M.steel()); stahl.color.set(0xb9c0c8);
  const A0 = -0.1, A1 = 1.92; // Schnittfenster: vorn oben, Winkel ab oben Richtung Vorderseite
  const oval = (w, h) => (a) => Math.pow(Math.pow(Math.abs(Math.sin(a)) / w, 7) + Math.pow(Math.abs(Math.cos(a)) / h, 7), -1 / 7), rund = (r) => () => r;
  const sektor = (fa, fi, a0, a1, x0, x1, mat, parent) => { // Ringausschnitt entlang der Welle, mit geschlossenen Schnittflächen
    const n = Math.max(8, Math.ceil((a1 - a0) / TAU * 72)), s = new T.Shape();
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, r = fa(a); s[i ? 'lineTo' : 'moveTo'](-Math.sin(a) * r, Math.cos(a) * r); }
    for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n, r = fi(a); s.lineTo(-Math.sin(a) * r, Math.cos(a) * r); }
    const g = new T.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2); const m = mat ? at(mesh(g, mat, G), x0, SY, 0) : g; if (mat) parent.add(m); return m; };
  const X0 = -22.8, X1 = -9.5, aussen = oval(2.25, 1.9), dick = oval(2.13, 1.78);
  // Gehäuse und Stirnwände: hinterer Teil fest, vorderer oberer Teil abnehmbar
  for (const [a0, a1, wo] of [[A1, TAU + A0, world], [A0, A1, zu]]) { sektor(aussen, dick, a0, a1, X0, X1, gm, wo); sektor(dick, rund(0.5), a0, a1, X0, X0 + 0.14, gm, wo); sektor(dick, rund(0.5), a0, a1, X1 - 0.14, X1, gm, wo); }
  for (const x of [X0, X1]) world.add(at(mesh(alongX(new T.CylinderGeometry(1.15, 1.15, 0.4, 40)), dk, G), x + (x < -10 ? -0.2 : 0.2) , SY, 0)); // Lagerschilde
  // Wasserstoffkühler: oben auf dem Gehäuse
  for (const x of [-18.2, -12.8]) for (const [z0, z1, wo] of [[-1.6, -0.22, world], [-0.22, 1.6, zu]]) k.span(x - 1.2, x + 1.2, 10.4, 11.2, z0, z1, dk, G, wo);
  // Ständerblechpaket: Teilpakete mit Kühlschlitzen
  const S0 = -20.3, S1 = -12.0, N = 16, dp = (S1 - S0) / N, BO = 0.74, NA = 1.02;
  { const g = sektor(rund(1.62), rund(NA), A1, TAU + A0, 0, dp - 0.07), im = new T.InstancedMesh(g, blech, N), m = new T.Matrix4(); for (let i = 0; i < N; i++) im.setMatrixAt(i, m.makeTranslation(S0 + i * dp, SY, 0)); world.add(reg(im, G)); }
  // Pressplatten und Haltebalken
  for (const x of [S0 - 0.16, S1 - 0.06]) sektor(rund(1.68), rund(1.08), A1, TAU + A0, x, x + 0.15, stahl, world);
  for (const a of [2.3, 3.2, 4.1, 5.0, 5.9]) cylAB(P(X0 + 0.2, 1.72, a), P(X1 - 0.2, 1.72, a), 0.05, 0.05, stahl, G, 8);
  // Zähne und Wicklungsstäbe in den 42 Nuten, je Phase zwei gegenüberliegende Zonen zu sieben Nuten
  const NU = 42, frei = (a) => { const b = ((a - A0) % TAU + TAU) % TAU; return b < A1 - A0; }, FARBE = [0xc77a35, 0xe0a35c, 0x9a5426], phase = (i) => [0, 2, 1][Math.floor(i / 7) % 3];
  const cu = FARBE.map((c) => { const m = fest(M.copper()); m.color.set(c); m.metalness = 0.75; return m; });
  const stab = (mat, L, w, h, r, x0, x1, parent = world, y = SY) => { const im = new T.InstancedMesh(new T.BoxGeometry(x1 - x0, h, w), mat, L.length), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Vector3(1, 1, 1); L.forEach((a, i) => im.setMatrixAt(i, m.compose(new T.Vector3((x0 + x1) / 2, y + Math.cos(a) * r, Math.sin(a) * r), q.setFromEuler(new T.Euler(a, 0, 0)), e))); parent.add(reg(im, G)); };
  const nut = Array.from({ length: NU }, (_, i) => (i + 0.5) / NU * TAU);
  stab(blech, nut.map((a) => a + TAU / NU / 2).filter((a) => !frei(a)), 0.058, NA - BO + 0.02, (NA + BO) / 2, S0, S1 - 0.07);
  for (let p = 0; p < 3; p++) stab(cu[p], nut.filter((a, i) => phase(i) === p && !frei(a)), 0.056, NA - BO - 0.05, (NA + BO) / 2 + 0.015, S0 - 0.12, S1 + 0.05);
  // Wickelköpfe: die Stäbe laufen hinter dem Blechpaket schräg weiter, zwei Lagen gegenläufig, und bilden einen Trichter
  for (let p = 0; p < 3; p++) { const geos = []; nut.forEach((a, i) => { if (phase(i) !== p) return; for (const [x, s] of [[S0 - 0.1, -1], [S1 + 0.03, 1]]) for (const [l, d] of [[0.83, 1], [0.95, -1]]) {
      const w = (f) => a + d * f * 0.62; if ([0, 0.5, 1].some((f) => frei(w(f)))) continue;
      const pt = (dx, r, f) => { const [px, py, pz] = P(x + s * dx, r, w(f)); return new T.Vector3(px, py, pz); };
      geos.push(new T.TubeGeometry(new T.CatmullRomCurve3([pt(0, l, 0), pt(0.18, l + 0.01, 0.03), pt(0.55, l + 0.12, 0.45), pt(0.95, l + 0.27, 0.95), pt(1.12, l + 0.32, 1)]), 9, 0.036, 5)); } });
    world.add(mesh(vereint(T, geos), cu[p], G)); }
  for (const [x, r] of [[S0 - 0.75, 1.36], [S1 + 0.68, 1.36]]) sektor(rund(r + 0.05), rund(r), A1, TAU + A0, x, x + 0.1, stahl, world); // Stützringe der Wickelköpfe
  // Schaltverbindungen vom Wickelkopf zu den drei Klemmen unter dem Klemmenkasten
  [-1.35, 0, 1.35].forEach((z, i) => { const ring = 1.3 + i * 0.12, xr = -22.05 - i * 0.12;
    sektor(rund(ring + 0.04), rund(ring - 0.04), A1, TAU + A0, xr, xr + 0.08, cu[i], world);
    cylAB([-21.3, SY + 1.3 + i * 0.05, z * 0.72], [-21.3, 10.45, z], 0.09, 0.09, cu[i], G, 10); });
  // Läufer: Ballen mit Erregerwicklung in Längsnuten, dazwischen zwei freie Pole, Kappenringe, Lüfter, Welle
  const R = 0.66, bal = fest(M.steel()); bal.color.set(0x6c7681); const kap = fest(M.steel()); kap.color.set(0xd4d9de); const zyl = (r, x0, x1, m, r2 = r) => { const c = mesh(alongX(new T.CylinderGeometry(r2, r, x1 - x0, 48)), m, G); c.position.x = (x0 + x1) / 2; rotor.add(c); };
  zyl(R, S0 + 0.1, S1 - 0.1, bal); zyl(0.7, S0 - 0.72, S0 + 0.1, kap); zyl(0.7, S1 - 0.1, S1 + 0.72, kap); zyl(0.4, X0 - 0.1, S0 - 0.72, stahl); zyl(0.4, S1 + 0.72, X1 + 0.1, stahl);
  stab(cu[0], [0, Math.PI].flatMap((m) => Array.from({ length: 8 }, (_, i) => m + (i - 3.5) * 0.225)), 0.07, 0.03, R + 0.004, S0 + 0.12, S1 - 0.12, rotor, 0);
  for (const x of [S0 - 1.02, S1 + 1.02]) { const im = new T.InstancedMesh(new T.BoxGeometry(0.16, 0.34, 0.05), stahl, 20), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Vector3(1, 1, 1); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; im.setMatrixAt(i, m.compose(new T.Vector3(x, Math.cos(a) * 0.56, Math.sin(a) * 0.56), q.setFromEuler(new T.Euler(a, 0, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(0, 0.6, 0))), e)); } rotor.add(reg(im, G)); }
  return { zu };
}
