/* Lagebild Energieversorgung – Frontend */
(() => {
  'use strict';
  const EC = 'https://api.energy-charts.info';
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* privat */ } } };
  const MOTION = matchMedia('(prefers-reduced-motion: no-preference)').matches && store.get('lagebild-motion') !== 'off';
  if (!MOTION) document.documentElement.classList.add('still');
  const S = { ct: store.get('lagebild-ct') === '1', q: '', k: [], mix: null, preis: null, ee30: null, jahr: [], erz: [], welt: [], europa: null, news: [], meta: null, region: '', live: { mix: false, preis: false } };
  const once = new Set();
  const first = (key) => { if (!MOTION || once.has(key)) return false; once.add(key); return true; };

  const nf = (v, d) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: d ?? 0, maximumFractionDigits: d ?? 1 }).format(v);
  const rows = (j) => Array.isArray(j) ? j : (j && j.rows) || [];
  const kRow = (id) => S.k.find((r) => r.id === id);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const safeUrl = (u) => /^https?:\/\//.test(u || '') ? u : null;
  const berlinDay = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(d);
  const hhmm = (ts) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(new Date(ts * 1000));
  const fmtDT = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const COL = { wind: '#4cc9f0', solar: '#ffc857', bio: '#3ddc97', gas: '#e0895a', kohle: '#8a7868', rest: '#a78bfa' };
  const GNAME = { wind: 'Wind', solar: 'Solar', bio: 'Biomasse & Wasser', gas: 'Erdgas', kohle: 'Kohle', rest: 'Sonstige & Speicher' };

  async function j(url, ms = 15000) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(url, { signal: c.signal, cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }

  /* ---------------- Daten ---------------- */
  async function loadLocal() {
    const names = ['kennzahlen', 'strommix', 'dayahead', 'ee30', 'eejahr', 'erzeugung2026', 'welt', 'europa', 'news', 'meta'];
    const res = await Promise.allSettled(names.map((n) => j(`data/${n}.json?v=${Math.floor(Date.now() / 6e4)}`)));
    const v = Object.fromEntries(names.map((n, i) => [n, res[i].status === 'fulfilled' ? res[i].value : null]));
    if (v.kennzahlen) S.k = rows(v.kennzahlen).map((r) => ({ ...r }));
    if (v.strommix && !S.live.mix) S.mix = { rows: rows(v.strommix), series: v.strommix.series || null, zeitraum: v.strommix.zeitraum || '' , stand: v.strommix.stand };
    if (v.dayahead && !S.live.preis) S.preis = { rows: rows(v.dayahead), datum: v.dayahead.datum || null };
    if (v.ee30) S.ee30 = rows(v.ee30);
    if (v.eejahr) S.jahr = rows(v.eejahr);
    if (v.erzeugung2026) S.erz = rows(v.erzeugung2026);
    if (v.welt) S.welt = rows(v.welt);
    if (v.europa) S.europa = v.europa;
    if (v.news) S.news = rows(v.news);
    S.meta = v.meta;
  }

  const MIX = {
    'Wind onshore': ['Wind an Land', 'Erneuerbar', 'wind'], 'Wind offshore': ['Wind auf See', 'Erneuerbar', 'wind'], 'Solar': ['Solar', 'Erneuerbar', 'solar'],
    'Biomass': ['Biomasse', 'Erneuerbar', 'bio'], 'Geothermal': ['Biomasse', 'Erneuerbar', 'bio'], 'Hydro Run-of-River': ['Laufwasser', 'Erneuerbar', 'bio'], 'Hydro water reservoir': ['Laufwasser', 'Erneuerbar', 'bio'],
    'Fossil gas': ['Erdgas', 'Fossil', 'gas'], 'Fossil brown coal / lignite': ['Braunkohle', 'Fossil', 'kohle'], 'Fossil hard coal': ['Steinkohle', 'Fossil', 'kohle'],
    'Fossil oil': ['Öl & Sonstige', 'Sonstige', 'rest'], 'Fossil coal-derived gas': ['Öl & Sonstige', 'Sonstige', 'rest'], 'Others': ['Öl & Sonstige', 'Sonstige', 'rest'],
    'Waste': ['Müll', 'Sonstige', 'rest'], 'Hydro pumped storage': ['Pumpspeicher', 'Speicher', 'rest'], 'Nuclear': ['Kernkraft', 'Fossil', 'rest'],
  };
  const mean = (a) => { const x = a.filter((v) => v != null); return x.length ? x.reduce((p, c) => p + c, 0) / x.length : null; };
  const lastV = (a) => { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i]; return null; };

  async function loadLive() {
    const d = berlinDay();
    try {
      const pp = await j(`${EC}/public_power?country=de&start=${d}&end=${d}`);
      const agg = {}; let share = null, shareNow = null; const by = {};
      pp.production_types.forEach((p) => {
        by[p.name] = p.data;
        if (p.name === 'Renewable share of load') { share = mean(p.data); shareNow = lastV(p.data); return; }
        const m = MIX[p.name]; if (!m) return; const v = mean(p.data); if (v == null || v <= 0) return;
        (agg[m[0]] ||= { quelle: m[0], gw: 0, gruppe: m[1] }).gw += v / 1000;
      });
      const series = [];
      pp.unix_seconds.forEach((t, i) => {
        const r = { t: hhmm(t), wind: 0, solar: 0, bio: 0, gas: 0, kohle: 0, rest: 0, last: null }; let any = false;
        for (const [name, data] of Object.entries(by)) { const m = MIX[name]; const v = data[i]; if (m && v != null && v > 0) { r[m[2]] += v / 1000; any = true; } }
        if (by.Load && by.Load[i] != null) r.last = by.Load[i] / 1000;
        if (any) series.push(r);
      });
      const mix = Object.values(agg).filter((r) => r.gw >= 0.05);
      if (mix.length && series.length) {
        const bis = series[series.length - 1].t;
        S.mix = { rows: mix, series, zeitraum: `heute 00:00–${bis} Uhr`, stand: new Date().toISOString() }; S.live.mix = true;
        if (share != null) {
          let r = kRow('ee_heute'); if (!r) { r = { id: 'ee_heute', label: 'Erneuerbare an der Last heute', einheit: '%' }; S.k.push(r); }
          Object.assign(r, { wert: Math.round(share * 10) / 10, kontext: `Tagesmittel bis ${bis} Uhr · zuletzt ${nf(shareNow ?? share, 0)} %`, bewertung: share >= 50 ? 'gut' : 'schlecht', quelle: 'Energy-Charts (Fraunhofer ISE), live' });
        }
      }
    } catch (e) { console.info('Live-Strommix nicht erreichbar, nutze gespeicherte Daten.', e); }
    try {
      const pr = await j(`${EC}/price?bzn=DE-LU&start=${d}&end=${d}`);
      const rs = [];
      pr.unix_seconds.forEach((t, i) => { const p = pr.price[i]; if (p != null && berlinDay(new Date(t * 1000)) === d) rs.push({ zeit: hhmm(t), preis: p }); });
      if (rs.length) {
        S.preis = { rows: rs, datum: d }; S.live.preis = true;
        const ps = rs.map((r) => r.preis); const avg = ps.reduce((a, b) => a + b, 0) / ps.length;
        const r = kRow('boerse'); if (r) Object.assign(r, { wert: Math.round(avg * 100) / 100, kontext: `Spanne ${nf(Math.min(...ps), 0)}–${nf(Math.max(...ps), 0)} €/MWh`, quelle: 'Energy-Charts / BNetzA SMARD, DE-LU, live' });
      }
    } catch (e) { console.info('Live-Preis nicht erreichbar, nutze gespeicherte Daten.', e); }
  }

  /* ---------------- Text & Kacheln ---------------- */
  function countUp(node, to, dec, key) {
    if (!first('count-' + key)) { node.textContent = nf(to, dec); return; }
    const t0 = performance.now(), dur = 1300;
    const step = (t) => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4); node.textContent = nf(to * e, dec); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  const decOf = (v) => (Math.abs(v) >= 1000 ? 0 : Number.isInteger(+v) ? 0 : (String(v).split('.')[1] || '').length > 1 && Math.abs(v) < 100 ? 2 : 1);

  function drawText() {
    $$('[data-k]').forEach((e, ix) => {
      const r = kRow(e.dataset.k); if (!r) { e.textContent = '–'; return; }
      const [val, , d2] = conv(r);
      const dec = d2 ?? (Math.abs(val) >= 100 ? (Math.abs(val) >= 1000 ? 0 : 1) : decOf(val));
      if (e.hasAttribute('data-count')) countUp(e, val, dec, 'k' + ix + (S.ct ? 'ct' : '')); else e.textContent = nf(val, dec);
    });
    $$('[data-tile]').forEach((card) => {
      const r = kRow(card.dataset.tile); card.replaceChildren(); if (!r) { card.hidden = true; return; }
      card.hidden = false;
      const lab = el('div', 'lab'); lab.append(el('span', null, r.label));
      if (INFO[r.id]) { const b = el('button', 'info', 'i'); b.type = 'button'; b.dataset.tip = 'Was bedeutet das?'; b.setAttribute('aria-label', `Erklärung: ${r.label}`); b.addEventListener('click', (ev) => { ev.stopPropagation(); openInfo(r.id, card); }); lab.append(b); card.classList.add('clickable'); card.onclick = (ev) => { if (!ev.target.closest('a')) openInfo(r.id, card); }; }
      card.append(lab);
      const [cv, cu, cd] = conv(r);
      const val = el('div', 'val'); const num = el('span'); num.id = 'tile-' + r.id;
      val.append(num, el('span', 'unit', card.dataset.unit || cu)); card.append(val);
      const dec = cd ?? (Math.abs(cv) >= 1000 ? 0 : decOf(cv));
      if (card.classList.contains('in')) countUp(num, cv, Math.min(dec, 2), 'tile-' + r.id + card.parentElement.id + (S.ct ? 'ct' : '')); else { num.textContent = nf(cv, Math.min(dec, 2)); card.dataset.pending = cv; card.dataset.dec = Math.min(dec, 2); }
      if (card.dataset.max) {
        const bar = el('div', 'bar'); const i = el('i'); i.style.background = `linear-gradient(90deg,${card.dataset.grad})`; bar.append(i); card.append(bar);
        i.dataset.w = Math.min(100, +r.wert / +card.dataset.max * 100) + '%';
        if (!MOTION || card.classList.contains('in')) requestAnimationFrame(() => { i.style.width = i.dataset.w; });
      }
      card.append(el('div', 'ctx t-' + (r.bewertung || 'neutral'), r.kontext || ''));
      card.append(srcNode(r, 'src'));
    });
    if (S.ee30 && S.ee30.length) {
      const v = S.ee30.map((r) => +r.anteil); const m = v.reduce((a, b) => a + b, 0) / v.length; const lo = S.ee30[v.indexOf(Math.min(...v))];
      $('#ee30-mittel').textContent = nf(m, 1);
      $('#ee30-ctx').textContent = `Spanne ${nf(Math.min(...v), 1)} % (${lo.datum.slice(8, 10)}.${lo.datum.slice(5, 7)}.) bis ${nf(Math.max(...v), 1)} %`;
    }
    const z = S.welt.find((r) => r.kennzahl === 'Zuwachs Nachfrage'); $('#welt-zuwachs').textContent = z ? nf(+z.wert, 0) : '–';
    if (S.mix) $('#mix-zeitraum').textContent = S.mix.zeitraum || 'heute';
    for (const [id, on] of [['#live-mix', S.live.mix], ['#live-preis', S.live.preis]]) { const b = $(id); b.textContent = on ? 'Live' : 'Stand'; b.classList.toggle('on', on); }
    const gasOk = S.meta && S.meta.sources && S.meta.sources.agsi && S.meta.sources.agsi.ok; $('#live-gas').textContent = gasOk ? 'Stündlich' : 'Stand'; $('#live-gas').classList.toggle('on', !!gasOk);
    const up = S.meta && S.meta.updated ? new Date(S.meta.updated) : null;
    const anyLive = S.live.mix || S.live.preis;
    $('#live-dot').classList.toggle('on', anyLive);
    $('#stand').replaceChildren(anyLive ? 'Live · ' : 'Stand · ', el('b', null, fmtDT.format(anyLive ? new Date() : (up || new Date())) + ' Uhr'));
    // Minis
    const ser = S.mix && S.mix.series; const lastRow = ser && ser.length ? ser[ser.length - 1] : null;
    $('#m-wind').textContent = lastRow ? nf(lastRow.wind, 1) + ' GW' : (S.mix ? nf(d3sum(S.mix.rows.filter((r) => /Wind/.test(r.quelle)).map((r) => +r.gw)), 1) + ' GW' : '–');
    $('#m-solar').textContent = lastRow ? nf(lastRow.solar, 1) + ' GW' : (S.mix ? nf(d3sum(S.mix.rows.filter((r) => r.quelle === 'Solar').map((r) => +r.gw)), 1) + ' GW' : '–');
    $('#m-last').textContent = lastRow && lastRow.last != null ? nf(lastRow.last, 1) + ' GW' : '–';
    if (S.preis && S.preis.rows.length) { const f = S.ct ? .1 : 1; const ps = S.preis.rows.map((r) => +r.preis * f); $('#p-min').textContent = nf(Math.min(...ps), S.ct ? 1 : 0); $('#p-max').textContent = nf(Math.max(...ps), S.ct ? 1 : 0); }
    $$('[data-punit]').forEach((e) => { e.textContent = (S.ct ? 'ct/kWh' : '€/MWh') + ' Ø'; });
    // Ticker
    const t = $('#ticker'); t.replaceChildren();
    const items = ['ee_heute', 'boerse', 'gas_de', 'gas_eu', 'ttf', 'co2', 'brent', 'strom_hh', 'ee_jahr', 'welt_ee'].map(kRow).filter(Boolean);
    for (let rep = 0; rep < 2; rep++) items.forEach((r) => {
      const [tv, tu] = conv(r); const s = el('span', null, r.label); s.append(el('b', null, `${nf(tv)} ${tu}`));
      if (r.kontext && r.kontext.length < 40) s.append(el('i', 't-' + (r.bewertung || 'neutral'), r.kontext));
      t.append(s);
    });
    drawSources();
  }
  const d3sum = (a) => a.reduce((x, y) => x + y, 0);
  const PRICE = new Set(['boerse', 'ttf']);
  function conv(r) { if (S.ct && PRICE.has(r.id)) return [+r.wert / 10, 'ct/kWh', 2]; return [+r.wert, r.einheit, undefined]; }

  /* Erklärungen für das Info-Fenster */
  const INFO = {
    ee_jahr: ['Deutschland', 'Strom', 'Wie viel des gesamten Stromverbrauchs eines Jahres aus Wind, Sonne, Biomasse und Wasser kam.', 'Das gesetzliche Ziel liegt bei <b>80 % bis 2030</b>. Dafür muss der Anteil jedes Jahr um gut 5 Prozentpunkte wachsen, deutlich schneller als bisher.'],
    ee_heute: ['Deutschland', 'Jetzt', 'Anteil des heutigen Stromverbrauchs, den Erneuerbare bisher gedeckt haben (Tagesmittel bis zum letzten Messwert).', 'Der Wert hängt vor allem am Wetter: Viel Wind treibt ihn über 70 %, in einer Dunkelflaute fällt er unter 20 %.'],
    boerse: ['Märkte', 'Strom', 'Mittlerer Großhandelspreis für Strom, der heute geliefert wird, über alle Viertelstunden des Tages (Day-Ahead-Auktion).', 'Haushalte zahlen deutlich mehr, weil Netzentgelte, Steuern und Abgaben dazukommen. <b>100 €/MWh entsprechen 10 ct/kWh</b>.'],
    strom_hh: ['Deutschland', 'Verbraucher', 'Durchschnittlicher Strompreis für private Haushalte inklusive Steuern, Abgaben und Netzentgelten.', 'Destatis veröffentlicht den Wert halbjährlich. Er reagiert mit Verzögerung auf den Börsenpreis, weil Versorger langfristig einkaufen.'],
    gas_hh: ['Deutschland', 'Verbraucher', 'Durchschnittlicher Gaspreis für private Haushalte inklusive Steuern und Abgaben.', 'Darin steckt auch der nationale CO₂-Preis auf Heizgas.'],
    gas_de: ['Versorgung', 'Gas', 'Füllstand aller deutschen Gasspeicher in Prozent ihrer Kapazität.', 'Speicher sind der Puffer für kalte Wochen. Ein niedriger Stand im Dezember bedeutet weniger Reserve bis zum Frühjahr und meist höhere Preise.'],
    gas_eu: ['Versorgung', 'Gas', 'Füllstand aller Gasspeicher in der EU.', 'Europa ist über Pipelines verbunden: Knappheit in einem Land wirkt sich auf die Preise im ganzen Binnenmarkt aus.'],
    ttf: ['Märkte', 'Gas', 'Preis für Erdgas am niederländischen Handelspunkt TTF, dem wichtigsten in Europa (Terminkontrakt für den nächsten Monat).', 'Gaskraftwerke setzen oft den Strompreis. Steigt TTF, steigt meist auch der Börsenstrompreis.'],
    co2: ['Märkte', 'Klima', 'Preis eines Zertifikats im EU-Emissionshandel, das zum Ausstoß einer Tonne CO₂ berechtigt.', 'Ein hoher CO₂-Preis macht Kohlestrom teurer als Gasstrom und Ökostrom wettbewerbsfähiger.'],
    brent: ['Märkte', 'Öl', 'Preis für ein Barrel (159 Liter) der Nordsee-Ölsorte Brent, Referenz für den Weltmarkt.', 'Er bestimmt Heizöl-, Diesel- und Benzinpreise und reagiert stark auf Konflikte und OPEC-Entscheidungen.'],
    welt_ee: ['Welt', 'Strom', 'Anteil von Wind, Sonne, Wasser, Biomasse und Geothermie an der weltweiten Stromerzeugung 2025.', '2025 lagen Erneuerbare damit erstmals vor Kohle (33,0 %).'],
    welt_solar: ['Welt', 'Solar', 'Weltweit erzeugter Solarstrom 2025.', 'Solar wächst so schnell wie keine andere Quelle und deckte allein drei Viertel des zusätzlichen Strombedarfs.'],
  };
  const modal = () => $('#modal');
  function openInfo(id, from) {
    const r = kRow(id); const inf = INFO[id]; if (!r || !inf) return; const m = modal();
    $('#modal-crumbs').replaceChildren(...['Lagebild', inf[0], inf[1]].map((t) => el('span', null, t)));
    $('#modal-title').textContent = r.label;
    const [cv, cu, cd] = conv(r); const v = $('#modal-v'); v.replaceChildren(nf(cv, cd ?? (Math.abs(cv) >= 1000 ? 0 : Math.min(2, decOf(cv)))), el('small', null, cu));
    const body = $('#modal-body'); body.replaceChildren();
    const p1 = el('p'); p1.textContent = inf[2]; const p2 = el('p'); p2.innerHTML = inf[3]; // feste Texte aus diesem Skript
    const p3 = el('p', 't-' + (r.bewertung || 'neutral'), r.kontext || '');
    body.append(p1, p2, p3);
    $('#modal-src').replaceChildren(srcNode(r, 'src'));
    if (from && MOTION) { const b = from.getBoundingClientRect(); m.style.transformOrigin = `${b.left + b.width / 2 - innerWidth / 2 + 280}px ${b.top - innerHeight / 2 + 200}px`; }
    m.showModal();
  }
  function closeModal() {
    const m = modal(); if (!m.open) return;
    if (!MOTION) { m.close(); return; }
    m.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(8px) scale(.97)' }], { duration: 180, easing: 'cubic-bezier(.4,0,1,1)' }).onfinish = () => m.close();
  }
  function srcNode(r, cls) {
    const src = el('div', cls); const u = safeUrl(r.link);
    if (u) { const a = el('a', null, r.quelle); a.href = u; a.target = '_blank'; a.rel = 'noopener'; src.append(a); } else src.textContent = r.quelle || '';
    return src;
  }

  function drawSources() {
    const ul = $('#srcs'); ul.replaceChildren();
    const L = [['Strommix & Preis (Browser)', S.live.mix && S.live.preis, S.live.mix ? new Date() : null]];
    const names = { 'energy-charts/public_power': 'Strommix (Energy-Charts)', 'energy-charts/price': 'Börsenpreis (Energy-Charts)', 'energy-charts/ren_share_daily_avg': 'Ökostrom 30 Tage', 'energy-charts/europa': 'Europa-Vergleich', agsi: 'Gasspeicher (GIE AGSI+)', 'yahoo/BZ=F': 'Brent', 'yahoo/TTF=F': 'TTF Gas', news: 'Nachrichten (RSS)' };
    const src = (S.meta && S.meta.sources) || {};
    Object.entries(names).forEach(([k, n]) => { const s = src[k]; L.push([n, s ? s.ok : null, s && (s.at || s.tried) ? new Date(s.at || s.tried) : null]); });
    L.forEach(([n, ok, at]) => {
      const li = el('li'); const d = el('span', 'dot' + (ok ? ' on' : '')); if (ok === false) d.style.background = 'var(--amber)';
      li.append(d, el('span', null, n), el('span', 't', at ? fmtDT.format(at) : (ok === null ? 'noch nicht gelaufen' : '–'))); ul.append(li);
    });
    $('#build').textContent = S.meta && S.meta.updated ? 'Datenupdate: ' + fmtDT.format(new Date(S.meta.updated)) + ' Uhr' : '';
  }

  /* ---------------- Diagramm-Helfer ---------------- */
  function tip(box) { let t = box.querySelector('.tip'); if (!t) { t = el('div', 'tip'); box.append(t); } return t; }
  function showTip(box, t, lines, x, y) {
    t.replaceChildren();
    lines.forEach(([a, b, c]) => { const d = el('div'); if (c) { const sw = el('i', 'sw'); sw.style.background = c; d.append(sw); } d.append(a); if (b) d.append(el('span', null, ' ' + b)); t.append(d); });
    const w = t.offsetWidth || 160; t.style.left = Math.min(Math.max(0, x + 14), box.clientWidth - w) + 'px'; t.style.top = Math.max(0, y - 20) + 'px'; t.style.opacity = 1;
  }
  const svgIn = (box, H) => { box.replaceChildren(); const W = Math.max(260, box.clientWidth); return [d3.select(box).append('svg').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`), W]; };
  const yGrid = (svg, y, m, W, f, n = 4) => {
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(n).tickSize(-(W - m.l - m.r)).tickFormat(''));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(n).tickSize(0).tickPadding(8).tickFormat(f));
  };
  const grad = (svg, id, color, a = .45) => { const g = svg.append('defs').append('linearGradient').attr('id', id).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1); g.append('stop').attr('offset', 0).attr('stop-color', color).attr('stop-opacity', a); g.append('stop').attr('offset', 1).attr('stop-color', color).attr('stop-opacity', 0); return `url(#${id})`; };
  const nowIdx = (labels) => { const now = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(new Date()); let k = -1; labels.forEach((l, i) => { if (l <= now) k = i; }); return k; };

  /* Kometen-Ziffernblatt */
  function drawDial() {
    const svg = d3.select('#dial'); svg.selectAll('*').remove(); const r = kRow('ee_heute'); if (!r) return;
    const C = 66, R = 54, v = Math.max(0, Math.min(100, +r.wert)) / 100, a0 = -Math.PI * .75, span = Math.PI * 1.5;
    const ang = (p) => a0 + span * p, pt = (p, rr = R) => [C + Math.sin(ang(p)) * rr, C - Math.cos(ang(p)) * rr];
    const defs = svg.append('defs');
    const fl = defs.append('filter').attr('id', 'glow').attr('x', '-50%').attr('y', '-50%').attr('width', '200%').attr('height', '200%');
    fl.append('feGaussianBlur').attr('stdDeviation', 3).attr('result', 'b'); const mg = fl.append('feMerge'); mg.append('feMergeNode').attr('in', 'b'); mg.append('feMergeNode').attr('in', 'SourceGraphic');
    for (let i = 0; i <= 40; i++) { const p = i / 40, big = i % 10 === 0; const [x1, y1] = pt(p, R + 8), [x2, y2] = pt(p, R + (big ? 13 : 10)); svg.append('line').attr('x1', x1).attr('y1', y1).attr('x2', x2).attr('y2', y2).attr('stroke', big ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.15)').attr('stroke-width', big ? 1.4 : 1); }
    const arc = d3.arc().innerRadius(R - 3).outerRadius(R + 3).cornerRadius(3);
    svg.append('path').attr('transform', `translate(${C},${C})`).attr('d', arc({ startAngle: a0, endAngle: a0 + span })).attr('fill', 'rgba(255,255,255,.07)');
    const [zx1, zy1] = pt(.8, R - 9), [zx2, zy2] = pt(.8, R + 9); svg.append('line').attr('x1', zx1).attr('y1', zy1).attr('x2', zx2).attr('y2', zy2).attr('stroke', '#eef2f8').attr('stroke-width', 2).attr('stroke-linecap', 'round');
    const tail = svg.append('g').attr('transform', `translate(${C},${C})`);
    const N = 36; const segs = d3.range(N).map((i) => i / N);
    const head = svg.append('circle').attr('r', 5).attr('fill', '#eafff6').attr('filter', 'url(#glow)');
    const drawAt = (p) => {
      tail.selectAll('path').data(segs).join('path').attr('d', (t) => arc({ startAngle: a0 + span * p * t, endAngle: a0 + span * p * Math.min(1, t + 1 / N + .002) }))
        .attr('fill', (t) => d3.interpolateRgb('#4cc9f0', '#3ddc97')(t)).attr('opacity', (t) => .15 + .85 * Math.pow(t, 1.6));
      const [hx, hy] = pt(p); head.attr('cx', hx).attr('cy', hy);
    };
    if (first('dial')) d3.transition().duration(1600).ease(d3.easeCubicOut).tween('d', () => (t) => drawAt(v * t)); else drawAt(v);
    svg.append('text').attr('x', C).attr('y', C + 4).attr('text-anchor', 'middle').style('fill', '#97a3b8').style('font', '500 10px var(--mono)').text('ZIEL 80');
    svg.append('text').attr('x', C).attr('y', C + 18).attr('text-anchor', 'middle').style('fill', '#5e6b82').style('font', '500 9px var(--mono)').text('2030');
  }

  /* Höhenlinien im Kopfbereich */
  function topo() {
    const cv = $('#topo'); if (!cv || !window.d3) return; const ctx = cv.getContext('2d'); const nx = 64, ny = 30; let W, H;
    const size = () => { const dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); addEventListener('resize', size);
    const thresholds = d3.range(-1.6, 1.7, .22); const vals = new Float64Array(nx * ny);
    const draw = (t) => {
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const x = i / nx * 6, y = j / ny * 3;
        vals[j * nx + i] = Math.sin(x * 1.1 + t * .00007) * .8 + Math.cos(y * 1.7 - t * .00005 + x * .3) * .7 + Math.sin((x + y) * .6 + t * .00004) * .5;
      }
      const cs = d3.contours().size([nx, ny]).thresholds(thresholds)(vals);
      ctx.clearRect(0, 0, W, H); ctx.save(); ctx.scale(W / (nx - 1), H / (ny - 1)); ctx.lineWidth = (nx - 1) / W;
      const path = d3.geoPath(null, ctx);
      cs.forEach((c, k) => { ctx.beginPath(); path(c); ctx.strokeStyle = `rgba(${k % 3 === 0 ? '61,220,151' : '76,201,240'},${.12 + .1 * (k % 3 === 0)})`; ctx.stroke(); });
      ctx.restore();
    };
    if (!MOTION) { draw(0); return; }
    let last = 0; const loop = (t) => { if (t - last > 66 && !document.hidden && scrollY < innerHeight) { last = t; draw(t); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }

  /* Erzeugung heute (gestapelt) */
  function drawStack() {
    const box = $('#c-stack'), leg = $('#stack-legend');
    const ser = S.mix && S.mix.series;
    if (!ser || ser.length < 4) { drawMixBars(box, leg); return; }
    const keys = ['wind', 'solar', 'bio', 'gas', 'kohle', 'rest'];
    const H = 260, m = { t: 12, r: 10, b: 26, l: 36 }; const [svg, W] = svgIn(box, H);
    const n = 96; const x = d3.scaleLinear().domain([0, n - 1]).range([m.l, W - m.r]);
    const stack = d3.stack().keys(keys)(ser);
    const ymax = Math.max(d3.max(stack[stack.length - 1], (d) => d[1]), d3.max(ser, (d) => d.last || 0)) * 1.08;
    const y = d3.scaleLinear().domain([0, ymax]).nice().range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => v);
    const lab = (i) => `${String(Math.floor(i / 4)).padStart(2, '0')}:00`;
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(W < 460 ? [0, 24, 48, 72] : [0, 16, 32, 48, 64, 80]).tickSize(0).tickPadding(9).tickFormat(lab));
    const defs = svg.append('defs');
    keys.forEach((k) => { const g = defs.append('linearGradient').attr('id', 'sg-' + k).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1); g.append('stop').attr('offset', 0).attr('stop-color', COL[k]).attr('stop-opacity', .95); g.append('stop').attr('offset', 1).attr('stop-color', COL[k]).attr('stop-opacity', .55); });
    const clipId = 'clip-stack'; const cr = defs.append('clipPath').attr('id', clipId).append('rect').attr('x', m.l).attr('y', 0).attr('height', H).attr('width', first('stack') ? 0 : W);
    if (+cr.attr('width') === 0) cr.transition().duration(1600).ease(d3.easeCubicInOut).attr('width', W);
    const xi = (d, i) => x(i);
    const area = d3.area().x(xi).y0((d) => y(d[0])).y1((d) => y(d[1])).curve(d3.curveMonotoneX);
    const g = svg.append('g').attr('clip-path', `url(#${clipId})`);
    g.selectAll('path.a').data(stack).join('path').attr('class', 'a').attr('fill', (d) => `url(#sg-${d.key})`).attr('d', area).attr('stroke', 'rgba(5,8,15,.35)').attr('stroke-width', .6);
    const loadPts = ser.map((d, i) => ({ i, v: d.last })).filter((d) => d.v != null);
    g.append('path').datum(loadPts).attr('fill', 'none').attr('stroke', '#eef2f8').attr('stroke-width', 1.6).attr('stroke-dasharray', '5 4').attr('d', d3.line().x((d) => x(d.i)).y((d) => y(d.v)).curve(d3.curveMonotoneX));
    // Jetzt-Markierung
    const li = ser.length - 1;
    svg.append('line').attr('x1', x(li)).attr('x2', x(li)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', 'rgba(255,255,255,.35)');
    svg.append('text').attr('class', 'ann mono').attr('x', x(li) + (x(li) > W - 70 ? -6 : 6)).attr('y', m.t + 10).attr('text-anchor', x(li) > W - 70 ? 'end' : 'start').text(ser[li].t);
    svg.append('text').attr('x', m.l).attr('y', m.t - 2).attr('class', 'mono').text('GW');
    // Tooltip
    const t = tip(box); const vline = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', 'rgba(255,255,255,.6)').style('opacity', 0);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [px] = d3.pointer(ev); const i = Math.max(0, Math.min(ser.length - 1, Math.round(x.invert(px)))); const r = ser[i];
        vline.attr('x1', x(i)).attr('x2', x(i)).style('opacity', 1);
        const tot = d3sum(keys.map((k) => r[k])); const ee = r.wind + r.solar + r.bio;
        showTip(box, t, [[r.t + ' Uhr', `· ${nf(ee / tot * 100, 0)} % erneuerbar`], ...keys.slice().reverse().filter((k) => r[k] > .05).map((k) => [GNAME[k], nf(r[k], 1) + ' GW', COL[k]]), ...(r.last != null ? [['Last', nf(r.last, 1) + ' GW', '#eef2f8']] : [])], x(i), 30);
      })
      .on('pointerleave', () => { t.style.opacity = 0; vline.style('opacity', 0); });
    leg.replaceChildren(...keys.map((k) => { const s = el('span'); const i = el('i'); i.style.background = COL[k]; s.append(i, GNAME[k]); return s; }), (() => { const s = el('span'); s.append(el('i', 'ln'), 'Verbrauch (Last)'); return s; })());
  }

  function drawMixBars(box, leg) {
    if (!S.mix || !S.mix.rows.length) { box.replaceChildren(el('p', 'err', 'Erzeugungsdaten derzeit nicht verfügbar.')); return; }
    const grp = (q) => /Wind/.test(q) ? 'wind' : q === 'Solar' ? 'solar' : /Biomasse|Laufwasser/.test(q) ? 'bio' : q === 'Erdgas' ? 'gas' : /kohle/i.test(q) ? 'kohle' : 'rest';
    const d = S.mix.rows.map((r) => ({ label: r.quelle, v: +r.gw, c: COL[grp(r.quelle)], note: r.gruppe })).sort((a, b) => b.v - a.v);
    hbars(box, d, { key: 'mix', fmt: (v) => nf(v, 1) + ' GW' });
    leg.replaceChildren(el('span', null, 'Mittlere Leistung je Quelle. Der Tagesverlauf erscheint, sobald Live-Daten verfügbar sind.'));
  }

  function hbars(box, data, { fmt, key, hi }) {
    const rowH = 26, H = data.length * rowH + 6; const [svg, W] = svgIn(box, H);
    const tmp = svg.append('g').selectAll('text').data(data).join('text').text((r) => r.label);
    const lw = d3.max(tmp.nodes(), (n) => n.getComputedTextLength()) || 90; tmp.remove();
    const m = { l: lw + 12, r: 54 }; const x = d3.scaleLinear().domain([0, d3.max(data, (r) => r.v) || 1]).range([0, W - m.l - m.r]);
    const g = svg.selectAll('g.r').data(data).join('g').attr('class', 'r').attr('transform', (r, i) => `translate(0,${i * rowH + 4})`);
    g.append('rect').attr('x', m.l).attr('y', 4).attr('height', rowH - 12).attr('rx', (rowH - 12) / 2).attr('width', W - m.l - m.r).attr('fill', 'rgba(255,255,255,.04)');
    g.append('text').attr('x', m.l - 12).attr('y', rowH / 2 - 2).attr('dy', '.35em').attr('text-anchor', 'end').style('fill', (r) => r.label === hi ? '#eef2f8' : null).style('font-weight', (r) => r.label === hi ? 600 : null).text((r) => r.label);
    const b = g.append('rect').attr('x', m.l).attr('y', 4).attr('height', rowH - 12).attr('rx', (rowH - 12) / 2).attr('fill', (r) => r.c);
    if (first(key)) b.attr('width', 0).transition().delay((r, i) => i * 40).duration(900).ease(d3.easeCubicOut).attr('width', (r) => Math.max(rowH - 12, x(r.v))); else b.attr('width', (r) => Math.max(rowH - 12, x(r.v)));
    g.append('text').attr('x', (r) => m.l + Math.max(rowH - 12, x(r.v)) + 8).attr('y', rowH / 2 - 2).attr('dy', '.35em').style('fill', '#eef2f8').text((r) => fmt(r.v));
    const t = tip(box);
    g.on('pointerenter', (ev, r) => { const [px, py] = d3.pointer(ev, box); showTip(box, t, [[r.label, '', r.c], [fmt(r.v), r.note || '']], px, py); }).on('pointerleave', () => { t.style.opacity = 0; });
  }

  /* Preis */
  function drawPreis() {
    const box = $('#c-preis'); if (!S.preis || !S.preis.rows.length) { box.replaceChildren(el('p', 'err', 'Preisdaten derzeit nicht verfügbar.')); return; }
    const f = S.ct ? .1 : 1, u = S.ct ? 'ct/kWh' : '€/MWh';
    const d = S.preis.rows.map((r, i) => ({ i, zeit: r.zeit, v: +r.preis * f })); const n = d.length - 1;
    const H = 260, m = { t: 22, r: 10, b: 26, l: 38 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleLinear().domain([0, n]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([Math.min(0, d3.min(d, (r) => r.v)), d3.max(d, (r) => r.v) * 1.12]).nice().range([H - m.b, m.t]);
    // Farbverlauf nach Preisniveau
    const lg = svg.append('defs').append('linearGradient').attr('id', 'pl').attr('gradientUnits', 'userSpaceOnUse').attr('x1', 0).attr('x2', 0).attr('y1', y(y.domain()[1])).attr('y2', y(0));
    lg.append('stop').attr('offset', 0).attr('stop-color', '#ff6b6b'); lg.append('stop').attr('offset', .5).attr('stop-color', '#ff9f45'); lg.append('stop').attr('offset', 1).attr('stop-color', '#ffc857');
    yGrid(svg, y, m, W);
    const step = Math.max(1, Math.round(n / (W < 420 ? 4 : 6) / 4) * 4);
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(d3.range(0, n + 1, step)).tickSize(0).tickPadding(9).tickFormat((i) => d[i].zeit));
    svg.append('path').datum(d).attr('fill', grad(svg, 'pa', '#ff9f45', .35)).attr('d', d3.area().x((r) => x(r.i)).y0(y(Math.max(0, y.domain()[0]))).y1((r) => y(r.v)).curve(d3.curveStepAfter));
    const line = svg.append('path').datum(d).attr('fill', 'none').attr('stroke', 'url(#pl)').attr('stroke-width', 2).attr('d', d3.line().x((r) => x(r.i)).y((r) => y(r.v)).curve(d3.curveStepAfter));
    if (first('preis')) { const L = line.node().getTotalLength(); line.attr('stroke-dasharray', L).attr('stroke-dashoffset', L).transition().duration(1600).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0); }
    // Min/Max
    const mx = d3.greatest(d, (r) => r.v), mn = d3.least(d, (r) => r.v);
    [[mx, 'Hoch', -10], [mn, 'Tief', 16]].forEach(([r, l, dy]) => {
      svg.append('circle').attr('cx', x(r.i)).attr('cy', y(r.v)).attr('r', 3.5).attr('fill', '#05080f').attr('stroke', '#eef2f8').attr('stroke-width', 1.5);
      const anc = x(r.i) < m.l + 40 ? 'start' : x(r.i) > W - 60 ? 'end' : 'middle';
      svg.append('text').attr('class', 'ann mono').attr('x', x(r.i)).attr('y', y(r.v) + dy).attr('text-anchor', anc).text(`${l} ${nf(r.v, S.ct ? 1 : 0)} · ${r.zeit}`);
    });
    // Jetzt
    if (S.preis.datum === berlinDay()) {
      const k = nowIdx(d.map((r) => r.zeit));
      if (k >= 0) { svg.append('line').attr('x1', x(k)).attr('x2', x(k)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', 'rgba(255,255,255,.35)').attr('stroke-dasharray', '2 3'); svg.append('circle').attr('cx', x(k)).attr('cy', y(d[k].v)).attr('r', 5).attr('fill', '#ff9f45').attr('stroke', '#05080f').attr('stroke-width', 2); }
    }
    const dot = svg.append('circle').attr('r', 4).attr('fill', '#ffc857').attr('stroke', '#05080f').attr('stroke-width', 2).style('opacity', 0); const t = tip(box);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('pointermove', (ev) => { const [px] = d3.pointer(ev); const i = Math.max(0, Math.min(n, Math.round(x.invert(px)))); const r = d[i]; dot.attr('cx', x(i)).attr('cy', y(r.v)).style('opacity', 1); showTip(box, t, [[r.zeit + ' Uhr'], [nf(r.v, 2) + ' ' + u]], x(i), y(r.v) - 20); })
      .on('pointerleave', () => { t.style.opacity = 0; dot.style('opacity', 0); });
  }

  /* 30 Tage */
  function drawEE30() {
    const box = $('#c-ee30'); if (!S.ee30 || !S.ee30.length) { box.replaceChildren(el('p', 'err', 'Daten derzeit nicht verfügbar.')); return; }
    const d = S.ee30.map((r) => ({ dt: new Date(r.datum + 'T12:00:00Z'), v: +r.anteil })); const H = 250, m = { t: 14, r: 8, b: 26, l: 40 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleBand().domain(d.map((r, i) => i)).range([m.l, W - m.r]).padding(.24); const y = d3.scaleLinear().domain([0, 100]).range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => v + ' %');
    const f = d3.utcFormat('%d.%m.'), f2 = d3.utcFormat('%A, %d.%m.'), step = W < 500 ? 10 : 5;
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(d.map((r, i) => i).filter((i) => i % step === 0)).tickSize(0).tickPadding(9).tickFormat((i) => f(d[i].dt)));
    const col = d3.scaleLinear().domain([10, 30, 50, 75]).range(['#ff6b6b', '#ffc857', '#4cc9f0', '#3ddc97']).clamp(true);
    const bars = svg.append('g').selectAll('rect').data(d).join('rect').attr('x', (r, i) => x(i)).attr('width', x.bandwidth()).attr('rx', Math.min(5, x.bandwidth() / 2)).attr('fill', (r) => col(r.v));
    if (first('ee30')) bars.attr('y', y(0)).attr('height', 0).transition().delay((r, i) => i * 22).duration(800).ease(d3.easeCubicOut).attr('y', (r) => y(r.v)).attr('height', (r) => y(0) - y(r.v));
    else bars.attr('y', (r) => y(r.v)).attr('height', (r) => y(0) - y(r.v));
    const avg = d3.mean(d, (r) => r.v);
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(80)).attr('y2', y(80)).attr('stroke', 'rgba(255,255,255,.5)').attr('stroke-dasharray', '4 4');
    svg.append('text').attr('class', 'ann mono').attr('x', W - m.r).attr('y', y(80) - 6).attr('text-anchor', 'end').text('Ziel 2030 · 80 %');
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(avg)).attr('y2', y(avg)).attr('stroke', 'rgba(125,211,252,.7)');
    svg.append('text').attr('class', 'ann mono').attr('x', m.l + 6).attr('y', y(avg) - 6).text(`Ø ${nf(avg, 1)} %`);
    const t = tip(box);
    bars.on('pointerenter', function (ev, r) { d3.select(this).attr('opacity', .75); showTip(box, t, [[f2(r.dt)], [nf(r.v, 1) + ' % erneuerbar']], +this.getAttribute('x'), +this.getAttribute('y') - 30); })
      .on('pointerleave', function () { d3.select(this).attr('opacity', 1); t.style.opacity = 0; });
  }

  /* Langfristig */
  function drawJahr() {
    const box = $('#c-jahr'); if (!S.jahr.length) return;
    const d = S.jahr.map((r) => ({ j: +r.jahr, v: +r.anteil, a: r.art })); const ist = d.filter((r) => r.a !== 'Ziel'), ziel = d.find((r) => r.a === 'Ziel');
    const H = 280, m = { t: 26, r: 24, b: 26, l: 40 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleLinear().domain([2000, 2030]).range([m.l, W - m.r]); const y = d3.scaleLinear().domain([0, 100]).range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => v + ' %');
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(W < 460 ? [2000, 2010, 2020, 2030] : [2000, 2005, 2010, 2015, 2020, 2025, 2030]).tickSize(0).tickPadding(9).tickFormat(d3.format('d')));
    svg.append('rect').attr('x', x(2026)).attr('y', m.t).attr('width', x(2030) - x(2026)).attr('height', H - m.t - m.b).attr('fill', 'rgba(255,255,255,.025)');
    svg.append('text').attr('class', 'mono').attr('x', (x(2026) + x(2030)) / 2).attr('y', H - m.b - 8).attr('text-anchor', 'middle').text('noch 4 Jahre');
    svg.append('path').datum(ist).attr('fill', grad(svg, 'jg', '#3ddc97', .4)).attr('d', d3.area().x((r) => x(r.j)).y0(y(0)).y1((r) => y(r.v)).curve(d3.curveMonotoneX));
    const line = svg.append('path').datum(ist).attr('fill', 'none').attr('stroke', '#3ddc97').attr('stroke-width', 2.5).attr('d', d3.line().x((r) => x(r.j)).y((r) => y(r.v)).curve(d3.curveMonotoneX));
    if (first('jahr')) { const L = line.node().getTotalLength(); line.attr('stroke-dasharray', L).attr('stroke-dashoffset', L).transition().duration(1800).ease(d3.easeCubicInOut).attr('stroke-dashoffset', 0); }
    const last = ist[ist.length - 1];
    if (ziel) {
      svg.append('line').attr('x1', x(last.j)).attr('y1', y(last.v)).attr('x2', x(ziel.j)).attr('y2', y(ziel.v)).attr('stroke', 'rgba(255,255,255,.55)').attr('stroke-dasharray', '4 4');
      svg.append('circle').attr('cx', x(ziel.j)).attr('cy', y(ziel.v)).attr('r', 6).attr('fill', '#05080f').attr('stroke', '#eef2f8').attr('stroke-width', 2);
      svg.append('text').attr('class', 'ann').attr('x', x(ziel.j) - 10).attr('y', y(ziel.v) - 12).attr('text-anchor', 'end').text(`Ziel ${ziel.v} %`);
      svg.append('text').attr('class', 'ann mono').attr('x', (x(2026) + x(2030)) / 2).attr('y', H - m.b - 24).attr('text-anchor', 'middle').style('fill', '#97a3b8').text(`+${nf((ziel.v - last.v) / (ziel.j - last.j), 1)} Pp./Jahr nötig`);
    }
    const dots = svg.selectAll('circle.p').data(ist).join('circle').attr('class', 'p').attr('cx', (r) => x(r.j)).attr('cy', (r) => y(r.v)).attr('r', 4.5).attr('fill', (r) => r.a === 'vorläufig' ? '#05080f' : '#3ddc97').attr('stroke', '#3ddc97').attr('stroke-width', 2);
    svg.selectAll('text.v').data(ist).join('text').attr('class', 'v mono').attr('x', (r) => x(r.j)).attr('y', (r) => y(r.v) - 12).attr('text-anchor', (r, i) => i === 0 ? 'start' : 'middle').style('fill', '#eef2f8').text((r) => nf(r.v, 1));
    const t = tip(box); dots.on('pointerenter', (ev, r) => showTip(box, t, [[String(r.j)], [nf(r.v, 1) + ' %', r.a === 'vorläufig' ? 'vorläufig' : '']], x(r.j), y(r.v) - 30)).on('pointerleave', () => { t.style.opacity = 0; });
  }

  /* Ökostrom nach Quelle */
  function drawErz() {
    const box = $('#c-erz'); if (!S.erz.length) return;
    const d = S.erz.map((r) => ({ q: r.quelle, v: +r.twh, c: +r.veraenderung })).sort((a, b) => b.v - a.v);
    const rowH = 46, H = d.length * rowH; const [svg, W] = svgIn(box, H);
    const col = { 'Wind an Land': '#4cc9f0', 'Wind auf See': '#7dd3fc', 'Photovoltaik': '#ffc857', 'Biomasse': '#3ddc97', 'Wasserkraft': '#60a5fa' };
    const x = d3.scaleLinear().domain([0, d3.max(d, (r) => r.v)]).range([0, W]);
    const g = svg.selectAll('g').data(d).join('g').attr('transform', (r, i) => `translate(0,${i * rowH})`);
    g.append('text').attr('y', 13).style('fill', '#eef2f8').text((r) => r.q);
    g.append('text').attr('x', W).attr('y', 13).attr('text-anchor', 'end').html('').each(function (r) { const s = d3.select(this); s.append('tspan').style('fill', '#97a3b8').text(nf(r.v, 1) + ' TWh  '); s.append('tspan').style('fill', r.c >= 0 ? '#3ddc97' : '#ff6b6b').text((r.c > 0 ? '+' : '') + nf(r.c, 1) + ' %'); });
    g.append('rect').attr('y', 22).attr('height', 8).attr('rx', 4).attr('width', W).attr('fill', 'rgba(255,255,255,.05)');
    const b = g.append('rect').attr('y', 22).attr('height', 8).attr('rx', 4).attr('fill', (r) => col[r.q] || '#3ddc97');
    if (first('erz')) b.attr('width', 0).transition().delay((r, i) => i * 70).duration(1000).ease(d3.easeCubicOut).attr('width', (r) => x(r.v)); else b.attr('width', (r) => x(r.v));
  }

  /* Gasspeicher-Tanks */
  function drawTanks() {
    $$('[data-tank]').forEach((box, idx) => {
      const r = kRow(box.dataset.tank); box.replaceChildren(); if (!r) return;
      const v = Math.max(0, Math.min(100, +r.wert));
      const W = 170, H = 210, pad = 10, iw = W - 2 * pad, ih = H - 2 * pad, lvl = pad + ih * (1 - v / 100);
      const col = v < 40 ? ['#ff6b6b', '#ff9f45'] : v < 60 ? ['#ff9f45', '#ffc857'] : ['#3ddc97', '#4cc9f0'];
      const ns = 'http://www.w3.org/2000/svg'; const id = 'tk' + idx;
      const svg = d3.select(box).append('svg').attr('xmlns', ns).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', `Gasspeicher ${box.dataset.name}: ${nf(v, 1)} Prozent gefüllt`);
      const defs = svg.append('defs');
      defs.append('clipPath').attr('id', id + 'c').append('rect').attr('x', pad).attr('y', pad).attr('width', iw).attr('height', ih).attr('rx', 26);
      const lg = defs.append('linearGradient').attr('id', id + 'g').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
      lg.append('stop').attr('offset', 0).attr('stop-color', col[1]); lg.append('stop').attr('offset', 1).attr('stop-color', col[0]).attr('stop-opacity', .85);
      svg.append('rect').attr('x', pad).attr('y', pad).attr('width', iw).attr('height', ih).attr('rx', 26).attr('fill', 'rgba(255,255,255,.03)').attr('stroke', 'rgba(255,255,255,.14)');
      const g = svg.append('g').attr('clip-path', `url(#${id}c)`);
      [20, 40, 60, 80].forEach((p) => { const yy = pad + ih * (1 - p / 100); svg.append('line').attr('x1', W - pad - 14).attr('x2', W - pad).attr('y1', yy).attr('y2', yy).attr('stroke', 'rgba(255,255,255,.22)'); svg.append('text').attr('x', W - pad - 18).attr('y', yy + 3.5).attr('text-anchor', 'end').style('fill', 'rgba(255,255,255,.35)').style('font', '9px var(--mono)').text(p); });
      const wave = (amp, len, phase) => { let p = `M ${-len} ${0}`; for (let xx = -len; xx <= W + len; xx += 4) p += ` L ${xx} ${Math.sin((xx / len) * 2 * Math.PI + phase) * amp}`; return p + ` L ${W + len} ${H} L ${-len} ${H} Z`; };
      const w1 = g.append('path').attr('d', wave(4, 60, 0)).attr('fill', `url(#${id}g)`).attr('opacity', .55);
      const w2 = g.append('path').attr('d', wave(3, 46, 1.5)).attr('fill', `url(#${id}g)`);
      const setY = (yy) => { w1.attr('transform', `translate(0,${yy})`); w2.attr('transform', `translate(0,${yy + 2})`); };
      if (first('tank' + idx)) { setY(H); d3.transition().duration(1800).ease(d3.easeCubicOut).tween('lvl', () => (t) => setY(H + (lvl - H) * t)); } else setY(lvl);
      if (MOTION) { let ph = 0; const tick = () => { if (!w1.node().isConnected) return; ph += .03; w1.attr('d', wave(4, 60, ph)); w2.attr('d', wave(3, 46, -ph * 1.3 + 1.5)); requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
      svg.append('text').attr('x', W / 2).attr('y', H / 2 + 6).attr('text-anchor', 'middle').style('fill', '#eef2f8').style('font', '400 40px var(--serif)').text(nf(v, 1));
      svg.append('text').attr('x', W / 2).attr('y', H / 2 + 26).attr('text-anchor', 'middle').style('fill', 'rgba(238,242,248,.7)').style('font', '12px var(--sans)').text('% gefüllt');
      box.append(el('div', 'lab', box.dataset.name), el('div', 'ctx t-' + (r.bewertung || 'neutral'), r.kontext || ''), srcNode(r, 'src'));
    });
  }

  /* Europa */
  function drawEuropa() {
    const box = $('#c-europa'); const rs = S.europa ? rows(S.europa) : [];
    if (!rs.length) { box.replaceChildren(el('p', 'err', 'Der Europa-Vergleich erscheint nach dem nächsten stündlichen Update.')); return; }
    const col = d3.scaleLinear().domain([10, 30, 50, 75]).range(['#ff6b6b', '#ffc857', '#4cc9f0', '#3ddc97']).clamp(true);
    const d = rs.map((r) => ({ label: r.land, v: +r.anteil, c: r.land === 'Deutschland' ? '#eef2f8' : col(+r.anteil) })).sort((a, b) => b.v - a.v);
    hbars(box, d, { key: 'eu', fmt: (v) => nf(v, 0) + ' %', hi: 'Deutschland' });
    $('#europa-stand').textContent = 'Stand ' + fmtDT.format(new Date(S.europa.stand)) + ' Uhr';
    const i = d.findIndex((r) => r.label === 'Deutschland');
    if (i >= 0) {
      $('#eu-rank').textContent = `${i + 1}/${d.length}`;
      const avg = d3.mean(d, (r) => r.v); const de = d[i].v;
      $('#eu-text').replaceChildren('Deutschland liegt heute mit ', el('b', null, nf(de, 0) + ' %'), ` auf Platz ${i + 1} von ${d.length} Ländern, ${de >= avg ? 'über' : 'unter'} dem Schnitt von `, el('b', null, nf(avg, 0) + ' %'), `. Vorne: ${d[0].label} mit ${nf(d[0].v, 0)} %.`);
    }
  }

  /* Welt */
  function drawWelt() {
    const box = $('#c-welt'); const pick = (k) => S.welt.find((r) => r.kennzahl === k);
    const d = [['Solar', pick('davon durch Solar gedeckt'), '#ffc857'], ['Solar + Wind', pick('davon durch Solar + Wind gedeckt'), '#4cc9f0']].filter((r) => r[1]);
    if (!d.length) return; const rowH = 44, H = d.length * rowH; const [svg, W] = svgIn(box, H); const x = d3.scaleLinear().domain([0, 100]).range([0, W]);
    const g = svg.selectAll('g').data(d).join('g').attr('transform', (r, i) => `translate(0,${i * rowH})`);
    g.append('text').attr('y', 13).style('fill', '#eef2f8').text((r) => r[0]);
    g.append('text').attr('x', W).attr('y', 13).attr('text-anchor', 'end').style('fill', '#eef2f8').text((r) => nf(+r[1].wert, 0) + ' %');
    g.append('rect').attr('y', 22).attr('height', 10).attr('rx', 5).attr('width', W).attr('fill', 'rgba(255,255,255,.06)');
    const b = g.append('rect').attr('y', 22).attr('height', 10).attr('rx', 5).attr('fill', (r) => r[2]);
    if (first('welt')) b.attr('width', 0).transition().delay((r, i) => i * 120).duration(1100).ease(d3.easeCubicOut).attr('width', (r) => x(+r[1].wert)); else b.attr('width', (r) => x(+r[1].wert));
  }

  /* Globus */
  let globeStarted = false;
  async function startGlobe() {
    if (globeStarted || !window.d3) return; globeStarted = true;
    const cv = $('#globe'); const ctx = cv.getContext('2d'); let dots;
    try { dots = await j('assets/globe-dots.json'); } catch (e) { return; }
    const proj = d3.geoOrthographic().clipAngle(90); let rot = [-10, -22, 0]; let drag = null, vel = .12;
    const MARK = [{ n: 'Deutschland', c: [10.4, 51.2], col: '#3ddc97' }, { n: 'China', c: [104, 35], col: '#ffc857' }, { n: 'USA', c: [-98, 39], col: '#4cc9f0' }, { n: 'Indien', c: [79, 22], col: '#ffc857' }, { n: 'Brasilien', c: [-52, -10], col: '#3ddc97' }];
    const size = () => { const s = cv.clientWidth; const dpr = Math.min(2, devicePixelRatio || 1); cv.width = s * dpr; cv.height = s * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); proj.scale(s / 2 - 8).translate([s / 2, s / 2]); return s; };
    let s = size(); addEventListener('resize', () => { s = size(); });
    const frame = (time) => {
      if (!drag && MOTION) rot[0] += vel;
      proj.rotate(rot); ctx.clearRect(0, 0, s, s);
      const [cx, cy] = proj.translate(), R = proj.scale();
      const halo = ctx.createRadialGradient(cx, cy, R * .9, cx, cy, R * 1.12); halo.addColorStop(0, 'rgba(76,201,240,.18)'); halo.addColorStop(1, 'rgba(76,201,240,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, 2 * Math.PI); ctx.fill();
      const body = ctx.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R); body.addColorStop(0, 'rgba(30,48,80,.9)'); body.addColorStop(1, 'rgba(8,14,28,.95)');
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = 'rgba(125,211,252,.25)'; ctx.lineWidth = 1; ctx.stroke();
      const center = [-rot[0], -rot[1]];
      for (let i = 0; i < dots.length; i++) {
        const p = dots[i]; const dist = d3.geoDistance(p, center); if (dist > 1.57) continue;
        const xy = proj(p); if (!xy) continue; const a = Math.cos(dist);
        ctx.fillStyle = `rgba(160,190,230,${.18 + .55 * a})`; ctx.beginPath(); ctx.arc(xy[0], xy[1], 1.1 + .5 * a, 0, 2 * Math.PI); ctx.fill();
      }
      const pulse = MOTION ? (Math.sin(time / 500) + 1) / 2 : .5;
      MARK.forEach((m) => {
        const dist = d3.geoDistance(m.c, center); if (dist > 1.5) return; const xy = proj(m.c); if (!xy) return;
        ctx.fillStyle = m.col; ctx.globalAlpha = .25 * (1 - pulse); ctx.beginPath(); ctx.arc(xy[0], xy[1], 4 + 12 * pulse, 0, 2 * Math.PI); ctx.fill();
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(xy[0], xy[1], 3.5, 0, 2 * Math.PI); ctx.fill();
        ctx.font = '500 11px Inter, sans-serif'; ctx.fillStyle = 'rgba(238,242,248,.9)'; ctx.fillText(m.n, xy[0] + 8, xy[1] + 4);
      });
      requestAnimationFrame(frame);
    };
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, r: rot.slice() }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (!drag) return; rot = [drag.r[0] + (e.clientX - drag.x) * .35, Math.max(-60, Math.min(60, drag.r[1] - (e.clientY - drag.y) * .35)), 0]; });
    cv.addEventListener('pointerup', () => { drag = null; }); cv.addEventListener('pointercancel', () => { drag = null; });
    requestAnimationFrame(frame);
  }

  /* News */
  function drawNews() {
    const ul = $('#news-liste'); ul.replaceChildren(); const mon = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    const q = S.q.trim().toLowerCase();
    const list = S.news.filter((r) => (!S.region || r.region === S.region) && (!q || (r.titel + ' ' + r.quelle).toLowerCase().includes(q))).sort((a, b) => (b.ts || b.datum).localeCompare(a.ts || a.datum)).slice(0, 15);
    if (!list.length) { ul.append(el('li', null, q ? `Keine Meldung enthält „${S.q.trim()}“.` : 'Keine Meldungen in dieser Auswahl.')); return; }
    const hl = (node, text) => { if (!q) { node.textContent = text; return; } const i = text.toLowerCase().indexOf(q); if (i < 0) { node.textContent = text; return; } node.append(text.slice(0, i), el('mark', null, text.slice(i, i + q.length)), text.slice(i + q.length)); };
    list.forEach((r, i) => {
      const li = el('li', i === 0 ? 'feat' : null); const d = el('div', 'd', String(+r.datum.slice(8, 10))); d.append(el('small', null, mon[+r.datum.slice(5, 7) - 1]));
      const body = el('div'); const u = safeUrl(r.url); const a = u ? el('a') : el('span'); hl(a, r.titel); if (u) { a.href = u; a.target = '_blank'; a.rel = 'noopener'; }
      if (MOTION) li.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: Math.min(i, 10) * 30, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      const meta = el('div', 'm'); meta.append(el('span', 'tag ' + ({ Deutschland: 'de', Europa: 'eu', Welt: 'welt' }[r.region] || ''), r.region), el('span', null, r.quelle));
      if (r.ts) meta.append(el('span', null, '· ' + new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(new Date(r.ts)) + ' Uhr'));
      body.append(a, meta); li.append(d, body); ul.append(li);
    });
  }

  function drawAll() {
    drawText();
    if (!window.d3) return;
    [drawDial, drawStack, drawPreis, drawEE30, drawJahr, drawErz, drawTanks, drawEuropa, drawWelt].forEach((f) => { try { f(); } catch (e) { console.error(f.name, e); } });
    drawNews();
  }

  /* ---------------- Hintergrund: Energiefluss ---------------- */
  function flow() {
    const cv = $('#flow'); const ctx = cv.getContext('2d'); let W, H, P = [];
    const init = () => {
      const dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(160, W * H / 9000));
      P = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, l: Math.random() * 200, c: Math.random() < .7 ? '76,201,240' : '61,220,151' }));
      ctx.fillStyle = '#05080f'; ctx.fillRect(0, 0, W, H);
    };
    const field = (x, y, t) => Math.sin(x * .0016 + t * .00012) * 1.2 + Math.cos(y * .0021 - t * .0001) * 1.1;
    init(); addEventListener('resize', init);
    if (!MOTION) return;
    let last = 0;
    const tick = (t) => {
      if (t - last > 33) {
        last = t;
        ctx.fillStyle = 'rgba(5,8,15,.08)'; ctx.fillRect(0, 0, W, H);
        P.forEach((p) => {
          const a = field(p.x, p.y, t); const nx = p.x + Math.cos(a) * 1.4 + .6, ny = p.y + Math.sin(a) * 1.4;
          ctx.strokeStyle = `rgba(${p.c},${.22 * Math.min(1, p.l / 40)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(nx, ny); ctx.stroke();
          p.x = nx; p.y = ny; p.l--;
          if (p.l < 0 || p.x > W + 5 || p.x < -5 || p.y < -5 || p.y > H + 5) { p.x = Math.random() * W * .6 - 20; p.y = Math.random() * H; p.l = 120 + Math.random() * 160; }
        });
      }
      if (!document.hidden) requestAnimationFrame(tick); else document.addEventListener('visibilitychange', () => requestAnimationFrame(tick), { once: true });
    };
    requestAnimationFrame(tick);
  }

  /* ---------------- Interaktion ---------------- */
  function interactions() {
    // Scroll-Reveal
    const reveal = (n) => {
      n.classList.add('in');
      if (n.dataset.pending) { const num = n.querySelector('.val span'); if (num) countUp(num, +n.dataset.pending, +n.dataset.dec, num.id + (n.parentElement.id || '')); delete n.dataset.pending; }
      n.querySelectorAll('.bar i').forEach((i) => { i.style.width = i.dataset.w; });
      if (n.querySelector('#globe')) startGlobe();
    };
    if ('IntersectionObserver' in window && MOTION) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
      $$('.rv').forEach((n) => { const sib = n.parentElement ? [...n.parentElement.children].filter((c) => c.classList.contains('rv')).indexOf(n) : 0; n.style.transitionDelay = Math.min(sib, 6) * 30 + 'ms'; io.observe(n); });
    } else $$('.rv').forEach(reveal);
    // Lichtkegel auf Karten
    document.addEventListener('pointermove', (e) => { const c = e.target.closest && e.target.closest('.c'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }, { passive: true });
    // Navigation
    const links = $$('.nav a');
    if ('IntersectionObserver' in window) {
      const io2 = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-35% 0px -60% 0px' });
      links.forEach((a) => { const t = document.getElementById(a.getAttribute('href').slice(1)); if (t) io2.observe(t); });
    }
    const ct = $('#pref-ct'), mo = $('#pref-motion');
    if (ct) { ct.checked = S.ct; ct.addEventListener('change', () => { S.ct = ct.checked; store.set('lagebild-ct', S.ct ? '1' : '0'); drawAll(); }); }
    if (mo) { mo.checked = MOTION; mo.addEventListener('change', () => { store.set('lagebild-motion', mo.checked ? 'on' : 'off'); location.reload(); }); }
    const m = $('#modal'); if (m) { m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); }); m.addEventListener('cancel', (e) => { e.preventDefault(); closeModal(); }); }
    const qi = $('#news-q'); if (qi) { let tq; qi.addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(() => { S.q = qi.value; drawNews(); }, 120); }); }
    $$('.filter button').forEach((b) => b.addEventListener('click', () => { S.region = b.dataset.region; $$('.filter button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); drawNews(); }));
    let rw, lastW = innerWidth; addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rw); rw = setTimeout(drawAll, 160); });
  }

  async function refresh() { await loadLocal(); drawAll(); await loadLive(); drawAll(); }
  flow();
  interactions();
  if (window.d3) topo(); else addEventListener('load', topo);
  refresh();
  setInterval(refresh, 15 * 60 * 1000);
  let hiddenAt = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (Date.now() - hiddenAt > 5 * 60 * 1000) refresh(); });
})();
