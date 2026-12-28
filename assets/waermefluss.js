/* Energie-Lagebild – fließende Wärme in den Statistiken.
   Was im Wärmebild (waermebild.js) zwischen den Stunden fließt, fließt hier in Säulen, Flächen, Strömen und Ländern: Form, Größe,
   Beschriftung und Achsen bleiben unverändert, nur die Farbe im Inneren verläuft und wandert langsam wie Wärme.
   So geht es: Die markierten Formen (.wf) werden einmal auf eine Leinwand hinter der Grafik gezeichnet, ihre Farben weichgezeichnet
   und in jedem Bild leicht verschoben abgetastet; der Umriss kommt immer scharf aus der Zeichnung.
   Aufruf aus app.js: FLUSS.lege(kasten, { … }). Alle Grafiken teilen sich einen WebGL-Kontext, gerechnet wird nur, was zu sehen ist.
   Ausschalten: Knopf „Fließende Farben“ (Klasse fluss-aus am html), dann stehen wieder die klaren Einzelfarben da. */
window.FLUSS = (() => {
  const root = document.documentElement, KEY = 'lagebild-fluss';
  const lies = () => { try { return localStorage.getItem(KEY) !== 'aus'; } catch { return true; } };
  let gewollt = lies(), an = gewollt && !RUHE.an, gl = null, U = null, glc = null, raf = 0, zuletzt = 0;
  root.classList.toggle('fluss-aus', !an);
  const FS = `precision highp float;
varying vec2 v;uniform sampler2D uS,uF;uniform vec2 uG,uD;uniform vec2 uM;uniform float uT,uA,uL;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.62+n(p*2.1+vec2(3.7,1.9))*.38;}
void main(){
  vec4 s=texture2D(uS,v);if(s.a<.004){gl_FragColor=vec4(0.);return;}
  vec2 p=v*uG,q=p/uM-uD*uT;
  /* die Farbgrenzen wandern um höchstens uA Pixel, die Form nicht */
  vec2 w=vec2(fb(q),fb(q+vec2(7.3,2.1)))-.5;
  vec3 c=texture2D(uF,v+w*2.*uA/uG).rgb;
  /* wärmere und kühlere Schwaden im Inneren, der Farbton bleibt */
  float m=fb(q*1.35+w*1.4+vec2(2.3,uT*.03));
  c*=1.+uL*(m-.52)*2.;c+=c*c*max(0.,m-.56)*uL*1.6;
  gl_FragColor=vec4(min(c,vec3(1.)),1.)*s.a;
}`;
  const starte = () => {
    if (gl) return true;
    try {
      glc = document.createElement('canvas'); glc.width = glc.height = 2;
      gl = glc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power', preserveDrawingBuffer: true }); if (!gl) return false;
      const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      U = {}; ['uS', 'uF', 'uG', 'uD', 'uT', 'uA', 'uL', 'uM'].forEach((k) => { U[k] = gl.getUniformLocation(pr, k); }); gl.uniform1i(U.uS, 0); gl.uniform1i(U.uF, 1);
      glc.addEventListener('webglcontextlost', () => { gl = null; alle.forEach((B) => { B.fertig = false; B.host.classList.remove('wf-an'); }); });
      return true;
    } catch (e) { gl = null; console.info('Wärmefluss ohne WebGL.', e); return false; }
  };
  const neueTextur = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, x]) => gl.texParameteri(gl.TEXTURE_2D, k, x)); return t; };

  /* ---- Formen einer Grafik auf eine Leinwand zeichnen ---- */
  const leinwand = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
  /* eine kleine SVG-Datei nur mit den markierten Formen; Farben und Lage kommen vom Original */
  const svgText = (svg, wahl, w, h, W, H) => {
    const NS = 'http://www.w3.org/2000/svg', aus = document.createElementNS(NS, 'svg'); [['xmlns', NS], ['width', W], ['height', H], ['viewBox', `0 0 ${w} ${h}`]].forEach(([k, x]) => aus.setAttribute(k, x));
    svg.querySelectorAll('defs').forEach((d) => aus.append(d.cloneNode(true)));
    svg.querySelectorAll(wahl).forEach((e) => {
      const m = e.getCTM(), k = e.cloneNode(false), s = getComputedStyle(e); if (!m) return;
      k.removeAttribute('class'); k.removeAttribute('style'); k.setAttribute('transform', `matrix(${m.a},${m.b},${m.c},${m.d},${m.e},${m.f})`); k.setAttribute('opacity', s.opacity);
      if (e.classList.contains('wf-s')) { k.setAttribute('fill', 'none'); k.setAttribute('stroke', s.stroke); k.setAttribute('stroke-width', s.strokeWidth); } else { k.setAttribute('fill', s.fill.replace(/"/g, "'")); k.setAttribute('stroke', 'none'); }
      aus.append(k);
    });
    return new XMLSerializer().serializeToString(aus);
  };
  const alsBild = (text) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text); });
  const kacheln = (B, g, D) => {
    const o = B.host.getBoundingClientRect();
    B.host.querySelectorAll('.wf').forEach((e) => {
      const r = e.getBoundingClientRect(), s = getComputedStyle(e); let deck = 1; for (let x = e; x && x !== B.host; x = x.parentElement) deck *= +getComputedStyle(x).opacity;
      const rad = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((k) => parseFloat(s['border' + k + 'Radius']) || 0);
      g.globalAlpha = deck; g.fillStyle = e.style.backgroundColor; g.beginPath(); const p = [(r.left - o.left) * D, (r.top - o.top) * D, r.width * D, r.height * D];
      if (g.roundRect) g.roundRect(...p, rad.map((x) => x * D)); else g.rect(...p); g.fill();
    });
  };

  /* ---- Farbfeld: verkleinert und weichgezeichnet. Mit Skala wird der Wert gemittelt, nicht die Farbe: zwischen Rot und Grün liegt dann Gelb. ---- */
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const feld = (S, W, H, weich, skala) => {
    const f = Math.min(1, 360 / Math.max(W, H)), w = Math.max(2, Math.round(W * f)), h = Math.max(2, Math.round(H * f)), k = leinwand(w, h), g = k.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(S, 0, 0, w, h); const bild = g.getImageData(0, 0, w, h), d = bild.data, n = w * h, K = skala ? 2 : 4, stufen = skala && skala.map(hex);
    let A = new Float32Array(n * K), Z = new Float32Array(n * K);
    for (let i = 0; i < n; i++) {
      const a = d[i * 4 + 3] / 255; if (a < .02) continue; A[i * K + K - 1] = 1; const c = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
      if (!skala) { A[i * K] = c[0]; A[i * K + 1] = c[1]; A[i * K + 2] = c[2]; continue; }
      let gut = 1e9, t = 0;
      for (let j = 0; j < stufen.length - 1; j++) { const p = stufen[j], q = stufen[j + 1]; let z = 0, l = 0; for (let y = 0; y < 3; y++) { z += (c[y] - p[y]) * (q[y] - p[y]); l += (q[y] - p[y]) ** 2; } const u = Math.max(0, Math.min(1, z / l)); let e = 0; for (let y = 0; y < 3; y++) e += (c[y] - p[y] - u * (q[y] - p[y])) ** 2; if (e < gut) { gut = e; t = (j + u) / (stufen.length - 1); } }
      A[i * K] = t;
    }
    /* drei Durchgänge eines gleitenden Mittels je Richtung sind fast eine Gaußglocke; ein zweiter, weiter Durchgang füllt die Ränder auf */
    const glatt = (X, r) => {
      let a = X, b = new Float32Array(X.length); const lauf = (len, zahl, schritt, quer) => { for (let z = 0; z < zahl; z++) for (let c = 0; c < K; c++) { const o = z * quer * K + c, st = schritt * K; let s = 0; for (let i = -r; i <= r; i++) s += a[o + Math.max(0, Math.min(len - 1, i)) * st]; for (let i = 0; i < len; i++) { b[o + i * st] = s / (2 * r + 1); s += a[o + Math.min(len - 1, i + r + 1) * st] - a[o + Math.max(0, i - r) * st]; } } [a, b] = [b, a]; };
      a = Float32Array.from(X); for (let i = 0; i < 3; i++) { lauf(w, h, 1, w); lauf(h, w, w, 1); } return a;
    };
    const r = Math.max(1, Math.round(weich * f / 1.7)); Z = glatt(A, r); const fern = glatt(A, Math.min(r * 5 + 4, Math.floor(Math.min(w, h) / 2)));
    for (let i = 0; i < n; i++) {
      const a = Z[i * K + K - 1], b = fern[i * K + K - 1], nah = Math.min(1, a / .03), wert = (c) => { const x = a > 1e-4 ? Z[i * K + c] / a : 0, y = b > 1e-4 ? fern[i * K + c] / b : 0; return x * nah + y * (1 - nah); };
      if (skala) { const t = Math.max(0, Math.min(.99999, wert(0))) * (stufen.length - 1), j = Math.floor(t), u = t - j; for (let y = 0; y < 3; y++) d[i * 4 + y] = stufen[j][y] + (stufen[j + 1][y] - stufen[j][y]) * u; } else for (let y = 0; y < 3; y++) d[i * 4 + y] = wert(y);
      d[i * 4 + 3] = 255;
    }
    g.putImageData(bild, 0, 0); return k;
  };

  /* ---- je Grafik ein Eintrag ---- */
  const alle = new Map();
  const io = new IntersectionObserver((es) => { es.forEach((e) => { const B = alle.get(e.target); if (B) { B.sichtbar = e.isIntersecting; if (B.sichtbar && !B.fertig) bereite(B); } }); los(); }, { rootMargin: '60px' });
  const ro = new ResizeObserver((es) => es.forEach((e) => { const B = alle.get(e.target); if (B && B.w && Math.abs(B.w - e.target.clientWidth) + Math.abs(B.h - e.target.clientHeight) > 1) { B.fertig = false; if (B.sichtbar) bereite(B); } }));
  const quelle = (B) => { const s = B.host.querySelector(':scope>svg,:scope>.co2-g>svg'); return s && s.querySelector('.wf') ? s : null; };
  /* wartet, bis Säulen und Linien fertig eingelaufen sind, dann Aufnahme */
  const bereite = (B) => {
    if (!an || !starte()) return; clearTimeout(B.uhr); const nr = ++B.nr; let vorher = null;
    const pruefe = async () => {
      if (nr !== B.nr || !B.sichtbar || !an) return; const svg = quelle(B), host = B.host; if (!svg && !host.querySelector('.wf')) return;
      const w = svg ? svg.clientWidth || svg.getBoundingClientRect().width : host.clientWidth, h = svg ? svg.clientHeight || svg.getBoundingClientRect().height : host.clientHeight; if (w < 8 || h < 8) return;
      const D = Math.min(2, devicePixelRatio || 1, 2600 / Math.max(w, h)), W = Math.round(w * D), H = Math.round(h * D);
      const text = svg ? svgText(svg, '.wf', w, h, W, H) : [...host.querySelectorAll('.wf')].map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height, r.left - host.getBoundingClientRect().left, e.style.backgroundColor].join(); }).join(';');
      if (text !== vorher) { vorher = text; B.uhr = setTimeout(pruefe, 260); return; }
      try {
        const S = leinwand(W, H), g = S.getContext('2d'); let unten = null;
        if (svg) { g.drawImage(await alsBild(text), 0, 0, W, H); if (svg.querySelector('.wf-u')) { unten = leinwand(W, H); unten.getContext('2d').drawImage(await alsBild(svgText(svg, '.wf-u', w, h, W, H)), 0, 0, W, H); } } else kacheln(B, g, D);
        if (nr !== B.nr || !gl) return;
        const F = feld(S, W, H, B.weich * D, B.skala);
        if (B.verlauf) { const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, '#000'); v.addColorStop(1, `rgba(0,0,0,${1 - B.verlauf})`); g.globalCompositeOperation = 'destination-in'; g.fillStyle = v; g.fillRect(0, 0, W, H); }
        B.tS = B.tS || neueTextur(); B.tF = B.tF || neueTextur(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, B.tS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, S);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.tF); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, F);
        const vor = svg || [...host.children].find((e) => e.matches('.wf') || e.querySelector('.wf')); if (B.cv.nextElementSibling !== vor) vor.before(B.cv);
        const o = B.cv.offsetParent ? B.cv.offsetParent.getBoundingClientRect() : host.getBoundingClientRect(), r = (svg || host).getBoundingClientRect();
        B.cv.width = W; B.cv.height = H; B.cv.style.cssText = `left:${r.left - o.left}px;top:${r.top - o.top}px;width:${w}px;height:${h}px`;
        Object.assign(B, { w: host.clientWidth, h: host.clientHeight, W, H, D, unten, fertig: true }); zeichne(B, performance.now()); host.classList.add('wf-an'); los();
      } catch (e) { console.info('Wärmefluss: Grafik bleibt ohne.', e); B.fehler = true; }
    };
    B.uhr = setTimeout(pruefe, 60);
  };
  const zeichne = (B, t) => {
    const { W, H, D } = B; if (glc.width < W || glc.height < H) { glc.width = Math.max(glc.width, W); glc.height = Math.max(glc.height, H); }
    gl.viewport(0, 0, W, H); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, B.tS); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.tF);
    gl.uniform2f(U.uG, W / D, H / D); gl.uniform1f(U.uT, B.bewegt ? t / 1000 : 20); gl.uniform1f(U.uA, B.weite); gl.uniform1f(U.uL, B.glimmen); gl.uniform2f(U.uM, B.mass[0] || B.mass, B.mass[1] || B.mass); gl.uniform2f(U.uD, B.zug[0], B.zug[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const c = B.cv.getContext('2d'); c.clearRect(0, 0, W, H); if (B.unten) c.drawImage(B.unten, 0, 0); c.drawImage(glc, 0, glc.height - H, W, H, 0, 0, W, H);
  };
  /* langsame Bewegung: 30 Bilder je Sekunde reichen und schonen den Akku */
  const bild = (t) => {
    raf = 0; if (!an || !gl) return; let da = false;
    const jetzt = t - zuletzt > 30; if (jetzt) zuletzt = t;
    alle.forEach((B) => { if (!B.sichtbar || !B.fertig || !B.bewegt) return; if (!B.host.isConnected) { alle.delete(B.host); return; } da = true; if (jetzt && !document.hidden) zeichne(B, t); });
    if (da) raf = requestAnimationFrame(bild);
  };
  const los = () => { if (!raf && an) raf = requestAnimationFrame(bild); };

  /* ---- Knopf ---- */
  const knoepfe = new Set();
  const zeige = () => knoepfe.forEach((b) => { if (b.type === 'checkbox') b.checked = gewollt; else b.setAttribute('aria-checked', String(gewollt)); });
  const setze = (x) => { gewollt = x; try { localStorage.setItem(KEY, x ? 'an' : 'aus'); } catch {} stelle(); };
  /* ohne Animationen stehen die klaren Einzelfarben da, die Wahl bleibt gemerkt */
  const stelle = () => { an = gewollt && !RUHE.an; root.classList.toggle('fluss-aus', !an); zeige(); if (an) alle.forEach((B) => { if (B.sichtbar && !B.fertig) bereite(B); }); los(); if (window.WAERMEBILD) WAERMEBILD.wechsel(); };
  const knopf = (b) => { if (!b || knoepfe.has(b)) return; knoepfe.add(b); b.addEventListener(b.type === 'checkbox' ? 'change' : 'click', (e) => { e.stopPropagation(); setze(b.type === 'checkbox' ? b.checked : !gewollt); }); zeige(); };
  addEventListener('ruhe', stelle);
  /* derselbe Schalter klein in jeder Karte, in der etwas fließt */
  const anKarte = (e) => {
    const k = e.closest('.c'), kopf = k && k.querySelector('.c-h'); if (!kopf || k.matches('.st-k') || kopf.querySelector('.fl-btn')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'auto fl-btn'; b.setAttribute('role', 'switch'); b.title = 'Fließende Farben an- oder ausschalten (gilt für alle Karten)'; b.setAttribute('aria-label', 'Fließende Farben');
    b.append(document.createElement('i'), 'Fließend'); const h = kopf.querySelector('h3'); if (h) h.after(b); else kopf.append(b); knopf(b);
  };

  return {
    get an() { return an; }, setze, knopf, anKarte,
    /* weich: Unschärfe der Farben in px, weite: wie weit die Grenzen wandern, glimmen: Stärke der Schwaden, mass: Größe der Schwaden (oder [Länge, Dicke]), zug: Richtung */
    lege(host, { skala = null, weich = 8, weite = 7, glimmen = .16, mass = 64, zug = [0, .16], verlauf = 0, bewegt = true } = {}) {
      if (!host || !('IntersectionObserver' in window)) return; anKarte(host);
      let B = alle.get(host); if (!B) { const cv = document.createElement('canvas'); cv.className = 'wf-cv'; cv.setAttribute('aria-hidden', 'true'); B = { host, cv, nr: 0, sichtbar: false }; alle.set(host, B); host.classList.add('wf-host'); io.observe(host); ro.observe(host); }
      Object.assign(B, { skala, weich, weite, glimmen, mass, zug, verlauf, bewegt, fertig: false }); host.classList.remove('wf-an'); if (B.sichtbar) bereite(B);
    },
    /* solange auf eine einzelne Form gezeigt wird, steht die klare Fassung da */
    halt(host, x) { if (host) host.classList.toggle('wf-halt', !!x); },
  };
})();
