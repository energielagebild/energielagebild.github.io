/* Energie der Welt, Speicher, Rechenzentren und Vergleichswochen: zwölf Karten, die app.js beim Zeichnen aufruft.
   Daten: data/weltdaten.json (Our World in Data, IRENA; wöchentlich geprüft) und data/wochen.json (SMARD) aus scripts/update.py,
   data/ausblick.json von Hand. H = gemeinsame Helfer aus app.js.
   Gestaltung: jede Karte nimmt die Form, die dieselbe Art Zahl anderswo auf der Seite hat (Tanks, Vergleichsbalken, Felder, Batterie). */
window.WELTKARTEN = (H) => {
  const { S, C, $, el, sv, nf, ET, wert, hitze, tankFig, nid, svgIn, yGrid, showTip, tip, segInit, legendSet, hrows, first } = H;
  Object.assign(S, { prLand: 'welt', prArt: 'ges', mixWahl: ['EU', 'Frankreich', 'Norwegen', 'USA', 'China', 'Indien', 'Welt'], zuArt: 'solar', coArt: 'heute', rzArt: 'welt', woArt: 'sommer', h2Vol: 50 });
  /* Veränderungen: Grün ist die günstige Richtung, Rot die ungünstige (Toms Wunsch, 27.12.2026) */
  const GUT = () => H.FB('#3ddc74'), SCHLECHT = () => C.rot;
  const summe = (a) => a.reduce((x, y) => x + (y || 0), 0);
  const schmal = (box) => box.clientWidth < 560;
  const vz = (v, d = 0) => `${v < 0 ? '−' : '+'}${nf(Math.abs(v), d)}`;
  const T = (g, x, y, t, a = 'start', cls = null) => g.append('text').attr('x', x).attr('y', y).attr('text-anchor', a).attr('class', cls).text(H.fest(t));
  /* Kennzahlen über einer Grafik: [Name, Wert, Einheit, Farbpunkt, gut oder schlecht] */
  const minis = (id, rows) => { const b = typeof id === 'string' ? $(id) : id; if (!b) return; b.replaceChildren(...rows.map(([l, v, u, c, t]) => { const d = el('div'); const s = el('span', null, l); if (c) { const i = el('i', 'wk-pt'); i.style.background = c; s.prepend(i); } const w = el('b', t ? 't-' + t : null, v); if (u) w.append(el('em', null, '\u00a0' + u)); d.append(s, w); return d; })); };
  const jahre = (svg, x, H0, m, werte) => svg.append('g').attr('transform', `translate(0,${H0 - m.b})`).call(d3.axisBottom(x).tickValues(werte).tickSize(0).tickPadding(9).tickFormat(d3.format('d')));
  /* erster Auftritt: die Grafik läuft von links nach rechts auf */
  const auflaufen = (svg, g, key, von, W, H0) => { if (!first(key)) return; const id = nid('cl'); svg.append('clipPath').attr('id', id).append('rect').attr('width', von).attr('height', H0).transition().duration(1200).ease(d3.easeCubicInOut).attr('width', W); g.attr('clip-path', `url(#${id})`); };
  const linie = (g, D, px, py, c) => { g.append('path').attr('fill', 'none').attr('stroke', c).attr('stroke-width', 2).attr('d', d3.line().x(px).y(py).curve(d3.curveMonotoneX)(D)); const e = D[D.length - 1]; g.append('circle').attr('cx', px(e)).attr('cy', py(e)).attr('r', 3.5).attr('fill', c).attr('stroke', C.surface).attr('stroke-width', 1.5); };
  /* Zeiger über einer Zeitreihe: Hilfslinie und Kasten */
  const lesen = (box, svg, { x0, x1, y0, y1, n, px, zeilen }) => {
    const t = tip(box); const l = svg.append('line').attr('y1', y0).attr('y2', y1).attr('stroke', C.mute).style('opacity', 0).style('pointer-events', 'none');
    svg.append('rect').attr('x', x0).attr('y', y0).attr('width', x1 - x0).attr('height', y1 - y0).attr('fill', 'transparent')
      .on('pointermove pointerdown', (ev) => { const [mx] = d3.pointer(ev); let i = 0; for (let k = 1; k < n; k++) if (Math.abs(px(k) - mx) < Math.abs(px(i) - mx)) i = k; l.attr('x1', px(i)).attr('x2', px(i)).style('opacity', 1); showTip(box, t, zeilen(i), px(i), 0); })
      .on('pointerleave mouseleave', () => { t.style.opacity = 0; l.style('opacity', 0); });
  };
  /* Tank mit Name und Zahl darunter, wie bei „Erneuerbare über den Strom hinaus“ */
  const tank = (sch, name, aria, ix) => { const v = summe(sch.map((r) => r[0])), t = el('div', 'tank'), top = el('div', 'top'), b = el('b', null, nf(v, 0)); b.append(el('small', null, '%')); top.append(el('span', null, name), b); t.append(tankFig(v, aria, ix, sch), top); return t; };
  /* Felder wie bei „Elektrolyse: Ziel und Wirklichkeit“: farbe(i) gibt [Farbe, gestreift?, umrandet?] oder nichts für ein leeres Feld */
  const felder = (n, sp, farbe, aria) => { const g = el('div', 'h2grid wk-feld'); g.style.setProperty('--n', sp); g.setAttribute('role', 'img'); g.setAttribute('aria-label', aria); for (let i = 0; i < n; i++) { const f = farbe(i), q = el('i', f ? (f[1] ? 'plan' : 'voll') + (f[2] ? ' de' : '') : null); if (f) q.style.setProperty('--c', f[0]); q.style.setProperty('--d', Math.min(i, 60) * 14 + 'ms'); g.append(q); } return g; };
  const gestreift = (c) => `repeating-linear-gradient(135deg, ${c} 0 2px, transparent 2px 4px)`;

  /* 1 Womit die Welt läuft */
  const PK = () => [['kohle', 'Kohle', ET.kohle], ['oel', 'Öl', ET.oel], ['gas', 'Gas', ET.gas], ['kern', 'Kernenergie', ET.kern], ['ee', 'Erneuerbare', ET.ee]];
  function drawPrim() {
    const box = $('#c-prim'), roh = S.wd && S.wd.primaer && S.wd.primaer[S.prLand]; if (!box || !roh) return;
    segInit('#pr-land', 'prLand', drawPrim); segInit('#pr-art', 'prArt', drawPrim);
    const kopf = S.prArt === 'kopf', f = (v, r) => (kopf ? v * 1000 / r[6] / 365 : v * .0036), u = kopf ? 'kWh' : 'EJ';
    const D = roh.map((r) => ({ y: r[0], ...Object.fromEntries(PK().map(([k], i) => [k, f(r[i + 1], r)])) })); const tot = (d) => summe(PK().map(([k]) => d[k])); const fos = (d) => (d.kohle + d.oel + d.gas) / tot(d) * 100;
    const e = D[D.length - 1], a = D[0]; const st = (v) => nf(v, v < 20 ? 1 : 0);
    minis('#pr-minis', [[`Kohle, Öl und Gas ${e.y}`, nf(fos(e), 0), '%'], [kopf ? 'Pro Person und Tag' : 'Energie im Jahr', st(tot(e)), u], [`Gegenüber ${a.y}`, tot(e) / tot(a) >= 2 ? nf(tot(e) / tot(a), 1) + '-fach' : vz((tot(e) / tot(a) - 1) * 100) + '\u00a0%', null, null, tot(e) > tot(a) ? 'schlecht' : 'gut']]);
    const s = schmal(box), H0 = s ? 270 : 300, m = { t: 46, r: 8, b: 24, l: 36 }; const [svg, W] = svgIn(box, H0);
    const x = d3.scaleLinear([a.y, e.y], [m.l, W - m.r]), y = d3.scaleLinear([0, d3.max(D, tot) * 1.02], [H0 - m.b, m.t]).nice();
    yGrid(svg, y, m, W, (v) => nf(v, 0), 4); T(svg, 0, 11, kopf ? 'kWh pro Person und Tag' : 'Exajoule pro Jahr'); jahre(svg, x, H0, m, s ? [1970, 1990, 2010] : [1970, 1980, 1990, 2000, 2010, 2020]);
    const g = svg.append('g'); auflaufen(svg, g, 'prim', m.l, W, H0);
    d3.stack().keys(PK().map((p) => p[0]))(D).forEach((z, i) => g.append('path').attr('fill', PK()[i][2]).attr('stroke', C.surface).attr('stroke-width', .7).attr('d', d3.area().x((d) => x(d.data.y)).y0((d) => y(d[0])).y1((d) => y(d[1])).curve(d3.curveMonotoneX)(z)));
    /* Marken in zwei Zeilen über der Fläche, damit sie sich nirgends treffen */
    [[1973, '1. Ölkrise', 0], [1979, '2. Ölkrise', 1], [2009, 'Finanzkrise', 0], [2020, 'Corona', 1]].forEach(([j, t, z]) => {
      const d = D.find((q) => q.y === j); if (!d) return; const yy = 26 + z * 15, re = j > 2000; svg.append('line').attr('x1', x(j)).attr('x2', x(j)).attr('y1', yy - 9).attr('y2', y(tot(d))).attr('stroke', C.faint).attr('stroke-dasharray', '2 3'); T(svg, x(j) + (re ? -6 : 6), yy, t, re ? 'end' : 'start', 'ann'); });
    legendSet('#pr-legend', PK().map(([k, n, c]) => [c, `${n} ${nf(e[k] / tot(e) * 100, 0)} %`]));
    lesen(box, svg, { x0: m.l, x1: W - m.r, y0: m.t, y1: H0 - m.b, n: D.length, px: (i) => x(D[i].y), zeilen: (i) => { const d = D[i]; return [[String(d.y), `· ${st(tot(d))} ${u}, ${nf(fos(d), 0)} % fossil`], ...PK().slice().reverse().filter(([k]) => d[k] > tot(d) * .001).map(([k, n, c]) => [n, `${st(d[k])} ${u}`, c])]; } });
  }

  /* 2 Strommix der Welt: dieselben Balken wie „Strommix im Vergleich“. Zahl = Stelle in den Daten */
  const MK = () => [['Kohle', ET.kohle, 0], ['Öl', ET.oel, 1], ['Gas', ET.gas, 2], ['Kernenergie', ET.kern, 3], ['Biomasse und Sonstige', ET.bio, 7], ['Wasser', ET.wasser, 4], ['Wind', ET.wind, 5], ['Solar', ET.solar, 6]];
  function drawMix() {
    const box = $('#c-mix'), mix = S.wd && S.wd.mix; if (!box || !mix || !mix.Deutschland) return;
    const oeko = (l) => summe(mix[l].a.slice(4)); const zeig = ['Deutschland', ...S.mixWahl.filter((l) => mix[l]).sort((p, q) => oeko(q) - oeko(p))];
    const alt = tip(box), kopf = el('div', 'vgl-h'), ul = el('ul', 'vgl'); kopf.append(el('span', null, ''), el('span', null, 'Anteil an der Stromerzeugung'), el('span', null, 'Ökostrom'));
    zeig.forEach((l, ri) => {
      const li = el('li'), bar = el('div', 'vbar'), a = mix[l].a; bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', `${l}: ${MK().map(([n, , k]) => `${n} ${nf(a[k], 0)} Prozent`).join(', ')}`);
      MK().forEach(([, c, k], i) => { if (a[k] < .05) return; const q = el('i'); q.style.flexGrow = a[k]; q.style.background = c; q.style.transitionDelay = ri * 50 + i * 25 + 'ms'; bar.append(q); });
      const zeile = (ev) => showTip(box, alt, [[l, `· ${mix[l].jahr}`], ...MK().slice().reverse().filter(([, , k]) => a[k] >= .1).map(([n, c, k]) => [n, nf(a[k], 1) + ' %', c])], ev.clientX - box.getBoundingClientRect().left, 0);
      bar.addEventListener('pointermove', zeile); bar.addEventListener('pointerdown', zeile); ['pointerleave', 'mouseleave'].forEach((e) => bar.addEventListener(e, () => { alt.style.opacity = 0; }));
      li.append(el('span', 'l', l), bar, el('span', 'e', nf(oeko(l), 0) + ' %')); ul.append(li);
    });
    box.replaceChildren(alt, kopf, ul); legendSet('#mix-legend', MK().slice().reverse().map(([n, c]) => [c, n]));
    const w = $('#mix-wahl'); if (w) {
      w.replaceChildren(...Object.keys(mix).filter((l) => l !== 'Deutschland').sort((p, q) => p.localeCompare(q, 'de')).map((l) => { const b = el('button', 'kw-b', l); b.type = 'button'; const an = S.mixWahl.includes(l); b.setAttribute('aria-pressed', String(an));
        /* höchstens neun Länder neben Deutschland, das am längsten gewählte weicht */
        b.addEventListener('click', () => { S.mixWahl = an ? S.mixWahl.filter((q) => q !== l) : [...S.mixWahl, l].slice(-9); drawMix(); const n = [...w.children].find((q) => q.textContent === l); if (n) n.focus({ preventScroll: true }); }); return b; }));
    }
  }

  /* 3 Kohle gegen Erneuerbare */
  const KG = () => [['Erneuerbare', ET.ee, 2], ['Kohle', ET.kohle, 1], ['Gas', ET.gas, 3], ['Kernenergie', ET.kern, 4]];
  function drawKohle() {
    const box = $('#c-kohle'), D = S.wd && S.wd.strom; if (!box || !D) return;
    const s = schmal(box), H0 = 260, m = { t: 26, r: 8, b: 24, l: 44 }; const [svg, W] = svgIn(box, H0); const e = D[D.length - 1];
    minis('#kohle-minis', KG().map(([n, c, i]) => [`${n} ${e[0]}`, nf(e[i] / e[5] * 100, i < 3 ? 1 : 0), '%', c]));
    const x = d3.scaleLinear([D[0][0], e[0]], [m.l, W - m.r]), y = d3.scaleLinear([0, d3.max(D, (r) => Math.max(...r.slice(1, 5)))], [H0 - m.b, m.t]).nice();
    yGrid(svg, y, m, W, (v) => nf(v, 0), 4); T(svg, 0, 11, 'Terawattstunden pro Jahr'); jahre(svg, x, H0, m, [2000, 2005, 2010, 2015, 2020, 2025].filter((v) => v <= e[0] && (!s || v % 10 === 0)));
    const g = svg.append('g'); auflaufen(svg, g, 'kohle', m.l, W + 8, H0); KG().slice().reverse().forEach(([, c, i]) => linie(g, D, (r) => x(r[0]), (r) => y(r[i]), c));
    const kr = D.findIndex((r) => r[2] > r[1]); if (kr > 0) { const r = D[kr]; T(svg, x(r[0]) - 12, y(Math.max(r[1], r[2])) - 9, `${r[0]} überholt`, 'end', 'ann'); }
    lesen(box, svg, { x0: m.l, x1: W - m.r, y0: m.t, y1: H0 - m.b, n: D.length, px: (i) => x(D[i][0]), zeilen: (i) => [[String(D[i][0])], ...KG().map(([n, c, k]) => [n, `${nf(D[i][k], 0)} TWh, ${nf(D[i][k] / D[i][5] * 100, 1)} %`, c])] });
  }

  /* 4 Solar und Wind heben ab */
  function drawZubau() {
    const box = $('#c-zubau'), z = S.wd && S.wd.zubau; $('#card-zubau').hidden = !z; if (!box || !z) return; segInit('#zu-seg', 'zuArt', drawZubau);
    const d = z[S.zuArt], c = ET[S.zuArt], dunkel = d3.color(c).darker(1.7).formatHex(), H0 = 290, m = { t: 26, r: 4, b: 24, l: 34 }; const [svg, W] = svgIn(box, H0), s = schmal(box);
    const L = [['China', c, (i) => d.china[i]], ['Übrige Länder', dunkel, (i) => d.usa[i] + d.indien[i] + d.rest[i]], ['Deutschland', C.fg, (i) => d.de[i]]];
    const x = d3.scaleBand(d.jahre, [m.l, W - m.r]).padding(.3), y = d3.scaleLinear([0, Math.max(d.bestand_de, ...d.welt) * 1.04], [H0 - m.b, m.t]).nice();
    yGrid(svg, y, m, W, (v) => nf(v, 0), 4); T(svg, 0, 11, 'Gigawatt pro Jahr'); const t = tip(box), neu = first('zubau');
    d.jahre.forEach((j, i) => {
      const h = summe(L.map((l) => l[2](i))), id = nid('zb'), bw = x.bandwidth(), g = svg.append('g'), cp = svg.append('clipPath').attr('id', id).append('rect').attr('x', x(j)).attr('width', bw).attr('rx', Math.min(3, bw / 2)); let b = 0;
      if (neu) cp.attr('y', y(0)).attr('height', 0).transition().delay(i * 50).duration(700).ease(d3.easeCubicOut).attr('y', y(h)).attr('height', y(0) - y(h)); else cp.attr('y', y(h)).attr('height', y(0) - y(h));
      const f = g.append('g').attr('clip-path', `url(#${id})`); L.forEach(([, k, v]) => { const w = v(i); f.append('rect').attr('x', x(j)).attr('width', bw).attr('y', y(b + w)).attr('height', y(b) - y(b + w)).attr('fill', k); b += w; });
      /* Zahl nie auf der gestrichelten Linie */
      const yl = y(d.bestand_de); let yt = y(h) - 6; if (yt > yl - 4 && yt - 11 < yl + 3) yt = yl - 6;
      T(g, x(j) + bw / 2, yt, nf(h, 0), 'middle', 'v'); T(g, x(j) + bw / 2, H0 - 6, s ? '’' + String(j).slice(2) : j, 'middle');
      g.append('rect').attr('x', x(j) - 2).attr('width', x.step()).attr('y', m.t).attr('height', H0 - m.t - m.b).attr('fill', 'transparent').on('pointermove pointerdown', () => { f.attr('opacity', .7); showTip(box, t, [[String(j), `· ${nf(h, 0)} GW neu`], ...[['Deutschland', 'de', C.fg], ['Übrige Länder', 'rest', dunkel], ['Indien', 'indien', dunkel], ['USA', 'usa', dunkel], ['China', 'china', c]].map(([n, k, q]) => [n, nf(d[k][i], d[k][i] < 10 ? 1 : 0) + ' GW', q])], x(j) + bw / 2, 0); }).on('pointerleave mouseleave', () => { f.attr('opacity', 1); t.style.opacity = 0; });
    });
    const yb = y(d.bestand_de); svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', yb).attr('y2', yb).attr('stroke', C.fg).attr('stroke-width', 1.2).attr('stroke-dasharray', '4 4').style('pointer-events', 'none'); svg.selectAll('text.v').raise();
    /* Anderswo auf der Seite steht die Zahl des BDEW, der mehr Solarleistung zählt */
    const pv = ((S.vb && S.vb.fakten) || []).find((q) => q.id === 'pv'); $('#zu-note').textContent = S.zuArt === 'solar' && pv ? H.fest(`Nach Zählung von IRENA. Der BDEW kommt für Deutschland auf ${nf(pv.wert, 0)} GW.`) : '';
    legendSet('#zu-legend', [...L.map(([n, k]) => [k, n]), [C.fg, H.fest(`alles, was in Deutschland steht: ${nf(d.bestand_de, 0)} GW`), 'dashed']]);
  }

  /* 12 China und der Rest der Welt */
  function drawChina() {
    const box = $('#c-china'), z = S.wd && S.wd.zubau; $('#card-china').hidden = !z; if (!box || !z) return;
    const i = z.solar.jahre.length - 1, v = (k, a) => z[a][k][i], GW = 5; $('#cn-tag').textContent = z.solar.jahre[i]; const welt = (a) => v('welt', a) - v('china', a); box.replaceChildren();
    const P = [['China', v('china', 'solar'), v('china', 'wind'), 0, 0], ['Alle anderen Länder', welt('solar'), welt('wind'), v('de', 'solar'), v('de', 'wind')]], max = Math.max(...P.map((p) => Math.round(p[1] / GW) + Math.round(p[2] / GW)));
    P.forEach(([n, so, wi, ds, dw]) => {
      const a = Math.round(so / GW), b = Math.round(wi / GW), de = [Math.round(ds / GW), Math.round(dw / GW)], f = el('figure'), k = el('div', 'minis'); minis(k, [[n, nf(so + wi, 0), 'GW']]);
      f.append(k, felder(Math.ceil(max / 8) * 8, 8, (q) => (q < a ? [ET.solar, 0, q < de[0]] : q < a + b ? [ET.wind, 0, q - a < de[1]] : null), `${n}: ${nf(so, 0)} Gigawatt Solar und ${nf(wi, 0)} Gigawatt Wind neu`)); box.append(f);
    });
    legendSet('#cn-legend', [[ET.solar, 'Solar'], [ET.wind, 'Wind']]); const s = el('span'); s.append(el('i', 'wk-rand'), H.fest(`Deutschland, ${nf(v('de', 'solar') + v('de', 'wind'), 0)} GW`)); $('#cn-legend').append(s);
  }

  /* 5 Was neuer Strom kostet: dieselben Zeilen wie „Was 100 km kosten“ */
  function drawKosten() {
    const box = $('#c-kosten'), K = S.ab && S.ab.kosten; if (!box || !K || !K.rows) return; $('#ko-tag').textContent = K.jahr;
    const R = K.rows.slice().sort((a, b) => a.wert - b.wert), lo = R[0].wert, hi = R[R.length - 1].wert; box.replaceChildren();
    R.forEach((r, i) => {
      const row = el('div', 'hc'), lab = el('div', 'hc-l'), sp = el('span'), bar = el('div', 'hc-bar'), it = el('i'), val = el('div', 'hc-v'), auf = r.seit2010 > 0;
      sp.append(el('span', auf ? 't-schlecht' : 't-gut', H.fest(`${nf(Math.abs(r.seit2010), 0)} % ${auf ? 'teurer' : 'billiger'}`)), ' als 2010, zum Vorjahr ', el('span', { gesunken: 't-gut', gestiegen: 't-schlecht' }[r.vorjahr] || null, r.vorjahr)); lab.append(el('b', null, r.name), sp);
      it.style.background = wert(1 - (r.wert - lo) / (hi - lo)); it.style.setProperty('--w', r.wert / (hi * 1.05) * 100 + '%'); it.style.transitionDelay = i * 90 + 'ms'; bar.append(it); val.append(el('b', null, nf(r.wert, 0)), el('small', null, '$/MWh')); row.append(lab, bar, val); box.append(row);
    });
  }

  /* 6 CO₂-Ausstoß der Welt */
  function drawCO2Welt() {
    const box = $('#c-co2w'), c = S.wd && S.wd.co2; if (!box || !c) return; segInit('#co-seg', 'coArt', drawCO2Welt); $('#co-tag').textContent = c.jahr;
    const D = c.welt.slice(1).map((r, i) => ({ y: r[0], v: r[1], d: r[1] - c.welt[i][1] })), e = D[D.length - 1]; const s = schmal(box), H0 = 340, m = { t: 26, r: 8, b: 20, l: 34 }, K = 220; const [svg, W] = svgIn(box, H0);
    minis('#co-minis', [['Milliarden Tonnen', nf(e.v, 1)], ['Zum Vorjahr', vz(e.d / (e.v - e.d) * 100, 1), '%', null, e.d > 0 ? 'schlecht' : 'gut'], ['Pro Person im Weltmittel', nf(c.welt_kopf, 1), 't']]);
    const x = d3.scaleBand(D.map((d) => d.y), [m.l, W - m.r]).padding(.3), mx = (d) => x(d.y) + x.bandwidth() / 2, top = d3.max(D, (d) => d.v), y = d3.scaleLinear([0, top], [K, m.t]).nice(), l = d3.max(D, (d) => Math.abs(d.d)), z = d3.scaleLinear([-l, l], [H0 - 4, K + 44]);
    yGrid(svg, y, m, W, (v) => nf(v, 0), 4); T(svg, 0, 11, 'Milliarden Tonnen pro Jahr'); [1960, 1980, 2000, e.y].forEach((j, i) => T(svg, mx({ y: j }), K + 18, j, i === 3 ? 'end' : 'middle').attr('dx', i === 3 ? 8 : 0));
    /* je mehr Ausstoß, desto röter, wie die Linie bei „Der Weg zu 80 %“ */
    const id = nid('cg'), gr = svg.append('defs').append('linearGradient').attr('id', id).attr('gradientUnits', 'userSpaceOnUse').attr('x1', 0).attr('x2', 0).attr('y1', y(0)).attr('y2', y(top)); d3.range(0, 1.001, .1).forEach((o) => gr.append('stop').attr('offset', o).attr('stop-color', wert(1 - o)));
    const g = svg.append('g'); auflaufen(svg, g, 'co2w', m.l, W + 8, H0); g.append('path').attr('fill', `url(#${id})`).attr('opacity', .2).attr('d', d3.area().x(mx).y0(K).y1((d) => y(d.v)).curve(d3.curveMonotoneX)(D));
    g.append('path').attr('fill', 'none').attr('stroke', `url(#${id})`).attr('stroke-width', 2.6).attr('d', d3.line().x(mx).y((d) => y(d.v)).curve(d3.curveMonotoneX)(D)); g.append('circle').attr('cx', mx(e)).attr('cy', y(e.v)).attr('r', 3.5).attr('fill', wert(0));
    T(svg, 0, K + 38, 'Veränderung zum Vorjahr');
    D.forEach((d) => svg.append('rect').attr('x', x(d.y)).attr('width', x.bandwidth()).attr('y', Math.min(z(0), z(d.d))).attr('height', Math.max(1, Math.abs(z(d.d) - z(0)))).attr('rx', 1).attr('fill', d.d < 0 ? GUT() : SCHLECHT()));
    [[2009, 'Finanzkrise'], [2020, 'Corona']].forEach(([j, t]) => { const d = D.find((q) => q.y === j); if (d) T(svg, mx(d) - 7, Math.min(H0 - 6, Math.max(z(0) + 24, z(d.d))), t, 'end', 'ann'); });
    lesen(box, svg, { x0: m.l, x1: W - m.r, y0: m.t, y1: H0, n: D.length, px: (i) => mx(D[i]), zeilen: (i) => [[String(D[i].y), `· ${nf(D[i].v, 1)} Mrd. t`], ['Zum Vorjahr', `${vz(D[i].d * 1000)} Mio. t`, D[i].d < 0 ? GUT() : SCHLECHT()]] });
    const i = { heute: 0, kopf: 1, seit: 2 }[S.coArt], kopf = i === 1; $('#co-h').textContent = [`Anteil am weltweiten Ausstoß ${c.jahr}`, `Tonnen pro Person ${c.jahr}`, 'Anteil an allem CO₂ seit 1750'][i];
    const R = Object.entries(c.laender).map(([n, v]) => ({ label: n, v: v[i], n })); if (kopf) R.push({ label: 'Weltmittel', v: c.welt_kopf }); const gr2 = Math.max(...R.map((r) => r.v)); R.forEach((r) => { r.col = kopf ? wert(1 - r.v / 15) : hitze(r.v / gr2); });
    hrows($('#co-rang'), R.sort((a, b) => b.v - a.v), { fmt: (v) => (kopf ? nf(v, 1) + ' t' : nf(v, 1) + ' %'), hi: 'Deutschland' });
  }

  /* 7 Batteriespeicher in Deutschland: eine große Batterie wie bei „Wie viel Ökostrom im Verkehr steckt“, Speicher überall türkis */
  function drawSpeicher() {
    const box = $('#c-speicher'), d = S.ab && S.ab.speicher; if (!box || !d) return; $('#sp-tag').textContent = d.stand;
    const T3 = [['Privathäuser', d.haus, ET.batt], ['Gewerbe', d.gewerbe, H.FB('#d5fbf8')], ['Großspeicher', d.gross, ET.pump]], ist = summe(T3.map((t) => t[1])), alles = ist + d.geplant;
    const bt = el('div', 'gr-bt wk-bat'), f = el('div', 'wk-lade'); T3.forEach(([, v, c]) => { const i = el('i'); i.style.flexGrow = v; i.style.background = c; f.append(i); }); f.style.setProperty('--w', ist / alles * 100 + '%');
    const p = el('div', 'wk-plan'); p.style.setProperty('--w', d.geplant / alles * 100 + '%'); bt.append(f, p); box.replaceChildren(bt);
    minis('#sp-minis', [...T3.map(([n, v, c]) => [n, nf(v, 1), 'GWh', c]), ['Großspeicher geplant', nf(d.geplant, 1), 'GWh', gestreift(ET.pump)]]);
    const br = S.vb && (S.vb.fakten || []).find((q) => q.id === 'brutto'); const min = br && ist / (br.wert * 1000 / 8760) * 60; $('#sp-min').textContent = min ? nf(min, 0) : '–'; $('#sp-ist').textContent = H.fest(`${nf(ist, 1)} GWh`);
  }

  /* 8 Stromhunger der Rechenzentren: Felder als Wärmeskala, je mehr Strom, desto wärmer */
  function drawRZ() {
    const box = $('#c-rz'), d = S.ab && S.ab.rechenzentren; if (!box || !d) return; segInit('#rz-seg', 'rzArt', drawRZ);
    const welt = S.rzArt === 'welt', r = d[S.rzArt], je = welt ? 10 : 1, N = welt ? 100 : 40, br = ((S.vb && S.vb.fakten) || []).find((q) => q.id === 'brutto'), bv = br ? br.wert : 517, ant = (v) => `${nf(v / bv * 100, 0)} %`;
    $('#rz-sub').textContent = H.fest(welt ? 'Strom aller Rechenzentren der Welt im Vergleich zum ganzen deutschen Stromverbrauch. Ein Feld sind 10 TWh im Jahr.' : 'Strom der Rechenzentren in Deutschland. Ein Feld ist 1 TWh im Jahr, so viel verbrauchen etwa 300.000 Haushalte.');
    const P = [[`Rechenzentren ${r.heute_jahr}`, `${r.heute}`, r.heute, 0, welt ? null : `${ant(r.heute)} des Stromverbrauchs`], [`Rechenzentren ${r.dann_jahr}`, r.dann_bis ? `${r.dann} bis ${r.dann_bis}` : `${r.dann}`, r.heute, (r.dann_bis || r.dann) - r.heute, welt ? null : `rund ${ant((r.dann + r.dann_bis) / 2)} des heutigen Stromverbrauchs`]]; if (welt) P.push(['Ganz Deutschland 2025', nf(bv, 0), bv, 0]);
    box.replaceChildren(); box.style.setProperty('--n', P.length);
    P.forEach(([n, v, ist, neu, satz]) => {
      const f = el('figure'), k = el('div', 'minis'), an = Math.round(ist / je), zu = Math.round((ist + neu) / je); minis(k, [[n, v, 'TWh']]);
      f.append(k, felder(N, 10, (i) => (i < zu ? [hitze(i / (N - 1)), i >= an] : null), `${n}: ${v} Terawattstunden`)); if (satz) f.append(el('p', 'ees-t', H.fest(satz))); box.append(f);
    });
    legendSet('#rz-legend', [[`linear-gradient(90deg, ${[0, .5, 1].map(hitze).join(', ')})`, 'heute'], [gestreift(hitze(.85)), welt ? 'Zuwachs bis 2030 (Prognose der IEA)' : 'Zuwachs bis 2030 (Prognose von Bitkom)']]);
  }

  /* 9 Eine Woche Strom, damals und heute */
  const WK = () => [['kern', 'Kernenergie', ET.kern], ['bk', 'Braunkohle', ET.bk], ['sk', 'Steinkohle', ET.sk], ['gas', 'Gas', ET.gas], ['sonst', 'Übrige', ET.sonst], ['bio', 'Biomasse', ET.bio], ['wasser', 'Wasser', ET.wasser], ['wind', 'Wind', ET.wind], ['solar', 'Solar', ET.solar]];
  function drawWoche() {
    const box = $('#c-woche'), w = S.wo; if (!box || !w || !w.sommer_alt || !w.winter_neu) return; segInit('#wo-seg', 'woArt', drawWoche);
    const som = S.woArt === 'sommer', P = [w[S.woArt + '_alt'], w[S.woArt + '_neu']]; const tot = (d, i) => summe(WK().map(([k]) => d[k][i])); const ymax = Math.max(...P.map((d) => Math.max(...d.last, ...d.last.map((_, i) => tot(d, i)))));
    $('#wo-sub').textContent = som ? `Stromerzeugung in Deutschland, Stunde für Stunde, beide Male in Kalenderwoche ${P[0].kw}.` : 'Stromerzeugung in Deutschland, Stunde für Stunde, jeweils in der Winterwoche mit dem wenigsten Wind- und Solarstrom: einmal aus dem Jahr 2015, einmal aus den letzten zwölf Monaten.';
    if (box.childElementCount !== 2) box.replaceChildren(el('div', 'wk-w'), el('div', 'wk-w'));
    const ant = (d, ks) => summe(ks.map((k) => summe(d[k]))) / summe(WK().map(([k]) => summe(d[k]))) * 100, GR = [['Wind und Solar', ['wind', 'solar'], 1], ['Kohle', ['bk', 'sk'], -1]];
    P.forEach((d, pi) => {
      const t = box.children[pi]; if (!t.childElementCount) t.append(el('h4'), el('div', 'minis'), el('div', 'chart')); const c = t.lastElementChild, n = d.last.length;
      const mo = new Date(d.montag + 'T12:00:00Z'), so = new Date(+mo + 6 * 864e5), tag = (q, o) => new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC', ...o }).format(q), gleich = mo.getUTCMonth() === so.getUTCMonth();
      t.firstElementChild.textContent = `${tag(mo, gleich ? { day: 'numeric' } : { day: 'numeric', month: 'short' })}${gleich ? '.' : ''} bis ${tag(so, { day: 'numeric', month: gleich ? 'long' : 'short', year: 'numeric' })}`;
      minis(t.children[1], GR.map(([name, ks]) => [name, nf(ant(d, ks), 0), '%'])); if (pi) GR.forEach(([, ks, gut], i) => { const df = ant(d, ks) - ant(P[0], ks); t.children[1].children[i].lastChild.append(el('span', 'wk-df ' + (df * gut >= 0 ? 't-gut' : 't-schlecht'), H.fest(`${vz(df)} Prozentpunkte`))); });
      const H0 = 250, m = { t: 22, r: 2, b: 24, l: 28 }; const [svg, W] = svgIn(c, H0); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Gestapelte Stromerzeugung ${d.jahr}, ${nf(ant(d, ['wind', 'solar']), 0)} Prozent aus Wind und Solar`);
      const x = d3.scaleLinear([0, n - 1], [m.l, W - m.r]), y = d3.scaleLinear([0, ymax], [H0 - m.b, m.t]).nice(); yGrid(svg, y, m, W, (v) => v, 4); T(svg, 0, 11, 'Gigawatt');
      const g = svg.append('g'); auflaufen(svg, g, 'woche' + pi, m.l, W, H0);
      d3.stack().keys(WK().map((k) => k[0]))(d.last.map((_, i) => Object.fromEntries(WK().map(([k]) => [k, d[k][i]])))).forEach((z, i) => g.append('path').attr('fill', WK()[i][2]).attr('stroke', C.surface).attr('stroke-width', .5).attr('d', d3.area().x((_, k) => x(k)).y0((q) => y(q[0])).y1((q) => y(q[1])).curve(d3.curveMonotoneX)(z)));
      g.append('path').attr('d', d3.line().x((_, i) => x(i)).y((v) => y(v)).curve(d3.curveMonotoneX)(d.last)).attr('fill', 'none').attr('stroke', C.fg).attr('stroke-width', 1.4).attr('stroke-dasharray', '4 3');
      ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach((q, i) => T(svg, x(i * 24 + 12), H0 - 6, q, 'middle'));
      lesen(c, svg, { x0: m.l, x1: W - m.r, y0: m.t, y1: H0 - m.b, n, px: x, zeilen: (i) => [[`${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][Math.min(6, Math.floor(i / 24))]}, ${String(i % 24).padStart(2, '0')} Uhr`], ...WK().slice().reverse().filter(([k]) => d[k][i] >= .1).map(([k, a, f]) => [a, nf(d[k][i], 1) + ' GW', f]), ['Verbrauch', nf(d.last[i], 1) + ' GW']] });
    });
    legendSet('#wo-legend', [...WK().slice().reverse().map(([, n, c]) => [c, n]), [C.fg, 'Verbrauch', 'dashed']]);
  }

  /* 10 Leistung ist nicht Strommenge */
  function drawLeistung() {
    const box = $('#c-leistung'), d = S.ab && S.ab.auslastung; if (!box || !d || box.childElementCount) return; $('#le-tag').textContent = d.jahr;
    const block = (t, sub, tanks) => { const b = el('section'), g = el('div', 'tanks ees'); g.append(...tanks); b.append(el('h4', null, t), el('p', 'sub', sub), g); return b; };
    const china = ({ wind, solar }, n, ix) => { const t = tank([[wind, ET.wind], [solar, ET.solar]], n, `China, ${n}: ${nf(wind + solar, 0)} Prozent aus Wind und Solar`, ix), lg = el('ul', 'ees-lg'); [['Solar', solar, ET.solar], ['Wind', wind, ET.wind]].forEach(([a, v, c]) => { const li = el('li'), i = el('i'); i.style.background = c; li.append(i, a, el('b', null, H.fest(`${nf(v, 0)} %`))); lg.append(li); }); t.append(lg); return t; };
    box.append(block('China: viel Leistung, weniger Strom', 'Anteil von Wind und Solar', [china(d.china.leistung, 'an der Leistung', 0), china(d.china.strom, 'am Strom', 1)]),
      block('Deutschland: Auslastung übers Jahr', 'Voll wäre ein Tank, wenn die Anlagen das ganze Jahr Tag und Nacht volle Leistung brächten', d.de.map((r, i) => { const v = r.stunden / 87.6, t = tank([[v, ET[r.k]]], r.name, `${r.name}: ${nf(v, 0)} Prozent Auslastung`, i + 2); t.append(el('p', 'ees-t', H.fest(`${nf(r.stunden, 0)} von 8.760 Stunden`))); return t; })));
  }

  /* 11 Wasserstoff ins Erdgas mischen. Heizwerte je Normkubikmeter: Methan 35,9 MJ, Wasserstoff 10,8 MJ, Verhältnis 3,328 */
  const spart = (p) => { const x = p / 100, g = (1 - x) * 3.328; return 100 * (1 - g / (g + x)); };
  function drawH2Mix() {
    const box = $('#c-h2bei'), r = $('#h2b-r'); if (!box || !r) return; if (!r._an) { r._an = true; r.addEventListener('input', () => { S.h2Vol = +r.value; r._zeig(); }); }
    const H0 = 290, m = { t: 26, r: 14, b: 40, l: 44 }; const [svg, W] = svgIn(box, H0); const x = d3.scaleLinear([0, 100], [m.l, W - m.r]), y = d3.scaleLinear([0, 100], [H0 - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => v + '\u00a0%', 4); T(svg, 0, 11, 'Gespartes CO₂'); [0, 50, 100].forEach((v) => T(svg, x(v), H0 - 22, v + ' %', v === 100 ? 'end' : 'middle').attr('dx', v === 100 ? 12 : 0)); T(svg, (m.l + W - m.r) / 2, H0 - 4, 'Wasserstoff im Gas (Volumen)', 'middle');
    svg.append('line').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(100)).attr('y2', y(100)).attr('stroke', C.mute).attr('stroke-dasharray', '4 4'); T(svg, x(62), y(76), 'So würde man es erwarten', 'end', 'ann');
    const id = nid('hg'), gr = svg.append('defs').append('linearGradient').attr('id', id).attr('gradientUnits', 'userSpaceOnUse').attr('x1', 0).attr('x2', 0).attr('y1', y(0)).attr('y2', y(100)); d3.range(0, 1.001, .1).forEach((o) => gr.append('stop').attr('offset', o).attr('stop-color', wert(o)));
    const K = d3.range(0, 101); svg.append('path').attr('fill', `url(#${id})`).attr('opacity', .2).attr('d', d3.area().x((d) => x(d)).y0(y(0)).y1((d) => y(spart(d)))(K)); svg.append('path').attr('fill', 'none').attr('stroke', `url(#${id})`).attr('stroke-width', 2.6).attr('d', d3.line().x((d) => x(d)).y((d) => y(spart(d)))(K));
    const lot = svg.append('line').attr('stroke', C.faint).attr('stroke-dasharray', '2 3'), pt = svg.append('circle').attr('r', 5).attr('fill', C.surface).attr('stroke', C.fg).attr('stroke-width', 1.5), tx = T(svg, 0, 0, '', 'start', 'v');
    r._zeig = () => {
      const p = S.h2Vol, e = spart(p); r.setAttribute('aria-valuetext', `${p} Prozent Wasserstoff, ${nf(e, 0)} Prozent weniger CO₂`); $('#h2b-v').textContent = p + '\u00a0%';
      const rohr = tank([[100 - p, ET.gas, 'Erdgas'], [p, H.FB('#8ff0c0'), 'H₂']], 'Wasserstoff', `Im Rohr ${p} Prozent Wasserstoff`, 0), luft = tank([[100 - e, wert(e / 100)]], 'CO₂ im Abgas', `CO₂ im Abgas: noch ${nf(100 - e, 0)} Prozent`, 1); rohr.querySelector('.top b').firstChild.textContent = p;
      /* die Wellen laufen beim Ziehen weiter, statt jedes Mal neu zu beginnen */
      [rohr, luft].forEach((t) => t.querySelectorAll('.wv').forEach((q) => { q.style.animationDelay = `-${Math.round(performance.now() % 44000)}ms`; })); $('#h2b-tanks').replaceChildren(rohr, luft);
      lot.attr('x1', x(p)).attr('x2', x(p)).attr('y1', y(0)).attr('y2', y(e)); pt.attr('cx', x(p)).attr('cy', y(e)); const li = p > 78; tx.attr('x', x(p) + (li ? -12 : 10)).attr('y', y(e) + (li ? 0 : 17)).attr('text-anchor', li ? 'end' : 'start').text(nf(e, 0) + '\u00a0%');
    };
    r._zeig();
  }

  return [drawPrim, drawMix, drawKohle, drawZubau, drawChina, drawKosten, drawCO2Welt, drawSpeicher, drawRZ, drawWoche, drawLeistung, drawH2Mix];
};
