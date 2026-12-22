/* Braunkohlekraftwerk nach Vorbild Niederaußem, BoA-Block K: 3D-Modell für „Kraftwerke von innen“.
   Lage und Grundrisse nach den Vermessungskoordinaten der KuLaDig-Objekte, Ansichten nach Fotos und Videos.
   Maße in Metern. x = entlang der Maschinenhalle (Westen −, Osten +), z = Süden +, y = Höhe.
   Nullpunkt der Bauteile ist die Mitte des Kesselhauses, die ganze Anlage liegt in der Gruppe G. */
export { KOHLE, KOHLE_QUELLEN } from './kraftwerk-braunkohle-inhalt.js';

export function modelKohle(c) {
  const { T, M, world, V3, MOTION } = c;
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
  // Rohre: gerade Strecken mit engen Bögen
  const pipeCurve = (pts, r) => {
    const P = pts.map((q) => V3(...q)), cp = new T.CurvePath(); let cur = P[0].clone();
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], d = P[i + 1], la = a.distanceTo(b), ld = b.distanceTo(d), R = Math.min(Math.max(r * 2.2, 0.5), la * 0.45, ld * 0.45);
      const p1 = b.clone().add(a.clone().sub(b).setLength(R)), p2 = b.clone().add(d.clone().sub(b).setLength(R));
      if (cur.distanceTo(p1) > 1e-3) cp.add(new T.LineCurve3(cur, p1));
      cp.add(new T.QuadraticBezierCurve3(p1, b.clone(), p2)); cur = p2;
    }
    cp.add(new T.LineCurve3(cur, P[P.length - 1])); return cp;
  };
  const tube = (pts, r, mat, part, seg = 14) => { const m = mesh(new T.TubeGeometry(pipeCurve(pts, r), Math.max(24, pts.length * 28), r, seg), mat, part); G.add(m); return m; };
  const rail = (x0, z0, x1, z1, y, part) => {
    const L = Math.hypot(x1 - x0, z1 - z0), l = [], n = Math.max(1, Math.round(L / 2.5));
    for (const h of [0.55, 1.1]) l.push([[x0, y + h, z0], [x1, y + h, z1], 0.04]);
    for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; l.push([[x, y, z], [x, y + 1.1, z], 0.04]); }
    bars(l, railM, part, 5);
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

  /* ---------- Gelände ---------- */
  {
    const X0 = -190, Z0 = -365, SW = 380, SD = 570, PX = 2048 / SW;
    const t = canvasTex(2048, Math.round(SD * PX), (g, w, h) => {
      const X = (x) => (x - X0) * PX, Z = (z) => (z - Z0) * PX; let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const R = (x0, z0, x1, z1, q) => { g.fillStyle = q; g.fillRect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX); };
      const speck = (x0, z0, x1, z1, n, cs) => { for (let i = 0; i < n; i++) { g.fillStyle = cs[i % cs.length]; g.fillRect(X(x0 + rnd() * (x1 - x0)), Z(z0 + rnd() * (z1 - z0)), 2, 2); } };
      g.fillStyle = '#3f4b36'; g.fillRect(0, 0, w, h); speck(X0, Z0, X0 + SW, Z0 + SD, 40000, ['#48563d', '#364230', '#515f43']); // Wiese
      R(-112, -212, 104, 150, '#5b5a56'); speck(-112, -212, 104, 150, 30000, ['#64635e', '#52514d']);                             // befestigtes Werksgelände
      const C = '#8a8882';
      for (const q of [[-60, -48, 60, 98], [-60, -92, 60, -48], [-48, -121, 69, -91], [-14, -201, 70, -120], [-76, 32, -44, 120], [-84, -100, -58, -70], [-10, 118, 70, 142], [-68, -240, -44, -214]]) R(...q, C);
      g.fillStyle = C; g.beginPath(); g.arc(X(TX), Z(TZ), 83 * PX, 0, TAU); g.fill();
      const road = (x0, z0, x1, z1) => { R(x0, z0, x1, z1, '#2f3134'); g.strokeStyle = 'rgba(235,235,225,.7)'; g.lineWidth = 2; g.setLineDash([3 * PX, 3 * PX]); g.beginPath(); const ho = x1 - x0 > z1 - z0;
        if (ho) { g.moveTo(X(x0), Z((z0 + z1) / 2)); g.lineTo(X(x1), Z((z0 + z1) / 2)); } else { g.moveTo(X((x0 + x1) / 2), Z(z0)); g.lineTo(X((x0 + x1) / 2), Z(z1)); } g.stroke(); g.setLineDash([]); };
      road(-190, 146, 190, 154); road(-100, -212, -92, 150); road(92, -200, 100, 150);
      R(-150, 40, -108, 130, '#393b3e'); g.strokeStyle = 'rgba(230,230,220,.65)'; g.lineWidth = 1.5; // Parkplatz
      for (let z = 42; z < 130; z += 2.6) for (const x of [-150, -134, -124, -113]) { g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x + 5), Z(z)); g.stroke(); }
      R(72.6, -226, 84.4, 88, '#1b1d20'); R(56, 58, 78.5, 63, '#1b1d20'); R(56, 83, 84.4, 88, '#1b1d20'); // Kühlwasserkanal
    });
    const gp = add(new T.Mesh(new T.PlaneGeometry(SW, SD).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: t, roughness: 0.95 })), X0 + SW / 2, 0.12, Z0 + SD / 2); gp.userData.noShadow = true;
    // Bäume
    let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, tr = [];
    while (tr.length < 170) { const x = -186 + rnd() * 372, z = -360 + rnd() * 560; if ((x > -114 && x < 106 && z > -214 && z < 156) || Math.hypot(x - TX, z - TZ) < 90 || (x > -155 && x < -104 && z > 36 && z < 158) || (x < -40 && Math.abs(z + 227) < 9) || (z > 142 && z < 158) || (z > 150 && x > 0 && x < 70)) continue; tr.push([x, z]); }
    const crown = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: 0x3f5f34, roughness: 0.9, flatShading: true }), tr.length), m4 = new T.Matrix4(), q = new T.Quaternion(), tk = [];
    tr.forEach(([x, z], i) => { const h = 7 + rnd() * 8, r = 2.8 + rnd() * 2.4; crown.setMatrixAt(i, m4.compose(V3(x, 1 + h * 0.6, z), q, V3(r, r * 1.3, r))); tk.push([[x, 0, z], [x, h * 0.5, z], 0.25]); });
    crown.computeBoundingSphere(); G.add(crown); bars(tk, new T.MeshStandardMaterial({ color: 0x4a3b2e, roughness: 1 }), null);
    // Laternen
    const lm = new T.MeshStandardMaterial({ color: 0x222428, emissive: 0xffe2b0, emissiveIntensity: 0 }), po = [], hd = []; NIGHT.lamps.push(lm);
    for (let z = -195; z <= 135; z += 30) for (const [x, d] of [[-90.5, -1], [90.5, 1]]) { po.push([[x, 0, z], [x, 9, z], 0.13]); hd.push([x + d, 9.1, z, 2, 0.3, 0.6]); }
    for (let x = -80; x <= 80; x += 32) { po.push([[x, 0, 144.6], [x, 9, 144.6], 0.13]); hd.push([x, 9.1, 145.6, 0.6, 0.3, 2]); }
    bars(po, steel, null); boxes(hd, lm, null);
  }

  /* ================= Kesselhaus ================= */
  const BH = 162;
  {
    const lg = '#cfd4d9';
    hull(-31, 31, 0.2, BH, -38, 22, lg, 'haus');
    // Bekohlungsanbauten links und rechts, Rauchgasanbau hinten, weißer Vorbau vorn
    hull(-45, -31.06, 0.2, 76, -38, 12.9, '#41607f', 'haus'); hull(31.06, 45, 0.2, 76, -38, 12.9, '#41607f', 'haus');
    hull(-17, 17, 0.2, 44, -45.5, -38.06, '#9aa1a8', 'haus');
    hull(-25.5, 25.5, 0.2, 84, 22.06, 33, '#e4e6e7', 'haus');
    // Zwei runde Treppentürme mit türkisen Linien
    const tt = canvasTex(512, 256, (g) => { g.fillStyle = '#dfe2e4'; g.fillRect(0, 0, 512, 256); g.fillStyle = 'rgba(0,0,0,.10)'; for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 512, 2);
      for (let x = 10; x < 512; x += 51) { g.fillStyle = '#1f9aa6'; g.fillRect(x, 0, 9, 256); } }, 1, 14);
    for (const s of [-1, 1]) {
      const m = M.shell(0xffffff); m.map = tt; const roof = M.shell(0x7a8086);
      add(mesh(new T.CylinderGeometry(7, 7, 171.8, 48), [m, roof, roof], 'haus', { shell: true }), s * 34, 86.1, 20);
      const sl = canvasTex(16, 512, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 16, 512); for (let y = 6; y < 512; y += 14) { g.fillStyle = '#ffd9a0'; g.fillRect(3, y, 10, 6); } });
      glow(1.2, 160, sl, s * 34, 88, 27.15, 0, 0xffffff);
    }
    // Schriftzug am Südwestturm
    const rw = canvasTex(256, 128, (g) => { g.clearRect(0, 0, 256, 128); g.fillStyle = '#1d3f8f'; g.font = '800 104px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('RWE', 128, 102); });
    const rs = add(new T.Mesh(new T.CylinderGeometry(7.12, 7.12, 5.4, 24, 1, true, -1.45, 1.5), new T.MeshStandardMaterial({ map: rw, transparent: true, roughness: 0.6 })), -34, 160, 20); rs.userData.noShadow = true;
    // kleine Fenster unter der Dachkante, drei Bullaugen an der Westseite
    const w = []; for (let x = -24; x <= 24; x += 6) { w.push([x, 154, 22.08, 2.2, 1.6, 0.12]); w.push([x, 154, -38.08, 2.2, 1.6, 0.12]); }
    boxes(w, M.shell(0x20262d), null);
    for (const z of [-18, -8, 2]) add(mesh(new T.CylinderGeometry(2.6, 2.6, 0.3, 40).rotateZ(Math.PI / 2), M.shell(0x2a3a48), 'haus', { shell: true }), -31.2, 118, z);
    glow(54, 6, winTex(27, 2, 0.6, 0.35, 9), 0, 154, 22.25, 0, 0xffffff); glow(40, 60, winTex(10, 15, 0.5, 0.2, 21), 0, 42, 33.15, 0, 0xffffff, 0.7);
  }

  /* ---------- Schwerbau, Maschinenhalle, Bürogebäude ---------- */
  // Baukörper mit viertelrunder Dachkante an der Südseite
  const roundHull = (x0, x1, z0, z1, h, r, hex, part) => {
    const s = new T.Shape(); s.moveTo(-z0, 0.2); s.lineTo(-z0, h); s.lineTo(-(z1 - r), h); s.absarc(-(z1 - r), h - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-z1, 0.2); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, curveSegments: 16 }).rotateY(Math.PI / 2);
    const m = M.shell(hex); m.roughness = 0.4; add(edges(mesh(g, m, part, { shell: true })), x0, 0, 0);
  };
  roundHull(-45, 50, 33.06, 52, 57, 8, petrol, 'haus');
  roundHull(-43.7, 56.3, 52.06, 95, 36, 7, petrol, 'haus');
  {
    // Südfassade der Halle: weißes Wellenfeld mit drei Bullaugen, rechts blaugrau
    const t = canvasTex(2048, 576, (g) => {
      g.fillStyle = '#1d4f63'; g.fillRect(0, 0, 2048, 576); g.fillStyle = '#7f93a6'; g.fillRect(1500, 0, 548, 576);
      g.fillStyle = '#eceeee'; g.beginPath(); g.moveTo(0, 390); g.bezierCurveTo(330, 60, 640, 40, 900, 210); g.bezierCurveTo(1120, 350, 1320, 330, 1500, 180); g.lineTo(1500, 440); g.bezierCurveTo(1200, 560, 420, 560, 0, 576); g.closePath(); g.fill();
      for (const x of [420, 640, 860]) { g.fillStyle = '#9aa3aa'; g.beginPath(); g.arc(x, 330, 66, 0, TAU); g.fill(); g.fillStyle = '#22303c'; g.beginPath(); g.arc(x, 330, 56, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.07)'; for (let x = 0; x < 2048; x += 20) g.fillRect(x, 0, 2, 576);
    });
    const m = M.shell(0xffffff); m.map = t; add(mesh(new T.PlaneGeometry(99.6, 28), m, 'haus', { shell: true }), 6.3, 14.6, 95.12);
    const ho = canvasTex(512, 144, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 144); g.fillStyle = '#ffdca8'; for (const x of [105, 160, 215]) { g.beginPath(); g.arc(x, 82, 14, 0, TAU); g.fill(); } g.fillStyle = 'rgba(255,220,170,.10)'; g.fillRect(0, 0, 512, 144); });
    glow(99.6, 28, ho, 6.3, 14.6, 95.25, 0, 0xffffff);
    // Welle auch auf dem Schwerbau
    const t2 = canvasTex(1024, 256, (g) => { g.clearRect(0, 0, 1024, 256); g.fillStyle = '#e6e9ea'; g.beginPath(); g.moveTo(0, 60); g.bezierCurveTo(260, 230, 520, 10, 1024, 190); g.lineTo(1024, 235); g.bezierCurveTo(560, 80, 260, 256, 0, 130); g.closePath(); g.fill(); });
    const m2 = M.shell(0xffffff); m2.map = t2; m2.alphaTest = 0.02; add(mesh(new T.PlaneGeometry(94.6, 12), m2, 'haus', { shell: true }), 2.5, 42.6, 52.12);
    // Büro- und Schaltanlagengebäude mit halbrundem Kopf, auf Stützen
    const bt = (rx) => canvasTex(64, 320, (g) => { g.fillStyle = '#1b8c97'; g.fillRect(0, 0, 64, 320); for (let k = 0; k < 5; k++) { g.fillStyle = '#1c2a33'; g.fillRect(0, 22 + k * 62, 64, 27); g.fillStyle = '#c4d0d2'; g.fillRect(0, 19 + k * 62, 64, 3); g.fillStyle = '#0f6771'; g.fillRect(0, 22 + k * 62, 2, 27); } }, rx, 1);
    const bs = (rx) => { const q = M.shell(0xffffff); q.map = bt(rx); return q; }, rf = M.shell(0x8d949a);
    add(edges(mesh(new T.BoxGeometry(26, 20, 69), [bs(28), bs(28), rf, rf, bs(10), bs(10)], 'haus', { shell: true })), -59, 14, 70.5);
    add(mesh(new T.CylinderGeometry(13, 13, 20, 48, 1, false, -Math.PI / 2, Math.PI), [bs(16), rf, rf], 'haus', { shell: true }), -59, 14, 105.06);
    span(-70, -48, 0.2, 3.9, 38, 103, paint(0x6d747b), 'haus');
    const l = []; for (let z = 40; z <= 105; z += 6.5) for (const x of [-71, -47]) l.push([[x, 0.1, z], [x, 4, z], 0.4]);
    for (let a = 0.35; a < 3; a += 0.49) l.push([[-59 + Math.cos(a) * 12, 0.1, 105 + Math.sin(a) * 12], [-59 + Math.cos(a) * 12, 4, 105 + Math.sin(a) * 12], 0.4]); bars(l, con, 'haus', 12);
    cylZ(-59, 27.2, 60, 100, 3.1, lag, 'haus', 40); boxes([[-59, 24.1, 66, 3, 0.9, 1], [-59, 24.1, 80, 3, 0.9, 1], [-59, 24.1, 94, 3, 0.9, 1]], dk, 'haus');
    glow(69, 20, winTex(40, 5, 0.9, 0.42, 7), -72.15, 14, 70.5, -Math.PI / 2, 0xffffff, 0.9);
    // Schaltanlagengebäude 2 neben der Rauchgasreinigung
    hull(-26, -11, 0.2, 26, -171, -130, '#2b8f96', 'haus');
  }

  /* ================= Bekohlung ================= */
  const BY = 73; // Höhe der Bänder über den Bunkern
  const coalM = new T.MeshStandardMaterial({ color: 0x33241a, roughness: 1 }), belt = paint(0x1c1d1f, { roughness: 0.9 });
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
  const c1 = [-176, 4, -227], c2 = [-63.4, 34, -227], c3 = [-52, 34, -218.6], c4 = [-52, BY, -46.4];
  bridge(c1, c2); bridge(c3, c4);
  hull(-63, -48, 15, 43, -235, -219, '#a9b0b7', 'bekohlung');
  { const l = []; for (const x of [-62, -49]) for (const z of [-234, -220]) l.push([[x, 0, z], [x, 15, z], 0.5]); l.push([[-62, 1, -220], [-49, 14, -220], 0.2], [[-49, 1, -220], [-62, 14, -220], 0.2], [[-62, 1, -234], [-49, 14, -234], 0.2], [[-49, 1, -234], [-62, 14, -234], 0.2]);
    const yAt = (z) => 34 + (BY - 34) * (z + 218.6) / 172.2 - 3.9;
    for (const z of [-186, -152, -121, -92]) { const y = yAt(z); for (const s of [-1, 1]) l.push([[-52 + s * 4.2, 0, z], [-52 + s * 2.2, y, z], 0.4]); for (let q = 8; q < y - 6; q += 10) { const f = (v) => 4.2 - 2 * v / y; l.push([[-52 - f(q), q, z], [-52 + f(q), q, z], 0.18], [[-52 - f(q), q, z], [-52 + f(q + 9), q + 9, z], 0.14]); } }
    for (const x of [-140, -112, -86]) { const y = 4 + 30 * (x + 176) / 112.6 - 3.9; for (const z of [-229.3, -224.7]) l.push([[x, 0, z], [x, y, z], 0.35]); }
    bars(l, tr, 'bekohlung', 8); }
  hull(-57, -45.06, 0.2, 81, -46, -34, '#8d959d', 'bekohlung'); // Übergabeturm am Kesselhaus
  bridge([-47, BY, -36], [-38, BY, -36], 3, 3.4, false);
  for (const s of [-1, 1]) bridge([s * 38, BY, -37], [s * 38, BY, 12], 3, 2.6, false);
  bridge([-36, BY, 14.4], [36, BY, 14.4], 3, 2.6, false); // Querband zur Ostseite, zwischen Kessel und Vorbau
  // Acht Kohlebunker mit Zuteilern
  const MZ = [-17.75, -11.25, -4.75, 1.75];
  const bunkM = paint(0x6f7d8a, { metalness: 0.4 });
  const heap = [];
  for (const s of [-1, 1]) for (const z of MZ) {
    const a = s < 0 ? [-43.4, -32.6] : [32.6, 43.4], b = s < 0 ? [-39, -37] : [37, 39];
    loft('y', [a[0], a[1], z - 3, z + 3, 50], [a[0], a[1], z - 3, z + 3, 68], bunkM, 'bekohlung', false);
    loft('y', [b[0], b[1], z - 1, z + 1, 34], [a[0], a[1], z - 3, z + 3, 49.98], bunkM, 'bekohlung', false);
    heap.push([(a[0] + a[1]) / 2, 68.3, z, 10, 0.8, 5.4]);
    span(s < 0 ? -40 : 25.2, s < 0 ? -25.2 : 40, 31.6, 33.9, z - 1.1, z + 1.1, lag, 'muehle'); // Zuteiler: dosiert die Kohle in den Rücksaugeschacht
  }
  boxes(heap, coalM, 'bekohlung');
  // Kohlebrocken, die auf den Bändern laufen
  const coalPaths = [[c1, c2], [c3, c4], [[-38, BY, -35], [-38, BY, 12]], [[-36, BY, 14.4], [36, BY, 14.4]], [[38, BY, 12], [38, BY, -35]]].map(([a, b]) => ({ a: V3(...a), d: V3(...b).sub(V3(...a)) }));
  coalPaths.forEach((p) => { p.n = Math.round(p.d.length() / 1.15); });
  const coalN = coalPaths.reduce((s, p) => s + p.n, 0);
  const lumps = new T.InstancedMesh(new T.DodecahedronGeometry(0.62, 0), coalM, coalN); lumps.instanceMatrix.setUsage(T.DynamicDrawUsage); lumps.frustumCulled = false; G.add(reg(lumps, 'bekohlung'));
  const rq = Array.from({ length: 16 }, (_, i) => new T.Quaternion().setFromEuler(new T.Euler(i * 1.3, i * 2.1, i * 0.7)));
  const cm4 = new T.Matrix4(), cp3 = V3(0, 0, 0), cs3 = V3(1, 1, 1); let coalPh = 0;
  const layCoal = () => { let i = 0; for (const p of coalPaths) for (let k = 0; k < p.n; k++, i++) { const f = ((k + coalPh) % p.n) / p.n, j = (k * 7) % 5; cp3.copy(p.a).addScaledVector(p.d, f); cp3.y += 0.22; const o = (j - 2) * 0.26; if (Math.abs(p.d.x) > Math.abs(p.d.z)) cp3.z += o; else cp3.x += o; const q = 0.75 + (k % 4) * 0.14; cs3.set(q, q * 0.7, q); lumps.setMatrixAt(i, cm4.compose(cp3, rq[k % 16], cs3)); } lumps.instanceMatrix.needsUpdate = true; };
  layCoal(); lumps.computeBoundingSphere();

  /* ================= Kessel ================= */
  const KX = 13, KZ0 = -21, KZ1 = 5, KT = 146;
  const fires = [];
  {
    const wm = (rep) => { const m = new T.MeshStandardMaterial({ color: 0x9a8f86, map: tubes(rep), roughness: 0.6, metalness: 0.45, side: T.DoubleSide }); return m; };
    const wa = wm(14);
    span(-KX - 0.3, -KX, 24, KT, KZ0, KZ1, wa, 'kessel'); span(KX, KX + 0.3, 24, KT, KZ0, KZ1, wa, 'kessel');
    span(-KX - 0.3, KX + 0.3, 24, 131.9, KZ0 - 0.3, KZ0 - 0.02, wa, 'kessel');
    const front = M.shell(0xb9bdc1); front.map = tubes(14); add(edges(mesh(new T.BoxGeometry(2 * KX + 0.6, KT - 24, 0.3), front, 'kessel', { shell: true })), 0, (KT + 24) / 2, KZ1 + 0.17);
    span(-KX - 0.6, KX + 0.6, KT + 0.02, KT + 1, KZ0 - 0.6, KZ1 + 0.6, lag, 'kessel');
    // Aschetrichter und Nassentascher
    const hop = M.shell(0x9a8f86); hop.map = tubes(12); loft('y', [-12, 12, -9.2, -6.8, 9], [-KX - 0.3, KX + 0.3, KZ0 - 0.3, KZ1 + 0.3, 23.98], hop, 'kessel', true);
    span(-14.5, 14.5, 3.2, 6.8, -10.6, -5.4, paint(0x56606a), 'asche'); span(-14.2, 14.2, 6.82, 6.95, -10.3, -5.7, new T.MeshStandardMaterial({ color: 0x4a6f86, roughness: 0.15, metalness: 0.2 }), 'asche');
    { const l = []; for (const x of [-13, 0, 13]) for (const z of [-10, -6]) l.push([[x, 0.1, z], [x, 3.2, z], 0.3]); bars(l, dk, 'asche'); }
    // Bandagen (waagerechte Versteifungen) außen
    const bd = []; for (let y = 28; y < 144; y += 7.25) { bd.push([-KX - 0.75, y, -8, 0.85, 0.7, 27.4], [KX + 0.75, y, -8, 0.85, 0.7, 27.4]); if (y < 130) bd.push([0, y, KZ0 - 0.75, 2 * KX + 0.6, 0.7, 0.85]); }
    boxes(bd, dk, 'kessel');
    // Heizflächen: das Rauchgas steigt von unten nach oben und kühlt dabei ab
    [[91, 0xd8402a], [96.5, 0xe05a2a], [102, 0xe8742a], [107.5, 0xe8952a], [113, 0xd9b93a], [118.5, 0x8fb04a], [124, 0x4f8fc0]].forEach(([y, hex]) => {
      const m = new T.MeshStandardMaterial({ color: hex, map: tubes(1, 5, true), roughness: 0.55, metalness: 0.4 }); m.userData.keepColor = true;
      const l = []; for (let x = -11.6; x <= 11.7; x += 1.66) l.push([x, y + 1.8, -8, 0.42, 3.6, 24.4]); boxes(l, m, 'kessel');
      cylX(-12.4, 12.4, y + 1.8, KZ1 + 1.1, 0.42, dk, 'kessel', 14); // Sammler vor der Wand
    });
    // Traggerüst: vier Hauptstützen, Trägerrost, Tragstangen – der Kessel hängt und dehnt sich nach unten
    for (const x of [-27.6, 27.6]) for (const z of [-34.2, 18]) span(x - 1.6, x + 1.6, 0.1, 151, z - 1.6, z + 1.6, con, 'kessel');
    const gr = paint(0x35516e, { metalness: 0.4 });
    for (const z of [-34.2, 18]) span(-30, 30, 151, 156, z - 1, z + 1, gr, 'kessel'); for (let x = -24; x <= 24; x += 8) span(x - 0.6, x + 0.6, 151.3, 155.4, -33.2, 17, gr, 'kessel');
    const rd = []; for (let x = -8; x <= 8; x += 8) for (let z = -20; z <= 4; z += 4) rd.push([[x, KT + 1, z], [x, 151.3, z], 0.12]); bars(rd, steel, 'kessel');
    // Bühnen rund um den Kessel
    for (const y of [48, 90]) { const g = M.shell(0x7b858e); for (const [x0, x1, z0, z1] of [[-30.4, 30.4, 5.9, 8.2]]) { add(mesh(new T.BoxGeometry(x1 - x0, 0.25, z1 - z0), g, 'kessel', { shell: true }), 0, y, (z0 + z1) / 2); rail(x0, z1, x1, z1, y + 0.1, 'kessel'); } }
    // Feuerball: weiche Flammen, die sich in der Brennkammer im Kreis drehen
    for (let i = 0; i < 44; i++) { const m = new T.SpriteMaterial({ map: softTex, color: 0xff7a1c, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }); const s = new T.Sprite(m); s.renderOrder = 4; s.userData = { a: i * 2.4, r: 1.5 + (i % 7), y0: (i * 0.618) % 1, sp: 0.14 + (i % 5) * 0.02 }; G.add(s); fires.push(s); }
  }

  /* ---------- Mühlen: Rücksaugeschacht – Schlagradmühle – Staubleitung – Brenner ---------- */
  const wheels = [];
  {
    const sh = paint(0xb4a48f, { metalness: 0.35 }), du = paint(0x8f867b, { metalness: 0.4 }), mc = paint(0x2f6f86), mo = paint(0x4d5b68);
    const brn = paint(0x3c3f45), feet = [];
    for (const s of [-1, 1]) for (const z of MZ) {
      const X = (a, b) => (s < 0 ? [-b, -a] : [a, b]); const bx = (a, b, y0, y1, w, m) => { const [x0, x1] = X(a, b); return span(x0, x1, y0, y1, z - w, z + w, m, 'muehle'); };
      bx(KX + 1.25, 24.6, 78, 81, 1.5, sh); bx(21.6, 24.6, 9.4, 77.98, 1.5, sh);                   // Rücksaugeschacht für heißes Rauchgas
      const hs = M.shell(0x2f6f86); add(mesh(new T.CylinderGeometry(2.9, 2.9, 2.6, 40).rotateZ(Math.PI / 2), hs, 'muehle', { shell: true }), s * 23.1, 6.3, z); // Mühlengehäuse
      const wh = new T.Group(); wh.position.set(s * 23.1, 6.3, z); G.add(wh); wheels.push(wh);           // Schlagrad
      wh.add(mesh(new T.CylinderGeometry(1.7, 1.7, 0.3, 32).rotateZ(Math.PI / 2), dk, 'muehle'));
      for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, b = mesh(new T.BoxGeometry(1.7, 0.75, 0.28), steel, 'muehle'); b.position.set(0, Math.cos(a) * 2.1, Math.sin(a) * 2.1); b.rotation.x = a; wh.add(b); }
      { const [x0, x1] = X(24.45, 25.7); cylX(x0, x1, 6.3, z, 0.35, steel, 'muehle', 16); const [m0, m1] = X(25.7, 29.4); cylX(m0, m1, 6.3, z, 1.35, mo, 'muehle', 28); }
      bx(25.9, 29.2, 0.3, 4.9, 1.2, con); bx(21.9, 24.3, 0.3, 3.3, 1.6, con);
      bx(15.4, 21.75, 5.2, 7.2, 1, du); bx(15.4, 17.4, 7.22, 42, 1, du);                              // Staubleitung steigt zu den Brennern
      for (const y of [28, 34, 40]) { bx(KX + 1.3, 15.38, y - 0.8, y + 0.8, 0.8, du); bx(KX + 0.32, KX + 1.28, y - 1.1, y + 1.1, 1.1, brn); }
    }
  }

  /* ---------- Rauchgasweg: Kessel – Fallzug – Luftvorwärmer – Kühler – E-Filter – Gebläse – Wäsche ---------- */
  const luvos = [], fans = [];
  const duct = () => { const m = M.shell(0xaab1b8); m.roughness = 0.55; return m; };
  const ductS = duct(), ductL = duct();
  {
    const bxs = (x0, x1, y0, y1, z0, z1, part, m) => add(edges(mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, part, { shell: true })), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    bxs(-14, 14, 132, 145.6, -36.5, KZ0 - 0.4, 'kessel', ductS);
    const lm = M.steel(), am = paint(0x7aa6c8);
    for (const s of [-1, 1]) {
      const X = (a, b) => (s < 0 ? [-b, -a] : [a, b]); const [x0, x1] = X(4, 14);
      bxs(x0, x1, 40, 131.98, -36, -26, 'kessel', ductS);
      loft('y', [...X(4.6, 13.4), -35.4, -26.6, 32.5], [x0, x1, -36, -26, 39.98], ductL, 'luvo', true);
      // Drehluftvorwärmer: Rotor voller Heizbleche, eine Hälfte im Rauchgas, die andere in der Frischluft
      const hsg = M.shell(0x8d959d); add(mesh(new T.CylinderGeometry(5.9, 5.9, 3.4, 48, 1, true), hsg, 'luvo', { shell: true }), s * 9, 30.6, -31);
      const ro = new T.Group(); ro.position.set(s * 9, 30.6, -31); G.add(ro); luvos.push(ro);
      ro.add(mesh(new T.CylinderGeometry(0.7, 0.7, 3.6, 20), dk, 'luvo'));
      for (let k = 0; k < 18; k++) { const a = k / 18 * TAU, b = mesh(new T.BoxGeometry(5, 3, 0.1), lm, 'luvo'); b.position.set(Math.cos(a) * 3.2, 0, -Math.sin(a) * 3.2); b.rotation.y = a; ro.add(b); }
      for (const r of [2, 3.4, 4.8, 5.65]) ro.add(mesh(new T.CylinderGeometry(r, r, 3, 48, 1, true), lm, 'luvo'));
      loft('y', [x0, x1, -36, -26, 22.02], [...X(4.6, 13.4), -35.4, -26.6, 28.8], ductL, 'luvo', true);
      bxs(x0, x1, 10, 22, -36, -26, 'luvo', ductL); bxs(x0, x1, 10, 22, -46.4, -36.02, 'luvo', ductL);
      // Rauchgaskühler: Rohrbündel, das die Restwärme in den Wasserkreislauf zurückholt
      const km = new T.MeshStandardMaterial({ color: 0x5b93b8, map: tubes(5), roughness: 0.5, metalness: 0.5 }); km.userData.keepColor = true;
      boxes([-44, -42, -40].map((z) => [s * 9, 16, z, 9.4, 11.2, 1]), km, 'luvo');
      // Frischluftgebläse und Luftkanäle
      const [f0, f1] = X(17.4, 25); cylX(f0, f1, 5, -31, 2.2, paint(0x3c6f94), 'luvo'); { const [q0, q1] = X(16, 17.38); bxs(q0, q1, 3, 7, -33, -29, 'luvo', am); }
      span(s * 21 - 2.2, s * 21 + 2.2, 0.2, 2.7, -32.5, -29.5, con, 'luvo');
      const [l0, l1] = X(16, 19); bxs(l0, l1, 7.02, 27, -32.5, -29.5, 'luvo', am);                      // kalte Luft nach oben
      const [h0, h1] = X(15.6, 18.6); const ho = M.shell(0xc79a6a); bxs(h0, h1, 36, 39, -32.5, -19, 'luvo', ho); { const [e0, e1] = X(14.1, 15.58), [w0, w1] = X(13.35, 15.58); bxs(e0, e1, 36.4, 38.6, -32, -30, 'luvo', ho); bxs(w0, w1, 36.4, 38.6, -20.9, -19.1, 'luvo', ho); }
    }
    // Verteilkanäle vor dem Filter
    for (const s of [-1, 1]) { const [x0, x1] = s < 0 ? [-46, -4] : [4, 46]; bxs(x0, x1, 11, 21, -51, -46.42, 'efilter', ductL); }
  }
  /* ---------- Elektrofilter: zwei Filter mit je zwei Gaswegen ---------- */
  const EC = [-42, -15, 15, 42];
  {
    const cas = (hex, w, h) => { const m = M.shell(0xffffff); m.map = sheet(hex, w, h); return m; };
    for (const [x0, x1] of [[-56, -1.4], [1.4, 56]]) {
      const a = cas('#c3c8cc', 24, 24), b = cas('#c3c8cc', 54, 24), r = M.shell(0x8f969c);
      add(edges(mesh(new T.BoxGeometry(x1 - x0, 23, 24), [a, a, r, r, b, b], 'efilter', { shell: true })), (x0 + x1) / 2, 20.5, -70);
      const a2 = cas('#1f3a5c', 24, 9), b2 = cas('#1f3a5c', 54, 9);
      add(edges(mesh(new T.BoxGeometry(x1 - x0 - 1, 8.7, 23), [a2, a2, r, r, b2, b2], 'efilter', { shell: true })), (x0 + x1) / 2, 4.55, -70);
    }
    const plM = paint(0x9fa8b0, { metalness: 0.6 }), pl = [], hop = paint(0x7a838b), tm = paint(0x5d6872), tl = [], wire = [];
    for (const c0 of EC) {
      loft('z', [c0 - 12.4, c0 + 12.4, 10.4, 31, -57.98], [c0 - 4, c0 + 4, 12, 20, -51.02], ductL, 'efilter', true);
      loft('z', [c0 - 3.5, c0 + 3.5, 5.5, 12.5, -86], [c0 - 12.4, c0 + 12.4, 10.4, 31, -82.02], ductL, 'efilter', true);
      for (let f = 0; f < 4; f++) { const z = -79 + f * 6; for (let x = -11.7; x <= 11.8; x += 1.8) pl.push([c0 + x, 20.6, z, 0.12, 17.6, 4.6]); for (let x = -10.8; x <= 11; x += 1.8) for (const dz of [-1.4, 0, 1.4]) wire.push([[c0 + x, 12.4, z + dz], [c0 + x, 29.4, z + dz], 0.035]); tl.push([c0 - 6, 33, z, 2.6, 1.8, 2.2], [c0 + 6, 33, z, 2.6, 1.8, 2.2]); }
      for (const z of [-76, -64]) for (const x of [-6.2, 6.2]) loft('y', [c0 + x - 0.5, c0 + x + 0.5, z - 0.5, z + 0.5, 3], [c0 + x - 5.8, c0 + x + 5.8, z - 5.4, z + 5.4, 9.6], hop, 'efilter', false);
    }
    boxes(pl, plM, 'efilter'); boxes(tl, tm, 'efilter'); bars(wire, new T.MeshStandardMaterial({ color: 0xd8c27a, metalness: 0.7, roughness: 0.3 }), 'efilter', 4);
    rail(-56, -58.2, -1.8, -58.2, 32, 'efilter'); rail(1.8, -58.2, 56, -58.2, 32, 'efilter');
  }
  /* ---------- Saugzuggebläse ---------- */
  const FX = [5, 42];
  {
    const b1 = (x0, x1, y0, y1, z0, z1, part) => add(edges(mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), ductS, part, { shell: true })), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    b1(-45.5, 8.5, 5.5, 12.5, -90.5, -86.02, 'saugzug'); b1(11.5, 45.5, 5.5, 12.5, -90.5, -86.02, 'saugzug');
    hull(-45, 66, 2.6, 18, -118, -94, '#2c5a86', 'saugzug'); span(-45.4, 66.4, 0.2, 2.6, -118.4, -93.6, con, 'saugzug');
    const fm = paint(0x3f7aa8), bl = M.steel();
    for (const x of FX) {
      b1(x - 3.5, x + 3.5, 5.5, 12.5, -98, -90.52, 'saugzug');
      const cs = M.shell(0x3f7aa8); add(mesh(new T.CylinderGeometry(3.5, 3.5, 12, 48, 1, true).rotateX(Math.PI / 2), cs, 'saugzug', { shell: true }), x, 9, -104.1);
      for (const z of [-98.3, -110]) add(mesh(new T.TorusGeometry(3.55, 0.25, 10, 48), fm, 'saugzug'), x, 9, z);
      const ro = new T.Group(); ro.position.set(x, 9, -104); G.add(ro); fans.push(ro);
      ro.add(mesh(new T.CylinderGeometry(1.5, 1.5, 3.2, 32).rotateX(Math.PI / 2), dk, 'saugzug'));
      for (const dz of [-0.9, 0.9]) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, h = new T.Group(), b = mesh(new T.BoxGeometry(0.75, 1.7, 0.12), bl, 'saugzug'); b.position.y = 2.4; b.rotation.y = 0.7; h.add(b); h.position.z = dz; h.rotation.z = a; ro.add(h); }
      span(x - 2.4, x + 2.4, 2.6, 5.3, -107, -101, con, 'saugzug');
      b1(x - 3.5, x + 3.5, 5.5, 12.5, -119.9, -110.1, 'saugzug');
    }
    for (const x of [-34, -20, 18, 29, 56]) span(x - 2, x + 2, 18.02, 20.6, -110, -104, lag, 'saugzug'); // Lüftung auf dem Dach
  }
  /* ---------- Rauchgaswäsche (REA) ---------- */
  const AX = [10, 42], AZ = -172, AR = 8.5, PY = 55.5;
  const grp = paint(0xd9cfa0, { metalness: 0.05, roughness: 0.55 });
  const sprayM = new T.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  {
    hull(-10, 67, 18, 45, -198, -120.06, '#e6e9ea', 'rea'); hull(-10.05, 67.05, 0.2, 17.98, -198.05, -120.02, '#27548a', 'rea');
    const am = M.shell(0xb9c3cb), pi = paint(0x6d7a86), sl = paint(0xd6d3c4, { roughness: 0.3 });
    AX.forEach((x, i) => {
      add(mesh(new T.CylinderGeometry(AR, AR, 37, 56, 1, true), am, 'rea', { shell: true }), x, 19, AZ);
      add(mesh(new T.CylinderGeometry(4.5, AR, 5, 56, 1, true), am, 'rea', { shell: true }), x, 40.02, AZ);
      cyl(x, 0.6, 5, AZ, AR - 0.25, AR - 0.25, sl, 'rea', 48);                         // Sumpf mit Kalksteinsuspension
      const fx = FX[i]; add(edges(mesh(new T.BoxGeometry(7, 7, 43.6), ductS, 'rea', { shell: true })), fx, 9, -141.75);
      for (const y of [21, 24, 27, 30]) { const l = [[[x - 7.8, y, AZ], [x + 7.8, y, AZ], 0.28]]; for (let d = -6.5; d <= 6.6; d += 2.2) { const q = Math.sqrt(60 - d * d); l.push([[x + d, y, AZ - q], [x + d, y, AZ + q], 0.13]); } bars(l, pi, 'rea');
        const sn = []; for (let d = -5.4; d <= 5.5; d += 2.7) for (let e = -5.4; e <= 5.5; e += 2.7) if (d * d + e * e < 46) sn.push([d, e]);
        const im = new T.InstancedMesh(new T.ConeGeometry(1.3, 2.3, 14, 1, true), sprayM, sn.length), m4 = new T.Matrix4(); sn.forEach(([d, e], k) => im.setMatrixAt(k, m4.makeTranslation(x + d, y - 1.35, AZ + e))); im.renderOrder = 4; im.userData.fx = true; G.add(im); }
      const dm = []; for (let d = -6.6; d <= 6.7; d += 1.1) { const q = Math.sqrt(64 - d * d); dm.push([x + d, 34, AZ, 0.12, 1.4, 2 * q]); } boxes(dm, steel, 'rea'); // Tropfenabscheider
      // Reingasleitung über das Dach in den Kühlturm
      const zI = -264 - i * 6; tube([[x, 42.6, AZ], [x, PY, AZ], [x, PY, zI], [x, 68, zI]], 4.5, grp, 'rea', 32);
      for (const z of [-184, -195]) span(x - 3, x + 3, 45.04, PY - 4.2, z - 0.5, z + 0.5, tr, 'rea');
      for (const z of [-186, -196.5, -207]) add(mesh(new T.TorusGeometry(4.6, 0.2, 8, 48), paint(0xb8ae80), 'rea'), x, PY, z);
    });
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
  {
    const am = paint(0xb9bfc4);
    for (const z of [-94, -78]) { cyl(-70.7, 6, 30, z, 6, 6, am, 'asche', 48); cyl(-70.7, 30, 32, z, 6, 1.2, am, 'asche', 48); cyl(-70.7, 2.6, 5.98, z, 1.2, 6, am, 'asche', 48);
      const l = []; for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU; l.push([[-70.7 + Math.cos(a) * 5.4, 0, z + Math.sin(a) * 5.4], [-70.7 + Math.cos(a) * 5.4, 6.4, z + Math.sin(a) * 5.4], 0.3]); } bars(l, dk, 'asche'); }
    // Flugasche: Sammelleitung unter den Filtertrichtern, mit Druckluft ins Silo
    tube([[54, 1.9, -70], [-60, 1.9, -70], [-60, 34, -70], [-60, 34, -78], [-70.7, 34, -78], [-70.7, 31.8, -78]], 0.35, steel, 'asche', 10);
    tube([[-14.6, 2.2, -8], [-30.3, 2.2, -8], [-30.3, 2.2, -24], [-48, 2.2, -24], [-48, 2.2, -53.5], [-62.4, 2.2, -53.5], [-62.4, 2.2, -94]], 0.35, dk, 'asche', 10); // Nassasche zum zweiten Silo
  }

  /* ================= Maschinenhalle ================= */
  const SY = 16.4, FY = 14, MZc = 73, rotor = new T.Group(); rotor.position.set(0, SY, MZc); G.add(rotor);
  const LPX = [8.5, 19, 29.5];
  {
    const fl = paint(0x8f9498, { roughness: 0.8 });
    for (const q of [[-43.2, -20, 52.6, 94.5], [-19.98, 55.8, 52.6, 67.2], [-19.98, 55.8, 78.8, 94.5]]) span(q[0], q[1], FY - 0.45, FY, q[2], q[3], fl, 'haus');
    rail(-20, 67, 56, 67, FY, 'haus'); rail(-20, 79, 56, 79, FY, 'haus'); rail(-20.2, 67, -20.2, 79, FY, 'haus');
    // Hallenstützen, Kranbahn, Dachbinder, zwei Brückenkrane
    for (let x = -42; x <= 55; x += 9.7) span(x - 0.45, x + 0.45, 0.2, 26.6, 53.15, 54.05, con, 'haus');
    const front = M.shell(0x9aa0a4); for (let x = -42; x <= 55; x += 9.7) add(mesh(new T.BoxGeometry(0.9, 26.4, 0.9), front, 'haus', { shell: true }), x, 13.4, 93.4); // Südreihe durchsichtig, sie steht im Blick
    const bl = paint(0x2b5f9e), rdM = paint(0xb8281f), tb = [];
    span(-43, 55.6, 26.7, 27.6, 53.35, 54.25, bl, 'haus'); add(mesh(new T.BoxGeometry(98.6, 0.9, 0.9), M.shell(0x2b5f9e), 'haus', { shell: true }), 6.3, 27.15, 93.2);
    for (let x = -42; x <= 55; x += 9.7) { tb.push([[x, 31.4, 53.2], [x, 31.4, 88], 0.16], [[x, 34.6, 53.2], [x, 34.6, 88], 0.16]); for (let z = 53.2; z < 87; z += 5.8) tb.push([[x, 31.4, z], [x, 34.6, z + 2.9], 0.1], [[x, 34.6, z + 2.9], [x, 31.4, z + 5.8], 0.1]); } bars(tb, dk, 'haus');
    for (const x of [-32, 44]) { for (const d of [-1.6, 1.6]) span(x + d - 0.45, x + d + 0.45, 27.62, 29.6, 53.4, 93.6, rdM, 'haus'); span(x - 2, x + 2, 29.62, 30.9, 70, 75, dk, 'haus'); bars([[[x, 24, 72.5], [x, 29.6, 72.5], 0.06]], steel, 'haus'); span(x - 0.5, x + 0.5, 22.8, 24, 72, 73, rdM, 'haus'); }
    // Turbinentisch: Stützen und Längsträger, getrennt vom Hallenboden
    for (const z of [MZc - 5, MZc + 5]) span(-19.4, 54, 11.6, 13.9, z - 0.55, z + 0.55, con, 'haus');
    const PX = [-18.6, -9.2, 2.6, 13.75, 24.25, 35.1, 49.6, 53.2], cl = [], br = [];
    for (const x of PX) { cl.push([x, 5.9, MZc - 5, 0.9, 11.4, 1.1], [x, 5.9, MZc + 5, 0.9, 11.4, 1.1]); br.push([x, 14.75, MZc, 0.8, 1.7, 2.6]); span(x - 0.42, x + 0.42, 11.6, 13.88, MZc - 4.44, MZc + 4.44, con, 'haus'); }
    boxes(cl, con, 'haus'); boxes(br, dk, 'haus');
  }
  // Halbschalen: hintere Hälfte fest, vordere als Röntgenhülle, damit man Läufer und Schaufeln sieht
  const halfShell = (x0, x1, r0, r1, mat, hex, part, top) => {
    const L = x1 - x0, mk = (a, b, m, opt) => add(mesh(new T.CylinderGeometry(r1, r0, L, 40, 1, true, a, b).rotateZ(-Math.PI / 2), m, part, opt), (x0 + x1) / 2, SY, MZc);
    const s = M.shell(hex); if (top) { mk(Math.PI, Math.PI / 2, mat); mk(Math.PI * 1.5, Math.PI / 2, s, { shell: true }); } else { mk(Math.PI / 2, Math.PI, mat); mk(-Math.PI / 2, Math.PI, s, { shell: true }); }
  };
  const endCap = (x, r, mat, part, top) => add(mesh(new T.CircleGeometry(r, 40, top ? 0 : Math.PI / 2, top ? Math.PI / 2 : Math.PI).rotateY(Math.PI / 2), mat, part), x, SY, MZc);
  const bladeM = M.steel(); const lagD = paint(0xd2d6da, { metalness: 0.55, roughness: 0.36, side: T.DoubleSide });
  const rows = (xs, hub, tip, part, n, w, tw) => { // Laufschaufelkränze am Läufer
    const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bladeM, xs.length * n), m4 = new T.Matrix4(), q = new T.Quaternion(), qa = new T.Quaternion(), qt = new T.Quaternion(); let i = 0;
    for (const x of xs) { const h = hub(x), t = tip(x); for (let k = 0; k < n; k++) { const a = k / n * TAU; qa.setFromAxisAngle(V3(1, 0, 0), a); qt.setFromAxisAngle(V3(0, 1, 0), tw); q.copy(qa).multiply(qt); const r = (h + t) / 2; im.setMatrixAt(i++, m4.compose(V3(x, Math.cos(a) * r, Math.sin(a) * r), q, V3(w, t - h, 0.06))); } }
    im.computeBoundingSphere(); rotor.add(reg(im, part));
  };
  const rcyl = (x0, x1, r0, r1, mat, part) => rotor.add(at(mesh(new T.CylinderGeometry(r1, r0, x1 - x0, 40).rotateZ(-Math.PI / 2), mat, part), (x0 + x1) / 2, 0, 0));
  {
    const cast = M.cast();
    rcyl(-19.6, 53.6, 0.38, 0.38, steel, 'hdmd');
    // Hochdruck: einflutig, dicke Wände, kurze Schaufeln
    halfShell(-17.4, -10.6, 1.65, 1.65, lagD, 0xd2d6da, 'hdmd'); for (const x of [-17.4, -10.6]) endCap(x, 1.65, lagD, 'hdmd');
    rcyl(-16.9, -11.1, 0.62, 0.72, cast, 'hdmd'); { const xs = []; for (let x = -13.4; x > -16.8; x -= 0.26) xs.push(x); rows(xs, () => 0.68, (x) => 0.86 + (-13.4 - x) * 0.05, 'hdmd', 44, 0.1, 0.5); }
    // Mitteldruck: zweiflutig, Dampf tritt in der Mitte ein
    halfShell(-8, 1.4, 2.15, 2.15, lagD, 0xd2d6da, 'hdmd'); for (const x of [-8, 1.4]) endCap(x, 2.15, lagD, 'hdmd');
    rcyl(-7.4, 0.8, 0.8, 0.8, cast, 'hdmd'); { const xs = []; for (let k = 0; k < 9; k++) { xs.push(-3.3 - 0.75 - k * 0.38, -3.3 + 0.75 + k * 0.38); } rows(xs, () => 0.8, (x) => 1.0 + (Math.abs(x + 3.3) - 0.75) * 0.2, 'hdmd', 48, 0.14, 0.5); }
    for (const x of [-16, -12, -6.5, 0]) span(x - 0.35, x + 0.35, FY - 0.1, SY - (x < -9 ? 1.62 : 2.12) + 0.35, MZc - 1.5, MZc + 1.5, dk, 'hdmd');
    // Niederdruck: drei zweiflutige Teilturbinen unter gelben Hauben, Schaufeln werden nach außen immer länger
    for (const c0 of LPX) {
      halfShell(c0 - 4.4, c0 + 4.4, 4.3, 4.3, yel, 0xf0b81a, 'nd', true); for (const s of [-1, 1]) endCap(c0 + s * 4.4, 4.3, yel, 'nd', true);
      const ex = M.shell(0xc7a43a); add(mesh(new T.BoxGeometry(8.8, 5.2, 8.6), [ex, ex, ex, ex, ex, ex], 'nd', { shell: true }), c0, SY - 2.62, MZc);
      rcyl(c0 - 3.4, c0 + 3.4, 1.0, 1.0, cast, 'nd');
      const xs = [0.7, 1.05, 1.42, 1.82, 2.27, 2.8]; rows([...xs.map((d) => c0 - d), ...xs.map((d) => c0 + d)], () => 1.0, (x) => { const d = Math.abs(x - c0); return 1.28 + 1.03 * Math.pow((d - 0.7) / 2.1, 1.6); }, 'nd', 42, 0.2, 0.6);
    }
  }
  /* ---------- Generator und Erreger ---------- */
  {
    halfShell(37, 48.6, 2.5, 2.5, yel, 0xf0b81a, 'generator'); for (const x of [37, 48.6]) endCap(x, 2.5, yel, 'generator');
    const mg = paint(0xc0186a); for (const x of [38.6]) add(mesh(new T.CylinderGeometry(2.53, 2.53, 0.6, 48, 1, true, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2), mg, 'generator'), x, SY, MZc);
    const core = paint(0x5a6068, { side: T.DoubleSide, metalness: 0.6 }), cu = M.copper();
    add(mesh(new T.CylinderGeometry(2.2, 2.2, 8, 48, 1, true, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2), core, 'generator'), 42.8, SY, MZc);
    const st = []; for (let k = 0; k < 25; k++) { const a = Math.PI * k / 24, y = SY + Math.cos(a) * 1.45, z = MZc - Math.sin(a) * 1.45; st.push([[38, y, z], [47.6, y, z], 0.09]); }
    bars(st, cu, 'generator', 8);
    rcyl(38.4, 47.2, 0.95, 0.95, M.cast(), 'generator'); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, b = mesh(new T.BoxGeometry(8.8, 0.12, 0.2), cu, 'generator'); b.position.set(42.8, Math.cos(a) * 0.98, Math.sin(a) * 0.98); b.rotation.x = a; rotor.add(b); }
    span(37.6, 48, FY - 0.1, SY - 2.3, MZc - 1.8, MZc + 1.8, dk, 'generator');
    span(50.6, 52.4, SY - 1.6, SY + 1.7, MZc - 1.5, MZc + 1.5, yel, 'generator', 0.2);
  }
  /* ---------- Kondensatoren und Kühlwasser ---------- */
  const KWc = [[33.9, 2.6, 84.6], [81, 2.6, 84.6], [81, 2.6, -232]], KWw = [[33.9, 2.6, 61.4], [76, 2.6, 61.4], [76, 2.6, -277], [26, 2.6, -277]];
  {
    const cb = M.shell(0x6d7f8c), tbS = paint(0xb87f4a, { metalness: 0.7, roughness: 0.35 }), tEnd = new T.MeshStandardMaterial({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#2b3036'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c99a6a'; for (let y = 4; y < 64; y += 8) for (let x = 4; x < 64; x += 8) { g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); } }, 4, 5), metalness: 0.5, roughness: 0.4 });
    const wk = paint(0x3f5f78), pipe = paint(0x3a6a9e);
    for (const c0 of LPX) {
      loft('y', [c0 - 4.2, c0 + 4.2, MZc - 6.4, MZc + 6.4, 8.4], [c0 - 4.4, c0 + 4.4, MZc - 4.3, MZc + 4.3, 11.1], cb, 'kondensator', true);
      add(edges(mesh(new T.BoxGeometry(8.4, 7.6, 12.8), cb, 'kondensator', { shell: true })), c0, 4.58, MZc);
      for (const d of [-2.05, 2.05]) add(mesh(new T.BoxGeometry(3.3, 5.4, 12.4), [tbS, tbS, tbS, tbS, tEnd, tEnd], 'kondensator'), c0 + d, 5, MZc);
      for (const s of [-1, 1]) { span(c0 - 4, c0 + 4, 1, 8, MZc + (s < 0 ? -8.2 : 6.45), MZc + (s < 0 ? -6.45 : 8.2), wk, 'kondensator', 0.3); cylZ(c0, 2.6, s < 0 ? 62.98 : 81.22, s < 0 ? 64.8 : 83, 1, pipe, 'kondensator', 24); }
    }
    for (const z of [61.4, 84.6]) cylX(4.6, 34, 2.6, z, 1.6, pipe, 'kondensator', 28);
    tube(KWc, 1.6, pipe, 'kondensator', 24); tube(KWw, 1.6, pipe, 'kondensator', 24);
    const l = []; for (let z = 50; z > -220; z -= 12) l.push([76, 0.55, z, 2.4, 0.9, 1], [81, 0.55, z, 2.4, 0.9, 1]); boxes(l, con, 'kondensator');
  }
  /* ---------- Schwerbau: Speisewasser ---------- */
  {
    for (const y of [14, 29, 43]) { const g = M.shell(0x8f9498); add(mesh(new T.BoxGeometry(94, 0.4, 18.2), g, 'haus', { shell: true }), 2.5, y, 42.6); }
    const he = paint(0xc4cacf, { metalness: 0.5 }), hp = paint(0xb9c2c9, { metalness: 0.5 }), pu = paint(0x2f6f9c);
    const tank = (x0, x1, y, z, r, m) => { cylX(x0, x1, y, z, r, m, 'speise', 36); for (const [x, s] of [[x0, -1], [x1, 1]]) { const h = mesh(new T.SphereGeometry(r, 32, 12, 0, TAU, 0, Math.PI / 2).scale(1, 0.45, 1).rotateZ(-s * Math.PI / 2), m, 'speise'); add(h, x, y, z); } };
    tank(-20, 18, 46.8, 42.5, 2.4, he); tank(-10, 8, 51, 42.5, 1.3, he); bars([[[-6, 49, 42.5], [-6, 50, 42.5], 0.5], [[4, 49, 42.5], [4, 50, 42.5], 0.5]], he, 'speise', 14); // Speisewasserbehälter mit Entgaser
    for (const x of [-14, 0, 13]) span(x - 0.5, x + 0.5, 43.2, 44.7, 40.8, 44.2, dk, 'speise');
    for (const x of [-34, -24, 14, 24, 34, 43]) { const z = 47.2; tank(x - 3.4, x + 3.4, 31.3, z, 1.2, he); for (const d of [-2, 2]) span(x + d - 0.3, x + d + 0.3, 29.2, 30.4, z - 0.9, z + 0.9, dk, 'speise'); } // ND-Vorwärmer
    for (const x of [20, 27, 34]) { cyl(x, 16.4, 25, 39, 1.5, 1.5, hp, 'speise'); add(mesh(new T.SphereGeometry(1.5, 32, 12, 0, TAU, 0, Math.PI / 2), hp, 'speise'), x, 25, 39); cyl(x, 14.2, 16.4, 39, 1.1, 1.1, dk, 'speise'); } // HD-Vorwärmer
    span(-32, -14, 14.2, 15.3, 39, 44, con, 'speise'); cylX(-30.6, -25.4, 17, 41.5, 1.5, lag, 'speise'); cylX(-25.4, -23.6, 17, 41.5, 0.3, steel, 'speise', 12); cylX(-23.6, -16.4, 17, 41.5, 1.1, pu, 'speise'); // Turbine und Speisepumpe
    const wp = paint(0x3f7fb5);
    tube([[-20, 44.6, 42.5], [-20, 18.1, 42.5]], 0.5, wp, 'speise');                                    // vom Behälter zur Pumpe
    tube([[-17.4, 17, 40.4], [-17.4, 17, 36.6], [16.4, 17, 36.6], [16.4, 17, 39], [18.5, 17, 39]], 0.42, wp, 'speise'); for (const x of [20, 27]) cylX(x + 1.5, x + 5.5, 20, 39, 0.4, wp, 'speise', 14);
  }
  /* ---------- Dampf- und Speisewasserleitungen: senkrecht vor dem Kessel, dann gerade in die Halle ---------- */
  const PZ = 10.6, HY = 24;
  const pHD = [[-14, 110, KZ1 + 1.6], [-14, 110, PZ], [-14, HY, PZ], [-14, HY, MZc], [-14, SY + 1.7, MZc]];
  const pKZ = [[-11.4, SY + 1.7, MZc], [-11.4, HY, MZc], [-11.4, HY, PZ], [-11.4, 98.3, PZ], [-11.4, 98.3, KZ1 + 1.6]];
  const pHZ = [[-3.3, 104, KZ1 + 1.6], [-3.3, 104, PZ], [-3.3, HY, PZ], [-3.3, HY, MZc], [-3.3, SY + 2.2, MZc]];
  const pSW = [[35.5, 20, 39], [37.4, 20, 39], [37.4, 26.6, 39], [37.4, 26.6, 34.6], [9, 26.6, 34.6], [9, 26.6, PZ], [9, 125.8, PZ], [9, 125.8, KZ1 + 1.6]];
  {
    const hot = paint(0xc8b49a, { metalness: 0.4 });
    tube(pHD, 0.55, hot, 'hdmd'); tube(pKZ, 0.7, lag, 'hdmd'); tube(pHZ, 0.8, hot, 'hdmd'); tube(pSW, 0.45, paint(0x3f7fb5), 'speise');
    // Überströmleitung: silberner Bogen vom Mitteldruckteil zu den drei Niederdruckteilen
    tube([[0.4, SY + 2.1, MZc], [0.4, 22.6, MZc], [LPX[2], 22.6, MZc], [LPX[2], SY + 4.32, MZc]], 0.95, lag, 'nd', 24);
    for (const x of LPX.slice(0, 2)) cyl(x, SY + 4.25, 21.75, MZc, 0.8, 0.8, lag, 'nd', 24);
  }

  /* ================= Transformatoren und Netz ================= */
  const TR = [7, 51.5], BZ = 101.6, py = (i) => 6.4 + i * 1.7;
  const phases = [[], [], []], wires = [[], [], []];
  {
    const tl = paint(teal, { metalness: 0.35 }), tm = paint(0x4f5a63), po = new T.MeshStandardMaterial({ color: 0x8a4a36, roughness: 0.3 });
    for (let i = 0; i < 3; i++) { // drei gekapselte Generatorableitungen, je Phase eine Ebene übereinander, dadurch kreuzt sich nichts
      const y = py(i), x = 41.6 + i * 1.5;
      tube([[x, 11.4, MZc], [x, y, MZc], [x, y, BZ]], 0.55, tl, 'generator', 18);
      tube([[TR[0], y, 124], [TR[0], y, BZ], [TR[1], y, BZ], [TR[1], y, 124]], 0.55, tl, 'trafo', 18);
      phases[i].push([[x, 11.4, MZc], [x, y, MZc], [x, y, BZ], [TR[0], y, BZ], [TR[0], y, 124]], [[x, y, BZ - 1], [x, y, BZ], [TR[1], y, BZ], [TR[1], y, 124]]);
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
    // Zwei Eigenbedarfstransformatoren
    for (const x of [24, 34]) { span(x - 3.6, x + 3.6, 0.13, 0.5, 104.4, 112, con, 'trafo'); span(x - 2.6, x + 2.6, 0.5, 4.2, 106, 110, tm, 'trafo', 0.1); const ra = []; for (let k = 0; k < 7; k++) ra.push([x - 2.4 + k * 0.8, 2.4, 110.8, 0.1, 3, 1.4]); boxes(ra, tm, 'trafo'); cylX(x - 1.6, x + 1.6, 5.3, 109, 0.4, tm, 'trafo', 18);
      for (let i = 0; i < 3; i++) tube([[x - 1.4 + i * 1.4, py(i), BZ + 0.6], [x - 1.4 + i * 1.4, py(i), 106.6], [x - 1.4 + i * 1.4, 4.1, 106.6]], 0.22, tl, 'trafo', 10); }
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

  /* ---------- Fließstreifen: Schlauch knapp außerhalb des Rohrs, mit denselben Bögen (rb = Rohrradius) ---------- */
  const flow = (pts, r, color, rep, rb) => {
    const u = { uPh: { value: 0 }, uA: { value: 0 }, uR: { value: rep }, uC: { value: new T.Color(color) } };
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u,
      vertexShader: 'varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uPh, uA, uR; uniform vec3 uC; varying float vU; void main(){ float f = fract(vU * uR - uPh); float a = smoothstep(0., .3, f) * (1. - smoothstep(.3, .62, f)); gl_FragColor = vec4(uC * a * uA, 1.); }' });
    const t = new T.Mesh(new T.TubeGeometry(pipeCurve(pts, rb), Math.max(24, pts.length * 28), r, r > 0.8 ? 20 : 10), m); t.renderOrder = 4; t.userData.fx = true; G.add(t); return u;
  };
  const F = [], fl = (k, pts, r, color, rep, o = {}) => { const u = flow(pts, r, color, rep, o.rb || r / 1.12); F.push({ u, k, sp: o.sp || 1, a: o.a || 1, ph: o.ph }); };
  for (const s of [-1, 1]) {
    fl('gas', [[s * 9, 138.8, -12], [s * 9, 138.8, -31], [s * 9, 16, -31]], 1.7, 0xff8a3a, 7);
    fl('gas', [[s * 9, 16, -31], [s * 9, 16, -48.6], [s * 42, 16, -48.6], [s * 42, 19, -58]], 1.5, 0xffb070, 5);
    fl('gas', [[s * 15, 16, -48.6], [s * 15, 19, -58], [s * 15, 19, -82], [s * 15, 9, -88]], 1.4, 0xd9c0a0, 3); fl('gas', [[s * 42, 19, -58], [s * 42, 19, -82], [s * 42, 9, -88]], 1.4, 0xd9c0a0, 3);
    fl('luft', [[s * 17.5, 7, -31], [s * 17.5, 26.5, -31], [s * 12, 29, -29], [s * 12, 37.5, -31], [s * 17.1, 37.5, -31], [s * 17.1, 37.5, -20]], 0.8, 0x7ec8ff, 4);
    for (const z of [MZ[0], MZ[2]]) fl('gas', [[s * 14.3, 79.5, z], [s * 23.1, 79.5, z], [s * 23.1, 10, z]], 1.62, 0xff8a3a, 5, { a: 0.35 });
  }
  FX.forEach((x, i) => { fl('gas', [[i ? 15 : -42, 9, -88.2], [x, 9, -88.2], [x, 9, -119], [x, 9, -163]], 1.7, 0xd9d0c4, 7, { a: 0.7 });
    fl('gas', [[AX[i], 13, AZ], [AX[i], 40, AZ]], 2.4, 0xbfe0ff, 3); fl('gas', [[AX[i], 45.6, AZ], [AX[i], PY, AZ], [AX[i], PY, -262]], 4.66, 0xffffff, 6, { a: 0.5 }); });
  fl('dampf', pHD, 0.66, 0xffffff, 12, { a: 0.7 }); fl('dampf', pKZ, 0.82, 0x9fc4ff, 11); fl('dampf', pHZ, 0.93, 0xffc79a, 11); fl('wasser', pSW, 0.56, 0x56b4ff, 14);
  fl('dampf', [[0.4, SY + 2.3, MZc], [0.4, 22.6, MZc], [LPX[2], 22.6, MZc], [LPX[2], SY + 4.6, MZc]], 1.08, 0xffffff, 5, { a: 0.6 });
  fl('kw', [...KWc].reverse(), 1.72, 0x56b4ff, 16); fl('kw', KWw, 1.72, 0xff9a6a, 18);
  phases.forEach((ps, i) => ps.forEach((p) => fl('strom', p, 0.68, [0xff6a5a, 0xffe08a, 0x8ac6ff][i], 4, { ph: i })));
  wires.forEach((ps, i) => ps.forEach((p) => fl('strom', p, 0.42, [0xff6a5a, 0xffe08a, 0x8ac6ff][i], 6, { ph: i })));

  /* ---------- Flugsicherungsfeuer ---------- */
  {
    const rm = M.lamp(); NIGHT.red.push(rm); const p = [[-34, 173, 20], [34, 173, 20], [-30, 163, -37], [30, 163, -37]];
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; p.push([TX + Math.cos(a) * (rT(KH) + 0.4), KH + 1.6, TZ + Math.sin(a) * (rT(KH) + 0.4)]); if (k % 2) p.push([TX + Math.cos(a) * (rT(105) + 0.7), 105, TZ + Math.sin(a) * (rT(105) + 0.7)]); }
    for (const q of p) { const m = add(new T.Mesh(new T.SphereGeometry(0.75, 14, 10), rm), ...q); m.userData.lamp = true; const s = new T.Sprite(new T.SpriteMaterial({ map: softTex, color: 0xff2a1a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); s.scale.setScalar(9); s.visible = false; at(s, ...q); G.add(s); NIGHT.red.push(s); }
  }

  /* ---------- Zustand und Animation ---------- */
  let st = { on: false, l: 0 }, k = 0, w = 0, clock = 0;
  const local = V3(0, 0, 0), q0 = V3(0, 0, 0);
  const dist = (p, b) => Math.hypot(Math.max(b[0] - p.x, 0, p.x - b[1]), Math.max(b[2] - p.y, 0, p.y - b[3]), Math.max(b[4] - p.z, 0, p.z - b[5]));
  const v = (c0, dir, d) => ({ c: () => W(...c0), dir, d });
  return {
    HOME: { t: W(8, 74, -84), p: W(-520, 250, 480) }, maxDist: 1300, shadowMax: 300, near: 1.2,
    VIEW: {
      haus: v([0, 62, 30], [-0.75, 0.35, 1], 390), bekohlung: v([-40, 52, -110], [-1, 0.42, 0.35], 300), muehle: v([20, 24, -7], [1, 0.12, 0.35], 92), kessel: v([0, 78, -8], [0.3, 0.12, 1], 285),
      luvo: v([0, 23, -37], [0.5, 0.5, -1], 84), efilter: v([14, 19, -70], [1, 0.62, -0.5], 135), saugzug: v([23, 9, -104], [0.55, 0.95, -0.45], 100), rea: v([26, 28, -168], [1, 0.4, 0.55], 175),
      kuehlturm: v([TX, 92, TZ], [0.95, 0.22, 0.75], 500), asche: v([-68, 16, -84], [-1, 0.4, -0.55], 88), hdmd: v([-8, SY + 1, MZc], [-0.15, 0.42, 1], 34), nd: v([18.5, SY + 1, MZc], [0.1, 0.42, 1], 42),
      kondensator: v([19, 7, MZc], [0.3, 0.28, 1], 50), speise: v([0, 32, 42], [-0.4, 0.32, 1], 100), generator: v([44, SY, MZc], [0.3, 0.4, 1], 30), trafo: v([29, 6, 118], [0.5, 0.45, 1], 88), netz: v([29, 22, 165], [1, 0.3, 0.35], 135),
    },
    anchor: {
      haus: W(-34, 178, 20), bekohlung: W(-52, 60, -110), muehle: W(23.1, 9.6, 1.75), kessel: W(0, 62, -8), luvo: W(9, 33, -31), efilter: W(-28, 34, -70), saugzug: W(42, 21, -104), rea: W(42, 60.6, -180),
      kuehlturm: W(TX, KH + 5, TZ), asche: W(-70.7, 34, -94), hdmd: W(-8.9, SY + 2.6, MZc), nd: W(19, SY + 5, MZc), kondensator: W(19, 5, 81.4), speise: W(0, 52.6, 42.5), generator: W(43, SY + 3, MZc), trafo: W(7, 12.5, 129), netz: W(29, 57, 192),
    },
    DOTR: { muehle: 330, luvo: 330, hdmd: 260, nd: 260, kondensator: 260, generator: 260, speise: 330, saugzug: 330, asche: 380, kessel: 420 },
    set(b) { st = b; },
    night(n) {
      for (const g of NIGHT.glow) { g.visible = n > 0.01; g.material.opacity = 0.85 * n * g.userData.k; }
      for (const m of NIGHT.lamps) m.emissiveIntensity = 3.5 * n;
      for (const r of NIGHT.red) if (r.isSprite) { r.visible = n > 0.01; r.material.opacity = 0.8 * n; } else r.emissiveIntensity = 0.4 + 3 * n;
      for (const s of plume) s.material.color.setRGB(0.93 - 0.79 * n, 0.95 - 0.8 * n, 0.97 - 0.79 * n);
    },
    xray(camera, sel, INNER) {
      if (sel) return INNER.has(sel) ? 1 : 0;
      local.set(camera.position.x - OX, camera.position.y, camera.position.z - OZ);
      return dist(local, [-45, 45, 0, 162, -45, 33]) < 45 || dist(local, [-45, 56, 0, 57, 33, 95]) < 30 || dist(local, [-56, 66, 0, 45, -198, -58]) < 25 ? 1 : 0;
    },
    tick(dt) {
      const tgt = st.on ? st.l / 100 : 0; k += (tgt - k) * Math.min(1, dt * 2); w += ((st.on ? 2.4 : 0) - w) * Math.min(1, dt * 1.5); // Läufer stark verlangsamt, in echt 50 Umdrehungen pro Sekunde
      if (MOTION) clock += dt;
      if (MOTION) {
        rotor.rotation.x -= w * dt; for (const f of fans) f.rotation.z += w * 1.2 * dt; for (const f of luvos) f.rotation.y += w * 0.08 * dt; wheels.forEach((f, i) => { f.rotation.x += (i === 7 ? 0 : w * 1.3) * dt; });
        if (k > 0.01) { coalPh = (coalPh + dt * 3.2 * k) % 1e4; layCoal(); }
        const p = drops.p.geometry.attributes.position; for (let i = 0; i < drops.n; i++) { let y = p.getY(i) - dt * 7; if (y < 1) y += 9; p.setY(i, y); } p.needsUpdate = true;
      }
      drops.m.opacity = 0.7 * Math.min(1, k * 2); sprayM.opacity = (0.10 + 0.03 * Math.sin(clock * 9)) * Math.min(1, k * 2);
      for (const { u, sp, a, ph } of F) { if (MOTION) u.uPh.value += dt * (0.3 + 0.7 * k) * sp; let i = Math.min(1, k * 1.5) * a; if (ph !== undefined && MOTION) i *= 0.55 + 0.45 * Math.sin(clock * 4 - ph * TAU / 3); u.uA.value = i; }
      for (const s of fires) { const d = s.userData, f = (d.y0 + clock * d.sp) % 1, a = d.a + clock * 1.5, r = d.r * (1 - 0.35 * f); s.position.set(Math.cos(a) * r, 25 + f * 52, -8 + Math.sin(a) * r); s.scale.setScalar(7 + 6 * Math.sin(f * Math.PI)); s.material.opacity = 0.34 * Math.sin(f * Math.PI) * Math.min(1, k * 1.6); s.material.color.setRGB(1, 0.62 - 0.36 * f, 0.22 - 0.16 * f); }
      const pl = Math.min(1, k * 1.35);
      for (const s of plume) { const d = s.userData, f = (d.f + clock * 0.021) % 1, y = 120 + f * 230, o = Math.max(0, y - KH), sp = 1 + o / 150; q0.set(TX + Math.cos(d.a) * d.r * (y < KH ? 0.7 : sp) + o * o * 0.0034, y, TZ + Math.sin(d.a) * d.r * (y < KH ? 0.7 : sp)); s.position.copy(q0); s.scale.setScalar(44 + o * 0.62); s.material.opacity = 0.34 * pl * Math.min(1, f * 6) * Math.pow(1 - f, 1.1); }
     
    },
  };
}
