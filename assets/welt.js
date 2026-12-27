/* Energie der Welt, Speicher, Rechenzentren und Vergleichswochen: zwölf Karten, die app.js beim Zeichnen aufruft.
   Daten: data/weltdaten.json (Our World in Data, IRENA; wöchentlich geprüft) und data/wochen.json (SMARD) aus scripts/update.py,
   data/ausblick.json von Hand. H = gemeinsame Helfer aus app.js. */
window.WELTKARTEN = (H) => {
  const { S, $, el, sv, nf, ET, svgIn, yGrid, showTip, tip, segInit, legendSet, hrows, first } = H;
  Object.assign(S, { prLand: 'welt', prArt: 'ges', mixWahl: ['Indien', 'China', 'USA', 'EU', 'Frankreich'], zuArt: 'solar', coArt: 'heute', rzArt: 'welt', woArt: 'sommer', koWahl: 'windland', h2Vol: 50 });
  const WEISS = '#f5f5f7', H2 = '#8ff0c0';
  /* Veränderungen: Grün ist die günstige Richtung, Rot die ungünstige (Toms Wunsch, 27.12.2026) */
  const GUT = '#3ddc74', SCHLECHT = '#ff5a62';
  /* Symbole: Phosphor Icons (duotone, MIT-Lizenz) */
  const IC = {
    windland: '<path d="M176,232H80l10.27-71.89,17.63-30,58.46,34.41Z" opacity="0.2"/><path d="M224,224H182.94l-6.3-44.12,3.24,1.91a16,16,0,0,0,21.91-5.67l12-20.34a16,16,0,0,0-5.67-21.91l-35-20.61,40.69-69.13a16,16,0,0,0-5.67-21.91l-20.34-12a16,16,0,0,0-21.91,5.67l-20.61,35L76.12,10.22a16,16,0,0,0-21.91,5.67l-12,20.33a16,16,0,0,0,5.67,21.92l35,20.61L42.21,147.88a16,16,0,0,0,5.67,21.91l20.34,12a15.57,15.57,0,0,0,10.58,2L73.06,224H32a8,8,0,0,0,0,16H224a8,8,0,0,0,0-16Zm-24-76.34L188,168l-69.13-40.69,12-20.35ZM179.66,24,200,36l-40.69,69.14L139,93.17ZM56,44.35,68,24,137.14,64.7l-12,20.35ZM76.34,168,56,156,96.69,86.86l20.36,12Zm12.88,56L98,162.8l12.77-21.7L159,169.5l7.79,54.5Z"/>',
    solar: '<path d="M232,216H24l40.7-72H191.3Z" opacity="0.2"/><path d="M32,104a8,8,0,0,1,8-8H56a8,8,0,0,1,0,16H40A8,8,0,0,1,32,104ZM71.43,58.75A8,8,0,0,0,82.75,47.43L71.43,36.12A8,8,0,0,0,60.12,47.43ZM128,40a8,8,0,0,0,8-8V16a8,8,0,0,0-16,0V32A8,8,0,0,0,128,40Zm50.91,21.09a8,8,0,0,0,5.66-2.34l11.31-11.32a8,8,0,0,0-11.31-11.31L173.25,47.43a8,8,0,0,0,5.66,13.66ZM192,104a8,8,0,0,0,8,8h16a8,8,0,0,0,0-16H200A8,8,0,0,0,192,104ZM88,112a8,8,0,0,0,8-8,32,32,0,0,1,64,0,8,8,0,0,0,16,0,48,48,0,0,0-96,0A8,8,0,0,0,88,112ZM238.91,220a8,8,0,0,1-6.91,4H24a8,8,0,0,1-7-11.94l40.69-72a8,8,0,0,1,7-4.06H191.3a8,8,0,0,1,7,4.06l40.69,72A8,8,0,0,1,238.91,220Zm-52.27-68H162.27l3.48,16h29.93Zm-37.26,16-3.48-16H110.1l-3.48,16Zm-46.24,16-5.21,24h60.14l-5.21-24ZM60.32,168H90.25l3.48-16H69.36ZM37.71,208H81.55l5.22-24H51.28Zm180.58,0-13.57-24H169.23l5.22,24Z"/>',
    wasser: '<path d="M216,70.39v112c-72,59.69-104-56.47-176,3.22v-112C112,13.92,144,130.08,216,70.39Z" opacity="0.2"/><path d="M222.16,177.25a8,8,0,0,1-1,11.25c-17.36,14.39-32.86,19.5-47,19.5-18.58,0-34.82-8.82-49.93-17-25.35-13.76-47.24-25.64-79.07.74a8,8,0,1,1-10.22-12.31c40.17-33.28,70.32-16.92,96.93-2.48,25.35,13.75,47.24,25.63,79.07-.74A8,8,0,0,1,222.16,177.25Zm-11.27-57c-31.83,26.38-53.72,14.5-79.07.74-26.61-14.43-56.76-30.79-96.93,2.49a8,8,0,0,0,10.22,12.31c31.83-26.38,53.72-14.5,79.07-.74,15.11,8.19,31.35,17,49.93,17,14.14,0,29.64-5.11,47-19.5a8,8,0,1,0-10.22-12.31ZM45.11,79.8c31.83-26.37,53.72-14.49,79.07-.74,15.11,8.2,31.35,17,49.93,17,14.14,0,29.64-5.12,47-19.5a8,8,0,1,0-10.22-12.31c-31.83,26.38-53.72,14.5-79.07.74C105.21,50.58,75.06,34.22,34.89,67.5A8,8,0,1,0,45.11,79.8Z"/>',
    windsee: '<path d="M120,96a24,24,0,1,1,24-24A24,24,0,0,1,120,96Zm88-16a24,24,0,1,0,24,24A24,24,0,0,0,208,80Zm-56,80a24,24,0,1,0,24,24A24,24,0,0,0,152,160Z" opacity="0.2"/><path d="M184,184a32,32,0,0,1-32,32c-13.7,0-26.95-8.93-31.5-21.22a8,8,0,0,1,15-5.56C137.74,195.27,145,200,152,200a16,16,0,0,0,0-32H40a8,8,0,0,1,0-16H152A32,32,0,0,1,184,184Zm-64-80a32,32,0,0,0,0-64c-13.7,0-26.95,8.93-31.5,21.22a8,8,0,0,0,15,5.56C105.74,60.73,113,56,120,56a16,16,0,0,1,0,32H24a8,8,0,0,0,0,16Zm88-32c-13.7,0-26.95,8.93-31.5,21.22a8,8,0,0,0,15,5.56C193.74,92.73,201,88,208,88a16,16,0,0,1,0,32H32a8,8,0,0,0,0,16H208a32,32,0,0,0,0-64Z"/>',
    bio: '<path d="M138.54,149.46C106.62,96.25,149.18,43.05,239.63,48.37,245,138.82,191.75,181.39,138.54,149.46ZM16.26,88.26c-3.8,64.61,34.21,95,72.21,72.21C111.27,122.47,80.87,84.46,16.26,88.26Z" opacity="0.2"/><path d="M247.63,47.89a8,8,0,0,0-7.52-7.52c-51.76-3-93.32,12.74-111.18,42.22-11.8,19.48-11.78,43.16-.16,65.74a71.37,71.37,0,0,0-14.17,26.95L98.33,159c7.82-16.33,7.52-33.36-1-47.49C84.09,89.73,53.62,78,15.79,80.27a8,8,0,0,0-7.52,7.52c-2.23,37.83,9.46,68.3,31.25,81.5A45.82,45.82,0,0,0,63.44,176,54.58,54.58,0,0,0,87,170.33l25,25V224a8,8,0,0,0,16,0V194.51a55.61,55.61,0,0,1,12.27-35,73.91,73.91,0,0,0,33.31,8.4,60.9,60.9,0,0,0,31.83-8.86C234.89,141.21,250.67,99.65,247.63,47.89ZM86.06,146.74l-24.41-24.4a8,8,0,0,0-11.31,11.31l24.41,24.41c-9.61,3.18-18.93,2.39-26.94-2.46C32.47,146.31,23.79,124.32,24,96c28.31-.25,50.31,8.47,59.6,23.81C88.45,127.82,89.24,137.14,86.06,146.74Zm111.06-1.36c-13.4,8.11-29.15,8.73-45.15,2l53.69-53.7a8,8,0,0,0-11.31-11.32L140.65,136c-6.76-16-6.15-31.76,2-45.15,13.94-23,47-35.8,89.33-34.83C232.94,98.34,220.14,131.44,197.12,145.38Z"/>',
    erdw: '<path d="M152,138V48a32,32,0,0,0-64,0v90a56,56,0,1,0,64,0Zm-32,70a24,24,0,1,1,24-24A24,24,0,0,1,120,208Z" opacity="0.2"/><path d="M128,153V48a8,8,0,0,0-16,0V153a32,32,0,1,0,16,0Zm-8,47a16,16,0,1,1,16-16A16,16,0,0,1,120,200Zm40-66V48a40,40,0,0,0-80,0v86a64,64,0,1,0,80,0Zm-40,98a48,48,0,0,1-27.42-87.4A8,8,0,0,0,96,138V48a24,24,0,0,1,48,0v90a8,8,0,0,0,3.42,6.56A48,48,0,0,1,120,232ZM177.3,80.77a8,8,0,0,1,2.33-11.07c15-9.79,26.87-4.75,35.51-1.06C223,72,227.76,74,235.63,68.89a8,8,0,0,1,8.74,13.41C237.88,86.53,232,88,226.69,88c-7,0-12.92-2.54-17.83-4.63C201,80,196.24,78,188.37,83.11A8,8,0,0,1,177.3,80.77Zm69.4,22.46a8,8,0,0,1-2.33,11.07C237.88,118.53,232,120,226.69,120c-7,0-12.92-2.54-17.83-4.63-7.87-3.36-12.62-5.38-20.49-.25a8,8,0,0,1-8.74-13.41c15-9.79,26.87-4.75,35.51-1.06,7.87,3.36,12.62,5.39,20.49.25A8,8,0,0,1,246.7,103.23Z"/>',
    sth: '<path d="M184,128a56,56,0,1,1-56-56A56,56,0,0,1,184,128Z" opacity="0.2"/><path d="M120,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm72,88a64,64,0,1,1-64-64A64.07,64.07,0,0,1,192,128Zm-16,0a48,48,0,1,0-48,48A48.05,48.05,0,0,0,176,128ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-16-16A8,8,0,0,0,42.34,53.66Zm0,116.68-16,16a8,8,0,0,0,11.32,11.32l16-16a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l16-16a8,8,0,0,0-11.32-11.32l-16,16A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32-11.32ZM48,128a8,8,0,0,0-8-8H16a8,8,0,0,0,0,16H40A8,8,0,0,0,48,128Zm80,80a8,8,0,0,0-8,8v24a8,8,0,0,0,16,0V216A8,8,0,0,0,128,208Zm112-88H216a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Z"/>'
  };
  const KOF = { windland: ET.wind, solar: ET.solar, wasser: ET.wasser, windsee: ET.wind, bio: ET.bio, erdw: '#d9b07a', sth: ET.gas };
  let lauf = 0; const nid = (p) => p + 'wk' + (++lauf);
  const summe = (a) => a.reduce((x, y) => x + (y || 0), 0);
  const schmal = (box) => box.clientWidth < 560;
  const hell = (c) => { const [r, g, b] = c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number); return .299 * r + .587 * g + .114 * b > 140; };
  const T = (g, x, y, t, a = 'start', cls = null) => g.append('text').attr('x', x).attr('y', y).attr('text-anchor', a).attr('class', cls).text(H.fest(t));
  const minis = (id, rows) => { const b = $(id); if (!b) return; b.replaceChildren(...rows.map(([l, v, u, c, t]) => { const d = el('div'); const s = el('span', null, l); if (c) { const i = el('i', 'wk-pt'); i.style.background = c; s.prepend(i); } const w = el('b', t ? 't-' + t : null, v); if (u) w.append(el('em', null, '\u00a0' + u)); d.append(s, w); return d; })); };
  /* gestreift = Prognose oder Plan, voll = gemessen */
  const streifen = (svg, farbe) => {
    const id = nid('st'); const p = sv('pattern', { id, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, sv('defs', {}, svg));
    sv('rect', { width: 7, height: 7, fill: farbe, opacity: .16 }, p); sv('rect', { width: 3, height: 7, fill: farbe, opacity: .8 }, p); return `url(#${id})`;
  };
  /* Zeiger über einer Zeitreihe: Hilfslinie und Kasten */
  const lesen = (box, svg, { x0, x1, y0, y1, n, px, zeilen }) => {
    const t = tip(box); const l = svg.append('line').attr('y1', y0).attr('y2', y1).attr('stroke', WEISS).attr('stroke-opacity', .6).style('opacity', 0).style('pointer-events', 'none');
    svg.append('rect').attr('x', x0).attr('y', y0).attr('width', x1 - x0).attr('height', y1 - y0).attr('fill', 'transparent')
      .on('pointermove pointerdown', (ev) => { const [mx] = d3.pointer(ev); let i = 0; for (let k = 1; k < n; k++) if (Math.abs(px(k) - mx) < Math.abs(px(i) - mx)) i = k; l.attr('x1', px(i)).attr('x2', px(i)).style('opacity', 1); showTip(box, t, zeilen(i), px(i), 0); })
      .on('pointerleave mouseleave', () => { t.style.opacity = 0; l.style('opacity', 0); });
  };
  /* Beschriftungen am rechten Rand auseinanderschieben */
  const ordnen = (a, min, von, bis) => { a.sort((p, q) => p.y - q.y); a.forEach((d, i) => { d.y = Math.max(d.y, i ? a[i - 1].y + min : von); }); for (let i = a.length - 1; i >= 0; i--) a[i].y = Math.min(a[i].y, i < a.length - 1 ? a[i + 1].y - min : bis); return a; };
  /* Glastank mit Schichten: [Anteil in %, Farbe, Beschriftung?] von unten nach oben */
  const glas = (schichten, aria, { w = 100, h = 190, hi = false } = {}) => {
    const svg = sv('svg', { viewBox: `-2 -2 ${w + 4} ${h + 4}`, role: 'img', 'aria-label': aria }); const cid = nid('gl');
    sv('rect', { width: w, height: h, rx: 18 }, sv('clipPath', { id: cid }, sv('defs', {}, svg)));
    sv('rect', { width: w, height: h, rx: 18, fill: 'rgba(255,255,255,.05)' }, svg);
    const g = sv('g', { class: 'wk-fl' }, sv('g', { 'clip-path': `url(#${cid})` }, svg)); let b = h; const txt = [];
    schichten.forEach(([v, c, t], i) => {
      const y = b - h * v / 100; const a = v > 3 && y > 4 ? 2 : 0; let d = `M0,${b + 3} L0,${y}`; for (let x = 0; x <= w; x += w / 40) d += ` L${x.toFixed(1)},${(y + a * Math.sin(x / 11 + i)).toFixed(1)}`;
      sv('path', { d: d + ` L${w},${b + 3} Z`, fill: c }, g); if (t) txt.push([t, (y + b) / 2, c]); b = y;
    });
    sv('rect', { x: 9, width: 8, height: h, fill: 'rgba(255,255,255,.2)' }, sv('g', { 'clip-path': `url(#${cid})` }, svg));
    sv('rect', { width: w, height: h, rx: 18, fill: 'none', stroke: hi ? WEISS : 'rgba(255,255,255,.35)', 'stroke-width': hi ? 2.4 : 1.2 }, svg);
    txt.forEach(([t, y, c]) => { sv('text', { x: w / 2 + 4, y: y + 4.5, 'text-anchor': 'middle', class: 'wk-in', fill: /^(#|rgb\()/.test(c) && hell(c) ? '#08080c' : WEISS }, svg).textContent = t; });
    return svg;
  };

  /* 1 Womit die Welt läuft */
  const PK = [['kohle', 'Kohle', ET.kohle], ['oel', 'Öl', ET.oel], ['gas', 'Gas', ET.gas], ['kern', 'Kernenergie', ET.kern], ['ee', 'Erneuerbare', ET.ee]];
  function drawPrim() {
    const box = $('#c-prim'), roh = S.wd && S.wd.primaer && S.wd.primaer[S.prLand]; if (!box || !roh) return;
    segInit('#pr-land', 'prLand', drawPrim); segInit('#pr-art', 'prArt', drawPrim);
    const kopf = S.prArt === 'kopf', f = (v, r) => (kopf ? v * 1000 / r[6] / 365 : v * .0036), u = kopf ? 'kWh' : 'EJ';
    const D = roh.map((r) => ({ y: r[0], ...Object.fromEntries(PK.map(([k], i) => [k, f(r[i + 1], r)])) })); const tot = (d) => summe(PK.map(([k]) => d[k])); const fos = (d) => (d.kohle + d.oel + d.gas) / tot(d) * 100;
    const e = D[D.length - 1], a = D[0]; const st = (v) => nf(v, v < 20 ? 1 : 0);
    minis('#pr-minis', [[`Kohle, Öl und Gas ${e.y}`, nf(fos(e), 0), '%'], [kopf ? 'Pro Person und Tag' : 'Energie im Jahr', st(tot(e)), u], [`Gegenüber ${a.y}`, tot(e) / tot(a) >= 2 ? nf(tot(e) / tot(a), 1) + '-fach' : `${tot(e) < tot(a) ? '−' : '+'}${nf(Math.abs(tot(e) / tot(a) - 1) * 100, 0)}\u00a0%`, null, null, tot(e) > tot(a) ? 'schlecht' : 'gut']]);
    const s = schmal(box), Hh = s ? 300 : 360, m = { t: 50, r: s ? 6 : 150, b: 26, l: 36 }; const [svg, W] = svgIn(box, Hh);
    const x = d3.scaleLinear([a.y, e.y], [m.l, W - m.r]), y = d3.scaleLinear([0, d3.max(D, tot) * 1.02], [Hh - m.b, m.t]).nice();
    yGrid(svg, y, m, W, (v) => nf(v, 0), 4);
    T(svg, 0, 12, kopf ? 'kWh pro Person und Tag' : 'Exajoule pro Jahr');
    svg.append('g').attr('transform', `translate(0,${Hh - m.b})`).call(d3.axisBottom(x).tickValues(s ? [1970, 1990, 2010] : [1970, 1980, 1990, 2000, 2010, 2020]).tickSize(0).tickPadding(9).tickFormat(d3.format('d')));
    const g = svg.append('g'); if (first('prim')) { const id = nid('cl'); svg.append('clipPath').attr('id', id).append('rect').attr('width', m.l).attr('height', Hh).transition().duration(1300).ease(d3.easeCubicInOut).attr('width', W); g.attr('clip-path', `url(#${id})`); }
    const stk = d3.stack().keys(PK.map((p) => p[0]))(D);
    stk.forEach((z, i) => g.append('path').attr('fill', PK[i][2]).attr('d', d3.area().x((d) => x(d.data.y)).y0((d) => y(d[0])).y1((d) => y(d[1]))(z)));
    if (!s) ordnen(stk.map((z, i) => { const l = z[z.length - 1]; return { y: y((l[0] + l[1]) / 2) + 4, i }; }).filter((d) => e[PK[d.i][0]] / tot(e) > .005), 17, m.t, Hh - m.b).forEach((d) => T(svg, W - m.r + 12, d.y, `${PK[d.i][1]} ${nf(e[PK[d.i][0]] / tot(e) * 100, 0)} %`, 'start', 'wk-h'));
    /* Marken in zwei Zeilen über der Fläche, damit sie sich nirgends treffen */
    [[1973, '1. Ölkrise', 0, 'start'], [1979, '2. Ölkrise', 1, 'start'], [2009, 'Finanzkrise', 0, 'middle'], [2020, 'Corona', 1, 'middle']].forEach(([j, t, z, an]) => {
      const d = D.find((q) => q.y === j); if (!d) return; const yy = 28 + z * 15; svg.append('line').attr('x1', x(j)).attr('x2', x(j)).attr('y1', yy + 4).attr('y2', y(tot(d))).attr('stroke', WEISS).attr('stroke-opacity', .55); T(svg, x(j) + (an === 'start' ? -4 : 0), yy, t, s && j === 2020 ? 'end' : an, 'wk-h').attr('dx', s && j === 2020 ? 14 : 0); });
    legendSet('#pr-legend', s ? PK.map(([k, n, c]) => [c, `${n} ${nf(e[k] / tot(e) * 100, 0)} %`]) : []); /* am PC stehen die Namen an der Fläche */
    lesen(box, svg, { x0: m.l, x1: W - m.r, y0: m.t, y1: Hh - m.b, n: D.length, px: (i) => x(D[i].y), zeilen: (i) => { const d = D[i]; return [[String(d.y), `· ${st(tot(d))} ${u}, ${nf(fos(d), 0)} % fossil`], ...PK.slice().reverse().filter(([k]) => d[k] > tot(d) * .001).map(([k, n, c]) => [n, `${st(d[k])} ${u}`, c])]; } });
  }

  /* 2 Strommix der Welt */
  const MK = [['Kohle', ET.kohle], ['Öl', ET.oel], ['Gas', ET.gas], ['Kernenergie', ET.kern], ['Wasser', ET.wasser], ['Wind', ET.wind], ['Solar', ET.solar], ['Biomasse und Sonstige', ET.bio]];
  function drawMix() {
    const box = $('#c-mix'), mix = S.wd && S.wd.mix; if (!box || !mix || !mix.Deutschland) return;
    const zeig = [...S.mixWahl.filter((l) => mix[l]), 'Deutschland']; box.style.setProperty('--n', zeig.length);
    const alt = tip(box); box.replaceChildren(alt);
    zeig.forEach((l) => {
      const a = mix[l].a, top = a.indexOf(Math.max(...a)); const f = el('figure', 'wk-t');
      f.append(glas(a.map((v, i) => [v, MK[i][1], v >= 9.5 ? nf(v, 0) + '\u00a0%' : null]), `${l}: ${MK.map(([n], i) => `${n} ${nf(a[i], 0)} Prozent`).join(', ')}`, { hi: l === 'Deutschland' }), el('figcaption', null, l), el('small', null, `vor allem ${MK[top][0]}`));
      const zeile = () => showTip(box, alt, [[l, `· ${mix[l].jahr}`], ...MK.map(([n, c], i) => [n, nf(a[i], 1) + ' %', c]).filter((_, i) => a[i] >= .1).reverse()], f.offsetLeft + f.offsetWidth / 2, 0);
      f.addEventListener('pointerenter', zeile); f.addEventListener('pointerdown', zeile); box.append(f);
    });
    legendSet('#mix-legend', MK.map(([n, c]) => [c, n]));
    const w = $('#mix-wahl'); if (w) {
      w.replaceChildren(...Object.keys(mix).filter((l) => l !== 'Deutschland').sort((p, q) => p.localeCompare(q, 'de')).map((l) => { const b = el('button', 'kw-b', l); b.type = 'button'; const an = S.mixWahl.includes(l); b.setAttribute('aria-pressed', String(an));
        /* höchstens neun Länder neben Deutschland, das am längsten gewählte weicht */
        b.addEventListener('click', () => { S.mixWahl = an ? S.mixWahl.filter((q) => q !== l) : [...S.mixWahl, l].slice(-9); drawMix(); const n = [...w.children].find((q) => q.textContent === l); if (n) n.focus({ preventScroll: true }); }); return b; }));
    }
  }

  /* 3 Kohle gegen Erneuerbare */
  const KG = [['Kohle', ET.kohle, 1], ['Erneuerbare', ET.ee, 2], ['Gas', ET.gas, 3], ['Kernenergie', ET.kern, 4]];
  function drawKohle() {
    const box = $('#c-kohle'), D = S.wd && S.wd.strom; if (!box || !D) return;
    const s = schmal(box), Hh = s ? 270 : 330, m = { t: 26, r: s ? 10 : 138, b: 26, l: 48 }; const [svg, W] = svgIn(box, Hh); const e = D[D.length - 1];
    const x = d3.scaleLinear([D[0][0], e[0]], [m.l, W - m.r]), y = d3.scaleLinear([0, d3.max(D, (r) => Math.max(...r.slice(1, 5)))], [Hh - m.b, m.t]).nice();
    yGrid(svg, y, m, W, (v) => nf(v, 0), 4); T(svg, 0, 12, 'Terawattstunden pro Jahr');
    svg.append('g').attr('transform', `translate(0,${Hh - m.b})`).call(d3.axisBottom(x).tickValues([2000, 2005, 2010, 2015, 2020, 2025].filter((v) => v <= e[0] && (!s || v % 10 === 0 || v === 2025))).tickSize(0).tickPadding(9).tickFormat(d3.format('d')));
    const g = svg.append('g'); if (first('kohle')) { const id = nid('cl'); svg.append('clipPath').attr('id', id).append('rect').attr('width', m.l).attr('height', Hh).transition().duration(1500).ease(d3.easeCubicInOut).attr('width', W); g.attr('clip-path', `url(#${id})`); }
    KG.slice().reverse().forEach(([, c, i]) => { const d = d3.line().x((r) => x(r[0])).y((r) => y(r[i]))(D), p = (w, o) => g.append('path').attr('d', d).attr('fill', 'none').attr('stroke', c).attr('stroke-width', w).attr('stroke-opacity', o).attr('stroke-linejoin', 'round'); if (i < 3) { p(16, .1); p(9, .16); p(3.4, 1); } else p(1.8, .45); });
    const kr = D.findIndex((r) => r[2] > r[1]); if (kr > 0) { const r = D[kr], yy = y((r[1] + r[2]) / 2); svg.append('circle').attr('cx', x(r[0])).attr('cy', yy).attr('r', 11).attr('fill', 'none').attr('stroke', WEISS).attr('stroke-width', 2); T(svg, x(r[0]) - 16, yy - 10, `${r[0]} überholt`, 'end', 'v wk-h'); }
    if (!s) ordnen(KG.map(([n, , i]) => ({ n, i, y: y(e[i]) + 4 })), 17, m.t, Hh - m.b).forEach((d) => T(svg, W - m.r + 16, d.y, `${d.n} ${nf(e[d.i] / e[5] * 100, d.i < 3 ? 1 : 0)} %`, 'start', d.i < 3 ? 'wk-h' : null));
    legendSet('#kohle-legend', s ? KG.map(([n, c, i]) => [c, `${n} ${nf(e[i] / e[5] * 100, i < 3 ? 1 : 0)} %`]) : []);
    lesen(box, svg, { x0: m.l, x1: W - m.r, y0: m.t, y1: Hh - m.b, n: D.length, px: (i) => x(D[i][0]), zeilen: (i) => [[String(D[i][0])], ...KG.map(([n, c, k]) => [n, `${nf(D[i][k], 0)} TWh, ${nf(D[i][k] / D[i][5] * 100, 1)} %`, c])] });
  }

  /* 4 Solar und Wind heben ab */
  const ZL = [['china', 'China', 1], ['usa', 'USA', .74], ['indien', 'Indien', .54], ['rest', 'Übrige Länder', .32], ['de', 'Deutschland', null]];
  function drawZubau() {
    const box = $('#c-zubau'), z = S.wd && S.wd.zubau; $('#card-zubau').hidden = !z; if (!box || !z) return; segInit('#zu-seg', 'zuArt', drawZubau);
    const d = z[S.zuArt], c = ET[S.zuArt], s = schmal(box), Hh = s ? 290 : 330, m = { t: 26, r: 4, b: 26, l: 34 }; const [svg, W] = svgIn(box, Hh);
    const x = d3.scaleBand(d.jahre, [m.l, W - m.r]).padding(.26), y = d3.scaleLinear([0, Math.max(d.bestand_de, ...d.welt) * 1.04], [Hh - m.b, m.t]).nice();
    yGrid(svg, y, m, W, (v) => nf(v, 0), 4); T(svg, 0, 12, 'Gigawatt pro Jahr');
    const farbe = (o) => (o == null ? WEISS : c), t = tip(box);
    d.jahre.forEach((j, i) => {
      const g = svg.append('g'), f = g.append('g').attr('class', 'wk-fl').style('transition-delay', i * 70 + 'ms'); let b = 0;
      ZL.forEach(([k, , o]) => { const v = d[k][i], h = y(b) - y(b + v); f.append('rect').attr('x', x(j)).attr('width', x.bandwidth()).attr('y', y(b + v)).attr('height', Math.max(0, h - (h > 4 ? 1 : 0))).attr('fill', farbe(o)).attr('fill-opacity', o ?? 1); b += v; });
      const yl = y(d.bestand_de); let yt = y(b) - 6; if (yt > yl - 4 && yt - 11 < yl + 3) yt = yl - 6;
      T(g, x(j) + x.bandwidth() / 2, yt, nf(b, 0), 'middle', 'v wk-h'); T(g, x(j) + x.bandwidth() / 2, Hh - 8, s ? '’' + String(j).slice(2) : j, 'middle');
      g.append('rect').attr('x', x(j) - 2).attr('width', x.step()).attr('y', m.t).attr('height', Hh - m.t - m.b).attr('fill', 'transparent').on('pointermove pointerdown', () => showTip(box, t, [[String(j), `· ${nf(b, 0)} GW neu`], ...ZL.slice().reverse().map(([k, n, o]) => [n, nf(d[k][i], d[k][i] < 10 ? 1 : 0) + ' GW', farbe(o)])], x(j) + x.bandwidth() / 2, 0));
    });
    const yb = y(d.bestand_de); svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', yb).attr('y2', yb).attr('stroke', WEISS).attr('stroke-width', 1.8).attr('stroke-dasharray', '6 5').style('pointer-events', 'none');
    svg.selectAll('text.v').raise();
    /* Anderswo auf der Seite steht die Zahl des BDEW, der mehr Solarleistung zählt */
    const pv = ((S.vb && S.vb.fakten) || []).find((q) => q.id === 'pv'); $('#zu-note').textContent = S.zuArt === 'solar' && pv ? H.fest(`Nach Zählung von IRENA. Der BDEW kommt für Deutschland auf ${nf(pv.wert, 0)} GW.`) : '';
    legendSet('#zu-legend', ZL.map(([, n, o]) => [o == null ? WEISS : `color-mix(in srgb, ${c} ${o * 100}%, #0c0c12)`, n]).concat([[WEISS, `alles, was in Deutschland steht: ${nf(d.bestand_de, 0)} GW`, 'dashed']]));
  }

  /* 12 China und der Rest der Welt */
  function drawChina() {
    const box = $('#c-china'), z = S.wd && S.wd.zubau; $('#card-china').hidden = !z; if (!box || !z) return;
    const i = z.solar.jahre.length - 1, v = (k, a) => z[a][k][i]; const GW = 5; $('#cn-tag').textContent = z.solar.jahre[i];
    const welt = (a) => v('welt', a) - v('china', a); box.replaceChildren();
    [['China', v('china', 'solar'), v('china', 'wind'), 0, 0], ['Alle anderen Länder', welt('solar'), welt('wind'), v('de', 'solar'), v('de', 'wind')]].forEach(([n, so, wi, ds, dw]) => {
      const f = el('figure', 'wk-cn'); const h = el('div', 'wk-gw'); h.append(el('b', null, nf(so + wi, 0)), el('span', null, 'GW')); const g = el('div', 'wk-k'); g.setAttribute('role', 'img'); g.setAttribute('aria-label', `${n}: ${nf(so, 0)} Gigawatt Solar und ${nf(wi, 0)} Gigawatt Wind neu`);
      let k = 0; [[so, ds, 'solar'], [wi, dw, 'wind']].forEach(([w, de, a]) => { for (let q = 0; q < Math.round(w / GW); q++) { const b = el('i', q < Math.round(de / GW) ? 'de' : null); b.style.background = ET[a]; b.style.setProperty('--d', k++ * 12 + 'ms'); g.append(b); } });
      f.append(el('figcaption', null, n), h, g); box.append(f);
    });
    const de = v('de', 'solar') + v('de', 'wind'); legendSet('#cn-legend', [[ET.solar, 'Solar'], [ET.wind, 'Wind']]);
    const s = el('span'); s.append(el('i', 'wk-rand'), `Deutschland, ${nf(de, 0)} GW`); $('#cn-legend').append(s);
  }

  /* 5 Was neuer Strom kostet */
  function drawKosten() {
    const box = $('#c-kosten'), R = S.ab && S.ab.kosten && S.ab.kosten.rows; if (!box || !R) return; $('#ko-tag').textContent = S.ab.kosten.jahr;
    const s = box.clientWidth < 720, Hh = s ? 440 : 250; const [svg, W] = svgIn(box, Hh); const dom = [20, 125];
    const gid = nid('kg'), gr = svg.append('defs').append('linearGradient').attr('id', gid).attr('x1', 0).attr('y1', 0).attr('x2', s ? 0 : 1).attr('y2', s ? 1 : 0); ['#1fcf6b', '#b9dc50', '#f3c94a', '#ff7d3c', '#ec2b3a'].forEach((c, i) => gr.append('stop').attr('offset', i / 4).attr('stop-color', c));
    const p = d3.scaleLinear(dom, s ? [18, Hh - 18] : [24, W - 24]);
    svg.append('rect').attr('fill', `url(#${gid})`).attr('rx', 6).attr('x', s ? 4 : 24).attr('y', s ? 18 : 119).attr('width', s ? 12 : W - 48).attr('height', s ? Hh - 36 : 12);
    const O = R.map((r, i) => ({ r, i, y: p(r.wert) })); if (s) ordnen(O, 46, 24, Hh - 24);
    /* am PC abwechselnd über und unter der Leiste, benachbarte Preise auf verschiedenen Höhen */
    const lage = { windland: [-1, 0], solar: [1, 0], wasser: [-1, 0], windsee: [1, 0], bio: [-1, 0], erdw: [1, 0], sth: [-1, 0] };
    O.forEach(({ r, y }) => {
      const an = S.koWahl === r.k, g = svg.append('g').attr('class', 'wk-ko' + (an ? ' an' : '')).attr('tabindex', 0).attr('role', 'button').attr('aria-pressed', an).attr('aria-label', `${r.name}: ${r.wert} US-Dollar je Megawattstunde`);
      const wahl = () => { if (S.koWahl === r.k) return; S.koWahl = r.k; drawKosten(); const n = box.querySelector('.wk-ko.an'); if (n) n.focus({ preventScroll: true }); };
      g.on('click', wahl).on('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); wahl(); } });
      const sym = (cx, cy) => { g.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 19).attr('fill', an ? KOF[r.k] : 'rgba(12,12,18,.9)').attr('stroke', KOF[r.k]).attr('stroke-width', 1.8); g.append('svg').attr('x', cx - 12).attr('y', cy - 12).attr('width', 24).attr('height', 24).attr('viewBox', '0 0 256 256').attr('fill', an ? (hell(KOF[r.k]) ? '#08080c' : '#fff') : KOF[r.k]).html(IC[r.k]); };
      if (s) {
        g.append('rect').attr('x', 0).attr('y', y - 22).attr('width', W).attr('height', 44).attr('fill', 'transparent');
        g.append('path').attr('d', `M10,${p(r.wert)} L34,${y} H48`).attr('fill', 'none').attr('stroke', WEISS).attr('stroke-opacity', .5); g.append('circle').attr('cx', 10).attr('cy', p(r.wert)).attr('r', 5).attr('fill', '#0c0c12').attr('stroke', '#fff').attr('stroke-width', 2);
        sym(68, y); T(g, 98, y + 5, r.name, 'start', 'wk-n'); T(g, W - 2, y + 7, r.wert, 'end', 'wk-z');
      } else {
        const X = p(r.wert), v = lage[r.k][0], cy = 125 + v * 48;
        g.append('rect').attr('x', X - 44).attr('y', v < 0 ? 0 : 125).attr('width', 88).attr('height', 125).attr('fill', 'transparent');
        g.append('line').attr('x1', X).attr('x2', X).attr('y1', 125).attr('y2', cy - v * 19).attr('stroke', WEISS).attr('stroke-opacity', .5); g.append('circle').attr('cx', X).attr('cy', 125).attr('r', 6).attr('fill', '#0c0c12').attr('stroke', '#fff').attr('stroke-width', 2.4);
        sym(X, cy); T(g, X, v < 0 ? 20 : 222, r.wert, 'middle', 'wk-z'); T(g, X, v < 0 ? 40 : 242, r.name, 'middle', 'wk-n');
      }
    });
    const r = R.find((q) => q.k === S.koWahl); const t = $('#ko-text'); const auf = r.seit2010 > 0;
    t.replaceChildren(el('b', null, `${r.name}: ${r.wert} US-$ je MWh.`), ' Zum Vorjahr ', el('span', { gesunken: 't-gut', gestiegen: 't-schlecht' }[r.vorjahr] || null, r.vorjahr), ', seit 2010 ', el('span', auf ? 't-schlecht' : 't-gut', H.fest(`${nf(Math.abs(r.seit2010), 0)} % ${auf ? 'teurer' : 'billiger'}`)), '.');
  }

  /* 6 CO₂-Ausstoß der Welt */
  function drawCO2Welt() {
    const box = $('#c-co2w'), c = S.wd && S.wd.co2; if (!box || !c) return; segInit('#co-seg', 'coArt', drawCO2Welt); $('#co-tag').textContent = c.jahr;
    const D = c.welt.slice(1).map((r, i) => ({ y: r[0], v: r[1], d: r[1] - c.welt[i][1] })), e = D[D.length - 1]; const s = schmal(box), Hh = 370, m = { t: 26, r: 8, b: 20, l: 34 }, K = 236; const [svg, W] = svgIn(box, Hh);
    const x = d3.scaleBand(D.map((d) => d.y), [m.l, W - m.r]).padding(.3), mx = (d) => x(d.y) + x.bandwidth() / 2, y = d3.scaleLinear([0, d3.max(D, (d) => d.v)], [K, m.t]).nice(), l = d3.max(D, (d) => Math.abs(d.d)), z = d3.scaleLinear([-l, l], [Hh - 4, K + 44]);
    yGrid(svg, y, { ...m }, W, (v) => nf(v, 0), 4); T(svg, 0, 12, 'Milliarden Tonnen pro Jahr'); [1960, 1980, 2000, e.y].forEach((j, i) => T(svg, mx({ y: j }), K + 18, j, i === 3 ? 'end' : 'middle').attr('dx', i === 3 ? 8 : 0));
    svg.append('path').attr('d', d3.area().x(mx).y0(K).y1((d) => y(d.v))(D)).attr('fill', 'rgba(236,43,58,.2)'); svg.append('path').attr('d', d3.line().x(mx).y((d) => y(d.v))(D)).attr('fill', 'none').attr('stroke', '#ff4a4f').attr('stroke-width', 3);
    T(svg, W - m.r, y(e.v) - 9, `${nf(e.v, 1)}`, 'end', 'v wk-z');
    T(svg, 0, K + 38, 'Veränderung zum Vorjahr');
    D.forEach((d) => svg.append('rect').attr('x', x(d.y)).attr('width', x.bandwidth()).attr('y', Math.min(z(0), z(d.d))).attr('height', Math.max(1, Math.abs(z(d.d) - z(0)))).attr('rx', 1).attr('fill', d.d < 0 ? GUT : SCHLECHT));
    [[2009, 'Finanzkrise'], [2020, 'Corona']].forEach(([j, t]) => { const d = D.find((q) => q.y === j); if (d) T(svg, mx(d) - 7, Math.min(Hh - 6, Math.max(z(0) + 24, z(d.d))), t, 'end', 'wk-h'); });
    lesen(box, svg, { x0: m.l, x1: W - m.r, y0: m.t, y1: Hh, n: D.length, px: (i) => mx(D[i]), zeilen: (i) => [[String(D[i].y), `· ${nf(D[i].v, 1)} Mrd. t`], ['Zum Vorjahr', `${D[i].d < 0 ? '−' : '+'}${nf(Math.abs(D[i].d) * 1000, 0)} Mio. t`, D[i].d < 0 ? GUT : SCHLECHT]] });
    const i = { heute: 0, kopf: 1, seit: 2 }[S.coArt], kopf = i === 1; $('#co-h').textContent = [`Anteil am weltweiten Ausstoß ${c.jahr}`, `Tonnen pro Person ${c.jahr}`, 'Anteil an allem CO₂ seit 1750'][i];
    const R = Object.entries(c.laender).map(([n, v]) => ({ label: n, v: v[i], n })); if (kopf) R.push({ label: 'Weltmittel', v: c.welt_kopf }); const gr = Math.max(...R.map((r) => r.v)); R.forEach((r) => { r.col = kopf ? H.wert(1 - r.v / 15) : H.hitze(r.v / gr); });
    hrows($('#co-rang'), R.sort((a, b) => b.v - a.v), { fmt: (v) => (kopf ? nf(v, 1) + ' t' : nf(v, 1) + ' %'), hi: 'Deutschland' });
  }

  /* 7 Batteriespeicher in Deutschland */
  function drawSpeicher() {
    const box = $('#c-speicher'), d = S.ab && S.ab.speicher; if (!box || !d) return; $('#sp-tag').textContent = d.stand;
    const T3 = [['Privathäuser', d.haus, '#1fc163'], ['Gewerbe', d.gewerbe, '#eaf08c'], ['Großspeicher', d.gross, '#ffa53c']]; const ist = summe(T3.map((t) => t[1])), alles = ist + d.geplant;
    const s = schmal(box), Hh = s ? 110 : 170; const [sel, W] = svgIn(box, Hh); const svg = sel.node(), B = W - 14; const x = (v) => v / alles * B; const plan = '#ffa53c', st = streifen(svg, plan), cid = nid('ba');
    sv('rect', { x: 1, y: 1, width: B - 2, height: Hh - 2, rx: 24 }, sv('clipPath', { id: cid }, sv('defs', {}, svg)));
    sv('rect', { x: 1, y: 1, width: B - 2, height: Hh - 2, rx: 24, fill: 'rgba(255,255,255,.05)' }, svg); const g = sv('g', { 'clip-path': `url(#${cid})` }, svg), f = sv('g', { class: 'wk-lade' }, g); let a = 0;
    [...T3, ['geplant', d.geplant, st]].forEach(([n, v, c]) => { sv('rect', { x: x(a), y: 0, width: x(v), height: Hh, fill: c }, n === 'geplant' ? g : f); a += v; });
    const zahl = (m, v, plan) => { const gr = s ? 20 : 34; if (plan) sv('rect', { x: m - gr * 1.45, y: Hh / 2 - gr * .8, width: gr * 2.9, height: gr * 1.6, rx: 12, fill: '#0c0c12' }, svg); const t = sv('text', { x: m, y: Hh / 2 + gr * .35, 'text-anchor': 'middle', class: 'wk-gr', style: `font-size:${gr}px;fill:${plan ? WEISS : '#08080c'}` }, svg); t.textContent = nf(v, 1); };
    zahl(x(d.haus / 2), d.haus); if (x(d.gross) > 60) zahl(x(ist - d.gross / 2), d.gross); zahl(x(ist + d.geplant / 2), d.geplant, true);
    sv('rect', { x: 1, y: 1, width: B - 2, height: Hh - 2, rx: 24, fill: 'none', stroke: 'rgba(255,255,255,.5)', 'stroke-width': 1.6 }, svg); sv('rect', { x: B + 2, y: Hh * .32, width: 11, height: Hh * .36, rx: 5, fill: 'rgba(255,255,255,.5)' }, svg);
    minis('#sp-minis', [...T3.map(([n, v, c]) => [n, nf(v, 1), 'GWh', c]), ['Großspeicher geplant', nf(d.geplant, 1), 'GWh', `repeating-linear-gradient(135deg, ${plan} 0 2px, transparent 2px 4px)`]]);
    const br = S.vb && (S.vb.fakten || []).find((q) => q.id === 'brutto'); const min = br && ist / (br.wert * 1000 / 8760) * 60; $('#sp-min').textContent = min ? nf(min, 0) : '–'; $('#sp-ist').textContent = H.fest(`${nf(ist, 1)} GWh`);
  }

  /* 8 Stromhunger der Rechenzentren */
  function drawRZ() {
    const box = $('#c-rz'), d = S.ab && S.ab.rechenzentren; if (!box || !d) return; segInit('#rz-seg', 'rzArt', drawRZ);
    const welt = S.rzArt === 'welt', r = d[S.rzArt], je = welt ? 10 : 1, br = ((S.vb && S.vb.fakten) || []).find((q) => q.id === 'brutto'); const bv = br ? br.wert : 517;
    $('#rz-sub').textContent = H.fest(welt ? 'Strom aller Rechenzentren der Welt im Vergleich zum ganzen deutschen Stromverbrauch. Ein Kästchen sind 10 TWh im Jahr.' : `Strom der Rechenzentren in Deutschland. Ein Kästchen ist 1 TWh im Jahr, so viel verbrauchen etwa 300.000 Haushalte.`);
    const o = '#ffb03c', neu_ = '#ff4638', bis = r.dann_bis ? `${r.dann} bis ${r.dann_bis}` : `${r.dann}`; const ant = (v) => `${nf(v / bv * 100, 0)} %`;
    const P = [[`Rechenzentren ${r.heute_jahr}`, `${r.heute}`, r.heute, 0, o], [`Rechenzentren ${r.dann_jahr}`, bis, r.heute, (r.dann_bis || r.dann) - r.heute, o]]; if (welt) P.push(['Ganz Deutschland 2025', nf(bv, 0), bv, 0, GUT]);
    box.replaceChildren(); box.style.setProperty('--n', P.length);
    P.forEach(([n, v, hell_, neu, c], pi) => {
      const N = welt ? 100 : 40, sp = 10, ze = N / sp, f = el('figure', 'wk-rack'), svg = sv('svg', { viewBox: `0 0 214 ${ze * 20 + 18}`, role: 'img', 'aria-label': `${n}: ${v} Terawattstunden` }); f.append(svg);
      const st = streifen(svg, neu_); sv('rect', { x: 1, y: 1, width: 212, height: ze * 20 + 16, rx: 12, fill: 'rgba(255,255,255,.04)', stroke: 'rgba(255,255,255,.2)' }, svg);
      const an = Math.round(hell_ / je), zu = Math.round((hell_ + neu) / je);
      for (let i = 0; i < N; i++) { const X = 9 + i % sp * 19.8, Y = (ze - 1 - Math.floor(i / sp)) * 20 + 11; const q = sv('rect', { x: X, y: Y, width: 17, height: 15, rx: 3.5, fill: i < an ? c : i < zu ? st : 'rgba(255,255,255,.07)', class: i < zu ? 'wk-led' : null }, svg); if (i < zu) q.style.setProperty('--d', pi * 200 + i * 9 + 'ms'); }
      const b = el('b', null, v); b.append(el('em', null, '\u00a0TWh')); f.append(el('figcaption', null, n), b); if (!welt) f.append(el('small', null, pi ? `rund ${ant((r.dann + r.dann_bis) / 2)} des heutigen Stromverbrauchs` : `${ant(r.heute)} des Stromverbrauchs`)); box.append(f);
    });
    legendSet('#rz-legend', [[o, 'heute'], [`repeating-linear-gradient(135deg, ${neu_} 0 2px, transparent 2px 4px)`, welt ? 'Zuwachs bis 2030 (Prognose der IEA)' : 'Zuwachs bis 2030 (Prognose von Bitkom)']]);
  }

  /* 9 Eine Woche Strom, damals und heute */
  const WK = [['kern', 'Kernenergie', ET.kern], ['bk', 'Braunkohle', ET.bk], ['sk', 'Steinkohle', ET.sk], ['gas', 'Gas', ET.gas], ['sonst', 'Übrige', ET.sonst], ['bio', 'Biomasse', ET.bio], ['wasser', 'Wasser', ET.wasser], ['wind', 'Wind', ET.wind], ['solar', 'Solar', ET.solar]];
  function drawWoche() {
    const box = $('#c-woche'), w = S.wo; if (!box || !w || !w.sommer_alt || !w.winter_neu) return; segInit('#wo-seg', 'woArt', drawWoche);
    const som = S.woArt === 'sommer', P = [w[S.woArt + '_alt'], w[S.woArt + '_neu']]; const tot = (d, i) => summe(WK.map(([k]) => d[k][i])); const ymax = Math.max(...P.map((d) => Math.max(...d.last, ...d.last.map((_, i) => tot(d, i)))));
    $('#wo-sub').textContent = som ? `Stromerzeugung in Deutschland, Stunde für Stunde, beide Male in Kalenderwoche ${P[0].kw}.` : 'Stromerzeugung in Deutschland, Stunde für Stunde, jeweils in der Winterwoche mit dem wenigsten Wind- und Solarstrom: einmal aus dem Jahr 2015, einmal aus den letzten zwölf Monaten.';
    if (box.childElementCount !== 2) box.replaceChildren(el('div', 'wk-w'), el('div', 'wk-w'));
    const wsA = P.map((d) => (summe(d.wind) + summe(d.solar)) / summe(WK.map(([k]) => summe(d[k]))) * 100);
    P.forEach((d, pi) => {
      const t = box.children[pi]; if (!t.childElementCount) t.append(el('div', 'wk-wh'), el('div', 'chart')); const c = t.lastElementChild, n = d.last.length;
      const mo = new Date(d.montag + 'T12:00:00Z'), so = new Date(+mo + 6 * 864e5), tag = (q, o) => new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', ...o }).format(q); const ws = wsA[pi];
      const gleich = mo.getUTCMonth() === so.getUTCMonth(); t.firstElementChild.replaceChildren(el('b', null, String(d.jahr)), el('span', null, `${tag(mo, gleich ? { day: 'numeric' } : { day: 'numeric', month: 'short' })}${gleich ? '.' : ''} bis ${tag(so, { day: 'numeric', month: gleich ? 'long' : 'short' })}`), el('strong', null, `${nf(ws, 0)} % Wind und Solar`));
      if (pi) { const df = ws - wsA[0]; t.firstElementChild.append(el('em', df >= 0 ? 't-gut' : 't-schlecht', `${df < 0 ? '−' : '+'}${nf(Math.abs(df), 0)} Prozentpunkte`)); }
      const Hh = 260, m = { t: 22, r: 2, b: 24, l: 28 }; const [svg, W] = svgIn(c, Hh); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Gestapelte Stromerzeugung ${d.jahr}, ${nf(ws, 0)} Prozent aus Wind und Solar`);
      const x = d3.scaleLinear([0, n - 1], [m.l, W - m.r]), y = d3.scaleLinear([0, ymax], [Hh - m.b, m.t]).nice(); yGrid(svg, y, m, W, (v) => v, 4); T(svg, 0, 11, 'Gigawatt');
      const Z = d.last.map((_, i) => Object.fromEntries(WK.map(([k]) => [k, d[k][i]])));
      d3.stack().keys(WK.map((k) => k[0]))(Z).forEach((z, i) => svg.append('path').attr('fill', WK[i][2]).attr('d', d3.area().x((_, k) => x(k)).y0((q) => y(q[0])).y1((q) => y(q[1]))(z)));
      svg.append('path').attr('d', d3.line().x((_, i) => x(i)).y((v) => y(v))(d.last)).attr('fill', 'none').attr('stroke', '#fff').attr('stroke-width', 1.8);
      ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach((q, i) => T(svg, x(i * 24 + 12), Hh - 6, q, 'middle'));
      lesen(c, svg, { x0: m.l, x1: W - m.r, y0: m.t, y1: Hh - m.b, n, px: x, zeilen: (i) => [[`${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][Math.min(6, Math.floor(i / 24))]}, ${String(i % 24).padStart(2, '0')} Uhr`], ...WK.slice().reverse().filter(([k]) => d[k][i] >= .1).map(([k, a, f]) => [a, nf(d[k][i], 1) + ' GW', f]), ['Verbrauch', nf(d.last[i], 1) + ' GW', '#fff']] });
    });
    legendSet('#wo-legend', [...WK.map(([, n, c]) => [c, n]), ['#fff', 'Verbrauch', 'solid']]);
  }

  /* 10 Leistung ist nicht Strommenge */
  function drawLeistung() {
    const box = $('#c-leistung'), d = S.ab && S.ab.auslastung; if (!box || !d || box.childElementCount) return; $('#le-tag').textContent = d.jahr;
    const block = (t, sub, tanks) => { const b = el('section'); const g = el('div', 'wk-tanks'); g.style.setProperty('--n', tanks.length); g.classList.add('fest'); tanks.forEach(([sch, n, v, a]) => { const f = el('figure', 'wk-t'); f.append(glas(sch, a), el('b', null, v), el('figcaption', null, n)); g.append(f); }); b.append(el('h4', null, t), el('p', 'sub', sub), g); return b; };
    const { leistung: l, strom: s } = d.china; const ch = (q, n) => [[[q.wind, ET.wind], [q.solar, ET.solar]], n, nf(q.wind + q.solar, 0) + ' %', `China, ${n}: ${nf(q.wind + q.solar, 0)} Prozent aus Wind und Solar`];
    box.append(block('China: viel Leistung, weniger Strom', 'Anteil von Wind und Solar.', [ch(l, 'der Leistung'), ch(s, 'des Stroms')]),
      block('Deutschland: Auslastung übers Jahr', 'Ein voller Tank hieße: ein ganzes Jahr lang Tag und Nacht volle Leistung.', d.de.map((r) => [[[r.stunden / 87.6, ET[r.k]]], r.name, nf(r.stunden / 87.6, 0) + ' %', `${r.name}: ${nf(r.stunden / 87.6, 0)} Prozent Auslastung`])));
    legendSet('#le-legend', [[ET.wind, 'Wind'], [ET.solar, 'Solar'], [ET.bio, 'Biomasse']]);
  }

  /* 11 Wasserstoff ins Erdgas mischen. Heizwerte je Normkubikmeter: Methan 35,9 MJ, Wasserstoff 10,8 MJ, Verhältnis 3,328 */
  const spart = (p) => { const x = p / 100, g = (1 - x) * 3.328; return 100 * (1 - g / (g + x)); };
  function drawH2Mix() {
    const box = $('#c-h2bei'), r = $('#h2b-r'); if (!box || !r) return;
    if (!r._an) { r._an = true; r.addEventListener('input', () => { S.h2Vol = +r.value; zeig(); }); }
    const s = schmal(box), Hh = s ? 250 : 290, m = { t: 26, r: 14, b: 40, l: 44 }; const [svg, W] = svgIn(box, Hh); const x = d3.scaleLinear([0, 100], [m.l, W - m.r]), y = d3.scaleLinear([0, 100], [Hh - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => v + '\u00a0%', 4); T(svg, 0, 12, 'Gespartes CO₂'); [0, 50, 100].forEach((v) => T(svg, x(v), Hh - 22, v + ' %', v === 100 ? 'end' : 'middle').attr('dx', v === 100 ? 12 : 0)); T(svg, (m.l + W - m.r) / 2, Hh - 4, 'Wasserstoff im Gas (Volumen)', 'middle');
    svg.append('line').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(100)).attr('y2', y(100)).attr('stroke', WEISS).attr('stroke-opacity', .45).attr('stroke-dasharray', '5 6'); T(svg, x(62), y(76), 'So würde man es erwarten', 'end', 'v wk-h');
    svg.append('path').attr('d', d3.line().x((d) => x(d)).y((d) => y(spart(d)))(d3.range(0, 101))).attr('fill', 'none').attr('stroke', H2).attr('stroke-width', 3.4);
    const lot = svg.append('line').attr('stroke', WEISS).attr('stroke-opacity', .5).attr('stroke-dasharray', '2 4'), pt = svg.append('circle').attr('r', 8).attr('fill', '#0c0c12').attr('stroke', '#fff').attr('stroke-width', 3), tx = T(svg, 0, 0, '', 'start', 'v wk-z');
    const zeig = () => {
      const p = S.h2Vol, e = spart(p); r.style.setProperty('--p', p + '%'); r.setAttribute('aria-valuetext', `${p} Prozent Wasserstoff, ${nf(e, 0)} Prozent weniger CO₂`); $('#h2b-v').textContent = p + '\u00a0%';
      const t = (sch, a, n, v) => { const f = el('figure', 'wk-t'); f.append(glas(sch, a), el('b', null, v), el('figcaption', null, n)); return f; };
      $('#h2b-tanks').replaceChildren(t([[100 - p, ET.gas, p < 85 ? 'Erdgas' : null], [p, H2, p > 14 ? 'H₂' : null]], `Im Rohr ${p} Prozent Wasserstoff`, 'Wasserstoff im Rohr', p + ' %'), t([[100 - e, H.wert(e / 100)]], `CO₂ im Abgas: noch ${nf(100 - e, 0)} Prozent`, 'CO₂ im Abgas', nf(100 - e, 0) + ' %'));
      lot.attr('x1', x(p)).attr('x2', x(p)).attr('y1', y(0)).attr('y2', y(e)); pt.attr('cx', x(p)).attr('cy', y(e)); const li = p > 78; tx.attr('x', x(p) + (li ? -16 : 14)).attr('y', y(e) + (li ? 2 : 22)).attr('text-anchor', li ? 'end' : 'start').text(nf(e, 0) + '\u00a0%');
    };
    zeig();
  }

  return [drawPrim, drawMix, drawKohle, drawZubau, drawChina, drawKosten, drawCO2Welt, drawSpeicher, drawRZ, drawWoche, drawLeistung, drawH2Mix];
};
