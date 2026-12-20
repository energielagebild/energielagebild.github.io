/* Energie-Lagebild – klares Glas.
   Jede Glaskarte bekommt einen SVG-Filter als backdrop-filter: In der Mitte ist es Milchglas,
   am abgerundeten Rand wölbt es sich wie eine Linse und verschiebt das Bild dahinter (feDisplacementMap),
   die Farben spalten sich dort ganz leicht auf. Der Browser rechnet das beim Scrollen selbst mit,
   deshalb springt nichts. Nur Chromium-Browser (Chrome, Brave, Edge) können SVG-Filter als
   backdrop-filter; andere behalten das bisherige Milchglas. */
const root = document.documentElement;
/* Leistung: Glas wird nur für Karten berechnet, die gerade (fast) im Bild sind. Alles andere hat keinen
   backdrop-filter, denn jeder davon muss bei animiertem Hintergrund in jedem Frame neu gerechnet werden. */
const GLASS = { on: null, ro: null };
const chromium = !!(navigator.userAgentData && navigator.userAgentData.brands && navigator.userAgentData.brands.some((b) => /Chromium/.test(b.brand)));
if (chromium && CSS.supports('backdrop-filter', 'url(#a)')) {
  const NS = 'http://www.w3.org/2000/svg';
  const host = document.createElementNS(NS, 'svg');
  host.setAttribute('aria-hidden', 'true'); host.setAttribute('width', '0'); host.setAttribute('height', '0');
  host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  const defs = document.createElementNS(NS, 'defs'); host.append(defs); document.body.append(host);
  const made = new Map();

  /* Verschiebungskarte: rot = x, grün = y, 128 = keine Verschiebung.
     Profil einer gewölbten Kante: innen flach, zum Rand hin immer steiler (Linse). */
  function mapURL(w, h, r) {
    const k = Math.min(1, 360 / Math.max(w, h)); // Karte in reduzierter Größe, wird glatt hochskaliert
    const W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)), R = r * k, B = Math.min(46 * k, Math.min(W, H) / 3);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    const img = g.createImageData(W, H); const d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = x + .5 - W / 2, py = y + .5 - H / 2;
      const qx = Math.abs(px) - W / 2 + R, qy = Math.abs(py) - H / 2 + R;
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), ml = Math.hypot(mx, my);
      const sd = ml + Math.min(Math.max(qx, qy), 0) - R; // < 0 innen
      let nx = 0, ny = 0;
      if (ml > 0) { nx = mx / ml; ny = my / ml; } else if (qx > qy) nx = 1; else ny = 1;
      nx *= Math.sign(px) || 1; ny *= Math.sign(py) || 1;
      const t = Math.min(1, Math.max(0, -sd / B)); const m = Math.pow(1 - t, 2.2); // 1 am Rand, 0 innen
      const i = (y * W + x) * 4;
      d[i] = 128 - nx * m * 127; d[i + 1] = 128 - ny * m * 127; d[i + 2] = 128; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); return cv.toDataURL('image/png');
  }

  function filterFor(w, h, r) {
    const key = `${w}x${h}r${r}`; if (made.has(key)) return made.get(key);
    const id = 'lg' + made.size; const S = Math.min(80, Math.min(w, h) / 4.5);
    const f = document.createElementNS(NS, 'filter');
    f.setAttribute('id', id); f.setAttribute('x', '0'); f.setAttribute('y', '0'); f.setAttribute('width', String(w)); f.setAttribute('height', String(h));
    f.setAttribute('filterUnits', 'userSpaceOnUse'); f.setAttribute('color-interpolation-filters', 'sRGB');
    f.innerHTML = `<feImage href="${mapURL(w, h, r)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b"/>
      <feDisplacementMap in="b" in2="m" scale="${S}" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feDisplacementMap in="b" in2="m" scale="${S * 1.22}" xChannelSelector="R" yChannelSelector="G" result="db"/>
      <feColorMatrix in="db" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="bb"/>
      <feColorMatrix in="d" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="rg"/>
      <feBlend in="rg" in2="bb" mode="screen"/>`;
    defs.append(f); made.set(key, id); return id;
  }

  function apply(el) {
    if (!el.classList.contains('vis')) return;
    const w = el.offsetWidth, h = el.offsetHeight; if (w < 4 || h < 4) return;
    const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const id = filterFor(w, h, Math.min(r, h / 2, w / 2));
    const v = `url(#${id}) saturate(1.15) brightness(1.02)`;
    if (el.style.backdropFilter !== v) { el.style.backdropFilter = v; el.style.webkitBackdropFilter = v; }
  }

  const ro = new ResizeObserver((es) => es.forEach((e) => apply(e.target)));
  /* Verschiebungskarten vorab in Ruhepausen erzeugen, damit beim Scrollen nichts mehr berechnet werden muss */
  GLASS.prep = (el) => { const w = el.offsetWidth, h = el.offsetHeight; if (w < 4 || h < 4) return; const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0; filterFor(w, h, Math.min(r, h / 2, w / 2)); };
  GLASS.on = apply; GLASS.ro = ro; root.classList.add('lg');
  /* Lichtreflex folgt dem Zeiger über der Karte */
  let cur = null;
  addEventListener('pointermove', (e) => {
    const el = e.target.closest && e.target.closest('.glass, .news');
    if (cur && cur !== el) cur.classList.remove('lit');
    cur = el; if (!el) return;
    const b = el.getBoundingClientRect(); el.style.setProperty('--mx', (e.clientX - b.left) + 'px'); el.style.setProperty('--my', (e.clientY - b.top) + 'px'); el.classList.add('lit');
  }, { passive: true });
}

const seen = new WeakSet();
const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
  const el = e.target; el.classList.toggle('vis', e.isIntersecting);
  if (e.isIntersecting && GLASS.on) GLASS.on(el);
}), { rootMargin: '25% 0px 25% 0px' }) : null;
const scan = () => document.querySelectorAll('.glass, .news, .foot').forEach((el) => {
  if (seen.has(el)) return; seen.add(el);
  if (io) io.observe(el); else el.classList.add('vis');
  if (GLASS.ro) GLASS.ro.observe(el);
});
if (io) root.classList.add('io');
const idle = window.requestIdleCallback || ((f) => setTimeout(() => f({ timeRemaining: () => 8 }), 200));
const queue = [];
const pump = (d) => { while (queue.length && d.timeRemaining() > 4) { const el = queue.shift(); if (GLASS.prep && el.isConnected) GLASS.prep(el); } if (queue.length) idle(pump); };
const prepAll = () => { if (!GLASS.prep) return; queue.push(...document.querySelectorAll('.glass, .news, .foot')); idle(pump); };
addEventListener('load', () => setTimeout(prepAll, 300));
scan(); new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
