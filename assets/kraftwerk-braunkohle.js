/* Braunkohlekraftwerk nach Vorbild Niederaußem, BoA-Block K: 3D-Modell für „Kraftwerke von innen“.
   Lage und Grundrisse nach den Vermessungskoordinaten der KuLaDig-Objekte, Ansichten nach Fotos und Videos.
   Maße in Metern. x = entlang der Maschinenhalle (Westen −, Osten +), z = Süden +, y = Höhe.
   Nullpunkt der Bauteile ist die Mitte des Kesselhauses, die ganze Anlage liegt in der Gruppe G. */
export { KOHLE, KOHLE_QUELLEN } from './kraftwerk-braunkohle-inhalt.js';

export function modelKohle(c) {
  const { T, M, world, V3, renderer, XR } = c;
  // Jedes Bauteil bekommt eigene Materialkopien, damit beim Auswählen nur dieses Teil aufleuchtet
  const copies = new Map();
  const own = (m, part) => {
    if (Array.isArray(m)) return m.map((q) => own(q, part));
    let e = copies.get(m); if (!e) copies.set(m, e = { [part]: m });
    if (!e[part]) { const q = m.clone(); q.onBeforeCompile = m.onBeforeCompile; q.customProgramCacheKey = m.customProgramCacheKey; e[part] = q; }
    return e[part];
  };
  const mesh = (g, m, part, opt) => c.mesh(g, own(m, part), part, opt);
  const reg = (o, part, opt) => { o.material = own(o.material, part); return c.reg(o, part, opt); };
  const TAU = Math.PI * 2, OX = -10, OZ = 105; // Verschiebung, damit das Gelände mittig liegt
  const G = new T.Group(); G.position.set(OX, 0, OZ); world.add(G);
  const W = (x, y, z) => V3(x + OX, y, z + OZ);
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const NIGHT = { glow: [], lamps: [], red: [] };

  /* ---------- Materialien ---------- */
  const col = (m, hex, o = {}) => { m.color.set(hex); Object.assign(m, o); return m; };
  const paint = (hex, o) => col(M.cab(), hex, o);
  const steel = M.steel(), dk = M.dark();
  const con = M.concrete(); con.vertexColors = false; con.color.set(0xa7a39b);
  const lag = paint(0xd2d6da, { metalness: 0.55, roughness: 0.36 });   // Blechmantel über der Dämmung
  const yel = paint(0xf0b81a, { roughness: 0.4, side: T.DoubleSide }); // Hauben von ND-Turbine und Generator
  const railM = paint(0xd9b21c);
  const petrol = 0x1d4f63, dblue = 0x1f3a5c, teal = 0x16707c;

  const canvasTex = (w, h, draw, rx = 1, ry = 1) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
  };
  // Trapezblech: feine senkrechte Sicken, waagerechte Stöße
  const sheet = (base, wM, hM) => canvasTex(128, 128, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 16) { g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(x, 0, 3, 128); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x + 4, 0, 3, 128); }
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, 0, 128, 2);
  }, Math.max(1, Math.round(wM / 8)), Math.max(1, Math.round(hM / 8)));
  const tubes = (rx, ry = 1, across = false) => canvasTex(across ? 8 : 64, across ? 64 : 8, (g) => {
    for (let k = 0; k < 64; k += 8) { const gr = across ? g.createLinearGradient(0, k, 0, k + 8) : g.createLinearGradient(k, 0, k + 8, 0);
      gr.addColorStop(0, '#3a3a3a'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(1, '#3a3a3a'); g.fillStyle = gr; if (across) g.fillRect(0, k, 8, 8); else g.fillRect(k, 0, 8, 8); }
  }, rx, ry);

  /* ---------- Bausteine ---------- */
  const add = (o, x = 0, y = 0, z = 0) => { at(o, x, y, z); G.add(o); return o; };
  const span = (x0, x1, y0, y1, z0, z1, mat, part, r = 0) => add(mesh(r ? new T.RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 2, r) : new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, part), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const edges = (m) => { const e = new T.LineSegments(new T.EdgesGeometry(m.geometry, 25), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); m.add(e); m.userData.edges = e; return m; };
  // Gebäude: Röntgenhülle aus Trapezblech
  const hull = (x0, x1, y0, y1, z0, z1, base, part, o = {}) => {
    const side = (w) => { const m = M.shell(0xffffff); m.map = sheet(base, w, y1 - y0); m.roughness = o.rough ?? 0.45; return m; };
    const sx = side(z1 - z0), sz = side(x1 - x0), roof = M.shell(o.roof || 0x6b7076);
    return add(edges(mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), [sx, sx, roof, roof, sz, sz], part, { shell: true })), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  };
  // Kanal, Trichter: Übergang zwischen zwei Rechtecken [u0,u1,v0,v1,w] entlang einer Achse
  const loft = (axis, a, b, mat, part, shell) => {
    const g = new T.BoxGeometry(1, 1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i) > 0, Y = p.getY(i) > 0, Z = p.getZ(i) > 0;
      if (axis === 'z') { const q = Z ? b : a; p.setXYZ(i, X ? q[1] : q[0], Y ? q[3] : q[2], q[4]); }
      else if (axis === 'y') { const q = Y ? b : a; p.setXYZ(i, X ? q[1] : q[0], q[4], Z ? q[3] : q[2]); }
      else { const q = X ? b : a; p.setXYZ(i, q[4], Y ? q[3] : q[2], Z ? q[1] : q[0]); }
    }
    g.computeVertexNormals(); const m = mesh(g, mat, part, shell ? { shell: true } : {}); if (shell) edges(m); G.add(m); return m;
  };
  /* Prisma aus Grundrissen je Höhe: layers = [[y, [[x, z], …]], …], alle mit gleicher Punktzahl. Kleine Winkel werden weich schattiert. */
  const prism = (layers, mats, part, opt = { shell: true }) => {
    const area = layers[0][1].reduce((s, p, i, P) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    const L = layers.map(([y, p]) => [y, area > 0 ? p : [...p].reverse()]), n = L[0][1].length, pos = [], uv = [];
    const put = (y, p, u) => { pos.push(p[0], y, p[1]); uv.push(u / 8, y / 8); };
    for (let k = 0; k < L.length - 1; k++) { const [ya, A] = L[k], [yb, B] = L[k + 1]; let u = 0;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, d = Math.hypot(L[0][1][j][0] - L[0][1][i][0], L[0][1][j][1] - L[0][1][i][1]);
        put(ya, A[i], u); put(yb, B[i], u); put(ya, A[j], u + d); put(ya, A[j], u + d); put(yb, B[i], u); put(yb, B[j], u + d); u += d; } }
    const ns = pos.length / 3, [yt, P] = L[L.length - 1];
    for (const [a, b, d] of T.ShapeUtils.triangulateShape(P.map((q) => new T.Vector2(q[0], q[1])), [])) {
      const s = (P[b][0] - P[a][0]) * (P[d][1] - P[a][1]) - (P[d][0] - P[a][0]) * (P[b][1] - P[a][1]);
      for (const i of s > 0 ? [a, d, b] : [a, b, d]) { pos.push(P[i][0], yt, P[i][1]); uv.push(P[i][0] / 8, P[i][1] / 8); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const N = g.attributes.normal, by = new Map(), out = new Float32Array(pos.length), key = (i) => pos.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 500)).join();
    for (let i = 0; i < N.count; i++) { const q = key(i); by.has(q) ? by.get(q).push(i) : by.set(q, [i]); }
    for (let i = 0; i < N.count; i++) { let x = 0, y = 0, z = 0; for (const j of by.get(key(i))) if (N.getX(i) * N.getX(j) + N.getY(i) * N.getY(j) + N.getZ(i) * N.getZ(j) > 0.8) { x += N.getX(j); y += N.getY(j); z += N.getZ(j); } const l = Math.hypot(x, y, z) || 1; out.set([x / l, y / l, z / l], i * 3); }
    g.setAttribute('normal', new T.BufferAttribute(out, 3)); g.addGroup(0, ns, 0); g.addGroup(ns, pos.length / 3 - ns, 1);
    const m = mesh(g, mats, part, opt); if (opt.shell) edges(m); G.add(m); return m;
  };
  const roundRect = (x0, x1, z0, z1, r, n = 6) => { const p = [], c = [[x1 - r, z0 + r, -90], [x1 - r, z1 - r, 0], [x0 + r, z1 - r, 90], [x0 + r, z0 + r, 180]];
    for (const [cx, cz, a0] of c) for (let k = 0; k <= n; k++) { const a = (a0 + 90 * k / n) * Math.PI / 180; p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return p; };
  const skin = (hex, rough = 0.45) => { const m = M.shell(0xffffff); m.map = sheet(hex, 8, 8); m.roughness = rough; return m; };
  // Ebenes Viereck aus vier Punkten
  const quad = (p, mat, part, opt) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([p[0], p[1], p[2], p[0], p[2], p[3]].flat(), 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.computeVertexNormals(); const m = mesh(g, mat, part, opt); G.add(m); return m; };
  // Blechplatte in der z-y-Ebene von (z0,y0) nach (z1,y1), Breite x0..x1
  const plate = (z0, y0, z1, y1, x0, x1, th, mat, part) => { const L = Math.hypot(z1 - z0, y1 - y0), m = mesh(new T.BoxGeometry(x1 - x0, L + th, th), mat, part); m.rotation.x = Math.atan2(z1 - z0, y1 - y0); return add(m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
  // Rechteckkanal entlang eines Linienzugs [(u, y)] in einer senkrechten Ebene, place(u, y, v) liefert die Lage
  const sweep = (path, t, w, place, mat, part, opt) => {
    const st = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], u = (q, r) => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [(r[0] - q[0]) / l, (r[1] - q[1]) / l]; };
      const d0 = i ? u(a, p) : u(p, b), d1 = i < path.length - 1 ? u(p, b) : d0, m = [-(d0[1] + d1[1]), d0[0] + d1[0]], l = Math.hypot(...m), k = t / (l / 2) / l; // Gehrung
      return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([s, v]) => place(p[0] + m[0] * k * s, p[1] + m[1] * k * s, v * w)); });
    const pos = [], f = (a, b, c0, d) => pos.push(...a, ...b, ...c0, ...a, ...c0, ...d);
    for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; f(st[i][k], st[i][j], st[i + 1][j], st[i + 1][k]); }
    f(...st[0]); f(...st[st.length - 1]);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals();
    const m = mesh(g, mat, part, opt); if (opt && opt.shell) edges(m); G.add(m); return m;
  };
  const cyl = (x, y0, y1, z, r1, r2, mat, part, seg = 32, opt) => add(mesh(new T.CylinderGeometry(r2, r1, y1 - y0, seg), mat, part, opt), x, (y0 + y1) / 2, z);
  const cylX = (x0, x1, y, z, r, mat, part, seg = 32) => add(mesh(new T.CylinderGeometry(r, r, x1 - x0, seg).rotateZ(-Math.PI / 2), mat, part), (x0 + x1) / 2, y, z);
  const cylZ = (x, y, z0, z1, r, mat, part, seg = 32, opt) => add(mesh(new T.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2), mat, part, opt), x, y, (z0 + z1) / 2);
  const UP = V3(0, 1, 0);
  // Viele gleiche Stäbe (Stützen, Streben, Tragstangen) als ein Mesh: Liste von [a, b, Dicke]
  const bars = (list, mat, part, seg = 6) => {
    const im = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, seg), mat, list.length), m4 = new T.Matrix4(), q = new T.Quaternion();
    list.forEach(([a, b, r], i) => { const A = V3(...a), d = V3(...b).sub(A), L = d.length(); q.setFromUnitVectors(UP, d.clone().normalize()); im.setMatrixAt(i, m4.compose(A.addScaledVector(d, 0.5), q, V3(r, L, r))); });
    im.computeBoundingSphere(); G.add(part ? reg(im, part) : im); return im;
  };
  const boxes = (list, mat, part) => { // [x,y,z,w,h,d]
    const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat, list.length), m4 = new T.Matrix4(), q = new T.Quaternion();
    list.forEach(([x, y, z, w, h, d], i) => im.setMatrixAt(i, m4.compose(V3(x, y, z), q, V3(w, h, d)))); im.computeBoundingSphere(); G.add(part ? reg(im, part) : im); return im;
  };
  // Rohre: gerade Strecken und echte Kreisbögen. Stützpunkte liegen nur in den Bögen dicht, uv.x läuft gleichmäßig mit der Länge
  class Rohrweg extends T.Curve {
    constructor(l) { super(); this.l = l; }
    getPointAt(u, o = V3(0, 0, 0)) { return o.copy(this.l[Math.round(u * (this.l.length - 1))][0]); }
    getTangentAt(u, o = V3(0, 0, 0)) { return o.copy(this.l[Math.round(u * (this.l.length - 1))][1]); }
  }
  const rohrGeo = (pts, r, seg, rb = r) => { // rb: Rohrradius, nach dem sich die Bögen richten
    const P = pts.map((q) => V3(...q)), l = [], dir = (a, b) => b.clone().sub(a).normalize(); l.push([P[0], dir(P[0], P[1])]);
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], d = P[i + 1], e = dir(a, b), g = dir(b, d), R = Math.min(Math.max(rb * 2.2, 0.5), a.distanceTo(b) * 0.45, b.distanceTo(d) * 0.45);
      const p1 = b.clone().addScaledVector(e, -R), p2 = b.clone().addScaledVector(g, R), w = Math.sqrt((1 + e.dot(g)) / 2), n = 9;
      for (let k = 0; k <= n; k++) { const t = k / n, A = (1 - t) * (1 - t), B = 2 * w * t * (1 - t), C = t * t; l.push([p1.clone().multiplyScalar(A).addScaledVector(b, B).addScaledVector(p2, C).divideScalar(A + B + C), e.clone().lerp(g, t).normalize()]); }
    }
    l.push([P[P.length - 1], dir(P[P.length - 2], P[P.length - 1])]);
    const geo = new T.TubeGeometry(new Rohrweg(l), l.length - 1, r, seg), uv = geo.attributes.uv, len = [0]; for (let i = 1; i < l.length; i++) len.push(len[i - 1] + l[i][0].distanceTo(l[i - 1][0]));
    for (let i = 0; i < uv.count; i++) uv.setX(i, len[Math.floor(i / (seg + 1))] / len[len.length - 1]); return geo;
  };
  // Flansche an beiden Enden und Schellen auf den geraden Strecken, je Bauteil ein gemeinsames Mesh
  const RINGE = {};
  const ringe = (pts, r, part) => {
    const l = RINGE[part] ||= [], f = r + Math.min(0.16, 0.07 + r * 0.12), n = pts.length;
    const stueck = (a, b, u0, u1, q) => { const A = V3(...a), d = V3(...b).sub(A).normalize(); l.push([A.clone().addScaledVector(d, u0).toArray(), A.clone().addScaledVector(d, u1).toArray(), q]); };
    stueck(pts[0], pts[1], -0.03, 0.12, f); stueck(pts[n - 1], pts[n - 2], -0.03, 0.12, f);
    for (let i = 1; i < n; i++) { const L = V3(...pts[i]).distanceTo(V3(...pts[i - 1])), m = Math.floor((L - 2) / 5.5); for (let k = 1; k <= m; k++) stueck(pts[i - 1], pts[i], L * k / (m + 1) - 0.06, L * k / (m + 1) + 0.06, r + 0.05); }
  };
  const tube = (pts, r, mat, part, seg = 14) => { const m = mesh(rohrGeo(pts, r, seg), mat, part); G.add(m); if (r >= 0.2 && r <= 1.2) ringe(pts, r, part); return m; };
  // Kabel nebeneinander: jedes bleibt auch um die Ecken herum durchgehend. es: seitliche Abstände
  const kabel = (pts, es, r, mat, part) => {
    const side = []; for (let i = 1; i < pts.length; i++) { const d = V3(...pts[i]).sub(V3(...pts[i - 1])).normalize(); side.push(Math.abs(d.y) > 0.9 ? null : V3(-d.z, 0, d.x)); }
    const nah = (i) => { for (let k = 1; k < side.length; k++) for (const q of [i - k, i + k]) if (side[q]) return side[q]; return V3(1, 0, 0); }, S = side.map((q, i) => q || nah(i));
    for (const e of es) tube(pts.map((p, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i)], o = a.clone(); if (a.distanceTo(b) > 0.01) o.add(b); return V3(...p).addScaledVector(o, e).toArray(); }), r, mat, part, 7);
  };
  const rail = (x0, z0, x1, z1, y, part, mat = railM) => {
    const L = Math.hypot(x1 - x0, z1 - z0), l = [], n = Math.max(1, Math.round(L / 2.5));
    for (const h of [0.55, 1.1]) l.push([[x0, y + h, z0], [x1, y + h, z1], 0.04]);
    for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; l.push([[x, y, z], [x, y + 1.1, z], 0.04]); }
    bars(l, mat, part, 5);
  };
  // Leuchtfläche für die Nacht (additiv, vor der Fassade)
  const glow = (w, h, tex, x, y, z, ry, color, k = 1) => {
    const m = new T.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    const p = add(new T.Mesh(new T.PlaneGeometry(w, h), m), x, y, z); p.rotation.y = ry; p.visible = false; p.renderOrder = 4; p.userData.noShadow = true; p.userData.k = k; NIGHT.glow.push(p); return p;
  };
  const winTex = (nx, ny, fw, fh, seed = 3) => canvasTex(nx * 16, ny * 16, (g, w, h) => {
    let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const v = rnd(); if (v < 0.25) continue; const b = Math.round(120 + 135 * v); g.fillStyle = `rgb(${b},${Math.round(b * 0.86)},${Math.round(b * 0.6)})`; g.fillRect(x * 16 + 8 - fw * 8, y * 16 + 8 - fh * 8, fw * 16, fh * 16); }
  });
  const softTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

  /* ================= Kühlturm-Geometrie: Hyperboloid ================= */
  const TX = 21.6, TZ = -277, KH = 200;
  const rT = (y) => 44 * Math.sqrt(1 + Math.pow((y - 160) / 113, 2)); // unten 76,3 m, Taille 44 m

  // Grabenbunker: für die Übersicht näher ans Kraftwerk gerückt (in echt rund 450 m weiter westlich) und parallel gedreht, GB rechnet Bunker- in Kraftwerkskoordinaten um
  const GBX = -285, GBZ = -60, GBA = Math.PI / 2, GB = (x, z) => [GBX + x * Math.cos(GBA) + z * Math.sin(GBA), GBZ - x * Math.sin(GBA) + z * Math.cos(GBA)];

  /* ---------- Gelände ---------- */
  let platte;
  {
    const X0 = -380, Z0 = -365, SW = 570, SD = 570, PX = 3072 / SW; // quadratisches Werksgelände
    const BOGEN = [[-118, 150], [-185, 150], [-175, 58], [-242, 58]], bogen = (t) => [0, 1].map((k) => { const u = 1 - t, [a, b, c, d] = BOGEN.map((q) => q[k]); return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; }); // Straße schwingt zum Kohlebunker hinüber
    const amBogen = (x, z) => { for (let t = 0; t <= 1; t += 0.05) { const [a, b] = bogen(t); if (Math.hypot(x - a, z - b) < 13) return true; } return false; };
    const t = canvasTex(3072, 3072, (g, w, h) => {
      const X = (x) => (x - X0) * PX, Z = (z) => (z - Z0) * PX; let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const R = (x0, z0, x1, z1, q) => { g.fillStyle = q; g.fillRect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX); };
      const speck = (x0, z0, x1, z1, n, cs) => { for (let i = 0; i < n; i++) { g.fillStyle = cs[i % cs.length]; g.fillRect(X(x0 + rnd() * (x1 - x0)), Z(z0 + rnd() * (z1 - z0)), 2, 2); } };
      g.clearRect(0, 0, w, h); // Wiese bleibt durchsichtig, dort liegt der Boden der Umgebung
      R(-112, -212, 104, 150, '#5b5a56'); speck(-112, -212, 104, 150, 30000, ['#64635e', '#52514d']);                             // befestigtes Werksgelände
      const C = '#8a8882';
      R(-314, -178, -243, 54, '#5b5a56'); speck(-314, -178, -243, 54, 9000, ['#64635e', '#52514d']); R(-309, -164, -261, 44, C); R(-296, 40, -286, 205, '#6b645a'); R(-274, -246, -230, -206, '#5b5a56'); R(-232, -232, -112, -222, '#5b5a56'); // Bunker, Gleis, Band
      for (const q of [[-60, -48, 60, 98], [-60, -92, 73, -48], [-48, -121, 69, -91], [-14, -201, 70, -120], [-76, 32, -44, 120], [-84, -100, -58, -70], [-10, 118, 70, 142], [-68, -240, -44, -214]]) R(...q, C);
      g.fillStyle = C; g.beginPath(); g.arc(X(TX), Z(TZ), 83 * PX, 0, TAU); g.fill();
      // Straßen als durchgehende Linien, damit Belag und Mittelstreifen auch in Kurven stimmen
      const road = (b, linie) => { const p = new Path2D(); linie(p); g.strokeStyle = '#2f3134'; g.lineWidth = b * PX; g.stroke(p); g.strokeStyle = 'rgba(235,235,225,.7)'; g.lineWidth = 2; g.setLineDash([3 * PX, 3 * PX]); g.stroke(p); g.setLineDash([]); };
      const ecke = (x, z, a, c) => { g.fillStyle = '#2f3134'; g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x + a), Z(z)); g.quadraticCurveTo(X(x), Z(z), X(x), Z(z + c)); g.closePath(); g.fill(); }; // ausgerundete Einmündung
      road(8, (p) => { p.moveTo(X(-96), Z(146)); p.lineTo(X(-96), Z(Z0)); });
      road(8, (p) => { p.moveTo(X(96), Z(146)); p.lineTo(X(96), Z(-168)); p.quadraticCurveTo(X(96), Z(-196), X(124), Z(-196)); p.lineTo(X(X0 + SW), Z(-196)); });
      road(8, (p) => { p.moveTo(X(X0 + SW), Z(150)); p.lineTo(X(BOGEN[0][0]), Z(BOGEN[0][1])); p.bezierCurveTo(...BOGEN.slice(1).flatMap(([x, z]) => [X(x), Z(z)])); p.lineTo(X(X0), Z(58)); });
      for (const x of [-96, 96]) { ecke(x - 4, 146, -7, -7); ecke(x + 4, 146, 7, -7); }
      R(-150, 40, -108, 130, '#393b3e'); g.strokeStyle = 'rgba(230,230,220,.65)'; g.lineWidth = 1.5; // Parkplatz
      for (let z = 42; z < 130; z += 2.6) for (const x of [-150, -134, -124, -113]) { g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x + 5), Z(z)); g.stroke(); }
      R(72.6, -226, 84.4, 88, '#1b1d20'); R(56, 58, 78.5, 63, '#1b1d20'); R(56, 83, 84.4, 88, '#1b1d20'); // Kühlwasserkanal
    });
    const sh = new T.Shape(); sh.moveTo(X0, -Z0); sh.lineTo(X0 + SW, -Z0); sh.lineTo(X0 + SW, -Z0 - SD); sh.lineTo(X0, -Z0 - SD); sh.closePath();
    const lo = new T.Path(); [[-100, -20], [100, -20], [100, 20], [-100, 20]].map((q) => GB(...q)).forEach(([x, z], i) => (i ? lo.lineTo(x, -z) : lo.moveTo(x, -z))); lo.closePath(); sh.holes.push(lo); // Ausschnitt für den Graben
    const pg = new T.ShapeGeometry(sh), PP = pg.attributes.position, uv = []; for (let i = 0; i < PP.count; i++) uv.push((PP.getX(i) - X0) / SW, (PP.getY(i) + Z0 + SD) / SD); pg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); pg.rotateX(-Math.PI / 2);
    const gp = platte = add(new T.Mesh(pg, new T.MeshStandardMaterial({ map: t, roughness: 0.95, alphaTest: 0.5 })), 0, 0.12, 0); gp.userData.noShadow = true;
    // Zaun um das ganze Gelände, offen an Gleis und Straße
    { const l = [], zaun = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 6); for (const y of [0.9, 2.1]) l.push([[x0, y, z0], [x1, y, z1], 0.05]); for (let k = 0; k <= n; k++) l.push([[x0 + (x1 - x0) * k / n, 0.1, z0 + (z1 - z0) * k / n], [x0 + (x1 - x0) * k / n, 2.3, z0 + (z1 - z0) * k / n], 0.08]); }, a = X0 + 0.6, b = X0 + SW - 0.6, d = Z0 + 0.6, e = Z0 + SD - 0.6;
      zaun(a, d, -101, d); zaun(-91, d, b, d); zaun(a, d, a, 53); zaun(a, 63, a, e); zaun(a, e, -297, e); zaun(-285, e, b, e); zaun(b, d, b, -201); zaun(b, -191, b, 145); zaun(b, 155, b, e); bars(l, steel, null, 5); }
    // Bäume
    let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, tr = [];
    while (tr.length < 190) { const x = -372 + rnd() * 554, z = -357 + rnd() * 554; if ((x > -114 && x < 106 && z > -214 && z < 156) || Math.hypot(x - TX, z - TZ) < 90 || (x > -155 && x < -104 && z > 36 && z < 158) || (x < -40 && x > -240 && Math.abs(z + 227) < 9) || (z > 140 && z < 160 && x > -118) || amBogen(x, z) || (z > 150 && x > 0 && x < 70)
      || (x > -320 && x < -238 && z > -184 && z < 66) || (x > -278 && x < -226 && z > -250 && z < -200) || Math.abs(x + 291) < 11 || (x < -240 && Math.abs(z - 58) < 10) || (z < -200 && Math.abs(x + 96) < 10) || (x > 88 && Math.abs(z + 196) < 10)) continue; tr.push([x, z]); }
    const crown = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: 0x3f5f34, roughness: 0.9, flatShading: true }), tr.length), m4 = new T.Matrix4(), q = new T.Quaternion(), tk = [];
    tr.forEach(([x, z], i) => { const h = 7 + rnd() * 8, r = 2.8 + rnd() * 2.4; crown.setMatrixAt(i, m4.compose(V3(x, 1 + h * 0.6, z), q, V3(r, r * 1.3, r))); tk.push([[x, 0, z], [x, h * 0.5, z], 0.25]); });
    crown.computeBoundingSphere(); G.add(crown);
    bars(tk, new T.MeshStandardMaterial({ color: 0x4a3b2e, roughness: 1 }), null);
    // Laternen
    const lm = new T.MeshStandardMaterial({ color: 0x222428, emissive: 0xffe2b0, emissiveIntensity: 0 }), po = [], hd = []; NIGHT.lamps.push(lm);
    for (let z = -195; z <= 135; z += 30) for (const [x, d] of [[-90.5, -1], [90.5, 1]]) { po.push([[x, 0, z], [x, 9, z], 0.13]); hd.push([x + d, 9.1, z, 2, 0.3, 0.6]); }
    for (let x = -80; x <= 80; x += 32) { po.push([[x, 0, 144.6], [x, 9, 144.6], 0.13]); hd.push([x, 9.1, 145.6, 0.6, 0.3, 2]); }
    bars(po, steel, null); boxes(hd, lm, null);
  }

  const UNCUT = new Set(G.children); // Gelände, Bäume und Laternen bleiben beim Schnitt stehen

  /* ================= Kesselhaus ================= */
  const BH = 162;
  {
    const lg = '#d3d7da', roof = M.shell(0x7a8086), white = skin('#e4e6e7');
    // Unterer Teil mit Rauchgasanbau hinten und weißem Vorbau vorn, darüber der Kesselturm. An den Südecken ausgespart: dort stehen die Treppentürme.
    const arc = (cx, cz, r, a0) => Array.from({ length: 9 }, (_, k) => { const a = (a0 + k * 11.25) * Math.PI / 180; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
    const vorbau = (o) => [[41 + o, 23.72], ...arc(35, 27, 6 + o, 0), ...arc(-35, 27, 6 + o, 90), [-41 - o, 23.72]];
    prism([[0.2, 0], [84, 0]].map(([y]) => [y, [[-31, -50], [31, -50], [31, 10.3], [25.9, 10.3], [25.9, 23.72], ...vorbau(0), [-25.9, 23.72], [-25.9, 10.3], [-31, 10.3]]]), [white, roof], 'haus');
    for (const y of [62, 72]) prism([[y, vorbau(0.1)], [y + 1.7, vorbau(0.1)]], [M.shell(0x3a4148), M.shell(0x3a4148)], 'haus'); // dunkle Lichtbänder
    const zr = (y) => (y > 154 ? -33.5 - Math.sqrt(Math.max(0, 64 - (y - 154) ** 2)) : -41.5); // runde Dachkante an der Rückseite
    prism([84.03, 154, 156, 158, 159.6, 160.8, 161.6, BH].map((y) => [y, [[-31, zr(y)], [31, zr(y)], [31, 10.3], [25.9, 10.3], [25.9, 22], [-25.9, 22], [-25.9, 10.3], [-31, 10.3]]]), [skin(lg), roof], 'haus');
    // Rauchgasanbau an der Nordseite: petrolfarben mit drei runden Fenstern
    hull(-31.12, 31.12, 0.2, 84.1, -50.1, -41.6, '#1d4f63', 'haus'); hull(-45, -31.14, 0.2, 76, -50.1, -38.02, '#1d4f63', 'haus'); hull(31.14, 45, 0.2, 76, -50.1, -38.02, '#1d4f63', 'haus');
    for (const x of [-14, 0, 14]) { const q = add(mesh(new T.CircleGeometry(2.6, 28), M.shell(0x4f7f86), 'haus', { shell: true }), x, 71, -50.24); q.rotation.y = Math.PI; q.userData.noShadow = true; }
    // Bekohlungsanbauten links und rechts
    hull(-45, -31.06, 0.2, 76, -38, 10.25, '#1d4f63', 'haus'); hull(31.06, 45, 0.2, 76, -38, 10.25, '#1d4f63', 'haus');
    // Zwei eckige Treppentürme mit gerundeten Kanten, blauer Linie, Lüftungsschlitzen und runden Fenstern
    const blue = M.shell(0x2f7fae), dkS = M.shell(0x2a3036), deco = (w, h, x, y, z, ry, m) => { const p = add(mesh(new T.PlaneGeometry(w, h), m, 'haus', { shell: true }), x, y, z); p.rotation.y = ry; p.userData.noShadow = true; return p; };
    const hole = (r, x, y, z, ry, m = dkS) => { const p = add(mesh(new T.CircleGeometry(r, 28), m, 'haus', { shell: true }), x, y, z); p.rotation.y = ry; p.userData.noShadow = true; };
    const TH = 172;
    for (const s of [-1, 1]) {
      const cx = s * 32.55, cz = 17, h = 6.55, ts = skin('#dfe2e4');
      prism([[0.2, 0], [TH - 2.4, 0], [TH - 1.5, 0.18], [TH - 0.7, 0.75], [TH - 0.2, 1.5], [TH, 2.4]].map(([y, i]) => [y, roundRect(cx - h + i, cx + h - i, cz - h + i, cz + h - i, 2.4 - i * 0.4)]), [ts, roof], 'haus');
      const S = cz + h + 0.12, O = cx + s * (h + 0.12), ro = s * Math.PI / 2;
      deco(0.75, 98, cx, 104, S, 0, blue); deco(0.75, 98, O, 104, cz, ro, blue);
      for (const d of [-3.3, -1.1, 1.1, 3.3]) { deco(1.5, 0.7, cx + d, 168.3, S, 0, dkS); deco(1.5, 0.7, O, 168.3, cz + d, ro, dkS); }
      for (const d of [-2.4, 0, 2.4]) hole(0.5, cx + d, 165.6 - d * 0.35, S, 0);
      for (const y of [165.2, 162.6, 160]) hole(0.45, O, y, cz, ro);
      deco(0.5, 77.5, s * 25.62, 123, 22.12, 0, dkS); // dunkle Fuge zum Kesselhaus
      const sl = canvasTex(16, 512, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 16, 512); for (let y = 6; y < 512; y += 14) { g.fillStyle = '#ffd9a0'; g.fillRect(3, y, 10, 6); } });
      glow(1.2, 110, sl, cx, 100, S + 0.15, 0, 0xffffff);
    }
    // Schriftzug am Südwestturm: weiße Tafel, darunter Antennen
    const rw = canvasTex(512, 256, (g) => { g.fillStyle = '#f4f5f6'; g.fillRect(0, 0, 512, 256); });
    { const im = new Image(); im.onload = () => { // Originallogo als Form, in RWE-Blau eingefärbt
        const c = document.createElement('canvas'); c.width = 420; c.height = Math.round(420 * im.height / im.width); const q = c.getContext('2d');
        q.drawImage(im, 0, 0, c.width, c.height); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#1d3f8f'; q.fillRect(0, 0, c.width, c.height);
        rw.image.getContext('2d').drawImage(c, 46, (256 - c.height) / 2); rw.needsUpdate = true; }; im.src = 'assets/logos/rwe.webp'; }
    const rm = M.shell(0xffffff); rm.map = rw; deco(10.4, 5.2, -32.55, 159.6, 23.68, 0, rm);
    { const l = []; for (let k = 0; k < 5; k++) l.push([[-37 + k * 2.2, 155.6, 23.6], [-37 + k * 2.2, 154.8, 25.4], 0.07], [[-37 + k * 2.2, 154, 25.4], [-37 + k * 2.2, 156.6, 25.4], 0.07]); bars(l, steel, 'haus', 5); }
    // kleine Fenster unter der Dachkante, drei Bullaugen übereinander an der Westseite
    const w = []; for (let x = -21; x <= 21; x += 6) w.push([x, 154, 22.08, 2.2, 1.6, 0.12]);
    boxes(w, M.shell(0x20262d), null);
    for (const y of [137, 124, 111]) for (const s of [-1, 1]) hole(2.8, s * 31.12, y, -29, s * Math.PI / 2, M.shell(0x26384a));
    // Aussichtsraum und Mast auf dem Dach
    { const gl = M.shell(0x5f7f92); gl.roughness = 0.1; const x0 = 2, x1 = 14, z0 = 9, z1 = 17;
      add(edges(mesh(new T.BoxGeometry(x1 - x0, 3, z1 - z0), gl, 'haus', { shell: true })), 8, 164, 13); span(x0 - 0.4, x1 + 0.4, 165.52, 165.9, z0 - 0.4, z1 + 0.4, paint(0xd9dde0), 'haus');
      const l = []; for (let x = x0; x <= x1; x += 2) for (const z of [z0 - 0.06, z1 + 0.06]) l.push([[x, 162.1, z], [x, 165.5, z], 0.09]); l.push([[17, 162, 10], [17, 176, 10], 0.14], [[15.8, 173, 10], [18.2, 173, 10], 0.07]); bars(l, steel, 'haus');
      rail(-24, 21.3, 24, 21.3, BH, 'haus'); rail(-24, 7, -24, 21.3, BH, 'haus'); rail(24, 7, 24, 21.3, BH, 'haus'); boxes([[-14, 163.4, -8, 9, 2.8, 5], [-14, 163.4, -20, 9, 2.8, 5], [14, 163.4, -14, 7, 2.8, 9]], lag, 'haus'); }
    glow(48, 6, winTex(24, 2, 0.6, 0.35, 9), 0, 154, 22.25, 0, 0xffffff); glow(40, 24, winTex(10, 6, 0.5, 0.2, 21), 0, 70, 33.25, 0, 0xffffff, 0.7);
  }

  /* ---------- Schwerbau, Maschinenhalle, Block mit der Leitwarte ---------- */
  // Baukörper mit viertelrunder Dachkante an der Südseite
  const roundHull = (x0, x1, z0, z1, h, r, hex, part, fest) => {
    const s = new T.Shape(); s.moveTo(-z0, 0.2); s.lineTo(-z0, h); s.lineTo(-(z1 - r), h); s.absarc(-(z1 - r), h - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-z1, 0.2); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, curveSegments: 16 }).rotateY(Math.PI / 2);
    const m = fest || M.shell(hex); if (!fest) m.roughness = 0.4; const q = mesh(g, m, part, { shell: true }); return add(fest ? q : edges(q), x0, 0, 0);
  };
  roundHull(-45, 50, 33.06, 52, 57, 8, petrol, 'haus');
  // Maschinenhalle: Im Skelett-Modus verschwindet die vordere Hälfte ganz, die hintere bleibt als feste Wand mit halbem Dach stehen.
  // Liegt das gewählte Bauteil hinter der Halle, verschwindet sie komplett (uW = 0)
  const HZ = 73, uW = { value: 1 }, kante = new T.Group(); G.add(kante); kante.visible = false;
  const offenM = (hex, map) => {
    const m = new T.MeshPhysicalMaterial({ color: hex, map: map || null, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.25, transparent: true, side: T.DoubleSide });
    m.onBeforeCompile = (sh) => { sh.uniforms.uX = XR; sh.uniforms.uW = uW;
      sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz;');
      sh.fragmentShader = 'uniform float uX, uW; varying vec3 vW;\n' + sh.fragmentShader.replace('#include <color_fragment>', `if (uX > .01 && (vW.z > ${(HZ + OZ).toFixed(1)} || uW < .5) && vW.y > 38. * (1. - uX * 1.06)) discard;
        #include <color_fragment>
        if (!gl_FrontFacing) diffuseColor.rgb = vec3(.66, .69, .7) * (1. - .16 * step(.9, fract(vW.x / 1.2))) * (1. - .3 * step(.97, fract(vW.y / 5.2)));`); }; // innen helles Trapezblech
    m.customProgramCacheKey = () => 'halle'; m.forceSinglePass = true; return m;
  };
  // Vordere Gehäusehälften: erst durchsichtig, im Skelett-Modus dann ganz weg
  const WEG = [], weg = (o) => { WEG.push(o); return o; };
  const wegbar = (o) => { o.userData.schnitt = true; o.renderOrder = -1; return o; };
  { const h = roundHull(-43.7, 56.3, 52.06, 95, 36, 7, petrol, 'haus', offenM(petrol)); wegbar(h);
    const km = paint(0xe3e7ea), K = (x0, x1, y0, y1) => kante.add(at(new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, 0.4), km), (x0 + x1) / 2, (y0 + y1) / 2, HZ - 0.2)); // helle Schnittkante
    K(-43.7, 56.3, 35.65, 36.05); K(-43.74, -43.3, 0.2, 35.65); K(55.9, 56.34, 0.2, 35.65); }
  {
    // Südfassade der Halle: weißes Wellenfeld mit drei Bullaugen, rechts blaugrau
    const t = canvasTex(2048, 576, (g) => {
      g.fillStyle = '#1d4f63'; g.fillRect(0, 0, 2048, 576); // weißes Feld: oben breit, links schräg eingezogen, unten schmal bis zum Boden
      g.fillStyle = '#eceeee'; g.beginPath(); g.moveTo(450, 0); g.lineTo(470, 60); g.quadraticCurveTo(490, 110, 540, 150); g.lineTo(700, 290); g.quadraticCurveTo(750, 340, 750, 410); g.lineTo(750, 576); g.lineTo(1110, 576); g.lineTo(1110, 380); g.quadraticCurveTo(1112, 330, 1150, 270); g.quadraticCurveTo(1190, 220, 1190, 160); g.lineTo(1190, 0); g.closePath(); g.fill();
      for (const x of [690, 850, 1010]) { g.fillStyle = '#1b8c97'; g.beginPath(); g.arc(x, 132, 40, 0, TAU); g.fill(); g.fillStyle = '#175863'; g.beginPath(); g.arc(x, 132, 33, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.07)'; for (let x = 0; x < 2048; x += 20) g.fillRect(x, 0, 2, 576);
    });
    wegbar(add(mesh(new T.PlaneGeometry(99.6, 28), offenM(0xffffff, t), 'haus', { shell: true }), 6.3, 14.6, 95.12));
    const ho = canvasTex(512, 144, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 144); g.fillStyle = '#ffdca8'; for (const x of [172, 212, 252]) { g.beginPath(); g.arc(x, 33, 8, 0, TAU); g.fill(); } g.fillStyle = 'rgba(255,220,170,.10)'; g.fillRect(0, 0, 512, 144); });
    glow(99.6, 28, ho, 6.3, 14.6, 95.25, 0, 0xffffff);
    // Weiße Bahnen laufen über die runde Dachkante von Halle und Schwerbau weiter
    { const bahn = (x0, x1, z0, z1, h, q, m) => { const e = 0.07, sh = new T.Shape(); sh.moveTo(-z0, h - 0.3); sh.lineTo(-z0, h + e); sh.lineTo(-(z1 - q), h + e); sh.absarc(-(z1 - q), h - q, q + e, Math.PI / 2, Math.PI, false); sh.lineTo(-(z1 + e), h - q - 0.05); sh.lineTo(-(z1 - 0.3), h - q - 0.05); sh.lineTo(-(z1 - 0.3), h - q); sh.absarc(-(z1 - q), h - q, q - 0.3, Math.PI, Math.PI / 2, true); sh.closePath();
      return add(mesh(new T.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false, curveSegments: 16 }).rotateY(Math.PI / 2), m, 'haus', { shell: true }), x0, 0, 0); };
      wegbar(bahn(-21.6, 14.4, 86, 95, 36, 7, offenM(0xeceeee))); const m = M.shell(0xeceeee); m.roughness = 0.45; bahn(-30, 8, 42, 52, 57, 8, m); }
    // Block mit der Leitwarte: schließt direkt an das Westende der Halle an. Hinten petrolfarben, darauf ein weißer Aufbau
    // mit rundem Kopf, davor das türkise Halbrund mit vier Bürogeschossen auf Stützen (nach Toms Fotos)
    prism([0.2, 31].map((y) => [y, [[-70, 30], [-45.06, 30], [-45.06, 52.03], [-43.73, 52.03], [-43.73, 90], [-70, 90]]]), [skin('#1d4f63'), M.shell(0x7d858b)], 'haus');
    const kopf = Array.from({ length: 25 }, (_, k) => { const q = Math.PI * k / 24; return [-58.5 + Math.cos(q) * 6.8, 100 + Math.sin(q) * 6.8]; }), wS = skin('#e4e7e8'), wD = M.shell(0x8d949a);
    prism([[24.02, [...kopf, [-65.3, 90.02], [-51.7, 90.02]]], [37.5, [...kopf, [-65.3, 90.02], [-51.7, 90.02]]]], [wS, wD], 'haus');
    prism([31.02, 37.5].map((y) => [y, [[-65.3, 34], [-47, 34], [-47, 90], [-65.3, 90]]]), [wS, wD], 'haus');
    const bt = (rx) => canvasTex(128, 320, (g) => { g.fillStyle = '#1b8c97'; g.fillRect(0, 0, 128, 320); for (let k = 0; k < 4; k++) { const y = 26 + k * 77; g.fillStyle = '#145a66'; g.fillRect(0, y - 3, 128, 36); g.fillStyle = '#1c2a33'; g.fillRect(3, y, 122, 30); for (let q = 0; q < 4; q++) { if ((k * 5 + q * 3) % 4 !== 1) { g.fillStyle = '#b9c6c9'; g.fillRect(6 + q * 30, y + 2, 26, (k + q) % 3 ? 26 : 14); } } } }, rx, 1);
    const bs = (rx) => { const q = M.shell(0xffffff); q.map = bt(rx); return q; }, rf = M.shell(0x8d949a);
    add(edges(mesh(new T.BoxGeometry(26, 19.4, 14.9), [bs(3), bs(3), rf, rf, bs(5), bs(5)], 'haus', { shell: true })), -57, 14.3, 97.5);
    add(mesh(new T.CylinderGeometry(13, 13, 19.4, 56, 1, false, -Math.PI / 2, Math.PI), [bs(6), rf, rf], 'haus', { shell: true }), -57, 14.3, 105);
    hull(-68, -46, 0.2, 4.58, 90.1, 101, '#c9c5bb', 'haus');
    const l = []; for (const z of [92.5, 98.5, 104]) for (const x of [-69, -45]) l.push([[x, 0.1, z], [x, 4.58, z], 0.45]);
    for (let q = 0.35; q < 3; q += 0.49) l.push([[-57 + Math.cos(q) * 11.6, 0.1, 105 + Math.sin(q) * 11.6], [-57 + Math.cos(q) * 11.6, 4.58, 105 + Math.sin(q) * 11.6], 0.45]); bars(l, con, 'haus', 16);
    for (let k = 0; k < 7; k++) { const q = Math.PI * (k + 0.5) / 7; glow(5.7, 19, winTex(5, 4, 0.9, 0.42, 7 + k), -57 + Math.cos(q) * 13.05, 14.3, 105 + Math.sin(q) * 13.05, Math.PI / 2 - q, 0xffffff, 0.9); }
    glow(14, 19, winTex(9, 4, 0.9, 0.42, 7), -70.15, 14.3, 97.5, -Math.PI / 2, 0xffffff, 0.9);
    // Schaltanlagengebäude 2 neben der Rauchgasreinigung
    hull(-26, -11, 0.2, 26, -171, -130, '#2b8f96', 'haus');
  }

  /* ================= Bekohlung ================= */
  const ZBL = []; // Leitungen, die nur Pfeile bekommen
  const coalM = new T.MeshStandardMaterial({ color: 0x4a3323, roughness: 1 }), belt = paint(0x1c1d1f, { roughness: 0.9 });
  const tr = paint(0x2f3a46, { metalness: 0.4 });
  const gal = (len) => { const m = M.shell(0xffffff); m.map = canvasTex(128, 64, (g) => { g.fillStyle = '#a9b0b7'; g.fillRect(0, 0, 128, 64); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, 2, 64); g.fillStyle = '#23303b'; g.beginPath(); g.arc(64, 28, 11, 0, TAU); g.fill(); }, Math.max(1, Math.round(len / 8)), 1); return m; };
  // Förderbrücke zwischen zwei Punkten (Bandmitte), entlang x oder z, mit Fachwerk darunter
  const bridge = (a, b, w = 5, h = 4.2, truss = true) => {
    const A = V3(...a), B = V3(...b), d = B.clone().sub(A), L = d.length(), g = new T.Group(); g.position.copy(A).addScaledVector(d, 0.5);
    const ry = Math.atan2(-d.z, d.x), pitch = Math.asin(d.y / L); g.rotation.order = 'YXZ'; g.rotation.y = ry; g.rotation.z = pitch; G.add(g);
    const sd = gal(L), e = M.shell(0x8d949b);
    g.add(edges(at(mesh(new T.BoxGeometry(L, h, w), [e, e, e, e, sd, sd], 'bekohlung', { shell: true }), 0, h / 2 - 1.2, 0)));
    g.add(at(mesh(new T.BoxGeometry(L - 0.4, 0.25, 2), belt, 'bekohlung'), 0, -0.2, 0));
    if (truss) { const n = Math.max(1, Math.round(L / 6)), l = [];
      for (const z of [-w / 2 + 0.25, w / 2 - 0.25]) { l.push([[-L / 2, -3.6, z], [L / 2, -3.6, z], 0.2]); for (let k = 0; k < n; k++) { const x0 = -L / 2 + L * k / n, x1 = x0 + L / n; l.push([[x0, -3.6, z], [(x0 + x1) / 2, -1.35, z], 0.12], [[(x0 + x1) / 2, -1.35, z], [x1, -3.6, z], 0.12]); } }
      const im = bars(l, tr, 'bekohlung'); g.add(im); }
  };
  const c0 = [-245, 4, -227], c1 = [-176, 4, -227], c2 = [-63.4, 34, -227], c3 = [-52, 34, -218.6], c4 = [-52, 76, -46.4];
  bridge(c0, c1); bridge(c1, c2); bridge(c3, c4);
  hull(-63, -48, 15, 43, -235, -219, '#a9b0b7', 'bekohlung');
  { const l = []; for (const x of [-62, -49]) for (const z of [-234, -220]) l.push([[x, 0, z], [x, 15, z], 0.5]); l.push([[-62, 1, -220], [-49, 14, -220], 0.2], [[-49, 1, -220], [-62, 14, -220], 0.2], [[-62, 1, -234], [-49, 14, -234], 0.2], [[-49, 1, -234], [-62, 14, -234], 0.2]);
    const yAt = (z) => 34 + (c4[1] - 34) * (z + 218.6) / 172.2 - 3.9;
    for (const z of [-186, -152, -121, -92]) { const y = yAt(z); for (const s of [-1, 1]) l.push([[-52 + s * 4.2, 0, z], [-52 + s * 2.2, y, z], 0.4]); for (let q = 8; q < y - 6; q += 10) { const f = (v) => 4.2 - 2 * v / y; l.push([[-52 - f(q), q, z], [-52 + f(q), q, z], 0.18], [[-52 - f(q), q, z], [-52 + f(q + 9), q + 9, z], 0.14]); } }
    for (const x of [-140, -112, -86]) { const y = 4 + 30 * (x + 176) / 112.6 - 3.9; for (const z of [-229.3, -224.7]) l.push([[x, 0, z], [x, y, z], 0.35]); }
    bars(l, tr, 'bekohlung', 8); const sw = []; for (let x = -230; x < -178; x += 12) sw.push([x, 0.22, -227, 1.2, 0.3, 6]); boxes(sw, con, 'bekohlung'); }
  hull(-57, -45.06, 0.2, 84, -46, -34, '#8d959d', 'bekohlung'); // Übergabeturm am Kesselhaus
  // Bänder am Kessel: Im Turm teilt sich der Strom. Ein Band läuft hinten quer zur Ostseite. Über jeder Bunkerreihe liegt ein Verteilband
  const QY = 74.4, VY = 72.2, KZW = -14.3, KZO = -1.7; // Höhe der Querbänder und der Verteilbänder, Stellung der Abwurfwagen
  const band = (a, b, h, w = 3) => { // schlanker Bandgang ohne Fachwerk: Gurt mit seitlichen Mulden und Trommeln
    const ax = Math.abs(a[0] - b[0]) > 0.1, L = ax ? Math.abs(b[0] - a[0]) : Math.abs(b[2] - a[2]), cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2, y = a[1], e = M.shell(0x9aa3ab), B = (l, hh, d, m, dy, dz, o) => { const q = mesh(new T.BoxGeometry(ax ? l : d, hh, ax ? d : l), m, 'bekohlung', o); return add(q, ax ? cx : cx + dz, y + dy, ax ? cz + dz : cz); };
    edges(B(L, h, w, e, h / 2 - 0.9, 0, { shell: true })); B(L - 1, 0.12, 1.1, belt, 0, 0); for (const s of [-1, 1]) { const q = B(L - 1, 0.1, 0.62, belt, 0.17, s * 0.8); if (ax) q.rotation.x = -s * 0.6; else q.rotation.z = s * 0.6; B(L - 0.6, 0.18, 0.12, tr, -0.35, s * 0.95); }
    const l = []; for (let q = 1; q < L; q += 2.4) l.push(ax ? [[cx - L / 2 + q, y - 0.2, cz - 0.95], [cx - L / 2 + q, y - 0.2, cz + 0.95], 0.09] : [[cx - 0.95, y - 0.2, cz - L / 2 + q], [cx + 0.95, y - 0.2, cz - L / 2 + q], 0.09]); bars(l, steel, 'bekohlung', 8);
    for (const s of [-1, 1]) { const g = new T.CylinderGeometry(0.36, 0.36, 1.7, 20); ax ? g.rotateX(Math.PI / 2) : g.rotateZ(Math.PI / 2); add(mesh(g, steel, 'bekohlung'), ax ? cx + s * (L / 2 - 0.6) : cx, y - 0.32, ax ? cz : cz + s * (L / 2 - 0.6)); } };
  band([-52, 76, -46], [-52, 76, -36], 3.2); band([-54, QY, -44], [39.4, QY, -44], 2.3); band([-54, QY, -37.6], [-36.6, QY, -37.6], 2.3);
  band([-38, VY, -39.2], [-38, VY, 10], 2.1); band([38, VY, -45.4], [38, VY, 10], 2.1);
  // Abwurfwagen: fährt auf dem Verteilband hin und her und füllt einen Bunker nach dem anderen
  for (const [x, z] of [[-38, KZW], [38, KZO]]) { const g = paint(0xf0b81a, { roughness: 0.4 }); for (const s of [-1, 1]) { span(x + s * 1.2 - 0.08, x + s * 1.2 + 0.08, VY - 0.1, VY + 0.75, z - 1.5, z + 1.5, g, 'bekohlung'); for (const d of [-1.1, 1.1]) cylX(x + s * 1.2 - 0.12, x + s * 1.2 + 0.12, VY - 0.25, z + d, 0.22, dk, 'bekohlung', 14); } cylX(x - 1.1, x + 1.1, VY + 0.45, z + 0.9, 0.3, steel, 'bekohlung', 18); }
  // Kessel: Mitte (0, KM), innen 26 × 26 m. Acht Mühlen, zwei an jeder Wand, gespeist aus acht Kohlebunkern
  const KM = -8, KH0 = 13, KT = 146, MV = 6.3, BZ4 = [-30.8, KM - MV, KM + MV, 5.6];
  const ZP = 'zuteiler', ZY = 32.55, zutW = [], fallW = [], AUS = 1; // AUS: Reservemühle Nummer 1 steht offen, zu ihr läuft keine Kohle
  {
    const bk = M.shell(0x6f7d8a), zs = M.shell(0x7a8792), bod = paint(0x3c464f, { metalness: 0.4 }), sch = paint(0x9aa3ab, { metalness: 0.5 }), rip = [];
    for (const s of [-1, 1]) {
      BZ4.forEach((z, i) => {
        const a = s < 0 ? [-43.4, -32.6] : [32.6, 43.4], b = s < 0 ? [-39, -37] : [37, 39], hw = 2.9, zc = i === 3 ? 6.6 : z; // vorderster Bunker rückt etwas nach Süden
        loft('y', [a[0], a[1], zc - hw, zc + hw, 50], [a[0], a[1], zc - hw, zc + hw, 68], bk, ZP, true); loft('y', [b[0], b[1], zc - 1, zc + 1, 34.6], [a[0], a[1], zc - hw, zc + hw, 49.98], bk, ZP, true);
        // Füllung: im Trichter und im Schacht, oben ein Schüttkegel
        const f = 62 + ((i * 5 + (s > 0 ? 3 : 0)) % 7) * 0.6, m = s * 38; loft('y', [b[0] + 0.1, b[1] - 0.1, zc - 0.9, zc + 0.9, 34.7], [a[0] + 0.2, a[1] - 0.2, zc - hw + 0.2, zc + hw - 0.2, 50], coalM, ZP, false); loft('y', [a[0] + 0.2, a[1] - 0.2, zc - hw + 0.2, zc + hw - 0.2, 50.02], [a[0] + 0.2, a[1] - 0.2, zc - hw + 0.2, zc + hw - 0.2, f], coalM, ZP, false); loft('y', [a[0] + 0.2, a[1] - 0.2, zc - hw + 0.2, zc + hw - 0.2, f + 0.02], [m - 0.8, m + 0.8, zc - 0.5, zc + 0.5, f + 2.4], coalM, ZP, false);
        for (const y of [52, 56, 60, 64]) for (const [d, w] of [[-hw - 0.12, 10.8], [hw + 0.12, 10.8]]) rip.push([m, y, zc + d, w, 0.3, 0.2]);
        span(m - 1.25, m + 1.25, 34, 34.55, zc - 1.25, zc + 1.25, sch, ZP); // Absperrschieber unter dem Bunker
      });
      // Zuteiler: geschlossene Tröge, in denen eine Kette mit Mitnehmern die Kohle zum Rücksaugeschacht zieht
      const X = (u0, u1) => (s < 0 ? [-u1, -u0] : [u0, u1]), trog = (u0, u1, z0, z1) => { const [x0, x1] = X(u0, u1); add(edges(mesh(new T.BoxGeometry(x1 - x0, 2.1, z1 - z0), zs, ZP, { shell: true })), (x0 + x1) / 2, 32.85, (z0 + z1) / 2); span(x0 + 0.1, x1 - 0.1, 31.84, 32, z0 + 0.1, z1 - 0.1, bod, ZP); };
      const A = (u, z) => [s * u, ZY, z];
      BZ4.forEach((z, i) => { const zc = i === 3 ? 7.6 : i ? z : -30.4, off = s > 0 && i === 1 + AUS;
        if (i === 1 || i === 2) { trog(23.85, 40, zc - 1.1, zc + 1.1); if (!off) { zutW.push([A(38, zc), A(23.6, zc)]); fallW.push([s * 22.4, zc]); } }
        if (i === 0) { trog(MV + 1.45, 40, zc - 1.1, zc + 1.1); zutW.push([A(38, zc), A(7.4, zc)]); fallW.push([s * MV, zc]); }
        if (i === 3) { trog(11.1, 40, 6.5, 8.7); trog(11.1, 13.3, 8.72, 15.5); trog(MV + 1.45, 11.08, 13.3, 15.5); zutW.push([A(38, zc), A(12.2, zc)], [A(12.2, zc), A(12.2, 14.4)], [A(12.2, 14.4), A(7.4, 14.4)]); fallW.push([s * MV, 14.4]); } });
      { const l = []; for (const z of [-31.9, -29.3, -12.9, -3.1, 6.3, 8.9]) for (const u of [30.4, 41]) l.push([[s * u, 28.6, z], [s * u, 31.8, z], 0.12]); bars(l, tr, ZP); span(...X(29.8, 41.6), 28.3, 28.6, -33.6, 9.6, M.shell(0x8f9498), ZP).userData.shell = true; }
    }
    boxes(rip, tr, ZP);
  }
  /* Kohle und Mitnehmer: Strecken [a, b], die Teile wandern mit gleichem Abstand. fall = freier Fall mit wachsendem Tempo */
  const rq = Array.from({ length: 16 }, (_, i) => new T.Quaternion().setFromEuler(new T.Euler(i * 1.3, i * 2.1, i * 0.7))), Q0 = new T.Quaternion();
  const cm4 = new T.Matrix4(), cp3 = V3(0, 0, 0), cs3 = V3(1, 1, 1), KOHL = [];
  const zug = (list, geo, mat, part, { gap = 1.15, sp = 1, size = 1, streu = 0.26, fall = false, starr = false, lift = 0.22 } = {}) => {
    const P = list.map(([a, b]) => { const d = V3(...b).sub(V3(...a)); return { a: V3(...a), d, n: Math.max(3, Math.round(d.length() / gap)) }; }), N = P.reduce((q, p) => q + p.n, 0);
    const im = new T.InstancedMesh(geo, mat, N); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; G.add(reg(im, part));
    const lay = (ph) => { let i = 0; for (const p of P) for (let k = 0; k < p.n; k++, i++) { let f = ((k + ph * sp / gap) % p.n) / p.n; if (fall) f = f * f; cp3.copy(p.a).addScaledVector(p.d, f); const o = ((k * 7) % 5 - 2) * streu, x = Math.abs(p.d.x) > Math.abs(p.d.z);
      if (starr) { cs3.set(x ? 1 : 12, 1, x ? 12 : 1); im.setMatrixAt(i, cm4.compose(cp3, Q0, cs3)); continue; }
      cp3.y += lift; if (fall) { cp3.x += o; cp3.z += ((k * 3) % 5 - 2) * streu; } else if (x) cp3.z += o; else cp3.x += o; const q = (0.75 + (k % 4) * 0.14) * size; cs3.set(q, q * 0.75, q); im.setMatrixAt(i, cm4.compose(cp3, rq[k % 16], cs3)); } im.instanceMatrix.needsUpdate = true; };
    lay(0); im.computeBoundingSphere(); KOHL.push(lay); return im;
  };
  const brocken = new T.DodecahedronGeometry(0.62, 0);
  zug([[c0, c1]], brocken, coalM, 'bekohlung', { gap: 2.2 });
  zug([[c1, c2], [c3, c4], [[-52, 76, -46.4], [-52, 76, -37.6]], [[-52, QY, -44], [38, QY, -44]], [[-52, QY, -37.6], [-38, QY, -37.6]], [[-38, VY, -37.6], [-38, VY, KZW]], [[38, VY, -44], [38, VY, KZO]]], brocken, coalM, 'bekohlung');
  zug([[[-52, 75.6, -44], [-52, 74.7, -44]], [[-52, 75.6, -37.6], [-52, 74.7, -37.6]], [[-38, 74, -37.6], [-38, 72.6, -37.6]], [[38, 74, -44], [38, 72.6, -44]], [[-38, 71.8, KZW], [-38, 65.5, KZW]], [[38, 71.8, KZO], [38, 65.5, KZO]]], brocken, coalM, 'bekohlung', { gap: 0.7, sp: 1.6, fall: true });
  zug(zutW, brocken, coalM, ZP, { gap: 0.75, sp: 0.5, size: 0.72, streu: 0.3, lift: 0 }); zug(zutW, new T.BoxGeometry(0.1, 0.34, 0.15), steel, ZP, { gap: 1.5, sp: 0.5, starr: true });
  zug(fallW.map(([x, z]) => [[x, 32.4, z], [x, 7.4, z]]), brocken, coalM, ZP, { gap: 1.1, sp: 2.4, size: 0.5, streu: 0.34, fall: true });
  const layCoal = () => { for (const f of KOHL) f(coalPh); }; let coalPh = 0;

  /* ================= Kohlebunker mit Zug: Grabenbunker neben dem Kraftwerk, 200 m lang ================= */
  {
    const n0 = G.children.length, B = 'bunker', gr = paint(0x9b978e, { roughness: 0.9 }), gr2 = paint(0x86827a, { roughness: 0.9 }), GZ = -6, l2 = [], bx = [];
    const wand = (pts) => { const g = new T.BufferGeometry(), [a, b, c0, d] = pts; g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c0, ...a, ...c0, ...d], 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(12), 2)); g.computeVertexNormals(); const m = gr.clone(); m.side = T.DoubleSide; G.add(mesh(g, m, B)); };
    for (const s of [-1, 1]) { wand([[-100, 0.1, s * 20], [100, 0.1, s * 20], [100, -12, s * 14], [-100, -12, s * 14]]); wand([[s * 100, 0.1, -20], [s * 100, 0.1, 20], [s * 100, -12, 14], [s * 100, -12, -14]]);
      span(-101.2, 101.2, 0.13, 0.9, s * 20.7 - 0.6, s * 20.7 + 0.6, gr2, B); } span(100.1, 101.2, 0.13, 0.9, -20.08, 20.08, gr2, B); span(-101.2, -100.1, 0.13, 0.9, 0, 20.08, gr2, B); span(-101.2, -100.1, 0.13, 0.9, -20.08, -9, gr2, B);
    span(-100, 100, -12.3, -12, -14, 14, gr2, B);
    // Gleisträger auf Pfeilern mit Kragarmen, darunter und daneben die Kohle
    span(-100, 104, -1.5, 0.3, GZ - 1.6, GZ + 1.6, gr2, B); for (let x = -93.75; x < 100; x += 12.5) { bx.push([x, -7.35, GZ, 1.6, 9.3, 1.8], [x, -2.1, GZ, 1.4, 1.18, 7]); l2.push([[x, -1.5, GZ - 3.3], [x, 7.2, GZ - 3.3], 0.16], [[x, 6.9, GZ - 3.3], [x, 6.9, GZ + 0.4], 0.09]); } boxes(bx, gr, B);
    l2.push([[-265, 6.6, GZ], [104, 6.6, GZ], 0.05]); for (let x = -250; x < -100; x += 25) l2.push([[x, 0, GZ - 3.6], [x, 7.2, GZ - 3.6], 0.16], [[x, 6.9, GZ - 3.6], [x, 6.9, GZ + 0.4], 0.09]); bars(l2, steel, B);
    for (const d of [-0.72, 0.72]) span(-265, 103.5, 0.5, 0.66, GZ + d - 0.06, GZ + d + 0.06, steel, B); { const sw = []; for (let x = -264.5; x < 103; x += 1.4) sw.push([x, 0.41, GZ, 0.3, 0.18, 2.5]); boxes(sw, paint(0x5b554c, { roughness: 1 }), B); } span(103.6, 104.4, 0.3, 1.9, GZ - 1.3, GZ + 1.3, paint(0xb3261e), B);
    { const NX = 90, NZ = 26, pos = [], ix = [], h = (x, z) => { const e = Math.min(1, (100 - Math.abs(x)) / 9), a = Math.max(-3 - Math.abs(z - (GZ - 6)) * 0.62, -3 - Math.abs(z - (GZ + 6)) * 0.62), w = Math.sin(x * 0.13 + 1) * 0.9 + Math.sin(x * 0.31 + z * 0.5) * 0.45 - (x > 20 && x < 62 && z > -2 ? 3 * Math.sin((x - 20) / 42 * Math.PI) : 0); return Math.max(-11.9, -12 + (a + w + 12) * Math.pow(e, 0.6)); };
      for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const x = -99.8 + 199.6 * i / NX, t = j / NZ * 2 - 1; let z = t * 17, y = h(x, z); const lim = 14 + 6 * (y + 12) / 12.1; z = Math.max(-lim + 0.02, Math.min(lim - 0.02, z)); pos.push(x, y, z); }
      for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const a = i * (NZ + 1) + j, b = a + NZ + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(ix); const g2 = g.toNonIndexed(); g2.computeVertexNormals(); G.add(mesh(g2, new T.MeshStandardMaterial({ color: 0x4a3323, roughness: 1, flatShading: true }), B)); }
    // Zug: Elektrolok und 14 Wagen
    { const rot = paint(0xa8322b, { roughness: 0.45 }), hell = paint(0xe4e2da, { roughness: 0.5 }), wa = paint(0x6d5a4c, { roughness: 0.8 }), glas = paint(0x1a2530, { roughness: 0.15 }), rad = [], rah = [], spant = [];
      const lok = (x) => { span(x - 9.4, x + 9.4, 1.5, 2, GZ - 1.45, GZ + 1.45, dk, B); for (const s of [-1, 1]) loft('y', [x + (s < 0 ? -9 : 2.4), x + (s < 0 ? -2.4 : 9), GZ - 1.35, GZ + 1.35, 2.02], [x + (s < 0 ? -8.6 : 2.4), x + (s < 0 ? -2.4 : 8.6), GZ - 1.15, GZ + 1.15, 3.7], rot, B, false);
        span(x - 2.38, x + 2.38, 2.02, 3.1, GZ - 1.5, GZ + 1.5, rot, B); span(x - 2.3, x + 2.3, 3.12, 4.1, GZ - 1.42, GZ + 1.42, glas, B); span(x - 2.5, x + 2.5, 4.12, 4.4, GZ - 1.55, GZ + 1.55, hell, B); bars([[[x - 1, 4.4, GZ], [x + 0.8, 5.5, GZ], 0.07], [[x + 0.8, 5.5, GZ], [x - 0.6, 6.5, GZ], 0.07], [[x - 0.6, 6.52, GZ - 0.8], [x - 0.6, 6.52, GZ + 0.8], 0.06]], steel, B);
        for (const d of [-7, -4.4, 4.4, 7]) for (const s of [-1, 1]) rad.push([[x + d, 1.2, GZ + s * 0.66], [x + d, 1.2, GZ + s * 0.8], 0.56]); };
      lok(91.5);
      for (let i = 0; i < 14; i++) { const x = 74.8 - i * 13; loft('y', [x - 5.6, x + 5.6, GZ - 1.15, GZ + 1.15, 1.75], [x - 6, x + 6, GZ - 1.6, GZ + 1.6, 4.15], wa, B, false); loft('y', [x - 5.8, x + 5.8, GZ - 1.45, GZ + 1.45, 4.17], [x - 4.4, x + 4.4, GZ - 0.4, GZ + 0.4, 4.75], coalM, B, false); rah.push([x, 1.5, GZ, 12.5, 0.4, 1.5]);
        for (let q = -5; q <= 5; q += 2) for (const s of [-1, 1]) spant.push([[x + q, 1.85, GZ + s * 1.22], [x + q, 4.15, GZ + s * 1.66], 0.08]); for (const d of [-4.8, -3, 3, 4.8]) for (const s of [-1, 1]) rad.push([[x + d, 1.13, GZ + s * 0.66], [x + d, 1.13, GZ + s * 0.8], 0.48]); }
      bars(rad, dk, B, 16); boxes(rah, dk, B); bars(spant, paint(0x54443a), B); }
    // Bunkerbagger auf Schienen neben dem Graben: Der Ausleger mit der Eimerkette greift in die Kohle und gibt sie auf das Band
    for (const z of [23.4, 28.6]) span(-100, 103, 0.13, 0.42, z - 0.1, z + 0.1, steel, B);
    for (const x of [-66, 4, 74]) { const ge = paint(0xe0b22a, { roughness: 0.5 }), k0 = [x, 6.2, 24.5], k1 = [x, -8.4, 0.5], e = []; span(x - 5, x + 5, 0.9, 2.2, 23, 29, dk, B); for (const q of [-4, 4]) for (const z of [23.4, 28.6]) e.push([[x + q, 0.8, z - 0.25], [x + q, 0.8, z + 0.25], 0.38]); bars(e, steel, B, 16);
      span(x - 3.6, x + 3.6, 2.22, 7.4, 24.6, 28.8, ge, B, 0.15); span(x - 3.7, x + 3.7, 7.42, 7.8, 24.4, 29, paint(0xd9dde0), B); span(x + 3.62, x + 5.2, 3.6, 6, 22.6, 25.4, paint(0x24303a, { roughness: 0.2 }), B); const st = [], n = 18; for (const s of [-1, 1]) for (const d of [-0.45, 0.45]) st.push([[k0[0] + s * 0.9, k0[1] + d, k0[2]], [k1[0] + s * 0.9, k1[1] + d, k1[2]], 0.13]); bars(st, ge, B);
      const ei = []; for (let q = 0; q <= n; q++) { const f = q / n; ei.push([x, k0[1] + (k1[1] - k0[1]) * f - 1, k0[2] + (k1[2] - k0[2]) * f, 1.5, 0.7, 0.7]); } boxes(ei, dk, B); bars([[[x, 7.8, 27], [x, 13, 25], 0.2], [[x, 13, 25], [x, 0.2, 14.6], 0.08]], ge, B); }
    // Abzugsband am Rand, überdacht, bis unter das Band zum Verteilbunker
    span(-98, 108, 1.2, 1.4, 32, 34, belt, B); span(-98, 108, 4.2, 4.4, 31.2, 34.8, paint(0x9aa3ab), B); { const e = []; for (let x = -97; x <= 107; x += 8.5) for (const z of [31.4, 34.6]) e.push([[x, 0.1, z], [x, 4.2, z], 0.12]); bars(e, tr, B); }
    zug([[[-97, 1.42, 33], [107, 1.42, 33]]], new T.DodecahedronGeometry(0.62, 0), coalM, B, { gap: 1.6, size: 0.9, sp: 0.8 });
    const BG = new T.Group(); BG.position.set(GBX, 0, GBZ); BG.rotation.y = GBA; for (const o of G.children.slice(n0)) BG.add(o); G.add(BG);
    // Verteilbunker am Beginn der Förderstrecke
    const [bx0, bz0] = GB(106, 33); hull(-267, -237, 0.2, 30, -240, -214, '#5e7680', B); hull(-262, -242, 30.02, 36, -236, -218, '#c9ced1', B); hull(bx0 - 4, bx0 + 4, 0.2, 8, bz0 - 4, bz0 + 4, '#a9b0b7', B); bridge([bx0, 5, bz0 - 4], [bx0, 21, -213.5]);
  }

  /* ================= Kessel: Aufbau nach dem Schnittmodell im Kraftwerk (Video) =================
     Im Schnitt von Westen: unten der Trichter, darüber die leere Brennkammer, dann die Heizflächenbündel mit seitlichen
     Kammern für die Sammler, oben die Rauchgashaube, die schräg nach hinten in den Fallzug führt. */
  const ZN = KM - KH0, ZS = KM + KH0; // Innenkanten Rückwand (Nord) und Vorderwand (Süd)
  const FT = 84, fires = [], rotEl = [];
  const wandK = (k) => (u, y, v) => (k === 0 ? [u, y, KM + v] : k === 1 ? [-u, y, KM + v] : k === 2 ? [v, y, KM + u] : [v, y, KM - u]); // vier Wände: Ost, West, Süd, Nord
  const wbox = (k, u0, u1, y0, y1, v0, v1, mat, part) => { const a = wandK(k)(u0, y0, v0), b = wandK(k)(u1, y1, v1); return span(Math.min(a[0], b[0]), Math.max(a[0], b[0]), y0, y1, Math.min(a[2], b[2]), Math.max(a[2], b[2]), mat, part); };
  const cut = paint(0xe9ecee, { roughness: 0.35, side: T.DoubleSide }), grid = paint(0x8f989f);
  const keep = (hex, o = {}) => { const m = new T.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.35, side: T.DoubleSide, ...o }); m.userData.keepColor = true; return m; };
  // Kammern für die Sammler: [Wand −1 hinten / +1 vorn, unten, oben]
  const KAM = [[1, 84.2, 86.6], [-1, 88, 94.8], [1, 95.6, 101.8], [-1, 101, 107.4], [1, 107.2, 109.8], [1, 112.2, 114.6], [-1, 112.4, 121], [-1, 124.6, 127.4], [1, 126.8, 133.6], [-1, 129.6, 131.8]], KD = 3.7;
  {
    // Vorder- und Rückwand mit den Kammern, als Bleche mit sichtbarer Schnittkante
    const side = (s, yTop) => { const z = s > 0 ? ZS + 0.16 : ZN - 0.16, x0 = -13.15, x1 = 13.3; let y = 24;
      for (const [, a, b] of KAM.filter((q) => q[0] === s)) { plate(z, y, z, a, x0, x1, 0.32, cut, 'kessel'); plate(z, a, z + s * KD, a, x0, x1, 0.32, cut, 'kessel'); plate(z + s * KD, a, z + s * KD, b, x0, x1, 0.32, cut, 'kessel'); plate(z + s * KD, b, z, b, x0, x1, 0.32, cut, 'kessel'); y = b; }
      plate(z, y, z, yTop, x0, x1, 0.32, cut, 'kessel'); };
    side(1, KT); side(-1, 138.6);
    // Innenseiten: Rohrwand, unten Verdampfer (grün), nach oben heißer Dampf (rot), wie im Schnittmodell
    const lin = canvasTex(256, 1024, (g) => { const gr = g.createLinearGradient(0, 1024, 0, 0); for (const [p, q] of [[0, '#1d7a34'], [0.2, '#22803a'], [0.29, '#3a6a38'], [0.4, '#7c4a3c'], [0.49, '#a03838'], [0.8, '#a83a30'], [1, '#5c4636']]) gr.addColorStop(p, q); g.fillStyle = gr; g.fillRect(0, 0, 256, 1024);
      for (let x = 0; x < 256; x += 4) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, 0, 1.4, 1024); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x + 2, 0, 1, 1024); } });
    const lm = keep(0xffffff, { map: lin, roughness: 0.7, metalness: 0.15 }); lm.userData.keepColor = false; lm.userData.lampMat = true;
    span(13.0, 13.3, 24, KT, ZN, ZS, lm, 'kessel'); { const l2 = lm.clone(); l2.userData.lampMat = true; l2.color.set(0x9a9a9a); l2.map = lin.clone(); l2.map.repeat.set(1, 0.49); l2.map.needsUpdate = true; span(-13, 12.9, 24, 83.9, ZN + 0.02, ZN + 0.1, l2, 'kessel'); } // Rückwand der Brennkammer
    const ww = M.shell(0x9ea7ae); ww.map = tubes(20); add(edges(mesh(new T.BoxGeometry(0.28, KT - 24, 26.3), ww, 'kessel', { shell: true })), -13.45, (KT + 24) / 2, KM);
    { const am = paint(0xb4bbc1); am.map = sheet('#ffffff', 26, 122); span(13.32, 13.5, 24, KT, ZN - 0.3, ZS + 0.3, am, 'kessel'); }
    // Aschetrichter: vier schräge Rohrwände bis zum Schlitz über dem Entascher
    const gm = keep(0x1f7d37, { map: tubes(22), roughness: 0.6 }), a = [[-13.15, ZN], [13.3, ZN], [13.3, ZS], [-13.15, ZS]], b = [[-1.7, KM - 10], [1.7, KM - 10], [1.7, KM + 10], [-1.7, KM + 10]];
    for (let i = 0; i < 3; i++) quad([[b[i][0], 9, b[i][1]], [b[i + 1][0], 9, b[i + 1][1]], [a[i + 1][0], 24, a[i + 1][1]], [a[i][0], 24, a[i][1]]], gm, 'kessel');
    { const g2 = M.shell(0x1f7d37); quad([[b[3][0], 9, b[3][1]], [b[0][0], 9, b[0][1]], [a[0][0], 24, a[0][1]], [a[3][0], 24, a[3][1]]], g2, 'kessel', { shell: true }); }
    bars([[[-13.1, 24, ZN - 0.16], [-1.7, 9, KM - 10.1], 0.2], [[-13.1, 24, ZS + 0.16], [-1.7, 9, KM + 10.1], 0.2]], cut, 'kessel');
    // Rauchgashaube und Fallzug: [z, y] außen und innen
    const braun = keep(0x7d6244, { metalness: 0.05, roughness: 0.85 }), HX0 = -12.9, HX1 = 12.9;
    const aus = [[ZS + 0.16, KT], [ZN - 2.4, KT], [-39.4, 130], [-39.4, 73], [-49.6, 73], [-49.6, 27.9]], inn = [[ZN - 0.16, 138.6], [-22.6, 138.4], [-33.2, 126.4], [-33.2, 66], [-43.6, 66], [-43.6, 27.9]];
    for (const q of [aus, inn]) for (let i = 0; i < q.length - 1; i++) plate(...q[i], ...q[i + 1], -13.15, 13.15, 0.32, cut, 'kessel');
    { const sh = new T.Shape(); [...aus, ...[...inn].reverse(), [ZN - 0.16, 130], [ZS, 130]].forEach(([z, y], i) => (i ? sh.lineTo(-z, y) : sh.moveTo(-z, y)));
      const g = new T.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }).rotateY(Math.PI / 2); add(mesh(g, braun, 'kessel'), HX1, 0, 0); const g2 = M.shell(0xb9bfc4); add(edges(mesh(g, g2, 'kessel', { shell: true })), -13.4, 0, 0); }
    // Heizflächen: dicht liegende Rohrbündel, Farben wie im Schnittmodell. Rot Überhitzer, Orange Zwischenüberhitzer, Grün Speisewasservorwärmer
    const HF = [[84.3, 87.6, 0xc22a30], [88.2, 94.6, 0xcf2f3a], [95.4, 101.4, 0xc8283a], [102, 107.2, 0xe8702c], [107.7, 112, 0xcc2c38], [112.6, 120.8, 0xe2603a], [121.4, 126.4, 0xec7a34], [127, 129.6, 0x2c8038], [130.6, 133.6, 0x2f8a34]];
    const rows4 = tubes(1, 3, true);
    for (const [y0, y1, hex] of HF) {
      const n = Math.max(1, Math.round((y1 - y0) / 2.1)), dh = (y1 - y0) / n, m = keep(hex, { map: rows4 }), l = [];
      for (let k = 0; k < n; k++) { const ya = y0 + k * dh + 0.2, yb = y0 + (k + 1) * dh - 0.2, ym = (ya + yb) / 2, ex = (s) => (KAM.some((q) => q[0] === s && ym > q[1] && ym < q[2]) ? KD - 1.2 : 0), z0 = ZN + 0.5 - ex(-1), z1 = ZS - 0.5 + ex(1);
        for (let x = -12.5; x <= 12.6; x += 1.25) l.push([x, ym, (z0 + z1) / 2, 0.55, yb - ya, z1 - z0]); }
      boxes(l, m, 'kessel');
    }
    const sam = []; for (const [s, a0, b0] of KAM) { const z = (s > 0 ? ZS : ZN) + s * (KD - 0.75), n = b0 - a0 > 5 ? 3 : b0 - a0 > 2.5 ? 2 : 1; for (let k = 0; k < n; k++) sam.push([[-13, a0 + (b0 - a0) * (k + 0.5) / n, z], [13, a0 + (b0 - a0) * (k + 0.5) / n, z], 0.4]); }
    bars(sam, paint(0xb8bec3, { metalness: 0.6, roughness: 0.35 }), 'kessel', 16);
    // Tragrohre und Tragstangen: zehn Reihen, an denen Heizflächen und Wände hängen
    const RZ = [-20.4, -18.9, -16.9, -13.4, -9.9, -6.4, -2.9, 0.6, 2.7, 4.4], r1 = [], r2 = [], br = [];
    for (const z of RZ) { for (let x = -12.9; x <= 12.3; x += 2.1) { r1.push([[x, 133.6, z], [x, 151.2, z], 0.1]); r2.push([[x, FT, z], [x, 133.6, z], 0.09]); } br.push([0, 150.6, z, 27, 1.5, 0.5]); }
    bars(r1, paint(0xdfe3e6, { metalness: 0.6, roughness: 0.3 }), 'kessel', 6); bars(r2, keep(0xd0252c), 'kessel', 5); boxes(br, paint(0xb23a3a), 'kessel');
    const wd = []; for (const s of [-1, 1]) for (let z = -20; z <= 4; z += 4) wd.push([[s * 14, KT, z], [s * 14, 151.2, z], 0.11]); bars(wd, steel, 'kessel');
    // Bandagen halten die Wände gegen den Druckunterschied
    const bd = []; for (let y = 28; y < 144; y += 7.25) { bd.push([13.9, y, KM, 0.85, 0.7, 27.4], [-14.1, y, KM, 0.75, 0.7, 27.4]); if (y < 72) bd.push([0, y, ZN - 0.85, 26.4, 0.7, 0.85], [0, y, ZS + 0.85, 26.4, 0.7, 0.85]); }
    boxes(bd, dk, 'kessel');
    // Öffnungen in den Wänden: Rücksaugung oben, Staubdüsen und Brenner unten
    const yb = keep(0xffd21a, { emissive: 0x000000 }), schw = keep(0x1a1512);
    for (const v of [-MV, MV]) { span(12.9, 12.99, 75.7, 78.3, KM + v - 1.3, KM + v + 1.3, schw, 'kessel'); for (const y of [26, 30.5, 35]) for (const d of [-0.55, 0.55]) span(12.9, 12.99, y - 0.9, y + 0.9, KM + v + d - 0.35, KM + v + d + 0.35, schw, 'kessel'); }
    for (const v of [-2.3, 2.3]) { const o = add(mesh(new T.TorusGeometry(0.62, 0.2, 10, 28).rotateY(Math.PI / 2), yb, 'kessel'), 12.85, 28.5, KM + v); void o; add(mesh(new T.CircleGeometry(0.5, 20).rotateY(-Math.PI / 2), schw, 'kessel'), 12.9, 28.5, KM + v); }
    // Traggerüst: vier Hauptstützen und der Trägerrost; der Kessel hängt daran und dehnt sich nach unten
    for (const x of [-27.6, 27.6]) span(x - 1.6, x + 1.6, 0.1, 151, -35.8, -32.6, con, 'kessel'); for (const x of [-23.7, 23.7]) span(x - 1.6, x + 1.6, 0.1, 151, 16.9, 20.1, con, 'kessel');
    const gr = paint(0x5d7f79, { metalness: 0.35 });
    for (const z of [-32.6, 18.5]) span(-30, 30, 151.4, 156, z - 0.9, z + 0.9, gr, 'kessel'); for (let x = -24; x <= 24; x += 8) { span(x - 0.7, x + 0.7, 151.4, 151.9, -31.6, 17.5, gr, 'kessel'); span(x - 0.7, x + 0.7, 155.1, 155.6, -31.6, 17.5, gr, 'kessel'); span(x - 0.12, x + 0.12, 151.92, 155.08, -31.6, 17.5, gr, 'kessel'); }
    { const l = []; for (let x = -20; x <= 20; x += 8) for (let z = -28; z <= 14; z += 7) l.push([[x - 3.8, 155.8, z], [x, 160.6, z], 0.16], [[x + 3.8, 155.8, z], [x, 160.6, z], 0.16]); bars(l, gr, 'kessel', 6); }
    span(-29.5, 29.5, 156.1, 156.35, -31, 21, M.shell(0x8d969c), 'kessel').userData.shell = true;
    // Bühnen im Vorbau und Gang vor dem Kessel, mit Schauluken in die Flammen
    const fl = paint(0xa9b0b6);
    for (const y of [20, 34, 48, 62, 76]) { span(-25, 25, y - 0.3, y, 23.9, 32.6, fl, 'haus'); rail(-25, 23.9, 25, 23.9, y, 'haus'); }
    { const l = []; for (let x = -25; x <= 25; x += 12.5) l.push([x, 38, 23.6, 0.55, 76, 0.55]); boxes(l, con, 'haus'); }
    for (const y of [43, 90]) { span(-22, 22, y - 0.25, y, ZS + 1.4, ZS + 3.4, fl, 'kessel'); rail(-22, ZS + 3.4, 22, ZS + 3.4, y, 'kessel'); }
    const glut = new T.MeshBasicMaterial({ color: 0xff8a2a }), rahm = paint(0x6a3f57);
    for (const x of [-9.5, 9.5]) { add(mesh(new T.CylinderGeometry(0.62, 0.62, 0.5, 24).rotateX(Math.PI / 2), rahm, 'kessel'), x, 44.6, ZS + 0.6); add(new T.Mesh(new T.CircleGeometry(0.42, 24), glut), x, 44.6, ZS + 0.87).userData.noShadow = true; }
    // Feuerball: weiche Flammen, die sich in der Brennkammer im Kreis drehen
    for (let i = 0; i < 44; i++) { const m = new T.SpriteMaterial({ map: softTex, color: 0xff7a1c, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }); const s = new T.Sprite(m); s.renderOrder = 4; s.userData = { a: i * 2.4, r: 1.5 + (i % 7), y0: (i * 0.618) % 1, sp: 0.14 + (i % 5) * 0.02 }; G.add(s); fires.push(s); }
  }
  /* ---------- Entaschung unter dem Kessel: Trog, Trichter, Kratzband mit schräger Bahn nach hinten ---------- */
  {
    const br = paint(0x7a5426, { metalness: 0.2 }), bw = new T.MeshStandardMaterial({ color: 0x4a6f86, roughness: 0.15, metalness: 0.2 });
    span(-1.9, 1.9, 7.4, 8.98, KM - 10.2, KM + 10.2, br, 'asche');
    for (let k = 0; k < 5; k++) { const z = KM - 8 + k * 4; loft('y', [-0.8, 0.8, z - 0.7, z + 0.7, 5.3], [-1.8, 1.8, z - 1.95, z + 1.95, 7.38], br, 'asche', false); }
    span(-1.5, 1.5, 3, 5.0, KM - 12, KM + 11, br, 'asche'); span(-1.3, 1.3, 5.02, 5.12, KM - 11.8, KM + 10.8, bw, 'asche');
    plate(KM - 12.6, 4.2, KM - 27.2, 7.6, -1.3, 1.3, 0.9, br, 'asche'); span(-1.8, 1.8, 0.4, 6.2, KM - 32.6, KM - 28.6, br, 'asche');
    const l = []; for (const z of [2, -4, -10, -16]) for (const x of [-1.2, 1.2]) l.push([[x, 0.1, z], [x, 3, z], 0.2]); for (const x of [-1.5, 1.5]) for (const h of [1, 1.6]) l.push([[x, 4.2 + h, KM - 12.6], [x, 7.6 + h, KM - 27.2], 0.05]); for (let k = 0; k <= 8; k++) for (const x of [-1.5, 1.5]) { const f = k / 8; l.push([[x, 4.2 + 3.4 * f, KM - 12.6 - 14.6 * f], [x, 5.8 + 3.4 * f, KM - 12.6 - 14.6 * f], 0.05]); }
    bars(l, paint(0xe4e7e9), 'asche');
  }

  /* ---------- Mühlen nach dem Video: Unter dem Rücksaugeschacht hängt ein genietetes Einlaufgehäuse auf einem Schienenwagen. Dahinter sitzt das
     Schlagrad fliegend auf der Welle, der Antrieb steht zum Kessel hin. Aus dem Gehäuse führt die Staubleitung nach oben zu den Brennern ---------- */
  const wheels = [], vor = [], BW = 'brenner', PF = []; // PF: flache Pfeile auf Kanälen [Ort, Richtung, Flächennormale, Größe, Farbe]
  const pfeil = (p, d, n, g, c0) => PF.push([p, d, n, g, c0]);
  {
    const sh = keep(0xb83a3a, { metalness: 0.15, roughness: 0.6 }), shR = keep(0xd84a40, { transparent: true, opacity: 0.32, depthWrite: false }), du = keep(0x8a9198, { metalness: 0.4 }), mo = paint(0x7f93a3, { metalness: 0.3 }), ge = paint(0x4d5b68), rost = paint(0x8a5f45, { roughness: 0.85 }), rostR = M.shell(0x9a7a62), geh = M.shell(0xb3a48f);
    const brn = keep(0x3c3f45), wl = paint(0xe6e8e9, { roughness: 0.4, side: T.DoubleSide }), gruen = paint(0x2fae4a, { roughness: 0.35 }), kast = keep(0x9fd0ff, { transparent: true, opacity: 0.22, depthWrite: false }), rostF = paint(0x8f7260, { metalness: 0.3, roughness: 0.75 }), gehF = paint(0xa79a88, { metalness: 0.35, roughness: 0.7 }), rad = paint(0x7d5646, { metalness: 0.55, roughness: 0.5 }), schiene = paint(0x6b5a4e, { metalness: 0.5 }), wagen = paint(0x6a4a3a), zb = keep(0xd98a2b, { metalness: 0.2 });
    const CY = 4.4, U = 18.75, bolt = [], wrot = [0, Math.PI, -Math.PI / 2, Math.PI / 2]; // Wellenhöhe, Lage des Rads
    const spir = new T.Shape(); { spir.moveTo(1.15, 4.9); spir.lineTo(1.15, 2.2); for (let k = 0; k <= 36; k++) { const a = 1.0 - k / 36 * 4.55, q = 2.35 + 0.35 * k / 36; spir.lineTo(Math.cos(a) * q, Math.sin(a) * q); } spir.lineTo(-1.15, 2.6); spir.lineTo(-1.15, 4.9); spir.closePath(); }
    const loch = () => { const h = new T.Path(); h.absarc(0, 0, 1.72, 0, TAU, true); return h; }, front = spir.clone(); front.holes.push(loch());
    for (let k = 0; k < 4; k++) for (const v of [-MV, MV]) {
      const P = wandK(k), ax = k < 2, nr = wheels.length, auf = nr === AUS, D = auf ? 3.6 : 0, glasig = nr === 0, SO = glasig ? { shell: true } : undefined, gm = glasig ? geh : gehF, rm = glasig ? rostR : rostF; // die offene Mühle: Wagen herausgefahren
      const N = (u, w) => { const a = P(0, 0, 0), b = P(u, 0, w); return [b[0] - a[0], 0, b[2] - a[2]]; }; // Richtung in Weltachsen
      const place = (o, u, y, w = 0) => add(o, ...P(u, y, v + w)), dreh = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][k];
      const platte = (shape, u, d, m, o) => { const q = mesh(new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 28 }), m, 'muehle', o); q.rotation.y = dreh; add(q, ...P(u, CY, v)); return q; };
      const cy = (u0, u1, y, q, m, seg = 28, o, part = 'muehle') => { const g = new T.CylinderGeometry(q, q, Math.abs(u1 - u0), seg); ax ? g.rotateZ(Math.PI / 2) : g.rotateX(Math.PI / 2); return place(mesh(g, m, part, o), (u0 + u1) / 2, y); };
      // Rücksaugeschacht: holt heißes Rauchgas aus der Brennkammer, unten fällt die Rohkohle dazu
      sweep([[13.36, 77], [16.4, 77], [22.4, 61.5], [22.4, 36]], 1.35, 1.35, (u, y, w) => P(u, y, v + w), sh, 'muehle'); sweep([[22.4, 35.98], [22.4, 15.2]], 1.35, 1.35, (u, y, w) => P(u, y, v + w), shR, 'muehle').renderOrder = 3;
      for (const y of [18, 24, 30, 35.8, 42, 48, 54]) wbox(k, 20.95, 23.85, y - 0.12, y + 0.12, v - 1.45, v + 1.45, keep(0x7f2a2a), 'muehle').visible = y > 36; if (!auf) for (const y of [58, 50, 42, 20]) pfeil(P(23.8, y, v), [0, -1, 0], N(1, 0), 1.9, 0xffb070);
      // Einlaufgehäuse: dicke Panzerplatten mit vielen Schrauben
      const eck = (u0, u1, w, y) => (ax ? [...[P(u0, 0, 0)[0], P(u1, 0, 0)[0]].sort((a, b) => a - b), KM + v - w, KM + v + w, y] : [v - w, v + w, ...[P(u0, 0, 0)[2], P(u1, 0, 0)[2]].sort((a, b) => a - b), y]);
      loft('y', eck(20.75, 24.2, 1.75, 8.2), eck(20.95, 23.85, 1.45, 15.1), rm, 'muehle', glasig); if (auf) wbox(k, 20.8, 24.1, 8.02, 8.17, v - 1.7, v + 1.7, steel, 'muehle'); // Schieber zu
      loft('y', eck(20.45 + D, 22.6 + D, 1.75, 2.3), eck(20.45 + D, 24.2 + D, 1.75, 7.9), rm, 'muehle', glasig); if (auf) wbox(k, 20.5 + D, 24.1 + D, 7.91, 7.96, v - 1.65, v + 1.65, dk, 'muehle');
      if (!glasig) for (let y = 3; y < 7.8; y += 0.75) { for (let q = 0; q < 4; q++) for (const w of [-1.8, 1.8]) { const u1 = 22.6 + 1.6 * (y - 2.3) / 5.6; bolt.push([...P(20.85 + D + (u1 - 21.2) * q / 3, y, v + w), 0.2, 0.2, 0.2]); } if (y > 5.6) for (const w of [-1.2, -0.4, 0.4, 1.2]) bolt.push([...P(22.68 + D + 1.6 * (y - 2.3) / 5.6, y, v + w), 0.2, 0.2, 0.2]); }
      cy(20.08 + D, 20.44 + D, CY, 1.68, rost, 40); // runder Stutzen, sitzt dicht in der Öffnung des Gehäuses
      { const q = place(mesh(new T.TorusGeometry(1.95, 0.16, 12, 48), rost, 'muehle'), 20.05, CY); q.rotation.y = dreh; }
      // Vorschläger auf eigener Welle mit kleinem Motor auf dem Wagen
      cy(20.3 + D, 25.2 + D, CY, 0.24, steel, 16); { const l = []; for (let q = 0; q < 4; q++) for (let a = 0; a < 3; a++) { const w = a / 3 * TAU + q * 0.5; l.push([[q * 0.42, 0, 0], [q * 0.42, Math.cos(w) * 1.25, Math.sin(w) * 1.25], 0.13]); } const g = new T.Group(), h = new T.Group(); g.position.set(...P(20.75 + D, CY, v)); g.rotation.y = wrot[k]; g.add(h); h.add(bars(l, rad, 'muehle', 6)); G.add(g); vor.push(h); }
      cy(23.3 + D, 24.1 + D, CY, 0.75, ge); cy(24.6 + D, 26.8 + D, CY, 0.85, mo); for (const q of [24.9, 25.4, 25.9, 26.4]) cy(q - 0.05 + D, q + 0.05 + D, CY, 0.93, ge, 24);
      wbox(k, 23.2 + D, 27 + D, 1.45, 3.5, v - 0.7, v + 0.7, wagen, 'muehle'); for (const w of [-1.6, 1.6]) { wbox(k, 20.6 + D, 27 + D, 0.95, 1.4, v + w - 0.18, v + w + 0.18, wagen, 'muehle'); wbox(k, 20.6, auf ? 30.8 : 28.4, 0.2, 0.34, v + w - 0.07, v + w + 0.07, schiene, 'muehle'); for (const q of [21.4, 26.6]) { const g = new T.CylinderGeometry(0.34, 0.34, 0.16, 20); ax ? g.rotateX(Math.PI / 2) : g.rotateZ(Math.PI / 2); place(mesh(g, steel, 'muehle'), q + D, 0.68, w); } }
      wbox(k, 20.6 + D, 27 + D, 1.42, 1.6, v - 1.76, v + 1.76, wagen, 'muehle');
      // Mahlgehäuse als Spirale mit runder Öffnung, darin das Schlagrad: Scheibe, zwölf Schlagplatten, Deckring
      { const f = platte(front, U + 0.95, 0.22, gm, SO), h = platte(glasig ? spir : front, U - 1, 1.94, gm, SO); if (glasig) { edges(f); edges(h); } } platte(spir, U - 1.15, 0.12, rost);
      const wh = new T.Group(); wh.position.set(...P(U, CY, v)); wh.rotation.y = wrot[k]; G.add(wh); const inn = new T.Group(); wh.add(inn); wheels.push(inn);
      inn.add(at(mesh(new T.CylinderGeometry(2, 2, 0.2, 48).rotateZ(Math.PI / 2), rad, 'muehle'), -0.72, 0, 0)); inn.add(at(mesh(new T.CylinderGeometry(0.35, 0.8, 0.7, 28).rotateZ(-Math.PI / 2), rad, 'muehle'), -0.27, 0, 0)); inn.add(at(mesh(new T.RingGeometry(1.52, 2, 48).rotateY(Math.PI / 2), paint(0x8f6a55, { side: T.DoubleSide }), 'muehle'), 0.8, 0, 0)); inn.add(at(mesh(new T.CylinderGeometry(2, 2, 0.12, 48, 1, true).rotateZ(Math.PI / 2), paint(0x8f6a55, { side: T.DoubleSide }), 'muehle'), 0.74, 0, 0));
      for (let q = 0; q < 12; q++) { const a = q / 12 * TAU, b = mesh(new T.BoxGeometry(1.4, 0.85, 0.16), rad, 'muehle'); b.position.set(0.05, Math.cos(a) * 1.55, Math.sin(a) * 1.55); b.rotation.x = a; inn.add(b); }
      // Antrieb: Lagerbock, Getriebe, Motor
      cy(17.55, 11, CY, 0.3, steel, 18); wbox(k, 16, 17.3, 0.2, CY + 0.75, v - 0.8, v + 0.8, ge, 'muehle'); wbox(k, 13.6, 15.4, 0.2, CY + 1, v - 1.15, v + 1.15, ge, 'muehle'); cy(9.4, 12.9, CY, 1.15, mo); for (let q = 9.8; q < 12.8; q += 0.6) cy(q, q + 0.1, CY, 1.24, ge, 28); wbox(k, 9.6, 12.7, 0.2, 3.24, v - 1, v + 1, con, 'muehle'); wbox(k, 17.4, 20, 0.2, 1.62, v - 1.9, v + 1.9, con, 'muehle');
      for (const o of [0, 0.4]) tube([P(14.4 + o, CY + 1, v - 0.5), P(14.4 + o, CY + 2.2 + o, v - 0.5), P(14.4 + o, CY + 2.2 + o, v - 2.6 - o), P(14.4 + o, 0.1, v - 2.6 - o)], 0.1, gruen, 'muehle', 8); // Ölleitungen des Getriebes
      // Staubleitung vom Gehäuse zu den Brennern
      sweep([[U, 9.32], [U, 12], [17.1, 14.6], [17.1, 36.2]], 0.95, 1.12, (u, y, w) => P(u, y, v + w), du, 'muehle'); if (!auf) for (const y of [17, 21]) for (const s of [-1, 1]) pfeil(P(17.1, y, v + s * 1.17), [0, 1, 0], N(0, s), 1.5, 0xc89058);
      // Brenner: Staubdüsen in einem Luftkasten. Kohlenstaub und Luft treffen erst an der Mündung aufeinander
      for (const y of [26, 30.5, 35]) { wbox(k, 14.5, 16.13, y - 0.75, y + 0.75, v - 0.85, v + 0.85, du, BW); wbox(k, 13.36, 14.48, y - 0.85, y + 0.85, v - 0.95, v + 0.95, brn, BW); }
      { const y0 = 23.9, y1 = 36.9, q = mesh(new T.BoxGeometry(ax ? 1.9 : 3.6, y1 - y0, ax ? 3.6 : 1.9), kast, BW); q.renderOrder = 3; add(edges(q), ...P(14.42, (y0 + y1) / 2, v)); }
      const sg = Math.sign(v), w = sg * 2.3, W2 = (u0, u1, y0, y1, a, b, m, pt) => wbox(k, u0, u1, y0, y1, Math.min(a, b), Math.max(a, b), m, pt);
      W2(14, 18.83, 32.1, 33.3, sg * 1.75, sg * 2.85, wl, BW); W2(14, 15.2, 32.1, 33.3, sg * 2.87, sg * 4.48, wl, BW); if (!auf) pfeil(P(17, 33.36, w), N(-1, 0), [0, 1, 0], 1.3, 0x5fb4ff), pfeil(P(14.6, 33.36, sg * 3.5), N(0, sg), [0, 1, 0], 1.1, 0x5fb4ff); // Luft aus dem weißen Kanal in den Luftkasten
      // Heiße Verbrennungsluft: weiße Kanäle zwischen den Mühlen
      let y = 24.4; for (const [h, t] of [[6.6, 1.0], [0.9, 0.75], [10, 0.92], [0.9, 0.75], [11.4, 0.92]]) { wbox(k, 19.85 - t, 19.85 + t, y, y + h - 0.02, w - t, w + t, wl, 'luvo'); y += h; }
      if (!auf) for (const y of [50, 37]) pfeil(P(20.82, y, w), [0, -1, 0], N(1, 0), 1.3, 0x5fb4ff);
      for (const q of [25.6, 27.7, 29.8]) sweep([[18.83, q], [16.4, q], [15.2, q + (28 - q) * 0.55], [13.36, q + (28 - q) * 0.55]], 0.42, 0.75, (u, yy, ww) => P(u, yy, w + ww), wl, 'luvo');
      // Zündbrenner: eigene dünne Leitung mit Trockenbraunkohle
      tube([P(24.5, 21, sg * 8.9), P(14.4, 21, sg * 8.9), P(14.4, 21, sg * 7.5), P(14.4, 25, sg * 7.5)], 0.16, zb, BW, 10); cy(13.3, 14.4, 25, 0.24, zb, 16, undefined, BW).position.set(...P(13.9, 25, sg * 7.5));
    }
    // Ringkanal, der die Luft auf alle vier Wände verteilt
    for (const k of [0, 1]) wbox(k, 18.95, 20.75, 54.2, 56.8, -20.75, 20.75, wl, 'luvo'); for (const k of [2, 3]) wbox(k, 18.95, 20.75, 54.2, 56.8, -18.93, 18.93, wl, 'luvo');
    boxes(bolt, paint(0x5b4638, { metalness: 0.4 }), 'muehle');
    // Zündbrennstoff: Silo westlich des Kesselhauses, Straßensilofahrzeug, Leitung zum Ring um den Kessel
    const SX = -58, SZ = 9, l = [];
    cyl(SX, 7, 25, SZ, 5, 5, lag, BW, 48); cyl(SX, 3, 6.98, SZ, 0.7, 5, lag, BW, 48); cyl(SX, 25.02, 26.6, SZ, 5, 1.2, lag, BW, 48); for (let q = 0; q < 6; q++) { const a = q / 6 * TAU + 0.5; l.push([[SX + Math.cos(a) * 4.8, 0.1, SZ + Math.sin(a) * 4.8], [SX + Math.cos(a) * 4.8, 7.4, SZ + Math.sin(a) * 4.8], 0.25]); } bars(l, dk, BW, 10); span(SX - 6, SX + 6, 0.13, 0.4, SZ - 6, SZ + 6, con, BW);
    for (const y of [10, 14.5, 19, 23.5]) cyl(SX, y, y + 0.15, SZ, 5.06, 5.06, steel, BW, 48);
    const zl = [[SX, 2.9, SZ], [SX, 1.6, SZ], [-47.6, 1.6, SZ], [-47.6, 21, SZ], [-24.5, 21, SZ]], q = 24.5; tube(zl, 0.2, zb, BW, 12); for (const [a, b] of [[[-q, KM + q], [q, KM + q]], [[q, KM + q], [q, KM - q]], [[q, KM - q], [-q, KM - q]], [[-q, KM - q], [-q, KM + q]]]) bars([[[a[0], 21, a[1]], [b[0], 21, b[1]], 0.2]], zb, BW, 12); boxes([[-q, 21, KM + q], [q, 21, KM + q], [q, 21, KM - q], [-q, 21, KM - q]].map((p) => [...p, 0.6, 0.6, 0.6]), zb, BW); ZBL.push(zl);
    { const x = SX - 11, z0 = SZ - 7, blau = paint(0x2b5fae, { roughness: 0.4 }), r2 = []; span(x - 1.2, x + 1.2, 1.1, 3.6, z0 + 11.4, z0 + 13.6, blau, BW, 0.2); span(x - 0.5, x + 0.5, 0.9, 1.2, z0, z0 + 13, dk, BW); cylZ(x, 2.55, z0, z0 + 10.6, 1.2, lag, BW, 28); for (const z of [1.4, 2.8, 4.2, 9.6, 12.6]) for (const s of [-1, 1]) r2.push([[x + s * 0.8, 0.62, z0 + z], [x + s * 1.2, 0.62, z0 + z], 0.5]); bars(r2, dk, BW, 18);
      tube([[x, 1.5, z0 + 0.1], [x, 0.75, z0 + 0.1], [x, 0.75, z0 - 1.4], [SX - 5.5, 0.75, z0 - 1.4], [SX - 5.5, 0.75, SZ], [SX - 5.5, 27.4, SZ], [SX, 27.4, SZ], [SX, 26.5, SZ]], 0.2, zb, BW, 12); } // Füllleitung: das Fahrzeug bläst den Staub oben ins Silo
  }

  /* ---------- Rauchgasweg: Fallzug – Luftvorwärmer und Bypass-Vorwärmer – Kühler – E-Filter – Gebläse – Wäsche ---------- */
  const luvos = [], fans = [], BYK = [[13, 17.2, 36.6], [13, 23, 36.6], [13, 23, 31.9], [13, 79.4, 31.9], [16.6, 79.4, 31.9], [16.6, 79.4, -46.6], [16.6, 33.3, -46.6], [12.6, 33.3, -46.6]], BYW = [[12.6, 62.6, -46.6], [15.2, 62.6, -46.6], [15.2, 80.6, -46.6], [15.2, 80.6, 30.4], [15.2, 78, 30.4], [9, 78, 30.4]]; // Bypass-Vorwärmer: kalt hin, warm zurück
  const duct = () => { const m = M.shell(0xaab1b8); m.roughness = 0.55; return m; };
  const ductS = duct(), ductL = duct();
  {
    const bxs = (x0, x1, y0, y1, z0, z1, part, m) => add(edges(mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, part, { shell: true })), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const lm = M.steel(), am = paint(0x7aa6c8), wl = paint(0xe6e8e9, { roughness: 0.4 });
    // Bypass-Vorwärmer hinter den Luftvorwärmern: vier rote und vier grüne Rohrbündel im hinteren Kanal
    [[0, 0xc42a34], [1, 0x2b6a35]].forEach(([g, hex]) => { const l = []; for (let k = 0; k < 4; k++) for (let x = -12.4; x <= 12.5; x += 1.55) l.push([x, 62 - (g * 4 + k) * 4.1, -46.6, 0.75, 3.3, 5.3]); boxes(l, keep(hex, { map: tubes(1, 3, true) }), 'luvo'); });
    // Wasser: tritt unten ein, läuft von Bündel zu Bündel nach oben, dem Gas entgegen
    { const wa = paint(0x3f7fb5), y = (k) => 62 - k * 4.1; for (const q of [BYK, BYW]) tube(q, 0.3, wa, 'luvo'); for (let k = 0; k < 7; k++) { const s = k % 2 ? 1 : -1; for (const z of [-48, -46.6, -45.2]) tube([[s * 12.6, y(k) - 0.9, z], [s * 13.9, y(k) - 0.9, z], [s * 13.9, y(k + 1) + 0.9, z], [s * 12.6, y(k + 1) + 0.9, z]], 0.16, wa, 'luvo', 10); } }
    for (const s of [-1, 1]) {
      const X = (a, b) => (s < 0 ? [-b, -a] : [a, b]); const [x0, x1] = X(3.6, 13);
      // Rauchgas: Trichter aus dem Fallzug, hintere Hälfte des Rads, dann nach hinten in den Sammelkanal
      loft('y', [x0, x1, -43.1, -38.3, 42], [x0, x1, -39.3, -33.3, 65.8], ductL, 'luvo', true); bxs(x0, x1, 32.5, 41.98, -43.1, -38.3, 'luvo', ductL);
      bxs(x0, x1, 20.6, 28.7, -43.1, -38.3, 'luvo', ductL);
      // Drehluftvorwärmer: Rotor voller Heizbleche, eine Hälfte im Rauchgas, die andere in der Frischluft
      const hsg = M.shell(0x8d959d); add(mesh(new T.CylinderGeometry(5.3, 5.3, 3.4, 48, 1, true), hsg, 'luvo', { shell: true }), s * 8.3, 30.6, -37.9);
      const ro = new T.Group(); ro.position.set(s * 8.3, 30.6, -37.9); G.add(ro); luvos.push(ro);
      ro.add(mesh(new T.CylinderGeometry(0.7, 0.7, 3.6, 20), dk, 'luvo'));
      for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, b = mesh(new T.BoxGeometry(4.3, 3, 0.09), lm, 'luvo'); b.position.set(Math.cos(a) * 2.9, 0, -Math.sin(a) * 2.9); b.rotation.y = a; ro.add(b); }
      for (const r of [1.8, 2.7, 3.6, 4.4, 5.1]) ro.add(mesh(new T.CylinderGeometry(r, r, 3, 48, 1, true), lm, 'luvo'));
      { const [e0, e1] = X(3.6, 41); bxs(e0, e1, 19, 28, -49.9, -43.12, 'luvo', ductL); } // Verteilkanal zu den beiden Gaswegen eines Filters
      // Frischluft: Gebläse, kalter Kanal unter das Rad, heißer Kanal hinauf zum Ringkanal
      const [f0, f1] = X(17.6, 25); cylX(f0, f1, 5, -44, 2.2, paint(0x3c6f94), 'luvo'); span(s * 21 - 2.2, s * 21 + 2.2, 0.2, 2.75, -45.5, -42.5, con, 'luvo');
      const [q0, q1] = X(14.6, 17.55); bxs(q0, q1, 3, 7, -46, -42, 'luvo', am); bxs(q0, q1, 3, 7, -41.98, -33.4, 'luvo', am); bxs(q0, q1, 7.02, 27.6, -36.4, -33.4, 'luvo', am); { const [e0, e1] = X(3.6, 14.58); bxs(e0, e1, 23, 28.7, -37.5, -32.9, 'luvo', am); }
      { const [e0, e1] = X(3.6, 14.4); bxs(e0, e1, 32.5, 36, -37.5, -32.9, 'luvo', wl); const [h0, h1] = X(14.42, 16.9); span(h0, h1, 32.5, 56.8, -37, -34.6, wl, 'luvo'); span(h0, h1, 54.2, 56.78, -34.58, KM - 20.77, wl, 'luvo'); }
    }
  }
  /* ---------- Elektrofilter: zwei Filter mit je zwei Gaswegen und drei elektrischen Feldern hintereinander ---------- */
  // Nach Fotos von Block K (KuLaDig) und Neurath: silberne Blechgehäuse auf einem petrolfarbenen Unterbau mit Betonsockel, ringsum ein Laufsteg.
  // Die Rauchgaskanäle queren die Straßen hoch in der Luft und weiten sich vor dem Gehäuse zu schrägen Trichtern. Je zwei Kanäle bilden eine Raute.
  const EC = [-42.3, -15, 15, 42.3], EF = [-64.3, -71.5, -78.7], CC = [-28.7, 28.7], ES = -60.5, EN = -82.5, EB = 13.2, ET = 30.5; // Mitte der Gaswege, Felder, Filtermitten, Süd- und Nordwand, Unter- und Oberkante
  const korona = new T.MeshBasicMaterial({ color: 0x5f7dff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
  const staub = { n: 1500, p: null, m: null };
  const matt = (o) => { for (const m of o.material) { m.clearcoat = 0; m.roughness = 0.9; } return o; }; // Trapezblech spiegelt kaum, sonst wirkt es im flachen Blick grau
  const silberM = (w, h) => { const m = M.shell(0xffffff); m.map = sheet('#c2cace', w, h); m.roughness = 0.42; m.metalness = 0.25; return m; };
  {
    const P = 'efilter', roof = M.shell(0x7f878d), blau = paint(0x2c4a75, { metalness: 0.3 }), grau = paint(0x9aa4ab, { metalness: 0.5 }), wand = M.shell(0xb9b5aa), tk1 = M.shell(0x1f9aa3), hell = silberM(2, 9);
    const lam = M.shell(0xffffff); lam.clearcoat = 0; lam.roughness = 0.9; lam.map = canvasTex(32, 64, (g) => { g.fillStyle = '#18323d'; g.fillRect(0, 0, 32, 64); for (let y = 0; y < 64; y += 8) { g.fillStyle = '#4b7f8d'; g.fillRect(0, y, 32, 4); } }, 1, 3);
    const tafel = (w, h, x, y, z, ry, m) => { const q = add(mesh(new T.PlaneGeometry(w, h), m, P, { shell: true }), x, y, z); q.rotation.y = ry; q.userData.noShadow = true; };
    const dL = silberM(10, 9), dD = silberM(20, 14), kast = (x0, x1, y0, y1, z0, z1, m) => add(edges(mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, P, { shell: true })), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    CC.forEach((C, n) => {
      const x0 = n ? 1.4 : -56, x1 = n ? 56 : -1.4, a = silberM(22, 17.3), b = silberM(54.6, 17.3);
      kast(x0, x1, EB, ET, EN, ES, [a, a, roof, roof, b, b]);
      // Unterbau um die Aschetrichter: Betonsockel, petrolfarbene Verkleidung, silbernes Band unter dem Laufsteg
      kast(x0 + 0.1, x1 - 0.1, 0.2, 3.6, EN + 0.1, ES - 0.1, wand); matt(hull(x0 + 0.2, x1 - 0.2, 3.62, 10.78, EN + 0.2, ES - 0.2, '#1c5a78', P)); kast(x0 + 0.1, x1 - 0.1, 10.8, 12.8, EN + 0.1, ES - 0.1, [a, a, roof, roof, b, b]);
      for (const x of [C - 15, C + 9]) { tafel(15, 2, x, 4.9, ES - 0.14, 0, lam); tafel(15, 2, x, 4.9, EN + 0.14, Math.PI, lam); } for (const x of [C - 3, C + 22]) { tafel(2.2, 2.8, x, 1.7, ES - 0.04, 0, tk1); tafel(2.2, 2.8, x, 1.7, EN + 0.04, Math.PI, tk1); }
      // Laufsteg ringsum, von Konsolen getragen
      const w = 1.5, e = 0.06, st = []; for (const [u0, u1, v0, v1] of [[x0 - w, x1 + w, ES + e, ES + w], [x0 - w, x1 + w, EN - w, EN - e], n ? [x1 + e, x1 + w, EN, ES] : [x0 - w, x0 - e, EN, ES]]) st.push([(u0 + u1) / 2, 12.98, (v0 + v1) / 2, u1 - u0, 0.24, v1 - v0]);
      for (let x = x0 + 1; x < x1; x += 4.4) for (const [z, d] of [[ES, 1], [EN, -1]]) st.push([x, 12.72, z + d * 0.78, 0.2, 0.26, 1.4]); boxes(st, blau, P);
      const X = n ? x1 + w : x0 - w, Y = n ? x0 : x1; rail(Y, ES + w, X, ES + w, 13.1, P, grau); rail(Y, EN - w, X, EN - w, 13.1, P, grau); rail(X, EN - w, X, ES + w, 13.1, P, grau);
      for (const o of [-1, 1]) {
        const c = EC[n * 2 + (o > 0 ? 1 : 0)], ti = C + o * 10.5, si = C + o * 5.55, to = C + o * 8, so = C + o * 3.42;
        // Eintritt: Kanal vom Kesselhaus schräg nach außen, Dehnfuge, dann der Trichter
        loft('z', [ti - 5, ti + 5, 18, 27, -54.6], [si - 5.5, si + 5.5, 18, 27, -50.14], dL, P, true); loft('z', [c - 13.25, c + 13.25, EB + 0.1, ET - 0.1, ES + 0.02], [ti - 5, ti + 5, 18, 27, -54.7], dD, P, true); kast(ti - 5.2, ti + 5.2, 17.8, 27.2, -54.95, -54.35, hell);
        // Austritt: Trichter, Dehnfuge, die beiden Kanäle eines Filters laufen über der Straße zusammen
        loft('z', [to - 4.3, to + 4.3, 18.7, 27, -88], [c - 13.25, c + 13.25, EB + 0.1, ET - 0.1, EN - 0.02], dD, P, true); loft('z', [so - 3.38, so + 3.38, 18.7, 27, -92.5], [to - 4.3, to + 4.3, 18.7, 27, -88.1], dL, P, true); kast(to - 4.5, to + 4.5, 18.5, 27.2, -88.35, -87.75, hell);
      }
      kast(C - 6.8, C + 6.8, 18.7, 27, -104, -92.52, silberM(12, 9)); // gemeinsamer Kanal auf dem Dach des Saugzuggebäudes
      // Dach: Geländer, Leuchten, acht Hauben über den Transformatoren
      for (const z of [ES - 0.3, EN + 0.3]) rail(x0 + 0.3, z, x1 - 0.3, z, ET, P, grau); for (const x of [x0 + 0.3, x1 - 0.3]) rail(x, EN + 0.3, x, ES - 0.3, ET, P, grau);
      const lp = [], lk = []; for (let x = x0 + 3; x < x1; x += 9.7) for (const z of [ES - 0.35, EN + 0.35]) { lp.push([[x, ET, z], [x, ET + 2.7, z], 0.06]); lk.push([x, ET + 2.75, z, 1.9, 0.14, 0.26]); } bars(lp, grau, P); boxes(lk, grau, P);
    });
    // Übergänge zum Kesselhaus: oben aufs Filterdach, unten auf den Laufsteg. Rohrbrücke am Ostende
    { const st = [], g = []; for (const [x, y, z0, z1] of [[28.7, ET + 0.35, -60.6, -50.2], [44, 13, -58.95, -50.2], [-44, 13, -58.95, -50.2]]) { st.push([x, y - 0.12, (z0 + z1) / 2, 1.5, 0.2, z1 - z0]); for (const d of [-0.75, 0.75]) { st.push([x + d, y - 0.45, (z0 + z1) / 2, 0.16, 0.55, z1 - z0]); rail(x + d, z0, x + d, z1, y, P, grau); } }
      boxes(st, blau, P); for (const x of [40.4, 42.8]) { for (const y of [6.2, 8.8]) g.push([[x, y, -60.6], [x, y, -50.1], 0.14]); for (let z = -60.6; z < -50.2; z += 2.1) g.push([[x, 6.2, z], [x, 8.8, z + 2.1], 0.08], [[x, 6.2, z], [x, 8.8, z], 0.09]); }
      for (const z of [-58.5, -52.2]) for (const x of [40.4, 42.8]) g.push([[x, 0.2, z], [x, 6.2, z], 0.2]); bars(g, grau, P); bars([6.7, 7.4, 8.1].flatMap((y, i) => [40.95, 41.6, 42.25].map((x) => [[x, y, -60.6], [x, y, -50.1], 0.2 + i * 0.03])), lag, P, 12); }
    // Schaltanlagengebäude am Ostende
    matt(hull(58.6, 70.6, 3.02, 13.4, -81, -64, '#1c5a78', P)); kast(58.5, 70.7, 0.2, 3, -81.1, -63.9, wand); for (const y of [5.6, 9.4]) for (const z of [-77.5, -74.7, -71.9, -69.1]) tafel(1.9, 2.9, 70.74, y, z, Math.PI / 2, lam); tafel(3, 2.6, 70.84, 1.6, -66.4, Math.PI / 2, tk1); { const l = []; for (const z of [-64.6, -65.2]) l.push([[70.95, 0.3, z], [70.95, 14.5, z], 0.05]); for (let y = 0.8; y < 14.4; y += 0.4) l.push([[70.95, y, -64.6], [70.95, y, -65.2], 0.03]); bars(l, grau, P); }
    // Innen
    const plM = keep(0x6d7780, { metalness: 0.6, map: canvasTex(64, 8, (g) => { g.fillStyle = '#e8ecef'; g.fillRect(0, 0, 64, 8); for (let x = 0; x < 64; x += 16) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 2, 8); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + 3, 0, 2, 8); } }, 2, 1) });
    const frM = paint(0x5d6872), klM = paint(0x8a4b32), trM = paint(0x8d979c, { metalness: 0.3 }), isoM = new T.MeshStandardMaterial({ color: 0x8a3f2c, roughness: 0.25 }), hopM = paint(0x7a838b, { side: T.DoubleSide });
    const loch = new T.MeshStandardMaterial({ color: 0x8b949b, roughness: 0.5, metalness: 0.5, side: T.DoubleSide, alphaTest: 0.5, map: canvasTex(64, 64, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.globalCompositeOperation = 'destination-out'; for (const [x, y] of [[16, 16], [48, 16], [0, 48], [32, 48], [64, 48]]) { g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); } }, 16, 13) });
    const pl = [], wire = [], fr = [], ham = [], sh = [], tk = [], hb = [], iso = [], lead = [], val = [], hp = [], co = [];
    EC.forEach((c0, n) => {
      const ti = CC[n >> 1] + (n % 2 ? 10.5 : -10.5); for (const [z, f] of [[ES + 0.5, 0.06], [ES + 2, 0.33]]) add(mesh(new T.PlaneGeometry(2 * (13.25 - 8.25 * f) - 0.3, 17.1 - 8.1 * f - 0.3), loch, P), c0 + (ti - c0) * f, 21.85 + 0.65 * f, z); // Lochbleche verteilen das Gas
      for (const [i, z] of EF.entries()) {
        for (let k = 0; k < 19; k++) pl.push([c0 - 11.7 + k * 1.3, 21.9, z, 0.09, 13.4, 6.2]);                                  // Niederschlagsplatten
        for (let k = 0; k < 18; k++) { const x = c0 - 11.05 + k * 1.3; for (const dz of [-2.6, -1.56, -0.52, 0.52, 1.56, 2.6]) wire.push([[x, 15.6, z + dz], [x, 28.4, z + dz], 0.03]); fr.push([[x, 28.4, z - 2.8], [x, 28.4, z + 2.8], 0.05], [[x, 15.6, z - 2.8], [x, 15.6, z + 2.8], 0.05]); } // Sprühdrähte im Rahmen
        fr.push([[c0 - 11.6, 28.95, z], [c0 + 11.6, 28.95, z], 0.16]); for (const x of [-9, -3, 3, 9]) { fr.push([[c0 + x, 28.95, z], [c0 + x, 30, z], 0.07]); iso.push([[c0 + x, 29.25, z], [c0 + x, 30, z], 0.36]); }
        sh.push([[c0 - 12, 14.6, z + 3.35], [c0 + 12, 14.6, z + 3.35], 0.1]); for (let k = 0; k < 19; k++) { const a = k * 0.9, x = c0 - 11.7 + k * 1.3; ham.push([[x, 14.6, z + 3.35], [x, 14.6 + Math.cos(a) * 0.75, z + 3.35 + Math.sin(a) * 0.22], 0.06], [[x - 0.2, 14.6 + Math.cos(a) * 0.8, z + 3.35 + Math.sin(a) * 0.23], [x + 0.2, 14.6 + Math.cos(a) * 0.8, z + 3.35 + Math.sin(a) * 0.23], 0.2]); } // Klopfwerk
        for (const x of i === 1 ? [-6, 6] : [i ? 6 : -6]) { const X = c0 + x, Z = z + (i - 1) * 0.6 - 1.9; tk.push([X, 31.55, Z, 2.2, 1.7, 1.5]); for (const d of [-0.8, -0.27, 0.27, 0.8]) tk.push([X + d, 31.55, Z - 0.92, 0.12, 1.3, 0.3]); hb.push([X, 32.1, Z + 0.4, 3.4, 3, 4.4]); lead.push([[X, 30.2, Z + 0.4], [X, 30.9, Z + 0.4], 0.1], [[X, 30.2, Z + 0.4], [X, 30.2, z], 0.1]); }
        lead.push([[c0 - 9.2, 30.2, z], [c0 + 9.2, 30.2, z], 0.12]);
        for (const x of [-9.3, -3.1, 3.1, 9.3]) { hp.push([c0 + x, 10.2, z]); val.push([[c0 + x, 6, z], [c0 + x, 6.95, z], 0.34]); }
      }
      for (const x of [-12.4, 0, 12.4]) for (const z of [ES - 0.6, -67.9, -75.1, EN + 0.6]) co.push([c0 + x, 6.6, z, 0.5, 12.6, 0.5]);
    });
    boxes(pl, plM, P); bars(wire, paint(0xd8c27a, { metalness: 0.7, roughness: 0.3 }), P, 4); bars(fr, frM, P, 6); bars(sh, steel, P, 8); bars(ham, klM, P, 8); boxes(co, blau, P);
    { const kw = bars(wire.map(([a, b]) => [a, b, 0.12]), korona, null, 5); kw.userData.fx = true; kw.renderOrder = 4; }
    boxes(tk, trM, P); reg(boxes(hb, M.shell(0xd9dcda), null), P, { shell: true }); bars(iso, isoM, P, 16); bars(lead, lag, P, 8); bars(val, dk, P, 12);
    { // Aschetrichter: 48 Pyramiden, aus einem Grundkörper vervielfältigt
      const g = new T.CylinderGeometry(3.05 * Math.SQRT2, 0.4, 6.4, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, 1.17), im = new T.InstancedMesh(g, hopM, hp.length), m4 = new T.Matrix4(); hp.forEach((q, i) => im.setMatrixAt(i, m4.makeTranslation(...q))); im.computeBoundingSphere(); G.add(reg(im, P));
      const pp = []; for (const z of EF) pp.push([[-56.8, 5.7, z], [54.4, 5.7, z], 0.2]); pp.push([[-56.8, 5.7, EF[2]], [-56.8, 5.7, EF[0]], 0.28]); bars(pp, steel, 'asche', 10); }
    // Treppenturm am Westende
    { const l = [], b = [], X0 = -61.2, X1 = -58, Z0 = -82, Z1 = -74, H = 3.8; for (const x of [X0, X1]) for (const z of [Z0, Z1]) l.push([[x, 0.1, z], [x, 32, z], 0.13]);
      for (let k = 0; k < 8; k++) { const y0 = 0.2 + k * H, y1 = y0 + H, d = k % 2 ? -1 : 1, za = d > 0 ? Z0 + 1.4 : Z1 - 1.4, zb = d > 0 ? Z1 - 1.4 : Z0 + 1.4, x = d > 0 ? -60.4 : -58.8;
        for (const s of [-0.6, 0.6]) l.push([[x + s, y0, za], [x + s, y1, zb], 0.09], [[x + s, y0 + 1.05, za], [x + s, y1 + 1.05, zb], 0.045]); for (let q = 1; q < 14; q++) { const f = q / 14; b.push([x, y0 + H * f, za + (zb - za) * f, 1.15, 0.06, 0.3]); }
        b.push([-59.6, y1, d > 0 ? Z1 - 0.7 : Z0 + 0.7, 3.2, 0.1, 1.4]); const zr = d > 0 ? Z1 : Z0; l.push([[X0, y1 + 1.05, zr], [X1, y1 + 1.05, zr], 0.045]); }
      b.push([-57, 30.6, Z0 + 0.7, 2, 0.1, 1.4]); bars(l, grau, P, 6); boxes(b, blau, P); }
    // Staub: strömt mit dem Gas ein, wandert zu den Platten und fällt beim Abklopfen in die Trichter
    const pos = new Float32Array(staub.n * 3), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); staub.m = new T.PointsMaterial({ color: 0xf0a850, size: 0.62, transparent: true, opacity: 0, depthWrite: false }); staub.p = new T.Points(g, staub.m); staub.p.frustumCulled = false; G.add(staub.p);
  }
  const layStaub = (t) => { const p = staub.p.geometry.attributes.position; for (let i = 0; i < staub.n; i++) {
    const h1 = (i * 0.61803) % 1, h2 = (i * 0.75487) % 1, h3 = (i * 0.56984) % 1, f = (t * 0.07 + h3) % 1, cap = 0.06 + 0.6 * h2, vorn = i % 3 === 0, lane = vorn ? 10 : Math.floor(h1 * 18), c0 = vorn ? EC[2] : EC[i % 4], q = Math.min(1, f / cap);
    const x = c0 - 11.05 + lane * 1.3 + 0.55 * q * (vorn || i & 1 ? -1 : 1), y0 = 16 + 11.8 * ((i * 0.4142) % 1), z = -61.2 - 20.4 * Math.min(f, cap) / 0.66, d = Math.max(0, (f - cap) / (1 - cap));
    p.setXYZ(i, x, y0 + (8.6 - y0) * d * d, z); } p.needsUpdate = true; };
  layStaub(0);
  /* ---------- Saugzuggebläse ---------- */
  // Der Kanal eines Filters kommt über das Dach, fällt ins Gebäude, läuft waagerecht durch das Axialgebläse und steigt wieder auf das Dach zum Kühler
  const FX = [5, 52], FZ = -100.6;
  const RKK = [[[38.5, 34, 47.2], [38.5, 36.6, 47.2], [38.5, 36.6, 48.8], [50.9, 36.6, 48.8], [50.9, 9, 48.8], [68, 9, 48.8], [68, 9, -118], [68, 20.5, -118], [57.8, 20.5, -118], [57.8, 20.5, -106]], [[57.8, 20.5, -117], [57.8, 29.2, -117], [10.8, 29.2, -117], [10.8, 20.5, -117], [10.8, 20.5, -106]]];
  const RKW = [[[57.8, 25.5, -117], [57.8, 25.5, -105], [67, 25.5, -105], [67, 9, -105], [67, 9, 44.6], [51.9, 9, 44.6], [51.9, 40, 44.6], [45.4, 40, 44.6], [45.4, 40, 47.2]], [[10.8, 25.5, -117], [10.8, 25.5, -105], [10.8, 29.2, -105], [57.8, 29.2, -105], [57.8, 25.5, -105]]];
  {
    const P = 'saugzug', b1 = (x0, x1, y0, y1, z0, z1, m = ductS) => add(edges(mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, P, { shell: true })), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    matt(hull(-45, 66, 5.02, 18, -119.5, -97, '#1f5f86', P)); b1(-45.1, 66.1, 0.2, 5, -119.6, -96.9, M.shell(0xb0aea6));
    { const tk = M.shell(0x1f9aa3), q = add(mesh(new T.PlaneGeometry(5, 4.4), M.shell(0x2a3238), P, { shell: true }), 66.16, 2.4, -101.5); q.rotation.y = Math.PI / 2; for (const z of [-98.7, -104.3]) { const t = add(mesh(new T.PlaneGeometry(0.5, 4.6), tk, P, { shell: true }), 66.17, 2.5, z); t.rotation.y = Math.PI / 2; } }
    const fm = paint(0x3f7aa8), bl = M.steel(), wM = () => { const m = M.shell(0xffffff); m.map = sheet('#e4e6e4', 10, 10); return m; }, km = keep(0x5b93b8, { map: tubes(5) });
    FX.forEach((x, i) => {
      const C = CC[i], xf = x - 11.5; b1(C - 4.5, C + 4.5, 5.5, 18.65, FZ - 3.4, FZ + 3.4); b1(C + 4.52, xf - 5.32, 5.5, 12.5, FZ - 3.4, FZ + 3.4); b1(xf + 5.32, x - 3.52, 5.5, 12.5, FZ - 3.4, FZ + 3.4); b1(x - 3.5, x + 3.5, 5.5, 18.08, FZ - 3.4, FZ + 3.4);
      add(mesh(new T.CylinderGeometry(3.4, 3.4, 10.6, 48, 1, true).rotateZ(Math.PI / 2), M.shell(0x3f7aa8), P, { shell: true }), xf, 9, FZ);
      for (const d of [-5.2, 5.2]) add(mesh(new T.TorusGeometry(3.4, 0.22, 10, 48).rotateY(Math.PI / 2), fm, P), xf + d, 9, FZ);
      const q = new T.Group(), ro = new T.Group(); q.position.set(xf, 9, FZ); q.rotation.y = Math.PI / 2; G.add(q); q.add(ro); fans.push(ro);
      ro.add(mesh(new T.CylinderGeometry(1.5, 1.5, 3.2, 32).rotateX(Math.PI / 2), dk, P));
      for (const dz of [-0.9, 0.9]) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, h = new T.Group(), b = mesh(new T.BoxGeometry(0.75, 1.7, 0.12), bl, P); b.position.y = 2.4; b.rotation.y = -0.7; h.add(b); h.position.z = dz; h.rotation.z = a; ro.add(h); }
      span(xf - 3, xf + 3, 0.2, 5.3, FZ - 2.2, FZ + 2.2, con, P);
      // Rauchgaskühler in den weißen Kanälen auf dem Dach
      b1(x - 5, x + 5, 18.1, 28, -119.9, FZ + 3.4, wM()); boxes([-107, -110, -113, -116].map((z) => [x, 23, z, 9.2, 8.8, 1.2]), km, P);
    });
    for (const x of [-40, -20, 16, 27]) span(x - 2, x + 2, 18.02, 20.6, -115, -109, lag, P); // Lüftung auf dem Dach
    // Wasser für die Rauchgaskühler: Kondensat kommt kalt aus dem Schwerbau, läuft durch die Rohrbündel und geht warm zurück
    const kwK = paint(0x3f7fb5), kwW = paint(0xc8694a); for (const q of RKK) tube(q, 0.36, kwK, P); for (const q of RKW) tube(q, 0.36, kwW, P);
    for (const x of FX) for (const z of [-107, -110, -113, -116]) { cylX(x + 4.5, x + 5.8, 20.5, z, 0.2, kwK, P, 14); cylX(x + 4.5, x + 5.8, 25.5, z, 0.2, kwW, P, 14); }
    { const l = [], b = []; for (let z = -90; z < 44; z += 13) { l.push([[66.4, 0.1, z], [66.4, 8.4, z], 0.16], [[68.6, 0.1, z], [68.6, 8.4, z], 0.16]); b.push([67.5, 8.5, z, 2.8, 0.22, 0.3]); } bars(l, steel, P, 10); boxes(b, steel, P); }
  }
  /* ---------- Rauchgaswäsche (REA) ---------- */
  const AX = [10, 42], AZ = -172, AR = 8.5, PY = 55.5, REAR = [], REAK = [], REAG = []; // REAR Umwälzung, REAK Kalkstein, REAG Gips
  const grp = paint(0xd9cfa0, { metalness: 0.05, roughness: 0.55 });
  const sprayM = new T.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  {
    hull(-10, 67, 18, 45, -198, -120.06, '#e6e9ea', 'rea'); hull(-10.05, 67.05, 0.2, 17.98, -198.05, -120.02, '#27548a', 'rea');
    const am = M.shell(0xb9c3cb), pi = paint(0x6d7a86), sl = paint(0xd6d3c4, { roughness: 0.3 });
    AX.forEach((x, i) => {
      add(mesh(new T.CylinderGeometry(AR, AR, 37, 56, 1, true), am, 'rea', { shell: true }), x, 19, AZ);
      add(mesh(new T.CylinderGeometry(4.5, AR, 5, 56, 1, true), am, 'rea', { shell: true }), x, 40.02, AZ);
      cyl(x, 0.6, 5, AZ, AR - 0.25, AR - 0.25, sl, 'rea', 48);                         // Sumpf mit Kalksteinsuspension
      const fx = FX[i]; add(edges(mesh(new T.BoxGeometry(7, 7, 30), ductS, 'rea', { shell: true })), fx, 23, -134.95); add(edges(mesh(new T.BoxGeometry(7, 21, 7), ductS, 'rea', { shell: true })), fx, 16, -153.47); loft('z', [x - 3.5, x + 3.5, 5.5, 12.5, -164.5], [fx - 3.5, fx + 3.5, 5.5, 12.5, -157], ductS, 'rea', true);
      for (const y of [21, 24, 27, 30]) { const l = [[[x - 7.8, y, AZ], [x + 7.8, y, AZ], 0.28]]; for (let d = -6.5; d <= 6.6; d += 2.2) { const q = Math.sqrt(60 - d * d); l.push([[x + d, y, AZ - q], [x + d, y, AZ + q], 0.13]); } bars(l, pi, 'rea');
        const sn = []; for (let d = -5.4; d <= 5.5; d += 2.7) for (let e = -5.4; e <= 5.5; e += 2.7) if (d * d + e * e < 46) sn.push([d, e]);
        const im = new T.InstancedMesh(new T.ConeGeometry(1.3, 2.3, 14, 1, true), sprayM, sn.length), m4 = new T.Matrix4(); sn.forEach(([d, e], k) => im.setMatrixAt(k, m4.makeTranslation(x + d, y - 1.35, AZ + e))); im.renderOrder = 4; im.userData.fx = true; G.add(im); }
      const dm = []; for (let d = -6.6; d <= 6.7; d += 1.1) { const q = Math.sqrt(64 - d * d); dm.push([x + d, 34, AZ, 0.12, 1.4, 2 * q]); } boxes(dm, steel, 'rea'); // Tropfenabscheider
      // Reingasleitung über das Dach in den Kühlturm
      const zI = -264 - i * 6; tube([[x, 42.3, AZ], [x, PY, AZ], [x, PY, zI], [x, 68, zI]], 4.5, grp, 'rea', 32);
      for (const z of [-184, -195]) span(x - 3, x + 3, 45.04, PY - 4.2, z - 0.5, z + 0.5, tr, 'rea');
      for (const z of [-186, -196.5, -207]) add(mesh(new T.TorusGeometry(4.6, 0.2, 8, 48), paint(0xb8ae80), 'rea'), x, PY, z);
    });
    // Umwälzpumpen: Jede Sprühebene hat ihre eigene Pumpe, die das Waschwasser aus dem Sumpf nach oben drückt
    const wr = paint(0x5f86a0, { metalness: 0.35 }), mo = paint(0x2f8a4a), pg = paint(0x2f6fb0), kr = paint(0xd8d2be), gi = paint(0xe9e6da);
    AX.forEach((x, i) => { const s = i ? 1 : -1; [21, 24, 27, 30].forEach((y, j) => { const z = AZ + (j - 1.5) * 2.6, e = Math.sqrt(AR * AR - (z - AZ) ** 2);
      const a = [[x + s * (e - 0.6), 2.2, z], [x + s * 11.2, 2.2, z]], b = [[x + s * 11.9, 2.9, z], [x + s * 11.9, y, z], [x + (i ? 4.5 : -6.5), y, z]]; tube(a, 0.42, wr, 'rea'); tube(b, 0.36, wr, 'rea'); REAR.push(a, b);
      cylX(x + s * 11.9 - 0.75, x + s * 11.9 + 0.75, 2.2, z, 0.85, pg, 'rea', 28); cylX(x + s * 13.6 - 0.95, x + s * 13.6 + 0.95, 2.2, z, 0.6, mo, 'rea', 24); span(Math.min(x + s * 11, x + s * 14.7), Math.max(x + s * 11, x + s * 14.7), 0.2, 1.4, z - 0.7, z + 0.7, con, 'rea'); }); });
    // Kalksteinsuspension aus den Behältern in beide Sümpfe, Gips aus den Sümpfen auf das Entwässerungsband
    const kl = [[56.2, 1.4, -133], [54.6, 1.4, -133], [54.6, 1.4, -161.4], [10, 1.4, -161.4], [10, 1.4, -164]]; tube(kl, 0.24, kr, 'rea', 12); for (const z of [-146, -159]) tube([[56.2, 1.4, z], [54.6, 1.4, z]], 0.24, kr, 'rea', 12); const k2 = [[42, 1.4, -161.4], [42, 1.4, -164]]; tube(k2, 0.24, kr, 'rea', 12); REAK.push(kl);
    const g1 = [[14, 3.6, -164.2], [14, 3.6, -158.6], [23, 3.6, -158.6], [23, 3.6, -139], [23, 10.6, -139], [23, 10.6, -134], [23, 9.35, -134]], g2 = [[38, 3.6, -164.2], [38, 3.6, -158.6], [23, 3.6, -158.6]]; for (const q of [g1, g2]) { tube(q, 0.24, gi, 'rea', 12); REAG.push(q); }
    // Kalksteinsuspension und Gipsentwässerung
    for (const z of [-133, -146, -159]) { cyl(60, 0.4, 12, z, 4, 4, paint(0xaeb7bf), 'rea'); cyl(60, 12, 13.4, z, 4, 0.8, paint(0xaeb7bf), 'rea'); }
    span(15, 31, 8, 9, -136, -131, dk, 'rea'); span(15.3, 30.7, 9.02, 9.4, -135.4, -131.6, paint(0xe9e6da), 'rea'); { const l = []; for (const x of [16, 23, 30]) for (const z of [-135, -132]) l.push([[x, 0.3, z], [x, 8, z], 0.2]); bars(l, dk, 'rea'); }
  }

  /* ================= Kühlturm ================= */
  const drops = { m: null, p: null, n: 700 };
  {
    const pts = []; for (let y = 14.7; y <= KH + 0.01; y += (KH - 14.7) / 48) pts.push(new T.Vector2(rT(y), y));
    const m = M.shell(0xffffff); m.roughness = 0.9; m.clearcoat = 0;
    m.map = canvasTex(512, 1024, (g) => { let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, '#9b958a'); gr.addColorStop(0.15, '#b7b1a5'); gr.addColorStop(1, '#bfb9ad'); g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
      for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(70,64,54,${0.02 + rnd() * 0.05})`; const w = 2 + rnd() * 9; g.fillRect(rnd() * 512, 0, w, 120 + rnd() * 800); }
      g.fillStyle = 'rgba(60,55,48,.13)'; for (let y = 0; y < 1024; y += 12) g.fillRect(0, y, 512, 1); g.fillStyle = 'rgba(40,36,30,.16)'; for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 3, 1024); }, 6, 1);
    const sh = mesh(new T.LatheGeometry(pts, 144), m, 'kuehlturm', { shell: true }); add(sh, TX, 0, TZ);
    add(mesh(new T.TorusGeometry(rT(KH) + 0.1, 0.8, 8, 144).rotateX(Math.PI / 2), con, 'kuehlturm'), TX, KH, TZ);
    add(mesh(new T.TorusGeometry(rT(14.7), 0.9, 8, 144).rotateX(Math.PI / 2), con, 'kuehlturm'), TX, 14.7, TZ);
    const l = []; for (let k = 0; k < 48; k++) { const a = (k + 0.5) / 48 * TAU; l.push([[TX + Math.cos(a) * rT(0), 0, TZ + Math.sin(a) * rT(0)], [TX + Math.cos(a) * rT(14.7), 14.7, TZ + Math.sin(a) * rT(14.7)], 0.65]); } bars(l, con, 'kuehlturm', 10); // 48 Stützen
    // Schallschutz am Lufteinlass, Leiter bis zum Kronenrand
    const sl = new T.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.7, metalness: 0.3 }), sp = [];
    for (let k = 0; k < 144; k++) { const a = k / 144 * TAU; if (Math.cos(a) > 0.55 && Math.sin(a) > 0.45 && Math.sin(a) < 0.85) continue; sp.push([[TX + Math.cos(a) * 80, 0.1, TZ + Math.sin(a) * 80], [TX + Math.cos(a) * 80, 8.5, TZ + Math.sin(a) * 80], 0.55]); } bars(sp, sl, 'kuehlturm', 4);
    { const lp = []; const a = 0.95; for (let y = 1; y <= KH; y += 199 / 40) { const r = rT(y) + 0.55; lp.push([TX + Math.cos(a) * r, y, TZ + Math.sin(a) * r]); } const cv = new T.CatmullRomCurve3(lp.map((q) => V3(...q))); G.add(mesh(new T.TubeGeometry(cv, 80, 0.4, 5), dk, 'kuehlturm')); }
    // Innen: Becken, Rieseleinbauten, Verteilrohre, Steigschacht
    cyl(TX, 0.13, 1, TZ, 74, 74, new T.MeshStandardMaterial({ color: 0x24506b, roughness: 0.12, metalness: 0.35 }), 'kuehlturm', 96);
    const fi = M.shell(0x6f8794); add(mesh(new T.CylinderGeometry(70.6, 71.2, 2.4, 96), fi, 'kuehlturm', { shell: true }), TX, 11.2, TZ);
    cyl(TX, 1, 15.4, TZ, 3.4, 3.4, con, 'kuehlturm', 32);
    const vp = []; for (let d = -64; d <= 64; d += 8) { const q = Math.sqrt(68 * 68 - d * d); vp.push([[TX - q, 13.6, TZ + d], [TX + q, 13.6, TZ + d], 0.35]); } vp.push([[TX, 14.6, TZ - 67], [TX, 14.6, TZ + 67], 0.9]); bars(vp, paint(0x6b88a0), 'kuehlturm', 10);
    const pos = new Float32Array(drops.n * 3); for (let i = 0; i < drops.n; i++) { const r = Math.sqrt((i * 0.61803) % 1) * 69, a = i * 2.39996; pos[i * 3] = TX + Math.cos(a) * r; pos[i * 3 + 1] = 1 + ((i * 0.754) % 1) * 9; pos[i * 3 + 2] = TZ + Math.sin(a) * r; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); drops.m = new T.PointsMaterial({ color: 0x9fd4ff, size: 0.7, transparent: true, opacity: 0, depthWrite: false }); drops.p = new T.Points(g, drops.m); drops.p.frustumCulled = false; G.add(drops.p);
  }
  // Schwaden: weiche Wolken, die im Turm aufsteigen und mit dem Wind nach Osten ziehen
  const plume = [];
  for (let i = 0; i < 54; i++) { const m = new T.SpriteMaterial({ map: softTex, color: 0xf2f4f6, transparent: true, opacity: 0, depthWrite: false, rotation: i }); const s = new T.Sprite(m); s.renderOrder = 5; s.userData = { f: i / 54, a: i * 2.4, r: 8 + (i * 7) % 26 }; G.add(s); plume.push(s); }

  /* ================= Asche ================= */
  const pAS = [[-56.8, 5.7, -71.5], [-59.4, 5.7, -71.5], [-59.4, 34, -71.5], [-70.7, 34, -71.5], [-70.7, 34, -78], [-70.7, 31.8, -78]];
  {
    const am = paint(0xb9bfc4), hb = paint(0x8c969d, { metalness: 0.4 }), hd = paint(0x5d6870, { metalness: 0.4 });
    for (const z of [-94, -78]) { cyl(-70.7, 6, 30, z, 6, 6, am, 'asche', 48); cyl(-70.7, 30, 32, z, 6, 1.2, am, 'asche', 48); cyl(-70.7, 2.6, 5.98, z, 1.2, 6, am, 'asche', 48);
      const l = []; for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU; l.push([[-70.7 + Math.cos(a) * 5.4, 0, z + Math.sin(a) * 5.4], [-70.7 + Math.cos(a) * 5.4, 6.4, z + Math.sin(a) * 5.4], 0.3]); } bars(l, dk, 'asche'); }
    // Flugasche: Sammelleitung hoch unter den Filtertrichtern, mit Druckluft ins Silo
    tube(pAS, 0.35, steel, 'asche', 14);
    // Nassasche: geschlossenes Förderband aus dem Kesselhaus, am Silo hebt ein Becherwerk die Asche nach oben
    const W = [[-1.85, 2.1, -39], [-20, 2.1, -39], [-44, 8, -39], [-44, 8, -48.2], [-62.4, 8, -48.2], [-62.4, 8, -93.2]], st = [];
    for (let i = 1; i < W.length; i++) {
      const A = V3(...W[i - 1]), B = V3(...W[i]), d = B.clone().sub(A), L = d.length(), g = new T.Group(); d.normalize(); const quer = V3(-d.z, 0, d.x).normalize(), auf = quer.clone().cross(d);
      g.position.copy(A).addScaledVector(d, L / 2); g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(d, auf, quer.clone())); G.add(g);
      const z = i < W.length - 1 ? 0.55 : 0; g.add(at(mesh(new T.BoxGeometry(L + z, 0.95, 1.1), hb, 'asche'), z / 2, 0, 0)); g.add(at(mesh(new T.BoxGeometry(L + z, 0.12, 1.3), hd, 'asche'), z / 2, 0.52, 0));
      for (let k = 1; k <= Math.floor(L / 9); k++) { const m = A.clone().addScaledVector(d, L * k / (Math.floor(L / 9) + 1)); if (m.y > 3.4) { for (const e of [-0.6, 0.6]) st.push([[m.x + quer.x * e, 0.1, m.z + quer.z * e], [m.x + quer.x * e, m.y - 0.5, m.z + quer.z * e], 0.12]); }
        if (i !== 2 || k > 1) pfeil(m.clone().addScaledVector(auf, 0.6).toArray(), d.toArray(), auf.toArray(), 1.3, 0xe0a868); const s = quer.x + quer.z > 0 ? 1 : -1; pfeil(m.clone().addScaledVector(quer, s * 0.56).toArray(), d.toArray(), quer.clone().multiplyScalar(s).toArray(), 1.1, 0xe0a868); }
    }
    bars(st, steel, 'asche', 10); boxes([[-62.4, 4.1, -94, 1.6, 8, 1.6], [-62.4, 21.4, -94, 1.5, 26.6, 1.5]], hb, 'asche'); boxes([[-62.4, 0.35, -94, 2.4, 0.5, 2.4], [-62.4, 34.95, -94, 1.9, 0.5, 1.9], ...[13, 18, 23, 28].map((y) => [-62.4, y, -94, 1.62, 0.18, 1.62])], hd, 'asche');
    boxes([[-67.05, 33.5, -94, 8, 0.95, 1.1]], hb, 'asche'); boxes([[-67.05, 34.02, -94, 8, 0.12, 1.3]], hd, 'asche'); cyl(-70.7, 31.9, 33.02, -94, 0.5, 0.5, hb, 'asche', 20);
    for (const y of [14, 24]) pfeil([-61.64, y, -94], [0, 1, 0], [1, 0, 0], 1.3, 0xe0a868); pfeil([-67, 34.09, -94], [-1, 0, 0], [0, 1, 0], 1.1, 0xe0a868);
  }

  /* ================= Maschinenhalle ================= */
  const SY = 16.4, FY = 14, MZc = 73, rotor = new T.Group(); rotor.position.set(0, SY, MZc); G.add(rotor);
  let hoch = []; // Stützen, Kran und Dachbinder der Halle
  const LPX = [8.5, 19, 29.5], UY = 23.7; // UY: Höhe der Überströmleitung
  const bladeM = M.steel();
  const schild = (txt, bg, fg, w, h) => canvasTex(256, Math.round(256 * h / w), (g, W0, H0) => { g.fillStyle = bg; g.fillRect(0, 0, W0, H0); g.fillStyle = fg; g.font = `700 ${Math.round(H0 * 0.62)}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, W0 / 2, H0 / 2 + 2); });
  // Besucher und Personal als Größenvergleich: [x, y, z, Drehung, Weste]
  const leute = (list, part) => {
    const mk = (geo, mat, f) => { const im = new T.InstancedMesh(geo, mat, list.length), m4 = new T.Matrix4(), q = new T.Quaternion(); list.forEach(([x, y, z, a], i) => { q.setFromAxisAngle(UP, a || 0); im.setMatrixAt(i, m4.compose(V3(x, y + f, z), q, V3(1, 1, 1))); }); im.computeBoundingSphere(); G.add(reg(im, part)); return im; };
    mk(new T.CylinderGeometry(0.17, 0.13, 0.85, 10).scale(1.2, 1, 0.8), paint(0x27324a), 0.43); const v = mk(new T.CapsuleGeometry(0.21, 0.42, 4, 12).scale(1.15, 1, 0.75), paint(0xffffff), 1.18); list.forEach((q, i) => v.setColorAt(i, new T.Color(q[4] ?? 0xff6a1a)));
    mk(new T.SphereGeometry(0.12, 14, 10), paint(0xd9a98a), 1.62); const hm = mk(new T.SphereGeometry(0.155, 16, 8, 0, TAU, 0, Math.PI / 2), paint(0xffffff), 1.65); list.forEach((q, i) => hm.setColorAt(i, new T.Color(q[5] ?? 0x1e9a4a)));
  };
  {
    const fl = paint(0x9a9d9f, { roughness: 0.75 }), tisch = paint(0x8d9194, { roughness: 0.75 });
    for (const q of [[-43.2, -20, 52.6, 94.5], [-19.98, 55.8, 52.6, 67.2], [-19.98, 55.8, 78.8, 94.5]]) span(q[0], q[1], FY - 0.45, FY, q[2], q[3], fl, 'haus');
    // Turbinentisch: eigener Boden mit Fuge zum Hallenboden, damit sich Schwingungen nicht übertragen
    const tp = (x0, x1, z0, z1) => add(mesh(new T.BoxGeometry(x1 - x0, 0.4, z1 - z0), tisch, 'haus'), (x0 + x1) / 2, FY - 0.21, (z0 + z1) / 2);
    tp(-19.9, 3.7, 67.32, 70.9); tp(-19.9, 3.7, 75.1, 78.68); tp(3.72, 34.4, 67.32, 67.95); tp(3.72, 34.4, 78.05, 78.68); tp(34.42, 55.7, 67.32, 70); tp(34.42, 55.7, 76, 78.68);
    // Hallenstützen mit Konsolen, Kranbahn, Dachbinder: nur die hintere Hallenhälfte, vorn bleibt der Blick frei
    const n0 = G.children.length;
    const kons = []; for (let x = -42; x <= 55; x += 9.7) { span(x - 0.45, x + 0.45, 0.2, 26.6, 53.15, 54.05, con, 'haus'); kons.push([x, 26.1, 54.35, 0.8, 0.9, 0.6]); }
    boxes(kons, con, 'haus');
    
    const bl = paint(0x2b5f9e), rdM = paint(0xc42a20, { roughness: 0.35 }), tb = [];
    span(-43, 55.6, 26.7, 27.6, 53.35, 54.25, bl, 'haus');
    for (let x = -42; x <= 55; x += 9.7) { tb.push([[x, 31.4, 53.2], [x, 31.4, HZ - 0.2], 0.16], [[x, 34.6, 53.2], [x, 34.6, HZ - 0.2], 0.16]); for (let z = 53.2; z < 67; z += 5.8) tb.push([[x, 31.4, z], [x, 34.6, z + 2.9], 0.1], [[x, 34.6, z + 2.9], [x, 31.4, z + 5.8], 0.1]); } bars(tb, dk, 'haus');
    // Zwei rote Brückenkrane: Kastenträger, Kopfträger, Laufkatze, Haken
    const tafel = new T.MeshStandardMaterial({ map: schild('125 t', '#f1f2f2', '#22262b', 3, 1), roughness: 0.6 });
    for (const x of [-32, 44]) {
      for (const d of [-1.8, 1.8]) { span(x + d - 0.5, x + d + 0.5, 27.9, 30, 55.2, HZ - 0.2, rdM, 'haus'); span(x + d - 0.5, x + d + 0.5, 28.6, 30, 53.5, 55.18, rdM, 'haus'); }
      span(x - 3, x + 3, 27.62, 28.58, 53.4, 54.2, rdM, 'haus');
      span(x - 2.2, x + 2.2, 30.02, 30.5, 61, 66.4, dk, 'haus'); span(x - 1.4, x + 1.4, 30.52, 31.3, 62, 65.4, lag, 'haus'); rail(x - 2.3, 55.4, x - 2.3, HZ - 0.3, 30, 'haus'); // Laufkatze
      bars([-0.3, 0.3].flatMap((a) => [-0.3, 0.3].map((b) => [[x + a, 24.2, 63.6 + b], [x + a, 30, 63.6 + b], 0.035])), steel, 'haus'); span(x - 0.45, x + 0.45, 23.2, 24.2, 63.2, 64, rdM, 'haus'); add(mesh(new T.TorusGeometry(0.42, 0.11, 10, 24, Math.PI * 1.5), dk, 'haus'), x, 22.7, 63.6);
      const t = add(mesh(new T.PlaneGeometry(3, 1).rotateY(x < 0 ? Math.PI / 2 : -Math.PI / 2), tafel, 'haus'), x + (x < 0 ? 2.32 : -2.32), 28.95, 59); void t;
    }
    hoch = G.children.slice(n0);
    for (let x = -42; x <= 55; x += 9.7) span(x - 0.4, x + 0.4, 0.2, FY - 0.47, 93, 93.8, con, 'haus'); // vordere Stützen nur bis zum Hallenboden
    // Turbinentisch: Stützen und Längsträger, getrennt vom Hallenboden
    for (const z of [MZc - 5, MZc + 5]) span(-19.4, 54, 11.6, 13.55, z - 0.55, z + 0.55, con, 'haus');
    const PX = [-18.6, -9.2, 2.6, 13.75, 24.25, 35.1, 49.6, 53.2], cl = [], br = [];
    for (const x of PX) { cl.push([x, 5.9, MZc - 5, 0.9, 11.4, 1.1], [x, 5.9, MZc + 5, 0.9, 11.4, 1.1]); if (x < 53 && x !== 35.1) br.push([x, 14.75, MZc, 0.8, 1.7, 2.6]); span(x - 0.42, x + 0.42, 11.6, 13.55, MZc - 4.44, MZc + 4.44, con, 'haus'); }
    boxes(cl, con, 'haus'); boxes(br, dk, 'haus');
    // Abgelegte Teile im Südschiff und am Westende: Reserveläufer auf Böcken, Haubenteile, Baucontainer, grüner Portalkran, Absperrpfosten
    const blk = paint(0x25282c), gr = paint(0x2f8a4a), ws = paint(0xe8eaeb), rs = [];
    { const y = 16.6, z = 87; cylX(-41, -27, y, z, 0.5, steel, 'haus', 24); for (const [k, r] of [[0.9, 1], [1.4, 1.25], [2, 1.5], [2.7, 1.8], [3.5, 2.15]]) for (const s of [-1, 1]) { cylX(-34 + s * k - 0.12, -34 + s * k + 0.12, y, z, r, bladeM, 'haus', 60); cylX(-34 + s * k - 0.2, -34 + s * k + 0.2, y, z, 0.95, M.cast(), 'haus', 30); }
      for (const x of [-39.6, -28.4]) { span(x - 0.4, x + 0.4, FY, y - 0.45, z - 0.9, z + 0.9, blk, 'haus'); span(x - 0.9, x + 0.9, FY, FY + 0.25, z - 1.3, z + 1.3, blk, 'haus'); } }
    for (const [x, r] of [[-20, 1.5], [-15.5, 1.8], [-10.5, 1.3]]) { add(mesh(new T.CylinderGeometry(r, r, 1.6, 36, 1, true, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2), paint(0x3a3e43, { side: T.DoubleSide }), 'haus'), x, FY + 0.17, 88); span(x - r - 0.3, x + r + 0.3, FY, FY + 0.16, 86.8, 89.2, paint(0xa9814f), 'haus'); }
    for (const [x, z, y] of [[-41, 57, 0], [-41, 60, 0], [-41, 57, 2.65]]) { span(x - 1.5, x + 4.5, FY + y, FY + y + 2.6, z, z + 2.4, ws, 'haus', 0.06); for (const d of [0, 2]) span(x + d, x + d + 1.2, FY + y + 1, FY + y + 1.9, z + 2.41, z + 2.45, blk, 'haus'); }
    { const l = [], X = -35; for (const x of [X - 3, X + 3]) { l.push([[x, FY + 0.3, 70.5], [x, FY + 5, 72], 0.13], [[x, FY + 0.3, 76.5], [x, FY + 5, 75], 0.13], [[x, FY + 0.3, 70.2], [x, FY + 0.3, 76.8], 0.13], [[x, FY + 5, 71.8], [x, FY + 5, 75.2], 0.13]); } l.push([[X - 3.6, FY + 5.2, 73.5], [X + 3.6, FY + 5.2, 73.5], 0.22]); bars(l, gr, 'haus', 8); }
    for (let x = -18; x <= 52; x += 5) for (const h of [0, 1, 2, 3]) rs.push([[x, FY + h * 0.27, 80.2], [x, FY + (h + 1) * 0.27, 80.2], 0.05]);
    bars(rs.filter((_, i) => i % 2 === 0), paint(0xd23a2a), 'haus'); bars(rs.filter((_, i) => i % 2), ws, 'haus');
    { const l = []; for (let x = -18; x < 52; x += 5) l.push([[x, FY + 0.98, 80.2], [x + 5, FY + 0.98, 80.2], 0.02]); bars(l, paint(0xd23a2a), 'haus', 4); }
    leute([[9, FY, 82, 0.2], [10.1, FY, 82.6, -0.3], [11, FY, 81.8, 0.4], [12.3, FY, 82.8, 0], [13.2, FY, 82, 0.6], [14.4, FY, 82.9, -0.5, 0x2b5fae, 0xf2f2f2], [40, FY, 81.8, 0.3], [41.2, FY, 82.4, -0.4], [-24, FY, 83, 1], [-23, FY, 83.8, 1.4, 0x2b5fae, 0xf2f2f2]], 'haus');
  }
  // Halbschalen: hintere Hälfte fest, vordere als Röntgenhülle, damit man Läufer und Schaufeln sieht
  const halfShell = (x0, x1, r0, r1, mat, hex, part, top) => {
    const L = x1 - x0, mk = (a, b, m, opt) => add(mesh(new T.CylinderGeometry(r1, r0, L, 40, 1, true, a, b).rotateZ(-Math.PI / 2), m, part, opt), (x0 + x1) / 2, SY, MZc);
    const s = M.shell(hex); if (top) { mk(Math.PI, Math.PI / 2, mat); weg(mk(Math.PI * 1.5, Math.PI / 2, s, { shell: true })); } else { mk(Math.PI / 2, Math.PI, mat); weg(mk(-Math.PI / 2, Math.PI, s, { shell: true })); }
  };
  // Gerundetes Gehäuse aus einem Profil [[x, r], …], ebenso halbiert
  // Hintere Hälfte des Innengehäuses und die Schnittflächen: innen = Kontur um die Schaufeln, aussen = Außenkontur
  const cutM = keep(0x59646e, { metalness: 0.45, roughness: 0.5 });
  const mantel = (innen, aussen, mat, part, y = SY, z = MZc, m2 = cutM) => {
    add(mesh(new T.LatheGeometry(innen.map(([x, r]) => new T.Vector2(r, x)), 32, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2), mat, part), 0, y, z);
    for (const s of [-1, 1]) { const sh = new T.Shape(); [...aussen, ...[...innen].reverse()].forEach(([x, r], i) => (i ? sh.lineTo(x, s * r) : sh.moveTo(x, s * r))); sh.closePath(); add(mesh(new T.ShapeGeometry(sh), m2, part), 0, y, z + 0.004); }
  };
  const halfLathe = (prof, mat, hex, part) => { const g = (a) => new T.LatheGeometry(prof.map(([x, r]) => new T.Vector2(r, x)), 32, a, Math.PI).rotateZ(-Math.PI / 2); add(mesh(g(Math.PI / 2), mat, part), 0, SY, MZc); weg(add(mesh(g(-Math.PI / 2), M.shell(hex), part, { shell: true }), 0, SY, MZc)); };
  const endCap = (x, r, mat, part, top) => add(mesh(new T.CircleGeometry(r, 40, top ? 0 : Math.PI / 2, top ? Math.PI / 2 : Math.PI).rotateY(Math.PI / 2), mat, part), x, SY, MZc);
  const lagD = paint(0xd2d6da, { metalness: 0.55, roughness: 0.36, side: T.DoubleSide });
  const rows = (xs, hub, tip, part, n, w, tw, mitte = 1e9) => { // Laufschaufelkränze am Läufer. Rechts der Mitte strömt der Dampf nach rechts, dort stehen die Schaufeln spiegelverkehrt
    const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bladeM, xs.length * n), m4 = new T.Matrix4(), q = new T.Quaternion(), qa = new T.Quaternion(), qt = new T.Quaternion(); let i = 0;
    for (const x of xs) { const h = hub(x), t = tip(x); for (let k = 0; k < n; k++) { const a = k / n * TAU; qa.setFromAxisAngle(V3(1, 0, 0), a); qt.setFromAxisAngle(V3(0, 1, 0), x > mitte ? -tw : tw); q.copy(qa).multiply(qt); const r = (h + t) / 2; im.setMatrixAt(i++, m4.compose(V3(x, Math.cos(a) * r, Math.sin(a) * r), q, V3(w, t - h, 0.06))); } }
    im.computeBoundingSphere(); rotor.add(reg(im, part));
  };
  const rcyl = (x0, x1, r0, r1, mat, part) => rotor.add(at(mesh(new T.CylinderGeometry(r1, r0, x1 - x0, 40).rotateZ(-Math.PI / 2), mat, part), (x0 + x1) / 2, 0, 0));
  const silber = paint(0xc3c9ce, { metalness: 0.5 }), gelb = paint(0xf0b81a, { roughness: 0.4 });
  {
    const cast = M.cast();
    rcyl(-19.6, 53.2, 0.38, 0.38, steel, 'hdmd');
    // Hochdruck: einflutig, dicke Wände, kurze Schaufeln; bauchige silberne Dämmung
    halfLathe([[-17.8, 0.5], [-17.8, 1.2], [-17.3, 1.62], [-16.4, 1.85], [-11.8, 1.85], [-10.9, 1.62], [-10.4, 1.2], [-10.4, 0.5]], lagD, 0xd2d6da, 'hdmd');
    const innen = paint(0x8b949c, { metalness: 0.5, roughness: 0.45, side: T.DoubleSide });
    mantel([[-17.45, 0.5], [-17.45, 1.2], [-16.95, 1.42], [-16.86, 1.13], [-13.2, 0.95], [-13.1, 1.28], [-11.3, 1.28], [-10.75, 1], [-10.75, 0.5]], [[-17.8, 0.5], [-17.8, 1.2], [-17.3, 1.62], [-16.4, 1.85], [-11.8, 1.85], [-10.9, 1.62], [-10.4, 1.2], [-10.4, 0.5]], innen, 'hdmd');
    rcyl(-16.9, -11.1, 0.62, 0.72, cast, 'hdmd'); { const xs = []; for (let x = -13.4; x > -16.8; x -= 0.26) xs.push(x); rows(xs, () => 0.68, (x) => 0.86 + (-13.4 - x) * 0.05, 'hdmd', 44, 0.1, 0.5); }
    // Mitteldruck: zweiflutig, Dampf tritt in der Mitte ein
    halfLathe([[-8.4, 0.5], [-8.4, 1.5], [-7.8, 2.0], [-6.6, 2.35], [0, 2.35], [1.1, 2.0], [1.7, 1.5], [1.7, 0.5]], lagD, 0xd2d6da, 'hdmd');
    mantel([[-8.1, 0.5], [-8.1, 1.45], [-7.75, 1.75], [-7.25, 1.85], [-7.2, 1.74], [-4, 1.1], [-3.95, 1.5], [-2.65, 1.5], [-2.6, 1.1], [0.6, 1.74], [0.65, 1.85], [1, 1.75], [1.4, 1.42], [1.4, 0.5]], [[-8.4, 0.5], [-8.4, 1.5], [-7.8, 2.0], [-6.6, 2.35], [0, 2.35], [1.1, 2.0], [1.7, 1.5], [1.7, 0.5]], innen, 'hdmd');
    rcyl(-7.4, 0.8, 0.8, 0.8, cast, 'hdmd'); { const xs = []; for (let k = 0; k < 9; k++) { xs.push(-3.3 - 0.75 - k * 0.38, -3.3 + 0.75 + k * 0.38); } rows(xs, () => 0.8, (x) => 1.0 + (Math.abs(x + 3.3) - 0.75) * 0.2, 'hdmd', 48, 0.14, 0.5, -3.3); }
    for (const x of [-16, -12, -6.5, 0]) span(x - 0.35, x + 0.35, FY - 0.1, SY - (x < -9 ? 1.8 : 2.3) + 0.35, MZc - 1.5, MZc + 1.5, dk, 'hdmd');
    // Schnellschluss- und Regelventile an den Dampfleitungen, die durch den Boden heraufkommen
    for (const [x, r] of [[-12.4, 0.85], [-4.6, 0.9], [-2, 0.9]]) { cyl(x, SY - 1.3, SY + 1.4, 66.4, r, r, silber, 'hdmd', 28); cyl(x, SY + 1.4, SY + 1.75, 66.4, r + 0.12, r + 0.12, dk, 'hdmd', 28); cyl(x, SY + 1.75, SY + 3.3, 66.4, 0.38, 0.38, gelb, 'hdmd', 20); span(x - 0.5, x + 0.5, FY, SY - 1.32, 65.9, 66.9, dk, 'hdmd'); }
    // Lagergehäuse zwischen den Teilturbinen, gelb wie im Video
    for (const x of [-18.9, -9.4, 2.65, 13.75, 24.25]) { const w = x === -18.9 ? 0.7 : 0.62; add(mesh(new T.CylinderGeometry(1.15, 1.15, 2 * w, 28, 1, false, Math.PI, Math.PI).rotateZ(-Math.PI / 2), gelb, 'hdmd'), x, SY, MZc); span(x - w, x + w, 15.62, SY, MZc - 1.15, MZc + 1.15, gelb, 'hdmd'); }
    // Niederdruck: drei zweiflutige Teilturbinen unter großen gelben Hauben, die auf dem Hallenboden stehen
    const abM = paint(0xc2a552, { roughness: 0.55 }), HR = 4.9, sie = M.shell(0xffffff); sie.map = schild('SIEMENS', '#1a8a92', '#ffffff', 1.9, 0.5);
    for (const c0 of LPX) {
      halfShell(c0 - 3.9, c0 + 3.9, HR, HR, yel, 0xf0b81a, 'nd', true); for (const s of [-1, 1]) { halfShell(...(s < 0 ? [c0 - 4.4, c0 - 3.9, HR - 0.45, HR] : [c0 + 3.9, c0 + 4.4, HR, HR - 0.45]), yel, 0xf0b81a, 'nd', true); endCap(c0 + s * 4.4, HR - 0.45, yel, 'nd', true); }
      span(c0 - 4.4, c0 + 4.4, FY + 0.02, SY - 0.16, MZc - HR, MZc - HR + 0.14, yel, 'nd'); { const q = M.shell(0xf0b81a); weg(add(mesh(new T.BoxGeometry(8.8, 2.2, 0.14), q, 'nd', { shell: true }), c0, 15.13, MZc + HR - 0.07)); weg(add(mesh(new T.BoxGeometry(9.1, 0.3, 0.5), q, 'nd', { shell: true }), c0, SY, MZc + HR + 0.05)); weg(add(mesh(new T.BoxGeometry(9.1, 0.18, 0.5), q, 'nd', { shell: true }), c0, FY + 0.1, MZc + HR + 0.05)); }
      // Schnittkante der Haube, hintere Hälfte der Innengehäuse mit den Einströmspalten in der Mitte
      span(c0 - 3.9, c0 + 3.9, SY + HR - 0.16, SY + HR + 0.01, MZc - 0.12, MZc, yel, 'nd'); for (const s of [-1, 1]) { span(c0 + s * 4.4 - 0.05, c0 + s * 4.4 + 0.05, SY, SY + HR - 0.5, MZc - 0.16, MZc, yel, 'nd'); const K = [[0.55, 1.36], [0.75, 1.37], [1.05, 1.46], [1.42, 1.62], [1.82, 1.83], [2.27, 2.1], [2.8, 2.4], [3.05, 2.56]].map(([d, q]) => [c0 + s * d, q]), A = K.map(([x, q]) => [x, q + 0.16]); mantel(K, A, innen, 'nd'); }
      span(c0 - 4.55, c0 + 4.55, SY - 0.15, SY + 0.15, MZc - HR - 0.3, MZc - HR + 0.2, yel, 'nd'); span(c0 - 4.55, c0 + 4.55, FY + 0.01, FY + 0.2, MZc - HR - 0.3, MZc - HR - 0.01, yel, 'nd');
      const rp = []; for (let x = -4; x <= 4.05; x += 1) rp.push([c0 + x, 15.2, MZc - HR - 0.12, 0.12, 1.9, 0.22]); boxes(rp, yel, 'nd');
      weg(add(mesh(new T.PlaneGeometry(1.9, 0.5), sie, 'nd', { shell: true }), c0, 15.3, MZc + HR + 0.06));
      const ex = M.shell(0xc7a43a); weg(add(mesh(new T.BoxGeometry(8.7, 5.2, 9.4), ex, 'nd', { shell: true }), c0, SY - 2.62, MZc));
      span(c0 - 4.35, c0 + 4.35, 11.2, FY - 0.46, 68.3, 68.42, abM, 'nd'); for (const s of [-1, 1]) span(c0 + s * 4.32 - 0.05, c0 + s * 4.32 + 0.05, 11.2, SY - 0.2, 68.44, MZc, abM, 'nd'); // Abdampfschacht, hintere Hälfte
      rcyl(c0 - 3.4, c0 + 3.4, 1.0, 1.0, cast, 'nd');
      const xs = [0.7, 1.05, 1.42, 1.82, 2.27, 2.8]; rows([...xs.map((d) => c0 - d), ...xs.map((d) => c0 + d)], () => 1.0, (x) => { const d = Math.abs(x - c0); return 1.28 + 1.03 * Math.pow((d - 0.7) / 2.1, 1.6); }, 'nd', 42, 0.2, 0.6, c0);
      // Dampfeintritt oben mit kleiner Bühne
      cyl(c0, SY + HR - 0.1, UY - 0.9, MZc, 0.92, 0.92, yel, 'nd', 28); cyl(c0, SY + HR + 0.35, SY + HR + 0.6, MZc, 1.25, 1.25, yel, 'nd', 28); { const g = add(mesh(new T.RingGeometry(1.26, 2.1, 32).rotateX(-Math.PI / 2), dk, 'nd'), c0, SY + HR + 0.45, MZc); g.material.side = T.DoubleSide; }
      const pr = []; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, b = (k + 1) / 12 * TAU, X = (q) => c0 + Math.cos(q) * 2.08, Z = (q) => MZc + Math.sin(q) * 2.08, y = SY + HR + 0.45; pr.push([[X(a), y, Z(a)], [X(a), y + 1.1, Z(a)], 0.045], [[X(a), y + 0.55, Z(a)], [X(b), y + 0.55, Z(b)], 0.04], [[X(a), y + 1.1, Z(a)], [X(b), y + 1.1, Z(b)], 0.045]); } bars(pr, gelb, 'nd', 6);
    }
    // Laufbühne auf Stützen hinter den Hauben, silbernes Geländer
    { const y = 19.6, l = []; span(3.6, 34.6, y - 0.18, y, 64.6, 66.1, dk, 'nd'); for (const z of [64.75, 65.95]) { span(3.6, 34.6, y - 0.6, y - 0.19, z - 0.12, z + 0.12, gelb, 'nd'); for (let x = 4; x <= 34.4; x += 5.05) l.push([[x, FY, z], [x, y - 0.6, z], 0.13]); } bars(l, gelb, 'nd', 8); rail(3.6, 64.65, 34.6, 64.65, y, 'nd', steel); rail(3.6, 66.05, 34.6, 66.05, y, 'nd', steel);
      const t = []; for (let k = 0; k < 18; k++) t.push([2.9 - k * 0.3, FY + (y - FY) * (1 - k / 18), 65.35, 0.32, 0.06, 1.1]); boxes(t, dk, 'nd'); bars([[[3.4, y, 64.8], [-2.2, FY, 64.8], 0.09], [[3.4, y, 65.9], [-2.2, FY, 65.9], 0.09], [[3.4, y + 1, 64.8], [-2.2, FY + 1, 64.8], 0.045], [[3.4, y + 1, 65.9], [-2.2, FY + 1, 65.9], 0.045]], gelb, 'nd'); }
  }
  /* ---------- Generator und Erreger ---------- */
  {
    const GR = 2.6; halfShell(37, 48.6, GR, GR, yel, 0xf0b81a, 'generator'); for (const x of [37, 48.6]) endCap(x, GR, yel, 'generator');
    for (const x of [37.15, 37.55, 37.95, 38.35, 48.35]) add(mesh(new T.CylinderGeometry(2.9, 2.9, 0.16, 56, 1, true).rotateZ(-Math.PI / 2), yel, 'generator'), x, SY, MZc), add(mesh(new T.RingGeometry(2.62, 2.9, 56).rotateY(Math.PI / 2), yel, 'generator'), x - 0.08, SY, MZc), add(mesh(new T.RingGeometry(2.62, 2.9, 56).rotateY(Math.PI / 2), yel, 'generator'), x + 0.08, SY, MZc);
    const mg = paint(0xc0186a), core = paint(0x5a6068, { side: T.DoubleSide, metalness: 0.6 }), cu = M.copper();
    for (const s of [-1, 1]) span(38.5, 48.2, SY - 0.09, SY + 0.09, MZc + s * GR - 0.03 + s * 0.05, MZc + s * GR + 0.03 + s * 0.05, mg, 'generator'); // farbiger Streifen
    // Sockel mit Rippen und Öffnungen
    { const rp = []; for (const s of [-1, 1]) { const z = MZc + s * 3.05; rp.push([43, 15.95, z, 10.6, 0.16, 0.5], [43, 14.12, z, 10.6, 0.2, 0.5]); for (let x = 37.8; x <= 48.3; x += 1.15) rp.push([x, 15, z, 0.14, 1.75, 0.4]); } boxes(rp, yel, 'generator'); span(37.8, 48.2, 14.22, 15.86, MZc - 2.95, MZc - 2.85, yel, 'generator'); const q = M.shell(0xe0a812); weg(add(mesh(new T.BoxGeometry(10.4, 1.64, 0.1), q, 'generator', { shell: true }), 43, 15.04, MZc + 2.9)); }
    { const q = M.shell(0xffffff); q.map = schild('SIEMENS', '#1a8a92', '#ffffff', 2.2, 0.6); const p = weg(add(mesh(new T.PlaneGeometry(2.2, 0.6), q, 'generator', { shell: true }), 44.4, SY + 1.36, MZc + 2.36)); p.rotation.x = -0.52; }
    add(mesh(new T.CylinderGeometry(2.2, 2.2, 8, 48, 1, true, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2), core, 'generator'), 42.8, SY, MZc);
    { const bl = keep(0xffffff, { metalness: 0.5, map: canvasTex(64, 8, (g) => { g.fillStyle = '#7d858d'; g.fillRect(0, 0, 64, 8); g.fillStyle = '#4d555d'; for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 2, 8); }, 6, 1) }); for (const s of [-1, 1]) { const F = (x0, x1, a, b, m) => add(mesh(new T.PlaneGeometry(x1 - x0, b - a), m, 'generator'), (x0 + x1) / 2, SY + s * (a + b) / 2, MZc + 0.004); F(38.8, 46.8, 1.56, 2.2, bl); F(37, 48.6, 2.44, 2.6, cutM); } } // Schnittflächen: Blechpaket des Ständers und Gehäuse
    const st = [[], [], []]; for (let k = 0; k < 24; k++) { const a = Math.PI * (k + 0.5) / 24, y = SY + Math.cos(a) * 1.45, z = MZc - Math.sin(a) * 1.45; st[k >> 3].push([[38, y, z], [47.6, y, z], 0.09]); }
    [0xd8483c, 0x3f78c8, 0xe6b422].forEach((q, i) => bars(st[i], keep(q, { metalness: 0.5 }), 'generator', 8)); // drei Phasen, je 60 Grad: rot, blau, gelb
    rcyl(38.4, 47.2, 0.95, 0.95, M.cast(), 'generator'); for (let k = 0; k < 12; k++) { const a = (k < 6 ? 0 : Math.PI) + (32.5 + (k % 6) * 23) * Math.PI / 180, b = mesh(new T.BoxGeometry(8.8, 0.12, 0.2), cu, 'generator'); /* zwei Pole ohne Nuten */ b.position.set(42.8, Math.cos(a) * 0.98, Math.sin(a) * 0.98); b.rotation.x = a; rotor.add(b); }
    span(38.8, 48, FY - 0.1, SY - 2.62, MZc - 1.8, MZc + 1.8, dk, 'generator');
    // Bühne oben auf dem Generator mit silberner Leitung und Leiter
    { const y = SY + 3.1, l = []; span(38.9, 48.6, y - 0.12, y, MZc - 2.3, MZc - 1.1, paint(0x6f7f92), 'generator'); rail(38.9, MZc - 2.3, 48.6, MZc - 2.3, y, 'generator', steel); rail(38.9, MZc - 1.1, 48.6, MZc - 1.1, y, 'generator', steel); cylX(38.7, 48.7, y + 0.42, MZc - 2.75, 0.28, lag, 'generator', 20); for (let x = 39.4; x <= 48.3; x += 2.2) l.push([[x, y - 0.1, MZc - 1.7], [x, SY + 2.2, MZc - 1.3], 0.08], [[x, y - 0.1, MZc - 2.3], [x, SY + 1.7, MZc - 1.95], 0.08]);
      for (const z of [-2.15, -1.6]) l.push([[49, FY, MZc + z], [49, y + 1, MZc + z], 0.05]); for (let q = FY + 0.3; q < y; q += 0.3) l.push([[49, q, MZc - 2.15], [49, q, MZc - 1.6], 0.035]); bars(l, paint(0x5f7590, { metalness: 0.4 }), 'generator', 6); }
    // Kühler- und Ölleitungen am turbinenseitigen Ende: vier gelbe Rohre, die zum Boden führen
    for (let i = 0; i < 4; i++) tube([[35.1 + i * 0.34, SY + 0.7, MZc - 0.6], [35.1 + i * 0.34, SY + 3.2, MZc - 0.6], [35.1 + i * 0.34, SY + 3.2, MZc - 3.5], [35.1 + i * 0.34, FY + 0.5, MZc - 3.5]], 0.11, gelb, 'generator', 10);
    span(34.8, 36.45, FY, FY + 0.6, MZc - 4, MZc - 3, gelb, 'generator'); span(34.7, 36.7, 14.02, 15.5, MZc - 1.3, MZc + 1.3, gelb, 'generator', 0.12); add(mesh(new T.CylinderGeometry(1, 1, 1.5, 28, 1, false, Math.PI, Math.PI).rotateZ(-Math.PI / 2), gelb, 'generator'), 35.6, SY, MZc); span(34.85, 36.35, 15.52, SY, MZc - 1, MZc + 1, gelb, 'generator');
    // Erreger: begehbares gelbes Haus mit Tür und Fenster
    span(50.2, 55.5, FY, FY + 0.25, MZc - 1.9, MZc + 1.9, con, 'generator'); span(50.3, 55.4, FY + 0.26, SY + 1.55, MZc - 1.75, MZc + 1.75, gelb, 'generator', 0.05);
    { const z = MZc + 1.76; span(51.6, 52.7, FY + 0.4, FY + 2.65, z, z + 0.05, yel, 'generator'); span(51.9, 52.4, FY + 1.75, FY + 2.25, z + 0.05, z + 0.08, dk, 'generator'); span(52.5, 52.6, FY + 1.3, FY + 1.6, z + 0.05, z + 0.14, dk, 'generator'); }
  }
  /* ================= Leitwarte: runder Kopf am Westende der Halle, auf Höhe des Hallenbodens. Einrichtung nach den Videos ================= */
  {
    const LX = -57, LZ = 105, LY = 14, P = 'leitwarte', wand = paint(0xc98444, { roughness: 0.55, side: T.DoubleSide, map: canvasTex(256, 64, (g) => { g.fillStyle = '#f2ddc4'; g.fillRect(0, 0, 256, 64); for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(120,60,20,${0.03 + (k % 5) * 0.02})`; g.fillRect(0, (k * 37) % 64, 256, 1); } g.fillStyle = 'rgba(60,30,10,.5)'; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 1.5, 64); }, 1, 1) });
    const blau = paint(0x1f5aa8), platte = paint(0x3f74b8, { roughness: 0.35 }), holz = paint(0xd6ab74), hell = paint(0xe9e7e2), schwarz = paint(0x1b1d21), weiss = paint(0xf0f0ee);
    // Bildschirminhalte: Fließbild, Kurven, Alarmliste
    const scr = (w, h, draw) => { const m = new T.MeshBasicMaterial({ map: canvasTex(w, h, draw), side: T.DoubleSide, toneMapped: false }); m.color.setScalar(0.92); return m; };
    const kurven = (g, x, y, w, h, n, cs) => { g.fillStyle = '#eef6f7'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(0,60,80,.18)'; g.lineWidth = 1; for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(x + w * k / 8, y); g.lineTo(x + w * k / 8, y + h); g.stroke(); } for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x, y + h * k / 4); g.lineTo(x + w, y + h * k / 4); g.stroke(); }
      for (let c = 0; c < n; c++) { g.strokeStyle = cs[c % cs.length]; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 60; k++) { const f = k / 60, v = 0.2 + 0.6 * ((c + 0.5) / n) + 0.07 * Math.sin(k * 0.3 + c * 2) + 0.03 * Math.sin(k * 0.9 + c); k ? g.lineTo(x + w * f, y + h * v) : g.moveTo(x, y + h * v); } g.stroke(); } };
    const bild = (g, x, y, w, h) => { g.fillStyle = '#cfe9ee'; g.fillRect(x, y, w, h); g.lineWidth = 3; const L = (c, p) => { g.strokeStyle = c; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(x + a * w, y + b * h) : g.moveTo(x + a * w, y + b * h))); g.stroke(); };
      g.fillStyle = '#9fb7bd'; g.fillRect(x + 0.08 * w, y + 0.15 * h, 0.14 * w, 0.68 * h); g.fillStyle = '#e07a3a'; g.fillRect(x + 0.1 * w, y + 0.5 * h, 0.1 * w, 0.25 * h);
      L('#c8322a', [[0.22, 0.25], [0.4, 0.25], [0.4, 0.45]]); L('#e0862e', [[0.22, 0.35], [0.52, 0.35], [0.52, 0.42]]); L('#2f6fc0', [[0.75, 0.75], [0.3, 0.75], [0.3, 0.6], [0.22, 0.6]]);
      g.fillStyle = '#f7fbfc'; g.strokeStyle = '#33474e'; g.lineWidth = 2; for (const [a, b, s] of [[0.38, 0.5, 0.05], [0.5, 0.5, 0.07], [0.64, 0.5, 0.09], [0.78, 0.5, 0.09]]) { g.beginPath(); g.moveTo(x + (a - s * 0.5) * w, y + (b - 0.05) * h); g.lineTo(x + (a + s * 0.5) * w, y + (b - 0.13) * h); g.lineTo(x + (a + s * 0.5) * w, y + (b + 0.13) * h); g.lineTo(x + (a - s * 0.5) * w, y + (b + 0.05) * h); g.closePath(); g.fill(); g.stroke(); }
      g.beginPath(); g.arc(x + 0.91 * w, y + 0.5 * h, 0.07 * h, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#14313a'; g.font = `600 ${Math.round(h * 0.08)}px Arial, sans-serif`; [['1.012 MW', 0.8, 0.22], ['275 bar', 0.27, 0.2], ['580 °C', 0.42, 0.2], ['50,00 Hz', 0.8, 0.9]].forEach(([t, a, b]) => g.fillText(t, x + a * w - 20, y + b * h)); };
    const gross = scr(2048, 512, (g, w, h) => { g.fillStyle = '#dfeff2'; g.fillRect(0, 0, w, h); bild(g, 0, 0, w * 0.5 - 4, h); kurven(g, w * 0.5 + 4, 0, w * 0.25 - 8, h, 5, ['#111', '#c8322a', '#2f6fc0']); kurven(g, w * 0.75 + 4, 0, w * 0.25 - 4, h * 0.5 - 4, 3, ['#111', '#2a8a4a']); kurven(g, w * 0.75 + 4, h * 0.5 + 4, w * 0.25 - 4, h * 0.5 - 4, 3, ['#111', '#e0862e']); g.fillStyle = '#20343c'; for (const x of [0.5, 0.75]) g.fillRect(w * x - 3, 0, 6, h); });
    gross.map.wrapS = T.RepeatWrapping; gross.map.repeat.x = -1;
    const mon = [scr(256, 160, (g, w, h) => bild(g, 0, 0, w, h)), scr(256, 160, (g, w, h) => kurven(g, 0, 0, w, h, 4, ['#111', '#c8322a', '#2f6fc0'])), scr(256, 160, (g, w, h) => { g.fillStyle = '#15384a'; g.fillRect(0, 0, w, h); for (let y = 8; y < h; y += 14) { g.fillStyle = ['#7fd0a0', '#e8e8e8', '#f0b040'][(y / 14 | 0) % 3]; g.fillRect(8, y, 90 + (y * 37) % 120, 6); } })];
    const wx = (g, o, x, y, z, ry = 0) => { at(o, x, y, z); o.rotation.y = ry; g.add(o); return o; };
    // Ein Leitstand: gebogene Holzwand mit Großbild, davor das runde Pult. Blickrichtung lokal −z
    const leitstand = (x, z, ry, n, besetzt) => {
      const g = new T.Group(); g.position.set(x, LY, z); g.rotation.y = ry; g.scale.set(1.18, 1.04, 1.18); G.add(g); const R = 5, B = (w, h, d, m) => mesh(new T.BoxGeometry(w, h, d), m, P);
      g.add(at(mesh(new T.CylinderGeometry(R, R, 3.3, 48, 1, true, Math.PI - 1.02, 2.04), wand, P), 0, 1.65, 0));
      g.add(at(mesh(new T.CylinderGeometry(R - 0.06, R - 0.06, 1.95, 48, 1, true, Math.PI - 0.6, 1.2), schwarz, P), 0, 2.02, 0)); g.add(at(mesh(new T.CylinderGeometry(R - 0.12, R - 0.12, 1.75, 48, 1, true, Math.PI - 0.57, 1.14), gross, P), 0, 2.02, 0));
      for (const s of [-1, 1]) for (const h of [1.6, 2.45]) { const a = s * 0.79; wx(g, B(1.35, 0.78, 0.08, schwarz), Math.sin(a) * (R - 0.14), h, -Math.cos(a) * (R - 0.14), -a); wx(g, mesh(new T.PlaneGeometry(1.25, 0.7), mon[h > 2 ? 1 : 0], P), Math.sin(a) * (R - 0.2), h, -Math.cos(a) * (R - 0.2), -a); }
      const sector = (r0, r1, a, d, m, y) => { const s = new T.Shape(); s.absarc(0, 0, r1, Math.PI / 2 - a, Math.PI / 2 + a, false); s.absarc(0, 0, r0, Math.PI / 2 + a, Math.PI / 2 - a, true); s.closePath(); const q = mesh(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2), m, P); q.position.y = y; g.add(q); };
      sector(2.05, 3.05, 1.15, 0.05, platte, 0.74); sector(1.99, 3.11, 1.17, 0.045, holz, 0.692); sector(2.85, 2.95, 1.12, 0.69, hell, 0);
      for (let k = 0; k < 5; k++) { const a = -1.1 + k * 0.55; wx(g, B(0.06, 0.69, 0.8, holz), Math.sin(a) * 2.5, 0.345, -Math.cos(a) * 2.5, -a); }
      for (let k = 0; k < n; k++) { const a = (-1 + 2 * (k + 0.5) / n) * 1.05, sx = Math.sin(a), cz = -Math.cos(a); wx(g, B(0.56, 0.36, 0.04, schwarz), sx * 2.72, 1.05, cz * 2.72, -a); wx(g, mesh(new T.PlaneGeometry(0.52, 0.32), mon[k % 3], P), sx * 2.694, 1.05, cz * 2.694, -a); wx(g, B(0.06, 0.14, 0.05, schwarz), sx * 2.75, 0.85, cz * 2.75, -a); wx(g, B(0.22, 0.02, 0.16, schwarz), sx * 2.75, 0.8, cz * 2.75, -a);
        if (k % 2 === 0) { wx(g, B(0.46, 0.025, 0.15, schwarz), sx * 2.3, 0.805, cz * 2.3, -a); wx(g, B(0.07, 0.03, 0.1, schwarz), sx * 2.3 + Math.cos(a) * 0.36, 0.807, cz * 2.3 + Math.sin(a) * 0.36, -a); } else wx(g, B(0.2, 0.06, 0.2, weiss), sx * 2.32, 0.82, cz * 2.32, -a); }
      [-0.72, 0, 0.72].forEach((a, i) => { const sx = Math.sin(a), cz = -Math.cos(a), r = 1.45; // Bürostühle, teils besetzt
        wx(g, B(0.5, 0.08, 0.48, schwarz), sx * r, 0.48, cz * r, -a); wx(g, B(0.46, 0.62, 0.07, schwarz), sx * (r - 0.27), 0.88, cz * (r - 0.27), -a); wx(g, mesh(new T.CylinderGeometry(0.035, 0.035, 0.4, 8), steel, P), sx * r, 0.25, cz * r); for (const q of [0, 1.05, 2.1]) wx(g, B(0.6, 0.05, 0.06, schwarz), sx * r, 0.06, cz * r, q);
        if (besetzt.includes(i)) { wx(g, mesh(new T.CapsuleGeometry(0.19, 0.34, 4, 12), blau, P), sx * r, 0.86, cz * r); wx(g, mesh(new T.SphereGeometry(0.115, 14, 10), paint(0xd9a98a), P), sx * r, 1.3, cz * r); wx(g, mesh(new T.SphereGeometry(0.125, 14, 8, 0, TAU, 0, Math.PI / 2), paint(0x3a2a20), P), sx * r, 1.32, cz * r); wx(g, B(0.34, 0.13, 0.42, paint(0x27324a)), sx * (r + 0.2), 0.58, cz * (r + 0.2), -a); } });
    };
[[0, 9, [0, 2]], [1.2, 7, [1]], [-1.2, 7, [0, 1]], [2.42, 7, [2]], [-2.42, 7, [1]]].forEach(([a, n, w]) => leitstand(LX - Math.sin(a) * 6.3, 104.6 - Math.cos(a) * 6.3, a, n, w)); // fünf Leitstände im Kreis
    // Raum: Teppich, Säulen, Rückwand, Glaswand mit blauen Rahmen, runde Säule mit Ordnerregal
    { const s = new T.Shape(); s.moveTo(LX - 12.6, -91.4); s.lineTo(LX - 12.6, -LZ); s.absarc(LX, -LZ, 12.6, Math.PI, 0, false); s.lineTo(LX + 12.6, -91.4); s.closePath();
      const tp = paint(0x55463d, { roughness: 0.95, map: canvasTex(64, 64, (g) => { g.fillStyle = '#d8cfc8'; g.fillRect(0, 0, 64, 64); for (let k = 0; k < 500; k++) { g.fillStyle = k % 2 ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.25)'; g.fillRect((k * 23) % 64, (k * 41) % 61, 1, 1); } }, 1.4, 1.4) });
      const fg = new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false, curveSegments: 48 }).rotateX(-Math.PI / 2); add(mesh(fg, tp, P), 0, LY - 0.21, 0);
      // Decke mit quadratischen Leuchten, im Röntgenblick durchsichtig
      const dm = M.shell(0xf2f2f0), li = M.shell(0xffffff), a = []; add(mesh(fg, dm, P, { shell: true }), 0, LY + 3.62, 0);
      for (const [r, n] of [[4, 8], [7.4, 14], [10.6, 18]]) for (let k = 0; k < n; k++) { const q = k / n * TAU, x = LX + Math.cos(q) * r, z = LZ - 1 + Math.sin(q) * r; if (z > 92.5) a.push([x, LY + 3.56, z, 0.9, 0.08, 0.9]); } { const im = boxes(a, li, null); im.userData.noShadow = true; reg(im, P, { shell: true }); }
      const l = [], sl = []; for (const q of [0.6, -0.6, 1.81, -1.81, Math.PI]) { const x = LX - Math.sin(q) * 9.6, z = 104.6 - Math.cos(q) * 9.6; sl.push([[x, LY, z], [x, LY + 3.6, z], 0.3]); } bars(sl, weiss, P, 24);
      cyl(LX, LY, LY + 3.6, 104.6, 0.45, 0.45, weiss, P, 32); for (const h of [0.35, 0.8, 1.25]) cyl(LX, LY + h, LY + h + 0.05, 104.6, 1.05, 1.05, holz, P, 40); { const od = []; for (const [h, c0] of [[0.4, 0], [0.85, 1]]) for (let k = 0; k < 30; k++) { const q = k / 30 * TAU; od.push([[LX + Math.cos(q) * 0.82, LY + h, 104.6 + Math.sin(q) * 0.82], [LX + Math.cos(q) * 0.82, LY + h + 0.34, 104.6 + Math.sin(q) * 0.82], 0.075]); void c0; } bars(od, paint(0x3b5d8c), P, 4); }
      const ge = paint(0xf0c02a); span(LX - 12.4, LX - 6, LY, LY + 3.55, 91.5, 91.7, ge, P); span(LX + 6, LX + 12.4, LY, LY + 3.55, 91.5, 91.7, wand, P);
      add(mesh(new T.BoxGeometry(11.9, 3.5, 0.05), M.shell(0x9cc4d8), P, { shell: true }), LX, LY + 1.77, 91.6); for (let x = -5.9; x <= 6; x += 1.475) l.push([LX + x, LY + 1.77, 91.6, x === 0 ? 0.24 : 0.14, 3.54, 0.18]); for (const h of [0.08, 2.3, 3.5]) l.push([LX, LY + h, 91.6, 11.9, 0.14, 0.18]); boxes(l, blau, P);
      const uhr = scr(128, 48, (g) => { g.fillStyle = '#140404'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#ff2a1a'; g.font = '700 38px monospace'; g.textAlign = 'center'; g.fillText('11:24', 64, 37); }); add(mesh(new T.PlaneGeometry(1.2, 0.45), uhr, P), LX + 9.2, LY + 2.9, 91.72); add(mesh(new T.PlaneGeometry(0.01, 0.01), uhr, P), LX + 9.2, LY + 2.9, 91.72);
      leute([[LX - 2.6, LY, 102.2, 0.2], [LX - 1.8, LY, 101.6, 0], [LX - 2.9, LY, 103.4, -0.3], [LX + 2.4, LY, 106.6, 0.4, 0x2b5fae, 0x3a2a20]], P); }
    // Vorraum mit Durchgang zur Turbinenhalle: Boden auf gleicher Höhe, blaue Tür in der Hallenwand
    { const bo = paint(0x9c9a94, { roughness: 0.8 }), bw = paint(0xddd8c8), ge = paint(0xf0c02a); span(LX - 12.6, -43.25, LY - 0.45, LY, 79.6, 91.35, bo, P); span(LX - 12.6, -43.9, LY, LY + 3.55, 79.4, 79.58, bw, P); span(LX - 12.78, LX - 12.62, LY, LY + 3.55, 79.4, 91.35, bw, P);
      const w = [], x = -43.55; for (const [z0, z1] of [[79.6, 81.4], [85.1, 91.35]]) w.push([x, LY + 1.77, (z0 + z1) / 2, 0.22, 3.54, z1 - z0]); w.push([x, LY + 3.2, 83.25, 0.22, 0.7, 3.7]); boxes(w, bw, P);
      boxes([[x, LY + 1.42, 81.47, 0.3, 2.84, 0.14], [x, LY + 1.42, 85.03, 0.3, 2.84, 0.14], [x, LY + 2.78, 83.25, 0.3, 0.14, 3.42]], blau, P);
      for (const [z, q] of [[81.55, 0.55], [84.95, -0.55]]) { const g = new T.Group(); g.position.set(x, LY, z); g.rotation.y = q * 2; G.add(g); g.add(at(mesh(new T.BoxGeometry(0.07, 2.66, 1.6), blau, P), 0, 1.36, q > 0 ? 0.8 : -0.8)); g.add(at(mesh(new T.BoxGeometry(0.09, 1.3, 1), M.shell(0x9cc4d8), P), 0, 1.7, q > 0 ? 0.8 : -0.8)); }
      const sg = scr(512, 96, (g, W0, H0) => { g.fillStyle = '#1f5aa8'; g.fillRect(0, 0, W0, H0); g.fillStyle = '#fff'; g.font = '700 58px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Leitwarte', W0 / 2, H0 / 2 + 3); }); { const t = add(mesh(new T.PlaneGeometry(2.6, 0.5), sg, P), x + 0.13, LY + 3.2, 83.25); t.rotation.y = Math.PI / 2; const t2 = add(mesh(new T.PlaneGeometry(3.2, 0.6), sg, P), LX - 9.2, LY + 2.9, 91.45); t2.rotation.y = Math.PI; }
      span(LX + 7, LX + 9.4, LY + 1.1, LY + 2.5, 91.1, 91.4, ge, P, 0.05); span(LX + 7.3, LX + 9.1, LY + 1.35, LY + 2.3, 91.02, 91.09, schwarz, P); // gelbe Medientafel wie im Video
      leute([[-41.8, LY, 83.6, 0], [-45.6, LY, 83, 0], [-47.4, LY, 83.9, 0.4], [-51.5, LY, 87.6, 0.8], [-53, LY, 88.6, 0.2], [-54.2, LY, 87.9, -0.3], [-55.6, LY, 88.9, 0, 0x2b5fae, 0xf2f2f2]], P); }
  }

  /* ---------- Kondensatoren und Kühlwasser ---------- */
  const KWS = [[26, 34, 1.6], [15, 24.6, 1.32], [5.4, 13.6, 1.02]]; // Abschnitte der Sammelleitung: von, bis, Radius
  const KWc = [[33.9, 2.6, 84.6], [81, 2.6, 84.6], [81, 2.6, -234], [81, 0.4, -234]], KWw = [[33.9, 2.6, 61.4], [76, 2.6, 61.4], [76, 2.6, -277], [26, 2.6, -277]];
  {
    const cb = M.shell(0x6d7f8c), tbS = paint(0xb87f4a, { metalness: 0.7, roughness: 0.35 }), tEnd = new T.MeshStandardMaterial({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#2b3036'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c99a6a'; for (let y = 4; y < 64; y += 8) for (let x = 4; x < 64; x += 8) { g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); } }, 4, 5), metalness: 0.5, roughness: 0.4 });
    const wk = paint(0x3f5f78), pipe = paint(0x3a6a9e), km = paint(0x7b8c99, { metalness: 0.4, side: T.DoubleSide });
    for (const c0 of LPX) {
      loft('y', [c0 - 4.2, c0 + 4.2, MZc - 6.4, MZc + 6.4, 8.4], [c0 - 4.4, c0 + 4.4, MZc - 4.3, MZc + 4.3, 11.1], cb, 'kondensator', true);
      weg(G.children[G.children.length - 1]); weg(add(edges(mesh(new T.BoxGeometry(8.4, 7.6, 12.8), cb, 'kondensator', { shell: true })), c0, 4.58, MZc));
      // Mantel aus Stahl: hintere Hälfte bleibt immer stehen
      { const a = c0 - 4.2, b = c0 + 4.2, A = c0 - 4.4, B = c0 + 4.4, z0 = MZc - 6.4, z1 = MZc - 4.3; quad([[a, 8.4, z0], [b, 8.4, z0], [B, 11.1, z1], [A, 11.1, z1]], km, 'kondensator'); quad([[a, 8.4, z0], [a, 8.4, MZc], [A, 11.1, MZc], [A, 11.1, z1]], km, 'kondensator'); quad([[b, 8.4, z0], [b, 8.4, MZc], [B, 11.1, MZc], [B, 11.1, z1]], km, 'kondensator');
        for (const x of [a, b]) span(x - 0.05, x + 0.05, 0.8, 8.4, z0, MZc, km, 'kondensator'); span(a, b, 0.78, 0.9, z0, MZc + 6.4, km, 'kondensator'); }
      for (const d of [-2.05, 2.05]) add(mesh(new T.BoxGeometry(3.3, 5.4, 12.4), [tbS, tbS, tbS, tbS, tEnd, tEnd], 'kondensator'), c0 + d, 5, MZc);
      for (const s of [-1, 1]) { span(c0 - 4, c0 + 4, 1, 8, MZc + (s < 0 ? -8.2 : 6.45), MZc + (s < 0 ? -6.45 : 8.2), wk, 'kondensator', 0.3); cylZ(c0, 2.6, s < 0 ? 61.6 : 81.22, s < 0 ? 64.8 : 84.4, 0.92, pipe, 'kondensator', 28); }
    }
    // Sammelleitungen: Nach jedem Kondensator fehlt ein Drittel des Wassers, deshalb wird das Rohr stufenweise schlanker. Der Rest geht zur Speisepumpe
    for (const z of [61.4, 84.6]) { for (const [x0, x1, q] of KWS) cylX(x0, x1, 2.6, z, q, pipe, 'kondensator', 32);
      for (const [x0, x1, a, b] of [[24.6, 26, 1.32, 1.6], [13.6, 15, 1.02, 1.32], [3.6, 5.4, 0.5, 1.02]]) add(mesh(new T.CylinderGeometry(b, a, x1 - x0, 32, 1, true).rotateZ(-Math.PI / 2), pipe, 'kondensator'), (x0 + x1) / 2, 2.6, z); }
    tube(KWc, 1.6, pipe, 'kondensator', 24); tube(KWw, 1.6, pipe, 'kondensator', 24);
    { const kb = paint(0xb0aea6), bl = paint(0x2f6fb0), gm = paint(0x2f8a4a); span(77.4, 84.6, 0.13, 5.2, -212, -202, kb, 'kondensator'); span(77, 85, 5.21, 5.5, -212.4, -201.6, dk, 'kondensator'); for (const z of [-209.4, -204.6]) { cyl(81, 5.5, 6.7, z, 1.3, 1.3, bl, 'kondensator', 28); cyl(81, 6.71, 9.2, z, 0.95, 0.95, gm, 'kondensator', 28); cyl(81, 9.21, 9.5, z, 1.05, 1.05, dk, 'kondensator', 28); } } // Kühlwasserpumpen am Kühlturm
    cylX(12.6, 14.9, 1.4, 70.5, 0.35, pipe, 'kondensator', 16); cylX(23.1, 25.4, 1.4, 70.5, 0.35, pipe, 'kondensator', 16); // Kondensat: Die drei Sammelbecken sind verbunden
    const l = []; for (let z = 50; z > -200; z -= 12) l.push([76, 0.55, z, 2.4, 0.9, 1], [81, 0.55, z, 2.4, 0.9, 1]); boxes(l, con, 'kondensator');
  }
  /* ---------- Schwerbau: Speisewasser ---------- */
  const SPY = 17.2, SPZ = 42; // Welle der Speisepumpe
  const pFB = [[-18, 44.6, 42.2], [-18, SPY + 1, 42.2]];
  const pVP = [[-18.8, SPY, SPZ + 1], [-18.8, SPY, SPZ + 3], [-18.8, 15.4, SPZ + 3], [-28.4, 15.4, SPZ + 3], [-28.4, SPY, SPZ + 3], [-28.4, SPY, SPZ + 1.3]];
  const pFD = [[-24.9, SPY, SPZ - 1.3], [-24.9, SPY, 36.6], [16.4, SPY, 36.6], [16.4, SPY, 39], [18.5, SPY, 39]];
  const pKS = [[4.3, 1.4, 70.5], [-28.1, 1.4, 70.5], [-28.1, 1.4, 58.4], [-28.1, 2.6, 58.4], [-39, 2.6, 58.4]];
  // Hauptkondensat: von den Pumpen durch alle sechs Niederdruckvorwärmer nacheinander, dann in den Entgaser
  const NDV = [-34, -24, 14, 24, 34, 43], pKO = [[[-39, 6.6, 60.9], [-28.6, 6.6, 60.9], [-28.6, 6.6, 36.8], [-28.6, 34, 36.8], [-28.6, 34, 44.9], [-36.4, 34, 44.9], [-36.4, 34, 47.2], [-36.4, 32.3, 47.2]],
    ...NDV.slice(1).map((x, i) => [[NDV[i] + 2.4, 32.3, 47.2], [NDV[i] + 2.4, 34, 47.2], [x - 2.4, 34, 47.2], [x - 2.4, 32.3, 47.2]]), [[45.4, 32.3, 47.2], [45.4, 51, 47.2], [45.4, 51, 42.5], [8.4, 51, 42.5]]];
  const pST = [[-7.2, 14.3, MZc], [-7.2, 10.4, MZc], [-7.2, 10.4, 35.2], [-43.6, 10.4, 35.2], [-43.6, 20.6, 35.2], [-40.3, 20.6, 35.2], [-40.3, 20.6, SPZ], [-40.3, SPY + 1.2, SPZ]];
  const pK2c = [[3.62, 2.6, 84.6], [-36, 2.6, 84.6], [-36, 1.4, 84.6], [-36, 1.4, 50], [-36, 4.4, 50], [-36, 4.4, SPZ + 5.6]];
  const pK2w = [[-38.5, 7.8, SPZ + 5.6], [-38.5, 7.8, 51.2], [-38.5, 5, 51.2], [-38.5, 5, 55.2], [0, 5, 55.2], [0, 5, 61.4], [0, 2.6, 61.4], [3.62, 2.6, 61.4]];
  const pK2k = [[-33.6, 1.6, 42.4], [-30.3, 1.6, 42.4], [-30.3, 1.6, 43.3]], pK2d = [[-30.3, 2.1, 45.4], [-30.3, 3.6, 45.4], [-30.3, 3.6, 36.8], [-30.3, 10, 36.8], [-28.7, 10, 36.8]];
  {
    for (const y of [14, 29, 43]) { const g = M.shell(0x8f9498); add(mesh(new T.BoxGeometry(94, 0.4, 18.2), g, 'haus', { shell: true }), 2.5, y, 42.6); }
    const he = paint(0xc4cacf, { metalness: 0.5 }), hp = paint(0xb9c2c9, { metalness: 0.5 }), pu = paint(0x2f6f9c);
    const tank = (x0, x1, y, z, r, m) => { cylX(x0, x1, y, z, r, m, 'speise', 36); for (const [x, s] of [[x0, -1], [x1, 1]]) { const h = mesh(new T.SphereGeometry(r, 32, 12, 0, TAU, 0, Math.PI / 2).scale(1, 0.45, 1).rotateZ(-s * Math.PI / 2), m, 'speise'); add(h, x, y, z); } };
    tank(-20, 18, 46.8, 42.5, 2.4, he); tank(-10, 8, 51, 42.5, 1.3, he); bars([[[-6, 49, 42.5], [-6, 50, 42.5], 0.5], [[4, 49, 42.5], [4, 50, 42.5], 0.5]], he, 'speise', 14); // Speisewasserbehälter mit Entgaser
    for (const x of [-14, 0, 13]) span(x - 0.5, x + 0.5, 43.2, 44.7, 40.8, 44.2, dk, 'speise');
    for (const x of [-34, -24, 14, 24, 34, 43]) { const z = 47.2; tank(x - 3.4, x + 3.4, 31.3, z, 1.2, he); for (const d of [-2, 2]) span(x + d - 0.3, x + d + 0.3, 29.2, 30.4, z - 0.9, z + 0.9, dk, 'speise'); } // ND-Vorwärmer
    for (const x of [20, 27, 34]) { cyl(x, 16.4, 25, 39, 1.5, 1.5, hp, 'speise'); add(mesh(new T.SphereGeometry(1.5, 32, 12, 0, TAU, 0, Math.PI / 2), hp, 'speise'), x, 25, 39); cyl(x, 14.2, 16.4, 39, 1.1, 1.1, dk, 'speise'); } // HD-Vorwärmer
    const wp = paint(0x3f7fb5);
    tube(pFB, 0.5, wp, 'speise'); tube(pFD, 0.42, wp, 'speise'); for (const x of [20, 27]) cylX(x + 1.5, x + 5.5, 20, 39, 0.4, wp, 'speise', 14); // vom Behälter zur Pumpe, von dort zu den Hochdruckvorwärmern
    // Hauptkondensat: aus den Kondensatoren über die Pumpen im Keller durch die Niederdruckvorwärmer in den Entgaser
    tube(pKS, 0.35, wp, 'speise'); for (const q of pKO) tube(q, 0.36, wp, 'speise', 18); for (const x of [-38, -34, -30]) cylZ(x, 2.3, 58.4, 60.2, 0.25, wp, 'speise', 14);
  }
  /* ---------- Speisepumpe: eigene kleine Dampfturbine, eigener Kondensator im Geschoss darunter ---------- */
  const spR = new T.Group(), spV = new T.Group(); for (const g of [spR, spV]) { g.position.set(0, SPY, SPZ); G.add(g); } // Turbine mit Hauptpumpe, dahinter die langsamere Vorpumpe
  {
    const P = 'speisepumpe', pu = paint(0x2f6f9c, { metalness: 0.35, side: T.DoubleSide }), cast = M.cast(), silb = paint(0xc3c9ce, { metalness: 0.5, side: T.DoubleSide }), gelb = paint(0xf0b81a, { roughness: 0.4 }), wp = paint(0x3f7fb5), gr = paint(0x6d7882);
    // Gehäuse aus einem Profil [[x, r], …]: hintere Hälfte fest, vordere als Röntgenhülle
    const halb = (prof, mat, hex) => { const g = (q) => new T.LatheGeometry(prof.map(([x, q0]) => new T.Vector2(q0, x)), 36, q, Math.PI).rotateZ(-Math.PI / 2); add(mesh(g(Math.PI / 2), mat, P), 0, SPY, SPZ); weg(add(mesh(g(-Math.PI / 2), M.shell(hex), P, { shell: true }), 0, SPY, SPZ)); };
    const welle = (x0, x1, q, m) => spR.add(at(mesh(new T.CylinderGeometry(q, q, x1 - x0, 28).rotateZ(-Math.PI / 2), m, P), (x0 + x1) / 2, 0, 0));
    const kranz = (list, n, w, tw) => { const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), M.steel(), list.length * n), m4 = new T.Matrix4(), q = new T.Quaternion(), qa = new T.Quaternion(), qt = new T.Quaternion(); let i = 0; for (const [x, h, t] of list) for (let k = 0; k < n; k++) { const a = k / n * TAU; qa.setFromAxisAngle(V3(1, 0, 0), a); qt.setFromAxisAngle(V3(0, 1, 0), tw); q.copy(qa).multiply(qt); im.setMatrixAt(i++, m4.compose(V3(x, Math.cos(a) * (h + t) / 2, Math.sin(a) * (h + t) / 2), q, V3(w, t - h, 0.05))); } im.computeBoundingSphere(); spR.add(reg(im, P)); };
    // Fundamentrahmen und Lagerböcke
    span(-42.4, -14.6, 14.2, 14.75, 39.4, 44.6, con, P); span(-42.6, -14.4, 14.21, 14.4, 39.2, 44.8, gelb, P);
    for (const x of [-41.8, -33.1, -29.9, -23.4, -19.9]) { span(x - 0.32, x + 0.32, 14.75, SPY, SPZ - 0.6, SPZ + 0.6, gr, P); add(mesh(new T.CylinderGeometry(0.62, 0.62, 0.64, 24, 1, false, Math.PI, Math.PI).rotateZ(-Math.PI / 2), gelb, P), x, SPY, SPZ); }
    welle(-42.1, -21.7, 0.2, M.steel()); spV.add(at(mesh(new T.CylinderGeometry(0.2, 0.2, 5.4, 28).rotateZ(-Math.PI / 2), M.steel(), P), -18.9, 0, 0));
    // Antriebsturbine: einflutig, die Schaufeln werden zum Abdampf hin länger
    halb([[-41.2, 0.35], [-41.2, 0.95], [-40.8, 1.2], [-39.4, 1.25], [-37.2, 1.85], [-36.7, 2.15], [-36.7, 1.9]], silb, 0xc3c9ce);
    welle(-40.6, -36.2, 0.5, cast); kranz(Array.from({ length: 11 }, (_, i) => [-39.7 + i * 0.32, 0.5, 0.74 + Math.pow(i / 10, 1.6) * 0.95]), 34, 0.12, -0.55);
    // Abdampfstutzen nach unten in den eigenen Kondensator
    { const hs = M.shell(0xc3c9ce), y0 = 15, y1 = SPY + 2.3; weg(add(edges(mesh(new T.BoxGeometry(2.9, y1 - y0, 4.6), hs, P, { shell: true })), -35.24, (y0 + y1) / 2, SPZ)); span(-33.86, -33.78, y0, y1, SPZ - 2.3, SPZ, silb, P); span(-36.68, -33.8, y0, y1, SPZ - 2.42, SPZ - 2.32, silb, P);
      loft('y', [-40.2, -32.6, SPZ - 4, SPZ + 4, 10.62], [-36.7, -33.8, SPZ - 2.3, SPZ + 2.3, 14.98], M.shell(0x8fa0ac), P, true); weg(G.children[G.children.length - 1]); quad([[-40.2, 10.62, SPZ - 4], [-32.6, 10.62, SPZ - 4], [-33.8, 14.98, SPZ - 2.3], [-36.7, 14.98, SPZ - 2.3]], silb, P); quad([[-32.6, 10.62, SPZ - 4], [-32.6, 10.62, SPZ], [-33.8, 14.98, SPZ], [-33.8, 14.98, SPZ - 2.3]], silb, P); quad([[-40.2, 10.62, SPZ - 4], [-40.2, 10.62, SPZ], [-36.7, 14.98, SPZ], [-36.7, 14.98, SPZ - 2.3]], silb, P); }
    const cb = M.shell(0x6d7f8c), tEnd = new T.MeshStandardMaterial({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#2b3036'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c99a6a'; for (let y = 4; y < 64; y += 8) for (let x = 4; x < 64; x += 8) { g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); } }, 4, 3), metalness: 0.5, roughness: 0.4 }), tbS = paint(0xb87f4a, { metalness: 0.7, roughness: 0.35 }), wk = paint(0x3f5f78), kwM = paint(0x3a6a9e);
    weg(add(edges(mesh(new T.BoxGeometry(7.6, 8.3, 8), cb, P, { shell: true })), -36.4, 6.45, SPZ)); { const km = paint(0x7b8c99, { metalness: 0.4 }); for (const x of [-40.2, -32.6]) span(x - 0.04, x + 0.04, 2.3, 10.6, SPZ - 4, SPZ, km, P); span(-40.2, -32.6, 2.29, 2.4, SPZ - 4, SPZ + 4, km, P); }
    for (const y of [4.9, 7.6]) add(mesh(new T.BoxGeometry(6, 2.2, 7.7), [tbS, tbS, tbS, tbS, tEnd, tEnd], P), -36.4, y, SPZ);
    span(-40, -32.8, 3, 9.2, SPZ + 4.02, SPZ + 5.6, wk, P, 0.25); span(-40, -32.8, 3, 9.2, SPZ - 5.6, SPZ - 4.02, wk, P, 0.25);
    for (const x of [-39.4, -33.4]) for (const z of [-3, 3]) span(x - 0.4, x + 0.4, 0.2, 2.28, SPZ + z - 0.4, SPZ + z + 0.4, con, P);
    tube(pK2c, 0.5, kwM, P, 18); tube(pK2w, 0.5, kwM, P, 18); // Kühlwasser, abgezweigt vom Hauptkreis
    for (const z of [61.4, 84.6]) { for (const x of [3.4, 2.5, 1.9]) cylX(x - 0.07, x + 0.07, 2.6, z, 0.72, silb, P, 28); cylX(1.98, 2.42, 2.6, z, 0.6, gr, P, 28); cyl(2.2, 3.18, 4, z, 0.09, 0.09, silb, P, 12); add(mesh(new T.TorusGeometry(0.36, 0.05, 8, 28).rotateX(Math.PI / 2), gelb, P), 2.2, 4, z); bars([[[1.86, 4, z], [2.54, 4, z], 0.03], [[2.2, 4, z - 0.34], [2.2, 4, z + 0.34], 0.03]], gelb, P); } // Flansch und Absperrklappe am Abzweig
    { span(-31, -29.6, 0.2, 0.7, 43, 47, con, P); cylZ(-30.3, 1.6, 44.4, 46.2, 0.6, paint(0x2f8a4a), P, 20); cylZ(-30.3, 1.6, 43.3, 44.38, 0.45, paint(0x2f6fb0), P, 20); span(-35.6, -33.4, 0.95, 2.3, 40.9, 43.9, wk, P, 0.1); tube(pK2k, 0.25, wp, P, 12); tube(pK2d, 0.25, wp, P, 12); } // eigene Kondensatpumpe
    // Dampfzufuhr aus der Mitteldruckturbine mit Schnellschluss- und Regelventil
    tube(pST, 0.45, silb, P, 18); cylZ(-40.3, 20.6, 37, 38.6, 0.85, silb, P, 24); cyl(-40.3, 21.4, 23, 37.8, 0.32, 0.32, gelb, P, 18); cyl(-40.3, SPY + 1.1, SPY + 1.4, SPZ, 0.75, 0.75, gr, P, 24);
    // Hauptpumpe: Topfgehäuse mit mehreren Laufrädern hintereinander
    halb([[-29.3, 0.4], [-29.3, 1.35], [-29, 1.45], [-24.6, 1.45], [-24.3, 1.3], [-24.3, 0.4]], pu, 0x2f6f9c);
    { const d = []; for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; d.push([[-24.35, SPY + Math.cos(a) * 1.18, SPZ + Math.sin(a) * 1.18], [-24.05, SPY + Math.cos(a) * 1.18, SPZ + Math.sin(a) * 1.18], 0.09]); } bars(d, M.steel(), P, 8); }
    for (let k = 0; k < 6; k++) { const x = -28.5 + k * 0.72; spR.add(at(mesh(new T.CylinderGeometry(0.42, 0.95, 0.36, 36).rotateZ(-Math.PI / 2), M.steel(), P), x, 0, 0)); for (let q = 0; q < 7; q++) { const h = mesh(new T.BoxGeometry(0.1, 0.55, 0.05), M.copper(), P); const a = q / 7 * TAU; h.position.set(x + 0.2, Math.cos(a) * 0.68, Math.sin(a) * 0.68); h.rotation.x = a + 0.5; spR.add(h); } add(mesh(new T.RingGeometry(1.0, 1.4, 40, 1, Math.PI / 2, Math.PI).rotateY(Math.PI / 2), pu, P), x + 0.36, SPY, SPZ); }
    for (const x of [-28.2, -25.4]) span(x - 0.3, x + 0.3, 14.75, SPY - 1.3, SPZ - 1, SPZ + 1, gr, P);
    // Getriebe und Vorpumpe, die mit niedrigerer Drehzahl laufen
    span(-22.9, -20.4, 14.75, SPY + 1, SPZ - 1.3, SPZ + 1.3, gr, P, 0.12); halb([[-19.5, 0.35], [-19.5, 0.9], [-19.1, 1.15], [-16.9, 1.15], [-16.5, 0.9], [-16.5, 0.35]], pu, 0x2f6f9c);
    for (const s of [-1, 1]) spV.add(at(mesh(new T.CylinderGeometry(s < 0 ? 0.35 : 0.85, s < 0 ? 0.85 : 0.35, 0.45, 32).rotateZ(-Math.PI / 2), M.steel(), P), -18 + s * 0.26, 0, 0)); span(-18.5, -17.5, 14.75, SPY - 1.05, SPZ - 0.8, SPZ + 0.8, gr, P);
    tube(pVP, 0.42, wp, P, 16); // von der Vorpumpe zur Hauptpumpe
    leute([[-31.4, 14.2, 47.4, 2.6], [-32.2, 14.2, 48.2, 2.9, 0x2b5fae, 0xf2f2f2]], P);
  }
  /* ---------- Dampf- und Speisewasserleitungen: senkrecht vor dem Kessel, dann gerade in die Halle ---------- */
  // Dampf kommt aus den Sammlerkammern vor der Vorderwand, fällt im Vorbau nach unten und läuft unter dem Hallenboden zur Turbine
  // Anzapfdampf: Niederdruckvorwärmer aus den Niederdruckturbinen (AZN), Hochdruckvorwärmer aus dem Abdampf der Hochdruckturbine (AZH), Entgaser aus der Mitteldruckturbine (AZE)
  const hoch3 = (x) => [[x, 26.4, 50.3], [x, 26.4, 47.2], [x, 30.2, 47.2]], AZX = [12, 22, 32], pAZ = (x) => [[x, 10.6, 69], [x, 10.6, 50.3], ...hoch3(x)];
  const AZN = [[[5.4, 10.6, 69], [5.4, 10.6, 56], [5.4, 12.3, 56], [-34, 12.3, 56], [-34, 12.3, 50.3], ...hoch3(-34)], [[-24, 12.3, 56], [-24, 12.3, 50.3], ...hoch3(-24)], [[32, 10.6, 54], [43, 10.6, 54], [43, 10.6, 50.3], ...hoch3(43)]];
  const AZH = [[[-12, 8.6, 36], [-12, 12, 36], [34, 12, 36], [34, 22.5, 36], [34, 22.5, 37.7]], ...[20, 27].map((x) => [[x, 12, 36], [x, 22.5, 36], [x, 22.5, 37.7]])], AZE = [[-7.2, 10.4, 47], [3, 10.4, 47], [3, 10.4, 45.6], [3, 51, 45.6], [3, 51, 43.7]];
  const NKX = [-20.5, -22.6, -24.7, -26.8], pNK = (x) => [[x, 0.2, 57], [x, 10.6, 57], [x, 10.6, 80], [x, 0.2, 80]];
  const PV = 28.4, PU = 8.6, PR = 11.3, KZ = ZS + 4.2;
  const pHD = [[-9.8, 85.4, KZ], [-9.8, 85.4, PR], [-9.8, 81, PR], [-9.8, 81, PV], [-9.8, PU, PV], [-9.8, PU, 42], [-12.4, PU, 42], [-12.4, PU, 63.5], [-12.4, SY, 63.5], [-12.4, SY, MZc - 1.5]];
  const pKZ = [[-16.4, SY, MZc - 1.4], [-16.4, SY, 62], [-16.4, PU, 62], [-16.4, PU, 38], [-12, PU, 38], [-12, PU, PV], [-12, 81, PV], [-12, 81, PR], [-12, 113.4, PR], [-12, 113.4, KZ]];
  const mkHZ = (x, xt) => [[x, 108.5, KZ], [x, 108.5, PR], [x, 81, PR], [x, 81, PV], [x, PU, PV], [x, PU, 63.5], [xt, PU, 63.5], [xt, SY, 63.5], [xt, SY, MZc - 1.9]].filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1], q[2] - a[i - 1][2]) > 0.1);
  const pHZ = mkHZ(-4.6, -4.6), pHZ2 = mkHZ(-2, -2);
  const pSW = [[35.5, 20, 39], [37.4, 20, 39], [37.4, 26.6, 39], [37.4, 26.6, 34.6], [9, 26.6, 34.6], [9, 26.6, PV + 2], [9, 81, PV + 2], [9, 81, PR], [9, 128, PR], [9, 128, KZ]];
  {
    const hot = paint(0xc8b49a, { metalness: 0.4 });
    tube(pHD, 0.55, keep(0xc22f33, { metalness: 0.3 }), 'hdmd'); tube(pKZ, 0.7, lag, 'hdmd'); for (const q of [pHZ, pHZ2]) tube(q, 0.7, keep(0xe8702c, { metalness: 0.3 }), 'hdmd'); void hot; tube(pSW, 0.45, paint(0x3f7fb5), 'speise');
    // Überströmleitung: silberner Bogen vom Mitteldruckteil zu den drei Niederdruckteilen
    tube([[0.4, SY + 1.95, MZc], [0.4, UY, MZc], [33.4, UY, MZc]], 1.0, lag, 'nd', 24);
    cylX(33.38, 34.1, UY, MZc, 1.14, lag, 'nd', 8); for (const x of [5.2, 13.75, 24.25]) cylX(x - 0.14, x + 0.14, UY, MZc, 1.12, silber, 'nd', 28); // Endkappe und Flansche
    // Anzapfdampf: silberne Leitungen unter dem Hallenboden zu den Vorwärmern
    for (const x of AZX) tube(pAZ(x), 0.7, silber, 'speise', 20); for (const q of AZN) tube(q, 0.5, silber, 'speise', 18); for (const q of AZH) tube(q, 0.36, silber, 'speise', 16); tube(AZE, 0.32, silber, 'speise', 16);
    for (const x of NKX) { tube(pNK(x), 0.85, silber, 'speise', 20); for (const z of [57, 80]) cyl(x, 0.2, 0.42, z, 0.98, 0.98, silber, 'speise', 28); }
    // Kondensatpumpen im Keller
    for (const x of [-38, -34, -30]) { span(x - 1.4, x + 1.4, 0.2, 0.7, 60, 63.6, con, 'speise'); cylZ(x, 1.8, 60.2, 62, 0.75, paint(0x2f6fb0), 'speise', 24); cylZ(x, 1.8, 62.02, 63.4, 0.5, paint(0x2f8a4a), 'speise', 20); cyl(x, 2.4, 6.5, 60.9, 0.3, 0.3, silber, 'speise', 14); }
  }

  /* ================= Transformatoren und Netz ================= */
  const TR = [7, 51.5], BZ = 101.6, py = (i) => 6.4 + i * 1.7;
  const phases = [[], [], []], wires = [[], [], []];
  // Eigenbedarf: EBH 27-kV-Abzweige, EBN vier 10-kV-Schienen, EBX Reihen der Schaltanlage, EBK Kabelwege zu den Verbrauchern
  const EBH = [[], [], []], EBX = [-49.5, -54.5, -59.5, -64.5];
  const EBN = [[22.4, 89.5, 1], [23.7, 88.1, 0], [32.4, 89.5, 3], [33.7, 88.1, 2]].map(([x, z, n]) => { const up = n > 1 ? 6.3 : 5, X = EBX[n]; return [[x, 3.55, 105.4], [x, 5, 105.4], ...(n > 1 ? [[x, 5, 98.6], [x, up, 98.6]] : []), [x, up, z], [X, up, z], [X, up, 82.6], [X, 2.9, 82.6]]; });
  const EBK = [[[-49.5, 2.96, 64.5], [-49.5, 4.2, 64.5], [-29.9, 4.2, 64.5]], [[-49.5, 2.7, 40], [-49.5, 4.2, 40], [-49.5, 4.2, 29], [-49.5, 0.3, 29], [-49.5, 0.3, -18], [-44.9, 0.3, -18]]];
  {
    const tl = paint(teal, { metalness: 0.35 }), tm = paint(0x4f5a63), po = new T.MeshStandardMaterial({ color: 0x8a4a36, roughness: 0.3 });
    for (let i = 0; i < 3; i++) { // drei gekapselte Generatorableitungen, je Phase eine Ebene übereinander, dadurch kreuzt sich nichts
      const y = py(i), x = 41.6 + i * 1.5;
      tube([[x, 13.95, MZc], [x, y, MZc], [x, y, BZ]], 0.55, tl, 'generator', 18);
      tube([[TR[0], y, 124], [TR[0], y, BZ], [TR[1], y, BZ], [TR[1], y, 124]], 0.55, tl, 'trafo', 18);
      phases[i].push([[x, 13.95, MZc], [x, y, MZc], [x, y, BZ], [TR[0], y, BZ], [TR[0], y, 124]], [[x, y, BZ - 1], [x, y, BZ], [TR[1], y, BZ], [TR[1], y, 124]]);
    }
    const l = []; for (const x of [...TR, 18, 30]) for (const z of (x === 18 || x === 30) ? [BZ] : [106, 116]) l.push([x - 1.1, 5.6, z, 0.35, 11, 0.35], [x + 1.1, 5.6, z, 0.35, 11, 0.35]);
    // Maschinentransformatoren in Schallschutzhäusern
    for (const x of TR) {
      hull(x - 9, x + 9, 0.3, 11.5, 122, 136, '#8f989f', 'trafo'); span(x - 9.6, x + 9.6, 0.13, 0.3, 121.4, 136.6, con, 'trafo');
      span(x - 5.4, x + 5.4, 0.9, 5.4, 126, 132.4, tm, 'trafo', 0.15); cylX(x - 4, x + 4, 9.6, 133.6, 0.7, tm, 'trafo', 24);
      const ra = []; for (const s of [-1, 1]) for (let k = 0; k < 9; k++) ra.push([x + s * 7, 3.2, 126.3 + k * 0.72, 2.6, 4, 0.12]); boxes(ra, tm, 'trafo');
      span(x - 1.6, x + 1.6, 5.42, 10.6, 124, 126.4, tl, 'trafo');
      for (let i = 0; i < 3; i++) { const bx = x - 4 + i * 4; cyl(bx, 5.4, 15.4, 129.4, 0.42, 0.2, po, 'trafo', 16); for (let q = 11.8; q < 15.2; q += 0.55) add(mesh(new T.CylinderGeometry(0.62, 0.62, 0.1, 18), po, 'trafo'), bx, q, 129.4); }
    }
    // Zwei Eigenbedarfstransformatoren, 27 auf 10 kV, mit je zwei Abgängen
    const EP = 'eigenbedarf', nsM = paint(0xc3c9ce, { metalness: 0.5 }), sg = [];
    for (const [n, x] of [24, 34].entries()) { span(x - 3.6, x + 3.6, 0.13, 0.5, 104.4, 112, con, EP); span(x - 2.6, x + 2.6, 0.5, 4.2, 106, 110, tm, EP, 0.1); const ra = []; for (let k = 0; k < 7; k++) ra.push([x - 2.4 + k * 0.8, 2.4, 110.8, 0.1, 3, 1.4]); boxes(ra, tm, EP); cylX(x - 1.6, x + 1.6, 5.3, 109, 0.4, tm, EP, 18);
      for (let i = 0; i < 3; i++) { const q = x - 1.4 + i * 1.4; EBH[i].push([[q, py(i), BZ + 0.6], [q, py(i), 106.6], [q, 4.1, 106.6]]); tube(EBH[i][n], 0.22, tl, EP, 10); }
      span(x - 2.3, x + 0.4, 2.2, 3.6, 104.9, 106.02, tm, EP, 0.06); } // Klemmenkasten der 10-kV-Seite
    // 10-kV-Schienen: unter den Generatorableitungen hindurch, durch die Halle nach Westen in Schaltanlagengebäude 1
    for (const [i, q] of EBN.entries()) { tube(q, 0.4, nsM, EP, 18); void i; for (let x = 18; x > -44; x -= 6) cylX(x - 0.06, x + 0.06, q[q.length - 4][1], q[q.length - 4][2], 0.5, dk, EP, 20); }
    { const g = []; for (let x = 16.2; x > -43; x -= 9.7) { for (const y of [4.5, 5.8]) g.push([x, y, 90.35, 0.22, 0.16, 5.2]); for (const z of [87.6]) g.push([x, 3, z, 0.24, 5.8, 0.24]); } boxes(g, steel, EP); } // Konsolen an den Hallenstützen
    // Vier Schaltfelderreihen, dahinter Transformatoren für die Niederspannung
    const feld = keep(0xffffff, { roughness: 0.5, map: canvasTex(64, 160, (g) => { g.fillStyle = '#d9dcd8'; g.fillRect(0, 0, 64, 160); g.strokeStyle = '#6d7674'; g.lineWidth = 3; g.strokeRect(1, 1, 62, 158); g.fillStyle = '#2f3c42'; g.fillRect(12, 14, 40, 20); g.fillStyle = '#7fd0a0'; g.fillRect(16, 19, 18, 3); g.fillRect(16, 25, 26, 3); g.fillStyle = '#1f7a86'; g.fillRect(2, 44, 60, 5); g.fillStyle = '#c8322a'; g.fillRect(17, 60, 7, 7); g.fillStyle = '#2a8a4a'; g.fillRect(29, 60, 7, 7); g.fillStyle = '#8f9794'; g.fillRect(48, 82, 5, 22); }, 24, 1) }), kap = paint(0xc9cdc9);
    span(-69.6, -45.5, 0.21, 0.32, 31, 89.6, paint(0x8a8f8c, { roughness: 0.85 }), EP);
    const ns = [], nk = [];
    for (const x of EBX) { add(mesh(new T.BoxGeometry(1.7, 2.3, 24), [feld, feld, kap, kap, kap, kap], EP), x, 1.47, 72); span(x - 0.5, x + 0.5, 2.62, 2.95, 60.2, 83.8, kap, EP);
      for (const z of [40, 46, 52]) { ns.push([x, 1.5, z, 1.5, 1.6, 2.6]); for (const d of [-0.85, 0, 0.85]) nk.push([[x, 0.8, z + d], [x, 2.5, z + d], 0.36]); } }
    boxes(ns.map(([x, , z]) => [x, 0.55, z, 1.3, 0.4, 3]).concat(ns.map(([x, , z]) => [x, 2.62, z, 0.7, 0.2, 2.8])), dk, EP); bars(nk, paint(0x9a4a32, { roughness: 0.5 }), EP, 20);
    // Kabelpritschen: zu den Kondensatpumpen in der Halle und über einen abgedeckten Kanal zum Kesselhaus
    const kab = paint(0x1d2226, { roughness: 0.7 }), pr = [];
    for (const q of EBK) for (let i = 1; i < q.length; i++) { const A = q[i - 1], B = q[i], ax = A.findIndex((_, k) => Math.abs(A[k] - B[k]) > 0.01), o = [0, 1, 2].filter((k) => k !== ax && !(ax !== 1 && k === 1)); if (ax === 1) o.splice(1); const d = [0.1, 0.1, 0.1], c0 = A.map((v, k) => (v + B[k]) / 2); d[ax] = Math.abs(A[ax] - B[ax]) + 0.7; d[o[0]] = 0.7; if (ax !== 1) { c0[1] -= 0.16; d[1] = 0.08; } if (q === EBK[1] && c0[1] < 0.6) { d[1] = 0.14; d[o[0]] = 1.5; c0[1] = 0.24; pr.push([...c0, ...d, 1]); continue; }
      if (ax !== 1) pr.push([...c0, ...d]); }
    for (const q of EBK) kabel(q, [-0.22, 0, 0.22], 0.08, kab, EP); for (const x of [-38, -34, -30]) { kabel([[x, 4.2, 64.5], [x, 4.2, 62.7], [x, 2.4, 62.7]], [-0.12, 0.12], 0.06, kab, EP); boxes([[x, 2.42, 62.7, 0.6, 0.34, 0.6]], dk, EP); } // Abgänge auf die Klemmenkästen der drei Kondensatpumpen
    boxes(pr.filter((q) => !q[6]), steel, EP); const dk2 = pr.filter((q) => q[6]); if (dk2.length) boxes(dk2, con, EP);
    leute([[-51.6, 0.32, 78, 1.2], [-51.4, 0.32, 76.9, 1.9, 0x2b5fae, 0xf2f2f2]], EP);
    boxes(l, dk, 'trafo');
    // Freileitung: Portale und Mast, vier Seile je Phase als Bündel
    const lat = [], P1 = 158, wm = new T.MeshStandardMaterial({ color: 0x24272b, roughness: 0.6, metalness: 0.5 }), iso = [];
    const mast = (x, z, h, w) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) lat.push([[x + a * w, 0, z + b * w], [x + a * 0.5, h, z + b * 0.5], 0.17]); const n = 9; for (let k = 0; k < n; k++) { const y0 = h * k / n, y1 = h * (k + 1) / n, r0 = w + (0.5 - w) * k / n, r1 = w + (0.5 - w) * (k + 1) / n; for (const [a, b, d, e] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) lat.push([[x + a * r0, y0, z + b * r0], [x + d * r1, y1, z + e * r1], 0.08], [[x + d * r0, y0, z + e * r0], [x + a * r1, y1, z + b * r1], 0.08]); } };
    for (const x of TR) { for (const s of [-1, 1]) mast(x + s * 8, P1, 22, 1.1); lat.push([[x - 8, 21.6, P1 - 0.4], [x + 8, 21.6, P1 - 0.4], 0.2], [[x - 8, 21.6, P1 + 0.4], [x + 8, 21.6, P1 + 0.4], 0.2], [[x - 8, 20.4, P1], [x + 8, 20.4, P1], 0.2]); }
    const MX = 29, MZ2 = 192; mast(MX, MZ2, 56, 4.4); for (const [y, w] of [[34, 15], [44, 11]]) lat.push([[MX - w, y, MZ2], [MX + w, y, MZ2], 0.22], [[MX - w, y, MZ2], [MX, y + 3.4, MZ2], 0.14], [[MX + w, y, MZ2], [MX, y + 3.4, MZ2], 0.14]);
    bars(lat, steel, 'netz', 6);
    const cat = (a, b, sag) => { const p = []; for (let k = 0; k <= 12; k++) { const f = k / 12; p.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - sag * 4 * f * (1 - f), a[2] + (b[2] - a[2]) * f]); } return p; };
    const AT = [[-14, 30.4], [-10, 40.4], [-8, 30.4]]; // Außenlage, Oberlage, Innenlage: in der Reihenfolge kreuzen sich keine Seile
    TR.forEach((x, t) => { const s = t ? 1 : -1; for (let i = 0; i < 3; i++) {
      const bx = x - 4 + i * 4, q = s < 0 ? AT[i] : AT[2 - i], m = [MX - s * q[0], q[1], MZ2];
      const a = cat([bx, 15.5, 129.4], [bx, 17.8, P1], 0.8), b = cat([bx, 17.8, P1], m, 3); iso.push([[bx, 17.8, P1], [bx, 20.3, P1], 0.16], [m, [m[0], q[1] + 3.5, MZ2], 0.16]);
      for (const pth of [a, b]) for (const [dx, dy] of [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]]) G.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pth.map((v) => V3(v[0] + dx, v[1] + dy, v[2]))), 24, 0.045, 5), wm, 'netz'));
      wires[i].push(a.concat(b.slice(1)));
    } });
    bars(iso, po, 'netz', 10);
  }

  for (const [p, l] of Object.entries(RINGE)) bars(l, paint(0xaab3ba, { metalness: 0.55, roughness: 0.4 }), p, 20);

  /* ---------- Fließstreifen: Schlauch knapp außerhalb des Rohrs, mit denselben Bögen (rb = Rohrradius) ---------- */
  const CUT = { value: new T.Vector3(1, 0, 1e4) }; // Schnittebene: waagerechte Normale (x, z) und Abstand; sichtbar bleibt, wo das Ergebnis positiv ist
  const flow = (pts, r, color, rep, rb) => {
    const u = { uPh: { value: 0 }, uA: { value: 0 }, uR: { value: rep }, uC: { value: new T.Color(color) }, uCut: CUT };
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u,
      vertexShader: 'uniform vec3 uCut; varying float vU, vX; void main(){ vU = uv.x; vX = dot(vec3(position.xz, 1.), uCut); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uPh, uA, uR; uniform vec3 uCut; uniform vec3 uC; varying float vU, vX; void main(){ if (vX < 0.) discard; float f = fract(vU * uR - uPh); float a = smoothstep(0., .3, f) * (1. - smoothstep(.3, .62, f)); gl_FragColor = vec4(uC * a * uA, 1.); }' });
    const t = new T.Mesh(rohrGeo(pts, r, r > 0.8 ? 20 : 10, rb), m); t.renderOrder = 4; t.userData.fx = true; G.add(t); return u;
  };
  const F = [], fl = (k, pts, r, color, rep, o = {}) => { const u = flow(pts, r, color, rep, o.rb || r / 1.12); F.push({ u, k, sp: o.sp || 1, a: o.a || 1, ph: o.ph }); };
  for (const s of [-1, 1]) {
    fl('gas', [[s * 6, 139.6, -10], [s * 6, 142, -22], [s * 6, 128.6, -36.3], [s * 6, 62, -36.3], [s * 8.3, 41, -40.7], [s * 8.3, 24, -40.7], [s * 8.3, 24, -46.5], [s * 36, 24, -46.5]], 1.5, 0xff8a3a, 9);
    fl('gas', [[s * 5, 72, -36.4], [s * 5, 69.6, -46.6], [s * 5, 29, -46.6]], 1.4, 0xffb070, 8);
    fl('luft', [[s * 16, 5, -44], [s * 16, 5, -35], [s * 16, 25.6, -35], [s * 9, 25.6, -35.4], [s * 9, 34.4, -35.4], [s * 15.7, 34.4, -35.8], [s * 15.7, 55.5, -35.8], [s * 15.7, 55.5, -28]], 0.8, 0x7ec8ff, 6);
    for (const k of [0, 1, 2, 3]) if ((k < 2) === (s < 0)) for (const v of [-MV, MV]) { if (k * 2 + (v > 0) === AUS) continue; const P = wandK(k); fl('gas', [P(14.5, 77, v), P(16.4, 77, v), P(22.4, 61.5, v), P(22.4, 16, v)], 1.42 * 1.32, 0xff8a3a, 5, { a: 0.28 }); }
  }
  FX.forEach((x, i) => { fl('gas', [[CC[i], 22.8, -93], [CC[i], 22.8, FZ], [CC[i], 9, FZ], [x, 9, FZ], [x, 23, FZ], [x, 23, -153.5], [x, 9, -153.5], [AX[i], 9, -164]], 1.7, 0xd9d0c4, 7, { a: 0.7 });
    fl('gas', [[AX[i], 13, AZ], [AX[i], 40, AZ]], 2.4, 0xbfe0ff, 3); fl('gas', [[AX[i], 45.6, AZ], [AX[i], PY, AZ], [AX[i], PY, -262]], 4.66, 0xffffff, 6, { a: 0.5 }); });
  // Kleine Leitungen bekommen ruhende Pfeile statt laufender Streifen: ein Kegel um das Rohr, die Spitze zeigt in Fließrichtung
  const pfeile = (pts, q, color, gap = 9) => { const l = []; for (let i = 0; i < pts.length - 1; i++) { const a = V3(...pts[i]), d = V3(...pts[i + 1]).sub(a), L = d.length(); if (L < q * 7) continue; const n = Math.max(1, Math.round(L / gap)); for (let j = 0; j < n; j++) l.push([a.clone().addScaledVector(d, (j + 0.5) / n), d.clone().normalize()]); }
    if (!l.length) return; const h = q * 3 + 0.35, im = new T.InstancedMesh(new T.ConeGeometry(q * 1.65 + 0.14, h, 18), new T.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: 0.35 }), l.length), m4 = new T.Matrix4(), o = new T.Quaternion(), e = V3(1, 1, 1); l.forEach(([c0, d], i) => { o.setFromUnitVectors(UP, d); im.setMatrixAt(i, m4.compose(c0, o, e)); }); im.computeBoundingSphere(); im.userData.noShadow = true; G.add(im); };
  // Flache Pfeile auf Kanälen: [Ort, Richtung, Flächennormale, Länge, Farbe]
  { const sh = new T.Shape(); [[-0.13, -0.5], [0.13, -0.5], [0.13, 0.02], [0.36, 0.02], [0, 0.5], [-0.36, 0.02], [-0.13, 0.02]].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath();
    const im = new T.InstancedMesh(new T.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }), new T.MeshBasicMaterial({ color: 0xffffff }), PF.length), m4 = new T.Matrix4(), b = new T.Matrix4(), o = new T.Quaternion(); PF.forEach(([q, d, n, g, col], i) => { const D = V3(...d).normalize(), N = V3(...n).normalize(); o.setFromRotationMatrix(b.makeBasis(D.clone().cross(N), D, N)); im.setMatrixAt(i, m4.compose(V3(...q).addScaledVector(N, 0.03), o, V3(g, g, g))); im.setColorAt(i, new T.Color(col)); }); im.computeBoundingSphere(); im.userData.noShadow = true; G.add(im); }
  fl('dampf', pHD, 0.66, 0xffffff, 12, { a: 0.7 }); fl('dampf', pKZ, 0.82, 0x9fc4ff, 11); fl('dampf', pHZ, 0.82, 0xffd9b0, 11, { rb: 0.7 }); fl('dampf', pHZ2, 0.82, 0xffd9b0, 11, { rb: 0.7 }); fl('wasser', pSW, 0.56, 0x56b4ff, 14);
  fl('dampf', [[0.4, SY + 2.5, MZc], [0.4, UY, MZc], [33.3, UY, MZc]], 1.17, 0xffffff, 5, { a: 0.28 });
  fl('kw', [...KWc].reverse(), 1.72, 0x56b4ff, 16); fl('kw', KWw, 1.72, 0xff9a6a, 18);
  for (const [x0, x1, q] of KWS) { const n = Math.max(0.6, (x1 - x0) / 13); fl('kw', [[x1, 2.6, 84.6], [x0, 2.6, 84.6]], q + 0.1, 0x56b4ff, n, { rb: q }); fl('kw', [[x0, 2.6, 61.4], [x1, 2.6, 61.4]], q + 0.1, 0xff9a6a, n, { rb: q }); }
  // Speisewasser, Kondensat und die übrigen kleineren Leitungen: nur Pfeile
  const BLAU = 0x4fb0f5, HELL = 0xdfe8ee;
  for (const q of [pFB, pVP, pFD]) pfeile(q, 0.5, BLAU); for (const q of pKO) pfeile(q, 0.36, BLAU, 12); pfeile(pKS, 0.36, BLAU, 12); for (const x of NKX) pfeile(pNK(x), 0.8, BLAU);
  for (const x of AZX) pfeile(pAZ(x), 0.7, HELL, 12); for (const q of AZN) pfeile(q, 0.5, HELL, 12); for (const q of AZH) pfeile(q, 0.36, HELL, 12); pfeile(AZE, 0.32, HELL, 12);
  for (const q of RKK) pfeile(q, 0.36, BLAU, 16); for (const q of RKW) pfeile(q, 0.36, 0xff9a6a, 16); pfeile(BYK, 0.3, BLAU, 14); pfeile(BYW, 0.3, 0xff9a6a, 14); for (const q of REAR) pfeile(q, 0.36, BLAU, 9); for (const q of REAK) pfeile(q, 0.24, 0xe8dfc4, 11); for (const q of REAG) pfeile(q, 0.24, 0xffffff, 8); pfeile(pST, 0.45, HELL); pfeile(pK2c, 0.5, BLAU); pfeile(pK2w, 0.5, 0xff9a6a); pfeile(pK2k, 0.24, BLAU); pfeile(pK2d, 0.24, BLAU); pfeile(pAS, 0.36, 0xe0a868, 11); for (const q of ZBL) pfeile(q, 0.2, 0xffc266, 7);
  /* Schwaden: viele feine Stromfäden als ein Mesh. Jeder Faden beginnt versetzt, damit es wie ein strömendes Gas wirkt */
  const faeden = (k, paths, r, color, rep, o = {}) => {
    const u = { uPh: { value: 0 }, uA: { value: 0 }, uR: { value: rep }, uC: { value: new T.Color(color) }, uD: { value: new T.Color(o.c2 || color) }, uCut: CUT }, pos = [], uv = [], ix = [];
    paths.forEach((pts, n) => { const cv = new T.CatmullRomCurve3(pts.map((q) => V3(...q)), false, 'centripetal'), g = new T.TubeGeometry(cv, o.seg || Math.max(10, pts.length * 2), r, 5), b = pos.length / 3, P = g.attributes.position, Q = g.attributes.uv; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); uv.push(Q.getX(i), (n * 0.618) % 1); } for (const q of g.index.array) ix.push(q + b); g.dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u,
      vertexShader: 'uniform vec3 uCut; varying vec2 vU; varying float vX; void main(){ vU = uv; vX = dot(vec3(position.xz, 1.), uCut); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uPh, uA, uR; uniform vec3 uCut; uniform vec3 uC, uD; varying vec2 vU; varying float vX; void main(){ if (vX < 0.) discard; float f = fract(vU.x * uR - uPh + vU.y); float a = smoothstep(0., .55, f) * (1. - smoothstep(.72, 1., f)) * smoothstep(0., .06, vU.x) * (1. - smoothstep(.93, 1., vU.x)); gl_FragColor = vec4(mix(uC, uD, vU.x) * a * uA, 1.); }' });
    const t = new T.Mesh(g, m); t.renderOrder = 4; t.userData.fx = true; G.add(t); F.push({ u, k, sp: o.sp || 1, a: o.a || 0.8, ph: undefined });
  };
  // Schraubenlinien um eine Welle, r(x) = Abstand von der Wellenmitte. Drall tw negativ = in Drehrichtung der Läufer
  const spirale = (n, x0, x1, r, tw, y, z, end) => Array.from({ length: n }, (_, k) => { const a0 = k / n * TAU, m = Math.max(5, Math.round(Math.abs(x1 - x0) * 3)); const p = Array.from({ length: m + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / m, a = a0 + tw * Math.abs(x - x0); return [x, y + Math.cos(a) * r(x), z + Math.sin(a) * r(x)]; }); return end ? p.concat(end(p[m], a0 + tw * Math.abs(x1 - x0), k)) : p; });
  // Hochdruck: Frischdampf rot-weiß, wird auf dem Weg kälter. Mitteldruck: von der Mitte nach beiden Seiten
  faeden('dampf', spirale(18, -12.7, -17, (x) => 0.86 + (-12.7 - x) * 0.055, -0.7, SY, MZc), 0.032, 0xffc0a0, 2, { c2: 0xffffff });
  faeden('dampf', [...spirale(18, -3.7, -8, (x) => 1.02 + (-3.7 - x) * 0.2, -0.6, SY, MZc), ...spirale(18, -2.9, 1.3, (x) => 1.02 + (x + 2.9) * 0.2, -0.6, SY, MZc)], 0.036, 0xffc890, 2, { c2: 0xffffff });
  // Niederdruck: Eintritt oben, zweiflutig nach außen, dann nach unten in den Kondensator, wo der Dampf zu Tropfen wird
  for (const c0 of LPX) {
    const ab = (s) => (q, a) => { const z = MZc + Math.sin(a) * 2.9; return [[c0 + s * 3.75, SY + Math.cos(a) * 2.1, MZc + Math.sin(a) * 2.6], [c0 + s * 3.95, SY - 1.6, z + Math.sign(Math.sin(a) || 1) * 0.5], [c0 + s * 3.5, 12, z], [c0 + s * 2.8, 8.4, z + Math.sin(a) * 1.2]]; };
    faeden('dampf', [...spirale(18, c0 + 0.35, c0 + 3, (x) => 1.2 + Math.pow((x - c0) / 3, 1.5) * 0.85, -0.5, SY, MZc, ab(1)), ...spirale(18, c0 - 0.35, c0 - 3, (x) => 1.2 + Math.pow((c0 - x) / 3, 1.5) * 0.85, -0.5, SY, MZc, ab(-1))], 0.045, 0xffffff, 2.4, { c2: 0xa8d8ff, a: 0.7, seg: 40 });
    faeden('dampf', [-0.55, 0, 0.55].flatMap((x) => [-0.5, 0, 0.5].map((z) => [[c0 + x, UY - 1, MZc + z], [c0 + x, 20, MZc + z], [c0 + x * 1.1, SY + 1.5, MZc + z * 1.4]])), 0.05, 0xffffff, 1.6, { a: 0.6 });
    faeden('wasser', [-3.4, -2.2, -0.9, 0.9, 2.2, 3.4].flatMap((x) => [-5.4, -3.6, -1.8, 0, 1.8, 3.6, 5.4].map((z) => [[c0 + x, 2.3, MZc + z], [c0 + x, 1.6, MZc + z], [c0 + x, 0.9, MZc + z]])), 0.05, 0x56b4ff, 1, { a: 0.8, seg: 5 });
  }
  // Speisepumpe: Dampf durch die Antriebsturbine in den eigenen Kondensator, Wasser durch die Laufräder
  faeden('dampf', spirale(16, -40.1, -36.3, (x) => 0.68 + Math.pow((x + 40.1) / 3.8, 1.6) * 0.75, -0.8, SPY, SPZ, (q, a) => [[-35.4, SPY + Math.cos(a) * 1.3, SPZ + Math.sin(a) * 1.7], [-35.2, 15, SPZ + Math.sin(a) * 2], [-35.6 + Math.cos(a) * 1.5, 11.6, SPZ + Math.sin(a) * 3], [-36.4 + Math.cos(a) * 3, 8.9, SPZ + Math.sin(a) * 3.4]]), 0.04, 0xffffff, 2.2, { c2: 0xa8d8ff, seg: 40 });
  faeden('wasser', spirale(12, -28.9, -24.7, () => 1.12, -2.2, SPY, SPZ), 0.04, 0x56b4ff, 3); faeden('wasser', spirale(8, -19.2, -16.8, () => 0.96, -2, SPY, SPZ), 0.04, 0x56b4ff, 2);
  // Rauchgas im Elektrofilter: waagerecht von Süden nach Norden durch die Gassen, am Ende sauber
  EC.forEach((c0, n) => { const C = CC[n >> 1], o = n % 2 ? 1 : -1; faeden('gas', [0, 2, 4, 6, 8, 10, 12, 14, 17].flatMap((k) => [0.05, 0.35, 0.65, 0.95].map((f) => { const d = -10.8 + k * 1.3, u = d / 13.3, y = 16 + f * 12, a = 18.7 + f * 7.6, b = 19.4 + f * 6.9;
    return [[C + o * 5.55 + u * 5, a, -50.4], [C + o * 10.5 + u * 4.5, a, -54.6], [c0 + d, y, -61], [c0 + d, y, -68], [c0 + d, y, -75], [c0 + d, y, -82], [C + o * 8 + u * 3.8, b, -88], [C + o * 3.42 + u * 2.9, b, -92.5], [C + o * 3.42 + u * 2.9, b, -97]]; })), 0.07, 0xff9a48, 3.5, { c2: 0x9cc4ea, a: 0.8, seg: 48, sp: 1.2 }); });
  // Brenner: Kohlenstaub (braun) und Luft (blau) treffen an der Mündung aufeinander. Alle vier Wände blasen im selben Drehsinn an der Mitte vorbei, so wie der Feuerball dreht
  { const st = [], lu = []; for (const k of [0, 1, 2, 3]) for (const v of [-MV, MV]) { if (k * 2 + (v > 0) === AUS) continue; const P = wandK(k), dr = [1.8, -1.8, -1.8, 1.8][k]; for (const y of [26, 30.5, 35]) { for (const o of [-0.4, 0, 0.4]) st.push([P(17.1 + o, y - 4, v + o), P(17.1 + o, y - 1, v + o), P(15.6, y + o * 0.8, v + o), P(13.4, y + o * 0.8, v + o), P(8.5, y + 0.6 + o, v + dr)]); for (const h of [-1, 1]) for (const o of [-0.5, 0.5]) lu.push([P(14.9, y + h * 1.15, v + o), P(14.2, y + h * 1.05, v + o), P(13.3, y + h * 0.95, v + o), P(8.5, y + 0.6 + h * 0.5, v + dr + o)]); } }
    faeden('gas', st, 0.05, 0xc88a50, 2.5, { c2: 0xff7a20, a: 0.9, seg: 14 }); faeden('luft', lu, 0.05, 0x5fb4ff, 2, { c2: 0xff9a40, a: 0.9, seg: 10 }); }
  // Kessel: Wasser steigt in den Wandrohren auf, Rauchgas zieht zwischen den Rohrbündeln nach oben
  faeden('wasser', Array.from({ length: 24 }, (_, i) => { const z = ZN + 0.8 + i * 1.06; return [[12.86, 24.5, z], [12.86, 45, z], [12.86, 66, z], [12.86, 83.6, z]]; }), 0.06, 0x56b4ff, 5, { c2: 0xffffff, a: 0.55, seg: 8 });
  phases.forEach((ps, i) => ps.forEach((p) => fl('strom', p, 0.68, [0xff6a5a, 0xffe08a, 0x8ac6ff][i], 4, { ph: i })));
  EBH.forEach((ps, i) => ps.forEach((p) => pfeile(p, 0.22, [0xff6a5a, 0xffe08a, 0x8ac6ff][i], 6))); for (const q of EBN) pfeile(q, 0.36, 0x6fe06a, 11); for (const q of EBK) pfeile(q, 0.26, 0x6fe06a, 11);
  wires.forEach((ps, i) => ps.forEach((p) => fl('strom', p, 0.42, [0xff6a5a, 0xffe08a, 0x8ac6ff][i], 6, { ph: i })));

  /* ---------- Flugsicherungsfeuer ---------- */
  {
    const rm = M.lamp(); NIGHT.red.push(rm); const p = [[-34, 173, 20], [34, 173, 20], [-30, 163, -37], [30, 163, -37]];
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; p.push([TX + Math.cos(a) * (rT(KH) + 0.4), KH + 1.6, TZ + Math.sin(a) * (rT(KH) + 0.4)]); if (k % 2) p.push([TX + Math.cos(a) * (rT(105) + 0.7), 105, TZ + Math.sin(a) * (rT(105) + 0.7)]); }
    for (const q of p) { const m = add(new T.Mesh(new T.SphereGeometry(0.75, 14, 10), rm), ...q); m.userData.lamp = true; const s = new T.Sprite(new T.SpriteMaterial({ map: softTex, color: 0xff2a1a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); s.scale.setScalar(9); s.visible = false; at(s, ...q); G.add(s); NIGHT.red.push(s); }
  }

  /* ---------- Schnitt durch den Kessel: Ist er gewählt, wird alles westlich der Schnittebene ausgeblendet ---------- */
  // Die Warte ist nachts beleuchtet: ihre Flächen leuchten dann schwach in der eigenen Farbe
  const raum = [...c.PARTS.leitwarte.mats].filter((m) => m.emissive && !c.PARTS.leitwarte.meshes.some((q) => q.instanceColor && q.material === m) && !m.transparent && !m.emissiveMap && m.emissive.getHex() === 0);
  for (const m of raum) { m.emissive.copy(m.color); m.emissiveMap = m.map; m.emissiveIntensity = 0; m.needsUpdate = true; }
  const plane = new T.Plane(V3(1, 0, 0), 1e4), CUTS = { eigenbedarf: [0, -1, 119.5, 230], zuteiler: [0, -1, -13.75, 85], brenner: [0, -1, -1.6, 85], muehle: [-1, 0, 30.95, 75], kessel: [1, 0, 13.2, 75], luvo: [1, 0, 13.2, 75], efilter: [-1, 0, 17.3, 75], saugzug: [0, 1, 119.75, 340], speisepumpe: [0, -1, 49.3, 125], kondensator: [0, -1, 87.2, 125] }; // je Bauteil: Normale x, z, Abstand geschnitten und offen
  // Bauteile hinter der Halle: Sind sie gewählt, stört auch die Rückwand der Halle
  const HINTEN = new Set(['speise', 'speisepumpe', 'kessel', 'luvo', 'zuteiler', 'muehle', 'brenner']);
  let wahl = null, auf = 0;
  let nacht = 0, offen = 0, zu = 1, schnitt = null, cutN = CUTS.kessel, cutD = 75;
  renderer.localClippingEnabled = true;
  for (const m of [...c.PARTS.kessel.mats, ...c.PARTS.leitwarte.mats]) if (!m.userData.keepColor) m.userData.lampMat = true; // hier sprechen die echten Farben, kein Orange
  for (const o of G.children) { if (UNCUT.has(o)) continue; o.traverse((q) => { if (!q.material || q.userData.part === 'kuehlturm') return; for (const m of [].concat(q.material)) if (!m.isShaderMaterial) { m.clippingPlanes = [plane]; m.clipShadows = true; } }); }

  /* ---------- Zustand und Animation ---------- */
  let st = { on: false, l: 0 }, k = 0, w = 0, clock = 0;
  const local = V3(0, 0, 0), q0 = V3(0, 0, 0);
  const dist = (p, b) => Math.hypot(Math.max(b[0] - p.x, 0, p.x - b[1]), Math.max(b[2] - p.y, 0, p.y - b[3]), Math.max(b[4] - p.z, 0, p.z - b[5]));
  const v = (c0, dir, d) => ({ c: () => W(...c0), dir, d });
  /* ---------- Schilder an Leitungen und Komponenten: [Bauteil, Name, Erklärung, Ort] ---------- */
  const GB3 = (x, y, z) => { const q = GB(x, z); return [q[0], y, q[1]]; };
  const SCHILDER = [
    ['haus', 'Kesselhaus', '', [0, 150, 37]], ['haus', 'Schwerbau', 'trägt den Speisewasserbehälter', [20, 58, 46]], ['haus', 'Maschinenhalle', 'Turbine und Generator', [10, 34, 73]],
    ['bunker', 'Kohlezug', '', GB3(30, 5, -6)], ['bunker', 'Bunkerbagger', 'baggert die Kohle auf das Band', GB3(4, 13, 25)], ['bunker', 'Abzugsband', 'zum Verteilbunker', GB3(60, 4.6, 33)],
    ['bekohlung', 'Förderbrücke', 'vom Kohleeckturm herauf', [-52, 60, -110]], ['bekohlung', 'Querband', 'zur Ostseite des Kessels', [6, 76, -44]], ['bekohlung', 'Verteilband', 'mit gelbem Abwurfwagen', [-38, 74.5, -14.3]], ['bekohlung', 'Kohleeckturm', '', [-55.5, 43, -227]],
    ['zuteiler', 'Kesselbunker', '', [38, 51, -14]], ['zuteiler', 'Zuteiler', 'eine Kette zieht die Kohle', [30.5, 33.9, -14]], ['zuteiler', 'Rücksaugeschacht', 'Rauchgas trocknet die Kohle', [22.4, 44, -14]],
    ['muehle', 'Schlagrad', 'zerschlägt die Kohle zu Staub', [19.8, 3.4, -1.7]], ['muehle', 'Einlaufgehäuse', 'zur Wartung weggefahren', [26, 8, -1.7]], ['muehle', 'Staubleitung', 'nach oben zu den Brennern', [18.7, 9.9, -1.7]], ['muehle', 'Rücksaugeschacht', 'Rauchgas und Kohle', [23, 11, -14.3]], ['muehle', 'Getriebe und Motor', '', [14.5, 5.6, -1.7]],
    ['brenner', 'Staubleitung', 'Kohlenstaub von der Mühle', [17.1, 25.5, -1.7]], ['brenner', 'Heißluftkanal', 'vom Luftvorwärmer', [19.85, 35, -4.6]], ['brenner', 'Luftkasten', 'Luft für die Düsen', [14.4, 36.6, -1.7]], ['brenner', 'Staubdüse', '', [14.4, 27, -1.7]], ['brenner', 'Zündbrennstoff', 'nur zum Anfahren', [23.4, 21.3, -3]],
    ['kessel', 'Frischdampf', 'zur Turbine, 580 °C', [-9.8, 66, 28.4]], ['kessel', 'Heiße Zwischenüberhitzung', 'zur Turbine, 600 °C', [-4.6, 84, 11.9]], ['kessel', 'Kalte Zwischenüberhitzung', 'aus der Hochdruckturbine, 345 °C', [-12, 46, 28.4]], ['kessel', 'Speisewasser', 'von der Pumpe', [9, 26, 30.4]],
    ['kessel', 'Vorwärmer', 'wärmt das Speisewasser', [-13, 131, -10]], ['kessel', 'Zwischenüberhitzer', '', [-13, 116, -10]], ['kessel', 'Überhitzer', 'macht den Frischdampf heiß', [-13, 96, -10]], ['kessel', 'Rücksaugeschacht', 'Rauchgas für die Mühlen', [-6.3, 58, 14.4]], ['kessel', 'Fallzug', 'Rauchgas zum Luftvorwärmer', [-8, 104, -36.3]], ['kessel', 'Brennkammer', '', [-13, 44, -10]], ['kessel', 'Aschetrichter', '', [-9, 15, -8]],
    ['luvo', 'Rauchgas', 'vom Kessel', [-8.3, 54, -37.5]], ['luvo', 'Rohrbündel', 'wärmen Speisewasser vor', [-12.4, 62, -46.6]], ['luvo', 'Frischluft', 'vom Gebläse', [-12.9, 12, -44]], ['luvo', 'Heiße Luft', 'zu den Brennern', [-12.9, 57, -25]], ['luvo', 'Rauchgas', 'zum Elektrofilter', [-12.9, 21, -48]],
    ['efilter', 'Rauchgas', 'vom Luftvorwärmer, voller Staub', [17, 26.5, -55]], ['efilter', 'Sauberes Gas', 'zum Saugzuggebläse', [17, 26.5, -89]], ['efilter', 'Platten und Drähte', 'halten den Staub fest', [17, 24, -64.3]], ['efilter', 'Staubtrichter', '', [17, 11.6, -78.7]], ['efilter', 'Flugascheleitung', 'mit Druckluft zum Silo', [17, 5.9, -71.5]],
    ['saugzug', 'Rauchgas', 'vom Elektrofilter', [28.7, 13, -100.6]], ['saugzug', 'Kondensat', 'nimmt die Wärme auf', [57.8, 29.6, -112]], ['saugzug', 'Laufrad', '', [40.5, 7.6, -101.8]], ['saugzug', 'Rauchgaskühler', 'senkt das Gas auf 100 °C', [52, 28, -111]], ['saugzug', 'Rauchgas', 'nach oben zum Kühler', [52, 11, -100.6]],
    ['rea', 'Reingasrohr', 'sauberes Gas zum Kühlturm', [42, 60.2, -205]], ['rea', 'Sprühebenen', 'Wasser mit Kalkstein', [42, 31, -164]], ['rea', 'Rauchgas', 'vom Rauchgaskühler', [52, 26.6, -135]], ['rea', 'Umwälzpumpen', 'Waschwasser nach oben', [55.6, 3, -170]], ['rea', 'Sumpf', 'hier entsteht Gips', [42, 5, -163.6]],
    ['kuehlturm', 'Reingasrohre', 'gereinigtes Rauchgas', [42, 60.2, -235]], ['kuehlturm', 'Warmes Wasser', 'vom Kondensator', [76, 4.4, -236]], ['kuehlturm', 'Kaltes Wasser', 'zurück zum Kondensator', [81, 4.4, -170]], ['kuehlturm', 'Kühlwasserpumpen', '', [81, 9.8, -207]], ['kuehlturm', 'Einbauten', 'hier rieselt das Wasser herab', [21.6, 13, -209]],
    ['asche', 'Flugasche', 'vom Elektrofilter, mit Druckluft', [-59.4, 26, -71.5]], ['asche', 'Becherwerk', 'hebt die Asche ins Silo', [-62.4, 18, -95]], ['asche', 'Silo für Nassasche', 'Schlacke aus dem Kessel', [-73, 20, -101]], ['asche', 'Silo für Flugasche', '', [-75, 20, -82]],
    ['hdmd', 'Frischdampf', '580 °C, 275 bar', [-12.4, 21.8, 66.4]], ['hdmd', 'Heiße Zwischenüberhitzung', '600 °C, knapp 60 bar', [-3.3, 19.8, 66.4]], ['hdmd', 'Kalte Zwischenüberhitzung', 'zurück in den Kessel', [-16.4, 17.1, 63]], ['hdmd', 'Überströmleitung', 'zu den Niederdruckturbinen', [0.4, 21.6, MZc]],
    ['hdmd', 'Hochdruckteil', '', [-14.6, 15.3, 74.6]], ['hdmd', 'Mitteldruckteil', '', [-3.3, 15.2, 74.6]], ['hdmd', 'Anzapfdampf', 'treibt die Speisewasserpumpe an', [-7.2, 13.2, 73.6]],
    ['nd', 'Überströmleitung', 'Dampf aus der Mitteldruckturbine', [13.8, 24.8, MZc]], ['nd', 'Dampfeintritt', 'teilt sich nach links und rechts', [29.5, 20.6, 74.6]], ['nd', 'Letzte Schaufelreihe', '1.146 mm lang', [16, 18.7, MZc]], ['nd', 'Abdampf', 'fällt in den Kondensator', [12.2, 13.4, 75]],
    ['kondensator', 'Kühlwasser', 'kalt vom Kühlturm', [13, 3.9, 84.6]], ['kondensator', 'Kühlwasser', 'warm zurück zum Kühlturm', [37, 4.5, 61.4]], ['kondensator', 'Wasserkammer', 'verteilt das Wasser auf die Rohre', [28.6, 6.4, 80.4]], ['kondensator', 'Abdampf', 'von der Turbine', [19, 12.6, 75]], ['kondensator', 'Rohrbündel', 'hier wird der Dampf zu Wasser', [10.6, 8, 76]],
    ['kondensator', 'Kondensat', 'zu den Kondensatpumpen', [-6, 1.9, 70.5]], ['kondensator', 'Abzweig', 'zum Kondensator der Pumpe', [1.2, 3.2, 84.6]],
    ['speise', 'Speisewasserbehälter', 'mit Entgaser darüber', [-12, 49.3, 43]], ['speise', 'Niederdruckvorwärmer', 'sechs Stufen', [-20, 32.6, 47.6]], ['speise', 'Hochdruckvorwärmer', 'drei Stufen', [24, 26.6, 39]], ['speise', 'Fallleitung', 'zur Speisewasserpumpe', [-18, 39, 42.2]], ['speise', 'Speisewasser', 'zum Kessel, 295 °C', [9, 66, 30.4]],
    ['speise', 'Hauptkondensat', 'zum Speisewasserbehälter', [-5, 34.5, 47.2]], ['speise', 'Anzapfdampf', 'wärmt das Wasser vor', [32, 18, 50.3]], ['speise', 'Kondensatpumpen', '', [-34, 6.6, 61]], ['speise', 'Nebenkühlwasser', 'Aufgabe angenommen', [-23.6, 11.5, 70]],
    ['speisepumpe', 'Antriebsturbine', '', [-38, 19.1, 42]], ['speisepumpe', 'Hauptpumpe', 'rund 300 bar', [-26.8, 18.9, 42]], ['speisepumpe', 'Vorpumpe', '', [-18, 18.5, 42]], ['speisepumpe', 'Getriebe', '', [-21.6, 15.4, 43.3]], ['speisepumpe', 'Dampf', 'aus der Mitteldruckturbine', [-42, 21.2, 35.2]], ['speisepumpe', 'Eigener Kondensator', '', [-36.4, 8.4, 45]],
    ['speisepumpe', 'Speisewasser', 'vom Behälter', [-18, 25, 42.2]], ['speisepumpe', 'Druckleitung', 'zu den Hochdruckvorwärmern', [-12, 17.7, 36.6]], ['speisepumpe', 'Kühlwasser', 'kalt hinein', [-36, 4.4, 50]], ['speisepumpe', 'Kühlwasser', 'warm zurück', [-34, 5.6, 50.8]], ['speisepumpe', 'Kondensat', 'zurück in den Kreislauf', [-30.3, 8, 36.8]],
    ['generator', 'Generatorableitung', 'Drehstrom, ein Rohr je Phase', [43.1, 10.4, 98]], ['generator', 'Erregung', 'Gleichstrom für den Läufer', [52.8, 18.4, MZc]], ['generator', 'Läufer', 'dreht sich als Elektromagnet', [45, 17.4, 74.4]], ['generator', 'Ständerwicklung', 'hier entsteht der Drehstrom', [39.6, 14, 75.4]],
    ['trafo', 'Generatorableitung', '27 kV vom Generator', [29, 10.5, BZ]], ['trafo', 'Durchführungen', 'Strom mit 400 kV', [51.5, 15.6, 129.4]], ['trafo', 'Transformator', 'im Schallschutzhaus', [51.5, 5.6, 130]], ['trafo', 'Transformatoren', 'für den Eigenbedarf', [29, 4.4, 108]],
    ['eigenbedarf', 'Abzweig', '27 kV vom Generator', [24, 10.6, 103.4]], ['eigenbedarf', 'Transformator', 'senkt auf 10 kV', [24, 4.4, 109]], ['eigenbedarf', 'Leitungen mit 10 kV', 'zur Schaltanlage', [0, 6.8, 88.1]], ['eigenbedarf', 'Generatorableitung', 'zum großen Transformator', [12, 10.5, BZ]], ['eigenbedarf', 'Schaltanlage', 'verteilt den Strom im Kraftwerk', [-54, 4.6, 78]],
    ['netz', 'Viererbündel', 'vier Seile je Phase', [43, 30.8, 190]], ['netz', 'Isolator', 'trennt Seil und Mast', [19, 43.6, 192]],
  ].map(([a, b, c1, p]) => [a, b, c1, W(...p).toArray()]);

  return {
    schilder: SCHILDER,
    keepColors: true, // Auswahl hellt nur auf, die echten Farben der Bauteile bleiben sichtbar
    HOME: { t: W(-62, 74, -84), p: W(-640, 236, 640) }, maxDist: 1600, shadowMax: 380,
    // Rheinisches Revier: Felder, Wäldchen und Dörfer, das Kohlegleis führt nach Süden, die Freileitung ebenso
    umgebung: { schranken: [{ x: -291 + OX, z: 58 + OZ, b: 8, d: 6.4, zu: true }, { x: -301, z: 693, b: 8, d: 6.4, zu: true }], feld: [-380 + OX, -365 + OZ, 190 + OX, 205 + OZ], seed: 29, mond: [0.46, 0.078, -0.89], platten: [platte], loch: [-305 + OX, -160 + OZ, -265 + OX, 40 + OZ],
      wege: [{ b: 8, p: [[190 + OX, 150 + OZ], [420, 255], [900, 390], [2600, 420]] }, { b: 8, p: [[-380 + OX, 58 + OZ], [-620, 163], [-1100, 60], [-2600, -90]] }, { b: 8, p: [[-96 + OX, -365 + OZ], [-106, -420], [-190, -700], [-190, -1250], [-60, -2700]] },
        { b: 8, p: [[190 + OX, -196 + OZ], [340, -91], [620, -30], [1400, 10], [2700, -120]] }, { b: 10, gleis: true, p: [[-291 + OX, 205 + OZ], [-301, 1400], [-900, 3200]] }, { b: 8, p: [[-2600, 640], [2600, 760]] }],
      haine: [[-620, -330, 130, 70], [-600, 330, 70, 45], [420, -380, 150, 80], [120, -620, 210, 70], [-420, -760, 160, 90], [520, 260, 90, 60], [980, -200, 200, 120], [-1150, 80, 220, 110], [-1300, -900, 260, 140], [700, -1100, 260, 120], [1500, -900, 250, 160], [-300, 1050, 160, 70], [600, 1150, 190, 90], [-1100, 1000, 230, 120], [1700, 300, 240, 130], [0, -1700, 380, 130]],
      orte: [[820, 560, 210, 110], [1250, -520, 230, 110], [-980, -430, 170, 70], [-180, -1250, 230, 100], [-1500, 380, 230, 90], [60, 1900, 260, 90]], leitung: { x: 29 + OX, z: 192 + OZ, dz: 340, n: 8 } }, near: 1.2,
    VIEW: {
      haus: v([0, 62, 30], [-0.75, 0.35, 1], 390), bekohlung: v([-20, 60, -80], [-0.75, 0.62, -0.55], 210), bunker: v([-276, 2, -62], [-0.42, 0.42, 1], 255), zuteiler: v([29, 44, -20], [0.16, 0.1, 1], 88), brenner: v([15.2, 30.5, -3], [0.12, 0.06, 1], 33), muehle: v([22, 5.2, -1.2], [0.8, 0.26, 1], 34), kessel: v([-13, 77, -10], [-1, 0.05, 0.1], 305),
      luvo: v([-13, 38, -36], [-1, 0.1, 0.05], 150), efilter: v([17, 18, -73], [1, 0.17, -0.06], 84), saugzug: v([39, 13, -104], [-0.28, 0.42, -1], 64), rea: v([26, 28, -168], [1, 0.4, 0.55], 175),
      kuehlturm: v([TX, 92, TZ], [0.95, 0.22, 0.75], 500), asche: v([-66, 19, -84], [-0.34, 0.55, -1], 92), leitwarte: v([-55.5, 14.4, 101.4], [0.34, 1.05, 1], 50), hdmd: v([-8.2, SY + 1.6, MZc - 1], [-0.25, 0.5, 1], 52), nd: v([18.5, SY + 2.2, MZc], [0.22, 0.42, 1], 52),
      kondensator: v([22, 9, MZc], [0.3, 0.2, 1], 68), speise: v([2, 32, 42], [-0.4, 0.32, 1], 122), speisepumpe: v([-29, 12.6, 43], [0.16, 0.2, 1], 52), generator: v([45, SY + 1, MZc], [0.3, 0.42, 1], 42), trafo: v([29, 7, 118], [0.42, 0.45, 1], 104), eigenbedarf: v([8, 4, 97], [0.95, 0.42, 0.85], 86), netz: v([29, 22, 165], [1, 0.3, 0.35], 135),
    },
    anchor: {
      haus: W(-34, 178, 20), bunker: W(-290, 7, -62), bekohlung: W(-52, 62, -110), zuteiler: W(32, 61, -14.3), brenner: W(14.4, 31, -2), muehle: W(26.6, 2.5, -1), kessel: W(-13, 60, -8), luvo: W(8.3, 34, -37.9), efilter: W(17, 35, -71.5), saugzug: W(40.5, 13.6, -100.6), rea: W(42, 60.6, -180),
      kuehlturm: W(TX, KH + 5, TZ), asche: W(-70.7, 34, -94), leitwarte: W(-57, 18.4, 104), hdmd: W(-9.3, SY + 0.2, MZc + 1.6), nd: W(24.2, SY + 1.6, MZc + 1.4), kondensator: W(19, 5, 81.4), speise: W(-4, 54.4, 42.5), speisepumpe: W(-31.6, 24.6, 42), generator: W(43, SY + 4.4, MZc), trafo: W(7, 12.5, 129), eigenbedarf: W(34, 5.8, 109), netz: W(29, 57, 192),
    },
    DOTR: { leitwarte: 420, muehle: 330, brenner: 300, zuteiler: 330, luvo: 330, hdmd: 260, nd: 260, kondensator: 260, eigenbedarf: 380, generator: 260, speise: 330, speisepumpe: 300, saugzug: 330, asche: 380, kessel: 420 },
    set(b) { st = b; },
    night(n) {
      nacht = n;
      for (const m of NIGHT.lamps) m.emissiveIntensity = 3.5 * n;
      for (const m of raum) m.emissiveIntensity = 0.42 * n;
      for (const r of NIGHT.red) if (r.isSprite) { r.visible = n > 0.01; r.material.opacity = 0.8 * n; } else r.emissiveIntensity = 0.4 + 3 * n;
      for (const s of plume) s.material.color.setRGB(0.93 - 0.79 * n, 0.95 - 0.8 * n, 0.97 - 0.79 * n);
    },
    hidden: (p) => plane.distanceToPoint(p) < 0,
    wand: (p) => uW.value > 0.5 && p.z < HZ + OZ, // feste Rückwand der Halle, auch im Skelett-Modus anklickbar
    schnitt(x, camera) {
      auf = x; const da = !HINTEN.has(wahl) && camera.position.z > 52 + OZ; uW.value = da ? 1 : 0; // von Norden gesehen stünde die Rückwand im Weg
      kante.visible = x > 0.06 && da; for (const o of hoch) o.visible = x < 0.3 || da; for (const o of WEG) o.visible = x < 0.6;
    },
    xray(camera, sel, INNER) {
      wahl = sel;
      schnitt = CUTS[sel] || null; if (schnitt && schnitt !== cutN) { if (schnitt[0] !== cutN[0] || schnitt[1] !== cutN[1]) cutD = schnitt[3]; cutN = schnitt; } // Filter von Osten: Das Gas strömt von links nach rechts. Pumpe und Kondensator von Süden
      if (sel) return offen = INNER.has(sel) ? 1 : 0;
      local.set(camera.position.x - OX, camera.position.y, camera.position.z - OZ);
      return offen = dist(local, [-45, 45, 0, 162, -45, 33]) < 45 || dist(local, [-45, 56, 0, 57, 33, 95]) < 30 || dist(local, [-56, 66, 0, 45, -198, -58]) < 25 ? 1 : 0;
    },
    tick(dt) {
      const tgt = st.on ? st.l / 100 : 0; k += (tgt - k) * Math.min(1, dt * 2); w += ((st.on ? 1.3 : 0) - w) * Math.min(1, dt * 1.5); // Läufer stark verlangsamt, in echt 50 Umdrehungen pro Sekunde
      if (c.MOTION) clock += dt;
      zu += (1 - offen - zu) * Math.min(1, dt * 5); for (const g of NIGHT.glow) { const h = nacht * Math.min(zu, 1 - auf); g.visible = h > 0.01; g.material.opacity = 0.85 * h * g.userData.k; } // Fensterlicht verschwindet, sobald die Hülle durchsichtig wird
      const cz = schnitt ? cutN[2] : cutN[3]; cutD += (cz - cutD) * Math.min(1, dt * (c.MOTION ? 4 : 60)); if (Math.abs(cutD - cz) < 0.02) cutD = cz;
      { const d = !schnitt && cutD > cutN[3] - 2 ? 1e4 : cutD; CUT.value.set(cutN[0], cutN[1], d); plane.normal.set(cutN[0], 0, cutN[1]); plane.constant = d - cutN[0] * OX - cutN[1] * OZ; }
      if (c.MOTION) {
        rotor.rotation.x -= w * dt; spR.rotation.x -= w * 1.6 * dt; spV.rotation.x -= w * 0.5 * dt; for (const f of fans) f.rotation.z += w * 0.25 * dt; for (const f of luvos) f.rotation.y += w * 0.04 * dt; wheels.forEach((f, i) => { if (i !== AUS) f.rotation.x = vor[i].rotation.x -= w * 0.2 * dt; }); // Gebläse und Mühlen drehen in Wirklichkeit viel langsamer als die Turbine
        if (k > 0.01) { coalPh += dt * 1.5 * k; layCoal(); }
        const p = drops.p.geometry.attributes.position; for (let i = 0; i < drops.n; i++) { let y = p.getY(i) - dt * 4; if (y < 1) y += 9; p.setY(i, y); } p.needsUpdate = true;
      }
      if (c.MOTION) layStaub(clock * 0.5); staub.m.opacity = 0.75 * Math.min(1, k * 2); korona.opacity = Math.min(1, k * 2) * (0.46 + 0.08 * Math.sin(clock * 2.3));
      drops.m.opacity = 0.7 * Math.min(1, k * 2); sprayM.opacity = 0.1 * Math.min(1, k * 2);
      for (const { u, sp, a, ph } of F) { if (c.MOTION) u.uPh.value += dt * 0.45 * (0.3 + 0.7 * k) * sp; let i = Math.min(1, k * 1.5) * a; if (ph !== undefined && c.MOTION) i *= 0.55 + 0.45 * Math.sin(clock * 2 - ph * TAU / 3); u.uA.value = i; }
      for (const s of fires) { const d = s.userData, f = (d.y0 + clock * 0.5 * d.sp) % 1, a = d.a + clock * 0.6, r = d.r * (1 - 0.35 * f); s.position.set(Math.cos(a) * r, 25 + f * 52, -8 + Math.sin(a) * r); s.scale.setScalar(7 + 6 * Math.sin(f * Math.PI)); s.material.opacity = 0.34 * Math.sin(f * Math.PI) * Math.min(1, k * 1.6); s.material.color.setRGB(1, 0.46 - 0.26 * f, 0.12 - 0.08 * f); }
      const pl = Math.min(1, k * 1.35);
      for (const s of plume) { const d = s.userData, f = (d.f + clock * 0.021) % 1, y = 120 + f * 230, o = Math.max(0, y - KH), sp = 1 + o / 150; q0.set(TX + Math.cos(d.a) * d.r * (y < KH ? 0.7 : sp) + o * o * 0.0034, y, TZ + Math.sin(d.a) * d.r * (y < KH ? 0.7 : sp)); s.position.copy(q0); s.scale.setScalar(44 + o * 0.62); s.material.opacity = 0.34 * pl * Math.min(1, f * 6) * Math.pow(1 - f, 1.1); }
     
    },
  };
}
