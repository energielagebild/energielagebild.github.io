/* „Kraftwerke von innen“: interaktives 3D-Modell (three.js, erst beim Annähern geladen).
   Erste Anlage: Windenergieanlage Nordex N163/5.X auf 164-m-Hybridturm. Maße in Metern, Wind kommt aus −x. */
import { WIND, QUELLEN, betrieb } from './kraftwerk-inhalt.js';

const IC = {
  max: '<path d="M220,48V88a12,12,0,0,1-24,0V60H168a12,12,0,0,1,0-24h40A12,12,0,0,1,220,48ZM88,196H60V168a12,12,0,0,0-24,0v40a12,12,0,0,0,12,12H88a12,12,0,0,0,0-24Zm120-40a12,12,0,0,0-12,12v28H168a12,12,0,0,0,0,24h40a12,12,0,0,0,12-12V168A12,12,0,0,0,208,156ZM88,36H48A12,12,0,0,0,36,48V88a12,12,0,0,0,24,0V60H88a12,12,0,0,0,0-24Z"/>',
  min: '<path d="M148,96V48a12,12,0,0,1,24,0V84h36a12,12,0,0,1,0,24H160A12,12,0,0,1,148,96ZM96,148H48a12,12,0,0,0,0,24H84v36a12,12,0,0,0,24,0V160A12,12,0,0,0,96,148Zm112,0H160a12,12,0,0,0-12,12v48a12,12,0,0,0,24,0V172h36a12,12,0,0,0,0-24ZM96,36A12,12,0,0,0,84,48V84H48a12,12,0,0,0,0,24H96a12,12,0,0,0,12-12V48A12,12,0,0,0,96,36Z"/>',
  plus: '<path d="M228,128a12,12,0,0,1-12,12H140v76a12,12,0,0,1-24,0V140H40a12,12,0,0,1,0-24h76V40a12,12,0,0,1,24,0v76h76A12,12,0,0,1,228,128Z"/>',
  minus: '<path d="M228,128a12,12,0,0,1-12,12H40a12,12,0,0,1,0-24H216A12,12,0,0,1,228,128Z"/>',
  home: '<path d="M228,128a100,100,0,0,1-98.66,100H128a99.39,99.39,0,0,1-68.62-27.29,12,12,0,0,1,16.48-17.45,76,76,0,1,0-1.57-109c-.13.13-.25.25-.39.37L54.89,92H72a12,12,0,0,1,0,24H24a12,12,0,0,1-12-12V56a12,12,0,0,1,24,0V76.72L57.48,57.06A100,100,0,0,1,228,128Z"/>',
  l: '<path d="M168.49,199.51a12,12,0,0,1-17,17l-80-80a12,12,0,0,1,0-17l80-80a12,12,0,0,1,17,17L97,128Z"/>',
  r: '<path d="M184.49,136.49l-80,80a12,12,0,0,1-17-17L159,128,87.51,56.49a12,12,0,1,1,17-17l80,80A12,12,0,0,1,184.49,136.49Z"/>',
};
const svg = (k) => `<svg viewBox="0 0 256 256" aria-hidden="true">${IC[k]}</svg>`;
const fmt = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let MOTION = true;
try { MOTION = matchMedia('(prefers-reduced-motion: no-preference)').matches && localStorage.getItem('lagebild-motion') !== 'off'; } catch (e) { /* */ }

const A = WIND;
const ORDER = ['blatt', 'nabe', 'welle', 'getriebe', 'bremse', 'generator', 'umrichter', 'trafo', 'kuehlung', 'messung', 'befeuerung', 'azimut', 'gondel', 'turm', 'fundament', 'netz'];
const INNER = new Set(['welle', 'getriebe', 'bremse', 'generator', 'umrichter', 'trafo', 'kuehlung', 'messung', 'befeuerung', 'azimut']);

function init() {
  const card = document.getElementById('pp'); if (!card || card.__pp) return; card.__pp = true;
  const stage = card.querySelector('.pp-stage'), info = card.querySelector('.pp-info'), dots = card.querySelector('.pp-dots');
  const tools = card.querySelector('.pp-tools'), load = card.querySelector('.pp-load');
  const ws = card.querySelector('#pp-ws'), wv = card.querySelector('#pp-v'), read = card.querySelector('#pp-read'), curve = card.querySelector('#pp-curve');
  let sel = null, view = null; // view = 3D-Schnittstelle, sobald geladen

  /* ---------- Infobereich ---------- */
  const srcLine = (ids) => '<p class="pp-src">' + (ids.length > 1 ? 'Quellen: ' : 'Quelle: ') + ids.map((i) => `<a href="${QUELLEN[i][1]}" target="_blank" rel="noopener">${esc(QUELLEN[i][0])}</a>`).join(', ') + '</p>';
  function renderInfo() {
    if (!sel) {
      info.innerHTML = `<p class="pp-lead">${esc(A.kurz)}</p>
        <div class="pp-kpis">${A.kpi.map(([v, u, l]) => `<div><b>${v}<small>${u}</small></b><span>${l}</span></div>`).join('')}</div>
        <dl class="pp-dl">${A.fakten.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        <div class="pp-chips">${ORDER.map((id, i) => `<button type="button" data-p="${id}"><i>${i + 1}</i>${esc(A.teile[id].t)}</button>`).join('')}</div>
        ${srcLine(['tb', 'dim'])}`;
    } else {
      const t = A.teile[sel], i = ORDER.indexOf(sel);
      info.innerHTML = `<div class="pp-nav"><button type="button" class="pp-back" data-a="ov">${svg('l')}Übersicht</button>
          <span class="pp-pg"><button type="button" data-a="prev" aria-label="Vorheriges Bauteil">${svg('l')}</button><span>${i + 1} / ${ORDER.length}</span><button type="button" data-a="next" aria-label="Nächstes Bauteil">${svg('r')}</button></span></div>
        <h4 class="pp-t">${esc(t.t)}</h4><p class="pp-lead">${esc(t.k)}</p>
        ${t.p.map((p) => `<p>${esc(p)}</p>`).join('')}
        <dl class="pp-dl">${t.z.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        ${srcLine(t.q)}`;
    }
    info.scrollTop = 0;
    dots.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.p === sel));
  }
  function select(id, fly = true) {
    sel = id && A.teile[id] ? id : null; renderInfo();
    if (view) { view.highlight(sel); if (fly) view.focus(sel); }
  }
  info.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p) select(b.dataset.p);
    else if (b.dataset.a === 'ov') select(null);
    else if (b.dataset.a === 'prev' || b.dataset.a === 'next') {
      const i = ORDER.indexOf(sel), n = ORDER.length; select(ORDER[(i + (b.dataset.a === 'next' ? 1 : n - 1)) % n]);
    }
  });
  card.addEventListener('keydown', (e) => {
    if (e.target.matches('input')) return;
    if (e.key === 'Escape') { if (card.classList.contains('pp-max')) setMax(false); else if (sel) select(null); }
    else if (sel && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const i = ORDER.indexOf(sel), n = ORDER.length; select(ORDER[(i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n]); e.preventDefault();
    }
  });
  renderInfo();

  /* ---------- Punkte im Modell ---------- */
  ORDER.forEach((id, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.p = id; b.setAttribute('aria-label', A.teile[id].t);
    b.innerHTML = `<i>${i + 1}</i><span>${esc(A.teile[id].t)}</span>`;
    b.addEventListener('click', () => select(id)); dots.append(b);
  });

  /* ---------- Werkzeuge ---------- */
  tools.innerHTML = `<button type="button" data-a="home" aria-label="Gesamtansicht">${svg('home')}</button><button type="button" data-a="in" aria-label="Näher">${svg('plus')}</button><button type="button" data-a="out" aria-label="Weiter weg">${svg('minus')}</button><button type="button" data-a="max" aria-label="Vollbild">${svg('max')}</button>`;
  const btnMax = tools.querySelector('[data-a="max"]');
  const ph = document.createComment('pp');
  function setMax(on) {
    // Vollbild: Karte an den body hängen, damit kein Vorfahr (Transform, Glas) das fixe Layout einschränkt
    if (on && !ph.parentNode) { card.before(ph); document.body.append(card); card.focus({ preventScroll: true }); }
    else if (!on && ph.parentNode) { ph.replaceWith(card); }
    card.classList.toggle('pp-max', on); document.documentElement.classList.toggle('pp-lock', on);
    btnMax.innerHTML = svg(on ? 'min' : 'max'); btnMax.setAttribute('aria-label', on ? 'Vollbild verlassen' : 'Vollbild');
    if (view) view.setFull(on);
  }
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
    if (a === 'max') setMax(!card.classList.contains('pp-max'));
    else if (!view) return;
    else if (a === 'home') { select(null, false); view.home(); }
    else if (a === 'in') view.dolly(0.62); else if (a === 'out') view.dolly(1.6);
  });

  /* ---------- Wind und Leistungskurve ---------- */
  const W = 300, H = 96, X = (v) => 22 + v / 30 * (W - 30), Y = (p) => H - 16 - p / 6 * (H - 26);
  let pth = ''; for (let v = 0; v <= 30.001; v += 0.25) { const b = betrieb(v); pth += (v ? 'L' : 'M') + X(v).toFixed(1) + ',' + Y(b.P).toFixed(1); }
  curve.setAttribute('viewBox', `0 0 ${W} ${H}`);
  curve.innerHTML = `<g class="ax">${[0, 5, 10, 15, 20, 25, 30].map((v) => `<text x="${X(v)}" y="${H - 3}">${v}</text>`).join('')}<text x="2" y="${Y(5.7) + 3}">5,7</text><line x1="${X(0)}" x2="${X(30)}" y1="${Y(5.7)}" y2="${Y(5.7)}"/><line x1="${X(0)}" x2="${X(30)}" y1="${Y(0)}" y2="${Y(0)}"/></g>
    <path class="pc" d="${pth}"/><line class="mk-l" y1="${Y(6)}" y2="${Y(0)}"/><circle class="mk" r="4.5"/>`;
  const mkL = curve.querySelector('.mk-l'), mk = curve.querySelector('.mk');
  function onWind() {
    const v = +ws.value, b = betrieb(v);
    wv.textContent = fmt(v, 1) + ' m/s';
    ws.style.setProperty('--p', (v / 30 * 100).toFixed(1) + '%');
    mk.setAttribute('cx', X(v)); mk.setAttribute('cy', Y(b.P)); mkL.setAttribute('x1', X(v)); mkL.setAttribute('x2', X(v));
    read.innerHTML = [
      ['Leistung', fmt(b.P, 2), 'MW'], ['Im Wind (Rotorfläche)', b.pw >= 100 ? fmt(b.pw, 0) : fmt(b.pw, 1), 'MW'],
      ['Leistungsbeiwert c<sub>P</sub>', fmt(b.cp, 2), '/ Betz 0,59'], ['Rotor', fmt(b.n, 1), 'U/min'],
      ['Generator', fmt(b.ng, 0), 'U/min'], ['Blattwinkel', fmt(b.pitch, 0), '°'], ['Blattspitze', fmt(b.tip, 0), 'km/h'],
    ].map(([l, v, u]) => `<div><span>${l}</span><b>${v}<small>${u}</small></b></div>`).join('') + `<p class="pp-st">${b.st}</p>`;
    if (view) view.setWind(b);
  }
  ws.addEventListener('input', onWind); onWind();

  /* ---------- 3D erst laden, wenn die Karte in die Nähe kommt ---------- */
  let started = false;
  const start = () => {
    if (started) return; started = true;
    Promise.all([import('./vendor/three.min.js')]).then(([T]) => {
      view = build(T, { card, stage, dots, onPick: (id) => select(id) });
      view.setWind(betrieb(+ws.value)); view.highlight(sel);
      view.setFull(card.classList.contains('pp-max'));
      load.classList.add('off');
    }).catch((e) => { console.error('kraftwerk', e); load.textContent = '3D-Modell konnte nicht geladen werden.'; });
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '900px 0px' });
    io.observe(card);
  } else start();
}

/* =====================================================================
   3D-Szene
   ===================================================================== */
function build(T, { card, stage, dots, onPick }) {
  const D = Math.PI / 180; let needs = true;
  const canvas = stage.querySelector('canvas');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  const DPR = Math.min(devicePixelRatio || 1, 2); let dpr = DPR; renderer.setPixelRatio(dpr);
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  // Außenlicht als Umgebung: Himmelsverlauf mit Sonnenfleck, einmal vorgerechnet (PMREM) – gibt Lack und Metall echte Spiegelungen
  const SUN = new T.Vector3(-0.5, 0.72, 0.48).normalize();
  {
    const env = new T.Scene();
    const sky = new T.Mesh(new T.SphereGeometry(50, 48, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: { uSun: { value: SUN } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 uSun;
        void main(){ float h = vD.y;
          vec3 zen = vec3(.20,.33,.62), hor = vec3(.78,.80,.84), gnd = vec3(.16,.15,.13);
          vec3 c = h > 0. ? mix(hor, zen, pow(h, .55)) : mix(hor * .55, gnd, pow(-h, .4));
          float s = max(dot(vD, uSun), 0.); c += vec3(1., .93, .8) * (pow(s, 900.) * 40. + pow(s, 12.) * .35);
          gl_FragColor = vec4(c, 1.); }`,
    }));
    env.add(sky);
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.02).texture; scene.environmentIntensity = 0.75; pm.dispose();
  }
  scene.add(new T.HemisphereLight(0xcfdcff, 0x2a2420, 0.35));
  const sun = new T.DirectionalLight(0xfff1dc, 2.6); sun.castShadow = true; scene.add(sun, sun.target);
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0002; sun.shadow.radius = 3;
  const rim = new T.DirectionalLight(0x9fb8ff, 0.45); rim.position.set(200, 120, -200); scene.add(rim);
  // Schattenkamera folgt dem Blickpunkt: in der Gesamtansicht groß, in der Gondel fein aufgelöst
  const shadowFit = (c, dist) => {
    const h = Math.max(5, Math.min(170, dist * 0.42)), sc = sun.shadow.camera;
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(SUN, 500);
    if (Math.abs(sc.right - h) / h > 0.04) { sc.left = -h; sc.right = h; sc.top = h; sc.bottom = -h; sc.near = 300; sc.far = 760; sc.updateProjectionMatrix(); sun.shadow.normalBias = h * 0.0012; }
  };
  const camera = new T.PerspectiveCamera(32, 1, 0.3, 4000);
  const controls = new T.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.screenSpacePanning = true;
  controls.minDistance = 5; controls.maxDistance = 1100; controls.maxPolarAngle = 0.62 * Math.PI; controls.zoomSpeed = 0.9;

  /* ---------- Materialien: pro Bauteil eigene Kopien, damit sich Teile einzeln hervorheben lassen ---------- */
  /* Oberflächen-Shader: weltfestes Rauschen (Wertrauschen, 3 Oktaven) variiert Farbe und Rauheit leicht,
     so wirken Beton, Guss und Lack nicht mehr wie Plastik. Kostet je Pixel nur ein paar Rechenschritte. */
  const NOISE = `varying vec3 vWp;
    float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
      return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float fbm(vec3 p){ return .5 * vn(p) + .3 * vn(p * 2.03) + .2 * vn(p * 4.11); }`;
  function surf(mat, { sc = 1, amp = 0.06, rough = 0.12, streak = 0 } = {}) {
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = NOISE + '\n' + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 np = vWp * ${sc.toFixed(3)}; ${streak ? 'np.y *= .12;' : ''}
          float nz = fbm(np); diffuseColor.rgb *= 1. + ${amp.toFixed(3)} * (nz - .5) * 2.;`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + ${rough.toFixed(3)} * (nz - .5) * 2., .04, 1.);`);
    };
    mat.customProgramCacheKey = () => 'surf' + sc + amp + rough + streak;
    return mat;
  }
  // Gondel- und Spinnerhülle: deckend aus der Ferne, beim Annähern Röntgenglas mit Fresnel-Kanten
  const XR = { value: 0 };
  function xrayMat(c, stripe = 0) {
    const m = new T.MeshPhysicalMaterial({ color: c, roughness: 0.35, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.2, transparent: true, side: T.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uX = XR;
      sh.vertexShader = 'varying float vLx;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLx = position.x;');
      sh.fragmentShader = 'uniform float uX; varying float vLx;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${stripe ? `if (abs(vLx) < ${stripe.toFixed(2)}) diffuseColor.rgb = vec3(.58, .006, .03);` : ''}`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float fr = pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 2.2);
        vec3 glassC = mix(gl_FragColor.rgb * .25, vec3(.75, .87, 1.), fr * .9);
        gl_FragColor = vec4(mix(gl_FragColor.rgb, glassC, uX), mix(gl_FragColor.a, .05 + .6 * fr, uX));`);
    };
    m.customProgramCacheKey = () => 'xray' + stripe;
    return m;
  }
  const M = {
    paint: () => surf(new T.MeshPhysicalMaterial({ color: 0xe6e7e3, roughness: 0.42, metalness: 0.02, clearcoat: 0.45, clearcoatRoughness: 0.25 }), { sc: 0.9, amp: 0.025, rough: 0.12 }),
    blade: () => surf(new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.0, clearcoat: 0.6, clearcoatRoughness: 0.18, side: T.DoubleSide }), { sc: 0.35, amp: 0.02, rough: 0.14, streak: 1 }),
    concrete: () => surf(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }), { sc: 1.6, amp: 0.09, rough: 0.08, streak: 1 }),
    steel: () => surf(new T.MeshStandardMaterial({ color: 0x8c96a2, roughness: 0.32, metalness: 0.85 }), { sc: 6, amp: 0.05, rough: 0.12 }),
    dark: () => surf(new T.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.5, metalness: 0.4 }), { sc: 5, amp: 0.06, rough: 0.1 }),
    cast: () => surf(new T.MeshStandardMaterial({ color: 0x5f6670, roughness: 0.62, metalness: 0.6 }), { sc: 9, amp: 0.1, rough: 0.18 }),
    copper: () => new T.MeshStandardMaterial({ color: 0xb87333, roughness: 0.32, metalness: 0.9 }),
    cab: () => surf(new T.MeshStandardMaterial({ color: 0xc9ccd2, roughness: 0.45, metalness: 0.15 }), { sc: 3, amp: 0.03, rough: 0.1 }),
    red: () => new T.MeshPhysicalMaterial({ color: 0xc8102e, roughness: 0.45, clearcoat: 0.4 }),
    lamp: () => new T.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 0, roughness: 0.3 }),
    shell: (c = 0xe6e7e3, stripe = 0) => xrayMat(c, stripe),
  };
  const PARTS = {}; // id -> { meshes:[], mats:[] }
  const pickables = [], shells = [];
  function reg(mesh, part, opt = {}) {
    mesh.userData.part = part; (PARTS[part] ||= { meshes: [], mats: [] });
    PARTS[part].meshes.push(mesh); if (!PARTS[part].mats.includes(mesh.material)) PARTS[part].mats.push(mesh.material);
    if (opt.shell) { mesh.userData.shell = true; shells.push(mesh); }
    pickables.push(mesh); return mesh;
  }
  const mesh = (g, m, part, opt) => reg(new T.Mesh(g, m), part, opt);
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cylX = (r1, r2, len, seg = 40) => new T.CylinderGeometry(r2, r1, len, seg).rotateZ(-Math.PI / 2); // Achse entlang +x, r1 vorn (−x)
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

  const world = new T.Group(); scene.add(world);

  /* ---------- Boden ---------- */
  {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    gr.addColorStop(0, 'rgba(20,22,30,.78)'); gr.addColorStop(0.55, 'rgba(14,15,22,.5)'); gr.addColorStop(1, 'rgba(10,10,15,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1;
    for (let r = 32; r < 256; r += 32) { g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke(); }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const ground = new T.Mesh(new T.CircleGeometry(300, 96).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    ground.renderOrder = 2; world.add(ground);
  }

  /* Hilfen für sauberes Anordnen: Quader über ihre Grenzen anlegen (nichts „ineinander geschoben“),
     abgerundete Quader für Gussteile, Ringe (Kreisringe) über Innen-/Außenradius */
  const span = (x0, x1, y0, y1, z0, z1, mat, part, parent, r = 0) => {
    const g = r ? new T.RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 2, r) : box(x1 - x0, y1 - y0, z1 - z0);
    const m = at(mesh(g, mat, part), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(m); return m;
  };
  const annulus = (ri, ro, y0, y1, seg = 96) => new T.LatheGeometry([[ri, y0], [ro, y0], [ro, y1], [ri, y1], [ri, y0]].map(([r, y]) => new T.Vector2(r, y)), seg);
  const instRing = (geo, mat, n, place) => {
    const im = new T.InstancedMesh(geo, mat, n), m4 = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), sc = new T.Vector3(1, 1, 1);
    for (let k = 0; k < n; k++) { place(k, p, q, sc); im.setMatrixAt(k, m4.compose(p, q, sc)); }
    return im;
  };
  const boltGeo = new T.CylinderGeometry(0.035, 0.035, 1, 6);
  // Schraubenkranz auf einer Fläche: Achse 'y' (liegend im Ring um y) oder 'x'; Schraubenköpfe stehen h über der Fläche
  const bolts = (parent, part, n, r, at0, axis = 'y', h = 0.08, d = 1.2) => {
    const qx = new T.Quaternion().setFromEuler(new T.Euler(0, 0, Math.PI / 2));
    const im = instRing(boltGeo, M.steel(), n, (k, p, q, sc) => {
      const a = k / n * Math.PI * 2; sc.set(d, Math.abs(h), d);
      if (axis === 'y') { p.set(Math.cos(a) * r, at0 + h / 2, Math.sin(a) * r); q.identity(); }
      else { p.set(at0 + h / 2, Math.cos(a) * r, Math.sin(a) * r); q.copy(qx); }
    });
    parent.add(reg(im, part)); return im;
  };

  /* ---------- Fundament (Ø 24 m, 2,8 m hoch, 0,89 m eingebunden) ---------- */
  const slopeY = (r) => 1.31 - (r - 5.45) * (1.5 / 6.55); // Oberseite des Sporns
  {
    const prof = [[0, -0.89], [12, -0.89], [12, -0.19], [5.45, 1.31], [5.45, 1.91], [0, 1.91]].map(([r, y]) => new T.Vector2(r, y));
    const g = new T.LatheGeometry(prof, 96); const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([0.62, 0.6, 0.57], i * 3); g.setAttribute('color', new T.BufferAttribute(col, 3));
    world.add(mesh(g, M.concrete(), 'fundament'));
  }

  /* ---------- Turm: Betonteil bis ca. 102 m, darüber zwei Stahlsektionen ---------- */
  const TT = 161.1; // Turmkopf (Oberkante Flansch), Nabe dann auf 164 m
  const rAt = (y) => (y <= 102 ? 4.75 + (2.25 - 4.75) * Math.pow((y - 1.91) / (102 - 1.91), 0.85) : 2.2 + (1.78 - 2.2) * (y - 102) / (TT - 102));
  {
    const cuts = new Set([1.91, 38.5, 41.5, 102, 131.5, TT]); for (let y = 1.91 + 3.85; y < 102; y += 3.85) cuts.add(+y.toFixed(2));
    const ys = [...cuts].sort((a, b) => a - b);
    const prof = [], tag = [];
    ys.forEach((y, i) => {
      const r = rAt(y);
      if (i > 0) { prof.push(new T.Vector2(r, y)); tag.push(ys[i - 1]); }
      if (i < ys.length - 1) { prof.push(new T.Vector2(r, y)); tag.push(y); }
    });
    const g = new T.LatheGeometry(prof, 96);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), pc = prof.length;
    for (let i = 0; i < n; i++) {
      const y0 = tag[i % pc]; let c;
      if (y0 >= 38.5 && y0 < 41.5) c = [0.78, 0.06, 0.14];
      else if (y0 < 102) { const k = Math.round((y0 - 1.91) / 3.85) % 2 ? 0.015 : -0.015; c = [0.76 + k, 0.745 + k, 0.71 + k]; }
      else c = [0.88, 0.89, 0.875];
      col.set(c, i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
    world.add(mesh(g, M.concrete(), 'turm'));
    // Kopfflansch: schließt den Turm oben ab, darauf sitzt das Azimutlager
    world.add(at(mesh(annulus(1.45, rAt(TT), -0.06, 0), M.steel(), 'turm'), 0, TT, 0));
    // Tür (leicht zurückgesetzt), Rahmen, zwei Stufen vom Sockel auf den Sporn
    const rD = rAt(3.2);
    span(-rD - 0.02, -rD + 0.2, 1.91, 4.31, -0.6, 0.6, M.dark(), 'netz', world);
    span(-rD - 0.06, -rD + 0.02, 1.91, 4.43, -0.72, -0.6, M.steel(), 'netz', world);
    span(-rD - 0.06, -rD + 0.02, 1.91, 4.43, 0.6, 0.72, M.steel(), 'netz', world);
    span(-rD - 0.06, -rD + 0.02, 4.31, 4.43, -0.6, 0.6, M.steel(), 'netz', world);
    span(-5.8, -5.45, slopeY(5.8), 1.61, -0.8, 0.8, M.steel(), 'netz', world);
    span(-6.15, -5.8, slopeY(6.15), 1.31, -0.8, 0.8, M.steel(), 'netz', world);
    // Mittelspannungsschaltanlage im Turmfuß, Kabel durch das Fundament zum Umspannwerk
    span(1.0, 2.2, 1.91, 4.11, -1.6, 1.6, M.cab(), 'netz', world);
    const cable = new T.CatmullRomCurve3([new T.Vector3(1.6, 1.91, 0), new T.Vector3(1.6, -0.2, 0.6), new T.Vector3(3, -1.2, 16), new T.Vector3(12, -1.2, 80), new T.Vector3(20, -1.2, 150)]);
    world.add(mesh(new T.TubeGeometry(cable, 80, 0.18, 8), M.copper(), 'netz'));
    // Turmbefeuerung: 6 rote Dauerlichter auf ca. 102 m, je an einem kurzen Ausleger
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2, r0 = rAt(102.6), g = new T.Group(); g.position.set(0, 102.6, 0); g.rotation.y = -a; world.add(g);
      span(r0 - 0.05, r0 + 0.3, -0.04, 0.04, -0.04, 0.04, M.steel(), 'befeuerung', g);
      const l = at(mesh(new T.SphereGeometry(0.14, 14, 10), M.lamp(), 'befeuerung'), r0 + 0.42, 0, 0); l.userData.lamp = 'turm'; g.add(l);
    }
  }

  /* ---------- Gondel ----------
     Koordinaten der Gondel: Ursprung = Turmachse auf Flanschoberkante, x zeigt mit dem Wind nach hinten.
     Aufbau von unten: Azimutlager 0–0,25 m, Maschinenträger ab 0,25 m, Rahmen und Boden hinten, alles stößt nur aneinander. */
  const yaw = new T.Group(); yaw.position.y = TT; world.add(yaw);
  const NL = -4.6, NR = 8.2, NH = 4.0, NW = 4.3; // Maschinenhaus 12,8 × 4,3 × 4,0 m
  const TH = -5 * D, cT = Math.cos(TH), sT = Math.sin(TH);
  const T2Y = (x, y) => [0.5 + x * cT - y * sT, 2.2 + x * sT + y * cT]; // Triebstrang-Koordinaten → Gondel
  const SHAFT_FRONT = T2Y(-5.1, 0); // wo die Welle die Gondelfront durchstößt
  {
    // Hülle: Boden offen (Turmdurchgang), Front mit Öffnung für die Rotorwelle, roter Streifen per Shader
    const hb = new T.RoundedBoxGeometry(NR - NL, NH, NW, 4, 0.5).toNonIndexed();
    const P = hb.attributes.position, keep = [], hx = (NR - NL) / 2, hy = NH / 2;
    for (let i = 0; i < P.count; i += 3) {
      let floor = true, front = true;
      for (let j = 0; j < 3; j++) { if (Math.abs(P.getY(i + j) + hy) > 1e-3) floor = false; if (Math.abs(P.getX(i + j) + hx) > 1e-3) front = false; }
      if (!floor && !front) keep.push(i);
    }
    const cut = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) {
      const a = hb.attributes[k], arr = new Float32Array(keep.length * 3 * a.itemSize);
      keep.forEach((i, n) => { for (let j = 0; j < 3 * a.itemSize; j++) arr[n * 3 * a.itemSize + j] = a.array[i * a.itemSize + j]; });
      cut.setAttribute(k, new T.BufferAttribute(arr, a.itemSize));
    }
    const fs = new T.Shape(); fs.moveTo(-NW / 2 + 0.5, -hy + 0.5); fs.lineTo(NW / 2 - 0.5, -hy + 0.5); fs.lineTo(NW / 2 - 0.5, hy - 0.5); fs.lineTo(-NW / 2 + 0.5, hy - 0.5);
    const hole = new T.Path(); hole.absarc(0, SHAFT_FRONT[1] - hy, 0.85, 0, Math.PI * 2, true); fs.holes.push(hole);
    const fg = new T.ShapeGeometry(fs, 24).rotateY(-Math.PI / 2).toNonIndexed(); fg.translate(-hx, 0, 0);
    const hg = T.mergeGeometries([cut, fg]);
    const h = at(mesh(hg, M.shell(0xe6e7e3, 1.0), 'gondel', { shell: true }), (NL + NR) / 2, NH / 2, 0); yaw.add(h);
    const ed = new T.LineSegments(new T.EdgesGeometry(hg, 25), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); h.add(ed); h.userData.edges = ed;

    // Azimut: Drehlager (Ring 1,45–1,95 m) auf dem Turmflansch, innen verzahnt, sechs Antriebe hinten am Träger
    yaw.add(mesh(annulus(1.45, 1.95, 0, 0.25), M.steel(), 'azimut'));
    yaw.add(reg(instRing(new T.BoxGeometry(0.08, 0.2, 0.055), M.steel(), 140, (k, p, q) => { const a = k / 140 * Math.PI * 2; p.set(Math.cos(a) * 1.41, 0.125, Math.sin(a) * 1.41); q.setFromEuler(new T.Euler(0, -a, 0)); }), 'azimut'));
    bolts(yaw, 'azimut', 72, 1.85, 0.25, 'y', 0.07, 1.3);
    [-70, -42, -14, 14, 42, 70].forEach((deg) => {
      const a = deg * D, g = new T.Group(); g.position.set(Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25); yaw.add(g);
      g.add(at(mesh(new T.CylinderGeometry(0.13, 0.13, 0.2, 18), M.steel(), 'azimut'), 0, 0.13, 0)); // Ritzel im Zahnkranz
      g.add(at(mesh(new T.CylinderGeometry(0.2, 0.2, 0.43, 20), M.steel(), 'azimut'), 0, 0.65 + 0.215, 0)); // Planetengetriebe
      g.add(at(mesh(new T.CylinderGeometry(0.22, 0.22, 0.28, 20), M.dark(), 'azimut'), 0, 1.08 + 0.14, 0)); // Motor mit Bremse
    });

    // Maschinenträger (Guss): Grundplatte, Lagerbock vorn, Seitenwangen für die Getriebestützen
    span(-4.5, 1.4, 0.25, 0.65, -1.9, 1.9, M.cast(), 'gondel', yaw, 0.08);
    const brg = T2Y(-4.4, -1.1); // Unterkante Hauptlagergehäuse
    span(-4.45, -3.45, 0.65, brg[1] + 0.12, -0.95, 0.95, M.cast(), 'gondel', yaw, 0.08);
    for (const z of [-1, 1]) span(-3.45, 1.4, 0.65, 1.7, z < 0 ? -1.9 : 1.55, z < 0 ? -1.55 : 1.9, M.cast(), 'gondel', yaw, 0.06);
    // hinterer Rahmen: Längsträger, Querträger, Gitterrost als Boden
    for (const z of [-1, 1]) span(1.4, 8.0, 0.35, 0.65, z < 0 ? -1.9 : 1.55, z < 0 ? -1.55 : 1.9, M.cast(), 'gondel', yaw);
    for (const x of [4.0, 7.8]) span(x, x + 0.2, 0.35, 0.65, -1.55, 1.55, M.cast(), 'gondel', yaw);
    span(1.4, 8.0, 0.65, 0.69, -1.55, 1.55, M.dark(), 'gondel', yaw);
    // Kranbahn über den Schränken mit Laufkatze über dem Trafo
    span(1.6, 7.9, 3.8, 3.9, 1.05, 1.15, M.dark(), 'gondel', yaw);
    span(6.75, 7.25, 3.45, 3.8, 0.9, 1.3, M.red(), 'gondel', yaw);
    // Umrichter-Schränke auf dem Boden neben dem Generator
    for (let k = 0; k < 3; k++) span(3.3 + k * 0.8, 3.3 + k * 0.8 + 0.78, 0.69, 2.89, 1.25, 1.95, M.cab(), 'umrichter', yaw);
    // Transformator am Heck: Kessel, Kühlrippen an beiden Seiten, Durchführungen oben
    span(6.3, 7.9, 0.69, 2.59, -1.15, 1.15, M.dark(), 'trafo', yaw);
    for (let k = 0; k < 7; k++) for (const z of [-1, 1]) span(6.45 + k * 0.2, 6.49 + k * 0.2, 0.9, 2.4, z < 0 ? -1.4 : 1.15, z < 0 ? -1.15 : 1.4, M.dark(), 'trafo', yaw);
    for (const z of [-0.6, 0, 0.6]) yaw.add(at(mesh(new T.CylinderGeometry(0.08, 0.12, 0.5, 14), M.cab(), 'trafo'), 6.65, 2.84, z));
    // Rückkühler auf dem Dach (passiv): Grundrahmen, Seitenwände, Lamellen, Deckel
    {
      const c = new T.Group(); c.position.set(6.6, NH, 0); yaw.add(c);
      for (const z of [-1.6, 1.5]) span(-1.3, 1.3, 0, 0.12, z, z + 0.1, M.steel(), 'kuehlung', c);
      for (const z of [-1.6, 1.5]) span(-1.3, 1.3, 0.12, 2.67, z, z + 0.1, M.paint(), 'kuehlung', c);
      for (const x of [-1, 1]) for (const y of [[0.12, 0.2], [2.59, 2.67]]) span(x < 0 ? -1.3 : 1.2, x < 0 ? -1.2 : 1.3, y[0], y[1], -1.5, 1.5, M.steel(), 'kuehlung', c);
      for (let k = 0; k < 16; k++) { const z = -1.4 + k * (2.8 / 15); span(-1.2, 1.2, 0.15, 2.64, z - 0.015, z + 0.015, M.steel(), 'kuehlung', c); }
      span(-1.3, 1.3, 2.67, 2.77, -1.6, 1.6, M.paint(), 'kuehlung', c);
      for (const z of [-0.6, 0.6]) yaw.add(at(mesh(new T.CylinderGeometry(0.08, 0.08, 0.5, 12), M.steel(), 'kuehlung'), 5.6, NH - 0.1, z)); // Leitungen durchs Dach
    }
    // Dachluke und Geländer
    span(0.6, 1.6, NH, NH + 0.12, -0.45, 0.45, M.paint(), 'gondel', yaw);
    for (const z of [-1.55, 1.55]) {
      span(0.2, 4.2, NH + 1.0, NH + 1.04, z - 0.02, z + 0.02, M.steel(), 'gondel', yaw);
      for (let k = 0; k < 5; k++) yaw.add(at(mesh(new T.CylinderGeometry(0.02, 0.02, 1.0, 6), M.steel(), 'gondel'), 0.22 + k * 0.99, NH + 0.5, z));
    }
    // Windmessung über dem Kühler: Mast mit Schalenkreuz und Windfahne, Mast mit Ultraschallsensor
    const cups = new T.Group();
    for (const [z, kind] of [[-1.2, 'cup'], [1.2, 'us']]) {
      const g = new T.Group(); g.position.set(4.6, NH, z); yaw.add(g);
      g.add(at(mesh(new T.CylinderGeometry(0.05, 0.07, 3.0, 10), M.paint(), 'messung'), 0, 1.5, 0));
      if (kind === 'cup') {
        g.add(at(mesh(new T.CylinderGeometry(0.03, 0.03, 0.12, 8), M.steel(), 'messung'), 0, 3.06, 0));
        cups.position.y = 3.14; g.add(cups);
        for (let k = 0; k < 3; k++) {
          const a = k / 3 * Math.PI * 2, arm = at(mesh(box(0.3, 0.02, 0.02), M.paint(), 'messung'), Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16); arm.rotation.y = -a; cups.add(arm);
          const cup = at(mesh(new T.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.paint(), 'messung'), Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36); cup.rotation.set(0, -a, Math.PI / 2); cups.add(cup);
        }
        // Windfahne an einem Querarm unterhalb des Schalenkreuzes
        span(-0.02, 0.5, 2.7, 2.73, -0.015, 0.015, M.steel(), 'messung', g);
        span(0.5, 0.52, 2.62, 2.9, -0.015, 0.015, M.steel(), 'messung', g);
        span(0.52, 0.9, 2.66, 2.86, -0.008, 0.008, M.paint(), 'messung', g);
      } else {
        g.add(at(mesh(new T.CylinderGeometry(0.12, 0.12, 0.08, 16), M.paint(), 'messung'), 0, 3.04, 0));
        for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; g.add(at(mesh(new T.CylinderGeometry(0.015, 0.015, 0.3, 6), M.dark(), 'messung'), Math.cos(a) * 0.09, 3.23, Math.sin(a) * 0.09)); }
        g.add(at(mesh(new T.CylinderGeometry(0.12, 0.12, 0.06, 16), M.paint(), 'messung'), 0, 3.41, 0));
      }
    }
    // Gefahrenfeuer „W, rot“ als höchster Punkt auf dem Kühlerdeckel
    for (const z of [-1.3, 1.3]) {
      yaw.add(at(mesh(new T.CylinderGeometry(0.04, 0.05, 0.55, 8), M.paint(), 'befeuerung'), 7.6, NH + 2.77 + 0.275, z));
      const l = at(mesh(new T.SphereGeometry(0.15, 14, 10), M.lamp(), 'befeuerung'), 7.6, NH + 2.77 + 0.55 + 0.13, z); l.userData.lamp = 'dach'; yaw.add(l);
    }
    yaw.userData.cups = cups;
  }

  /* ---------- Triebstrang (um 5° geneigt) ----------
     Achse = x. Dreipunktlagerung: Hauptlager vorn auf dem Lagerbock, Getriebe hinten über zwei Stützen auf den Seitenwangen. */
  const tilt = new T.Group(); tilt.position.set(0.5, 2.2, 0); tilt.rotation.z = TH; yaw.add(tilt);
  const HX = -8.1; // Nabenmitte auf der Wellenachse
  const fast = new T.Group(); // schnelle Welle (Bremsscheibe, Kupplung)
  {
    tilt.add(at(mesh(cylX(0.62, 0.5, 3.45, 48), M.steel(), 'welle'), (-5.7 - 2.25) / 2, 0, 0)); // Hauptwelle: Nabenflansch bis Getriebe
    tilt.add(at(mesh(cylX(1.1, 1.1, 1.2, 64), M.cast(), 'welle'), -4.4, 0, 0)); // Hauptlagergehäuse
    bolts(tilt, 'welle', 36, 0.9, -3.8, 'x', 0.08, 1.4);
    // Getriebe: zwei Planetenstufen, Stirnradstufe mit versetzter schneller Welle
    tilt.add(at(mesh(cylX(1.45, 1.45, 1.25, 72), M.steel(), 'getriebe'), -1.625, 0, 0));
    tilt.add(at(mesh(cylX(1.2, 1.2, 0.95, 64), M.steel(), 'getriebe'), -0.525, 0, 0));
    span(-0.05, 1.05, -0.55, 1.35, -0.95, 0.95, M.steel(), 'getriebe', tilt, 0.12);
    bolts(tilt, 'getriebe', 44, 1.3, -2.25, 'x', -0.08, 1.3);
    tilt.add(at(mesh(new T.TorusGeometry(1.45, 0.05, 8, 72).rotateY(Math.PI / 2), M.dark(), 'getriebe'), -1.0, 0, 0));
    // Drehmomentstützen: Gussarme seitlich, ruhen über Elastomerlager auf den Seitenwangen (Oberkante 1,70 m)
    const armY = (1.76 - 2.2 - (-1.625) * sT) / cT; // Unterkante so, dass sie in der Gondel auf 1,76 m liegt
    for (const z of [-1, 1]) {
      span(-2.0, -1.25, armY, armY + 0.48, z < 0 ? -1.85 : 1.38, z < 0 ? -1.38 : 1.85, M.cast(), 'getriebe', tilt, 0.05);
      const [px, py] = T2Y(-1.625, armY); span(px - 0.32, px + 0.32, 1.7, py, z < 0 ? -1.85 : 1.55, z < 0 ? -1.55 : 1.85, M.dark(), 'getriebe', yaw);
    }
    // schnelle Welle mit Bremsscheibe und Kupplung
    fast.position.set(1.05, 0.9, 0); tilt.add(fast);
    fast.add(at(mesh(cylX(0.11, 0.11, 2.0), M.steel(), 'bremse'), 1.0, 0, 0));
    fast.add(at(mesh(cylX(0.6, 0.6, 0.07, 56), M.steel(), 'bremse'), 0.35, 0, 0));
    fast.add(at(mesh(cylX(0.24, 0.24, 0.35, 32), M.dark(), 'bremse'), 1.125, 0, 0));
    // Bremssattel greift über den Scheibenrand, gehalten von einer Konsole am Getriebe
    span(1.27, 1.53, 1.36, 1.62, -0.18, 0.18, M.red(), 'bremse', tilt);
    span(1.05, 1.27, 1.45, 1.6, -0.12, 0.12, M.steel(), 'bremse', tilt);
    // Generator: Ständer, radiale Kühlrippen, Lagerschilde, Schleifringgehäuse, Fußplatte
    const gen = new T.Group(); gen.position.set(3.7, 0.9, 0); tilt.add(gen);
    gen.add(mesh(cylX(0.95, 0.95, 2.4, 64), M.dark(), 'generator'));
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const r = at(mesh(box(2.1, 0.12, 0.04), M.dark(), 'generator'), 0, Math.cos(a) * 1.01, Math.sin(a) * 1.01); r.rotation.x = a; gen.add(r); }
    for (const x of [-1.14, 1.14]) gen.add(at(mesh(cylX(1.0, 1.0, 0.12, 64), M.copper(), 'generator'), x, 0, 0));
    span(1.2, 1.85, -0.4, 0.4, -0.4, 0.4, M.cab(), 'generator', gen, 0.05);
    span(-1.0, 1.0, -1.35, -0.93, -0.8, 0.8, M.cast(), 'generator', gen, 0.04); // Fußplatte unter dem Ständer
    // Generatorböcke mit Gummilagern vom Gitterrost bis unter die Fußplatte
    for (const lx of [-0.65, 0.65]) {
      const [px, py] = T2Y(3.7 + lx, 0.9 - 1.35);
      span(px - 0.2, px + 0.2, 0.69, py - 0.06, -0.7, 0.7, M.cast(), 'generator', yaw);
      span(px - 0.2, px + 0.2, py - 0.06, py + 0.01, -0.7, 0.7, M.dark(), 'generator', yaw);
    }
  }
  const rotor = new T.Group(); rotor.position.set(HX, 0, 0); tilt.add(rotor);
  const blades = [], pitchG = [];
  {
    // Blattachsen: je Arm um 120° versetzt, 4° Konus gegen den Wind
    const axes = [0, 1, 2].map((k) => new T.Vector3(-Math.sin(4 * D), Math.cos(4 * D), 0).applyAxisAngle(new T.Vector3(1, 0, 0), -k * 2 * Math.PI / 3));
    // Spinner (Hülle) mit Durchbrüchen für die Blätter
    const sp = []; for (let i = 0; i <= 28; i++) { const t = i / 28, x = -3.05 + t * 5.47; const r = x < 0.8 ? 2.85 * Math.sqrt(Math.max(0, 1 - ((x - 0.8) / 3.85) ** 2)) : 2.85; sp.push(new T.Vector2(Math.max(r, 0.001), x)); }
    const sgi = new T.LatheGeometry(sp, 128).rotateZ(-Math.PI / 2).toNonIndexed(); // Achse entlang x, Spitze gegen den Wind (−x)
    const SP = sgi.attributes.position, keep = [], c = new T.Vector3(), v = new T.Vector3();
    for (let i = 0; i < SP.count; i += 3) {
      c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(v.fromBufferAttribute(SP, i + j)); c.multiplyScalar(1 / 3);
      if (!axes.some((d) => { const t = c.dot(d); return t > 0 && c.clone().addScaledVector(d, -t).length() < 1.62; })) keep.push(i);
    }
    const sg = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) {
      const a = sgi.attributes[k], arr = new Float32Array(keep.length * 3 * a.itemSize);
      keep.forEach((i, n) => { for (let j = 0; j < 3 * a.itemSize; j++) arr[n * 3 * a.itemSize + j] = a.array[i * a.itemSize + j]; });
      sg.setAttribute(k, new T.BufferAttribute(arr, a.itemSize));
    }
    const spin = mesh(sg, M.shell(), 'nabe', { shell: true }); rotor.add(spin);
    const ed = new T.LineSegments(new T.EdgesGeometry(sg, 30), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); spin.add(ed); spin.userData.edges = ed;
    // Nabe als ein Gussteil: Kugelkörper, Flansch zur Welle, drei Hälse für die Pitchlager
    const hubMat = M.cast();
    rotor.add(mesh(new T.SphereGeometry(1.8, 48, 32), hubMat, 'nabe'));
    rotor.add(at(mesh(cylX(1.25, 1.25, 1.2, 64), hubMat, 'nabe'), 1.8, 0, 0));
    bolts(rotor, 'nabe', 48, 1.1, 2.4, 'x', 0.08, 1.4);
    // Pitchschränke mit Batterien vorn an der Nabe, je auf einer Konsole
    for (let k = 0; k < 3; k++) {
      const a = k * 2 * Math.PI / 3 + Math.PI / 3, g = new T.Group(); g.rotation.x = a; rotor.add(g);
      span(-2.37, -1.93, 0.62, 1.18, -0.24, 0.24, M.cab(), 'nabe', g, 0.03);
      g.add(at(mesh(cylX(0.06, 0.06, 0.4, 10), M.steel(), 'nabe'), -1.73, 0.9, 0));
    }
    for (let k = 0; k < 3; k++) {
      const arm = new T.Group(); arm.rotation.x = -k * 2 * Math.PI / 3; rotor.add(arm);
      const cone = new T.Group(); cone.rotation.z = 4 * D; arm.add(cone); // Konus 4°: Lager und Blatt gemeinsam
      cone.add(at(mesh(new T.CylinderGeometry(1.52, 1.52, 0.95, 64), hubMat, 'nabe'), 0, 1.275, 0)); // Hals (Teil des Gussteils)
      cone.add(at(mesh(new T.CylinderGeometry(1.6, 1.6, 0.35, 64), M.steel(), 'nabe'), 0, 1.75 + 0.175, 0)); // Pitchlager
      const pg = new T.Group(); pg.position.y = 2.1; cone.add(pg); pitchG.push(pg);
      const b = mesh(bladeGeo(T), M.blade(), 'blatt'); pg.add(b); blades.push(b);
      bolts(pg, 'blatt', 54, 1.38, 0, 'y', 0.06, 1.2); // Blattbolzen innen an der Wurzel
    }
  }

  /* ---------- Windpartikel ---------- */
  const NP = 1100, pos = new Float32Array(NP * 3), seed = new Float32Array(NP);
  const reseed = (i, x) => { pos[i * 3] = x; pos[i * 3 + 1] = 20 + Math.random() * 270; pos[i * 3 + 2] = (Math.random() - 0.5) * 300; seed[i] = 0.85 + Math.random() * 0.3; };
  for (let i = 0; i < NP; i++) reseed(i, -280 + Math.random() * 560);
  // Jeder Partikel ist ein kurzer Streifen (Kopf + Schweif), Länge folgt der Geschwindigkeit
  const seg = new Float32Array(NP * 6), sal = new Float32Array(NP * 2);
  for (let i = 0; i < NP; i++) { sal[i * 2] = 1; sal[i * 2 + 1] = 0; }
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(seg, 3)); pg.setAttribute('a', new T.BufferAttribute(sal, 1));
  const pmat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uO: { value: 0.5 } },
    vertexShader: 'attribute float a; varying float vA; void main(){ vA = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uO; varying float vA; void main(){ gl_FragColor = vec4(vec3(.62,.78,1.) * vA * uO, 1.); }',
  });
  const pts = new T.LineSegments(pg, pmat); pts.frustumCulled = false; world.add(pts);
  const writeSeg = (i, len) => { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; seg.set([x, y, z, x - len, y, z], i * 6); };
  for (let i = 0; i < NP; i++) writeSeg(i, 4);

  /* ---------- Ölleitung vom Getriebe zum Kühler (an der freien Seite entlang) ---------- */
  {
    const oil = new T.CatmullRomCurve3([[0.0, 2.24, -1.2], [0.4, 2.9, -1.62], [2.5, 3.55, -1.75], [5.2, 3.6, -1.7], [5.6, 3.65, -0.6]].map((q) => new T.Vector3(...q)));
    yaw.add(reg(new T.Mesh(new T.TubeGeometry(oil, 48, 0.06, 8), M.dark()), 'kuehlung'));
  }

  /* ---------- Schatten ---------- */
  world.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.lamp; o.receiveShadow = true; } });
  {
    const sg = new T.Mesh(new T.CircleGeometry(300, 96).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.42, transparent: true, depthWrite: false }));
    sg.position.y = 0.02; sg.receiveShadow = true; sg.renderOrder = 3; world.add(sg);
  }

  /* ---------- Hervorheben ---------- */
  const ORANGE = new T.Color(0xff7a1a), HOVER = new T.Color(0xffc48a);
  let selId = null, hovId = null;
  function paintSel() {
    for (const [id, p] of Object.entries(PARTS)) for (const m of p.mats) {
      if (m.userData.lampMat) continue;
      if (id === selId) { m.emissive.copy(ORANGE); m.emissiveIntensity = 0.55; }
      else if (id === hovId) { m.emissive.copy(HOVER); m.emissiveIntensity = 0.28; }
      else { m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = 0; }
    }
    needs = true;
  }
  // Lampenmaterial: eigenes Leuchten, nicht überschreiben
  PARTS.befeuerung.meshes.forEach((m) => { if (m.userData.lamp) m.material.userData.lampMat = true; });

  /* ---------- Kamera ---------- */
  const HOME = { t: new T.Vector3(0, 118, 0), p: new T.Vector3(-250, 150, 330) };
  camera.position.copy(HOME.p); controls.target.copy(HOME.t); controls.update();
  let fly = null;
  function flyTo(t, p, ms = 1100) { fly = { t0: performance.now(), ms, a: { t: controls.target.clone(), p: camera.position.clone() }, b: { t, p } }; needs = true; }
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const tmpBox = new T.Box3(), tmpV = new T.Vector3(), tmpS = new T.Sphere();
  function partBox(id) {
    tmpBox.makeEmpty(); world.updateMatrixWorld(true);
    for (const m of PARTS[id].meshes) tmpBox.expandByObject(m);
    return tmpBox;
  }
  // Blickrichtung (von der Szene aus zur Kamera) und Abstand je Bauteil; Mittelpunkt sonst aus der Hüllkugel
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const VIEW = {
    blatt: { c: () => rotor.getWorldPosition(V3()), dir: [-1, 0.18, 0.42], d: 250 },
    nabe: { dir: [-1, 0.3, -0.3], d: 24 },
    welle: { dir: [-0.35, 0.5, -1], d: 14 },
    getriebe: { dir: [-0.3, 0.5, -1], d: 15 },
    bremse: { dir: [0.15, 0.15, -1], d: 8 },
    generator: { dir: [0.08, 0.07, -1], d: 11 },
    umrichter: { dir: [0.25, 0.45, 1], d: 13 },
    trafo: { dir: [0.75, 0.28, -1], d: 12 },
    kuehlung: { dir: [0.6, 0.6, -1], d: 17 },
    messung: { dir: [0.2, 0.45, -1], d: 13 },
    befeuerung: { c: () => V3(0, 140, 0), dir: [-0.62, 0.12, 1], d: 290 },
    azimut: { dir: [-0.35, -0.5, -1], d: 13 },
    gondel: { c: () => yaw.localToWorld(V3(1.2, 2, 0)), dir: [0.7, 0.5, -1], d: 30 },
    turm: { c: () => V3(0, 85, 0), dir: [-0.62, 0.2, 1], d: 360 },
    fundament: { c: () => V3(0, 0, 0), dir: [0.55, 0.6, 0.8], d: 50 },
    netz: { c: () => V3(-2, 0, 10), dir: [-0.7, 0.55, 0.8], d: 42 },
  };
  function focus(id) {
    if (!id) { home(); return; }
    const v = VIEW[id] || {}; let c, d = v.d;
    if (v.c) c = v.c(); else { partBox(id).getBoundingSphere(tmpS); c = tmpS.center.clone(); d = d || Math.max(9, tmpS.radius * 3.4); }
    const dir = v.dir ? V3(...v.dir).normalize() : camera.position.clone().sub(controls.target).normalize();
    flyTo(c, c.clone().addScaledVector(dir, d));
  }
  function home() { flyTo(HOME.t.clone(), HOME.p.clone()); }

  /* ---------- Punkte ---------- */
  const anchor = {};
  const fixedAnchor = (id) => { partBox(id).getCenter(tmpV); return tmpV.clone(); };
  for (const id of ORDER) if (PARTS[id]) anchor[id] = fixedAnchor(id);
  anchor.turm = new T.Vector3(0, 70, 0); anchor.fundament = new T.Vector3(0, 0.6, 9); anchor.netz = new T.Vector3(-4.7, 3.2, 0);
  anchor.befeuerung = null; anchor.blatt = null; anchor.nabe = null; anchor.gondel = null;
  const lampDach = PARTS.befeuerung.meshes.find((m) => m.userData.lamp === 'dach');
  const nacC = new T.Vector3();
  const dyn = {
    blatt: () => blades[0].localToWorld(tmpV.set(0, 46, 0)),
    nabe: () => rotor.localToWorld(tmpV.set(-2.2, 0, 0)),
    gondel: () => yaw.localToWorld(tmpV.set(1.8, NH + 0.1, NW / 2)),
    befeuerung: () => lampDach.getWorldPosition(tmpV),
  };
  // Punkte erst ab dieser Kameranähe zeigen, damit sie sich in der Gesamtansicht nicht stapeln
  const DOTR = { gondel: 150, befeuerung: 150, netz: 150 }; INNER.forEach((id) => { DOTR[id] = 70; });
  const dotEls = {}; dots.querySelectorAll('button').forEach((b) => { dotEls[b.dataset.p] = b; });

  /* ---------- Zeiger: Auswählen und Hover ---------- */
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  let xray = 0, xrayT = 0, down = null;
  function pick(e) {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickables, false);
    for (const h of hits) { if (h.object.userData.shell && xray > 0.5) continue; if (!h.object.visible) continue; return h.object.userData.part; }
    return null;
  }
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
    if (moved > 6) return; const id = pick(e); onPick(id);
  });
  let hovQ = null;
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) hovQ = e; });
  canvas.addEventListener('pointerleave', () => { hovQ = null; if (hovId) { dotEls[hovId] && dotEls[hovId].classList.remove('hov'); hovId = null; paintSel(); canvas.style.cursor = ''; } });
  canvas.addEventListener('mouseleave', () => { hovQ = null; if (hovId) { dotEls[hovId] && dotEls[hovId].classList.remove('hov'); hovId = null; paintSel(); canvas.style.cursor = ''; } });
  controls.addEventListener('start', () => { fly = null; });
  controls.addEventListener('change', () => { needs = true; });

  /* ---------- Größe, Sichtbarkeit, Vollbild ---------- */
  const coarse = matchMedia('(pointer: coarse)').matches;
  let full = false;
  function setFull(on) {
    full = on; controls.enableZoom = on || !coarse; controls.enabled = on || !coarse;
    canvas.style.touchAction = controls.enabled ? 'none' : 'pan-y';
    needs = true;
  }
  canvas.addEventListener('wheel', (e) => { if (!full && !e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); }, { capture: true, passive: true });
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); needs = true;
  }
  new ResizeObserver(resize).observe(stage); resize();
  let visible = true, running = false;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; kick(); }, { rootMargin: '100px' }).observe(stage);
  document.addEventListener('visibilitychange', kick);

  /* ---------- Betrieb ---------- */
  let wind = betrieb(9), nNow = 0, pitchNow = 0, ang = 0, angFast = 0, vNow = wind.v;
  let aInd = 0.25;
  function setWind(b) {
    wind = b;
    // Axialer Induktionsfaktor aus cP = 4a(1−a)² (Strahltheorie), kleine Lösung
    let lo = 0, hi = 1 / 3; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (4 * m * (1 - m) ** 2 < b.cp) lo = m; else hi = m; } aInd = lo;
    kick();
  }

  /* ---------- Schleife ---------- */
  let last = performance.now(); const pf = { n: 0, s: 0 };
  function kick() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
  const hubW = new T.Vector3();
  function loop(now) {
    if (!visible || document.hidden) { running = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // Auflösung passt sich an: ruckelt es, rendert die Szene etwas gröber, sonst wieder scharf
    pf.n++; pf.s += dt;
    if (pf.n >= 60) { const avg = pf.s / pf.n; pf.n = 0; pf.s = 0;
      if (avg > 1 / 45 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); }
      else if (avg < 1 / 100 && dpr < DPR) { dpr = Math.min(DPR, dpr + 0.25); renderer.setPixelRatio(dpr); resize(); } }
    // Drehzahl und Pitch folgen dem Wind mit Trägheit
    nNow += (wind.n - nNow) * Math.min(1, dt * 0.6); pitchNow += Math.sign(wind.pitch - pitchNow) * Math.min(Math.abs(wind.pitch - pitchNow), dt * 7);
    vNow += (wind.v - vNow) * Math.min(1, dt * 1.5);
    if (MOTION) {
      ang += nNow * 2 * Math.PI / 60 * dt; rotor.rotation.x = ang; // im Uhrzeigersinn, von vorn gesehen
      angFast += nNow * 121.5 * 2 * Math.PI / 60 * dt; fast.rotation.x = angFast % (Math.PI * 2);
      yaw.userData.cups.rotation.y -= vNow * 1.6 * dt;
    }
    pitchG.forEach((p) => { p.rotation.y = -pitchNow * D; }); // Vorderkante dreht in den Wind
    // Lampen: „Feuer W, rot“ 1 s an, 0,5 s aus, 1 s an, 1,5 s aus
    const ph = (now / 1000) % 4, on = ph < 1 || (ph >= 1.5 && ph < 2.5);
    for (const m of PARTS.befeuerung.meshes) if (m.userData.lamp) m.material.emissiveIntensity = m.userData.lamp === 'turm' ? 1.2 : (on ? 1.6 : 0.05);
    // Partikel: Strömung bremst im Rotor ab (Strahltheorie: Scheibe 1−a, Nachlauf 1−2a)
    rotor.getWorldPosition(hubW);
    if (MOTION) {
      const R2 = 81.5 * 81.5;
      for (let i = 0; i < NP; i++) {
        const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
        const rr = (y - hubW.y) ** 2 + z * z; let f = 1;
        if (rr < R2 * 1.1) { const s = (1 + Math.tanh((x - hubW.x) / 28)) / 2; f = 1 - aInd * (1 + s) * Math.min(1, (R2 * 1.1 - rr) / (R2 * 0.25)); }
        pos[i * 3] = x + vNow * f * seed[i] * dt * 2.2; // 2,2-fach beschleunigt, damit man die Strömung sieht
        if (pos[i * 3] > 280) reseed(i, -280);
        writeSeg(i, vNow * f * seed[i] * 0.9);
      }
      pg.attributes.position.needsUpdate = true;
    }
    pmat.uniforms.uO.value = Math.min(0.5, 0.1 + vNow / 30) * (wind.v < 0.5 ? 0 : 1);
    // Kamera-Flug
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / fly.ms), e = ease(k);
      controls.target.lerpVectors(fly.a.t, fly.b.t, e); camera.position.lerpVectors(fly.a.p, fly.b.p, e);
      if (k >= 1) fly = null;
    }
    controls.update();
    shadowFit(controls.target, camera.position.distanceTo(controls.target));
    // Hülle durchsichtig, sobald man nahe an der Gondel ist oder ein Innenteil gewählt hat
    yaw.localToWorld(nacC.set(1.8, 2, 0));
    const dN = camera.position.distanceTo(nacC);
    xrayT = (dN < 75 || (selId && (INNER.has(selId) || selId === 'nabe' || selId === 'welle'))) ? 1 : 0;
    xray += (xrayT - xray) * Math.min(1, dt * 5);
    XR.value = xray;
    for (const s of shells) {
      s.material.depthWrite = xray < 0.5; s.castShadow = xray < 0.5;
      if (s.userData.edges) s.userData.edges.material.opacity = 0.16 * xray;
    }
    // Hover
    if (hovQ) { const id = pick(hovQ); hovQ = null; if (id !== hovId) { if (dotEls[hovId]) dotEls[hovId].classList.remove('hov'); hovId = id; if (dotEls[id]) dotEls[id].classList.add('hov'); paintSel(); canvas.style.cursor = id ? 'pointer' : ''; } }
    renderer.render(scene, camera);
    // Punkte projizieren
    const W = stage.clientWidth, H = stage.clientHeight;
    for (const id of ORDER) {
      const el = dotEls[id]; const p = dyn[id] ? dyn[id]() : anchor[id]; if (!p || !el) continue;
      const show = id === selId || id === hovId || camera.position.distanceTo(p) < (DOTR[id] ?? 1e9);
      tmpV.copy(p).project(camera);
      const vis = show && tmpV.z < 1 && Math.abs(tmpV.x) < 1.05 && Math.abs(tmpV.y) < 1.05;
      el.classList.toggle('vis', vis);
      if (vis) el.style.transform = `translate3d(${((tmpV.x + 1) / 2 * W).toFixed(1)}px,${((1 - tmpV.y) / 2 * H).toFixed(1)}px,0)`;
    }
    needs = false;
    requestAnimationFrame(loop);
  }
  kick();

  return {
    highlight(id) { selId = id; paintSel(); },
    focus, home,
    dolly(f) { const d = camera.position.clone().sub(controls.target); const n = Math.min(controls.maxDistance, Math.max(controls.minDistance, d.length() * f)); flyTo(controls.target.clone(), controls.target.clone().add(d.setLength(n)), 500); },
    setWind, setFull,
  };
}

/* Rotorblatt: 79,7 m, Profilschnitte von runder Wurzel zu dünnem Profil, Verwindung, Vorbiegung, rot-grau-rote Spitze */
function bladeGeo(T) {
  const L = 79.7, R0 = 0;
  const lerpTab = (tab, r) => { for (let i = 1; i < tab.length; i++) if (r <= tab[i][0]) { const [a, va] = tab[i - 1], [b, vb] = tab[i]; const t = (r - a) / (b - a); const s = t * t * (3 - 2 * t); return va + (vb - va) * (i === 1 || i === tab.length - 1 ? t : s * 0.5 + t * 0.5); } return tab[tab.length - 1][1]; };
  // Radius ab Blattwurzel (Wurzel sitzt 2,1 m vor Nabenmitte, Spitze dann bei ca. 81,5 m)
  const CH = [[0, 3.0], [1.6, 3.0], [8.2, 4.15], [18, 3.6], [33, 2.75], [48, 2.0], [60, 1.5], [69.45, 1.11], [76.5, 0.7], [79.2, 0.32], [79.7, 0.08]];
  const TH = [[0, 1.0], [1.6, 1.0], [8.2, 0.42], [18, 0.3], [33, 0.24], [48, 0.21], [79.7, 0.18]];
  const TW = [[0, 14], [8.2, 13], [18, 8], [33, 4], [48, 1.8], [79.7, -1]];
  const st = [];
  for (let r = 0; r < L; r += r < 10 ? 0.5 : r > 72 ? 0.5 : 1.5) st.push(r);
  st.push(L);
  // Farbfelder an der Spitze: je 6 m, rot-grau-rot (doppelte Ringe für harte Kanten)
  const bands = [L - 18, L - 12, L - 6];
  const rs = []; st.forEach((r) => rs.push(r));
  bands.forEach((b) => { rs.push(b - 1e-4); rs.push(b + 1e-4); });
  rs.sort((a, b) => a - b);
  const N = 56, pos = [], col = [], idx = [];
  const red = [0.78, 0.06, 0.14], grey = [0.78, 0.79, 0.78], white = [0.91, 0.92, 0.9];
  const colAt = (r) => { const d = L - r; if (d < 6) return red; if (d < 12) return grey; if (d < 18) return red; return white; };
  rs.forEach((r) => {
    const c = lerpTab(CH, r), t = lerpTab(TH, r), tw = lerpTab(TW, r) * Math.PI / 180;
    const bend = 3.95 * Math.pow(r / L, 2); // Vorbiegung gegen den Wind (−x)
    const circ = Math.min(1, Math.max(0, (t - 0.45) / 0.55)); const cb = circ * circ * (3 - 2 * circ);
    const ax = 0.32; // Pitchachse bei 32 % Profiltiefe
    const cs = Math.cos(tw), sn = Math.sin(tw), co = colAt(r);
    for (let k = 0; k < N; k++) {
      const ph = k / N * Math.PI * 2, u = (1 - Math.cos(ph)) / 2, up = ph <= Math.PI ? 1 : -1;
      const yt = 5 * t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
      const camber = 0.022 * 4 * u * (1 - u) * (1 - cb);
      let zA = (u - ax) * c, xA = (up * yt + camber) * c; // Profil: z entlang Sehne (Vorderkante −z, danach gespiegelt), x Dicke (Druckseite −x)
      const zC = -Math.cos(ph) * c / 2, xC = up * Math.sin(Math.abs(ph <= Math.PI ? ph : 2 * Math.PI - ph)) * c / 2;
      let z = zA + (zC - zA) * cb, x = xA + (xC - xA) * cb;
      // Verwindung um die Blattachse (y)
      const x2 = x * cs + z * sn, z2 = -x * sn + z * cs;
      pos.push(x2 - bend, R0 + r, -z2); col.push(...co); // gespiegelt: Vorderkante +z (Drehung im Uhrzeigersinn)
    }
  });
  const rings = rs.length;
  for (let i = 0; i < rings - 1; i++) for (let k = 0; k < N; k++) {
    const a = i * N + k, b = i * N + (k + 1) % N, c2 = (i + 1) * N + k, d = (i + 1) * N + (k + 1) % N;
    idx.push(a, b, c2, b, d, c2);
  }
  // Spitze schließen
  const tipC = pos.length / 3; const lastR = (rings - 1) * N; let cx = 0, cz = 0;
  for (let k = 0; k < N; k++) { cx += pos[(lastR + k) * 3]; cz += pos[(lastR + k) * 3 + 2]; }
  pos.push(cx / N, L + 0.02, cz / N); col.push(...red);
  for (let k = 0; k < N; k++) idx.push(lastR + k, lastR + (k + 1) % N, tipC);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
