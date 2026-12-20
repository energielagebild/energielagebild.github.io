/* Energie-Lagebild – 3D-Wärmelandschaft
 * Zeigt die letzten 14 Tage × 24 Stunden als Gelände im Wärmebild-Stil:
 * Höhe und Farbe = Ökostrom-Anteil an der Last oder Börsenstrompreis.
 * Quelle der Daten: data/heat_ee.json und data/heat_preis.json (stündlich per GitHub Action).
 * Gebaut mit `npm run build` zu assets/thermal.js.
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, PlaneGeometry, ShaderMaterial, Mesh, BufferAttribute,
  BufferGeometry, LineSegments, LineBasicMaterial, Vector3, Vector2, Raycaster, DataTexture,
  RGBAFormat, LinearFilter, ClampToEdgeWrapping, SRGBColorSpace,
} from 'three';

const root = document.getElementById('thermal');
if (root) start().catch((e) => { console.info('3D-Ansicht nicht verfügbar:', e); root.classList.add('no-gl'); });

/* Wärmebild-Skala: kalt (Indigo) → heiß (Rot). Muss zu --heat in style.css passen. */
const PAL = ['#140b3c', '#2d24a8', '#1f7cf0', '#1fd2d0', '#57e36b', '#f2ea32', '#ff7a1a', '#ef1f2f'];
const DAYS = 14, HOURS = 24, SUB = 4;
const W = 10, D = 6.4, H = 2.0;
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

const motionOK = () => matchMedia('(prefers-reduced-motion: no-preference)').matches && !document.documentElement.classList.contains('still');
const nf = (v, d = 0) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const $ = (id) => document.getElementById(id);

async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
  return r.json();
}

/* Raster aus den Stundenwerten: Lücken füllen, Gültigkeit merken. */
function grid(js) {
  const rows = (js && js.rows || []).slice(-DAYS);
  while (rows.length < DAYS) rows.unshift({ datum: null, h: [] });
  const val = [], ok = [];
  rows.forEach((r, d) => {
    const v = [], o = [];
    for (let h = 0; h < HOURS; h++) { const x = r.h ? r.h[h] : null; o.push(x != null ? 1 : 0); v.push(x != null ? +x : null); }
    val.push(v); ok.push(o);
  });
  // Lücken: nächster Wert in der Zeile, sonst Vortag, sonst 0
  for (let d = 0; d < DAYS; d++) for (let h = 0; h < HOURS; h++) if (val[d][h] == null) {
    let k = 1, f = null;
    while (f == null && k < HOURS) { f = val[d][h - k] ?? val[d][h + k] ?? null; k++; }
    val[d][h] = f ?? (d ? val[d - 1][h] : 0) ?? 0;
  }
  return { rows, val, ok };
}

function norm(g, kind) {
  const all = []; g.val.forEach((r, d) => r.forEach((v, h) => { if (g.ok[d][h]) all.push(v); }));
  all.sort((a, b) => a - b);
  let lo = 0, hi = 100;
  if (kind === 'preis' && all.length) { lo = all[Math.floor(all.length * 0.02)]; hi = all[Math.ceil(all.length * 0.98) - 1]; if (hi - lo < 1) hi = lo + 1; }
  return { lo, hi, n: (v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo))) };
}

/* Catmull-Rom über das Raster, damit das Gelände weich wird. */
function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
function sample(a, x, y) {
  const at = (yy, xx) => a[Math.max(0, Math.min(DAYS - 1, yy))][Math.max(0, Math.min(HOURS - 1, xx))];
  const x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
  const r = [];
  for (let j = -1; j <= 2; j++) r.push(cr(at(y0 + j, x0 - 1), at(y0 + j, x0), at(y0 + j, x0 + 1), at(y0 + j, x0 + 2), tx));
  return cr(r[0], r[1], r[2], r[3], ty);
}

function paletteTexture() {
  const n = 256, data = new Uint8Array(n * 4);
  const rgb = PAL.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) * (rgb.length - 1), k = Math.min(rgb.length - 2, Math.floor(t)), f = t - k;
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(rgb[k][c] + (rgb[k + 1][c] - rgb[k][c]) * f);
    data[i * 4 + 3] = 255;
  }
  const tex = new DataTexture(data, n, 1, RGBAFormat);
  tex.magFilter = tex.minFilter = LinearFilter; tex.wrapS = tex.wrapT = ClampToEdgeWrapping; tex.colorSpace = SRGBColorSpace; tex.needsUpdate = true;
  return tex;
}

const VERT = /* glsl */`
  uniform float uGrow, uMix, uH;
  attribute float aA, aB, aOk;
  varying float vVal, vOk; varying vec2 vUv; varying vec3 vWorld; varying float vDepth;
  void main(){
    float v = mix(aA, aB, uMix);
    vVal = v; vOk = aOk; vUv = uv;
    // Aufbau von hinten nach vorn
    float g = clamp(uGrow * 1.7 - (1.0 - uv.y) * 0.7, 0.0, 1.0);
    g = g * g * (3.0 - 2.0 * g);
    vec3 p = position;
    p.y = (0.03 + v * uH) * g * mix(0.35, 1.0, aOk);
    vec4 w = modelMatrix * vec4(p, 1.0);
    vWorld = w.xyz;
    vec4 mv = viewMatrix * w;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;

const FRAG = /* glsl */`
  uniform sampler2D uPal; uniform float uFogN, uFogF, uScan, uScanOn, uHoverX, uHoverY, uHoverOn;
  varying float vVal, vOk; varying vec2 vUv; varying vec3 vWorld; varying float vDepth;
  float gridLine(float c){ float w = fwidth(c); return 1.0 - smoothstep(0.0, w * 1.2, abs(fract(c - 0.5) - 0.5)); }
  void main(){
    vec3 col = texture2D(uPal, vec2(clamp(vVal, 0.002, 0.998), 0.5)).rgb;
    // Licht aus der Flächenneigung
    vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    float l = 0.62 + 0.5 * max(dot(n, normalize(vec3(-0.35, 1.0, 0.45))), 0.0);
    col *= l;
    // Isolinien wie bei einer Wärmebildkamera
    float iso = gridLine(vVal * 14.0);
    col = mix(col, col * 0.28, iso * 0.55);
    // Stunden- und Tagesraster
    float gx = gridLine(vUv.x * 23.0), gy = gridLine(vUv.y * 13.0);
    col = mix(col, vec3(1.0), max(gx, gy) * 0.07);
    // Ohne Daten (z. B. kommende Stunden): dunkel schraffiert
    float hatch = step(0.5, fract((vUv.x * 23.0 + vUv.y * 13.0) * 1.5));
    col = mix(vec3(0.05 + hatch * 0.03), col, vOk);
    // Scan-Linie
    float s = exp(-pow((vUv.y - uScan) * 34.0, 2.0)) * uScanOn;
    col += vec3(1.0, 0.95, 0.9) * s * 0.42;
    // Markierung unter dem Zeiger
    float hx = abs(vUv.x - uHoverX) * 23.0, hy = abs(vUv.y - uHoverY) * 13.0;
    float box = (1.0 - step(0.5, hx)) * (1.0 - step(0.5, hy));
    float edge = box * (step(0.42, hx) + step(0.42, hy));
    col = mix(col, vec3(1.0), min(edge, 1.0) * uHoverOn * 0.9);
    // Nebel in die Tiefe
    col = mix(col, vec3(0.0), smoothstep(uFogN, uFogF, vDepth) * 0.8);
    gl_FragColor = vec4(col, 1.0);
  }`;

async function start() {
  const canvas = root.querySelector('canvas');
  const [ee, pr] = await Promise.all([getJSON('data/heat_ee.json'), getJSON('data/heat_preis.json')]);
  const G = { ee: grid(ee), preis: grid(pr) };
  const N = { ee: norm(G.ee, 'ee'), preis: norm(G.preis, 'preis') };

  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { root.classList.add('no-gl'); return; }
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 60);

  // Gelände
  const nx = (HOURS - 1) * SUB + 1, nz = (DAYS - 1) * SUB + 1;
  const geo = new PlaneGeometry(W, D, nx - 1, nz - 1); geo.rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv, cnt = uv.count;
  const aA = new Float32Array(cnt), aB = new Float32Array(cnt), okE = new Float32Array(cnt), okP = new Float32Array(cnt);
  for (let i = 0; i < cnt; i++) {
    // uv.y = 1 liegt hinten (ältester Tag), uv.y = 0 vorn (heute)
    const hx = uv.getX(i) * (HOURS - 1), d = (1 - uv.getY(i)) * (DAYS - 1);
    aA[i] = N.ee.n(sample(G.ee.val, hx, d));
    aB[i] = N.preis.n(sample(G.preis.val, hx, d));
    okE[i] = G.ee.ok[Math.round(d)][Math.round(hx)]; okP[i] = G.preis.ok[Math.round(d)][Math.round(hx)];
  }
  geo.setAttribute('aA', new BufferAttribute(aA, 1));
  geo.setAttribute('aB', new BufferAttribute(aB, 1));
  const okAttr = new BufferAttribute(new Float32Array(okE), 1); geo.setAttribute('aOk', okAttr);

  const uni = {
    uPal: { value: paletteTexture() }, uGrow: { value: motionOK() ? 0 : 1 }, uMix: { value: 0 }, uH: { value: H },
    uFogN: { value: 10 }, uFogF: { value: 30 }, uScan: { value: -1 }, uScanOn: { value: 0 }, uHoverX: { value: -1 }, uHoverY: { value: -1 }, uHoverOn: { value: 0 },
  };
  const mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uni });
  const mesh = new Mesh(geo, mat); scene.add(mesh);

  // Bodenraster
  const lines = [];
  const gx0 = -W / 2 - 0.6, gx1 = W / 2 + 0.6, gz0 = -D / 2 - 0.6, gz1 = D / 2 + 0.6;
  for (let i = 0; i <= 24; i++) { const x = gx0 + (gx1 - gx0) * i / 24; lines.push(x, 0, gz0, x, 0, gz1); }
  for (let i = 0; i <= 14; i++) { const z = gz0 + (gz1 - gz0) * i / 14; lines.push(gx0, 0, z, gx1, 0, z); }
  const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(new Float32Array(lines), 3));
  const floor = new LineSegments(lg, new LineBasicMaterial({ color: 0x26262b, transparent: true, opacity: 0.8 }));
  floor.position.y = -0.02; scene.add(floor);

  // Bezugspunkte (Höchst-, Tiefstwert, jetzt) für die HTML-Marker
  const world = (d, h, kind) => new Vector3(-W / 2 + W * h / (HOURS - 1), (0.03 + N[kind].n(G[kind].val[d][h]) * H), D / 2 - D * ((DAYS - 1 - d) / (DAYS - 1)));
  function extremes(kind) {
    let mx = null, mn = null;
    G[kind].val.forEach((r, d) => r.forEach((v, h) => { if (!G[kind].ok[d][h]) return; if (!mx || v > mx.v) mx = { v, d, h }; if (!mn || v < mn.v) mn = { v, d, h }; }));
    return { mx, mn };
  }
  const berlin = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: 'numeric', hour12: false });
  const nowH = parseInt(berlin.format(new Date()), 10) % 24 || 0;
  const pins = { mx: $('pin-max'), mn: $('pin-min'), now: $('pin-now') };
  const axis = [...root.querySelectorAll('[data-ax]')];
  const dayLabel = (d, kind = 'ee') => { const ds = G[kind].rows[d].datum; if (!ds) return '–'; const dt = new Date(ds + 'T12:00:00'); return `${WD[dt.getDay()]} ${ds.slice(8, 10)}.${ds.slice(5, 7)}.`; };
  axis.forEach((a) => { const [t, i] = a.dataset.ax.split(':'); a.textContent = t === 'h' ? `${String(i).padStart(2, '0')}:00` : (+i === DAYS - 1 ? 'heute' : dayLabel(+i)); });

  let layer = 'ee';
  const fmt = (kind, v) => kind === 'ee' ? `${nf(v)} %` : `${nf(v)} €/MWh`;
  function setPins() {
    const { mx, mn } = extremes(layer);
    pins.mx._p = mx && world(mx.d, mx.h, layer); pins.mn._p = mn && world(mn.d, mn.h, layer);
    if (mx) pins.mx.querySelector('b').textContent = fmt(layer, mx.v);
    if (mn) pins.mn.querySelector('b').textContent = fmt(layer, mn.v);
    if (mx) pins.mx.querySelector('small').textContent = `${dayLabel(mx.d, layer)} ${String(mx.h).padStart(2, '0')}:00`;
    if (mn) pins.mn.querySelector('small').textContent = `${dayLabel(mn.d, layer)} ${String(mn.h).padStart(2, '0')}:00`;
    // neuester vorhandener Wert von heute (die letzte Stunde fehlt oft noch)
    let hN = nowH; while (hN > 0 && !G[layer].ok[DAYS - 1][hN]) hN--;
    const okNow = G[layer].ok[DAYS - 1][hN];
    pins.now._p = world(DAYS - 1, hN, layer);
    pins.now.querySelector('span').textContent = hN === nowH ? 'Jetzt' : 'Zuletzt';
    pins.now.querySelector('b').textContent = okNow ? fmt(layer, G[layer].val[DAYS - 1][hN]) : 'noch offen';
    pins.now.querySelector('small').textContent = `heute ${String(hN).padStart(2, '0')}:00`;
    const lo = $('th-lo'), hi = $('th-hi'), u = $('th-u');
    if (lo) lo.textContent = layer === 'ee' ? '0' : nf(N.preis.lo); if (hi) hi.textContent = layer === 'ee' ? '100' : nf(N.preis.hi); if (u) u.textContent = layer === 'ee' ? '% Ökostrom an der Last' : '€/MWh Day-Ahead';
    const t = $('th-title'); if (t) t.textContent = layer === 'ee' ? 'Ökostrom-Anteil' : 'Börsenstrompreis';
  }
  setPins();

  // Ebene wechseln
  let mixFrom = 0, mixTo = 0, mixT0 = 0;
  function setLayer(k) {
    if (k === layer) return; layer = k;
    okAttr.array.set(k === 'ee' ? okE : okP); okAttr.needsUpdate = true;
    mixFrom = uni.uMix.value; mixTo = k === 'ee' ? 0 : 1; mixT0 = performance.now();
    if (!motionOK()) uni.uMix.value = mixTo;
    root.querySelectorAll('[data-layer]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.layer === k)));
    setPins(); scan(); kick();
  }
  root.querySelectorAll('[data-layer]').forEach((b) => b.addEventListener('click', () => setLayer(b.dataset.layer)));

  // Zeiger
  const ray = new Raycaster(), mouse = new Vector2(); let par = { x: 0, y: 0 }, hover = null;
  const read = $('th-read');
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    par = { x: mouse.x, y: mouse.y };
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObject(mesh)[0];
    if (hit && hit.uv) {
      const h = Math.round(hit.uv.x * (HOURS - 1)), d = Math.round((1 - hit.uv.y) * (DAYS - 1));
      hover = { h, d };
      uni.uHoverX.value = h / (HOURS - 1); uni.uHoverY.value = 1 - d / (DAYS - 1); uni.uHoverOn.value = 1;
      const e1 = G.ee.ok[d][h], p1 = G.preis.ok[d][h];
      if (read) read.innerHTML = `<span>${dayLabel(d)} · ${String(h).padStart(2, '0')}:00</span><b>${e1 ? nf(G.ee.val[d][h]) + ' %' : '–'}</b><em>Ökostrom</em><b>${p1 ? nf(G.preis.val[d][h]) : '–'}</b><em>€/MWh</em>`;
      root.classList.add('hovering');
    } else { hover = null; uni.uHoverOn.value = 0; root.classList.remove('hovering'); }
    kick();
  });
  canvas.addEventListener('pointerleave', () => { hover = null; par = { x: 0, y: 0 }; uni.uHoverOn.value = 0; root.classList.remove('hovering'); kick(); });

  // Größe
  function size() {
    const w = root.clientWidth, h = root.clientHeight;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    kick();
  }
  new ResizeObserver(size).observe(root);

  // Scan
  let scanT0 = -1;
  function scan() { if (motionOK()) scanT0 = performance.now(); }

  // Projektion der Marker
  const v3 = new Vector3();
  function place(el, p, dx = 0) {
    if (!el || !p) { if (el) el.style.opacity = 0; return; }
    v3.copy(p).project(camera);
    const x = (v3.x * 0.5 + 0.5) * root.clientWidth, y = (-v3.y * 0.5 + 0.5) * root.clientHeight;
    const cw = root.clientWidth, ew = el.offsetWidth || 0;
    el.style.transform = `translate(${Math.max(4, Math.min(cw - ew - 4, x + dx))}px, ${y}px)`; el.style.opacity = v3.z < 1 ? 1 : 0;
  }
  const axPts = axis.map((a) => { const [t, i] = a.dataset.ax.split(':'); return t === 'h' ? new Vector3(-W / 2 + W * (+i) / (HOURS - 1), 0, D / 2 + 0.75) : new Vector3(-W / 2 - 0.75, 0, D / 2 - D * ((DAYS - 1 - +i) / (DAYS - 1))); });

  // Schleife
  let raf = 0, visible = true, t0 = performance.now(), growT0 = performance.now();
  const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  function frame(now) {
    raf = 0;
    const moving = motionOK();
    const t = (now - t0) / 1000;
    if (moving) {
      uni.uGrow.value = ease((now - growT0) / 2400);
      if (mixT0) { const k = ease((now - mixT0) / 1100); uni.uMix.value = mixFrom + (mixTo - mixFrom) * k; if (k >= 1) mixT0 = 0; }
      if (scanT0 > 0) { const k = (now - scanT0) / 1800; uni.uScan.value = 1.05 - k * 1.1; uni.uScanOn.value = k < 1 ? Math.sin(Math.min(1, k) * Math.PI) : 0; if (k >= 1) scanT0 = -1; }
      else if (t > 3 && Math.floor(t) % 9 === 0 && scanT0 < 0 && !hover) scanT0 = now;
    }
    const a = camera.aspect, wide = a > 1.25;
    // Abstand so wählen, dass das Gelände einen festen Anteil der Breite füllt
    const f = wide ? 0.5 : 1.02, tv = Math.tan(camera.fov * Math.PI / 360), th = tv * a;
    const dist = Math.max(6.4 / (f * th), 4.6 / (0.7 * tv));
    uni.uFogN.value = dist + 1; uni.uFogF.value = dist + 9;
    const az = (moving ? Math.sin(t * 0.07) * 0.2 : 0.1) + par.x * 0.12 - (wide ? 0.22 : 0);
    const el = (wide ? 0.72 : 0.86) + (moving ? Math.sin(t * 0.05) * 0.03 : 0) + par.y * 0.05;
    camera.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    camera.lookAt(0, 0.5, 0.1);
    // Auf breiten Bildschirmen nach rechts schieben, links steht die Überschrift
    const cw = root.clientWidth, ch = root.clientHeight, sx = wide ? cw * 0.235 : 0, sy = wide ? -ch * 0.02 : ch * 0.04;
    if (camera._sx !== sx || camera._sy !== sy || camera._w !== cw) { camera.setViewOffset(cw, ch, -sx, -sy, cw, ch); camera._sx = sx; camera._sy = sy; camera._w = cw; }
    renderer.render(scene, camera);
    root.classList.toggle('grown', uni.uGrow.value > 0.97);
    place(pins.mx, pins.mx._p); place(pins.mn, pins.mn._p); place(pins.now, pins.now._p);
    axis.forEach((a, i) => place(a, axPts[i]));
    if (visible && !document.hidden && (moving || mixT0)) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(root);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  size(); scan(); root.classList.add('ready'); kick();
}
