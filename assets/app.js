/* Energie-Lagebild – Frontend */
(() => {
  'use strict';
  const EC = 'https://api.energy-charts.info';
  /* Adresse des Live-Proxys (Cloudflare Worker, siehe worker/live-proxy.js), ohne / am Ende.
     Leer = kein Echtzeit-Zugriff, die Seite nutzt die stündlichen Daten. */
  const LIVE = (document.querySelector('meta[name="live-proxy"]') || {}).content || '';
  const ECL = LIVE ? LIVE + '/ec' : EC;
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* privat */ } } };
  let MOTION = !RUHE.an; /* alle Animationen an oder aus (ruhe.js) */
  const S = { ct: store.get('lagebild-ct') === '1', auto: store.get('lagebild-auto') !== 'off', q: '', k: [], mix: null, preis: null, ee30: null, jahr: [], erz: [], welt: [], europa: null, news: [], meta: null, vb: null, region: '', live: { mix: false, preis: false }, freq: { rows: [], live: false, at: null, endpoint: null, quelle: 'ec' } };
  const once = new Set();
  const first = (key) => { if (!MOTION || once.has(key)) return false; once.add(key); return true; };

  const nf = (v, d) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: d ?? 0, maximumFractionDigits: d ?? 1 }).format(v);
  const rows = (j) => Array.isArray(j) ? j : (j && j.rows) || [];
  const kRow = (id) => S.k.find((r) => r.id === id);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  /* Zahl und Einheit bleiben in einer Zeile (geschütztes Leerzeichen), sonst steht das %-Zeichen am Handy allein in der nächsten */
  const fest = (s) => String(s).replace(/(\d) (?=(?:%|€|ct|°C|m?Hz|[kMGT]Wh?|PJ|Mt|km|kg|kV|V|Mrd|Mio|Pp|MWp|m\/s|W\/m²)(?![\wäöüß]))/g, '$1\u00a0');
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = fest(txt); return e; };
  const safeUrl = (u) => /^https?:\/\//.test(u || '') ? u : null;
  const berlinDay = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(d);
  const tagMonat = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
  /* Mitternacht in Berlin als Unix-Sekunden (Sommer-/Winterzeit beachtet) */
  const dayStartBerlin = (day) => { const u = Date.parse(day + 'T00:00:00Z'); const off = (new Date(u).toLocaleString('en-US', { timeZone: 'Europe/Berlin', timeZoneName: 'shortOffset' }).match(/GMT([+-]\d+)/) || [0, '+1'])[1]; return Math.floor(u / 1000) - (+off) * 3600; };
  const hhmm = (ts) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(new Date(ts * 1000));
  const hhmmss = (ts) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(ts * 1000));
  const fmtDT = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  /* ---- Light Mode (licht.js) ----
     Unbuntes für Zeichnungen: WS(a) ist Weiß auf Schwarz, im Light Mode Schwarz auf Weiß; PL(a) die dunkle Platte, hell weiß; SH(a) ein Schatten.
     Datenfarben behalten Farbton und Bedeutung, sind auf Weiß aber etwas tiefer, sonst wären Gelb und Hellgrün kaum zu sehen. FB('#…') rechnet eine
     einzelne Farbe um, je(…) meldet eine ganze Tabelle an: readColors() setzt ihre Werte bei jedem Wechsel neu. */
  const HELL = () => !!(window.LICHT && LICHT.hell);
  const WS = (a) => `rgba(${HELL() ? '14,15,24' : '255,255,255'},${a})`, PL = (a) => `rgba(${HELL() ? '255,255,255' : '8,8,14'},${a})`, SH = (a) => `rgba(0,0,0,${HELL() ? a * .35 : a})`;
  const TIEFER = { '#ec2b3a': '#d91f30', '#ff5f3c': '#f04c2a', '#ff983c': '#f08524', '#f3c94a': '#e6b21f', '#b9dc50': '#97c22c', '#62db68': '#3fb350', '#1fcf6b': '#12a657', /* Skala wie --heat in licht.css */
    '#1fc163': '#12994c', '#93f5c4': '#4ccf9b', '#c5ee4a': '#a3cc1f', '#3ddc74': '#1ba655', '#ff9a3d': '#f08322', '#ffd23f': '#ecb80f', '#f4553f': '#e2432d', '#74e3de': '#36bdb7', '#d9a05a': '#bd8238', '#5fe3a1': '#2fb878', '#ffe27a': '#e3b73a',
    '#ffa53c': '#f2932a', '#eaf08c': '#c3cb45', '#ff4f3c': '#ec402d', '#ffb03c': '#eb971c', '#ffc93c': '#e5ad17', '#aeb6c4': '#8a93a3' };
  const FB = (c) => {
    if (!HELL()) return c; if (TIEFER[c]) return TIEFER[c]; if (!window.d3) return c;
    const h = d3.hcl(c); if (!(h.c > 10)) return h.l > 70 ? d3.hcl(NaN, 0, 112 - h.l).formatHex() : c; /* Weiß wird Schwarz */
    if (h.l > 62) { h.l = 62 + (h.l - 62) * .35; h.c *= 1.08; } return h.formatHex();
  };
  const TABELLEN = [], je = (o) => { const geh = (x) => Object.keys(x).forEach((k) => { if (typeof x[k] === 'string') { if (/^#[0-9a-f]{6}$/i.test(x[k])) TABELLEN.push([x, k, x[k]]); } else if (x[k] && typeof x[k] === 'object' && !(x[k] instanceof RegExp)) geh(x[k]); }); geh(o); return o; };
  const C = {}; const readColors = () => { TABELLEN.forEach(([o, k, c]) => { o[k] = FB(c); }); ['--bg', '--fg', '--mute', '--faint', '--line', '--line2', '--surface', '--raise', '--o', '--o2', '--o3', '--y', '--red', '--g1', '--g2', '--g3', '--g4', '--cool', '--green', '--cyan', '--rot'].forEach((v) => { C[v.slice(2)] = css(v); }); };
  readColors();
  /* Eine Farbe je Energieträger, überall gleich. Geordnet nach CO₂ je Kilowattstunde (Toms Wunsch, 27.12.2026: Grün = gut, Rot = schlecht):
     Erneuerbare in Grüntönen, Gas orange, Öl und Kohle immer tiefer rot. Kernkraft und Strom gelb, Speicher türkis, Importe kupfern, nur Sonstiges grau. */
  const ET = je({ wind: '#1fc163', wasser: '#93f5c4', solar: '#c5ee4a', bio: '#0e7a43', ee: '#3ddc74', gas: '#ff9a3d', bk: '#96172a', sk: '#d42b3b', kohle: '#b52033', kern: '#ffd23f', oel: '#f4553f', pump: '#2f9fa8', batt: '#74e3de', fw: '#d9a05a', wp: '#5fe3a1', strom: '#ffe27a', imp: '#c98a63', sonst: '#77716b' });
  /* Verbraucher: überall dieselbe Farbe, warm nach kühl aus dem Wärmebild */
  const SEKF = je([[/Industrie/i, '#ff4f3c'], [/Haushalt/i, '#ffa53c'], [/Gewerbe|GHD/i, '#eaf08c'], [/Verkehr/i, '#1fae78']]);
  const sekOf = (n, fb = null) => { const h = SEKF.find(([r]) => r.test(n || '')); return h ? h[1] : fb; };
  const ET_RX = [[/Wärmepumpe/i, 'wp'], [/Fernwärme/i, 'fw'], [/Braunkohle/i, 'bk'], [/Steinkohle/i, 'sk'], [/Kohle/i, 'kohle'], [/Kern/i, 'kern'], [/gas/i, 'gas'], [/öl\b|Öl|Heizöl|Mineralöl/i, 'oel'], [/Wind/i, 'wind'], [/Solar|Photovolt|Sonne/i, 'solar'], [/Pump/i, 'pump'], [/Wasser(?!stoff)/i, 'wasser'], [/Bio|Holz/i, 'bio'], [/Batter/i, 'batt'], [/Strom/i, 'strom'], [/Erneuer|Ökostrom/i, 'ee'], [/Import/i, 'imp'], [/Sonst|Müll|Andere/i, 'sonst']];
  const etOf = (n, fb = null) => { const h = ET_RX.find(([r]) => r.test(n || '')); return h ? ET[h[1]] : fb; };
  const COL = () => ({ wind: ET.wind, solar: ET.solar, bio: ET.bio, gas: ET.gas, kohle: ET.kohle, rest: ET.sonst });
  /* Bewertung als Farbe: 0 = sehr schlecht (rot), 1 = sehr gut (grün). Mengen ohne Bewertung zeigt hitze(): je mehr, desto wärmer. */
  const WERTE = je(['#ec2b3a', '#ff5f3c', '#ff983c', '#f3c94a', '#b9dc50', '#62db68', '#1fcf6b']);
  const stufe = (S0, t) => { t = Math.max(0, Math.min(1, t)); const n = S0.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i; const a = S0[i], b = S0[i + 1]; const h = (c, k) => parseInt(c.slice(1 + 2 * k, 3 + 2 * k), 16); return `rgb(${[0, 1, 2].map((k) => Math.round(h(a, k) + (h(b, k) - h(a, k)) * f)).join(',')})`; };
  const wert = (t) => stufe(WERTE, t), hitze = (t) => wert(1 - Math.pow(Math.max(0, Math.min(1, t)), .75));
  /* Netzfrequenz: bis 20 mHz Abweichung voll grün, ab 200 mHz voll rot */
  const hzLage = (hz) => 1 - Math.max(0, Math.abs(hz - 50) - .02) / .18, wertHz = (hz) => wert(hzLage(hz));
  /* Börsenpreis: Lage zwischen den günstigsten und den teuersten Stunden der letzten 14 Tage, dadurch überall dieselbe Farbe für denselben Preis */
  const preisLage = () => { const a = heatData('preis').flatMap((r) => r.h).filter((v) => v != null); const [lo, hi] = a.length > 48 ? pctl(a) : [0, 200]; return (v) => 1 - (v - lo) / (hi - lo || 1); };
  const preisWert = () => { const p = preisLage(); return (v) => wert(p(v)); };
  /* Schein der Zahlenkacheln: günstig grün, ungünstig rot, dazwischen neutrales Weiß statt Orange (Toms Wunsch, 27.12.2026) */
  const FARBLOS = je({ v: '#aeb6c4' }), schein = (t) => (t < .42 ? wert(Math.max(0, t) * .38) : t > .55 ? wert(t) : FARBLOS.v);
  /* 2.–98. Perzentil, damit einzelne Preisspitzen die Skala nicht stauchen */
  const pctl = (a) => { const x = [...a].sort((p, q) => p - q); return [x[Math.floor(x.length * .02)], x[Math.ceil(x.length * .98) - 1]]; };
  /* Farben im Inneren einer Grafik fließen lassen (waermefluss.js), in der Rot-Grün-Skala, wenn nichts anderes gesagt ist */
  const fluss = (box, opt) => { if (window.FLUSS) FLUSS.lege(box, { skala: WERTE, bewegt: MOTION, ...opt }); };
  const lum = (t) => { const m = wert(t).match(/\d+/g).map(Number); return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) > 150; };
  const GNAME = { wind: 'Wind', solar: 'Solar', bio: 'Biomasse & Wasser', gas: 'Erdgas', kohle: 'Kohle', rest: 'Sonstige & Speicher' };

  async function j(url, ms = 15000) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(url, { signal: c.signal, cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }

  /* ---------------- Daten ---------------- */
  /* unvollständige Viertelstunden am Ende abschneiden (dort fehlt noch alles außer Wind und Last) */
  const vollstaendig = (a) => { let n = (a || []).length; while (n && !(a[n - 1].bio > 0)) n--; return n ? a.slice(0, n) : a || null; };
  async function loadLocal() {
    const names = ['kennzahlen', 'mixvergleich', 'kraftwerke', 'strommix', 'dayahead', 'ee30', 'eejahr', 'erzeugung2026', 'welt', 'europa', 'news', 'meta', 'verbrauch', 'frequenz', 'heat_preis', 'heat_ee', 'markt_ntp', 'kraftstoff', 'zukunft', 'grenzfluss', 'wetter', 'startwetter', 'aktien_liste', 'weltdaten', 'wochen', 'ausblick', 'stromjahr'];
    const res = await Promise.allSettled(names.map((n) => j(`data/${n}.json?v=${Math.floor(Date.now() / 6e4)}`)));
    const v = Object.fromEntries(names.map((n, i) => [n, res[i].status === 'fulfilled' ? res[i].value : null]));
    if (v.kennzahlen) { const live = S.k.filter((r) => r.live); S.k = rows(v.kennzahlen).map((r) => ({ ...r })); live.forEach((r) => { const i = S.k.findIndex((x) => x.id === r.id); if (i >= 0) S.k[i] = r; else S.k.push(r); }); }
    if (v.strommix && !S.live.mix) S.mix = { rows: rows(v.strommix), series: vollstaendig(v.strommix.series), zeitraum: v.strommix.zeitraum || '', stand: v.strommix.stand, ende: v.strommix.ende || null, geschaetzt: v.strommix.geschaetzt || {} };
    if (v.dayahead && !S.live.preis) S.preis = { rows: rows(v.dayahead), datum: v.dayahead.datum || null };
    if (v.ee30) S.ee30 = rows(v.ee30);
    if (v.eejahr) S.jahr = rows(v.eejahr);
    if (v.erzeugung2026) S.erz = rows(v.erzeugung2026);
    if (v.welt) S.welt = rows(v.welt);
    if (v.europa) S.europa = v.europa;
    if (v.news) S.news = rows(v.news);
    if (v.verbrauch) S.vb = v.verbrauch;
    if (v.mixvergleich) S.vgl = v.mixvergleich;
    if (v.kraftwerke) S.kw = v.kraftwerke;
    S.ntp = v.markt_ntp; S.ks = v.kraftstoff; S.zk = v.zukunft; S.gf = v.grenzfluss; S.wx = v.wetter; S.sw = v.startwetter; S.wd = v.weltdaten; S.wo = v.wochen; S.ab = v.ausblick; if (v.stromjahr) S.sj = v.stromjahr;
    if (v.aktien_liste) { S.ak = v.aktien_liste; akLive(); }
    S.hp = v.heat_preis; S.he = v.heat_ee;
    if (v.ee30) { S.ee30Q = v.ee30.quelle; S.ee30S = v.ee30.stand; }
    /* Nach Mitternacht: Live-Preise von gestern verwerfen und den am Vortag gespeicherten Satz "morgen" nehmen, bis der erste Datenlauf des Tages durch ist */
    if (v.dayahead && !(S.live.preis && S.preis.datum === berlinDay())) {
      const D = v.dayahead, M = D.morgen && D.morgen.datum === berlinDay() ? D.morgen : null; S.live.preis = false;
      S.preis = { rows: rows(M || D), datum: (M || D).datum || null };
      if (M) preisKachel(S.preis.rows, D.quelle || 'SMARD (Bundesnetzagentur)', false);
      else { const r = kRow('boerse'), n = v.kennzahlen && rows(v.kennzahlen).find((x) => x.id === 'boerse'); if (r && n) Object.assign(r, { live: false }, n); }
    }
    if (v.frequenz && !S.freq.live) { S.freq.rows = rows(v.frequenz).map((r) => ({ t: +r.t, hz: +r.hz })); S.freq.at = v.frequenz.stand; S.freq.quelle = 'ec'; S.freq.endpoint = v.frequenz.endpoint || null; }
    S.meta = v.meta;
    if (S.zk) $$('[data-zfakt]').forEach((card) => { const r = (S.zk.h2.fakten || []).find((f) => f.id === card.dataset.zfakt); card.hidden = !r; if (r) tile(card, r, { info: false }); });
  }

  const MIX = {
    'Wind onshore': ['Wind an Land', 'Erneuerbar', 'wind'], 'Wind offshore': ['Wind auf See', 'Erneuerbar', 'wind'], 'Solar': ['Solar', 'Erneuerbar', 'solar'],
    'Biomass': ['Biomasse', 'Erneuerbar', 'bio'], 'Geothermal': ['Biomasse', 'Erneuerbar', 'bio'], 'Hydro Run-of-River': ['Laufwasser', 'Erneuerbar', 'bio'], 'Hydro water reservoir': ['Laufwasser', 'Erneuerbar', 'bio'],
    'Fossil gas': ['Erdgas', 'Fossil', 'gas'], 'Fossil brown coal / lignite': ['Braunkohle', 'Fossil', 'kohle'], 'Fossil hard coal': ['Steinkohle', 'Fossil', 'kohle'],
    'Fossil oil': ['Öl & Sonstige', 'Sonstige', 'rest'], 'Fossil coal-derived gas': ['Öl & Sonstige', 'Sonstige', 'rest'], 'Others': ['Öl & Sonstige', 'Sonstige', 'rest'],
    'Waste': ['Müll', 'Sonstige', 'rest'], 'Hydro pumped storage': ['Pumpspeicher', 'Speicher', 'rest'], 'Nuclear': ['Kernkraft', 'Fossil', 'rest'],
  };
  const SUBK = { 'Fossil brown coal / lignite': 'bk', 'Fossil hard coal': 'sk', 'Fossil oil': 'oel', 'Fossil coal-derived gas': 'oel' };
  const mean = (a) => { const x = a.filter((v) => v != null); return x.length ? x.reduce((p, c) => p + c, 0) / x.length : null; };
  const lastV = (a) => { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i]; return null; };

  /* Kachel "Börsenstrom heute" aus den Viertelstundenpreisen */
  function preisKachel(rs, quelle, live) {
    const r = kRow('boerse'); if (!r || !rs.length) return; const ps = rs.map((x) => +x.preis);
    Object.assign(r, { live, wert: Math.round(mean(ps) * 100) / 100, kontext: `Spanne ${nf(Math.min(...ps), 0)}–${nf(Math.max(...ps), 0)} €/MWh`, quelle: quelle + ', DE-LU' + (live ? ', live' : '') });
  }

  /* Meldet ein Übertragungsnetzbetreiber nichts, lässt SMARD die Summe für ganz Deutschland leer (28.12.2026: TenneT, alles ab 04:15 Uhr).
     Dann werden die vier Netzgebiete einzeln addiert. Im fehlenden Gebiet gelten für Last, Wind und Solar die Prognosen vom Vortag, für alles
     andere der letzte gemeldete Wert, höchstens einen Tag lang. Dieselbe Rechnung steht als smard_ergaenzen() in scripts/update.py. */
  const GEBIETE = ['50Hertz', 'Amprion', 'TenneT', 'TransnetBW'], MIX_PROG = new Set(['Load', 'Wind onshore', 'Wind offshore', 'Solar']), MIX_KERN = ['Load', 'Biomass', 'Wind onshore', 'Solar'], MIX_FRISCH = 3 * 3600;
  const MIX_EE = ['Wind onshore', 'Wind offshore', 'Solar', 'Biomass', 'Hydro Run-of-River', 'Geothermal'];
  const alsReihen = (pp) => Object.fromEntries(((pp && pp.production_types) || []).map((p) => [p.name, new Map(pp.unix_seconds.map((t, i) => [t, p.data[i]]).filter((x) => x[1] != null))]));
  const letzterT = (m) => (m && m.size ? Math.max(...m.keys()) : 0);
  function ergaenzen(de, zonen, ab) {
    const ende = zonen.map((z) => Math.min(letzterT(z.m.Load), letzterT(z.m.Biomass))), neu = Math.max(...ende), aktiv = ende.filter((e) => e > 0 && e >= neu - MIX_FRISCH);
    if (aktiv.length < 2) return null;
    const bis = Math.min(...aktiv), offen = {}, teil = {}, times = d3.range(ab, bis + 1, 900), R = alsReihen(de); // teil: geschätzter Anteil am Wert in MW
    const pts = [...new Set(zonen.flatMap((z) => Object.keys(z.m)))].filter((n) => !/^(Prognose|Renewable)/.test(n)).map((n) => ({ name: n, data: times.map((t) => {
      if (R[n] && R[n].has(t)) return R[n].get(t);
      let summe = 0, gs = 0; const g = [];
      for (const z of zonen) {
        const m = z.m[n]; if (!m) continue; let v = m.get(t);
        if (v == null) {
          g.push(z.n);
          if (MIX_PROG.has(n)) v = (z.m['Prognose ' + n] || new Map()).get(t); else for (let u = t - 900; v == null && u >= t - 86400; u -= 900) v = m.get(u);
        }
        if (v == null) return null; summe += v; if (g.at(-1) === z.n) gs += Math.max(0, v);
      }
      g.forEach((z) => { (offen[z] ||= {})[n] ??= t; }); if (g.length) (teil[n] ||= {})[t] = gs;
      return summe;
    }) }));
    const by = Object.fromEntries(pts.map((p) => [p.name, p.data]));
    pts.push({ name: 'Renewable share of load', data: times.map((t, i) => (by.Load[i] && MIX_KERN.every((n) => by[n][i] != null) ? Math.round(d3.sum(MIX_EE, (n) => by[n][i] || 0) / by.Load[i] * 1000) / 10 : null)) });
    return { unix_seconds: times, production_types: pts, geschaetzt: offen, teil };
  }
  async function ausGebieten(de, t0, t1) {
    const zonen = await Promise.all(GEBIETE.map(async (n) => {
      const pp = await j(`${LIVE}/smard/mix?start=${t0 - 86400}&end=${t1}&gebiet=${n}`); if (pp.gebiet !== n) throw new Error('Proxy kennt keine Netzgebiete');
      return { n, m: alsReihen(pp) };
    }));
    return ergaenzen(de, zonen, t0);
  }

  async function loadLive() {
    const d = berlinDay();
    /* Zwei Quellen: Energy-Charts (Fraunhofer ISE) und SMARD (Bundesnetzagentur). Genommen wird die,
       deren Lastwerte weiter reichen; fällt eine aus, springt die andere ein. */
    const t0 = dayStartBerlin(d), t1 = t0 + 86400;
    /* Vollständig ist eine Viertelstunde erst mit Last, Biomasse, Wind und Solar: SMARD liefert sie nicht gleichzeitig, Ökostrom-Anteil und CO₂ wären sonst falsch */
    const vollBis = (pp) => { const R = alsReihen(pp); return Math.min(...MIX_KERN.map((n) => letzterT(R[n]))); };
    const [ec, sm] = await Promise.allSettled([
      j(`${ECL}/public_power?country=de&start=${d}&end=${d}`),
      LIVE ? j(`${LIVE}/smard/mix?start=${t0}&end=${t1}`) : Promise.reject(new Error('kein Proxy')),
    ]);
    const cands = [[ec, 'Energy-Charts (Fraunhofer ISE)'], [sm, 'SMARD (Bundesnetzagentur)']].filter(([r]) => r.status === 'fulfilled' && r.value && Array.isArray(r.value.unix_seconds) && r.value.unix_seconds.length).map(([r, q]) => [r.value, q, vollBis(r.value)]);
    try {
      const jetzt = Date.now() / 1000, alt = (t) => jetzt - Math.max(t, t0) > MIX_FRISCH;
      if (LIVE && cands.every((c) => alt(c[2]))) {
        try { const pp = await ausGebieten(sm.status === 'fulfilled' ? sm.value : null, t0, t1); if (pp) cands.push([pp, 'SMARD (Bundesnetzagentur)', vollBis(pp)]); }
        catch (e) { console.info('Netzgebiete nicht erreichbar.', e); }
      }
      cands.sort((x, y) => y[2] - x[2]);
      if (!cands.length || !cands[0][2]) throw new Error('keine Quelle mit vollständigen Werten');
      const [pp0, quelle, tLast] = cands[0];
      /* Viertelstunden nach dem letzten vollständigen Wert abschneiden */
      const keep = pp0.unix_seconds.map((t, i) => (t <= tLast ? i : -1)).filter((i) => i >= 0);
      const pp = { unix_seconds: keep.map((i) => pp0.unix_seconds[i]), production_types: pp0.production_types.map((p) => ({ name: p.name, data: keep.map((i) => p.data[i]) })) };
      const agg = {}; let share = null, shareNow = null; const by = {};
      pp.production_types.forEach((p) => {
        by[p.name] = p.data;
        if (p.name === 'Renewable share of load') { share = mean(p.data); shareNow = lastV(p.data); return; }
        const m = MIX[p.name]; if (!m) return; const v = mean(p.data); if (v == null || v <= 0) return;
        (agg[m[0]] ||= { quelle: m[0], gw: 0, gruppe: m[1] }).gw += v / 1000;
      });
      const series = [];
      pp.unix_seconds.forEach((t, i) => {
        const r = { t: hhmm(t), wind: 0, solar: 0, bio: 0, gas: 0, kohle: 0, rest: 0, bk: 0, sk: 0, oel: 0, pump: 0, last: null }; let any = false;
        for (const [name, data] of Object.entries(by)) { const m = MIX[name]; const v = data[i]; if (name === 'Hydro pumped storage' && v != null && v < 0) r.pump += v / 1000; if (m && v != null && v > 0) { r[m[2]] += v / 1000; any = true; const sub = SUBK[name]; if (sub) r[sub] += v / 1000; } }
        if (by.Load && by.Load[i] != null) r.last = by.Load[i] / 1000;
        for (const [name, m] of Object.entries(pp0.teil || {})) { const k = name === 'Load' ? 'last' : MIX[name] && MIX[name][2]; if (k && m[t] > 0) (r.g ||= {})[k] = (r.g[k] || 0) + m[t] / 1000; } // g: davon geschätzt, wie build_series() in update.py
        if (any) series.push(r);
      });
      const mix = Object.values(agg).filter((r) => r.gw >= 0.05);
      if (mix.length && series.length) {
        const bis = series[series.length - 1].t;
        S.mix = { rows: mix, series, zeitraum: `heute 00:00–${bis} Uhr · ${quelle.split(' (')[0]}`, stand: new Date().toISOString(), quelle, by, unix: pp.unix_seconds, ende: tLast, geschaetzt: pp0.geschaetzt || {} }; S.live.mix = !alt(tLast);
        if (share != null) {
          let r = kRow('ee_heute'); if (!r) { r = { id: 'ee_heute', label: 'Erneuerbare an der Last heute', einheit: '%' }; S.k.push(r); }
          Object.assign(r, { live: S.live.mix, wert: Math.round(share * 10) / 10, kontext: `Tagesmittel bis ${bis} Uhr · zuletzt ${nf(shareNow ?? share, 0)} %`, bewertung: share >= 50 ? 'gut' : 'schlecht', quelle: quelle + (Object.keys(S.mix.geschaetzt).length ? ', teils geschätzt' : S.live.mix ? ', live' : '') });
        }
      }
    } catch (e) { console.info('Live-Strommix nicht erreichbar, nutze gespeicherte Daten.', e); }
    try {
      const pr = await j(`${ECL}/price?bzn=DE-LU&start=${d}&end=${d}`);
      const rs = [];
      pr.unix_seconds.forEach((t, i) => { const p = pr.price[i]; if (p != null && berlinDay(new Date(t * 1000)) === d) rs.push({ zeit: hhmm(t), preis: p }); });
      if (rs.length) {
        S.preis = { rows: rs, datum: d }; S.live.preis = true;
        preisKachel(rs, 'Energy-Charts / BNetzA SMARD', true);
      }
    } catch (e) { console.info('Live-Preis nicht erreichbar, nutze gespeicherte Daten.', e); }
    await ladeAktien();
  }

  /* ---------------- Netzfrequenz (live) ---------------- */
  function parseFreq(js) {
    let out = [];
    if (js && Array.isArray(js.unix_seconds)) { const vals = js.data || js.frequency || []; out = js.unix_seconds.map((t, i) => ({ t, hz: vals[i] })); }
    else if (js && Array.isArray(js.data)) out = js.data.map((d) => { const v = Object.values(d.values || {}).find((x) => typeof x === 'number'); return { t: Math.floor(Date.parse(d.timestamp) / 1000), hz: v }; });
    return out.filter((r) => typeof r.hz === 'number' && r.hz > 49 && r.hz < 51 && r.t > 0);
  }
  /* Quellen der Frequenz: Energy-Charts, bei Störung netzfrequenzmessung.de. frisch = so alt darf der neueste Wert sein (s) */
  const FQQ = {
    ec: { n: 'Energy-Charts (Fraunhofer ISE), Sekundenwerte', note: 'Energy-Charts (Fraunhofer ISE), Sekundenwerte mit 1–3 Minuten Verzug', u: 'https://www.energy-charts.info/charts/frequency/chart.htm?l=de&c=DE', frisch: 300 },
    nfm: { n: 'netzfrequenzmessung.de, Mittelwerte über 3 Sekunden', note: 'Ersatzquelle netzfrequenzmessung.de, alle 3 Sekunden ein Wert. Energy-Charts ist gerade gestört.', u: 'https://www.netzfrequenzmessung.de/', frisch: 60 },
  };
  let freqPath = null, freqFails = 0, freqTimer = null;
  const FREQ_WIN = 180; // Sekunden im Live-Graphen
  function mergeFreq(rs) {
    const m = new Map(S.freq.rows.map((r) => [r.t, r])); rs.forEach((r) => m.set(r.t, r));
    const all = [...m.values()].sort((a, b) => a.t - b.t); const cut = all.length ? all[all.length - 1].t - 900 : 0;
    return all.filter((r) => r.t >= cut);
  }
  async function pollFreq() {
    const now = Math.floor(Date.now() / 1000);
    if (LIVE) {
      try {
        const js = await j(`${LIVE}/frequenz?s=${S.freq.live ? 300 : 900}`, 5000), rs = parseFreq(js), q = FQQ[js.quelle] ? js.quelle : 'ec';
        if (rs.length) {
          const alt = S.freq.rows[S.freq.rows.length - 1], wechsel = q !== S.freq.quelle;
          /* Quelle nur wechseln, wenn die bisherige veraltet ist oder die Hauptquelle wieder frische Werte hat; sonst spränge die Kurve hin und her */
          if (S.freq.live && wechsel && alt && now - alt.t <= FQQ[S.freq.quelle].frisch && !(q === 'ec' && now - rs[rs.length - 1].t <= FQQ.ec.frisch)) { freqFails = 0; drawFreq(); return; }
          const first = !S.freq.live || wechsel; S.freq.quelle = q;
          const oldLast = S.freq.rows.length ? S.freq.rows[S.freq.rows.length - 1].t : null;
          S.freq.rows = first ? rs : mergeFreq(rs); S.freq.live = true; freqFails = 0; S.freq.at = new Date().toISOString();
          const newLast = S.freq.rows[S.freq.rows.length - 1].t;
          /* Abstand merken, den die Quelle bis zum nächsten Paket braucht: daraus ergibt sich der Wiedergabe-Versatz */
          if (!first && oldLast && newLast > oldLast) { fc.gaps.push(now - oldLast); if (fc.gaps.length > 4) fc.gaps.shift(); }
          if (first) { fc.gaps = [q === 'nfm' ? 6 : now - newLast + 75]; fc.D = fc.tShow = null; if (wechsel) drawStamps(); }
          drawFreq(true); melde('frequenz', S.freq.rows); return;
        }
      } catch (e) { /* unten */ }
    } else {
      const cands = freqPath ? [freqPath] : [...new Set([S.freq.endpoint, '/v2/frequency', '/frequency?region=DE-Freiburg'].filter(Boolean))];
      for (const p of cands) {
        try {
          const rs = parseFreq(await j(`${EC}${p}${p.includes('?') ? '&' : '?'}start=${now - 300}&end=${now}`, 8000));
          if (rs.length) { freqPath = p; freqFails = 0; S.freq.rows = rs.slice(-300); S.freq.live = true; S.freq.at = new Date().toISOString(); drawFreq(); return; }
        } catch (e) { /* nächster Kandidat */ }
      }
    }
    freqFails++; if (freqFails === 1) console.info('Live-Netzfrequenz nicht erreichbar, nutze gespeicherte Werte.');
    if (freqFails > 3) S.freq.live = false;
    drawFreq();
  }
  function startFreq() {
    const loop = async () => {
      if (!document.hidden || (LIVE && melder && melder.imHintergrund())) await pollFreq();
      const wait = LIVE && document.hidden ? (S.freq.quelle === 'nfm' ? 5000 : 60000) : LIVE ? (freqFails > 10 ? 30000 : freqFails ? 5000 : 2000) : (freqFails > 2 ? 600000 : 5000);
      freqTimer = setTimeout(loop, wait);
    };
    loop();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && LIVE) { clearTimeout(freqTimer); loop(); } });
  }
  /* Uhr des Graphen: läuft gleichmäßig mit der echten Zeit, versetzt um den Abstand zum neuesten Messwert. */


  function freqState(dev) {
    const a = Math.abs(dev);
    if (a <= 20) return ['ruhig', 'gut'];
    if (a <= 50) return ['normal', 'gut'];
    if (a <= 200) return ['Regelleistung greift', 'schlecht'];
    return ['außergewöhnlich', 'schlecht'];
  }
  /* Punkt und Marke zum Datenstand (Toms Wunsch, 27.12.2026): grün = live, rot = nicht live, grau = noch nicht geprüft (an = null) */
  const livePunkt = (e, an) => { e.classList.toggle('on', an === true); e.classList.toggle('aus', an === false); };
  const liveMarke = (e, text, an) => { livePunkt(e, an); const p = e.querySelector('.live') || el('i', 'live'); livePunkt(p, an); e.replaceChildren(...(text ? [...(an == null ? [] : [p]), text] : [])); };
  /* Zustand der Frequenz an allen Punkten zeigen; wechselt er, auch neben dem Titel */
  const freqPunkte = (an) => { livePunkt($('#f-live'), an); livePunkt($('#live-dot'), an); if (S.freq.frisch !== (an === true)) { S.freq.frisch = an === true; drawStand(); } };
  function drawFreq() {
    const rs = S.freq.rows; const last = rs.length ? rs[rs.length - 1] : null;
    const tag = $('#f-tag');
    if (!last) { $('#f-val').textContent = '–'; $('#kpi-f').textContent = '–'; $('#kpi-f-s').textContent = 'derzeit keine Daten'; $('#kpi-f-s').className = 'stz-s'; $('#f-dev').textContent = 'Keine Messwerte erreichbar'; const an = freqFails ? false : null; liveMarke(tag, an == null ? '–' : 'offline', an); freqPunkte(an); return; }
    const note = $('#f-note'); if (note) note.textContent = FQQ[S.freq.quelle].note;
    const age = Date.now() / 1000 - last.t;
    const isLive = S.freq.live && age < (!LIVE ? 180 : S.freq.quelle === 'nfm' ? 120 : 900);
    const an = isLive || (S.freq.live || freqFails ? false : null); /* vor dem ersten Abruf grau */
    liveMarke(tag, isLive ? 'Live' : 'Stand ' + hhmm(last.t), an); freqPunkte(an);
    if (!(isLive && LIVE && fc.cv)) freqText(last.hz, last.t);
    const box = $('#c-freq');
    if (isLive && LIVE) { freqCanvas(box); return; }
    drawFreqSvg(rs, last, box);
  }
  /* Zahlen, Marker und Kennzahl für einen Messwert setzen */
  function freqText(hz, t) {
    const last = { hz, t };
    const dev = (last.hz - 50) * 1000; const [st, cls] = freqState(dev);
    $('#f-val').textContent = nf(last.hz, 3); $('#kpi-f').textContent = nf(last.hz, 3); $('#side-f').textContent = nf(last.hz, 3); if (band) band.frequenz(nf(last.hz, 3));
    $('#f-dev').replaceChildren(el('span', 't-' + cls, `${dev >= 0 ? '+' : '−'}${nf(Math.abs(dev), 0)} mHz · ${st}`), el('span', null, ` · ${hhmmss(last.t)} Uhr`));
    const frAlt = Date.now() / 1000 - t > 900; $('#kpi-f-s').className = 'stz-s' + (frAlt ? '' : ' t-' + cls);
    $('#kpi-f-s').textContent = frAlt ? 'Stand ' + fmtDT.format(new Date(t * 1000)) : `${dev >= 0 ? '+' : '−'}${nf(Math.abs(dev), 0)} mHz · ${st}`;
    const kf = $('#kpi-f').closest('.stz'); if (kf) { if (frAlt) kf.style.removeProperty('--glut'); else kf.style.setProperty('--glut', schein(hzLage(last.hz))); }
    fsNow(last.hz);
    let r = kRow('frequenz'); if (!r) { r = { id: 'frequenz', label: 'Netzfrequenz', einheit: 'Hz' }; S.k.push(r); }
    Object.assign(r, { wert: last.hz, kontext: `${dev >= 0 ? '+' : '−'}${nf(Math.abs(dev), 0)} mHz Abweichung, Stand ${hhmmss(last.t)} Uhr`, bewertung: cls, quelle: FQQ[S.freq.quelle].n, link: FQQ[S.freq.quelle].u });
  }
  /* Frequenzleiter: Schutzstufen von 47 bis 52 Hz, aktueller Wert als Marker */
  const FST = [
    { a: 47, b: 47.5, h: 1, k: 'unter 47,5 Hz', t: 'Kraftwerke trennen sich', d: 'Darunter müssen Kraftwerke nicht mehr am Netz bleiben, die Turbinen würden Schaden nehmen. Große Blöcke fangen sich im Eigenbedarf ab, sie gehen in den Inselbetrieb. Für das Netz heißt das: Blackout.' },
    { a: 48.1, b: 49, h: .86, k: '49,0 bis 48,1 Hz', t: 'Automatischer Lastabwurf', d: 'In zehn Stufen trennen Relais ganze Netzbereiche ab, je 4 bis 6 % der Last, zusammen rund 42 %. Besser einzelne dunkle Regionen als ein ganz dunkles Land.' },
    { a: 49.5, b: 49.5, h: .66, k: 'um 49,5 Hz', t: 'Pumpen gehen vom Netz', d: 'Pumpspeicher, die gerade Wasser nach oben pumpen, schalten automatisch ab. Das entlastet sofort, ohne dass jemand ohne Strom ist.' },
    { a: 49.8, b: 50.2, h: .3, k: '49,8 bis 50,2 Hz', t: 'Normalbetrieb mit Regelleistung', d: 'Regelkraftwerke und Batterien gleichen aus. Die Primärregelleistung, rund 3.000 MW in Kontinentaleuropa, ist bei ±0,2 Hz nach spätestens 30 Sekunden voll aktiv. Danach übernehmen Sekundär- und Minutenreserve.' },
    { a: 50.2, b: 51.5, h: .66, k: '50,2 bis 51,5 Hz', t: 'Solar und Wind drosseln', d: 'Neuere Anlagen senken ihre Einspeisung automatisch, Solaranlagen um 40 % je Hertz. Früher schalteten sie bei 50,2 Hz alle gleichzeitig ab, deshalb wurden Hunderttausende nachgerüstet.' },
    { a: 51.5, b: 52, h: 1, k: 'über 51,5 Hz', t: 'Erzeuger trennen sich', d: 'Erzeugungsanlagen gehen vom Netz, damit die Frequenz nicht weiter steigt und die Maschinen geschützt sind.' },
  ];
  let fsSel = 3;
  function drawFStufen() {
    const box = $('#c-fscale'), grid = $('#fs-grid'); if (!box || !grid) return;
    if (!grid.childElementCount) {
      FST.forEach((s, i) => { const b = el('button', 'fs-st'); b.type = 'button'; b.style.setProperty('--c', wert(1 - (s.h - .3) / .68)); b.append(el('span', 'k', s.k), el('b', null, s.t), el('p', null, s.d)); b.addEventListener('click', () => { fsSel = i; drawFStufen(); }); b.addEventListener('mouseenter', () => { fsSel = i; fsMark(); }); grid.append(b); });
    }
    $$('.fs-st', grid).forEach((b, i) => b.classList.toggle('on', i === fsSel));
    const mob = box.clientWidth < 560, H = mob ? 120 : 132, m = { l: 14, r: 14 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleLinear().domain([47, 52]).range([m.l, W - m.r]).clamp(true); const yb = 52, bh = 16;
    /* Band: Farbe nach Abstand von 50 Hz, wie das Wärmebild */
    const gid = 'fsg' + Math.random().toString(36).slice(2, 7); const lg = svg.append('defs').append('linearGradient').attr('id', gid).attr('x1', 0).attr('x2', 1);
    [[47, 0], [47.5, .02], [48.1, .1], [49, .25], [49.5, .5], [49.8, .85], [50, 1], [50.2, .85], [50.6, .55], [51.5, .2], [52, 0]].forEach(([f, w]) => lg.append('stop').attr('offset', (f - 47) / 5).attr('stop-color', wert(w)));
    svg.append('rect').attr('x', m.l).attr('y', yb).attr('width', W - m.l - m.r).attr('height', bh).attr('rx', bh / 2).attr('class', 'wf').attr('fill', `url(#${gid})`).attr('opacity', .9);
    const g = svg.append('g').attr('class', 'fs-sel');
    const ticks = mob ? [47.5, 49, 50, 51.5] : [47.5, 48, 49, 49.5, 49.8, 50, 50.2, 51, 51.5];
    ticks.forEach((f) => {
      svg.append('line').attr('x1', x(f)).attr('x2', x(f)).attr('y1', yb + bh + 3).attr('y2', yb + bh + 8).attr('stroke', C.mute).attr('opacity', .7);
      svg.append('text').attr('class', 'fs-l').attr('x', x(f)).attr('y', yb + bh + 22).attr('text-anchor', 'middle').text(nf(f, f % 1 ? (f * 10 % 1 ? 2 : 1) : 0));
    });
    svg.append('text').attr('class', 'fs-l').attr('x', m.l).attr('y', yb + bh + 40).text('← zu wenig Strom');
    svg.append('text').attr('class', 'fs-l').attr('x', W - m.r).attr('y', yb + bh + 40).attr('text-anchor', 'end').text('zu viel Strom →');
    const now = svg.append('g').attr('id', 'fs-now');
    now.append('line').attr('y1', yb - 8).attr('y2', yb + bh + 2).attr('stroke', C.fg).attr('stroke-width', 2);
    now.append('text').attr('class', 'fs-n').attr('y', yb - 14).attr('text-anchor', 'middle');
    FS.x = x; FS.g = g; FS.yb = yb; FS.bh = bh; FS.W = W;
    fsMark(); const r = S.freq.rows; if (r.length) fsNow(r[r.length - 1].hz);
    fluss(box, { weich: 6, weite: 16, mass: 46, zug: [.05, .1] });
  }
  const FS = {};
  function fsMark() {
    if (!FS.g) return; const s = FST[fsSel], x = FS.x; FS.g.selectAll('*').remove();
    const x0 = x(s.a), x1 = Math.max(x(s.b), x0 + 4);
    FS.g.append('rect').attr('x', x0 - 3).attr('y', FS.yb - 4).attr('width', x1 - x0 + 6).attr('height', FS.bh + 8).attr('rx', (FS.bh + 8) / 2).attr('fill', 'none').attr('stroke', C.fg).attr('stroke-width', 1.5).attr('opacity', .9);
    $$('#fs-grid .fs-st').forEach((b, i) => b.classList.toggle('on', i === fsSel));
  }
  function fsNow(hz) {
    if (!FS.x) return; const n = document.getElementById('fs-now'); if (!n) return; const px = FS.x(hz);
    n.setAttribute('transform', `translate(${px},0)`);
    const t = n.querySelector('text'); t.textContent = 'jetzt ' + nf(hz, 3) + ' Hz';
    t.setAttribute('text-anchor', px < 70 ? 'start' : px > FS.W - 70 ? 'end' : 'middle');
  }
  function drawFreqSvg(rs, last, box) {
    stopCanvas();
    if (!window.d3) return;
    if (rs.length < 3) { box.replaceChildren(); return; }
    const H = box.clientWidth < 500 ? 190 : 240, m = { t: 14, r: 10, b: 24, l: 50 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleLinear().domain(d3.extent(rs, (d) => d.t)).range([m.l, W - m.r]);
    const ext = Math.max(0.05, d3.max(rs, (d) => Math.abs(d.hz - 50)) * 1.3);
    const y = d3.scaleLinear().domain([50 - ext, 50 + ext]).range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => nf(v, 2));
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(50)).attr('y2', y(50)).attr('stroke', C.line2).attr('stroke-dasharray', '3 3');
    const gid = 'fg' + Math.random().toString(36).slice(2, 7); const lg = svg.append('defs').append('linearGradient').attr('id', gid).attr('gradientUnits', 'userSpaceOnUse').attr('x1', 0).attr('x2', 0).attr('y1', y(50 + ext)).attr('y2', y(50 - ext));
    d3.range(0, 1.001, .1).forEach((o) => lg.append('stop').attr('offset', o).attr('stop-color', wertHz(50 + ext * (1 - 2 * o))));
    const ln = d3.line().x((d) => x(d.t)).y((d) => y(d.hz)).curve(d3.curveMonotoneX);
    svg.append('path').datum(rs).attr('fill', `url(#${gid})`).attr('opacity', .2).attr('d', d3.area().x((d) => x(d.t)).y0(y(50)).y1((d) => y(d.hz)).curve(d3.curveMonotoneX));
    svg.append('path').datum(rs).attr('fill', 'none').attr('stroke', `url(#${gid})`).attr('stroke-width', 7).attr('opacity', .2).attr('d', ln);
    svg.append('path').datum(rs).attr('fill', 'none').attr('stroke', `url(#${gid})`).attr('stroke-width', 2.2).attr('d', ln);
    svg.append('circle').attr('cx', x(last.t)).attr('cy', y(last.hz)).attr('r', 4.5).attr('fill', wertHz(last.hz));
    svg.append('text').attr('x', m.l).attr('y', H - 4).text(hhmm(rs[0].t));
    svg.append('text').attr('x', W - m.r).attr('y', H - 4).attr('text-anchor', 'end').text(hhmm(last.t));
  }

  /* Live-Graph: Canvas, läuft mit 60 fps nach links, neue Sekundenwerte kommen rechts dazu. */
  const fc = { raf: 0, cv: null, ext: 0.06, tShow: null, pt: 0, gaps: [], D: null, txt: 0 };
  function stopCanvas() { if (fc.raf) cancelAnimationFrame(fc.raf); fc.raf = 0; if (fc.cv) { fc.cv.remove(); fc.cv = null; } }
  function freqCanvas(box) {
    if (fc.cv && fc.cv.isConnected) { if (!MOTION) paintFreq(); return; }
    box.replaceChildren(); const cv = document.createElement('canvas'); cv.className = 'f-canvas'; box.append(cv); fc.cv = cv;
    const tick = () => { if (fc.off) { fc.raf = 0; return; } paintFreq(); fc.raf = MOTION ? requestAnimationFrame(tick) : 0; };
    fc.tick = tick; tick();
    /* außerhalb des Bildes nicht zeichnen */
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { fc.off = !e.isIntersecting; if (!fc.off && !fc.raf && fc.cv && MOTION) fc.tick(); }).observe(box);
    /* Die Zahl in Leiste und Laufband läuft dabei im Sekundentakt weiter, mit demselben Versatz wie der Graph */
    setInterval(() => { if ((MOTION && !fc.off) || document.hidden || !S.freq.live) return; const z = Date.now() / 1000 - (fc.D || 60); const r = S.freq.rows.filter((x) => x.t <= z).pop(); if (r) freqText(r.hz, r.t); }, 1000);
  }
  function paintFreq() {
    const cv = fc.cv; if (!cv) return; const box = cv.parentNode;
    /* ohne Animationen rückt der Graph nur alle 30 Sekunden nach, die Zahl bleibt live */
    if (!MOTION && fc.key === (box.clientWidth || 300) + '|' + HELL() && performance.now() - fc.ruhig < 3e4) return;
    const W = box.clientWidth || 300, H = box.clientWidth < 500 ? 190 : 240, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const rs = S.freq.rows; if (rs.length < 2) return;
    if (!MOTION) { fc.ruhig = performance.now(); fc.key = W + '|' + HELL(); }
    const lastT = rs[rs.length - 1].t;
    // Anzeige-Uhr gleitet zum neuesten Wert (nie rückwärts); kommen Werte im Paket, scrollt der Graph weich nach.
    const pn = performance.now(), dt = fc.pt ? Math.min(0.25, (pn - fc.pt) / 1000) : 1; fc.pt = pn;
    /* Wiedergabe mit festem Versatz: die Zeit läuft gleichmäßig weiter (1 s pro s),
       um so viel verzögert, dass bis zum nächsten Paket der Quelle immer Werte da sind. */
    const nowS = Date.now() / 1000;
    const wantD = Math.max(8, Math.min(600, Math.max(...(fc.gaps.length ? fc.gaps : [nowS - lastT + 75])) + 4));
    if (fc.D == null) fc.D = wantD; fc.D += (wantD - fc.D) * (MOTION ? Math.min(1, dt * .15) : 1);
    let tNow = Math.min(nowS - fc.D, lastT);
    if (fc.tShow != null && tNow < fc.tShow && fc.tShow - tNow < 30) tNow = fc.tShow; // nie rückwärts
    fc.tShow = tNow;
    const m = { t: 14, r: 10, b: 24, l: 50 }, t0 = tNow - FREQ_WIN;
    const vis = rs.filter((r) => r.t >= t0 - 2 && r.t <= tNow);
    const nx = rs.find((r) => r.t > tNow); const pv = vis[vis.length - 1];
    if (pv && nx && nx.t - pv.t < 10) vis.push({ t: tNow, hz: pv.hz + (nx.hz - pv.hz) * (tNow - pv.t) / (nx.t - pv.t) });
    if (vis.length < 2) return;
    if (pn - fc.txt > 250) { fc.txt = pn; const hd = vis[vis.length - 1]; freqText(hd.hz, hd.t); }
    /* Skala immer symmetrisch um 50 Hz; sie passt sich weich an die größte Abweichung an */
    const want = Math.max(0.05, ...vis.map((r) => Math.abs(r.hz - 50))) * 1.3; fc.ext += (want - fc.ext) * (MOTION ? 0.04 : 1); const ext = fc.ext;
    const X = (t) => m.l + (t - t0) / FREQ_WIN * (W - m.l - m.r), Y = (hz) => m.t + (1 - (hz - 50 + ext) / (2 * ext)) * (H - m.t - m.b);
    const y0 = Y(50);
    // Raster und Beschriftung links wie beim Börsenpreis
    g.font = '400 10.5px Geist, system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'right';
    const stp = ext > .16 ? .1 : ext > .08 ? .05 : .02;
    for (let k = -Math.floor(ext / stp); k <= Math.floor(ext / stp); k++) {
      const v = 50 + k * stp, yy = Y(v); if (k === 0) continue;
      g.fillStyle = C.line; g.fillRect(m.l, Math.round(yy), W - m.l - m.r, 1);
      g.fillStyle = C.faint; g.fillText(nf(v, 2), m.l - 8, yy);
    }
    g.strokeStyle = C.line2; g.setLineDash([3, 3]); g.lineWidth = 1; g.beginPath(); g.moveTo(m.l, y0); g.lineTo(W - m.r, y0); g.stroke(); g.setLineDash([]);
    g.fillStyle = C.mute; g.fillText('50,00', m.l - 8, y0);
    // Zeitachse
    g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    const step = W - m.l - m.r < 520 ? 60 : 30;
    for (let t = Math.ceil(t0 / step) * step; t <= tNow; t += step) { const x = X(t); if (x < m.l + 30 || x > W - m.r - 30) continue; g.fillStyle = C.faint; g.fillText(hhmmss(t), x, H - 6); }
    // Farbverlauf: an der Mittellinie grün, je weiter weg, desto röter
    const top = Y(50 + ext), bot = Y(50 - ext);
    const grad = g.createLinearGradient(0, top, 0, bot);
    for (let o = 0; o <= 10; o++) grad.addColorStop(o / 10, wertHz(50 + ext * (1 - o / 5)));
    const trace = () => { g.beginPath(); g.moveTo(X(vis[0].t), Y(vis[0].hz)); for (let i = 1; i < vis.length - 1; i++) { const a = vis[i], b = vis[i + 1]; g.quadraticCurveTo(X(a.t), Y(a.hz), (X(a.t) + X(b.t)) / 2, (Y(a.hz) + Y(b.hz)) / 2); } const l = vis[vis.length - 1]; g.lineTo(X(l.t), Y(l.hz)); };
    g.save(); g.beginPath(); g.rect(m.l, 0, W - m.l - m.r, H); g.clip();
    const lr = vis[vis.length - 1];
    // Fläche zwischen Kurve und 50-Hz-Linie
    trace(); g.lineTo(X(lr.t), y0); g.lineTo(X(vis[0].t), y0); g.closePath(); g.globalAlpha = .2; g.fillStyle = grad; g.fill();
    // Schein und Linie
    trace(); g.globalAlpha = .2; g.strokeStyle = grad; g.lineWidth = 7; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
    trace(); g.globalAlpha = 1; g.lineWidth = 2.2; g.stroke(); g.restore();
    // Punkt mit Puls am neuesten Wert
    const px = X(lr.t), py = Y(lr.hz), ph = (performance.now() % 1000) / 1000; const hc = wertHz(lr.hz);
    if (MOTION) { g.beginPath(); g.arc(px, py, 4 + ph * 10, 0, 7); g.fillStyle = hc; g.globalAlpha = .35 * (1 - ph); g.fill(); g.globalAlpha = 1; }
    g.beginPath(); g.arc(px, py, 4.5, 0, 7); g.fillStyle = hc; g.fill(); g.lineWidth = 2; g.strokeStyle = PL(.9); g.stroke();
  }

  /* ---------------- Text & Kacheln ---------------- */
  function countUp(node, to, dec, key) {
    if (!first('count-' + key)) { node.textContent = nf(to, dec); return; }
    const t0 = performance.now(), dur = 1100;
    const step = (t) => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4); node.textContent = nf(to * e, dec); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  const decOf = (v) => (Math.abs(v) >= 1000 ? 0 : Number.isInteger(+v) ? 0 : (String(v).split('.')[1] || '').length > 1 && Math.abs(v) < 100 ? 2 : 1);
  const PRICE = new Set(['boerse', 'ttf']);
  function conv(r) { if (S.ct && PRICE.has(r.id)) return [+r.wert / 10, 'ct/kWh', 2]; return [+r.wert, r.einheit, undefined]; }

  /* Farbe, in der eine Zahlenkachel glüht: Anteil oder Preis nach Höhe, sonst nach der letzten Veränderung; null = keine Bewertung */
  const glutVon = (r) => {
    const v = +r.wert, x = /([+−-])([\d,]+) %/.exec(r.kontext || ''), g = RICHT[r.id];
    if (r.einheit === '%' && (g > 0 || /Ökostrom/.test(r.label))) return schein(v / 90);
    if (r.id === 'boerse') return schein(preisLage()(v));
    return g && x ? schein(.5 + g * (x[1] === '+' ? 1 : -1) * +x[2].replace(',', '.') / 30) : null;
  };
  function tile(card, r, { info = true } = {}) {
    card.replaceChildren(); card.style.setProperty('--glut', glutVon(r) || FARBLOS.v);
    const lab = el('div', 'lab'); lab.append(el('span', null, r.label));
    if (info && INFO[r.id]) { const b = el('button', 'info', 'i'); b.type = 'button'; b.setAttribute('aria-label', `Erklärung: ${r.label}`); b.addEventListener('click', (ev) => { ev.stopPropagation(); openInfo(r.id); }); lab.append(b); card.classList.add('clickable'); card.onclick = (ev) => { if (!ev.target.closest('a')) openInfo(r.id); }; }
    card.append(lab);
    const [cv, cu, cd] = conv(r); const dec = Math.min(2, cd ?? (Math.abs(cv) >= 1000 ? 0 : decOf(cv)));
    const val = el('div', 'val'); const num = el('span', null, nf(cv, dec)); val.append(num, el('span', 'unit', cu)); card.append(val);
    if (r.id === 'ee_jahr' || r.id === 'welt_ee' || r.id === 'gas_eu') { const b = el('div', 'bar1'); const i = el('i'); b.append(i); card.append(b); requestAnimationFrame(() => { i.style.width = Math.min(100, +r.wert) + '%'; }); }
    card.append(kontext('div', 'ctx', r));
    card.append(srcNode(r, 'src'));
  }

  /* „Tagesveränderung +0,04 Pp.“ kürzer, damit es am Handy in eine Zeile passt */
  /* Kontext einer Kennzahl. RICHT: 1 = mehr ist günstig, -1 = weniger ist günstig. Fehlt der Eintrag oder steht keine Veränderung im Text, gilt die Bewertung der Zahl. */
  const RICHT = { ee_jahr: 1, ee_heute: 1, gas_de: 1, gas_eu: 1, welt_ee: 1, welt_solar: 1, speicher: 1, boerse: -1, ttf: -1, brent: -1, co2: -1, strom_hh: -1, gas_hh: -1, brutto: -1, gasverbrauch: -1, thg: -1 };
  const kontext = (tag, cls, r, text = r.kontext || '') => { const n = el(tag, cls), t = fest(text), a = DASH.abw(t, RICHT[r.id]); if (RICHT[r.id] && a.children.length) n.append(a); else { n.classList.add('t-' + (r.bewertung || 'neutral')); n.textContent = t; } return n; };
  const vortag = (s) => (s || '').replace(/^Tagesveränderung (.+)$/, '$1 zum Vortag');

  /* Punkt und Zeit neben dem Titel: live, sobald wenigstens eine Quelle frische Werte liefert */
  function drawStand() {
    const up = S.meta && S.meta.updated ? new Date(S.meta.updated) : null, live = !!(S.live.mix || S.live.preis || S.freq.frisch);
    livePunkt($('#stand-dot'), live || (S.geprueft ? false : null));
    $('#stand').replaceChildren(live ? 'Live · ' : 'Stand · ', el('b', null, fmtDT.format(live ? new Date() : (up || new Date()))));
  }
  /* Hinweis unter der Grafik, wenn ein Netzbetreiber nichts gemeldet hat: wer, was, seit wann */
  function mixHinweis() {
    const G = S.mix.geschaetzt || {}, KURZ = { Load: 'Last', 'Wind onshore': 'Wind', 'Wind offshore': 'Wind', Solar: 'Solar' }, t0 = dayStartBerlin(berlinDay());
    const satz = Object.entries(G).map(([z, g]) => {
      const ab = g.Biomass && Math.min(g.Biomass, g.Load || Infinity); if (ab) return `${z} seit ${ab <= t0 ? 'gestern' : hhmm(ab) + ' Uhr'}`;
      const n = [...new Set(Object.keys(g).map((x) => KURZ[x]).filter(Boolean))]; return n.length ? `${z} bei ${n.join(' und ')}` : '';
    }).filter(Boolean);
    return satz.length ? `Bei SMARD fehlen Messwerte: ${satz.join(', ')}. Dort rechnet die Grafik bei Last, Wind und Solar mit der Prognose vom Vortag, sonst mit dem letzten gemeldeten Wert.` : '';
  }
  function drawText() {
    $$('[data-k]').forEach((e, ix) => {
      const r = kRow(e.dataset.k); if (!r) { e.textContent = '–'; return; }
      const [val, , d2] = conv(r);
      const dec = d2 ?? (Math.abs(val) >= 100 ? (Math.abs(val) >= 1000 ? 0 : 1) : decOf(val));
      if (e.hasAttribute('data-count')) countUp(e, val, dec, 'k' + ix + (S.ct ? 'ct' : '')); else e.textContent = nf(val, dec);
    });
    $$('[data-punit]').forEach((e) => { e.textContent = S.ct ? 'ct/kWh' : '€/MWh'; });
    $$('[data-tile]').forEach((card) => { const r = kRow(card.dataset.tile); card.hidden = !r; if (r) tile(card, r); });
    if (S.vb) $$('[data-fakt]').forEach((card) => { const r = (S.vb.fakten || []).find((f) => f.id === card.dataset.fakt); card.hidden = !r; if (r) { tile(card, r, { info: false }); addIcon(card, r.id); } });
    if (S.ee30 && S.ee30.length) {
      const v = S.ee30.map((r) => +r.anteil); const mm = v.reduce((a, b) => a + b, 0) / v.length; const lo = S.ee30[v.indexOf(Math.min(...v))];
      $('#ee30-mittel').textContent = nf(mm, 1);
      $('#ee30-ctx').textContent = `Spanne ${nf(Math.min(...v), 1)} % (${lo.datum.slice(8, 10)}.${lo.datum.slice(5, 7)}.) bis ${nf(Math.max(...v), 1)} %`;
    }
    const z = S.welt.find((r) => r.kennzahl === 'Zuwachs Nachfrage'); $('#welt-zuwachs').textContent = z ? nf(+z.wert, 0) : '–';
    const ws = kRow('welt_solar'); if (ws) $('#welt-solar').replaceChildren(DASH.abw(fest(`Solarstrom weltweit: ${nf(+ws.wert, 0)} TWh ${(ws.kontext.match(/\(\+\d+ %\)/) || [''])[0]}`), 1));
    if (S.mix) $('#mix-zeitraum').textContent = (S.mix.zeitraum || 'heute') + (mixHinweis() ? ', teils geschätzt' : '');
    /* ohne Live-Abruf: beim Strommix die letzte Viertelstunde, beim Preis nichts, denn die Preise für heute stehen seit gestern fest */
    const mixTag = S.mix && S.mix.stand ? berlinDay(new Date(S.mix.stand)) : null, mixEnde = S.mix && S.mix.series && S.mix.series.length ? S.mix.series[S.mix.series.length - 1].t : null;
    const mixG = S.mix ? mixHinweis() : ''; let mixN = $('#mix-schaetz'); if (!mixN) { mixN = el('p', 'note'); mixN.id = 'mix-schaetz'; $('#stack-legend').after(mixN); } mixN.hidden = !mixG; mixN.textContent = mixG;
    liveMarke($('#live-mix'), S.live.mix ? 'Live' : S.geprueft && mixEnde ? `Stand ${mixTag && mixTag !== berlinDay() ? tagMonat(mixTag) + ' ' : ''}${mixEnde}` : '', !!S.live.mix);
    liveMarke($('#live-preis'), S.live.preis ? 'Live' : '', !!S.live.preis);
    /* Preise eines früheren Tages nie als heutige ausgeben */
    const pAlt = S.preis && S.preis.datum && S.preis.datum !== berlinDay() ? 'vom ' + tagMonat(S.preis.datum) : '';
    if (pAlt) liveMarke($('#live-preis'), pAlt, false);
    const gasOk = S.meta && S.meta.sources && S.meta.sources.agsi && S.meta.sources.agsi.ok; $('#live-gas').textContent = ''; $('#live-gas').classList.toggle('on', !!gasOk);
    drawStand();
    const ser = S.mix && S.mix.series; const lr = ser && ser.length ? ser[ser.length - 1] : null;
    const sumBy = (f) => S.mix ? S.mix.rows.filter(f).reduce((a, r) => a + +r.gw, 0) : null;
    $('#m-wind').textContent = lr ? nf(lr.wind, 1) + ' GW' : (S.mix ? nf(sumBy((r) => /Wind/.test(r.quelle)), 1) + ' GW' : '–');
    $('#m-solar').textContent = lr ? nf(lr.solar, 1) + ' GW' : (S.mix ? nf(sumBy((r) => r.quelle === 'Solar'), 1) + ' GW' : '–');
    $('#m-last').textContent = lr && lr.last != null ? nf(lr.last, 1) + ' GW' : '–';
    $('#m-ee').textContent = lr && lr.last ? nf((lr.wind + lr.solar + lr.bio) / lr.last * 100, 0) + ' %' : '–';
    /* unter jeder Zahl, wie viel davon geschätzt ist; nichts, wenn alles gemessen ist */
    const lg = (lr && lr.g) || {}, davon = (k) => (lg[k] >= .05 ? `davon ${nf(lg[k], 1)} GW geschätzt` : '');
    [['wind', davon('wind')], ['solar', davon('solar')], ['last', davon('last')], ['ee', ['wind', 'solar', 'bio', 'last'].some(davon) ? 'teils geschätzt' : '']].forEach(([k, txt]) => {
      const b = $('#m-' + k); let e = b.nextElementSibling; if (!e) { if (!txt) return; b.after(e = el('em')); } e.textContent = txt; e.hidden = !txt;
    });
    if (S.preis && S.preis.rows.length) { const f = S.ct ? .1 : 1; const ps = S.preis.rows.map((r) => +r.preis * f); $('#p-min').textContent = nf(Math.min(...ps), S.ct ? 1 : 0); $('#p-max').textContent = nf(Math.max(...ps), S.ct ? 1 : 0); }
    if (S.vb) {
      const vb = S.vb;
      $('#v-strom-sub').textContent = `${nf(vb.strom_sektoren.summe, 1)} TWh Nettostromverbrauch 2025 · ${vb.strom_sektoren.quelle}`;
      $('#v-eev-sub').textContent = `${nf(vb.endenergie_sektoren.summe_pj, 0)} PJ (≈ ${nf(vb.endenergie_sektoren.summe_pj / 3.6, 0)} TWh) Endenergie 2024 · ${vb.endenergie_sektoren.quelle}`;
      $('#v-heiz-sub').textContent = `Anteil an ${nf(vb.heizung.wohnungen_mio, 1)} Mio. Wohnungen · ${vb.heizung.quelle}`;
      drawSpSub();
      if (vb.gas_import) $('#v-gas-sub').textContent = `Anteil an den Importen · ${vb.gas_import.kontext}`;
      if (vb.thg) $('#v-thg-sub').replaceChildren(DASH.abw(`${nf(vb.thg.summe, 1)} Mt CO₂-Äquivalente, ${vb.thg.kontext}`, -1));
      $('#v-pev-sub').textContent = `${nf(vb.primaer.summe_pj, 0)} PJ im Jahr 2025 · ${vb.primaer.quelle}`;
    }
    drawSources();
  }

  /* Erklärungen für das Info-Fenster */
  const INFO = {
    frequenz: ['Strom', 'Netz', 'Die Frequenz des Wechselstroms im europäischen Verbundnetz. Sie liegt bei 50 Hz, wenn Erzeugung und Verbrauch genau gleich groß sind.', 'Wird mehr verbraucht als erzeugt, sinkt sie, bei Überschuss steigt sie. Ab ±10 mHz greift automatisch Regelleistung, bei <b>±200 mHz</b> ist sie voll im Einsatz. Typisch sind Sprünge zur vollen Stunde, wenn Kraftwerke und Handel umschalten.'],
    ee_jahr: ['Zukunft', 'Ausbau', 'Wie viel des gesamten Stromverbrauchs eines Jahres aus Wind, Sonne, Biomasse und Wasser kam.', 'Das gesetzliche Ziel liegt bei <b>80 % bis 2030</b>. Dafür muss der Anteil jedes Jahr um gut 5 Prozentpunkte wachsen, deutlich schneller als bisher.'],
    ee_heute: ['Strom', 'Heute', 'Anteil des heutigen Stromverbrauchs, den Erneuerbare bisher gedeckt haben (Tagesmittel bis zum letzten Messwert).', 'Der Wert hängt vor allem am Wetter: Viel Wind treibt ihn über 70 %, in einer Dunkelflaute fällt er unter 20 %.'],
    boerse: ['Märkte', 'Strom', 'Mittlerer Großhandelspreis für Strom, der heute geliefert wird, über alle Viertelstunden des Tages (Day-Ahead-Auktion).', 'Haushalte zahlen deutlich mehr, weil Netzentgelte, Steuern und Abgaben dazukommen. <b>100 €/MWh entsprechen 10 ct/kWh</b>.'],
    strom_hh: ['Verbrauch', 'Haushalte', 'Durchschnittlicher Strompreis für private Haushalte inklusive Steuern, Abgaben und Netzentgelten.', 'Destatis veröffentlicht den Wert halbjährlich. Er reagiert verzögert auf den Börsenpreis, weil Versorger langfristig einkaufen.'],
    gas_hh: ['Verbrauch', 'Haushalte', 'Durchschnittlicher Gaspreis für private Haushalte inklusive Steuern und Abgaben.', 'Darin steckt auch der nationale CO₂-Preis auf Heizgas.'],
    gas_de: ['Märkte', 'Gas', 'Füllstand aller deutschen Gasspeicher in Prozent ihrer Kapazität.', 'Speicher sind der Puffer für kalte Wochen. Ein niedriger Stand im Dezember bedeutet weniger Reserve bis zum Frühjahr und meist höhere Preise.'],
    gas_eu: ['Märkte', 'Gas', 'Füllstand aller Gasspeicher in der EU.', 'Europa ist über Pipelines verbunden: Knappheit in einem Land wirkt auf die Preise im ganzen Binnenmarkt.'],
    ttf: ['Märkte', 'Gas', 'Preis für Erdgas am niederländischen Handelspunkt TTF, dem wichtigsten in Europa (Terminkontrakt für den nächsten Monat).', 'Gaskraftwerke setzen oft den Strompreis. Steigt TTF, steigt meist auch der Börsenstrompreis.'],
    co2: ['Märkte', 'Klima', 'Preis eines Zertifikats im EU-Emissionshandel, das zum Ausstoß einer Tonne CO₂ berechtigt.', 'Ein hoher CO₂-Preis macht Kohlestrom teurer als Gasstrom und Ökostrom wettbewerbsfähiger.'],
    brent: ['Märkte', 'Öl', 'Preis für ein Barrel (159 Liter) der Nordsee-Ölsorte Brent, Referenz für den Weltmarkt.', 'Er bestimmt Heizöl-, Diesel- und Benzinpreise und reagiert stark auf Konflikte und OPEC-Entscheidungen.'],
    prim: ['Welt', 'Energie', 'Die gesamte Energie, die eine Region einsetzt: für Strom, Wärme, Verkehr und Industrie.', 'Wie hoch der fossile Anteil ist, hängt von der Rechenmethode ab. Hier zählt eine Kilowattstunde aus Wind, Sonne, Wasser oder Kernkraft rund <b>2,4-mal</b>, weil ein Kraftwerk mit Feuerung etwa so viel Brennstoff dafür bräuchte. Zählt man nur den Strom selbst, liegt der fossile Anteil höher.',
      () => { const w = S.wd && S.wd.primaer && S.wd.primaer.welt; if (!w) return null; const e = w[w.length - 1]; const t = e.slice(1, 6).reduce((a, b) => a + b, 0); return { id: 'prim', label: 'Fossiler Anteil am Energieverbrauch der Welt ' + e[0], wert: Math.round((e[1] + e[2] + e[3]) / t * 100), einheit: '%', quelle: 'Our World in Data', link: 'https://github.com/owid/energy-data' }; }],
    welt_ee: ['Welt', 'Strom', 'Anteil von Wind, Sonne, Wasser, Biomasse und Geothermie an der weltweiten Stromerzeugung 2025.', '2025 lagen Erneuerbare damit erstmals vor Kohle (33,0 %).'],
    welt_solar: ['Welt', 'Solar', 'Weltweit erzeugter Solarstrom 2025.', 'Solar wächst so schnell wie keine andere Quelle und deckte allein drei Viertel des zusätzlichen Strombedarfs.'],
  };
  function openInfo(id) {
    const inf = INFO[id]; const r = kRow(id) || (inf && inf[4] && inf[4]()); if (!r || !inf) return; const m = $('#modal');
    $('#modal-crumbs').replaceChildren(...[inf[0], inf[1]].map((t) => el('span', null, t)));
    $('#modal-title').textContent = r.label;
    const [cv, cu, cd] = conv(r); const dec = id === 'frequenz' ? 3 : cd ?? (Math.abs(cv) >= 1000 ? 0 : Math.min(2, decOf(cv)));
    $('#modal-v').replaceChildren(nf(cv, dec), el('small', null, cu));
    const body = $('#modal-body'); body.replaceChildren();
    const p1 = el('p', null, inf[2]); const p2 = el('p'); p2.innerHTML = inf[3]; // feste Texte aus diesem Skript
    body.append(p1, p2, kontext('p', '', r));
    $('#modal-src').replaceChildren(srcNode(r, 'src'));
    m.showModal();
  }
  function closeModal() {
    const m = $('#modal'); if (!m.open) return;
    if (!MOTION) { m.close(); return; }
    m.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(6px) scale(.98)' }], { duration: 160, easing: 'cubic-bezier(.4,0,1,1)' }).onfinish = () => m.close();
  }
  function srcNode(r, cls) {
    const src = el('div', cls); const u = safeUrl(r.link);
    if (u) { const a = el('a', null, r.quelle); a.href = u; a.target = '_blank'; a.rel = 'noopener'; src.append(a); } else src.textContent = r.quelle || '';
    return src;
  }

  function drawSources() {
    const ul = $('#srcs'); ul.replaceChildren();
    const L = [['Strommix & Preis live', S.live.mix && S.live.preis, S.live.mix ? new Date() : null], ['Netzfrequenz live', S.freq.live, S.freq.live ? new Date() : null]];
    /* Bei zwei Quellen (mit | getrennt) zählt die, die zuletzt geliefert hat */
    const names = { 'boerse-frankfurt/verzeichnis': 'Verzeichnis der Aktiensuche', 'smard/mix|energy-charts/public_power': 'Strommix (stündlich)', 'smard/price|energy-charts/price': 'Börsenpreis', 'energy-charts/ren_share_daily_avg|smard/ee30': 'Ökostrom 30 Tage', 'energy-charts/europa': 'Europa-Vergleich', agsi: 'Gasspeicher (GIE AGSI+)', 'yahoo/BZ=F': 'Brent', 'yahoo/TTF=F': 'TTF Gas', news: 'Nachrichten', wetter: 'Wetterkarte (DWD ICON)', 'yahoo/aktien': 'Aktienkurse' };
    const src = (S.meta && S.meta.sources) || {};
    Object.entries(names).forEach(([k, n]) => { const s = k.split('|').map((q) => src[q]).filter(Boolean).sort((x, y) => (y.ok - x.ok) || String(y.at || '').localeCompare(x.at || ''))[0]; L.push([n, s ? s.ok : null, s && (s.at || s.tried) ? new Date(s.at || s.tried) : null]); });
    L.forEach(([n, ok, at]) => { const li = el('li'); li.append(el('span', 'dot' + (ok ? ' on' : ok === false ? ' bad' : '')), el('span', null, n), el('span', 't', at ? fmtDT.format(at) : ok === false ? 'nicht erreichbar' : '–')); ul.append(li); });
    $('#build').textContent = S.meta && S.meta.updated ? 'Datenupdate ' + fmtDT.format(new Date(S.meta.updated)) + ' Uhr' : '';
  }

  /* ---------------- Verbrauch (HTML-Komponenten) ---------------- */
  /* Kurze Erklärung je Zeile, damit klar ist, was dahintersteckt */
  const DESC = {
    'Wärme (Raumwärme, Warmwasser, Prozesswärme)': 'Heizungen, Duschen, aber auch Hochöfen, Trockner und Dampf in der Industrie',
    'Mechanische Energie (Motoren, Fahrzeuge)': 'Autos, Lkw, Flugzeuge, Pumpen, Förderbänder und Maschinen',
    'Information und Kommunikation': 'Computer, Rechenzentren, Handys, Fernseher und Netze',
    'Beleuchtung': 'Lampen in Wohnungen, Büros, Hallen und auf Straßen',
    'Kälte': 'Kühlschränke, Klimaanlagen und Kühlhäuser',
    'Mineralöl': 'Benzin, Diesel, Kerosin, Heizöl und Rohstoff für die Chemie',
    'Erdgas': 'Heizungen, Industriewärme und Gaskraftwerke',
    'Erneuerbare': 'Wind, Sonne, Biomasse, Wasser und Umweltwärme',
    'Braunkohle': 'fast nur in Kraftwerken im Rheinland und in der Lausitz',
    'Steinkohle': 'Kraftwerke und Koks für die Stahlherstellung',
    'Sonstige': 'Müll, Stromhandel mit dem Ausland und Rest',
  };
  function drawShare(box) {
    const blk = S.vb && S.vb[box.dataset.share]; if (!blk) return; box.className = 'share'; box.replaceChildren();
    const tot = blk.rows.reduce((a, r) => a + r.wert, 0); const unit = box.dataset.unit; const sh = unit ? [0, .2, .4, .6, .8, 1].map(wert) : [0, .3, .5, .66, .82, 1].map(wert); let gi = 0;
    const carr = box.dataset.share === 'primaer'; const items = blk.rows.map((r) => ({ ...r, col: carr ? etOf(r.name, sh[gi++]) : r.ee ? ET.ee : sekOf(r.name) || sh[gi++] }));
    const bar = el('div', 'stack'); items.forEach((r, i) => { const s = el('i'); s.style.width = r.wert / tot * 100 + '%'; s.style.background = r.col; s.style.transitionDelay = i * 60 + 'ms'; s.title = r.name; bar.append(s); });
    const ul = el('ul', 'rows');
    items.forEach((r) => { const li = el('li'); const sw = el('span', 'sw'); sw.style.background = r.col; li.append(sw, el('span', 'n', r.name), el('span', 'a', box.hasAttribute('data-abs') ? nf(r.wert, 1) + ' TWh' : unit ? nf(r.wert, 2) + ' ' + unit : ''), el('span', 'p', nf(r.wert / tot * 100, 1) + ' %')); if (box.hasAttribute('data-desc') && DESC[r.name]) li.append(el('span', 'd', DESC[r.name])); ul.append(li); });
    box.append(bar, ul);
  }
  function drawBars(box) {
    const blk = S.vb && S.vb[box.dataset.bars]; if (!blk) return; box.replaceChildren();
    const max = +box.dataset.scale || Math.max(...blk.rows.map((r) => r.wert)), gr = Math.max(...blk.rows.map((r) => r.wert));
    /* Anteil der Erneuerbaren ist eine Bewertung (viel = grün), alles andere eine Menge (viel = heiß) */
    const farbe = (r) => (box.dataset.bars === 'ee_sektoren' ? wert(r.wert / 60) : r.ee ? ET.ee : (box.dataset.bars !== 'anwendung' && etOf(r.name)) || hitze(r.wert / gr));
    const ul = el('ul', 'hb');
    blk.rows.forEach((r, i) => {
      const li = el('li', r.ee ? 'ee' : (box.dataset.bars === 'ee_sektoren' && i === 0) || (box.dataset.bars === 'anwendung' && i === 0) ? 'hi' : '');
      const t = el('span', 't'); const b = el('i'); b.style.width = r.wert / max * 100 + '%'; b.style.background = farbe(r); b.style.transitionDelay = i * 60 + 'ms'; t.append(b);
      li.append(el('span', 'n', r.name), el('span', 'p', nf(r.wert, 1) + ' %')); if (box.hasAttribute('data-desc') && DESC[r.name]) li.append(el('span', 'd', DESC[r.name])); li.append(t); ul.append(li);
    });
    box.append(ul);
    if (box.dataset.bars === 'ee_sektoren') { const n = el('p', 'note', blk.quelle); box.append(n); } else box.append(el('p', 'note', blk.quelle));
  }

  /* Heatmaps */
  const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  function heatData(kind) {
    const src = kind === 'preis' ? S.hp : S.he; let rs = src ? rows(src).map((r) => ({ datum: r.datum, h: r.h.slice() })) : [];
    if (kind === 'preis' && S.preis && S.preis.datum && S.preis.rows.length) {
      const acc = {}; S.preis.rows.forEach((r) => { const h = +r.zeit.slice(0, 2); (acc[h] ||= []).push(+r.preis); });
      const h = Array.from({ length: 24 }, (_, i) => acc[i] ? acc[i].reduce((a, b) => a + b, 0) / acc[i].length : null);
      rs = rs.filter((r) => r.datum !== S.preis.datum); rs.push({ datum: S.preis.datum, h });
    }
    return rs.sort((a, b) => a.datum.localeCompare(b.datum)).slice(-14);
  }
  function drawHeat(box) {
    const kind = box.dataset.kind; const rs = heatData(kind); box.replaceChildren();
    if (!rs.length) { box.append(el('p', 'err', 'Die Heatmap erscheint nach dem nächsten stündlichen Update.')); return; }
    const f = kind === 'preis' && S.ct ? .1 : 1; const u = kind === 'preis' ? (S.ct ? 'ct/kWh' : '€/MWh') : '%';
    const all = rs.flatMap((r) => r.h).filter((v) => v != null); const [pl, ph] = pctl(all); const lo = kind === 'ee' ? 0 : pl, hi = kind === 'ee' ? 100 : ph;
    const scale = (v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo || 1)));
    const farbe = (v) => wert(kind === 'preis' ? 1 - scale(v) : scale(v));
    // Kennzahlen über der Karte
    const sum = el('div', 'heat-sum'); const flat = []; rs.forEach((r) => r.h.forEach((v, h) => { if (v != null) flat.push({ v, h, d: r.datum }); }));
    const mn = flat.reduce((a, b) => b.v < a.v ? b : a), mx = flat.reduce((a, b) => b.v > a.v ? b : a);
    const byH = Array.from({ length: 24 }, (_, h) => { const xs = flat.filter((r) => r.h === h).map((r) => r.v); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; });
    const best = kind === 'preis' ? byH.indexOf(Math.min(...byH.filter((v) => v != null))) : byH.indexOf(Math.max(...byH.filter((v) => v != null)));
    const dfmt = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
    const add = (l, v) => { const s2 = el('span', null, l + ' '); s2.append(el('b', null, v)); sum.append(s2); };
    if (kind === 'preis') { add('Tiefstwert', `${nf(mn.v * f, S.ct ? 1 : 0)} ${u} (${dfmt(mn.d)}, ${mn.h} Uhr)`); add('Höchstwert', `${nf(mx.v * f, S.ct ? 1 : 0)} ${u} (${dfmt(mx.d)}, ${mx.h} Uhr)`); add('Im Schnitt am günstigsten', `${best}–${best + 1} Uhr`); }
    else { add('Bester Wert', `${nf(mx.v, 0)} % (${dfmt(mx.d)}, ${mx.h} Uhr)`); add('Schlechtester', `${nf(mn.v, 0)} % (${dfmt(mn.d)}, ${mn.h} Uhr)`); add('Im Schnitt am grünsten', `${best}–${best + 1} Uhr`); }
    box.append(sum);
    const g = el('div', 'heat-g'); const today = berlinDay(); const t = tip(box);
    const nowH = +new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', hour12: false }).format(new Date());
    rs.forEach((r, ri) => {
      const wd = WD[new Date(r.datum + 'T12:00:00Z').getUTCDay()];
      const dl = el('div', 'd' + (r.datum === today ? ' today' : '')); if (r.datum === today) dl.textContent = 'heute'; else dl.append(el('span', 'wd', wd + ' '), dfmt(r.datum)); g.append(dl);
      r.h.forEach((v, h) => {
        const c = el('div', 'cell' + (v == null ? ' na' : '')); if (v != null) c.style.background = farbe(v);
        if (r.datum === today && h === nowH) c.style.outlineColor = C.fg;
        c.style.transitionDelay = MOTION ? Math.min(600, (ri * 24 + h) * 2) + 'ms' : '0ms';
        c.addEventListener('pointerenter', () => { const bx = c.getBoundingClientRect(), pb = box.getBoundingClientRect(); showTip(box, t, [[`${wd} ${dfmt(r.datum)}, ${String(h).padStart(2, '0')}–${String(h + 1).padStart(2, '0')} Uhr`], [v == null ? 'keine Daten' : `${nf(v * f, kind === 'preis' ? (S.ct ? 1 : 0) : 0)} ${u}`]], bx.left - pb.left, bx.top - pb.top - 26); });
        ['pointerleave', 'mouseleave'].forEach((e) => c.addEventListener(e, () => { t.style.opacity = 0; }));
        g.append(c);
      });
    });
    g.append(el('div', 'x', ''));
    for (let h = 0; h < 24; h++) g.append(el('div', 'x', h % 3 === 0 ? String(h).padStart(2, '0') : ''));
    const leg = el('div', 'heat-leg'); leg.append(el('span', null, kind === 'preis' ? `${nf(lo * f, 0)} ${u}` : '0 %'), el('span', kind === 'preis' ? 'bar um' : 'bar'), el('span', null, kind === 'preis' ? `${nf(hi * f, 0)} ${u}` : '100 %'));
    box.append(g, leg);
    /* fließendes Wärmebild über den Kacheln (waermebild.js); die Kacheln bleiben für Zeiger und Info-Fenster */
    if (window.WAERMEBILD) WAERMEBILD(kind, g, rs.map((r) => Array.from({ length: 24 }, (_, h) => (r.h[h] == null ? null : kind === 'preis' ? 1 - scale(r.h[h]) : scale(r.h[h])))), WERTE, MOTION);
    if (window.FLUSS) FLUSS.anKarte(box);
    const tg = $(kind === 'preis' ? '#hp-tag' : '#he-tag'); tg.dataset.n = `${rs.length} Tage`; if (kind === 'ee') tg.textContent = tg.dataset.n;
  }
  /* ---------------- Diagramm-Helfer ---------------- */
  /* Zeitleiste Recht & Regeln */
  const ZL = [
    ['2026-01-01', 'Jan. 2026', 'Netzentgelt-Zuschuss, Gasspeicherumlage weg', 'b'],
    ['2026-01-26', 'Jan. 2026', 'EU beschließt Ausstieg aus russischem Gas', 'e'],
    ['2026-01-27', 'Jan. 2026', 'USA verlassen das Pariser Abkommen', 'i'],
    ['2026-02-10', 'Feb. 2026', 'EU-Parlament: −90 % bis 2040', 'e'],
    ['2026-07-29', 'Juli 2026', 'Neues Heizungsgesetz (GModG) gilt', 'b'],
    ['2026-11-20', 'Nov. 2026', 'Weltklimakonferenz ohne Ergebnis', 'i'],
    ['2026-12-14', 'Dez. 2026', 'G20 ohne ein Wort zum Klima', 'i'],
    ['2027-01-01', 'Jan. 2027', 'EEG 2027 und Netzpaket, kein russisches LNG', 'b'],
    ['2027-10-01', 'Herbst 2027', 'Kein russisches Pipelinegas mehr', 'e'],
    ['2028-01-01', '2028', 'EU-Emissionshandel für Heizen und Tanken', 'e'],
    ['2029-01-01', '2029', 'Bio-Treppe: 10 % für neue Öl- und Gasheizungen', 'b'],
    ['2031-01-01', '2031', 'Neue Gaskraftwerke sollen laufen', 'b'],
    ['2040-01-01', '2040', 'EU: 90 % weniger Treibhausgase', 'e'],
    ['2045-01-01', '2045', 'Deutschland klimaneutral', 'b'],
  ];
  function drawZL() {
    const box = $('#zl'); if (!box || box.childElementCount) return;
    /* Breit: Einträge abwechselnd über und unter der Linie, jeder zwei Spalten breit, damit sich nichts überlappt */
    const now = new Date().toISOString().slice(0, 10); let past = true, col = 1;
    box.append(el('div', 'zl-line'));
    ZL.forEach(([d, w, t, lv], i) => {
      if (past && d > now) { past = false; const h = el('div', 'zl-now', 'heute'); h.style.gridColumn = String(col++); box.append(h); }
      const up = i % 2 === 0;
      const it = el('div', 'zl-i ' + (d <= now ? 'done ' : '') + 'lv-' + lv + (up ? ' up' : ' dn')); it.style.setProperty('--d', i * 40 + 'ms');
      it.style.gridColumn = col++ + ' / span 2'; it.style.gridRow = up ? '1 / 3' : '2 / 4';
      it.append(el('i', 'zl-dot'), el('span', 'zl-w', w), el('span', 'zl-t', t)); box.append(it);
    });
    const lg = el('div', 'legend zl-lg'); [['var(--lv-b)', 'Bund'], ['var(--lv-e)', 'EU'], ['var(--lv-i)', 'International']].forEach(([c, n]) => { const sp = el('span'); const i = el('i'); i.style.background = c; sp.append(i, n); lg.append(sp); }); box.after(lg);
  }
  /* Auswahl mit Maus, Pfeiltasten und Knöpfen: für dichte Grafiken, in denen einzelne Elemente schwer zu treffen sind */
  function picker(box, after, n, onSel, what) {
    let bar = after.nextElementSibling && after.nextElementSibling.classList.contains('pick') ? after.nextElementSibling : null;
    if (!bar) { bar = el('div', 'pick'); after.after(bar); }
    bar.replaceChildren();
    const prev = el('button', 'pk-b', '‹'), next = el('button', 'pk-b', '›'); prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'vorheriges ' + what); next.setAttribute('aria-label', 'nächstes ' + what);
    const txt = el('span', 'pk-t'); const hint = el('span', 'pk-h', 'Pfeiltasten ← → blättern');
    bar.append(prev, txt, next, hint);
    const P = { i: -1 };
    P.set = (i, src) => { if (!n) return; P.i = (i + n) % n; txt.textContent = `${P.i + 1} von ${n}`; onSel(P.i, src); };
    prev.addEventListener('click', () => P.set(P.i < 0 ? 0 : P.i - 1, 'key')); next.addEventListener('click', () => P.set(P.i + 1, 'key'));
    box.tabIndex = 0; if (!/Pfeiltasten/.test(box.getAttribute('aria-label') || '')) box.setAttribute('aria-label', (box.getAttribute('aria-label') || '') + '. Mit Pfeiltasten durchblättern.');
    let over = false; box.onpointerenter = () => { over = true; }; box.onpointerleave = box.onmouseleave = () => { over = false; };
    if (box.__pkKey) document.removeEventListener('keydown', box.__pkKey);
    box.__pkKey = (e) => {
      if (!(over || document.activeElement === box || bar.contains(document.activeElement))) return;
      if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return;
      const k = e.key; let d = 0; if (k === 'ArrowRight' || k === 'ArrowDown') d = 1; else if (k === 'ArrowLeft' || k === 'ArrowUp') d = -1; else if (k === 'Home') { P.set(0, 'key'); e.preventDefault(); return; } else if (k === 'End') { P.set(n - 1, 'key'); e.preventDefault(); return; } else return;
      e.preventDefault(); P.set(P.i < 0 ? (d > 0 ? 0 : n - 1) : P.i + d, 'key');
    };
    document.addEventListener('keydown', box.__pkKey);
    txt.textContent = `${n} ${what === 'Kraftwerk' ? 'Kraftwerke' : 'Blöcke'}`;
    return P;
  }
  function tip(box) { let t = box.querySelector('.tip'); if (!t) { t = el('div', 'tip'); box.append(t); } return t; }
  /* Betreiber eines Kraftwerks aus dem Marktstammdatenregister: Name ohne Rechtsform, dazu die Logos */
  const firma = (n) => (n || '').replace('＆', '&').replace('EnBW Energie Baden-Württemberg', 'EnBW').replace(/\s*(GmbH\s*&\s*Co\.?\s*(KG|OHG)(aA)?|beschränkt haftende oHG|gGmbH|GmbH|AG\s*&\s*Co\.?\s*(KG|OHG)|AG|SE|KGaA|KG|OHG|S\.?A\.?|mbH|Aktiengesellschaft|Gesellschaft mit beschränkter Haftung)\s*$/i, '').trim();
  const betreiber = (bl) => { const n = [...new Set(bl.map((b) => firma(b.betreiber)).filter(Boolean))]; return n.length ? { n: n.slice(0, 2).join(', ') + (n.length > 2 ? ' u. a.' : ''), lg: [...new Set(n.flatMap((x) => LOGOS.finde(x)))].slice(0, 2) } : null; };
  function showTip(box, t, lines, x, y) {
    /* verschwindet, sobald der Zeiger den Graphen verlässt */
    if (!box._tipOff) { box._tipOff = true; const off = () => { const q = box.querySelector('.tip'); if (q) q.style.opacity = 0; }; box.addEventListener('pointerleave', off); box.addEventListener('mouseleave', off); }
    t.replaceChildren();
    lines.forEach(([a, b, c, lg]) => { const d = el('div'); if (c) { const sw = el('i', 'sw'); sw.style.background = c; d.append(sw); } /* Schriftzug allein genügt, wenn der Name genau dem Logo entspricht */ const nur = lg && lg.length === 1 && a === LOGOS.name(lg[0]) && !LOGOS.zeichen(lg[0]); if (lg) d.append(...lg.map((id) => LOGOS.el(id, !nur))); if (!nur) d.append(a); if (b) d.append(b.nodeType ? b : el('span', null, ' ' + b)); t.append(d); });
    /* oberhalb des Graphen (CSS), waagerecht am Zeiger: verdeckt weder Graph noch Zeiger */
    const w = t.offsetWidth || 160; t.style.left = Math.min(Math.max(0, x - w / 2), Math.max(0, box.clientWidth - w)) + 'px'; t.style.opacity = 1;
  }
  const svgIn = (box, H) => { const keep = box.querySelector('.tip'); box.replaceChildren(); if (keep) box.append(keep); const W = Math.max(240, box.clientWidth); return [d3.select(box).insert('svg', ':first-child').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`), W]; };
  const yGrid = (svg, y, m, W, f, n = 4) => {
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(n).tickSize(-(W - m.l - m.r)).tickFormat(''));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(n).tickSize(0).tickPadding(8).tickFormat(f));
  };
  const nowIdx = (labels) => { const now = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(new Date()); let k = -1; labels.forEach((l, i) => { if (l <= now) k = i; }); return k; };
  function hrows(box, data, { fmt, hi, max }) {
    box.replaceChildren(); const ul = el('ul', 'hb'); const mx = max || Math.max(...data.map((d) => d.v));
    data.forEach((r, i) => { const li = el('li', r.label === hi ? 'hi' : r.ee ? 'ee' : ''); const t = el('span', 't'); const b = el('i'); b.style.width = r.v / mx * 100 + '%'; if (r.col) b.style.background = r.col; b.style.transitionDelay = Math.min(i, 12) * 40 + 'ms'; t.append(b); const p = el('span', 'p', fmt(r.v)); if (r.extra) p.append(r.extra); li.append(el('span', 'n', r.label), p, t); ul.append(li); });
    box.append(ul);
  }

  /* Erzeugung heute (gestapelt) */
  function drawStack() {
    const box = $('#c-stack'), leg = $('#stack-legend'); const COLS = COL();
    const ser = S.mix && S.mix.series;
    if (!ser || ser.length < 4) { drawMixBars(box, leg); return; }
    const keys = ['wind', 'solar', 'bio', 'gas', 'kohle', 'rest'];
    const H = 260, m = { t: 14, r: 8, b: 24, l: 32 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleLinear().domain([0, 95]).range([m.l, W - m.r]);
    const stack = d3.stack().keys(keys)(ser);
    const ymax = Math.max(d3.max(stack[stack.length - 1], (d) => d[1]), d3.max(ser, (d) => d.last || 0)) * 1.06;
    const y = d3.scaleLinear().domain([0, ymax]).nice().range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => v);
    const lab = (i) => `${String(Math.floor(i / 4)).padStart(2, '0')}:00`;
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(W < 460 ? [0, 24, 48, 72] : [0, 16, 32, 48, 64, 80]).tickSize(0).tickPadding(9).tickFormat(lab));
    const defs = svg.append('defs'); const cr = defs.append('clipPath').attr('id', 'clip-stack').append('rect').attr('x', 0).attr('y', 0).attr('height', H).attr('width', W);
    if (first('stack')) cr.attr('width', m.l).transition().duration(1200).ease(d3.easeCubicInOut).attr('width', W);
    const area = d3.area().x((d, i) => x(i)).y0((d) => y(d[0])).y1((d) => y(d[1])).curve(d3.curveMonotoneX);
    const g = svg.append('g').attr('clip-path', 'url(#clip-stack)');
    g.selectAll('path.a').data(stack).join('path').attr('fill', (d) => COLS[d.key]).attr('d', area).attr('stroke', C.surface).attr('stroke-width', .7);
    const loadPts = ser.map((d, i) => ({ i, v: d.last })).filter((d) => d.v != null);
    g.append('path').datum(loadPts).attr('fill', 'none').attr('stroke', C.fg).attr('stroke-width', 1.4).attr('stroke-dasharray', '4 3').attr('d', d3.line().x((d) => x(d.i)).y((d) => y(d.v)).curve(d3.curveMonotoneX));
    const li = ser.length - 1;
    svg.append('line').attr('x1', x(li)).attr('x2', x(li)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.faint).attr('stroke-dasharray', '2 3');
    svg.append('text').attr('class', 'ann').attr('x', x(li) + (x(li) > W - 60 ? -6 : 6)).attr('y', m.t + 8).attr('text-anchor', x(li) > W - 60 ? 'end' : 'start').text(ser[li].t);
    const t = tip(box); const vl = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.mute).style('opacity', 0);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [px] = d3.pointer(ev); const i = Math.max(0, Math.min(li, Math.round(x.invert(px)))); const r = ser[i];
        vl.attr('x1', x(i)).attr('x2', x(i)).style('opacity', 1);
        const tot = keys.reduce((a, k) => a + r[k], 0); const ee = r.wind + r.solar + r.bio;
        showTip(box, t, [[r.t + ' Uhr', `· ${nf(ee / tot * 100, 0)} % erneuerbar`], ...keys.slice().reverse().filter((k) => r[k] > .05).map((k) => [GNAME[k], nf(r[k], 1) + ' GW', COLS[k]]), ...(r.last != null ? [['Last', nf(r.last, 1) + ' GW']] : []), ...(r.g && r.g.last >= .05 ? [['davon geschätzt', nf(r.g.last, 1) + ' GW']] : [])], x(i), 30);
      })
      .on('pointerleave mouseleave', () => { t.style.opacity = 0; vl.style('opacity', 0); });
    leg.replaceChildren(...keys.map((k) => { const s = el('span'); const i = el('i'); i.style.background = COLS[k]; s.append(i, GNAME[k]); return s; }), (() => { const s = el('span'); s.append(el('i', 'ln'), 'Verbrauch (Last)'); return s; })());
  }
  function drawMixBars(box, leg) {
    if (!S.mix || !S.mix.rows.length) { box.replaceChildren(el('p', 'err', 'Erzeugungsdaten derzeit nicht verfügbar.')); return; }
    const d = S.mix.rows.map((r) => ({ label: r.quelle, v: +r.gw, ee: r.gruppe === 'Erneuerbar', col: etOf(r.quelle) })).sort((a, b) => b.v - a.v);
    hrows(box, d, { fmt: (v) => nf(v, 1) + ' GW' });
    leg.replaceChildren(el('span', null, 'Mittlere Leistung je Quelle. Der Tagesverlauf erscheint, sobald Live-Daten verfügbar sind.'));
  }

  /* Preis heute */
  function drawPreis() {
    const box = $('#c-preis'); if (!S.preis || !S.preis.rows.length) { box.replaceChildren(el('p', 'err', 'Preisdaten derzeit nicht verfügbar.')); return; }
    const f = S.ct ? .1 : 1, u = S.ct ? 'ct/kWh' : '€/MWh';
    const d = S.preis.rows.map((r, i) => ({ i, zeit: r.zeit, v: +r.preis * f })); const n = d.length - 1;
    const H = 220, m = { t: 22, r: 8, b: 24, l: 40 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleLinear().domain([0, n]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([Math.min(0, d3.min(d, (r) => r.v)), d3.max(d, (r) => r.v) * 1.12]).nice().range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => nf(v, 0));
    const step = Math.round(n / 24 * (W < 500 ? 6 : 3)) || 1;
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(d.filter((r) => r.i % step === 0).map((r) => r.i)).tickSize(0).tickPadding(9).tickFormat((i) => d[i].zeit));
    const avg = d3.mean(d, (r) => r.v);
    /* Weiche Kurve, eingefärbt nach Höhe: günstig grün, teuer rot */
    const gid = 'pg' + Math.random().toString(36).slice(2, 7); const defs = svg.append('defs');
    const [lo, hi] = d3.extent(d, (r) => r.v);
    const lg = defs.append('linearGradient').attr('id', gid).attr('gradientUnits', 'userSpaceOnUse').attr('x1', 0).attr('x2', 0).attr('y1', y(lo)).attr('y2', y(hi));
    const pw = preisWert(); d3.range(0, 1.0001, .125).forEach((k) => lg.append('stop').attr('offset', k).attr('stop-color', pw(lo + (hi - lo) * k)));
    const fg = defs.append('linearGradient').attr('id', gid + 'f').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    fg.append('stop').attr('offset', 0).attr('stop-color', pw(hi)).attr('stop-opacity', .32); fg.append('stop').attr('offset', 1).attr('stop-color', pw(lo)).attr('stop-opacity', 0);
    const curve = d3.curveMonotoneX;
    /* fließende Fassung der Fläche: jede Stunde in der Farbe ihres Preises */
    const hg = defs.append('linearGradient').attr('id', gid + 'h').attr('gradientUnits', 'userSpaceOnUse').attr('x1', x(0)).attr('x2', x(n)).attr('y1', 0).attr('y2', 0); d3.range(0, 1.0001, 1 / 48).forEach((k) => hg.append('stop').attr('offset', k).attr('stop-color', pw(d[Math.round(k * n)].v)));
    svg.append('path').datum(d).attr('class', 'wf wf-nur').attr('fill', `url(#${gid}h)`).attr('opacity', .8).attr('d', d3.area().x((r) => x(r.i)).y0(y(Math.max(0, y.domain()[0]))).y1((r) => y(r.v)).curve(curve));
    const area = svg.append('path').datum(d).attr('class', 'wf-weg').attr('fill', `url(#${gid}f)`).attr('d', d3.area().x((r) => x(r.i)).y0(y(Math.max(0, y.domain()[0]))).y1((r) => y(r.v)).curve(curve));
    svg.append('path').datum(d).attr('fill', 'none').attr('stroke', `url(#${gid})`).attr('stroke-width', 7).attr('opacity', .22).style('filter', 'blur(4px)').attr('d', d3.line().x((r) => x(r.i)).y((r) => y(r.v)).curve(curve));
    const line = svg.append('path').datum(d).attr('fill', 'none').attr('stroke', `url(#${gid})`).attr('stroke-width', 2.4).attr('stroke-linecap', 'round').attr('d', d3.line().x((r) => x(r.i)).y((r) => y(r.v)).curve(curve));
    if (first('preis')) { const L = line.node().getTotalLength(); line.attr('stroke-dasharray', L).attr('stroke-dashoffset', L).transition().duration(1400).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0).on('end', () => line.attr('stroke-dasharray', null)); area.attr('opacity', 0).transition().delay(300).duration(1100).attr('opacity', 1); }
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(avg)).attr('y2', y(avg)).attr('stroke', C.faint).attr('stroke-dasharray', '3 3');
    const mx = d3.greatest(d, (r) => r.v), mn = d3.least(d, (r) => r.v), belegt = [];
    /* liegt das Tief an der Achse, steht die Schrift über der Kurve statt in den Uhrzeiten */
    [[mx, 'Hoch', -9], [mn, 'Tief', y(mn.v) + 18 > H - m.b ? -9 : 15]].forEach(([r, l, dy]) => {
      svg.append('circle').attr('cx', x(r.i)).attr('cy', y(r.v)).attr('r', 3).attr('fill', C.surface).attr('stroke', C.fg).attr('stroke-width', 1.4);
      const anc = x(r.i) < m.l + 50 ? 'start' : x(r.i) > W - 70 ? 'end' : 'middle';
      svg.append('text').attr('class', 'ann').attr('x', x(r.i)).attr('y', y(r.v) + dy).attr('text-anchor', anc).text(`${l} ${nf(r.v, S.ct ? 1 : 0)} · ${r.zeit}`);
      const bx = x(r.i) - (anc === 'start' ? 0 : anc === 'end' ? 100 : 50); belegt.push([bx, y(r.v) + dy - 11, bx + 100, y(r.v) + dy + 3]);
    });
    /* „Ø“ steht an der Durchschnittslinie dort, wo die Kurve am weitesten weg ist */
    const oB = 48; let oP = [m.l + 6, y(avg) - 5], oS = -1;
    for (let ox = m.l + 6; ox < W - m.r - oB; ox += 8) for (const oy of [y(avg) - 5, y(avg) + 14]) {
      if (belegt.some((q) => ox < q[2] && ox + oB > q[0] && oy - 11 < q[3] && oy + 3 > q[1])) continue;
      const s = Math.min(24, d3.min(d.filter((r) => x(r.i) > ox - 5 && x(r.i) < ox + oB + 5), (r) => { const a = y(r.v); return a < oy - 11 ? oy - 11 - a : a > oy + 3 ? a - oy - 3 : 0; }) ?? 24); if (s > oS + .5) { oS = s; oP = [ox, oy]; }
    }
    svg.append('text').attr('class', 'ann').attr('x', oP[0]).attr('y', oP[1]).text(`Ø ${nf(avg, S.ct ? 1 : 0)}`);
    if (S.preis.datum === berlinDay()) { const k = nowIdx(d.map((r) => r.zeit)); if (k >= 0) { svg.append('line').attr('x1', x(k)).attr('x2', x(k)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.faint).attr('stroke-dasharray', '2 3'); svg.append('circle').attr('cx', x(k)).attr('cy', y(d[k].v)).attr('r', 4.5).attr('fill', WS(1)).attr('stroke', C.surface).attr('stroke-width', 2); } }
    const dot = svg.append('circle').attr('r', 3.5).attr('fill', C.fg).style('opacity', 0); const t = tip(box);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('pointermove', (ev) => { const [px] = d3.pointer(ev); const i = Math.max(0, Math.min(n, Math.round(x.invert(px)))); const r = d[i]; dot.attr('cx', x(i)).attr('cy', y(r.v)).style('opacity', 1); showTip(box, t, [[r.zeit + ' Uhr'], [nf(r.v, 2) + ' ' + u]], x(i), y(r.v) - 20); })
      .on('pointerleave mouseleave', () => { t.style.opacity = 0; dot.style('opacity', 0); });
    fluss(box, { weich: 10, weite: 14, glimmen: .3, mass: 70, verlauf: .78 });
  }


  /* Day-Ahead gegen Intraday (ID-AEP), letzte Tage */
  const legendSet = (id, items) => { const l = $(id); if (!l) return; l.replaceChildren(); items.forEach(([c, t, ln]) => { const s = el('span'); const i = el('i'); if (ln) { i.style.height = '0'; i.style.borderTop = `2px ${ln} ${c}`; i.style.width = '14px'; } else i.style.background = c; s.append(i, t); l.append(s); }); };
  const hideCard = (id, on) => { const c = $(id); if (c) c.hidden = on; };
  function drawIntraday() {
    const box = $('#c-id'); if (!box) return; const N = S.ntp && S.ntp.intraday; hideCard('#card-id', !(N && N.length)); if (!N || !N.length) return;
    const f = S.ct ? .1 : 1, u = S.ct ? 'ct/kWh' : '€/MWh', dg = S.ct ? 1 : 0;
    const d = N.map((r) => ({ t: new Date(r.t * 1000), id: r.id * f, da: r.da == null ? null : r.da * f }));
    const H = box.clientWidth < 500 ? 220 : 260, m = { t: 16, r: 8, b: 24, l: 40 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleTime().domain(d3.extent(d, (r) => r.t)).range([m.l, W - m.r]);
    const ys = d.flatMap((r) => [r.id, r.da]).filter((v) => v != null);
    const y = d3.scaleLinear().domain([Math.min(0, d3.min(ys)), d3.max(ys) * 1.08]).nice().range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => nf(v, 0));
    const fd = new Intl.DateTimeFormat('de-DE', W < 500 ? { timeZone: 'Europe/Berlin', day: 'numeric', month: 'numeric' } : { timeZone: 'Europe/Berlin', weekday: 'short', day: 'numeric', month: 'numeric' });
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(d3.timeDay.every(1)).tickSize(0).tickPadding(9).tickFormat((t) => fd.format(t)));
    /* Tagesgrenzen */
    svg.append('g').selectAll('line').data(x.ticks(d3.timeDay.every(1))).join('line').attr('x1', (t) => x(t)).attr('x2', (t) => x(t)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.line).attr('stroke-dasharray', '2 4');
    const cd = FB('#ffc93c'), ci = C.fg, rauf = wert(0), runter = wert(1);
    /* Fläche zwischen beiden Linien: wo Intraday teurer war, rot; wo billiger, grün */
    const both = d.filter((r) => r.da != null);
    const defs = svg.append('defs'); const cid = 'idc' + Math.random().toString(36).slice(2, 6);
    defs.append('clipPath').attr('id', cid + 'a').append('path').attr('d', d3.area().x((r) => x(r.t)).y0(m.t).y1((r) => y(r.da)).curve(d3.curveMonotoneX)(both));
    defs.append('clipPath').attr('id', cid + 'b').append('path').attr('d', d3.area().x((r) => x(r.t)).y0(H - m.b).y1((r) => y(r.da)).curve(d3.curveMonotoneX)(both));
    const ar = d3.area().x((r) => x(r.t)).y0((r) => y(r.da)).y1((r) => y(r.id)).curve(d3.curveMonotoneX);
    svg.append('path').datum(both).attr('d', ar).attr('fill', rauf).attr('opacity', .6).attr('clip-path', `url(#${cid}a)`);
    svg.append('path').datum(both).attr('d', ar).attr('fill', runter).attr('opacity', .55).attr('clip-path', `url(#${cid}b)`);
    const ln = (k) => d3.line().defined((r) => r[k] != null).x((r) => x(r.t)).y((r) => y(r[k])).curve(d3.curveMonotoneX);
    svg.append('path').datum(d).attr('fill', 'none').attr('stroke', cd).attr('stroke-width', 1.6).attr('stroke-dasharray', '4 3').attr('d', ln('da'));
    const li = svg.append('path').datum(d).attr('fill', 'none').attr('stroke', ci).attr('stroke-width', 2).attr('stroke-linecap', 'round').attr('d', ln('id'));
    if (first('intraday')) { const L = li.node().getTotalLength(); li.attr('stroke-dasharray', L).attr('stroke-dashoffset', L).transition().duration(1400).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0).on('end', () => li.attr('stroke-dasharray', null)); }
    const dot = svg.append('circle').attr('r', 3.5).attr('fill', C.fg).style('opacity', 0); const t = tip(box); const bis = d3.bisector((r) => r.t).center;
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('pointermove', (ev) => { const [px] = d3.pointer(ev); const r = d[bis(d, x.invert(px))]; dot.attr('cx', x(r.t)).attr('cy', y(r.id)).style('opacity', 1);
        const lines = [[fmtDT.format(r.t) + ' Uhr'], ['Intraday', nf(r.id, 2) + ' ' + u, ci]]; if (r.da != null) { lines.push(['Day-Ahead', nf(r.da, 2) + ' ' + u, cd]); lines.push(['Differenz', el('span', DASH.klasse(r.id - r.da, -1), (r.id >= r.da ? '+' : '−') + nf(Math.abs(r.id - r.da), 2))]); }
        showTip(box, t, lines, x(r.t), y(r.id) - 20); })
      .on('pointerleave mouseleave', () => { t.style.opacity = 0; dot.style('opacity', 0); });
    legendSet('#id-legend', [[cd, 'Day-Ahead (Auktion am Vortag)', 'dashed'], [ci, 'Intraday (ID-AEP, Durchschnitt aller Geschäfte)', 'solid'], [rauf, 'Intraday teurer'], [runter, 'Intraday günstiger']]);
    const diffs = both.map((r) => r.id - r.da); const mi = $('#id-minis');
    if (mi && diffs.length) { mi.replaceChildren(); [['Ø Intraday', nf(d3.mean(d, (r) => r.id), dg) + ' ' + u], ['Ø Abweichung', nf(d3.mean(diffs.map(Math.abs)), dg) + ' ' + u], ['Größte Abweichung', (() => { const k = d3.maxIndex(diffs, Math.abs); return [el('span', DASH.klasse(diffs[k], -1), (diffs[k] > 0 ? '+' : '−') + nf(Math.abs(diffs[k]), 0)), ' · ' + fmtDT.format(both[k].t)]; })()]].forEach(([a, b]) => { const dv = el('div'); const w = el('b'); w.append(...[b].flat()); dv.append(el('span', null, a), w); mi.append(dv); }); }
    const tg = $('#id-tag'); if (tg) tg.textContent = 'bis ' + fmtDT.format(d[d.length - 1].t);
  }

  /* NRV-Saldo: Ungleichgewicht im Netz */
  function drawNrv() {
    const box = $('#c-nrv'); if (!box) return; const N = S.ntp && S.ntp.ausgleich; hideCard('#card-nrv', !(N && N.length)); if (!N || !N.length) return;
    const d = N.map((r) => ({ t: new Date(r.t * 1000), v: r.nrv, p: r.srl_pos, n: r.srl_neg }));
    const H = 220, m = { t: 14, r: 8, b: 24, l: 46 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleBand().domain(d.map((r, i) => i)).range([m.l, W - m.r]).padding(.18);
    const mx = d3.max(d, (r) => Math.abs(r.v)) * 1.1 || 1; const y = d3.scaleLinear().domain([-mx, mx]).nice().range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => nf(v, 0));
    const step = Math.ceil(d.length / (W < 500 ? 4 : 8));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(d.map((r, i) => i).filter((i) => i % step === 0)).tickSize(0).tickPadding(9).tickFormat((i) => hhmm(d[i].t / 1000)));
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.mute);
    const bars = svg.append('g').selectAll('rect').data(d).join('rect').attr('x', (r, i) => x(i)).attr('width', x.bandwidth()).attr('rx', Math.min(1.5, x.bandwidth() / 2))
      .attr('fill', (r) => wert(1 - Math.abs(r.v) / Math.max(mx, 1000)));
    const ya = (r) => r.v >= 0 ? y(r.v) : y(0), ha = (r) => Math.abs(y(r.v) - y(0));
    if (first('nrv')) bars.attr('y', y(0)).attr('height', 0).transition().delay((r, i) => i * 6).duration(500).ease(d3.easeCubicOut).attr('y', ya).attr('height', ha); else bars.attr('y', ya).attr('height', ha);
    const t = tip(box);
    bars.on('pointerenter', function (ev, r) { d3.select(this).attr('opacity', .7); const L = [[hhmm(r.t / 1000) + ' Uhr'], ['Saldo', nf(r.v, 0) + ' MW']]; if (r.p != null) L.push(['Regelleistung hoch', nf(r.p, 0) + ' MW']); if (r.n != null) L.push(['Regelleistung runter', nf(r.n, 0) + ' MW']); showTip(box, t, L, +this.getAttribute('x'), Math.min(+this.getAttribute('y'), y(0)) - 30); })
      .on('pointerleave mouseleave', function () { d3.select(this).attr('opacity', 1); t.style.opacity = 0; });
    const last = d[d.length - 1]; const tg = $('#nrv-tag'); if (tg) tg.textContent = 'Stand ' + hhmm(last.t / 1000 + 900) + ' Uhr';
    const nt = $('#nrv-note'); if (nt) { const z = d.filter((r) => r.v > 0).length; nt.textContent = `In ${z} von ${d.length} Viertelstunden fehlte Strom. Größter Ausschlag ${nf(d3.max(d, (r) => Math.abs(r.v)), 0)} MW.`; }
  }

  /* Monatliche Marktwerte */
  function drawMW() {
    const box = $('#c-mw'); if (!box) return; const N = S.ntp && S.ntp.marktwerte; hideCard('#card-mw', !(N && N.length)); if (!N || !N.length) return;
    const f = S.ct ? 1 : 10, u = S.ct ? 'ct/kWh' : '€/MWh';
    const d = N.slice(-18).map((r) => ({ t: new Date(r.monat + '-15T12:00:00Z'), epex: r.epex == null ? null : r.epex * f, solar: r.solar == null ? null : r.solar * f, wind: r.wind_an == null ? null : r.wind_an * f }));
    const H = 220, m = { t: 14, r: 10, b: 24, l: 40 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleTime().domain(d3.extent(d, (r) => r.t)).range([m.l + 6, W - m.r - 6]);
    const y = d3.scaleLinear().domain([0, d3.max(d.flatMap((r) => [r.epex, r.solar, r.wind]).filter((v) => v != null)) * 1.1]).nice().range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => nf(v, 0));
    const fm = new Intl.DateTimeFormat('de-DE', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 500 ? 4 : 7).tickSize(0).tickPadding(9).tickFormat((t) => fm.format(t)));
    const S3 = [['epex', 'Börsenmittel', FB('#ffb03c'), '3 3'], ['wind', 'Wind an Land', ET.wind, null], ['solar', 'Solar', ET.solar, null]];
    S3.forEach(([k, , c, dash]) => {
      const p = svg.append('path').datum(d).attr('fill', 'none').attr('stroke', c).attr('stroke-width', k === 'epex' ? 1.4 : 2.2).attr('stroke-dasharray', dash).attr('d', d3.line().defined((r) => r[k] != null).x((r) => x(r.t)).y((r) => y(r[k])).curve(d3.curveMonotoneX));
      svg.append('g').selectAll('circle').data(d.filter((r) => r[k] != null)).join('circle').attr('cx', (r) => x(r.t)).attr('cy', (r) => y(r[k])).attr('r', k === 'epex' ? 0 : 2.4).attr('fill', c);
      if (!dash && first('mw' + k)) { const L = p.node().getTotalLength(); p.attr('stroke-dasharray', L).attr('stroke-dashoffset', L).transition().duration(1300).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0).on('end', () => p.attr('stroke-dasharray', null)); }
    });
    const t = tip(box); const bis = d3.bisector((r) => r.t).center; const fl = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('pointermove', (ev) => { const [px] = d3.pointer(ev); const r = d[bis(d, x.invert(px))]; const L = [[fl.format(r.t)]]; S3.forEach(([k, l, c]) => { if (r[k] != null) L.push([l, nf(r[k], S.ct ? 1 : 0) + ' ' + u, c]); }); if (r.solar != null && r.epex) L.push(['Solar erzielt', nf(r.solar / r.epex * 100, 0) + ' % des Mittels']); showTip(box, t, L, x(r.t), m.t + 10); })
      .on('pointerleave mouseleave', () => { t.style.opacity = 0; });
    legendSet('#mw-legend', [[FB('#ffb03c'), 'Börsenmittel', 'dashed'], [ET.wind, 'Wind an Land'], [ET.solar, 'Solar']]);
  }


  /* Tanken & Heizen: ein Liter als Säule, aufgeteilt nach Produkt, Energiesteuer/CO₂ und Mehrwertsteuer */
  const FUEL = [['super', 'Super 95'], ['diesel', 'Diesel'], ['heizoel', 'Heizöl']];
  const eur = (v, d = 2) => nf(v, d) + ' €';
  function drawLiters() {
    const box = $('#liters'); if (!box) return; const K = S.ks; if (!K || !K.reihe || !K.reihe.length) { hideCard('#card-liter', true); return; }
    hideCard('#card-liter', false);
    const R = K.reihe, cur = R[R.length - 1], prev = R[R.length - 2], jahr = R.find((r) => r.datum >= String(+cur.datum.slice(0, 4) - 1) + cur.datum.slice(4)) || R[0];
    const mw = K.mwst || .19; const max = Math.ceil(Math.max(...FUEL.map(([k]) => cur[k] || 0)) * 2 + .5) / 2;
    const cols = ['#f3c94a', '#ff8a3c', '#e02c3a'].map(FB); const lbl = ['Produkt, Transport & Händler', 'Energiesteuer & CO₂-Preis', 'Mehrwertsteuer'];
    box.replaceChildren(); box.classList.add('tanks'); const schmal = innerWidth <= 720;
    FUEL.forEach(([k, name], ix) => {
      const b = cur[k]; if (b == null) return; const n = cur[k + '_netto'];
      const mwst = b - b / (1 + mw), steuer = n != null ? Math.max(0, b / (1 + mw) - n) : 0, prod = n != null ? n : b / (1 + mw);
      const t = el('div', 'tank liter');
      const W = 160, X0 = 30, X1 = 130, RX = (X1 - X0) / 2, RY = 9, TOP = 24, BOT = 222, H = BOT - TOP, px = H / max;
      const lvl = BOT - b * px;
      /* Handy: Bild enger zuschneiden, dann werden Säule und Schrift größer (Schriftgrößen dazu in style.css) */
      const svg = sv('svg', { viewBox: schmal ? '20 0 142 250' : `0 0 ${W} 250`, role: 'img', 'aria-label': `${name}: ${nf(b, 2)} Euro je Liter, davon ${nf(steuer + mwst, 2)} Euro Steuern` });
      const defs = sv('defs', {}, svg); const cid = nid('lc'), sid = nid('ls');
      const body = `M${X0},${TOP} a${RX},${RY} 0 0 1 ${2 * RX},0 V${BOT} a${RX},${RY} 0 0 1 ${-2 * RX},0 Z`;
      sv('path', { d: body }, sv('clipPath', { id: cid }, defs));
      const sg = sv('linearGradient', { id: sid, x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
      [[0, .0], [.12, .18], [.3, .04], [.8, 0], [1, .12]].forEach(([o, a]) => sv('stop', { offset: o, 'stop-color': '#fff', 'stop-opacity': a }, sg));
      sv('path', { d: body, fill: WS(.035), stroke: WS(.18), 'stroke-width': 1.2 }, svg);
      const cl = sv('g', { 'clip-path': `url(#${cid})` }, svg);
      const lv = sv('g', { class: 'lv', style: `--lv:${lvl - BOT}px` }, cl);
      /* Schichten von oben nach unten: Mehrwertsteuer, Energiesteuer, Produkt (das Produkt reicht bis unter den Boden) */
      const parts = [[mwst, 2], [steuer, 1], [prod, 0]]; let y = BOT;
      let topC = null; parts.forEach(([v, ci], j) => { const h = v * px + (j === 2 ? 260 : 0); if (v <= 0) return; const tp = topC == null ? 4 : 0; if (topC == null) topC = cols[ci]; sv('rect', { x: X0 - 4, y: y + tp, width: X1 - X0 + 8, height: Math.max(0, h - tp), fill: cols[ci] }, lv);
        if (j < 2) sv('rect', { x: X0 - 4, y: y + v * px - .6, width: X1 - X0 + 8, height: 1.2, fill: 'rgba(0,0,0,.25)' }, lv);
        if (v * px > 22) { const tx = sv('text', { x: W / 2, y: y + Math.min(v * px, 120) / 2 + (tp ? 7 : 5), class: 'lval' + (ci === 2 ? ' hell' : '') }, lv); tx.textContent = nf(v, 2); }
        y += v * px; });
      const wave = (amp, len, y0) => { let d = `M${X0 - len * 2},${BOT + y0}`; for (let x = X0 - len * 2; x < X1 + len * 2; x += len) d += ` q${len / 4},${-amp} ${len / 2},0 t${len / 2},0`; return d + ` V${BOT + 8} H${X0 - len * 2} Z`; };
      sv('path', { class: 'wv w2', d: wave(3, 46, -1), style: '--wl:-46px', fill: topC || cols[2], opacity: .45 }, sv('g', {}, lv));
      sv('path', { class: 'wv', d: wave(2.6, 58, 1.5), style: '--wl:-58px', fill: topC || cols[2] }, sv('g', {}, lv));
      /* Bläschen im Liter */
      for (let q = 0; q < 5; q++) sv('circle', { class: 'bub', cx: X0 + 14 + q * 17, cy: BOT + 62 + (q % 3) * 20, r: 1.2 + (q % 2), style: `--bd:${(q * .9).toFixed(1)}s;--bt:${(4 + q % 3).toFixed(1)}s` }, lv);
      sv('rect', { x: X0, y: TOP - RY, width: X1 - X0, height: H + 2 * RY, fill: `url(#${sid})` }, cl);
      for (let e = 1; e < max; e += 1) { const yy = BOT - e * px; sv('path', { d: `M${X0},${yy} a${RX},${RY} 0 0 0 ${2 * RX},0`, fill: 'none', stroke: WS(.14), 'stroke-dasharray': '2 4' }, svg); const tx = sv('text', { x: X1 + 6, y: yy + 3, class: 'tk' }, svg); tx.textContent = e + ' €'; }
      sv('path', { d: `M${X0},${TOP} a${RX},${RY} 0 0 0 ${2 * RX},0`, fill: 'none', stroke: WS(.18), 'stroke-width': 1.2 }, svg);
      sv('ellipse', { cx: W / 2, cy: BOT + 18, rx: RX + 8, ry: 5, fill: SH(.35) }, svg);
      const fig = el('div', 'tk-fig'); fig.append(svg); fig.style.setProperty('--d', ix * 160 + 'ms');
      const top = el('div', 'top'); const pr = el('b', null, nf(b, 2)); pr.append(el('small', null, '€/l')); top.append(el('span', null, name), pr);
      const ch = prev && prev[k] != null ? b - prev[k] : null, chy = jahr && jahr[k] != null ? b - jahr[k] : null;
      const dl = (v, tt) => el('div', 'c2 ' + (v > .005 ? 't-schlecht' : v < -.005 ? 't-gut' : 't-neutral'), `${v > .005 ? '▲' : v < -.005 ? '▼' : '='} ${nf(Math.abs(v) * 100, 0)} ct ${tt}`);
      t.append(fig, top); if (ch != null) t.append(dl(ch, 'zur Vorwoche')); if (chy != null) t.append(dl(chy, 'zum Vorjahr'));
      if (n != null) t.append(el('div', 'c2', `Steuern ${nf((steuer + mwst) / b * 100, 0)} %`));
      box.append(t);
    });
    legendSet('#liter-legend', lbl.map((l, i) => [cols[i], l]));
    const tg = $('#liter-tag'); if (tg) tg.textContent = 'Woche ab ' + new Date(cur.datum + 'T12:00:00Z').toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
  }
  function drawSprit() {
    const box = $('#c-sprit'); if (!box || !S.ks || !S.ks.reihe) return;
    const d = S.ks.reihe.map((r) => ({ ...r, t: new Date(r.datum + 'T12:00:00Z') })).filter((r) => r.t > new Date(Date.now() - 10 * 365.25 * 864e5));
    const H = 220, m = { t: 14, r: 8, b: 24, l: 40 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleTime().domain(d3.extent(d, (r) => r.t)).range([m.l, W - m.r]);
    const vals = d.flatMap((r) => [r.super, r.diesel, r.heizoel, r.super_eu]).filter((v) => v != null);
    const y = d3.scaleLinear().domain([d3.min(vals) * .92, d3.max(vals) * 1.03]).nice().range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => nf(v, 2));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(d3.timeYear.every(W < 560 ? 2 : 1)).tickSize(0).tickPadding(9).tickFormat(d3.utcFormat('%Y')));
    const SER = [['super_eu', 'Super EU', C.faint, '3 3'], ['heizoel', 'Heizöl', FB('#2fb58a'), null], ['diesel', 'Diesel', FB('#ffb03c'), null], ['super', 'Super 95', FB('#ff4f45'), null]];
    SER.forEach(([k, , c, dash]) => { const p = svg.append('path').datum(d).attr('fill', 'none').attr('stroke', c).attr('stroke-width', dash ? 1.2 : 2).attr('stroke-dasharray', dash).attr('d', d3.line().defined((r) => r[k] != null).x((r) => x(r.t)).y((r) => y(r[k])).curve(d3.curveMonotoneX));
      if (!dash && first('sprit' + k)) { const L = p.node().getTotalLength(); p.attr('stroke-dasharray', L).attr('stroke-dashoffset', L).transition().duration(1500).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0).on('end', () => p.attr('stroke-dasharray', null)); } });
    const last = d[d.length - 1]; SER.slice(1).forEach(([k, , c]) => { if (last[k] != null) svg.append('circle').attr('cx', x(last.t)).attr('cy', y(last[k])).attr('r', 3.5).attr('fill', c).attr('stroke', C.surface).attr('stroke-width', 1.5); });
    const t = tip(box); const bis = d3.bisector((r) => r.t).center; const fd = d3.utcFormat('%d.%m.%Y');
    const ln = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.faint).style('opacity', 0);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('pointermove', (ev) => { const [px] = d3.pointer(ev); const r = d[bis(d, x.invert(px))]; ln.attr('x1', x(r.t)).attr('x2', x(r.t)).style('opacity', 1); const L = [['Woche ab ' + fd(r.t)]]; SER.slice().reverse().forEach(([k, l, c]) => { if (r[k] != null) L.push([l, nf(r[k], 2) + ' €/l', c]); }); showTip(box, t, L, x(r.t), m.t + 20); })
      .on('pointerleave mouseleave', () => { t.style.opacity = 0; ln.style('opacity', 0); });
    legendSet('#sprit-legend', [[FB('#ff4f45'), 'Super 95'], [FB('#ffb03c'), 'Diesel'], [FB('#2fb58a'), 'Heizöl'], [C.faint, 'Super EU-Schnitt', 'dashed']]);
  }
  function drawEuSprit() {
    const box = $('#c-eusprit'); if (!box || !S.ks || !S.ks.laender || !S.ks.laender.length) return;
    const d = S.ks.laender.filter((r) => r.super).sort((a, b) => a.super - b.super); const n = d.length;
    const H = 150, m = { t: 34, r: 14, b: 26, l: 14 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleLinear().domain(d3.extent(d, (r) => r.super)).nice().range([m.l, W - m.r]);
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 500 ? 4 : 6).tickSize(0).tickPadding(9).tickFormat((v) => nf(v, 2) + ' €'));
    const yc = (H - m.b + m.t) / 2;
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', yc).attr('y2', yc).attr('stroke', C.line);
    /* Punkte, bei Überlappung leicht nach oben/unten versetzt */
    let lastX = -99, k = 0; d.forEach((r) => { const px = x(r.super); k = px - lastX < 9 ? k + 1 : 0; lastX = px; r.dy = k ? (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 9 : 0; });
    const de = d.find((r) => r.land === 'Deutschland');
    const dots = svg.append('g').selectAll('circle').data(d).join('circle').attr('cx', (r) => x(r.super)).attr('cy', (r) => yc + r.dy).attr('r', (r) => r === de ? 7 : 4.5)
      .attr('fill', (r, i) => wert(1 - i / Math.max(1, d.length - 1))).attr('stroke', (r) => r === de ? C.fg : 'none').attr('stroke-width', 1.5);
    if (first('eusprit')) dots.attr('cx', x(d3.mean(d, (r) => r.super))).attr('opacity', 0).transition().delay((r, i) => i * 30).duration(800).ease(d3.easeCubicOut).attr('cx', (r) => x(r.super)).attr('opacity', 1);
    const lab = (r, txt, up) => { const px = x(r.super); svg.append('text').attr('class', 'ann').attr('x', px).attr('y', up ? m.t - 12 : H - m.b - 8).attr('text-anchor', px < m.l + 60 ? 'start' : px > W - 80 ? 'end' : 'middle').text(txt); };
    lab(d[0], `${d[0].land} ${nf(d[0].super, 2)}`, false); lab(d[n - 1], `${d[n - 1].land} ${nf(d[n - 1].super, 2)}`, false);
    if (de) lab(de, `Deutschland ${nf(de.super, 2)} €`, true);
    const t = tip(box); dots.on('pointerenter', function (ev, r) { showTip(box, t, [[r.land], ['Super 95', nf(r.super, 2) + ' €/l'], ...(r.diesel ? [['Diesel', nf(r.diesel, 2) + ' €/l']] : [])], +this.getAttribute('cx'), +this.getAttribute('cy') - 30); }).on('pointerleave mouseleave', () => { t.style.opacity = 0; });
    const rank = de ? n - d.indexOf(de) : null;
    const sub = $('#eu-sprit-sub'); if (sub && rank) sub.textContent = `Deutschland ist das ${rank}.-teuerste von ${n} EU-Ländern.`;
    const tg = $('#eu-sprit-tag'); if (tg && S.ks.stichtag_laender) tg.textContent = new Date(S.ks.stichtag_laender + 'T12:00:00Z').toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
    const nt = $('#sprit-note'); if (nt) nt.textContent = 'Landesdurchschnitt inklusive Steuern.';
  }


  /* Verbrauch: die vier Sektoren im Detail */
  const TCOL = (n) => etOf(n, ET.sonst);
  S.sek = 'industrie'; S.sp = 'strompreis';
  function drawSek() {
    const box = $('#sek'); const B = S.vb && S.vb.sektoren; if (!box || !B) return;
    const r = B.rows.find((x) => x.id === S.sek) || B.rows[0]; const tot = d3.sum(B.rows, (x) => x.pj);
    box.replaceChildren();
    const a = el('div', 'sek-a'); const big = el('div', 'sek-big'); const b = el('b', null, nf(r.pj, 0)); b.append(el('small', null, 'PJ')); big.append(b);
    a.append(big, el('div', 'sek-share', `${nf(r.pj / tot * 100, 0)} % der gesamten Endenergie, etwa ${nf(r.pj / 3.6, 0)} TWh`));
    const ul = el('ul', 'sek-f'); r.fakten.forEach((f) => ul.append(el('li', null, f))); a.append(ul);
    const m = el('div', 'sek-b'); m.append(el('h4', null, 'Womit'));
    const bar = el('div', 'sek-bar'); const lst = el('ul', 'sek-l'); const sum = d3.sum(r.traeger, (t) => t[1]);
    r.traeger.forEach(([n, v], i) => { const c = TCOL(n); const sg = el('i'); sg.style.background = c; sg.style.setProperty('--w', v / sum * 100 + '%'); sg.style.transitionDelay = i * 60 + 'ms'; sg.title = `${n}: ${nf(v / sum * 100, 1)} %`; bar.append(sg);
      const li = el('li'); const sw = el('span', 'sw'); sw.style.background = c; li.append(sw, el('span', 'n', n), el('span', 'p', nf(v / sum * 100, 0) + ' %')); lst.append(li); });
    m.append(bar, lst);
    const w = el('div', 'sek-c'); w.append(el('h4', null, 'Wofür')); const hb = el('div');
    const zs = d3.sum(r.zweck, (t) => t[1]); hrows(hb, r.zweck.map(([n, v]) => ({ label: n, v: v / zs * 100, col: hitze(v / Math.max(...r.zweck.map((q) => q[1]))) })), { fmt: (v) => nf(v, 0) + ' %', max: 100 }); w.append(hb);
    box.append(a, m, w);
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('go')));
    const tg = $('#sek-tag'); if (tg) tg.textContent = B.jahr + ' · AGEB';
  }
  function sekSeg() {
    const seg = $('#sek-seg'); if (!seg) return; const ind = $('.seg-ind', seg);
    const mv = () => { const b = seg.querySelector('[aria-selected="true"]'); if (!b || !ind) return; ind.style.width = b.offsetWidth + 'px'; ind.style.left = '4px'; ind.style.transform = `translateX(${b.offsetLeft - 4}px)`; };
    $$('button', seg).forEach((b) => b.addEventListener('click', () => { $$('button', seg).forEach((x) => x.setAttribute('aria-selected', String(x === b))); S.sek = b.dataset.sek; $('#sek').classList.remove('go'); drawSek(); mv(); }));
    requestAnimationFrame(mv); addEventListener('resize', mv); document.fonts && document.fonts.ready.then(mv);
  }

  /* Wasserstoff */
  function drawH2() {
    const box = $('#h2grid'); const H = S.zk && S.zk.h2; if (!box || !H) return;
    const cell = 100, n = H.ziel_mw / cell, on = H.elektrolyse_mw / cell, bau = H.elektrolyse_bau_mw / cell;
    box.replaceChildren();
    for (let i = 0; i < n; i++) {
      const c = el('i'); const f = Math.max(0, Math.min(1, on - i)); const b = Math.max(0, Math.min(1, on + bau - i)) - f;
      if (f > 0) { c.className = 'on'; c.style.setProperty('--f', f); } else if (b > 0) { c.className = 'bau'; c.style.setProperty('--f', Math.min(1, b)); }
      c.style.setProperty('--d', Math.min(i, 60) * 14 + 'ms'); box.append(c);
    }
    legendSet('#h2-legend', [[C.green, `In Betrieb: ${nf(H.elektrolyse_mw, 0)} MW (${nf(H.elektrolyse_mw / H.ziel_mw * 100, 1)} % des Ziels)`], [wert(.4), `Im Bau oder fest finanziert: ${nf(H.elektrolyse_bau_mw, 0)} MW`], [WS(.12), `Fehlt noch bis 2030 (${nf(Math.max(0, H.ziel_mw - H.elektrolyse_mw - H.elektrolyse_bau_mw), 0)} MW)`]]);
    const tg = $('#h2-tag'); if (tg) tg.textContent = 'Stand ' + H.stand;
    const p = $('#pipe'); if (p) {
      p.replaceChildren(); const k = H.netz_km / H.netz_ziel_km, k2 = (H.netz_km + H.netz_bis2027_km) / H.netz_ziel_km;
      const hd = el('div', 'pipe-h'); hd.append(el('b', null, 'Wasserstoff-Kernnetz'), el('span', null, `${nf(H.netz_km, 0)} von ${nf(H.netz_ziel_km, 0)} km in Betrieb (${nf(k * 100, 0)} %), fertig bis ${H.netz_ziel_jahr}`));
      const tube = el('div', 'tube'); const fl = el('div', 'flow'); fl.style.setProperty('--w', k * 100 + '%'); const nx = el('div', 'next'); nx.style.left = k * 100 + '%'; nx.style.width = (k2 - k) * 100 + '%';
      tube.append(nx, fl); const mk = el('span', 'mk', `+${nf(H.netz_bis2027_km, 0)} km bis Ende 2027`); mk.style.left = k2 * 100 + '%';
      p.append(hd, tube, mk);
    }
  }
  /* Farben des Wasserstoffs: Energiekosten je kg (live) und Herkunft der Weltproduktion */
  const H2C = je({ gruen: '#3ddc74', grau: '#a3a3b0', blau: '#3d7bff', tuerkis: '#2fd6c8', schwarz: '#4a4038', co2: '#ec2b3a', ccs: '#ffb98a' });
  function drawH2Cost() {
    const box = $('#h2cost'); if (!box) return;
    const da = S.preis && S.preis.rows.length ? d3.mean(S.preis.rows, (r) => +r.preis) : +(kRow('boerse') || {}).wert;
    const ttf = +(kRow('ttf') || {}).wert, co2 = +(kRow('co2') || {}).wert || 0; if (!da || !ttf) return;
    const R = [
      ['Grün', 'Elektrolyse mit Strom', [[da * 55 / 1000, H2C.gruen, 'Strom']]],
      ['Grau', 'Erdgas, Dampfreformierung', [[ttf * .05, H2C.grau, 'Erdgas'], [co2 * .009, H2C.co2, 'CO₂-Preis']]],
      ['Blau', 'wie grau, CO₂ wird abgeschieden und gespeichert', [[ttf * .055, H2C.blau, 'Erdgas'], [co2 * .0009, H2C.co2, 'CO₂-Preis (Rest)'], [.4, H2C.ccs, 'CO₂-Transport und Speicherung']]],
      ['Türkis', 'Methanpyrolyse: Erdgas wird zu Wasserstoff und festem Kohlenstoff', [[ttf * .055, H2C.tuerkis, 'Erdgas'], [da * 12 / 1000, H2C.gruen, 'Strom für Prozesswärme']]],
      ['Schwarz/Braun', 'Kohlevergasung', [[MO.kohle_th * .06, H2C.schwarz, 'Kohle'], [co2 * .019, H2C.co2, 'CO₂-Preis']]],
    ];
    const mx = Math.max(...R.map((r) => d3.sum(r[2], (p) => p[0]))) * 1.05; box.replaceChildren();
    R.forEach(([n, d, parts], ix) => {
      const row = el('div', 'hc'); const lab = el('div', 'hc-l'); lab.append(el('b', null, n), el('span', null, d));
      const bar = el('div', 'hc-bar'); parts.forEach(([v, c, t], j) => { const i = el('i'); i.style.background = c; i.style.setProperty('--w', v / mx * 100 + '%'); i.style.transitionDelay = ix * 120 + j * 100 + 'ms'; i.title = `${t}: ${nf(v, 2)} €/kg`; bar.append(i); });
      const val = el('div', 'hc-v'); val.append(el('b', null, nf(d3.sum(parts, (p) => p[0]), 2)), el('small', null, '€/kg'));
      row.append(lab, bar, val); box.append(row);
    });
    const lg = el('div', 'legend'); [[H2C.co2, 'CO₂-Preis'], [H2C.ccs, 'CO₂-Speicherung']].forEach(([c, t]) => { const s = el('span'); const i = el('i'); i.style.background = c; s.append(i, t); lg.append(s); }); box.append(lg);
    const g = R[0][2][0][0], gr = d3.sum(R[1][2], (p) => p[0]), f = g / gr; const s = el('p', 'hc-s'); s.textContent = f >= 1.05 ? `Grüner Wasserstoff kostet heute etwa ${nf(f, 1)}-mal so viel wie grauer.` : f <= .95 ? 'Heute ist grüner Wasserstoff bei den Energiekosten sogar günstiger als grauer.' : 'Heute kosten grüner und grauer Wasserstoff bei der Energie etwa gleich viel.'; box.append(s);
    drawH2Mix();
    const nt = $('#h2cost-note'); if (nt) nt.textContent = `Annahmen je kg: grün 55 kWh Strom (Börse heute Ø ${nf(da, 0)} €/MWh); grau 50 kWh Erdgas (TTF ${nf(ttf, 0)} €/MWh) und 9 kg CO₂ (${nf(co2, 0)} €/t); blau 10 % mehr Gas, 90 % des CO₂ abgeschieden, Speicherung ~0,40 €/kg; türkis 55 kWh Erdgas und 12 kWh Strom, Kohlenstoff ohne Erlös; Kohle 60 kWh (${MO.kohle_th} €/MWh) und 19 kg CO₂. Herkunft: IEA Global Hydrogen Review, gerundet.`;
  }
  function drawH2Mix() {
    const box = $('#h2mix'); if (!box) return; box.replaceChildren();
    const MIX = [['Erdgas (grau)', 62, H2C.grau], ['Kohle (schwarz/braun)', 21, H2C.schwarz], ['Nebenprodukt aus Raffinerien und Chemie', 16, '#a8743f'], ['emissionsarm (grün, blau)', 1, H2C.gruen]];
    box.append(el('h4', null, 'Weltproduktion: rund 100 Mio. t pro Jahr'));
    const bar = el('div', 'stack'); MIX.forEach(([n, v, c], i) => { const s = el('i'); s.style.width = v + '%'; s.style.background = c; s.style.transitionDelay = i * 60 + 'ms'; s.title = n; bar.append(s); });
    const ul = el('ul', 'rows'); MIX.forEach(([n, v, c]) => { const li = el('li'); const sw = el('span', 'sw'); sw.style.background = c; li.append(sw, el('span', 'n', n), el('span', 'p', v < 2 ? 'unter 1 %' : 'rund ' + v + ' %')); ul.append(li); });
    const sh = el('div', 'share'); sh.append(bar, ul); box.append(sh);
    box.append(el('h4', null, 'Weitere Farben'));
    const F = [['#ffd60a', 'Gelb', 'Elektrolyse mit Netzstrom, also dem normalen Strommix'], ['#ff7bc0', 'Pink', 'Elektrolyse mit Strom aus Kernkraft'], ['#ff8a1f', 'Orange', 'aus Abfall und Biomasse, etwa mit Strom aus Müllverbrennung'], ['#f2f2f6', 'Weiß', 'natürlich im Untergrund vorkommend, wird gerade erst erkundet']];
    const fl = el('ul', 'h2-more'); F.forEach(([c, n, d]) => { const li = el('li'); const sw = el('span', 'sw'); sw.style.background = c; li.append(sw, el('b', null, n), el('span', null, d)); fl.append(li); }); box.append(fl);
  }


  /* E-Mobilität */
  /* Auto in Seitenansicht: Karosserie mit ausgesparten Fenstern, zwei Räder */
  const CAR_SVG = (cls) => `<svg viewBox="0 0 32 17" aria-hidden="true"><path class="body" fill-rule="evenodd" d="M1.5 11.6V9.2c0-.9.6-1.6 1.5-1.8l5-.8 3.9-3.9c.6-.6 1.4-.9 2.3-.9h7.4c1 0 1.8.4 2.4 1.2l2.7 3.5 3.3.7c.8.2 1.4.9 1.4 1.7v2.7c0 .6-.4 1-1 1h-1.6a3.3 3.3 0 0 0-6.5 0H10.6a3.3 3.3 0 0 0-6.5 0H2.5c-.6 0-1-.4-1-1ZM12.7 3.9 9.9 6.7h6.6V3.9h-3.8Zm5.1 0v2.8h6.9l-2.2-2.5c-.2-.2-.5-.3-.8-.3h-3.9Z"/>${cls === 'bev' ? '<path class="bolt" d="m16.6 7.8-1.9 2.6h1.4l-.6 2 2-2.7H16l.6-1.9Z"/>' : ''}<circle class="wh" cx="7.35" cy="12.9" r="2.6"/><circle class="wh" cx="24.6" cy="12.9" r="2.6"/><circle class="hub" cx="7.35" cy="12.9" r="1"/><circle class="hub" cx="24.6" cy="12.9" r="1"/></svg>`;
  /* Erneuerbare je Bereich als Glastanks (UBA/AGEE-Stat, vorläufig) */
  const EES = {
    stand: '2025, vorläufig', quelle: 'Umweltbundesamt / AGEE-Stat',
    rows: [
      { name: 'Strom', v: 55.1, vj: 54.4, txt: 'Wind, Sonne, Biomasse und Wasser. Das Ziel für 2030 sind 80 %.' },
      { name: 'Wärme und Kälte', v: 19.0, vj: 18.2, mix: [['Holz und Biomasse', 175, 'bio'], ['Wärmepumpen, Erdwärme', 25, 'wp'], ['Solarthermie', 9, 'solar']], txt: '210 TWh erneuerbare Wärme, davon:' },
      { name: 'Verkehr', v: 8.0, vj: 7.4, txt: '48 TWh, vor allem Biokraftstoffe im Diesel und Benzin, dazu Ökostrom für Bahn und E-Autos.' },
      { name: 'Gesamt', v: 23.8, vj: 22.5, txt: 'Anteil an der gesamten Energie, die Deutschland verbraucht.' },
    ],
  };
  /* Glastank. Ohne Schichten färbt der Füllstand (rot bis grün); sch = [[Anteil in %, Farbe, Beschriftung], …] von unten nach oben */
  function tankFig(v, aria, ix, sch) {
    sch = sch && sch.filter((r) => r[0] > 0); const farbe = sch && sch.length ? sch[sch.length - 1][1] : wert(v / 100), voll = sch && sch.length > 1;
    const W = 160, X0 = 22, X1 = 138, RX = (X1 - X0) / 2, RY = 10, TOP = 26, BOT = 222, H = BOT - TOP;
    const lvl = BOT - H * v / 100;
    const svg = sv('svg', { viewBox: `0 0 ${W} 250`, role: 'img', 'aria-label': aria });
    const defs = sv('defs', {}, svg); const cid = nid('tc'), gid = nid('tg'), sid = nid('ts');
    const body = `M${X0},${TOP} a${RX},${RY} 0 0 1 ${2 * RX},0 V${BOT} a${RX},${RY} 0 0 1 ${-2 * RX},0 Z`;
    sv('path', { d: body }, sv('clipPath', { id: cid }, defs));
    const lg = sv('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: BOT, y2: BOT + Math.max(20, BOT - lvl) }, defs);
    sv('stop', { offset: 0, 'stop-color': farbe }, lg); sv('stop', { offset: 1, 'stop-color': d3.color(farbe).darker(2.6), 'stop-opacity': .9 }, lg);
    const sg = sv('linearGradient', { id: sid, x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
    [[0, .0], [.12, .16], [.3, .03], [.8, 0], [1, .1]].forEach(([o, a]) => sv('stop', { offset: o, 'stop-color': '#fff', 'stop-opacity': a }, sg));
    sv('path', { d: body, fill: WS(.035), stroke: WS(.18), 'stroke-width': 1.2 }, svg);
    const cl = sv('g', { 'clip-path': `url(#${cid})` }, svg);
    const lv = sv('g', { class: 'lv', style: `--lv:${lvl - BOT}px` }, cl);
    const wave = (amp, len, y0) => { let d = `M${X0 - len * 2},${BOT + y0}`; for (let x = X0 - len * 2; x < X1 + len * 2; x += len) d += ` q${len / 4},${-amp} ${len / 2},0 t${len / 2},0`; return d + ` V${BOT + 260} H${X0 - len * 2} Z`; };
    sv('path', { class: 'wv w2', d: wave(3, 46, -1), style: '--wl:-46px', fill: farbe, opacity: .35 }, sv('g', {}, lv));
    sv('path', { class: 'wv', d: wave(2.4, 58, 1), style: '--wl:-58px', fill: voll ? farbe : `url(#${gid})` }, sv('g', {}, lv));
    if (voll) { let y = BOT; sch.slice().reverse().forEach(([a, c, n], i, all) => { const h = H * a / 100; if (i) { sv('rect', { x: X0 - 4, y, width: X1 - X0 + 8, height: i === all.length - 1 ? h + 260 : h, fill: c }, lv); sv('rect', { x: X0 - 4, y: y - .6, width: X1 - X0 + 8, height: 1.2, fill: 'rgba(0,0,0,.25)' }, lv); } if (n && h > 22) sv('text', { x: W / 2, y: y + h / 2 + 5, class: 'lval' }, lv).textContent = n; y += h; }); }
    if (v <= 0) lv.remove();
    sv('rect', { x: X0, y: TOP - RY, width: X1 - X0, height: H + 2 * RY, fill: `url(#${sid})` }, cl);
    [25, 50, 75].forEach((p) => { const y = BOT - H * p / 100; sv('path', { d: `M${X0},${y} a${RX},${RY} 0 0 0 ${2 * RX},0`, fill: 'none', stroke: WS(.12), 'stroke-dasharray': '2 4' }, svg); const tx = sv('text', { x: X1 + 6, y: y + 3, class: 'tk' }, svg); tx.textContent = p; });
    sv('path', { d: `M${X0},${TOP} a${RX},${RY} 0 0 0 ${2 * RX},0`, fill: 'none', stroke: WS(.18), 'stroke-width': 1.2 }, svg);
    sv('ellipse', { cx: W / 2, cy: BOT + 18, rx: RX + 8, ry: 5, fill: SH(.35) }, svg);
    const fig = el('div', 'tk-fig'); fig.append(svg); fig.style.setProperty('--d', ix * 160 + 'ms'); return fig;
  }
  function drawEESek() {
    const box = $('#ee-sek'); if (!box || box.childElementCount) return;
    EES.rows.forEach((r, i) => {
      const t = el('div', 'tank');
      const top = el('div', 'top'); const b = el('b', null, nf(r.v, 1)); b.append(el('small', null, '%')); top.append(el('span', null, r.name), b);
      const d = r.v - r.vj; const dl = el('div', 'c2 ' + (d >= 0 ? 't-gut' : 't-schlecht'), `${d >= 0 ? '+' : '−'}${nf(Math.abs(d), 1)} Prozentpunkte zu 2024`);
      t.append(tankFig(r.v, `${r.name}: ${nf(r.v, 1)} Prozent erneuerbar`, i), top, dl, el('p', 'ees-t', r.txt));
      if (r.mix) {
        const tot = d3.sum(r.mix, (m) => m[1]); const bar = el('div', 'ees-bar'); const lg = el('ul', 'ees-lg');
        r.mix.forEach(([n, w, k], j) => { const s = el('i'); s.style.flex = w; s.style.background = ET[k]; s.title = `${n}: ${w} TWh`; bar.append(s); const li = el('li'); const dot = el('i'); dot.style.background = ET[k]; li.append(dot, `${n} `, el('b', null, nf(w / tot * 100, 0) + ' %')); lg.append(li); });
        t.append(bar, lg);
      }
      box.append(t);
    });
    box.after(el('p', 'note', `Anteil Erneuerbarer am Verbrauch je Bereich, ${EES.stand}.`));
  }

  /* Elektrisch unterwegs: Pkw, Bus, Lkw, Bahn */
  /* Symbole: Phosphor Icons (duotone, MIT-Lizenz) */
  const MODI = [
    { k: 'bus', name: 'Busse', bg: 'M48,184H88v24a8,8,0,0,1-8,8H56a8,8,0,0,1-8-8Zm120,24a8,8,0,0,0,8,8h24a8,8,0,0,0,8-8V184H168ZM48,72v40H208V72Z', fg: 'M184,32H72A32,32,0,0,0,40,64V208a16,16,0,0,0,16,16H80a16,16,0,0,0,16-16V192h64v16a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16V64A32,32,0,0,0,184,32ZM56,176V120H200v56Zm0-96H200v24H56ZM72,48H184a16,16,0,0,1,16,16H56A16,16,0,0,1,72,48Zm8,160H56V192H80Zm96,0V192h24v16Zm-72-60a12,12,0,1,1-12-12A12,12,0,0,1,104,148Zm72,0a12,12,0,1,1-12-12A12,12,0,0,1,176,148Zm72-68v24a8,8,0,0,1-16,0V80a8,8,0,0,1,16,0ZM24,80v24a8,8,0,0,1-16,0V80a8,8,0,0,1,16,0Z' },
    { k: 'lkw', name: 'Lkw und Transporter', bg: 'M248,120v64a8,8,0,0,1-8,8H216a24,24,0,0,0-48,0H104a24,24,0,0,0-48,0H32a8,8,0,0,1-8-8V144H184V120Z', fg: 'M255.42,117l-14-35A15.93,15.93,0,0,0,226.58,72H192V64a8,8,0,0,0-8-8H32A16,16,0,0,0,16,72V184a16,16,0,0,0,16,16H49a32,32,0,0,0,62,0h50a32,32,0,0,0,62,0h17a16,16,0,0,0,16-16V120A7.94,7.94,0,0,0,255.42,117ZM192,88h34.58l9.6,24H192ZM32,72H176v64H32ZM80,208a16,16,0,1,1,16-16A16,16,0,0,1,80,208Zm81-24H111a32,32,0,0,0-62,0H32V152H176v12.31A32.11,32.11,0,0,0,161,184Zm31,24a16,16,0,1,1,16-16A16,16,0,0,1,192,208Zm48-24H223a32.06,32.06,0,0,0-31-24V128h48Z' },
    { k: 'bahn', name: 'Bahn', bg: 'M208,72v56H48V72Z', fg: 'M184,24H72A32,32,0,0,0,40,56V184a32,32,0,0,0,32,32h8L65.6,235.2a8,8,0,1,0,12.8,9.6L100,216h56l21.6,28.8a8,8,0,1,0,12.8-9.6L176,216h8a32,32,0,0,0,32-32V56A32,32,0,0,0,184,24ZM56,120V80h64v40Zm80-40h64v40H136ZM72,40H184a16,16,0,0,1,16,16v8H56V56A16,16,0,0,1,72,40ZM184,200H72a16,16,0,0,1-16-16V136H200v48A16,16,0,0,1,184,200ZM96,172a12,12,0,1,1-12-12A12,12,0,0,1,96,172Zm88,0a12,12,0,1,1-12-12A12,12,0,0,1,184,172Z' },
    { k: 'luft', name: 'Luftverkehr', bg: 'M209,81l-33,31,32,88-24,24-48-72-24,24v24L88,224,72,184,32,168l24-24H80l24-24L32,72,56,48l88,32,31-33A24,24,0,0,1,209,81Z', fg: 'M185.33,114.21l29.14-27.43.17-.16a32,32,0,0,0-45.26-45.26l-.16.17L141.79,70.67l-83-30.2a8,8,0,0,0-8.39,1.86l-24,24a8,8,0,0,0,1.22,12.31l63.89,42.59L76.69,136H56a8,8,0,0,0-5.65,2.34l-24,24A8,8,0,0,0,29,175.42l36.82,14.73,14.7,36.75.06.16a8,8,0,0,0,13.18,2.47l23.87-23.88A8,8,0,0,0,120,200V179.31l14.76-14.76,42.59,63.89a8,8,0,0,0,12.31,1.22l24-24a8,8,0,0,0,1.86-8.39Zm-.07,97.23-42.59-63.89A8,8,0,0,0,136.8,144a7.09,7.09,0,0,0-.79,0,8,8,0,0,0-5.66,2.34l-24,24A8,8,0,0,0,104,176v20.69L90.93,209.76,79.43,181A8,8,0,0,0,75,176.57l-28.74-11.5L59.32,152H80a8,8,0,0,0,5.66-2.34l24-24a8,8,0,0,0-1.22-12.32L44.56,70.74l13.5-13.49,83.22,30.26a8,8,0,0,0,8.56-2l30.94-32.88A16,16,0,0,1,203.4,75.22l-32.87,30.94a8,8,0,0,0-2,8.56l30.26,83.22Z' },
  ];
  const BOLT = 'M213.85,125.46l-112,120a8,8,0,0,1-13.69-7l14.66-73.33L45.19,143.49a8,8,0,0,1-3-13l112-120a8,8,0,0,1,13.69,7L153.18,90.9l57.63,21.61a8,8,0,0,1,3,12.95Z';
  function drawModi() {
    const box = $('#modi'); if (!box) return; const E = S.zk && S.zk.emob; box.replaceChildren();
    const M = (E && E.modi) || {};
    const val = { bus: M.bus, lkw: M.lkw, bahn: M.bahn, luft: M.luft };
    MODI.forEach((m, i) => {
      const d = val[m.k]; if (!d) return;
      const c = el('div', 'mode'); c.style.setProperty('--d', i * 90 + 'ms');
      const ic = sv('svg', { viewBox: '0 0 256 256', class: 'mode-ic', 'aria-hidden': 'true' });
      const g = sv('g', { class: 'veh' }, ic); sv('path', { d: m.bg, class: 'bg' }, g); sv('path', { d: m.fg, class: 'fg' }, g);
      const bw = sv('g', { class: 'bolt-w' }, ic); sv('path', { d: BOLT, class: 'bolt', transform: 'translate(176 -8) scale(.36)' }, bw);
      const hd = el('div', 'mode-h'); hd.append(el('span', null, m.name), el('small', null, d.st || ''));
      const big = el('div', 'mode-big', d.big);
      const bar = el('div', 'mode-bar'); const f = el('i'); f.style.width = Math.max(1.5, d.v) + '%'; bar.append(f);
      const bl = el('div', 'mode-bl'); bl.append(el('span', null, d.bar), el('b', null, nf(d.v, d.v < 10 ? 1 : 0) + ' %'));
      c.append(ic, hd, big, el('p', 'mode-l1', d.l1), bl, bar, el('p', 'mode-l2', d.l2)); box.append(c);
    });
    const q = $('#modi-q'); if (q) q.textContent = 'Quellen: Kraftfahrt-Bundesamt, Bundesverkehrsministerium, Bundesregierung (Drucksache 21/7861), Deutsche Bahn, EU-Verordnung ReFuelEU Aviation.';
  }

  /* Wie viel Ökostrom im Verkehr steckt */
  function drawGruen() {
    const box = $('#gruen'); if (!box) return; box.replaceChildren(); const G2 = S.zk && S.zk.emob && S.zk.emob.gruen; if (!G2) return;
    const ee = kRow('ee_heute'); const rows = G2.rows.slice();
    if (ee) rows.splice(1, 0, { name: 'Strom im Netz heute', v: +ee.wert, live: true, txt: 'Wer heute an einer normalen Steckdose lädt' });
    rows.forEach((r, i) => {
      const voll = !r.bis && r.v > 100; // mehr Ökostrom als Verbrauch: Batterie ist randvoll, der Überschuss steht darin
      const li = el('div', 'gr-r' + (voll ? ' voll' : '') + (r.live ? ' gr-live' : '') + (r.hi ? ' hi' : '')); li.style.setProperty('--d', i * 70 + 'ms');
      const n = el('div', 'gr-n'); n.append(el('b', null, r.name), el('span', null, r.txt || ''));
      /* ein einziger Balken: fester Teil bis zum unteren Wert, gestreift bis zum oberen, nahtlos */
      const bt = el('div', 'gr-bt'); const f = el('i', 'f' + (r.bis ? ' rng' : '')); f.style.setProperty('--w', Math.min(100, r.bis || r.v) / 100); if (r.bis) f.style.setProperty('--s', r.v / r.bis * 100 + '%'); bt.append(f); if (voll) bt.append(el('span', 'gr-plus', `+${nf(r.v - 100, 1)} % Überschuss`));
      const p = el('div', 'gr-p', r.bis ? `${nf(r.v, 0)}–${nf(r.bis, 0)} %` : nf(r.v, r.v % 1 ? 1 : 0) + ' %');
      li.append(n, bt, p); box.append(li);
    });
    const nt = $('#gruen-note'); if (nt) nt.textContent = G2.note;
  }

  function drawEV() {
    const box = $('#evgrid'); const E = S.zk && S.zk.emob; if (!box || !E) return;
    const nb = Math.round(E.anteil_bev), np = Math.round(E.anteil_phev); box.replaceChildren();
    for (let i = 0; i < 100; i++) { const k = i < nb ? 'bev' : i < nb + np ? 'phev' : 'ice'; const c = el('span', k); c.innerHTML = CAR_SVG(k); c.style.setProperty('--d', (i < nb ? i * 18 : 700 + i * 6) + 'ms'); box.append(c); }
    box.setAttribute('role', 'img'); box.setAttribute('aria-label', `${nb} von 100 Neuwagen rein elektrisch, ${np} Plug-in-Hybride`);
    legendSet('#ev-legend', [[C.green, `Rein elektrisch ${nf(E.anteil_bev, 1)} %`], [wert(.52), `Plug-in-Hybrid ${nf(E.anteil_phev, 1)} %`], ['#b8343f', 'Benzin, Diesel, Hybrid ohne Stecker']]);
    const sb = $('#ev-sub'); if (sb) sb.textContent = `Im ${E.monat} waren ${nb} von 100 neuen Pkw reine E-Autos, ein Jahr zuvor ${nf(E.vorjahr_monat, 0)}. Seit Januar ${nf(E.jahr_bev, 0)} E-Autos (${nf(E.jahr_anteil, 1)} %).`;
    const tg = $('#ev-tag'); if (tg) tg.textContent = E.monat;
  }
  function drawEVB() {
    const box = $('#evb'); const E = S.zk && S.zk.emob; if (!box || !E) return; box.replaceChildren();
    const k = E.bestand_bev / E.ziel_bev; const big = el('div', 'sek-big'); const b = el('b', null, nf(E.bestand_bev / 1e6, 2)); b.append(el('small', null, 'Mio.')); big.append(b);
    const tr = el('div', 'evb-track'); const fi = el('i'); fi.style.setProperty('--w', k * 100 + '%'); tr.append(fi); const zl = el('div', 'evb-s'); zl.append(el('span', null, '0'), el('span', null, `Ziel ${E.ziel_jahr}: ${nf(E.ziel_bev / 1e6, 0)} Mio.`));
    const now = new Date(), end = new Date(E.ziel_jahr + '-12-31'); const mon = Math.max(1, (end - now) / (30.44 * 864e5)); const need = (E.ziel_bev - E.bestand_bev) / mon;
    const ul = el('ul', 'sek-f');
    [`${nf(E.bestand_bev / E.bestand_pkw * 100, 1)} % aller Pkw fahren rein elektrisch, also etwa jedes ${nf(Math.round(E.bestand_pkw / E.bestand_bev), 0)}. Auto.`,
     `Für das Ziel bräuchte es ab jetzt rund ${nf(Math.round(need / 1000) * 1000, 0)} neue E-Autos pro Monat. Im ${E.monat} waren es ${nf(E.neu_bev, 0)}.`,
     `Dazu kommen ${nf(E.bestand_phev / 1e6, 2)} Mio. Plug-in-Hybride.`].forEach((t) => ul.append(el('li', null, t)));
    box.append(big, el('div', 'sek-share', `${nf(k * 100, 0)} % des Ziels erreicht`), tr, zl, ul);
    const tg = $('#evb-tag'); if (tg) tg.textContent = 'Stand ' + E.bestand_stand;
  }
  function drawKm100() {
    const box = $('#km100'); const E = S.zk && S.zk.emob; if (!box || !E) return;
    const ks = S.ks && S.ks.reihe && S.ks.reihe[S.ks.reihe.length - 1]; const hh = +(kRow('strom_hh') || {}).wert;
    const rs = []; if (ks) { rs.push(['Benziner', `${nf(E.verbrauch_l, 1)} l Super × ${nf(ks.super, 2)} €`, E.verbrauch_l * ks.super]); rs.push(['Diesel', `5,5 l × ${nf(ks.diesel, 2)} €`, 5.5 * ks.diesel]); }
    if (hh) rs.push(['E-Auto, zu Hause', `${E.verbrauch_kwh} kWh × ${nf(hh, 0)} ct`, E.verbrauch_kwh * hh / 100]);
    rs.push(['E-Auto, Schnelllader', `${E.verbrauch_kwh} kWh × ${E.schnellladen_ct} ct`, E.verbrauch_kwh * E.schnellladen_ct / 100]);
    const kmin = Math.min(...rs.map((r) => r[2])), kmax = Math.max(...rs.map((r) => r[2])), mx = kmax * 1.05; rs.forEach((r) => { r[3] = wert(1 - (r[2] - kmin) / (kmax - kmin || 1)); }); box.replaceChildren();
    rs.forEach(([n, d, v, c], i) => { const row = el('div', 'hc'); const lab = el('div', 'hc-l'); lab.append(el('b', null, n), el('span', null, d)); const bar = el('div', 'hc-bar'); const it = el('i'); it.style.background = c; it.style.setProperty('--w', v / mx * 100 + '%'); it.style.transitionDelay = i * 120 + 'ms'; bar.append(it); const val = el('div', 'hc-v'); val.append(el('b', null, nf(v, 2)), el('small', null, '€')); row.append(lab, bar, val); box.append(row); });
    const nt = $('#km100-note'); if (nt) nt.textContent = `Typische Kompaktwagen: ${nf(E.verbrauch_l, 1)} l Benzin, 5,5 l Diesel oder ${E.verbrauch_kwh} kWh Strom auf 100 km. Schnellladen zum typischen Ad-hoc-Tarif.`;
  }
  function drawLade() {
    const box = $('#lade'); const E = S.zk && S.zk.emob; if (!box || !E) return; box.replaceChildren();
    [['Öffentliche Ladepunkte', nf(E.ladepunkte, 0), DASH.abw(`${E.lade_plus < 0 ? '−' : '+'}${nf(Math.abs(E.lade_plus), 1)} % in einem Jahr`, 1)], ['davon Schnelllader', nf(E.schnell, 0), `${nf(E.schnell / E.ladepunkte * 100, 0)} %, über 22 kW`], ['Ladeleistung gesamt', nf(E.ladeleistung_gw, 1) + ' GW', 'so viel wie rund 7 große Kraftwerksblöcke'], ['E-Autos je Ladepunkt', nf(E.bestand_bev / E.ladepunkte, 0), 'die meisten laden zu Hause oder bei der Arbeit']].forEach(([a, b, c]) => { const d = el('div'), e = el('em'); e.append(c); d.append(el('span', null, a), el('b', null, b), e); box.append(d); });
    const tg = $('#lade-tag'); if (tg) tg.textContent = 'Stand ' + E.lade_stand;
  }


  /* =============== Wie das Stromnetz tickt =============== */
  /* Gemeinsamer Takt für alle drehenden Rotoren: läuft nur, solange ein Rotor sichtbar ist */
  const ROT = []; let rotRAF = 0, rotLast = 0;
  const rotIO = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { e.target.__vis = e.isIntersecting; if (e.isIntersecting) rotStart(); })) : null;
  function rotAdd(g, cx, cy, speed) { const o = { g, cx, cy, speed, a: Math.random() * 120 }; ROT.push(o); const host = g.ownerSVGElement || g; host.__vis = !rotIO; if (rotIO) rotIO.observe(host); rotStart(); return o; }
  function rotStart() { if (!rotRAF && MOTION) { rotLast = performance.now(); rotRAF = requestAnimationFrame(rotTick); } }
  function rotTick(now) {
    if (!MOTION) { rotRAF = 0; return; }
    const dt = Math.min(.1, (now - rotLast) / 1000); rotLast = now; let any = false;
    for (let i = ROT.length - 1; i >= 0; i--) { const o = ROT[i]; if (!o.g.isConnected) { ROT.splice(i, 1); continue; } const host = o.g.ownerSVGElement; if (!host || !host.__vis) continue; any = true;
      o.cur = o.cur == null ? o.speed : o.cur + (o.speed - o.cur) * Math.min(1, dt * 2.5); o.a = (o.a + o.cur * dt) % 360; o.g.setAttribute('transform', `rotate(${o.a.toFixed(2)} ${o.cx} ${o.cy})`); }
    rotRAF = any && !document.hidden ? requestAnimationFrame(rotTick) : 0;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) rotStart(); });
  /* Windrad: Turm, Gondel, drei Flügel. Gibt die Rotorgruppe zurück. */
  function turbine(svg, x, yb, h, op = 1) {
    const g = sv('g', { class: 'wt', opacity: op }, svg); const hy = yb - h, w0 = h * .035, w1 = h * .018;
    sv('path', { d: `M${x - w0},${yb} L${x - w1},${hy} L${x + w1},${hy} L${x + w0},${yb} Z`, class: 'wt-tower' }, g);
    sv('rect', { x: x - h * .03, y: hy - h * .025, width: h * .075, height: h * .045, rx: h * .015, class: 'wt-nac' }, g);
    const r = sv('g', { class: 'wt-rot' }, g); const L = h * .52;
    [0, 120, 240].forEach((a) => sv('path', { d: `M${x},${hy} C${x + L * .06},${hy - L * .3} ${x + L * .05},${hy - L * .85} ${x + L * .012},${hy - L} L${x - L * .02},${hy - L * .9} C${x - L * .03},${hy - L * .5} ${x - L * .03},${hy - L * .2} ${x},${hy} Z`, class: 'wt-blade', transform: `rotate(${a} ${x} ${hy})` }, r));
    sv('circle', { cx: x, cy: hy, r: h * .028, class: 'wt-hub' }, g);
    return { r, cx: x, cy: hy };
  }
  const serLast = () => { const s = S.mix && S.mix.series; if (!s || !s.length) return null; for (let i = s.length - 1; i >= 0; i--) if (s[i].last != null) return s[i]; return s[s.length - 1]; };
  const windSpeed = (gw) => gw < .3 ? 0 : 25 + Math.min(1, gw / 50) * 300; /* Grad pro Sekunde */

  /* Kopf: drei Windräder und eine Sonne, live nach aktueller Erzeugung */
  let SC = null;
  function drawScene() {
    const box = $('#scene'); const r = serLast(); if (!box || !r) return;
    const wind = r.wind || 0, solar = r.solar || 0;
    if (!SC || !SC.svg.isConnected) {
      box.replaceChildren(); const W = 420, H = 120; const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMinYMax meet' }); box.append(svg);
      const defs = sv('defs', {}, svg); const sg = sv('radialGradient', { id: 'sun-g' }, defs); sv('stop', { offset: 0, 'stop-color': '#fff6c8' }, sg); sv('stop', { offset: .35, 'stop-color': '#f2ea32', 'stop-opacity': .9 }, sg); sv('stop', { offset: 1, 'stop-color': '#ff7a1a', 'stop-opacity': 0 }, sg);
      const sun = sv('g', { class: 'sun-g' }, svg); const glow = sv('circle', { cx: 350, cy: 34, r: 34, fill: 'url(#sun-g)', class: 'sun-glow' }, sun); const core = sv('circle', { cx: 350, cy: 34, r: 9, class: 'sun-core' }, sun);
      const moon = sv('path', { d: 'M356 22a13 13 0 1 0 6 23 11 11 0 1 1-6-23Z', class: 'moon' }, svg);
      sv('path', { d: `M0 ${H - 6} Q 90 ${H - 22} 180 ${H - 10} T 420 ${H - 12} V ${H} H 0 Z`, class: 'hill' }, svg);
      const ts = [[60, H - 8, 92, .55], [140, H - 12, 108, .8], [225, H - 9, 84, .65]].map(([x, y, h, o]) => turbine(svg, x, y, h, o));
      SC = { svg, glow, core, moon, rot: ts.map((t, i) => rotAdd(t.r, t.cx, t.cy, 0)) };
    }
    SC.rot.forEach((o, i) => { o.speed = windSpeed(wind) * (1 + i * .08); });
    const sf = Math.min(1, solar / 45); SC.glow.setAttribute('r', 12 + sf * 34); SC.glow.style.opacity = solar > .3 ? .35 + sf * .65 : 0; SC.core.style.opacity = solar > .3 ? 1 : 0; SC.moon.style.opacity = solar > .3 ? 0 : .85;
    const cap = $('#scene-cap'); if (cap) cap.innerHTML = `<i class="d-w"></i>Wind <b>${nf(wind, 1)} GW</b><i class="d-s"></i>Sonne <b>${nf(solar, 1)} GW</b><span>Stand ${r.t} Uhr</span>`;
  }

  /* Stromfluss: Quellen → Netz → Verbraucher */
  const SRC = () => [['wind', 'Wind', ET.wind], ['solar', 'Sonne', ET.solar], ['bio', 'Biomasse & Wasser', ET.bio], ['gas', 'Erdgas', ET.gas], ['bk', 'Braunkohle', ET.bk], ['sk', 'Steinkohle', ET.sk], ['kohle', 'Kohle', ET.kohle], ['rest', innerWidth < 600 ? 'Sonstige' : 'Öl, Müll & Sonstige', ET.sonst], ['imp', 'Import', ET.imp]];
  function flowVals(mode) {
    const s = S.mix && S.mix.series; if (!s || !s.length) return null;
    const rs = mode === 'tag' ? s.filter((r) => r.last != null) : [serLast()]; if (!rs.length || !rs[0]) return null;
    const avg = (k) => d3.mean(rs, (r) => +(r[k] || 0)); const v = {}; ['wind', 'solar', 'bio', 'gas', 'kohle', 'rest', 'bk', 'sk', 'pump', 'last'].forEach((k) => { v[k] = avg(k); });
    if (v.bk + v.sk > .05) v.kohle = 0; else { v.bk = 0; v.sk = 0; }
    const gen = v.wind + v.solar + v.bio + v.gas + v.kohle + v.bk + v.sk + v.rest; const pump = Math.abs(v.pump || 0);
    const net = (v.last || gen) + pump - gen; v.imp = Math.max(0, net); v.exp = Math.max(0, -net); v.pumpL = pump;
    return { v, t: mode === 'tag' ? `heute 00:00–${rs[rs.length - 1].t} Uhr, Mittel` : `${rs[0].t} Uhr` };
  }
  S.skMode = 'jetzt'; S.grMode = 'jetzt';
  function segInit(id, key, redraw) {
    const seg = $(id); if (!seg || seg.__init) return; seg.__init = true; const ind = $('.seg-ind', seg);
    const mv = () => { const b = seg.querySelector('[aria-selected="true"]'); if (!b || !ind) return; ind.style.width = b.offsetWidth + 'px'; ind.style.left = '4px'; ind.style.transform = `translateX(${b.offsetLeft - 4}px)`; };
    $$('button', seg).forEach((b) => b.addEventListener('click', () => { $$('button', seg).forEach((x) => x.setAttribute('aria-selected', String(x === b))); S[key] = b.dataset.v; redraw(); mv(); }));
    requestAnimationFrame(mv); addEventListener('resize', mv); document.fonts && document.fonts.ready.then(mv);
  }
  function drawSankey() {
    const box = $('#c-sankey'); if (!box) return; segInit('#sk-seg', 'skMode', drawSankey);
    const F = flowVals(S.skMode); if (!F) { box.replaceChildren(el('p', 'err', 'Daten zum Strommix fehlen gerade.')); return; }
    const narrow = box.clientWidth < 600; const SN = { bio: narrow ? 'Biomasse' : 'Biomasse & Wasser', rest: 'Sonstige' };
    const v = F.v; const L = SRC().filter(([k]) => v[k] > .05).map(([k, n, c]) => ({ k, n: SN[k] || n, c, v: v[k] }));
    const tot = d3.sum(L, (d) => d.v); const sek = (S.vb && S.vb.strom_sektoren && S.vb.strom_sektoren.rows) || [{ name: 'Verbraucher', wert: 1 }];
    const sw = d3.sum(sek, (r) => r.wert); const use = tot - v.exp - v.pumpL;
    /* Verbraucher in denselben Farben wie auf den Karten zum Verbrauch */
    const R = sek.map((r) => ({ n: r.name === 'Gewerbe, Handel, Dienstleistungen' ? (narrow ? 'Gewerbe' : 'Gewerbe & Handel') : r.name, c: sekOf(r.name, FB('#eaf08c')), v: use * r.wert / sw }));
    if (v.exp > .05) R.push({ n: 'Export', c: ET.imp, v: v.exp }); if (v.pumpL > .05) R.push({ n: narrow ? 'Speicher' : 'Speicher laden', c: ET.pump, v: v.pumpL });
    /* Kopfzeile: Anteile auf einen Blick */
    const ee = (v.wind || 0) + (v.solar || 0) + (v.bio || 0), imp = v.imp || 0, fos = tot - ee - imp; const pc = (x) => nf(x / tot * 100, 0) + ' %';
    const head = $('#sk-sum'); if (head) head.replaceChildren(...[['Erneuerbar', ee, ET.ee], ['Fossil', fos, ET.kohle], [v.exp > .05 ? 'Export' : 'Import', v.exp > .05 ? v.exp : imp, ET.imp]].map(([a, x, c]) => {
      const d = el('div', 'mo-k sk-k'); const l = el('span'); const i = el('i'); i.style.background = c; l.append(i, a); const b = el('b', null, pc(x)); d.append(l, b, el('em', null, nf(x, 1) + ' GW')); return d; }));
    /* Maße */
    const H = narrow ? 460 : 420, m = { t: 34, b: 8 }; const [svg, W] = svgIn(box, H);
    const labW = narrow ? 88 : 168, nw = 8, gap = narrow ? 7 : 9, hubW = 8;
    const xL = labW, xR = W - labW - nw, hx = (xL + nw + xR) / 2 - hubW / 2;
    const k = (H - m.t - m.b - gap * (Math.max(L.length, R.length) - 1)) / tot;
    const place = (arr) => { const hsum = d3.sum(arr, (d) => d.v * k) + gap * (arr.length - 1); let y = m.t + (H - m.t - m.b - hsum) / 2; arr.forEach((d) => { d.h = Math.max(2, d.v * k); d.y0 = y; y += d.h + gap; }); };
    place(L); place(R); const mh = tot * k, my = m.t + (H - m.t - m.b - mh) / 2;
    const rib = (x0, a0, a1, x1, b0, b1) => { const xm = (x0 + x1) / 2; return `M${x0},${a0}C${xm},${a0} ${xm},${b0} ${x1},${b0}L${x1},${b1}C${xm},${b1} ${xm},${a1} ${x0},${a1}Z`; };
    const cid = nid('skc'); const clip = svg.append('clipPath').attr('id', cid).append('rect').attr('x', 0).attr('y', 0).attr('height', H).attr('width', W);
    const back = svg.append('g').attr('clip-path', `url(#${cid})`); const links = svg.append('g').attr('clip-path', `url(#${cid})`); const all = [];
    let off = my; L.forEach((d) => { all.push({ d: rib(xL + nw, d.y0, d.y0 + d.h, hx, off, off + d.h), c: d.c, o: d }); d.link = all[all.length - 1]; off += d.h; });
    off = my; R.forEach((d) => { all.push({ d: rib(hx + hubW, off, off + d.h, xR, d.y0, d.y0 + d.h), c: d.c, o: d }); d.link = all[all.length - 1]; off += d.h; });
    back.selectAll('path').data(all).join('path').attr('class', 'sk-back wf-u').attr('d', (a) => a.d); const OP = .86; const ps = links.selectAll('path').data(all).join('path').attr('class', 'sk-rib wf').attr('d', (a) => a.d).attr('fill', (a) => a.c).attr('opacity', OP);
    if (first('sankey') && MOTION) clip.attr('width', 0).transition().duration(1100).ease(d3.easeCubicInOut).attr('width', W);
    /* Knoten und Netz */
    const nodes = svg.append('g');
    L.forEach((d) => nodes.append('rect').attr('x', xL).attr('y', d.y0).attr('width', nw).attr('height', d.h).attr('rx', Math.min(3, d.h / 2)).attr('fill', d.c));
    R.forEach((d) => nodes.append('rect').attr('x', xR).attr('y', d.y0).attr('width', nw).attr('height', d.h).attr('rx', Math.min(3, d.h / 2)).attr('fill', d.c));
    nodes.append('rect').attr('x', hx).attr('y', my).attr('width', hubW).attr('height', mh).attr('rx', 4).attr('class', 'sk-hub');
    const ht = svg.append('text').attr('class', 'sk-hubt').attr('x', hx + hubW / 2).attr('y', my - 14).attr('text-anchor', 'middle'); ht.append('tspan').text('Netz '); ht.append('tspan').attr('class', 'sk-hv').text(nf(tot, 1) + ' GW');
    /* Beschriftung außen, zweizeilig, ohne Überlappung */
    const LH = narrow ? 31 : 34;
    const relax = (arr) => { arr.forEach((d) => { d.ly = d.y0 + d.h / 2; }); for (let it = 0; it < 4; it++) { for (let i = 1; i < arr.length; i++) if (arr[i].ly - arr[i - 1].ly < LH) arr[i].ly = arr[i - 1].ly + LH; const over = arr[arr.length - 1].ly - (H - LH / 2); if (over > 0) { arr[arr.length - 1].ly -= over; for (let i = arr.length - 2; i >= 0; i--) if (arr[i + 1].ly - arr[i].ly < LH) arr[i].ly = arr[i + 1].ly - LH; } } };
    relax(L); relax(R); const t = tip(box);
    const hi = (a) => { if (window.FLUSS) FLUSS.halt(box, a); ps.attr('opacity', (b) => (a ? (b === a ? .92 : .12) : OP)); labs.classed('dim', (d) => a && d.link !== a); };
    const lab = (d, side) => { const g = svg.append('g').attr('class', 'sk-lab').datum(d); const x = side === 'l' ? xL - 10 : xR + nw + 10; const an = side === 'l' ? 'end' : 'start';
      const cy = d.y0 + d.h / 2; if (Math.abs(d.ly - cy) > 3) g.append('path').attr('class', 'sk-lead').attr('d', side === 'l' ? `M${xL - 2},${cy}L${x + 4},${d.ly}` : `M${xR + nw + 2},${cy}L${x - 4},${d.ly}`);
      g.append('text').attr('class', 'sk-n').attr('x', x).attr('y', d.ly - 3).attr('text-anchor', an).text(d.n);
      const tv = g.append('text').attr('class', 'sk-v').attr('x', x).attr('y', d.ly + 13).attr('text-anchor', an); tv.append('tspan').text(nf(d.v, 1) + ' GW'); tv.append('tspan').attr('class', 'sk-p').text('  ' + pc(d.v));
      g.on('pointerenter', (ev) => { if (ev.pointerType !== 'touch') hi(d.link); }).on('pointerleave mouseleave', (ev) => { if (ev.pointerType !== 'touch') hi(null); }); return g.node(); };
    const labs = d3.selectAll([...L.map((d) => lab(d, 'l')), ...R.map((d) => lab(d, 'r'))]);
    /* Am Handy hebt erst ein Tippen den Strom kurz hervor, nicht schon das Scrollen über die Grafik */
    const zeig = (ev, a) => { const [px, py] = d3.pointer(ev, box); showTip(box, t, [[a.o.n, '', a.c], [nf(a.o.v, 1) + ' GW', `· ${pc(a.o.v)}`]], px, py - 12); }, weg = () => { hi(null); t.style.opacity = 0; }, maus = (f) => (ev, a) => { if (ev.pointerType === 'mouse') finger = false; if (ev.pointerType !== 'touch' && !finger) f(ev, a); }; let tipUhr = 0, finger = false; /* nach einem Tippen schickt der Browser noch Mausereignisse nach */
    ps.on('pointerenter', maus((ev, a) => hi(a))).on('pointermove', maus(zeig)).on('pointerleave mouseleave', maus(weg))
      .on('pointerdown', (ev) => { finger = ev.pointerType === 'touch'; }).on('click', (ev, a) => { if (!finger) return; hi(a); clearTimeout(tipUhr); tipUhr = setTimeout(weg, 2500); });
    const tg = $('#sk-tag'); if (tg) tg.textContent = F.t;
    fluss(box, { skala: null, weich: narrow ? 4 : 6, weite: narrow ? 5 : 9, glimmen: .34, mass: narrow ? [70, 26] : [170, 30], zug: [narrow ? .4 : .22, .02] });
  }

  /* Merit-Order */
  const MO = { kohle_th: 11, braun_th: 5, oel_th: 45, gas_zu: 2 }; /* €/MWh Brennstoff (thermisch), Steinkohle ~ 95 $/t, Braunkohle Förderkosten */
  function meritBlocks() {
    const K = S.kw; const r = serLast(); if (!K || !r) return null;
    const ttf = +(kRow('ttf') || {}).wert || 35, co2 = +(kRow('co2') || {}).wert || 70;
    const P = { braunkohle: [MO.braun_th, .40, 5, .35, .43], steinkohle: [MO.kohle_th, .34, 4, .37, .46], gas: [ttf + MO.gas_zu, .20, 3, .34, .60], oel: [MO.oel_th, .28, 5, .30, .40] };
    const cost = (typ, eta) => { const [f, ef, vom] = P[typ]; return f / eta + co2 * ef / eta + vom; };
    const out = []; const byT = {};
    K.standorte.forEach((s) => s.bloecke.forEach((b) => { if (!P[s.typ] || !(b.mw > 0) || /bnBm|netzreserve|reserve/i.test(b.name + ' ' + (s.name || ''))) return; (byT[s.typ] ||= []).push({ name: b.name, ort: s.ort, mw: b.mw, typ: s.typ, betreiber: b.betreiber }); }));
    Object.entries(byT).forEach(([typ, bl]) => {
      const [, , , lo, hi] = P[typ]; bl.sort((a, b) => b.mw - a.mw);
      bl.forEach((b, i) => { const q = bl.length > 1 ? i / (bl.length - 1) : 0; let eta = hi - (hi - lo) * q * .85; if (typ === 'gas' && b.mw < 150) eta = lo + (hi - lo) * .25 * (1 - q); b.eta = eta; b.c = cost(typ, eta); out.push(b); });
      const inst = ((K.installiert_gw || {})[typ] || 0) * 1000 - d3.sum(bl, (b) => b.mw);
      if (inst > 200) { const n = Math.ceil(inst / 1500); for (let i = 0; i < n; i++) { const eta = lo + (hi - lo) * (.35 - i * .25 / n); out.push({ name: `Kleinere ${KW_L[typ]}-Anlagen`, ort: 'ganz Deutschland', mw: inst / n, typ, eta, c: cost(typ, eta), klein: true }); } }
    });
    out.sort((a, b) => a.c - b.c);
    const ee = [{ name: 'Wind und Sonne', typ: 'ee', mw: ((r.wind || 0) + (r.solar || 0)) * 1000, c: 0 }, { name: 'Biomasse, Wasser, Müll', typ: 'bio', mw: ((r.bio || 0) + Math.max(0, (r.rest || 0) - (r.oel || 0))) * 1000, c: 4 }];
    return { blocks: [...ee.filter((b) => b.mw > 50), ...out], ttf, co2, last: r.last || null, t: r.t };
  }
  function drawMerit() {
    const box = $('#c-merit'); if (!box) return; const M = meritBlocks(); if (!M) { box.replaceChildren(el('p', 'err', 'Kraftwerksdaten fehlen gerade.')); return; }
    const col = { ...kwCol(), ee: ET.wind, bio: ET.bio }; const lbl = { ee: 'Wind & Sonne', bio: 'Biomasse & Wasser', ...KW_L };
    let cum = 0; M.blocks.forEach((b) => { b.x0 = cum / 1000; cum += b.mw; b.x1 = cum / 1000; });
    const totGW = cum / 1000; const narrow = box.clientWidth < 560; const H = narrow ? 260 : 320, m = { t: 18, r: 10, b: 28, l: 44 }; const [svg, W] = svgIn(box, H);
    const ymax = Math.min(400, d3.quantile(M.blocks.map((b) => b.c).sort(d3.ascending), .985) * 1.1);
    const x = d3.scaleLinear().domain([0, totGW]).range([m.l, W - m.r]); const y = d3.scaleLinear().domain([0, ymax]).nice().range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => nf(v, 0)); svg.append('text').attr('class', 'ann').attr('x', m.l).attr('y', 10).text('€/MWh');
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickSize(0).tickPadding(9).tickFormat((v) => v + ' GW'));
    const bars = svg.append('g').selectAll('rect').data(M.blocks).join('rect').attr('x', (b) => x(b.x0)).attr('width', (b) => Math.max(.6, x(b.x1) - x(b.x0) - (x(b.x1) - x(b.x0) > 3 ? .5 : 0)))
      .attr('fill', (b) => col[b.typ] || C.g2).attr('class', 'mo-b');
    const yb = (b) => y(Math.max(1.5, Math.min(ymax, b.c))), hb = (b) => y(0) - yb(b);
    if (first('merit')) bars.attr('y', y(0)).attr('height', 0).transition().delay((b, i) => 200 + i * 5).duration(650).ease(d3.easeCubicOut).attr('y', yb).attr('height', hb); else bars.attr('y', yb).attr('height', hb);
    const dl = svg.append('g').attr('class', 'mo-dem'); const dLine = dl.append('line').attr('y1', m.t).attr('y2', H - m.b); const dTxt = dl.append('text').attr('class', 'ann').attr('y', m.t + 2);
    const pl = svg.append('line').attr('class', 'mo-p').attr('x1', m.l).attr('x2', W - m.r); const pTxt = svg.append('text').attr('class', 'ann mo-pt');
    const dot = svg.append('circle').attr('r', 5).attr('class', 'mo-dot');
    const pNow = (() => { if (!S.preis || !S.preis.rows.length || S.preis.datum !== berlinDay()) return null; const k = nowIdx(S.preis.rows.map((r) => r.zeit)); return k >= 0 ? +S.preis.rows[k].preis : null; })();
    if (pNow != null) { svg.append('line').attr('class', 'mo-real').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(Math.max(0, pNow))).attr('y2', y(Math.max(0, pNow))); svg.append('text').attr('class', 'ann mo-rt').attr('x', W - m.r).attr('y', y(Math.max(0, pNow)) - 5).attr('text-anchor', 'end').text(`Börsenpreis jetzt ${nf(pNow, 0)}`); }
    const rng = $('#mo-range'); const head = $('#mo-head');
    const upd = (dem) => {
      const b = M.blocks.find((q) => q.x1 >= dem) || M.blocks[M.blocks.length - 1]; const px = x(Math.min(dem, totGW));
      dLine.attr('x1', px).attr('x2', px); dTxt.attr('x', px + (px > W - 120 ? -6 : 6)).attr('text-anchor', px > W - 120 ? 'end' : 'start').text(`Nachfrage ${nf(dem, 1)} GW`);
      const py = y(Math.min(ymax, Math.max(0, b.c))); pl.attr('y1', py).attr('y2', py); pTxt.attr('x', m.l + 6).attr('y', py - 6).text(`Preis ≈ ${nf(b.c, 0)} €/MWh`); dot.attr('cx', px).attr('cy', py);
      bars.classed('off', (q) => q.x0 > dem).classed('set', (q) => q === b);
      $('#mo-d').textContent = nf(dem, 1) + ' GW';
      if (head) { head.replaceChildren(); const a = el('div', 'mo-k'); a.append(el('span', null, 'Preissetzendes Kraftwerk'), el('b', null, b.typ === 'ee' ? 'Wind und Sonne' : b.typ === 'bio' ? 'Biomasse & Wasser' : b.klein ? b.name : `${b.name}`), el('em', null, b.typ === 'ee' || b.typ === 'bio' ? 'Ökostrom deckt die Nachfrage allein' : `${lbl[b.typ]}${b.ort && !b.klein ? ' · ' + b.ort : ''} · Wirkungsgrad ${nf(b.eta * 100, 0)} %`));
        const bt = betreiber([b]); if (bt && bt.lg.length) { const z = el('div', 'lgs'); z.append(...bt.lg.map((id) => LOGOS.el(id))); a.append(z); }
        const c = el('div', 'mo-k'); c.append(el('span', null, 'Kosten dieses Kraftwerks'), el('b', null, nf(b.c, 0) + ' €/MWh'), el('em', null, pNow != null ? `Börse jetzt: ${nf(pNow, 0)} €/MWh` : 'Börsenpreis wird geladen'));
        const ee = M.blocks.filter((q) => q.typ === 'ee' || q.typ === 'bio'); const eeGW = d3.sum(ee, (q) => q.mw) / 1000; const d = el('div', 'mo-k'); d.append(el('span', null, 'Ökostrom am Anfang der Reihe'), el('b', null, nf(eeGW, 1) + ' GW'), el('em', null, 'Grenzkosten fast null, verdrängt teure Kraftwerke'));
        head.append(a, c, d); }
    };
    const dem0 = M.last || 55; if (rng) { rng.max = Math.ceil(totGW); if (!rng.__init) { rng.__init = true; rng.value = dem0; rng.addEventListener('input', () => upd(+rng.value)); } upd(+rng.value); } else upd(dem0);
    const t = tip(box);
    const hl = svg.append('rect').attr('class', 'mo-hl').attr('y', m.t).attr('height', H - m.t - m.b).style('opacity', 0);
    const msel = (k) => {
      const b = M.blocks[k]; bars.classed('pk', (q) => q === b);
      const bx = x(b.x0), bw = Math.max(2, x(b.x1) - x(b.x0)); hl.attr('x', bx - 2).attr('width', bw + 4).style('opacity', 1);
      const bt = betreiber([b]);
      showTip(box, t, [[b.name, '', col[b.typ]], ...(bt ? [[bt.n, 'Betreiber', null, bt.lg]] : []), [lbl[b.typ] || '', b.ort && !b.klein ? '· ' + b.ort : ''], [nf(b.mw, 0) + ' MW', `· ${nf(b.c, 0)} €/MWh`], b.eta ? [`Wirkungsgrad ${nf(b.eta * 100, 0)} %`, `· Platz ${k + 1} in der Reihe`] : [`Platz ${k + 1} in der Reihe`]], bx + bw, yb(b) - 30);
    };
    const mpk = picker(box, box, M.blocks.length, msel, 'Block');
    svg.on('pointermove', (ev) => { const [px] = d3.pointer(ev); const v = x.invert(px); let k = M.blocks.findIndex((q) => q.x1 >= v); if (k < 0) k = M.blocks.length - 1; if (px >= m.l && k !== mpk.i) mpk.set(k, 'ptr'); })
      .on('pointerleave mouseleave', () => { t.style.opacity = 0; hl.style('opacity', 0); bars.classed('pk', false); });
    const used = [...new Set(M.blocks.map((b) => b.typ))]; legendSet('#mo-legend', used.map((k) => [col[k], lbl[k]]));
    const nt = $('#mo-note'); if (nt) nt.textContent = `Vereinfachtes Modell mit den ${M.blocks.filter((b) => !b.klein && b.typ !== 'ee' && b.typ !== 'bio').length} Kraftwerksblöcken ab 100 MW. Kosten = Brennstoff ÷ Wirkungsgrad + CO₂ + Betrieb. Gas ${nf(M.ttf, 0)} €/MWh (TTF), CO₂ ${nf(M.co2, 0)} €/t, Steinkohle ~${MO.kohle_th} €/MWh thermisch. Importe, Speicher und Nichtverfügbarkeit fehlen, daher weicht das Modell vom echten Börsenpreis ab.`;
    const tg = $('#mo-tag'); if (tg) tg.textContent = 'Erzeugung ' + M.t + ' Uhr';
  }

  /* Grenzflüsse */
  const GR_PT = { NO: [7.6, 58.6], SE: [13.4, 56.3], DK: [9.4, 56.0], NL: [5.6, 52.3], BE: [4.6, 50.6], LU: [6.1, 49.75], FR: [5.4, 48.3], CH: [8.1, 46.95], AT: [14.2, 47.6], CZ: [15.2, 49.8], PL: [17.6, 52.3] };
  async function drawGrenz() {
    const box = $('#c-grenz'); const G = S.gf; if (!box) return; segInit('#gr-seg', 'grMode', drawGrenz);
    if (!G || !G.laender) { box.replaceChildren(el('p', 'err', 'Grenzflüsse erscheinen nach dem nächsten Update.')); return; }
    let geo; try { geo = await loadGeo(); } catch (e) { return; }
    const key = S.grMode === 'tag' ? 'tag_gw' : 'gw'; const W = Math.max(280, box.clientWidth), H = Math.round(W * (W < 500 ? 1.05 : .82));
    const keep = box.querySelector('.tip'); box.replaceChildren(); if (keep) box.append(keep);
    const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'grmap' }); box.prepend(svg);
    const pts = { type: 'MultiPoint', coordinates: [...Object.values(GR_PT), [10.4, 51.1], [10, 54.9], [8.5, 47.5]] };
    const proj = d3.geoConicConformal().parallels([46, 56]).rotate([-10.5, 0]).fitExtent([[34, 26], [W - 34, H - 26]], pts); const path = d3.geoPath(proj);
    const g0 = sv('g', {}, svg); const codes = new Set(['DE', ...Object.keys(GR_PT)]);
    geo.countries.filter((f) => codes.has(f.id) || ['IT', 'GB', 'HU', 'SK', 'SI', 'LT', 'HR'].includes(f.id)).forEach((f) => sv('path', { d: path(f), class: 'gr-c' + (f.id === 'DE' ? ' de' : codes.has(f.id) ? ' nb' : '') }, g0));
    const de = proj([10.4, 51.1]); const mx = Math.max(1, d3.max(G.laender, (l) => Math.abs(l[key]))); const t = tip(box);
    const sum = d3.sum(G.laender, (l) => l[key]); const hin = [], orte = [];
    G.laender.forEach((l, i) => {
      const p = GR_PT[l.code]; if (!p) return; const q = proj(p); const v = l[key]; const imp = v > 0; const a = imp ? q : de, b = imp ? de : q;
      const dx = b[0] - a[0], dy = b[1] - a[1]; const cx = (a[0] + b[0]) / 2 - dy * .18, cy = (a[1] + b[1]) / 2 + dx * .18;
      const d = `M${a[0]},${a[1]} Q${cx},${cy} ${b[0]},${b[1]}`; const w = Math.abs(v) < .02 ? 1 : 2 + Math.abs(v) / mx * 10; const c = Math.abs(v) < .02 ? C.g3 : imp ? FB('#ff8a3c') : ET.ee;
      const gg = sv('g', { class: 'gr-l' }, svg);
      sv('path', { d, class: 'gr-base', stroke: c, 'stroke-width': w }, gg);
      if (Math.abs(v) >= .02) sv('path', { d, class: 'gr-flow', 'stroke-width': Math.max(1.2, w * .35), style: `--sp:${(3.2 - Math.min(2.2, Math.abs(v) / mx * 2.2)).toFixed(2)}s;--d:${i * 60}ms` }, gg);
      sv('circle', { cx: q[0], cy: q[1], r: 3.5, fill: c }, svg);
      for (let k = 0; k <= 1; k += .04) hin.push([(1 - k) ** 2 * a[0] + 2 * k * (1 - k) * cx + k * k * b[0], (1 - k) ** 2 * a[1] + 2 * k * (1 - k) * cy + k * k * b[1], w / 2]);
      hin.push([q[0], q[1], 4]); orte.push([q, `${l.code} ${Math.abs(v) < .02 ? '0' : (imp ? '+' : '−') + nf(Math.abs(v), 1)}`]);
      gg.addEventListener('pointerenter', () => showTip(box, t, [[l.land], [Math.abs(v) < .02 ? 'kein Austausch' : imp ? `${nf(v, 2)} GW nach Deutschland` : `${nf(-v, 2)} GW ins Ausland`, '', c]], q[0], q[1] - 20)); gg.addEventListener('pointerleave', () => { t.style.opacity = 0; });
    });
    sv('circle', { cx: de[0], cy: de[1], r: 16, class: 'gr-hub' }, svg); const ht = sv('text', { x: de[0], y: de[1] + 4, class: 'gr-ht', 'text-anchor': 'middle' }, svg); ht.textContent = 'DE';
    /* Beschriftung: rund um den Punkt die Stelle, an der sie weder Leitungen noch Punkte noch andere Schrift trifft */
    const frei = [];
    orte.forEach(([q, s]) => {
      const tx = sv('text', { class: 'gr-t', 'text-anchor': 'middle' }, svg); tx.textContent = s; const bw = (tx.getComputedTextLength() || s.length * 7) / 2 + 2; let best = null;
      [[0, q[1] < de[1] ? -12 : 13], [0, q[1] < de[1] ? 13 : -12], [q[0] < de[0] ? -bw - 7 : bw + 7, 0], [q[0] < de[0] ? bw + 7 : -bw - 7, 0], [-bw, -12], [bw, -12], [-bw, 13], [bw, 13], [0, 20], [0, -19]].forEach(([ox, oy], n) => {
        const x = q[0] + ox, y = q[1] + oy, r = [x - bw, y - 7, x + bw, y + 7];
        let c = n * .3 + hin.filter((h) => h[0] > r[0] - h[2] && h[0] < r[2] + h[2] && h[1] > r[1] - h[2] && h[1] < r[3] + h[2]).length * 3;
        if (frei.some((f) => r[0] < f[2] && r[2] > f[0] && r[1] < f[3] && r[3] > f[1])) c += 40; if (r[0] < 2 || r[2] > W - 2 || r[1] < 2 || r[3] > H - 2) c += 60; if (Math.hypot(Math.max(0, Math.abs(x - de[0]) - bw), Math.max(0, Math.abs(y - de[1]) - 7)) < 18) c += 40;
        if (!best || c < best.c) best = { c, x, y, r };
      });
      frei.push(best.r); tx.setAttribute('x', best.x); tx.setAttribute('y', best.y + 4);
    });
    legendSet('#gr-legend', [[FB('#ff8a3c'), 'Import nach Deutschland'], [ET.ee, 'Export'], [C.g3, 'kein Austausch']]);
    /* Datum nennen, wenn die Werte nicht von heute sind, und "gerade" nur sagen, solange sie höchstens drei Stunden alt sind */
    const vonHeute = !G.datum || G.datum === berlinDay(), [gh, gm] = G.stand.split(':').map(Number);
    const frisch = !G.datum || Date.now() / 1000 - (dayStartBerlin(G.datum) + gh * 3600 + gm * 60) < 3 * 3600;
    const wann = S.grMode === 'tag' ? (vonHeute ? 'heute im Mittel' : `am ${tagMonat(G.datum)} im Mittel`) : frisch ? 'gerade' : `${vonHeute ? 'heute' : 'am ' + tagMonat(G.datum)} um ${G.stand} Uhr`;
    const alt = !vonHeute || (S.grMode !== 'tag' && !frisch);
    const sb = $('#gr-sub'); if (sb) sb.textContent = `Deutschland ${sum >= 0 ? (alt ? 'importierte' : 'importiert') : (alt ? 'exportierte' : 'exportiert')} ${wann} netto ${nf(Math.abs(sum), 1)} GW. Die Pfeile zeigen die physikalischen Flüsse über jede Grenze.`;
    const tg = $('#gr-tag'); if (tg) tg.textContent = (vonHeute ? '' : tagMonat(G.datum) + ' ') + (S.grMode === 'tag' ? 'Tagesmittel' : `${G.stand} Uhr`);
  }

  /* CO₂-Uhr */
  const EF = { bk: 1.09, sk: .83, kohle: .95, gas: .40, oel: .75, rest: .25 }; /* t CO₂ je MWh Strom */
  let CO2T = 0;
  function co2Of(r) { const coal = (r.bk || 0) + (r.sk || 0) > .05 ? (r.bk || 0) * EF.bk + (r.sk || 0) * EF.sk : (r.kohle || 0) * EF.kohle; return coal + (r.gas || 0) * EF.gas + Math.max(0, (r.rest || 0) - (r.oel || 0)) * EF.rest + (r.oel || 0) * EF.oel; } /* GW × t/MWh = kt/h */
  /* Jahresmittel in g/kWh: gesamter Ausstoß geteilt durch gesamte Erzeugung, gleiche Rechnung wie für den Tag */
  function co2Jahr() { const r = S.sj && S.sj.twh; return r ? { jahr: S.sj.jahr, bis: S.sj.bis, g: co2Of(r) / (r.wind + r.solar + r.bio + r.gas + r.kohle + r.rest) * 1000 } : null; }
  function drawCO2() {
    const box = $('#co2'); const s = S.mix && S.mix.series; if (!box || !s || !s.length) return;
    const rows2 = s.filter((r) => (r.wind + r.solar + r.bio + r.gas + r.kohle + r.rest) > 1);
    const tot = d3.sum(rows2, (r) => co2Of(r) * 250); /* t: GW·1000·0,25 h·t/MWh */
    const lr = rows2[rows2.length - 1]; const gen = (r) => r.wind + r.solar + r.bio + r.gas + r.kohle + r.rest; const rate = co2Of(lr) * 1000; /* t/h */
    const inten = (r) => co2Of(r) / gen(r) * 1000; /* g/kWh */
    const [hh, mm] = lr.t.split(':').map(Number); const tEnd = (dayStartBerlin(berlinDay()) + hh * 3600 + mm * 60 + 900) * 1000;
    box.replaceChildren();
    const ctr = el('div', 'co2-n'); const num = el('b', null, '0'); ctr.append(num, el('small', null, 't CO₂')); const sub = el('div', 'co2-r', `${nf(rate / 3.6, 0)} kg pro Sekunde · ${nf(rate, 0)} t pro Stunde`);
    const g = el('div', 'co2-g'); const W = 300, H = 170; const svg = sv('svg', { viewBox: `0 0 ${W} ${H}` }); g.append(svg);
    const cx = W / 2, cy = 150, R = 118, A = (v) => Math.PI * (1 - Math.min(900, v) / 900);
    for (let i = 0; i < 60; i++) { const a0 = Math.PI * (1 - i / 60), a1 = Math.PI * (1 - (i + 1) / 60) + .006; sv('path', { d: `M${cx + Math.cos(a0) * R},${cy - Math.sin(a0) * R} A${R},${R} 0 0 1 ${cx + Math.cos(a1) * R},${cy - Math.sin(a1) * R}`, stroke: wert(1 - i / 59), 'stroke-width': 14, fill: 'none', class: 'wf wf-s' }, svg); }
    [0, 300, 600, 900].forEach((v) => { const a = A(v); const tx = sv('text', { x: cx + Math.cos(a) * (R - 26), y: cy - Math.sin(a) * (R - 26) + 4, class: 'tk', 'text-anchor': 'middle' }, svg); tx.textContent = v; });
    const iv = inten(lr); const nd = sv('g', { class: 'co2-nd' }, svg); sv('path', { d: `M${cx - 4},${cy} L${cx},${cy - R + 18} L${cx + 4},${cy} Z`, fill: C.fg }, nd); sv('circle', { cx, cy, r: 7, fill: C.fg }, nd);
    nd.style.transform = `rotate(${-90}deg)`; nd.style.transformOrigin = `${cx}px ${cy}px`; requestAnimationFrame(() => requestAnimationFrame(() => { nd.style.transform = `rotate(${(90 - A(iv) * 180 / Math.PI)}deg)`; }));
    const gv = el('div', 'co2-gv'); const gb = el('b', null, nf(iv, 0)); gb.append(el('small', null, 'g/kWh')); gv.append(gb, el('span', null, `Strom gerade · Tagesmittel ${nf(d3.mean(rows2, inten), 0)} g/kWh`));
    const cj = co2Jahr(); if (cj) gv.append(el('span', null, `Jahresmittel ${cj.jahr}: ${nf(cj.g, 0)} g/kWh`));
    g.append(gv);
    const eq = el('div', 'co2-eq'); box.append(ctr, sub, g, eq); fluss(g, { weich: 7, weite: 13, glimmen: .22, mass: 40 });
    const tick = () => { if (!num.isConnected) return; const now = Date.now(); const v = tot + Math.max(0, (now - tEnd) / 3.6e6) * rate; num.textContent = nf(Math.floor(v), 0); eq.textContent = `So viel wie ${nf(Math.round(v / .0154 / 1000) * 1000, 0)} Autofahrten mit einem Benziner über je 100 km.`; };
    tick(); clearInterval(CO2T); let zuletzt = Date.now(); CO2T = setInterval(() => { if (!MOTION && Date.now() - zuletzt < 6e4) return; zuletzt = Date.now(); if (!document.hidden && box.closest('.sec') && !box.closest('.sec').classList.contains('idle')) tick(); }, 120);
    const nt = $('#co2-note'); if (nt) nt.textContent = `Gerechnet aus dem Strommix bis ${lr.t} Uhr, danach mit der letzten Rate fortgeschrieben. Emissionsfaktoren: Braunkohle 1,09, Steinkohle 0,83, Erdgas 0,40 t CO₂ je MWh. Biomasse zählt als klimaneutral.${cj ? ` Jahresmittel: gesamter CO₂-Ausstoß geteilt durch die gesamte Stromerzeugung vom 1. Januar bis ${tagMonat(cj.bis)}${cj.jahr}.` : ''}`;
  }

  /* Der Tag im Zeitraffer */
  const TL = { i: 0, play: false, raf: 0, init: false };
  /* 30 Tage */
  function drawEE30() {
    const box = $('#c-ee30'); if (!S.ee30 || !S.ee30.length) { box.replaceChildren(el('p', 'err', 'Daten derzeit nicht verfügbar.')); return; }
    const d = S.ee30.map((r) => ({ dt: new Date(r.datum + 'T12:00:00Z'), v: +r.anteil })); const H = 240, m = { t: 14, r: 6, b: 24, l: 43 }; const [svg, W] = svgIn(box, H);
    /* an sehr windigen Tagen deckt Ökostrom mehr als den ganzen Verbrauch, dann wächst die Skala mit */
    const x = d3.scaleBand().domain(d.map((r, i) => i)).range([m.l, W - m.r]).padding(.3); const y = d3.scaleLinear().domain([0, Math.max(100, Math.ceil(d3.max(d, (r) => r.v) / 20) * 20)]).range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => v + ' %');
    const f = d3.utcFormat('%d.%m.'), f2 = d3.utcFormat('%d.%m.%Y'), step = W < 500 ? 10 : 5;
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(d.map((r, i) => i).filter((i) => i % step === 0)).tickSize(0).tickPadding(9).tickFormat((i) => f(d[i].dt)));
    const avg = d3.mean(d, (r) => r.v);
    const bars = svg.append('g').selectAll('rect').data(d).join('rect').attr('x', (r, i) => x(i)).attr('width', x.bandwidth()).attr('rx', Math.min(3, x.bandwidth() / 2)).attr('class', 'wf').attr('fill', (r) => wert(r.v / 100));
    if (first('ee30')) bars.attr('y', y(0)).attr('height', 0).transition().delay((r, i) => i * 15).duration(600).ease(d3.easeCubicOut).attr('y', (r) => y(r.v)).attr('height', (r) => y(0) - y(r.v));
    else bars.attr('y', (r) => y(r.v)).attr('height', (r) => y(0) - y(r.v));
    /* Schrift an einer Linie dort, wo die Balken unter ihr bleiben, möglichst weit rechts; sonst wo sie am niedrigsten sind */
    const platz = (br, linie) => { let b = null; for (let x0 = W - m.r - br; x0 >= m.l + 2; x0 -= 4) { const h = d3.max(d, (r, i) => (x(i) + x.bandwidth() > x0 - 3 && x(i) < x0 + br + 3 ? r.v : 0)); if (h < linie) return x0; if (!b || h < b[1]) b = [x0, h]; } return b ? b[0] : m.l + 6; };
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(80)).attr('y2', y(80)).attr('stroke', C.mute).attr('stroke-dasharray', '4 4');
    svg.append('text').attr('class', 'ann').attr('x', platz(100, 80)).attr('y', y(80) - 6).text('Ziel 2030 · 80 %');
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(avg)).attr('y2', y(avg)).attr('stroke', C.fg).attr('stroke-width', 1);
    const xo = platz(56, avg); svg.append('rect').attr('class', 'ann-bg').attr('x', xo - 4).attr('y', y(avg) - 20).attr('width', 62).attr('height', 17).attr('rx', 5);
    svg.append('text').attr('class', 'ann').attr('x', xo + 1).attr('y', y(avg) - 7).text(`Ø ${nf(avg, 1)} %`);
    const t = tip(box);
    bars.on('pointerenter', function (ev, r) { d3.select(this).attr('opacity', .7); showTip(box, t, [[f2(r.dt)], [nf(r.v, 1) + ' % erneuerbar']], +this.getAttribute('x'), +this.getAttribute('y') - 30); })
      .on('pointerleave mouseleave', function () { d3.select(this).attr('opacity', 1); t.style.opacity = 0; });
    const bb = x.bandwidth(); fluss(box, { weich: Math.min(7, bb * .4), weite: Math.min(11, bb * .7), glimmen: .24, mass: 58 });
  }

  /* Langfristig */
  function drawJahr() {
    const box = $('#c-jahr'); if (!S.jahr.length) return;
    const d = S.jahr.map((r) => ({ j: +r.jahr, v: +r.anteil, a: r.art })); const ist = d.filter((r) => r.a !== 'Ziel'), ziel = d.find((r) => r.a === 'Ziel');
    const H = 260, m = { t: 26, r: 24, b: 24, l: 43 }; const [svg, W] = svgIn(box, H);
    const x = d3.scaleLinear().domain([2000, 2030]).range([m.l, W - m.r]); const y = d3.scaleLinear().domain([0, 100]).range([H - m.b, m.t]);
    yGrid(svg, y, m, W, (v) => v + ' %');
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(W < 460 ? [2000, 2010, 2020, 2030] : [2000, 2005, 2010, 2015, 2020, 2025, 2030]).tickSize(0).tickPadding(9).tickFormat(d3.format('d')));
    const last = ist[ist.length - 1], eng = ist.length > 1 && x(last.j) - x(ist[ist.length - 2].j) < 34; // die letzten zwei Jahre liegen am Handy zu dicht für zwei Zahlen nebeneinander
    svg.append('rect').attr('x', x(last.j)).attr('y', m.t).attr('width', x(2030) - x(last.j)).attr('height', H - m.t - m.b).attr('fill', C.fg).attr('opacity', .025);
    /* Farbe nach dem Stand auf dem Weg zum Ziel: unten rot, bei 80 % grün */
    const jg = nid('jg'), jl = svg.append('defs').append('linearGradient').attr('id', jg).attr('gradientUnits', 'userSpaceOnUse').attr('x1', 0).attr('x2', 0).attr('y1', y(0)).attr('y2', y(80)); d3.range(0, 1.001, .1).forEach((o) => jl.append('stop').attr('offset', o).attr('stop-color', wert(o)));
    /* fließende Fassung der Fläche: jedes Jahr in der Farbe seines Stands */
    const jh = nid('jh'), jw = svg.select('defs').append('linearGradient').attr('id', jh).attr('gradientUnits', 'userSpaceOnUse').attr('x1', x(ist[0].j)).attr('x2', x(last.j)).attr('y1', 0).attr('y2', 0); ist.forEach((r) => jw.append('stop').attr('offset', (r.j - ist[0].j) / (last.j - ist[0].j)).attr('stop-color', wert(r.v / 80)));
    svg.append('path').datum(ist).attr('class', 'wf wf-nur').attr('fill', `url(#${jh})`).attr('opacity', .8).attr('d', d3.area().x((r) => x(r.j)).y0(y(0)).y1((r) => y(r.v)).curve(d3.curveMonotoneX));
    svg.append('path').datum(ist).attr('class', 'wf-weg').attr('fill', `url(#${jg})`).attr('opacity', .2).attr('d', d3.area().x((r) => x(r.j)).y0(y(0)).y1((r) => y(r.v)).curve(d3.curveMonotoneX));
    const line = svg.append('path').datum(ist).attr('fill', 'none').attr('stroke', `url(#${jg})`).attr('stroke-width', 2.6).attr('d', d3.line().x((r) => x(r.j)).y((r) => y(r.v)).curve(d3.curveMonotoneX));
    if (first('jahr')) { const L = line.node().getTotalLength(); line.attr('stroke-dasharray', L).attr('stroke-dashoffset', L).transition().duration(1400).ease(d3.easeCubicInOut).attr('stroke-dashoffset', 0).on('end', () => line.attr('stroke-dasharray', null)); }
    if (ziel) {
      svg.append('line').attr('x1', x(last.j)).attr('y1', y(last.v)).attr('x2', x(ziel.j)).attr('y2', y(ziel.v)).attr('stroke', C.mute).attr('stroke-dasharray', '4 4');
      svg.append('circle').attr('cx', x(ziel.j)).attr('cy', y(ziel.v)).attr('r', 5).attr('fill', C.surface).attr('stroke', C.fg).attr('stroke-width', 1.5);
      svg.append('text').attr('class', 'ann').attr('x', x(ziel.j) - 10).attr('y', y(ziel.v) - 12).attr('text-anchor', 'end').text(`Ziel ${ziel.v} %`);
      svg.append('text').attr('class', 'ann').attr('x', W - m.r).attr('y', H - m.b - 10).attr('text-anchor', 'end').text(`+${nf((ziel.v - last.v) / (ziel.j - last.j), 1)} Pp./Jahr nötig`);
    }
    const dots = svg.selectAll('circle.p').data(ist).join('circle').attr('class', 'p').attr('cx', (r) => x(r.j)).attr('cy', (r) => y(r.v)).attr('r', 3.5).attr('fill', (r) => r.a === 'vorläufig' ? C.bg : wert(r.v / 80)).attr('stroke', (r) => wert(r.v / 80)).attr('stroke-width', 1.5);
    svg.selectAll('text.v').data(ist).join('text').attr('class', 'v').attr('x', (r) => x(r.j) + (eng && r === last ? 9 : 0)).attr('y', (r) => y(r.v) + (eng && r === last ? 13 : -11)).attr('text-anchor', (r, i) => i === 0 || (eng && r === last) ? 'start' : eng && r === ist[ist.length - 2] ? 'end' : 'middle').style('fill', C.fg).text((r) => nf(r.v, 1));
    const t = tip(box); dots.on('pointerenter', (ev, r) => showTip(box, t, [[String(r.j)], [nf(r.v, 1) + ' %', r.a === 'vorläufig' ? 'vorläufig' : '']], x(r.j), y(r.v) - 30)).on('pointerleave mouseleave', () => { t.style.opacity = 0; });
    fluss(box, { weich: 12, weite: 18, glimmen: .3, mass: 74, verlauf: .7 });
  }

  /* ---------- Strommix im Vergleich: heute, 7 und 30 Tage, frühere Jahre ---------- */
  const VG = [['Braunkohle', null], ['Steinkohle', null], ['Erdgas', null], ['Kernkraft', null], ['Sonstige', null], ['Biomasse', null], ['Wasser', null], ['Wind', null], ['Solar', null]];
  const VG_EE = new Set(['Biomasse', 'Wasser', 'Wind', 'Solar']);
  const vgCol = () => ({ Braunkohle: ET.bk, Steinkohle: ET.sk, Erdgas: ET.gas, Kernkraft: ET.kern, Sonstige: ET.sonst, Biomasse: ET.bio, Wasser: ET.wasser, Wind: ET.wind, Solar: ET.solar });
  const VG_OF = { 'Wind an Land': 'Wind', 'Wind auf See': 'Wind', Solar: 'Solar', Biomasse: 'Biomasse', Laufwasser: 'Wasser', Erdgas: 'Erdgas', Braunkohle: 'Braunkohle', Steinkohle: 'Steinkohle', Kernkraft: 'Kernkraft', 'Öl & Sonstige': 'Sonstige', Müll: 'Sonstige', Pumpspeicher: 'Sonstige' };
  function drawVgl() {
    const box = $('#c-vgl'); if (!box) return; box.replaceChildren();
    const rowsV = [];
    if (S.mix && S.mix.rows && S.mix.rows.length) {
      const a = {}; S.mix.rows.forEach((r) => { const g = VG_OF[r.quelle] || 'Sonstige'; a[g] = (a[g] || 0) + +r.gw; });
      const tot = Object.values(a).reduce((p, c) => p + c, 0) || 1; const an = {}; for (const [k, v] of Object.entries(a)) an[k] = v / tot * 100;
      rowsV.push({ l: 'Heute', s: S.mix.zeitraum ? S.mix.zeitraum.replace(/ ·.*$/, '') : '', an });
    }
    const V = S.vgl;
    if (V) {
      if (V.tage7) rowsV.push({ l: '7 Tage', s: nf(V.tage7.twh, 1) + ' TWh', an: V.tage7.anteile });
      if (V.tage30) rowsV.push({ l: '30 Tage', s: nf(V.tage30.twh, 1) + ' TWh', an: V.tage30.anteile });
      Object.keys(V.jahre || {}).sort((a, b) => b - a).forEach((y) => rowsV.push({ l: y, s: nf(V.jahre[y].twh, 0) + ' TWh', an: V.jahre[y].anteile }));
    }
    if (!rowsV.length) { box.append(el('p', 'err', 'Vergleichsdaten folgen mit der nächsten Aktualisierung.')); return; }
    const col = vgCol(); const t = tip(box);
    const ul = el('ul', 'vgl');
    rowsV.forEach((r, ri) => {
      const li = el('li'); const ee = [...VG_EE].reduce((p, k) => p + (r.an[k] || 0), 0);
      /* Anteile sind gerundet (Summe 99,6 bis 100,1 %): auf die volle Breite verteilen, damit alle Balken gleich enden */
      const bar = el('div', 'vbar');
      VG.forEach(([k], i) => { const v = r.an[k] || 0; if (v < .05) return; const s = el('i'); s.style.flexGrow = v; s.style.background = col[k]; s.style.transitionDelay = (ri * 50 + i * 25) + 'ms';
        s.addEventListener('pointerenter', (ev) => { const b = box.getBoundingClientRect(); showTip(box, t, [[`${r.l}: ${k}`, nf(v, 1) + ' %', col[k]]], ev.clientX - b.left, ev.clientY - b.top); });
        ['pointerleave', 'mouseleave'].forEach((e) => s.addEventListener(e, () => { t.style.opacity = 0; })); bar.append(s); });
      li.append(el('span', 'l', r.l), bar, el('span', 'e', nf(ee, 0) + ' %'));
      if (r.s) li.title = r.s;
      ul.append(li);
    });
    const lg = el('div', 'legend'); VG.slice().reverse().forEach(([k]) => { const s = el('span'); const sw = el('i'); sw.style.background = col[k]; s.append(sw, k); lg.append(s); });
    box.append(el('div', 'vgl-h', null), ul, lg);
    box.querySelector('.vgl-h').append(el('span', null, ''), el('span', null, 'Anteil an der Nettostromerzeugung'), el('span', null, 'Ökostrom'));
  }

  /* ---------- Kraftwerke ab 100 MW: Deutschlandkarte mit Säulen (Höhe = Leistung, Füllung = Auslastung) ---------- */
  const KW_L = { braunkohle: 'Braunkohle', steinkohle: 'Steinkohle', gas: 'Erdgas', oel: 'Öl', pumpspeicher: 'Pumpspeicher', batterie: 'Batteriespeicher', sonst: 'Sonstige' };
  const kwCol = () => ({ braunkohle: ET.bk, steinkohle: ET.sk, gas: ET.gas, oel: ET.oel, pumpspeicher: ET.pump, batterie: ET.batt, sonst: ET.sonst });
  const KW_EC = { braunkohle: 'Fossil brown coal / lignite', steinkohle: 'Fossil hard coal', gas: 'Fossil gas', oel: 'Fossil oil', pumpspeicher: 'Hydro pumped storage' };
  const KW_ROW = { braunkohle: 'Braunkohle', steinkohle: 'Steinkohle', gas: 'Erdgas', pumpspeicher: 'Pumpspeicher' };
  function kwUtil(typ) {
    const inst = S.kw && S.kw.installiert_gw && S.kw.installiert_gw[typ]; if (!inst) return null;
    let gw = null;
    if (S.mix && S.mix.by && S.mix.by[KW_EC[typ]]) { const v = lastV(S.mix.by[KW_EC[typ]]); if (v != null) gw = Math.max(0, v) / 1000; }
    else if (S.mix && S.mix.rows && KW_ROW[typ]) { const r = S.mix.rows.find((x) => x.quelle === KW_ROW[typ]); gw = r ? +r.gw : 0; }
    return gw == null ? null : Math.max(0, Math.min(1, gw / inst));
  }
  async function drawKW() {
    const box = $('#c-kw'); if (!box || !window.d3) return;
    const K = S.kw; if (!K || !K.standorte || !K.standorte.length) { box.replaceChildren(el('p', 'err', 'Kraftwerksliste folgt mit der nächsten Aktualisierung.')); return; }
    let geo; try { geo = await loadGeo(); } catch (e) { return; }
    const de = geo.countries.find((f) => f.id === 'DE'); if (!de) return;
    const W = 720, H = 640, T = .62, Y0 = 120;
    const proj = d3.geoConicConformal().parallels([48, 54]).rotate([-10.4, 0]).fitExtent([[30, 10], [W - 30, (H - Y0 - 20) / T]], de);
    const P = (ll) => { const p = proj(ll); return [p[0], Y0 + p[1] * T]; };
    const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'kwmap', role: 'img', 'aria-label': 'Deutschlandkarte mit Großkraftwerken als Säulen' });
    const defs = sv('defs'); svg.append(defs);
    const gid = nid('kwl'); const lg = sv('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }); lg.append(sv('stop', { offset: 0, 'stop-color': WS(.10) }), sv('stop', { offset: 1, 'stop-color': WS(.02) })); defs.append(lg);
    const path = d3.geoPath(proj)(de);
    const mapT = `matrix(1,0,0,${T},0,${Y0})`;
    svg.append(sv('path', { d: path, transform: `matrix(1,0,0,${T},0,${Y0 + 12})`, class: 'kw-side' }));
    svg.append(sv('path', { d: path, transform: mapT, class: 'kw-land', fill: `url(#${gid})` }));
    const col = kwCol(); const UT = {}; Object.keys(KW_L).forEach((k) => { UT[k] = kwUtil(k); });
    const live = !!(K.live && K.live.zugeordnet);
    const sites = K.standorte.filter((s) => s.lonlat).map((s) => {
      const [x, y] = P(s.lonlat); const lm = s.bloecke.reduce((a, b) => a + (b.live_mw != null ? Math.max(0, b.live_mw) : 0), 0);
      const hasLive = live && s.bloecke.some((b) => b.live_mw != null);
      const u = hasLive ? Math.min(1, lm / s.mw) : UT[s.typ];
      return { ...s, x, y, u, hasLive };
    }).sort((a, b) => a.y - b.y);
    const maxMW = Math.max(...sites.map((s) => s.mw));
    const g = sv('g', { class: 'kw-cols' }); svg.append(g);
    const t = tip(box);
    sites.forEach((s, i) => {
      const r = 3 + Math.sqrt(s.mw) * .17, h = 14 + s.mw / maxMW * 150, ry = r * .42, c = col[s.typ] || C.g1;
      const gg = sv('g', { class: 'kw-c', transform: `translate(${s.x.toFixed(1)},${s.y.toFixed(1)})` }); gg.style.setProperty('--d', (i * 12) + 'ms');
      const inner = sv('g', { class: 'kw-in' });
      inner.append(sv('ellipse', { cx: 0, cy: 0, rx: r * 1.5, ry: ry * 1.5, class: 'kw-sh' }));
      inner.append(sv('rect', { x: -r, y: -h, width: 2 * r, height: h, class: 'kw-glass' }));
      const u = s.u == null ? 0 : s.u, fh = h * u;
      if (fh > .5) {
        inner.append(sv('rect', { x: -r, y: -fh, width: 2 * r, height: fh, fill: c, class: 'kw-fill' }));
        inner.append(sv('ellipse', { cx: 0, cy: -fh, rx: r, ry, fill: c, class: 'kw-top' }));
      }
      inner.append(sv('ellipse', { cx: 0, cy: 0, rx: r, ry, fill: s.u == null ? 'none' : c, class: 'kw-bot' }));
      inner.append(sv('ellipse', { cx: 0, cy: -h, rx: r, ry, class: 'kw-cap', stroke: c }));
      gg.append(inner); g.append(gg); s.gg = gg; s.c = c; s.r = r; s.h = h;
    });
    /* Kerken als Ortspunkt auf der Bodenfläche */
    { const [x, y] = P([6.43, 51.45]), o = sv('g', { class: 'kw-ort', transform: `translate(${x.toFixed(1)},${y.toFixed(1)})` }), n = sv('text', { x: -7, y: 4, 'text-anchor': 'end' }); n.textContent = 'Kerken'; o.append(sv('circle', { r: 3 }), n); svg.append(o); }
    /* Ausschnitt eng um Karte und Säulen legen */
    const bb = d3.geoPath(proj).bounds(de); let x0 = bb[0][0], x1 = bb[1][0], y0 = Y0 + bb[0][1] * T, y1 = Y0 + bb[1][1] * T + 14;
    sites.forEach((s) => { const r = 3 + Math.sqrt(s.mw) * .17, h = 14 + s.mw / maxMW * 150; x0 = Math.min(x0, s.x - r); x1 = Math.max(x1, s.x + r); y0 = Math.min(y0, s.y - h - r); });
    svg.setAttribute('viewBox', `${(x0 - 8).toFixed(0)} ${(y0 - 8).toFixed(0)} ${(x1 - x0 + 16).toFixed(0)} ${(y1 - y0 + 16).toFixed(0)}`);
    const wrap = el('div', 'kw-wrap'); wrap.append(svg); box.replaceChildren(wrap, t);
    /* Auswahl: nächstgelegene Säule zum Zeiger, sonst Pfeiltasten (nach Leistung sortiert) */
    let order = [], pk = null; /* sichtbare Kraftwerke, siehe filter() */
    const sel = (k, src) => {
      const s = order[k]; sites.forEach((q) => q.gg.classList.toggle('on', q === s)); g.classList.add('sel');
      const lines = [[s.name, s.ort ? '· ' + s.ort : '', s.c], [KW_L[s.typ] || s.typ, nf(s.mw, 0) + ' MW'], [s.u == null ? 'Auslastung unbekannt' : `Auslastung ${nf(s.u * 100, 0)} %`, s.hasLive ? '(live je Block)' : s.u == null ? '' : '(geschätzt nach Art)']];
      const bt = betreiber(s.bloecke); if (bt) lines.splice(1, 0, [bt.n, 'Betreiber', null, bt.lg]);
      s.bloecke.slice(0, 6).forEach((bl) => lines.push([bl.name, bl.live_mw != null ? `${nf(bl.live_mw, 0)}/${nf(bl.mw, 0)} MW` : nf(bl.mw, 0) + ' MW']));
      if (s.bloecke.length > 6) lines.push([`+ ${s.bloecke.length - 6} weitere Blöcke`]);
      const b = box.getBoundingClientRect(), m = svg.getScreenCTM(); if (!m) return;
      const pt = new DOMPoint(s.x + s.r, s.y - s.h).matrixTransform(m);
      showTip(box, t, lines, pt.x - b.left, pt.y - b.top + 10);
    };
    svg.addEventListener('pointermove', (ev) => {
      const m = svg.getScreenCTM(); if (!m) return; const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse());
      let best = -1, bd = 1e9; order.forEach((s, k) => { const dx = Math.max(0, Math.abs(p.x - s.x) - s.r), dy = p.y > s.y ? p.y - s.y : p.y < s.y - s.h ? s.y - s.h - p.y : 0; const d = dx * dx + dy * dy * .6; if (d < bd) { bd = d; best = k; } });
      if (best >= 0 && bd < 1600 && best !== pk.i) pk.set(best, 'ptr');
    });
    const clear = () => { t.style.opacity = 0; g.classList.remove('sel'); sites.forEach((q) => q.gg.classList.remove('on')); };
    ['pointerleave', 'mouseleave'].forEach((e) => svg.addEventListener(e, clear));
    /* Filter: Klick auf eine Kraftwerksart zeigt nur diese, erneuter Klick oder „Alle“ wieder alles */
    const typs = Object.keys(KW_L).filter((k) => sites.some((s) => s.typ === k)); if (!typs.includes(S.kwTyp)) S.kwTyp = '';
    const card = box.closest('.c'); let fl = $('.kw-fl', card); if (!fl) { fl = el('div', 'kw-fl'); fl.setAttribute('role', 'group'); fl.setAttribute('aria-label', 'Kraftwerksart wählen'); box.before(fl); }
    const filter = (k) => {
      S.kwTyp = k; clear(); sites.forEach((s) => s.gg.classList.toggle('off', !!k && s.typ !== k));
      order = sites.filter((s) => !k || s.typ === k).sort((a, b) => a.mw - b.mw); pk = picker(box, box, order.length, sel, 'Kraftwerk');
      $$('[data-kw]', card).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kw === k)));
    };
    const kwBtn = (k, cls) => { const b = el('button', cls); b.type = 'button'; b.dataset.kw = k; b.addEventListener('click', () => { svg.classList.add('flt'); filter(k && S.kwTyp === k ? '' : k); }); return b; };
    fl.replaceChildren(...['', ...typs].map((k) => { const b = kwBtn(k, 'kw-b'); if (k) { const sw = el('i'); sw.style.background = col[k]; b.append(sw); } b.append(k ? KW_L[k] : 'Alle', el('span', null, nf(k ? sites.filter((s) => s.typ === k).length : sites.length, 0))); return b; }));
    /* Kennzahlen je Art */
    const sum = $('#kw-sum'); if (sum) { sum.replaceChildren(); ['braunkohle', 'steinkohle', 'gas', 'pumpspeicher'].forEach((k) => { const d = kwBtn(k, 'kw-m'); const n = el('span', null, KW_L[k]); const sw = el('i', 'sw'); sw.style.background = col[k]; n.prepend(sw); d.append(n, el('b', null, UT[k] == null ? '–' : nf(UT[k] * 100, 0) + ' %')); sum.append(d); }); }
    filter(S.kwTyp);
    const note = $('#kw-note'); if (note) note.textContent = live ? `Leistung je Block: ${K.live.quelle}, Stand ${new Date(K.live.stand).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr. Standorte: ${K.liste_quelle}.` : `Auslastung geschätzt: aktuelle Erzeugung je Kraftwerksart geteilt durch die installierte Leistung. ${sites.length} Standorte, ${K.liste_quelle}.`;
    requestAnimationFrame(() => svg.classList.add('up'));
  }

  /* ---------- Wetter für Wind und Sonne: Karte von oben, Farbe = Modellwert, Teilchen = Windrichtung ---------- */
  const WXM = {
    w: { dom: [0, 20], col: ['#4a0d18', '#a31a2b', '#e2303a', '#ff6a3c', '#ffa03c', '#f0d04a', '#8fdc58', '#2fd06c', '#1ab55c', '#109a4e', '#0b8443'], ticks: [0, 4, 8, 12, 16, 20], u: 'm/s', d: 0,
      note: 'Rot heißt Flaute, Grün viel Windstrom. Wind in 120 Metern Höhe, etwa auf Nabenhöhe moderner Anlagen. Ab rund 3 m/s liefern Windräder Strom, ab etwa 12 m/s ihre volle Leistung.' },
    r: { dom: [0, 900], pow: .5, col: ['#100b0d', '#5a1420', '#c42a35', '#ff7a3c', '#f7cf4a', '#a9dc50', '#2fd06c'], ticks: [0, 50, 200, 450, 900], u: 'W/m²', d: 0,
      note: 'Rot heißt wenig, Grün viel Solarstrom. Sonnenleistung auf einem Quadratmeter ebenem Boden. Ein klarer Mittag bringt im Sommer rund 900 W/m², im Dezember etwa 200 bis 300 W/m².' },
    t: { dom: [-10, 35], col: ['#140b3c', '#2d24a8', '#1f7cf0', '#1fd2d0', '#57e36b', '#f2ea32', '#ff7a1a', '#ef1f2f'], ticks: [-10, 0, 10, 20, 30], u: '°C', d: 0,
      note: 'Lufttemperatur zwei Meter über dem Boden. Kühle Solarmodule liefern bei gleicher Sonne etwas mehr Strom als heiße.' },
  };
  const WXI = {
    heiter: ['M139.84,84.41v0a68.22,68.22,0,0,0-41.65,46v-.11a44.08,44.08,0,0,0-38.54,5h0a48,48,0,1,1,80.19-50.94Z', 'M164,72a76.2,76.2,0,0,0-20.26,2.73,55.63,55.63,0,0,0-9.41-11.54l9.51-13.57a8,8,0,1,0-13.11-9.18L121.22,54A55.9,55.9,0,0,0,96,48c-.58,0-1.16,0-1.74,0L91.37,31.71a8,8,0,1,0-15.75,2.77L78.5,50.82A56.1,56.1,0,0,0,55.23,65.67L41.61,56.14a8,8,0,1,0-9.17,13.11L46,78.77A55.55,55.55,0,0,0,40,104c0,.57,0,1.15,0,1.72L23.71,108.6a8,8,0,0,0,1.38,15.88,8.24,8.24,0,0,0,1.39-.12l16.32-2.88a55.74,55.74,0,0,0,5.86,12.42A52,52,0,0,0,84,224h80a76,76,0,0,0,0-152ZM56,104a40,40,0,0,1,72.54-23.24,76.26,76.26,0,0,0-35.62,40,52.14,52.14,0,0,0-31,4.17A40,40,0,0,1,56,104ZM164,208H84a36,36,0,1,1,4.78-71.69c-.37,2.37-.63,4.79-.77,7.23a8,8,0,0,0,16,.92,58.91,58.91,0,0,1,1.88-11.81c0-.16.09-.32.12-.48A60.06,60.06,0,1,1,164,208Z'],
    nachtklar: ['M106.31,130.38ZM102.38,17.62h0A64.06,64.06,0,0,1,25.62,94.38h0A64.12,64.12,0,0,0,63,138.93h0a44.08,44.08,0,0,1,43.33-8.54,68.13,68.13,0,0,1,45.47-47.32l.15,0c0-1,.07-2,.07-3A64,64,0,0,0,102.38,17.62Z', 'M172,72a76.45,76.45,0,0,0-12.36,1A71.93,71.93,0,0,0,104.17,9.83a8,8,0,0,0-9.59,9.58A56.05,56.05,0,0,1,40,88a56.45,56.45,0,0,1-12.59-1.42,8,8,0,0,0-9.59,9.59,72.22,72.22,0,0,0,32.29,45.06A52,52,0,0,0,92,224h80a76,76,0,0,0,0-152ZM37.37,104c.87,0,1.75,0,2.63,0a72.08,72.08,0,0,0,72-72c0-.89,0-1.78,0-2.67a55.63,55.63,0,0,1,32,48,76.28,76.28,0,0,0-43,43.4A52,52,0,0,0,62,129.59,56.22,56.22,0,0,1,37.37,104ZM172,208H92a36,36,0,1,1,4.78-71.69c-.37,2.37-.63,4.79-.77,7.23a8,8,0,0,0,16,.92,58.91,58.91,0,0,1,1.88-11.81c0-.16.09-.32.12-.48A60.06,60.06,0,1,1,172,208Z'],
    regen: ['M224,92a68,68,0,0,1-68,68H76A44,44,0,1,1,90.2,74.34v.11A68.06,68.06,0,0,1,224,92Z', 'M158.66,196.44l-32,48a8,8,0,1,1-13.32-8.88l32-48a8,8,0,0,1,13.32,8.88ZM232,92a76.08,76.08,0,0,1-76,76H132.28l-29.62,44.44a8,8,0,1,1-13.32-8.88L113.05,168H76A52,52,0,0,1,76,64a53.26,53.26,0,0,1,8.92.76A76.08,76.08,0,0,1,232,92Zm-16,0A60.06,60.06,0,0,0,96,88.46a8,8,0,0,1-16-.92q.21-3.66.77-7.23A38.11,38.11,0,0,0,76,80a36,36,0,0,0,0,72h80A60.07,60.07,0,0,0,216,92Z'],
    schnee: ['M224,92a68,68,0,0,1-68,68H76A44,44,0,1,1,90.2,74.34v.11A68.06,68.06,0,0,1,224,92Z', 'M88,196a12,12,0,1,1-12-12A12,12,0,0,1,88,196Zm28,4a12,12,0,1,0,12,12A12,12,0,0,0,116,200Zm48-16a12,12,0,1,0,12,12A12,12,0,0,0,164,184ZM68,224a12,12,0,1,0,12,12A12,12,0,0,0,68,224Zm88,0a12,12,0,1,0,12,12A12,12,0,0,0,156,224ZM232,92a76.08,76.08,0,0,1-76,76H76A52,52,0,0,1,76,64a53.26,53.26,0,0,1,8.92.76A76.08,76.08,0,0,1,232,92Zm-16,0A60.06,60.06,0,0,0,96,88.46a8,8,0,0,1-16-.92q.21-3.66.77-7.23A38.11,38.11,0,0,0,76,80a36,36,0,0,0,0,72h80A60.07,60.07,0,0,0,216,92Z'],
    gewitter: ['M224,92a68,68,0,0,1-68,68H76A44,44,0,1,1,90.2,74.34v.11A68.06,68.06,0,0,1,224,92Z', 'M156,16A76.2,76.2,0,0,0,84.92,64.76,53.26,53.26,0,0,0,76,64a52,52,0,0,0,0,104h37.87L97.14,195.88A8,8,0,0,0,104,208h25.87l-16.73,27.88a8,8,0,0,0,13.72,8.24l24-40A8,8,0,0,0,144,192H118.13l14.4-24H156a76,76,0,0,0,0-152Zm0,136H76a36,36,0,0,1,0-72,38.11,38.11,0,0,1,4.78.31q-.56,3.57-.77,7.23a8,8,0,0,0,16,.92A60.06,60.06,0,1,1,156,152Z'],
    nebel: ['M224,100a68,68,0,0,1-68,68H76A44,44,0,1,1,90.2,82.34v.11A68.06,68.06,0,0,1,224,100Z', 'M120,208H72a8,8,0,0,1,0-16h48a8,8,0,0,1,0,16Zm64-16H160a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Zm-24,32H104a8,8,0,0,0,0,16h56a8,8,0,0,0,0-16Zm72-124a76.08,76.08,0,0,1-76,76H76A52,52,0,0,1,76,72a53.26,53.26,0,0,1,8.92.76A76.08,76.08,0,0,1,232,100Zm-16,0A60.06,60.06,0,0,0,96,96.46a8,8,0,0,1-16-.92q.21-3.66.77-7.23A38.11,38.11,0,0,0,76,88a36,36,0,0,0,0,72h80A60.07,60.07,0,0,0,216,100Z'],
    sonne: ['M184,128a56,56,0,1,1-56-56A56,56,0,0,1,184,128Z', 'M120,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm72,88a64,64,0,1,1-64-64A64.07,64.07,0,0,1,192,128Zm-16,0a48,48,0,1,0-48,48A48.05,48.05,0,0,0,176,128ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-16-16A8,8,0,0,0,42.34,53.66Zm0,116.68-16,16a8,8,0,0,0,11.32,11.32l16-16a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l16-16a8,8,0,0,0-11.32-11.32l-16,16A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32-11.32ZM48,128a8,8,0,0,0-8-8H16a8,8,0,0,0,0,16H40A8,8,0,0,0,48,128Zm80,80a8,8,0,0,0-8,8v24a8,8,0,0,0,16,0V216A8,8,0,0,0,128,208Zm112-88H216a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Z'],
    wolke: ['M240,128a80,80,0,0,1-80,80H72A56,56,0,1,1,85.92,97.74l0,.1A80,80,0,0,1,240,128Z', 'M160,40A88.09,88.09,0,0,0,81.29,88.67,64,64,0,1,0,72,216h88a88,88,0,0,0,0-176Zm0,160H72a48,48,0,0,1,0-96c1.1,0,2.2,0,3.29.11A88,88,0,0,0,72,128a8,8,0,0,0,16,0,72,72,0,1,1,72,72Z'],
    nacht: ['M227.89,147.89A96,96,0,1,1,108.11,28.11,96.09,96.09,0,0,0,227.89,147.89Z', 'M233.54,142.23a8,8,0,0,0-8-2,88.08,88.08,0,0,1-109.8-109.8,8,8,0,0,0-10-10,104.84,104.84,0,0,0-52.91,37A104,104,0,0,0,136,224a103.09,103.09,0,0,0,62.52-20.88,104.84,104.84,0,0,0,37-52.91A8,8,0,0,0,233.54,142.23ZM188.9,190.34A88,88,0,0,1,65.66,67.11a89,89,0,0,1,31.4-26A106,106,0,0,0,96,56,104.11,104.11,0,0,0,200,160a106,106,0,0,0,14.92-1.06A89,89,0,0,1,188.9,190.34Z'],
    start: ['M228.23,134.69,84.15,222.81A8,8,0,0,1,72,216.12V39.88a8,8,0,0,1,12.15-6.69l144.08,88.12A7.82,7.82,0,0,1,228.23,134.69Z', 'M232.4,114.49,88.32,26.35a16,16,0,0,0-16.2-.3A15.86,15.86,0,0,0,64,39.87V216.13A15.94,15.94,0,0,0,80,232a16.07,16.07,0,0,0,8.36-2.35L232.4,141.51a15.81,15.81,0,0,0,0-27ZM80,215.94V40l143.83,88Z'],
    pause: ['M208,48V208a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V48a8,8,0,0,1,8-8h40A8,8,0,0,1,208,48ZM96,40H56a8,8,0,0,0-8,8V208a8,8,0,0,0,8,8H96a8,8,0,0,0,8-8V48A8,8,0,0,0,96,40Z', 'M200,32H160a16,16,0,0,0-16,16V208a16,16,0,0,0,16,16h40a16,16,0,0,0,16-16V48A16,16,0,0,0,200,32Zm0,176H160V48h40ZM96,32H56A16,16,0,0,0,40,48V208a16,16,0,0,0,16,16H96a16,16,0,0,0,16-16V48A16,16,0,0,0,96,32Zm0,176H56V48H96Z'],
  };
  const wxIcon = (k) => { const s = sv('svg', { viewBox: '0 0 256 256', fill: 'currentColor', class: 'wx-i wx-' + k, 'aria-hidden': 'true' }); sv('path', { d: WXI[k][0], opacity: .25 }, s); sv('path', { d: WXI[k][1] }, s); return s; };
  const BFT = [.3, 1.6, 3.4, 5.5, 8, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
  const bft = (v) => { const i = BFT.findIndex((x) => v < x); return i < 0 ? 12 : i; };
  const wxSun = (r, s) => (r < 5 ? ['nacht', 'dunkel'] : s >= 120 ? ['sonne', 'Sonne scheint'] : ['wolke', 'wolkig']); /* WMO: Sonnenschein ab 120 W/m² Direktstrahlung */
  const deg0 = (v) => nf(Math.round(v) || 0, 0); /* ohne „-0“ */
  S.wxMode = 'w'; S.wxOff = 0; S.wxSort = { k: '', auf: true }; /* Tabelle: '' = von Nord nach Süd */
  const WXS = { '': 'M184.49,167.51a12,12,0,0,1,0,17l-48,48a12,12,0,0,1-17,0l-48-48a12,12,0,0,1,17-17L128,207l39.51-39.52A12,12,0,0,1,184.49,167.51Zm-96-79L128,49l39.51,39.52a12,12,0,0,0,17-17l-48-48a12,12,0,0,0-17,0l-48,48a12,12,0,0,0,17,17Z', auf: 'M216.49,168.49a12,12,0,0,1-17,0L128,97,56.49,168.49a12,12,0,0,1-17-17l80-80a12,12,0,0,1,17,0l80,80A12,12,0,0,1,216.49,168.49Z', ab: 'M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z' };
  let WX = null; /* laufende Karte: Zeichenfunktionen und Teilchen */

  async function drawWetter() {
    const box = $('#c-wx'); if (!box) return; segInit('#wx-seg', 'wxMode', () => WX && WX.mode());
    const D = S.wx, now0 = Date.now() / 1000;
    if (!D || !D.raster || now0 > D.t0 + (D.n - 1) * 3600) {
      if (WX) { WX.stop(); WX = null; }
      box.replaceChildren(el('p', 'err', 'Wetterdaten folgen mit der nächsten Aktualisierung.')); $('#card-wx').classList.add('leer'); return;
    }
    let geo; try { geo = await loadGeo(); } catch (e) { return; }
    const de = geo.countries.find((f) => f.id === 'DE'); if (!de) return;
    if (WX) WX.stop();
    $('#card-wx').classList.remove('leer');
    const G = D.raster, dpr = Math.min(2, devicePixelRatio || 1);
    const W = Math.min(620, Math.max(260, box.clientWidth)), H = Math.round(W * 1.2);
    const proj = d3.geoConicConformal().parallels([48, 54]).rotate([-10.4, 0]).fitExtent([[W * .07, H * .05], [W * .93, H * .96]], de);
    const deP = new Path2D(d3.geoPath(proj)(de));
    /* Rasterlage jedes Bildpunkts einmal vorab (halbe Auflösung genügt, die Werte sind weich) */
    const w = Math.ceil(W / 2), h = Math.ceil(H / 2), gx = new Float32Array(w * h), gy = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [lo, la] = proj.invert([x * 2 + 1, y * 2 + 1]); gx[y * w + x] = (lo - G.lon0) / G.dlon; gy[y * w + x] = (la - G.lat0) / G.dlat; }
    const cr = (t, k) => (k === 0 ? ((-t + 2) * t - 1) * t : k === 1 ? (3 * t - 5) * t * t + 2 : k === 2 ? ((-3 * t + 4) * t + 1) * t : (t - 1) * t * t) / 2;
    const at = (F, x, y) => { /* kubisch geglättet (Catmull-Rom), damit das Raster nicht durchscheint */
      x = Math.max(0, Math.min(G.nx - 1.001, x)); y = Math.max(0, Math.min(G.ny - 1.001, y));
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0; let s = 0;
      for (let j = 0; j < 4; j++) { const wy = cr(fy, j), yy = Math.max(0, Math.min(G.ny - 1, y0 + j - 1)) * G.nx; for (let i = 0; i < 4; i++) s += wy * cr(fx, i) * F[yy + Math.max(0, Math.min(G.nx - 1, x0 + i - 1))]; }
      return s;
    };
    /* dieselbe Glättung für alle Bildpunkte, Gewichte einmal berechnet: Zellnummer und je 4 Gewichte in x und y */
    const RN = G.nx + 3, cell = new Uint16Array(w * h), wt = new Float32Array(w * h * 8);
    for (let i = 0; i < w * h; i++) {
      const x = Math.max(0, Math.min(G.nx - 1.001, gx[i])), y = Math.max(0, Math.min(G.ny - 1.001, gy[i])), x0 = x | 0, y0 = y | 0;
      cell[i] = y0 * RN + x0; for (let k = 0; k < 4; k++) { wt[i * 8 + k] = cr(x - x0, k); wt[i * 8 + 4 + k] = cr(y - y0, k); }
    }
    const pad = (A) => { /* Rand um eine Zelle verlängern, damit beim Zeichnen keine Grenzprüfung nötig ist */
      const B = new Float32Array(RN * (G.ny + 3)); for (let y = 0; y < G.ny + 3; y++) for (let x = 0; x < RN; x++) B[y * RN + x] = A[Math.max(0, Math.min(G.ny - 1, y - 1)) * G.nx + Math.max(0, Math.min(G.nx - 1, x - 1))]; return B; };
    const lerpT = (a, f) => { const i = Math.min(D.n - 2, Math.floor(f)), q = f - i; return a[i] + (a[i + 1] - a[i]) * q; };
    const rast = (k, f, div) => { const i = Math.min(D.n - 2, Math.floor(f)), q = f - i, a = D[k][i], b = D[k][i + 1]; return Float32Array.from(a, (v, n) => (v + (b[n] - v) * q) / div); };
    const wind = (f) => { const i = Math.min(D.n - 2, Math.floor(f)), q = f - i, n = D.w[0].length, U = new Float32Array(n), V = new Float32Array(n); /* Richtung = woher der Wind kommt */
      for (let k = 0; k < n; k++) for (const [t, g] of [[i, 1 - q], [i + 1, q]]) { const s = D.w[t][k] / 10, r = D.d[t][k] * Math.PI / 180; U[k] -= Math.sin(r) * s * g; V[k] -= Math.cos(r) * s * g; }
      return [U, V]; };

    const wrap = el('div', 'wx-map'); wrap.style.aspectRatio = `${W} / ${H}`; wrap.style.maxWidth = W + 'px';
    const mk = (cls, k) => { const c = el('canvas', cls); c.width = W * k; c.height = H * k; wrap.append(c); return c; };
    const cF = mk('wx-f', dpr), cP = mk('wx-p', dpr), fx = cF.getContext('2d'), px = cP.getContext('2d');
    const small = document.createElement('canvas'); small.width = w; small.height = h; const sx = small.getContext('2d'), img = sx.createImageData(w, h);
    const labs = D.orte.map((o) => { const p = proj(o.ll), e = el('div', 'wx-o' + (p[0] > W * .8 || o.n === 'Leipzig' || o.n === 'Kerken' ? ' li' : '')); e.style.left = p[0] / W * 100 + '%'; e.style.top = p[1] / H * 100 + '%'; const b = el('b'); e.append(b, el('span', null, o.n)); wrap.append(e); return [e, b]; });
    const t = tip(box); box.replaceChildren(wrap, t);

    const lut = {}; Object.entries(WXM).forEach(([k, m]) => { const sc = d3.scaleLinear().domain(m.col.map((_, i) => i / (m.col.length - 1))).range(m.col).interpolate(d3.interpolateRgb); lut[k] = Array.from({ length: 256 }, (_, i) => { const c = d3.rgb(sc(i / 255)); return [c.r, c.g, c.b]; }); });
    const pos = (m, v) => Math.pow(Math.max(0, Math.min(1, (v - m.dom[0]) / (m.dom[1] - m.dom[0]))), m.pow || 1);

    let f = 0, F = {}, U, V, raf = 0, play = 0, seen = true;
    const paint = () => {
      const k = S.wxMode, m = WXM[k], L = lut[k], A = pad(F[k]), d = img.data;
      for (let i = 0, n = w * h; i < n; i++) {
        const q = i * 8, a = wt[q], b = wt[q + 1], e = wt[q + 2], g = wt[q + 3]; let v = 0;
        for (let j = 0, o = cell[i]; j < 4; j++, o += RN) v += wt[q + 4 + j] * (a * A[o] + b * A[o + 1] + e * A[o + 2] + g * A[o + 3]);
        const c = L[Math.round(pos(m, v) * 255)]; d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; }
      sx.putImageData(img, 0, 0);
      fx.setTransform(dpr, 0, 0, dpr, 0, 0); fx.clearRect(0, 0, W, H); fx.imageSmoothingQuality = 'high';
      fx.globalAlpha = .34; fx.drawImage(small, 0, 0, W, H); fx.globalAlpha = 1;
      /* Umland und Meer laufen weich aus, Deutschland selbst bleibt vollständig */
      fx.save(); fx.globalCompositeOperation = 'destination-in'; fx.translate(W / 2, H / 2); fx.scale(W / 2, H / 2); const rg = fx.createRadialGradient(0, 0, .7, 0, 0, 1); rg.addColorStop(0, '#000'); rg.addColorStop(1, 'transparent'); fx.fillStyle = rg; fx.fillRect(-1, -1, 2, 2); fx.restore();
      fx.save(); fx.clip(deP); fx.drawImage(small, 0, 0, W, H); fx.restore();
      fx.strokeStyle = WS(.6); fx.lineWidth = 1.1; fx.stroke(deP);
      if (k === 'w' && !MOTION) { /* ohne Animation: Pfeile statt Teilchen */
        fx.strokeStyle = WS(.7); fx.lineWidth = 1.2;
        for (let y = 24; y < H; y += 34) for (let x = 24; x < W; x += 34) { const [lo, la] = proj.invert([x, y]), i = (lo - G.lon0) / G.dlon, j2 = (la - G.lat0) / G.dlat, u = at(U, i, j2), v = -at(V, i, j2), s = Math.hypot(u, v) || 1, a = u / s * 8, b = v / s * 8; fx.beginPath(); fx.moveTo(x - a, y - b); fx.lineTo(x + a, y + b); fx.lineTo(x + a * .3 - b * .5, y + b * .3 + a * .5); fx.moveTo(x + a, y + b); fx.lineTo(x + a * .3 + b * .5, y + b * .3 - a * .5); fx.stroke(); }
      }
    };
    const val = (o, k) => lerpT(o[k], f);
    const fmtV = (k, v) => (k === 't' ? deg0(v) + '°' : nf(Math.max(0, v), 0));
    const rows2 = $('#wx-orte');
    /* Tabelle sortieren: Klick auf den Spaltenkopf, Zahlen zuerst absteigend, Orte zuerst von A bis Z */
    const sortRows = () => {
      const { k, auf } = S.wxSort, tr = [...rows2.children], name = (a, b) => D.orte[a.dataset.i].n.localeCompare(D.orte[b.dataset.i].n, 'de');
      const by = !k ? (a, b) => a.dataset.i - b.dataset.i : k === 'n' ? (a, b) => (auf ? 1 : -1) * name(a, b) : (a, b) => (auf ? 1 : -1) * (val(D.orte[a.dataset.i], k) - val(D.orte[b.dataset.i], k)) || name(a, b);
      const neu = tr.slice().sort(by); if (neu.some((r, i) => r !== tr[i])) rows2.append(...neu);
    };
    const heads = $$('#card-wx .wx-tab thead th'); const headState = () => heads.forEach((th) => {
      const on = th.dataset.s === S.wxSort.k; if (on) th.setAttribute('aria-sort', S.wxSort.auf ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort');
      th.querySelector('path').setAttribute('d', WXS[on ? (S.wxSort.auf ? 'auf' : 'ab') : '']);
    });
    heads.forEach((th) => {
      if (!th.dataset.s) { th.dataset.s = th.dataset.wc || 'n'; const b = el('button'); b.type = 'button'; b.title = 'Sortieren'; b.append(...th.childNodes); const ic = sv('svg', { viewBox: '0 0 256 256', fill: 'currentColor', 'aria-hidden': 'true' }); sv('path', {}, ic); const sm = b.querySelector('small'); if (sm) sm.before(ic); else b.append(ic); th.append(b); }
      th.firstChild.onclick = () => { const k = th.dataset.s; S.wxSort = S.wxSort.k === k ? { k, auf: !S.wxSort.auf } : { k, auf: k === 'n' }; headState(); sortRows(); };
    });
    headState();
    const texts = () => {
      const k = S.wxMode; labs.forEach(([, b], i) => { b.textContent = fmtV(k, val(D.orte[i], k)); });
      if (rows2) {
        if (rows2.children.length !== D.orte.length) {
          rows2.replaceChildren(...D.orte.map((o, i) => { const tr = el('tr'); tr.append(el('th', null, o.n), el('td', 'w'), el('td', 'r'), el('td', 't')); tr.firstChild.scope = 'row'; tr.dataset.i = i; return tr; }));
        }
        [...rows2.children].forEach((tr) => {
          const i = +tr.dataset.i, o = D.orte[i], [ic, tx] = wxSun(val(o, 'r'), val(o, 's')); const td = tr.children;
          td[1].textContent = nf(val(o, 'w'), 0); td[3].textContent = deg0(val(o, 't')) + '°';
          const r = td[2]; if (r.dataset.i !== ic) { r.dataset.i = ic; r.title = tx; r.replaceChildren(el('span'), wxIcon(ic), el('span', 'sr', tx)); } r.firstChild.textContent = ic === 'nacht' ? '' : nf(Math.max(0, val(o, 'r')), 0);
          tr.onpointerenter = () => labs[i][0].classList.add('on'); tr.onpointerleave = tr.onmouseleave = () => labs[i][0].classList.remove('on');
        });
        $$('#card-wx [data-wc]').forEach((c) => c.classList.toggle('on', c.dataset.wc === k)); rows2.dataset.on = k; sortRows();
      }
      const best = (k2) => D.orte.reduce((a, o) => (val(o, k2) > val(a, k2) ? o : a)), lo = Math.min(...D.orte.map((o) => val(o, 't'))), hi = Math.max(...D.orte.map((o) => val(o, 't')));
      const bw = best('w'), br = best('r'), n = D.orte.filter((o) => wxSun(val(o, 'r'), val(o, 's'))[0] === 'sonne').length, dark = val(br, 'r') < 5;
      const M = (id, v, e) => { const b = $(id); if (b) b.replaceChildren(v, el('em', null, e || '\u00a0')); }; /* zweite Zeile bleibt immer stehen, sonst springt die Karte beim Abspielen */
      M('#wx-m-w', nf(val(bw, 'w'), 0) + ' m/s', bw.n); M('#wx-m-r', dark ? 'Nacht' : nf(val(br, 'r'), 0) + ' W/m²', dark ? '' : br.n);
      M('#wx-m-s', dark ? '–' : `${n} von ${D.orte.length}`, dark ? '' : 'Orten'); M('#wx-m-t', `${deg0(lo)} bis ${deg0(hi)} °C`);
      const ts = D.t0 + f * 3600, cl = $('#wx-zeit'); if (cl) cl.textContent = S.wxOff < .01 ? `Jetzt, ${hhmm(ts)} Uhr` : `${berlinDay(new Date(ts * 1000)) === berlinDay() ? 'Heute' : 'Morgen'}, ${hhmm(ts)} Uhr`;
    };
    const legend = () => {
      const m = WXM[S.wxMode], lg = $('#wx-leg'); if (!lg) return; const bar = el('div', 'wx-bar'); bar.style.background = `linear-gradient(90deg,${m.col.join(',')})`;
      const tk = el('div', 'wx-tk'); m.ticks.forEach((v) => { const s = el('span', null, nf(v, 0)); s.style.left = pos(m, v) * 100 + '%'; tk.append(s); });
      lg.replaceChildren(bar, el('span', 'wx-u', m.u), tk); const nt = $('#wx-note'); if (nt) nt.textContent = m.note;
    };
    /* Zeit: 0 = jetzt, sonst Stunden voraus */
    const maxOff = () => Math.max(1, Math.min(24, Math.floor(D.n - 1 - (Date.now() / 1000 - D.t0) / 3600)));
    let shown = -1; /* Zeitschritt der zuletzt geschriebenen Zahlen */
    const time = (off) => {
      S.wxOff = Math.max(0, Math.min(maxOff(), off)); f = Math.max(0, Math.min(D.n - 1, (Date.now() / 1000 - D.t0) / 3600 + S.wxOff));
      F = { w: rast('w', f, 10), r: rast('r', f, 1), t: rast('t', f, 10) }; [U, V] = wind(f); paint();
      /* beim Abspielen Zahlen nur je Viertelstunde neu schreiben, die Farben laufen weiter fließend */
      const q = Math.floor(S.wxOff * 4); if (!play || q !== shown) { shown = q; texts(); }
      const s = $('#wx-t'); if (s) { s.max = maxOff(); s.value = S.wxOff; s.setAttribute('aria-valuetext', $('#wx-zeit').textContent); s.style.setProperty('--p', S.wxOff / maxOff() * 100 + '%'); }
    };
    /* Teilchen ziehen mit dem Wind und hinterlassen kurze Spuren */
    const N = Math.round(W * 1.1), P = Array.from({ length: N }, () => ({ x: Math.random() * W, y: Math.random() * H, a: Math.random() * 90 }));
    let last = 0;
    const loop = (ts) => {
      raf = 0; const dt = Math.min(50, ts - last || 16) / 16.7; last = ts;
      if (play) { const o = S.wxOff + dt * .035; if (o >= maxOff()) { setPlay(false); time(maxOff()); } else time(o); }
      if (S.wxMode === 'w' && MOTION) {
        px.setTransform(dpr, 0, 0, dpr, 0, 0); px.globalCompositeOperation = 'destination-in'; px.fillStyle = `rgba(0,0,0,${Math.pow(.93, dt)})`; px.fillRect(0, 0, W, H);
        px.globalCompositeOperation = 'source-over'; px.strokeStyle = WS(.75); px.lineWidth = 1.1; px.beginPath();
        P.forEach((p) => {
          const q = (Math.min(h - 1, p.y >> 1)) * w + Math.min(w - 1, p.x >> 1), i = Math.max(0, Math.min(G.nx - 1, Math.round(gx[q]))) + G.nx * Math.max(0, Math.min(G.ny - 1, Math.round(gy[q])));
          const nx = p.x + U[i] * .11 * dt, ny = p.y - V[i] * .11 * dt; px.moveTo(p.x, p.y); px.lineTo(nx, ny); p.x = nx; p.y = ny; p.a += dt;
          if (p.a > 110 || nx < 0 || ny < 0 || nx >= W || ny >= H) { p.x = Math.random() * W; p.y = Math.random() * H; p.a = Math.random() * 40; }
        });
        px.stroke();
      }
      kick();
    };
    const kick = () => { if (!raf && seen && !document.hidden && (play || (S.wxMode === 'w' && MOTION))) raf = requestAnimationFrame(loop); };
    const pb = $('#wx-play'); const setPlay = (on) => { play = on ? 1 : 0; if (pb) { pb.replaceChildren(wxIcon(on ? 'pause' : 'start')); pb.setAttribute('aria-label', on ? 'Anhalten' : 'Die nächsten Stunden abspielen'); } last = performance.now(); kick(); };
    if (pb) pb.onclick = () => { if (!play && S.wxOff >= maxOff() - .05) time(0); setPlay(!play); };
    const sl = $('#wx-t'); if (sl) sl.oninput = () => { setPlay(false); time(+sl.value); };
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; last = performance.now(); kick(); }) : null; if (io) io.observe(wrap);
    const vis = () => { last = performance.now(); kick(); }; document.addEventListener('visibilitychange', vis);
    /* Werte unter dem Zeiger */
    wrap.addEventListener('pointermove', (ev) => {
      const b = wrap.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width * W, y = (ev.clientY - b.top) / b.height * H; const [lo, la] = proj.invert([x, y]), i = (lo - G.lon0) / G.dlon, k = (la - G.lat0) / G.dlat;
      let nb = null, nd = 28 * 28; D.orte.forEach((o, n) => { const p = proj(o.ll), d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < nd) { nd = d; nb = n; } });
      labs.forEach(([e], n) => e.classList.toggle('on', n === nb)); const o = nb == null ? null : D.orte[nb];
      const g = (q) => (o ? val(o, q) : at(F[q], i, k)); const L = [[o ? o.n : 'An dieser Stelle'], ['Wind in 120 m', nf(Math.max(0, g('w')), 1) + ' m/s', ET.wind]];
      if (o) L.push(['am Boden', `${nf(val(o, 'w10'), 1)} m/s, Windstärke ${bft(val(o, 'w10'))}`]);
      L.push(['Sonne', nf(Math.max(0, g('r')), 0) + ' W/m²' + (o ? `, ${wxSun(val(o, 'r'), val(o, 's'))[1]}` : ''), ET.solar], ['Temperatur', nf(g('t'), 1) + ' °C', C.fg]);
      showTip(box, t, L, ev.clientX - box.getBoundingClientRect().left, 0);
    });
    ['pointerleave', 'mouseleave'].forEach((e) => wrap.addEventListener(e, () => { t.style.opacity = 0; labs.forEach(([x]) => x.classList.remove('on')); }));
    WX = { mode: () => { px.setTransform(1, 0, 0, 1, 0, 0); px.clearRect(0, 0, cP.width, cP.height); paint(); texts(); legend(); kick(); }, stop: () => { cancelAnimationFrame(raf); raf = 0; seen = false; play = 0; if (io) io.disconnect(); document.removeEventListener('visibilitychange', vis); } };
    legend(); time(S.wxOff); setPlay(false);
  }

  function drawErz() {
    const box = $('#c-erz'); if (!S.erz.length) return;
    const d = S.erz.map((r) => { const c = +r.veraenderung; return { label: r.quelle, v: +r.twh, ee: true, col: etOf(r.quelle), extra: el('em', DASH.klasse(c, 1), (c > 0 ? '+' : c < 0 ? '−' : '') + nf(Math.abs(c), 1) + ' %') }; }).sort((a, b) => b.v - a.v);
    hrows(box, d, { fmt: (v) => nf(v, 1) + ' TWh' });
  }

  /* ---------------- Bildliche Darstellungen ---------------- */
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, at = {}, parent) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) if (v != null) e.setAttribute(k, v); if (parent) parent.append(e); return e; };
  let uid = 0; const nid = (p) => `${p}${++uid}`;

  /* Gasspeicher als stehende Tanks: Füllstand steigt beim Einblenden, Oberfläche wogt leicht */
  function drawTanks() {
    const box = $('#tanks'); box.replaceChildren();
    [['gas_de', 'Deutschland'], ['gas_eu', 'EU']].forEach(([id, name], ix) => {
      const r = kRow(id); if (!r) return; const v = Math.max(0, Math.min(100, +r.wert));
      const t = el('div', 'tank');
      const W = 160, X0 = 22, X1 = 138, RX = (X1 - X0) / 2, RY = 10, TOP = 26, BOT = 222, H = BOT - TOP;
      const lvl = BOT - H * v / 100;
      const svg = sv('svg', { viewBox: `0 0 ${W} 250`, role: 'img', 'aria-label': `Gasspeicher ${name}: ${nf(v, 1)} Prozent gefüllt` });
      const defs = sv('defs', {}, svg); const cid = nid('tc'), gid = nid('tg'), sid = nid('ts');
      const body = `M${X0},${TOP} a${RX},${RY} 0 0 1 ${2 * RX},0 V${BOT} a${RX},${RY} 0 0 1 ${-2 * RX},0 Z`;
      sv('path', { d: body }, sv('clipPath', { id: cid }, defs));
      const lg = sv('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: BOT, y2: BOT + Math.max(20, BOT - lvl) }, defs);
      sv('stop', { offset: 0, 'stop-color': wert(v / 100) }, lg); sv('stop', { offset: 1, 'stop-color': d3.color(wert(v / 100)).darker(2.6), 'stop-opacity': .9 }, lg);
      const sg = sv('linearGradient', { id: sid, x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
      [[0, .0], [.12, .16], [.3, .03], [.8, 0], [1, .1]].forEach(([o, a]) => sv('stop', { offset: o, 'stop-color': '#fff', 'stop-opacity': a }, sg));
      /* Körper */
      sv('path', { d: body, fill: WS(.035), stroke: WS(.18), 'stroke-width': 1.2 }, svg);
      /* Füllung */
      const cl = sv('g', { 'clip-path': `url(#${cid})` }, svg);
      const lv = sv('g', { class: 'lv', style: `--lv:${lvl - BOT}px` }, cl);
      const wave = (amp, len, y0) => { let d = `M${X0 - len * 2},${BOT + y0}`; for (let x = X0 - len * 2; x < X1 + len * 2; x += len) d += ` q${len / 4},${-amp} ${len / 2},0 t${len / 2},0`; return d + ` V${BOT + 260} H${X0 - len * 2} Z`; };
      sv('path', { class: 'wv w2', d: wave(3, 46, -1), style: '--wl:-46px', fill: wert(v / 100), opacity: .35 }, sv('g', {}, lv));
      sv('path', { class: 'wv', d: wave(2.4, 58, 1), style: '--wl:-58px', fill: `url(#${gid})` }, sv('g', {}, lv));
      sv('rect', { x: X0, y: TOP - RY, width: X1 - X0, height: H + 2 * RY, fill: `url(#${sid})` }, cl);
      /* Ringe bei 25/50/75 % mit Beschriftung */
      [25, 50, 75].forEach((p) => { const y = BOT - H * p / 100; sv('path', { d: `M${X0},${y} a${RX},${RY} 0 0 0 ${2 * RX},0`, fill: 'none', stroke: WS(.12), 'stroke-dasharray': '2 4' }, svg); const tx = sv('text', { x: X1 + 6, y: y + 3, class: 'tk' }, svg); tx.textContent = p; });
      sv('path', { d: `M${X0},${TOP} a${RX},${RY} 0 0 0 ${2 * RX},0`, fill: 'none', stroke: WS(.18), 'stroke-width': 1.2 }, svg);
      sv('ellipse', { cx: W / 2, cy: BOT + 18, rx: RX + 8, ry: 5, fill: SH(.35) }, svg);
      const fig = el('div', 'tk-fig'); fig.append(svg); fig.style.setProperty('--d', ix * 160 + 'ms');
      const top = el('div', 'top'); const b = el('b', null, nf(v, 1)); b.append(el('small', null, '%')); top.append(el('span', null, name), b);
      t.append(fig, top, kontext('div', 'c2', r, vortag(r.kontext)), srcNode(r, 'src')); box.append(t);
    });
  }

  /* Wie Deutschland heizt: 100 Häuser, jedes steht für 1 % der Wohnungen */
  function drawHouses(box) {
    const blk = S.vb && S.vb[box.dataset.houses]; if (!blk) return; box.replaceChildren(); box.classList.add('houses');
    const rs = blk.rows.map((r) => ({ ...r })); const fl = rs.map((r) => Math.floor(r.wert)); let left = 100 - fl.reduce((a, b) => a + b, 0);
    rs.map((r, i) => [r.wert - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { fl[i]++; left--; } });
    const hot = [.1, 0, .35, .22], cool = [1, .85, .7]; let hi = 0, ci = 0;
    rs.forEach((r) => { r.col = etOf(r.name) || (r.ee ? wert(cool[ci++ % 3]) : wert(hot[hi++ % 4])); });
    const COLS = box.clientWidth && box.clientWidth < 460 ? 10 : 20, cw = 20, chh = 20; const svg = sv('svg', { viewBox: `0 0 ${COLS * cw} ${100 / COLS * chh}`, role: 'img', 'aria-label': rs.map((r) => `${r.name} ${nf(r.wert, 1)} %`).join(', ') });
    const sym = sv('symbol', { id: 'hs', viewBox: '0 0 20 20' }, sv('defs', {}, svg));
    sv('path', { d: 'M3 9.5 10 3.5 17 9.5V17H3Z' }, sym); sv('rect', { x: 8.4, y: 12, width: 3.2, height: 5, fill: 'rgba(0,0,0,.35)' }, sym);
    let k = 0; const groups = [];
    rs.forEach((r, ri) => { const g = sv('g', { 'data-i': ri }, svg); groups.push(g); for (let n = 0; n < fl[ri]; n++, k++) { const x = (k % COLS) * cw, y = Math.floor(k / COLS) * chh; sv('use', { href: '#hs', x, y, width: cw, height: chh, fill: r.col, class: 'h', style: `--d:${k * 9}ms` }, g); } });
    const ul = el('ul', 'rows');
    rs.forEach((r, i) => { const li = el('li'); const sw = el('span', 'sw'); sw.style.background = r.col; li.append(sw, el('span', 'n', r.name), el('span', 'a', nf(blk.wohnungen_mio * r.wert / 100, 1) + ' Mio.'), el('span', 'p', nf(r.wert, 1) + ' %'));
      const on = (x) => { svg.classList.toggle('focus', x); groups.forEach((g, gi) => g.classList.toggle('on', x && gi === i)); li.classList.toggle('on', x); };
      li.addEventListener('pointerenter', () => on(true)); li.addEventListener('pointerleave', () => on(false)); groups[i].addEventListener('pointerenter', () => on(true)); groups[i].addEventListener('pointerleave', () => on(false)); ul.append(li); });
    const fig = el('div', 'h-fig'); fig.append(svg);
    box.append(fig, el('p', 'note', `Ein Haus ≈ ${nf(blk.wohnungen_mio * 10, 0)}.000 Wohnungen`), ul);
  }

  /* Woraus der Strompreis besteht: Münzstapel, eine Münze = 1 Cent */
  const drawSpSub = () => { const sp = S.vb && S.vb[S.sp]; if (sp) $('#v-sp-sub').textContent = `${nf(sp.summe, 1)} ct/kWh im Schnitt${sp.vorjahr ? ` ohne Mehrwertsteuer (2025: ${nf(sp.vorjahr, 1)} ct)` : ''} · ${sp.quelle}`; };
  /* Haushalte oder Industrie (S.sp); gleiche Bestandteile haben in beiden Ansichten dieselbe Farbe */
  const SP_RX = [/Beschaffung/, /^Netz/, /Mehrwert/, /Umlagen/, /Stromsteuer/, /Konzession/];
  function drawCoins(box, neu = false) {
    const blk = S.vb && S.vb[S.sp]; if (!blk) return; box.replaceChildren(); box.classList.add('coins', 'share');
    /* der größte Posten rot, der kleinste grün */
    const cols = [0, .2, .4, .6, .8, 1].map(wert);
    const rs = blk.rows.map((r, i) => { const c = SP_RX.findIndex((rx) => rx.test(r.name)); return { ...r, col: cols[(c < 0 ? i : c) % cols.length] }; }); const n = rs.length;
    const CW = 64, RX = 21, RY = 6.5, TH = 4.6, base = 196, W = Math.max(6, n) * CW, x0 = (W - n * CW) / 2;
    const maxC = Math.ceil(Math.max(...rs.map((r) => r.wert))); const y0 = Math.max(0, base - maxC * TH - RY - 30);
    const svg = sv('svg', { viewBox: `0 ${y0} ${W} ${212 - y0}`, role: 'img', 'aria-label': rs.map((r) => `${r.name} ${nf(r.wert, 2)} Cent`).join(', ') });
    rs.forEach((r, ci) => {
      const cx = x0 + ci * CW + CW / 2; const full = Math.floor(r.wert), frac = r.wert - full; const cnt = full + (frac > .05 ? 1 : 0);
      sv('ellipse', { cx, cy: base + RY - 1, rx: RX + 3, ry: RY + 1.5, fill: SH(.35) }, svg);
      for (let k = 0; k < cnt; k++) {
        const y = base - k * TH - TH; const part = k === full; const g = sv('g', { class: 'coin' + (part ? ' part' : ''), style: `--d:${ci * 70 + k * 28}ms` }, svg);
        if (neu && MOTION) g.animate([{ opacity: 0, transform: 'translateY(-18px)' }, { opacity: part ? .5 : 1, transform: 'none' }], { duration: 380, delay: ci * 60 + k * 20, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
        sv('path', { d: `M${cx - RX},${y} v${TH} a${RX},${RY} 0 0 0 ${2 * RX},0 v${-TH} Z`, fill: r.col, opacity: .62 }, g);
        sv('ellipse', { cx, cy: y, rx: RX, ry: RY, fill: r.col, stroke: WS(.38), 'stroke-width': .6 }, g);
        sv('ellipse', { cx, cy: y, rx: RX - 5, ry: RY - 1.8, fill: 'none', stroke: 'rgba(0,0,0,.22)', 'stroke-width': .8 }, g);
      }
      const t = sv('text', { x: cx, y: base - cnt * TH - RY - 8, class: 'cv', 'text-anchor': 'middle' }, svg); t.textContent = nf(r.wert, r.wert < .1 ? 2 : 1).replace(/,0$/, '');
    });
    const tot = rs.reduce((a, r) => a + r.wert, 0);
    const ul = el('ul', 'rows');
    rs.forEach((r) => { const li = el('li'); const sw = el('span', 'sw'); sw.style.background = r.col; li.append(sw, el('span', 'n', r.name), el('span', 'a', nf(r.wert, 2) + ' ct'), el('span', 'p', nf(r.wert / tot * 100, 1) + ' %')); ul.append(li); });
    const fig = el('div', 'c-fig'); fig.append(svg);
    box.append(fig, el('p', 'note', `Eine Münze = 1 Cent je Kilowattstunde, zusammen ${nf(tot, 1)} ct`), ul);
    if (blk.foerderung) { const p = el('p', 'sp-f'); p.append(el('b', null, 'Staatlicher Industriestrompreis: '), blk.foerderung); box.append(p); }
  }

  /* Woher das Gas kommt: Karte mit fließenden Leitungen */
  let geoP = null; const rewGeo = (g) => { const big = (c) => d3.geoArea({ type: 'Polygon', coordinates: c }) > 2 * Math.PI; const rv = (c) => c.map((r) => r.slice().reverse());
    if (g.type === 'Polygon' && big(g.coordinates)) g.coordinates = rv(g.coordinates); else if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.map((c) => big(c) ? rv(c) : c); };
  const loadGeo = () => (geoP = geoP || j('assets/geo.json', 20000).then((g) => { g.countries.forEach((f) => rewGeo(f.geometry)); rewGeo(g.land); return g; }).catch((e) => { geoP = null; throw e; }));
  async function drawGasFlow(box) {
    const blk = S.vb && S.vb.gas_import; if (!blk || !window.d3) return;
    let geo; try { geo = await loadGeo(); } catch (e) { return; }
    box.replaceChildren(); box.classList.add('gasflow');
    const W = 420, H = 330, ZL = innerWidth <= 720 ? 18 : 15; const share = (k) => (blk.rows.find((r) => r.name.startsWith(k)) || {}).wert || 0;
    const feats = geo.countries.filter((f) => ['DE', 'NL', 'BE', 'LU', 'FR', 'DK', 'NO', 'SE', 'PL', 'CZ', 'AT', 'CH', 'GB'].includes(f.id));
    const proj = d3.geoConicConformal().parallels([48, 58]).rotate([-9, 0]).fitExtent([[6, 6], [W - 6, H - 6]], { type: 'MultiPoint', coordinates: [[1.6, 47.4], [17, 47.4], [1.6, 59.6], [17, 59.6]] });
    const path = d3.geoPath(proj);
    const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Karte: Gasimporte nach Deutschland. ' + blk.rows.map((r) => `${r.name} ${nf(r.wert, 1)} %`).join(', ') });
    const defs = sv('defs', {}, svg); const gl = nid('gf'); const f = sv('filter', { id: gl, x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs); sv('feGaussianBlur', { stdDeviation: 3.5 }, f);
    const cp = nid('gc'); sv('rect', { x: 0, y: 0, width: W, height: H, rx: 14 }, sv('clipPath', { id: cp }, defs));
    const map = sv('g', { 'clip-path': `url(#${cp})` }, svg);
    feats.forEach((ft) => { const src = ['NO', 'NL', 'BE'].includes(ft.id); sv('path', { d: path(ft), class: 'cty' + (ft.id === 'DE' ? ' de' : src ? ' src' : '') }, map); });
    const P = (lon, lat) => proj([lon, lat]); const hub = P(10.2, 51.1);
    const curve = (a, b, bend = .18) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1]; return `M${a[0]},${a[1]} Q${mx - dy * bend},${my + dx * bend} ${b[0]},${b[1]}`; };
    const flows = [
      { k: 'Norwegen', a: P(3.2, 58.6), via: P(7.25, 53.6), lab: P(6.6, 59.4), anchor: 'start' },
      { k: 'Niederlande', a: P(5.4, 52.6), lab: P(3.4, 53.15), anchor: 'middle' },
      { k: 'Belgien', a: P(4.4, 50.75), lab: P(3.0, 49.95), anchor: 'middle' },
    ];
    const w = (s) => 1.5 + s * .3; const mxs = Math.max(...flows.map((o) => share(o.k)), 1), col = (s) => hitze(s / mxs), cLng = FB('#3ddc84');
    const fl = sv('g', { class: 'flows' }, map);
    flows.forEach((o, i) => {
      const s = share(o.k); const d = o.via ? `${curve(o.a, o.via, .12)} ${curve(o.via, hub, -.1).replace(/^M[^Q]+/, '')}` : curve(o.a, hub, .14);
      sv('path', { d, class: 'glow', stroke: col(s), 'stroke-width': w(s) + 6, filter: `url(#${gl})` }, fl);
      sv('path', { d, class: 'pipe', stroke: col(s), 'stroke-width': w(s) }, fl);
      sv('path', { d, class: 'gas', 'stroke-width': Math.max(1.2, w(s) * .42), style: `--sp:${2.2 + i * .3}s` }, fl);
      sv('circle', { cx: o.a[0], cy: o.a[1], r: 3, fill: col(s) }, fl);
      const t = sv('text', { x: o.lab[0], y: o.lab[1], class: 'fl', 'text-anchor': o.anchor }, svg); t.textContent = o.k; const p = sv('tspan', { x: o.lab[0], dy: ZL, class: 'fp' }, t); p.textContent = nf(s, 0) + ' %';
    });
    /* LNG: Schiffe vor der Küste, Terminals an Nord- und Ostsee */
    const lng = share('LNG'); const terms = [[8.13, 53.58, 7.6, 54.55], [9.14, 53.89, 8.6, 54.75], [13.62, 54.5, 13.9, 55.25], [13.65, 54.14, 14.6, 54.75]];
    terms.forEach(([lo, la, slo, sla], i) => {
      const a = P(slo, sla), b = P(lo, la); const d = curve(a, b, .1);
      sv('path', { d, class: 'pipe', stroke: cLng, 'stroke-width': 1.6 }, fl);
      sv('path', { d, class: 'gas lng', 'stroke-width': 1.2, style: `--sp:${2.6 + i * .2}s` }, fl);
      const sh = sv('g', { class: 'ship', style: `--d:${i * .7}s` }, sv('g', { transform: `translate(${a[0]} ${a[1]})` }, fl));
      sv('path', { d: 'M-7 -1h14l-3 4h-8z M-3 -1v-4h5l2 4', fill: cLng }, sh);
      sv('circle', { cx: b[0], cy: b[1], r: 2.6, fill: cLng }, fl);
      sv('path', { d: curve(b, hub, .05), class: 'pipe thin', stroke: cLng, 'stroke-width': 1 }, fl);
    });
    const lp = P(16.2, 55.75); const lt = sv('text', { x: lp[0], y: lp[1], class: 'fl', 'text-anchor': 'middle' }, svg); lt.textContent = 'LNG-Schiffe'; const lpp = sv('tspan', { x: lp[0], dy: ZL, class: 'fp' }, lt); lpp.textContent = nf(lng, 0) + ' %';
    sv('circle', { cx: hub[0], cy: hub[1], r: 22, class: 'hub-ring' }, svg); sv('circle', { cx: hub[0], cy: hub[1], r: 15, class: 'hub' }, svg);
    const ht = sv('text', { x: hub[0], y: hub[1] + 4, class: 'hl', 'text-anchor': 'middle' }, svg); ht.textContent = 'DE';
    const fig = el('div', 'g-fig'); fig.append(svg);
    const rest = blk.rows.filter((r) => /Sonst/.test(r.name)).map((r) => `Sonstige ${nf(r.wert, 1)} %`).join('');
    box.append(fig, el('p', 'note', `Je dicker und wärmer die Leitung, desto mehr Gas · LNG grün${rest ? ' · ' + rest : ''} · ${blk.quelle}`));
  }

  /* Treibhausgase als Wärmewolken: Fläche = Ausstoß, Farbe und Richtung der Punkte = Trend.
     Die Wolken steigen beim ersten Sichtkontakt auf, danach atmen sie ruhig und weichen dem Zeiger aus.
     Gezeichnet wird nur, solange die Grafik im Bild ist. */
  const TH = { t0: 0, raf: 0, io: null, key: '' };
  function drawThg() {
    const box = $('[data-thg]'); const blk = S.vb && S.vb.thg; if (!box || !blk || !window.d3) return;
    const key = box.clientWidth + (HELL() ? 'h' : 'd') + (MOTION ? '' : 's') + JSON.stringify(blk.rows); if (key === TH.key && box.firstChild) return; TH.key = key;
    cancelAnimationFrame(TH.raf); TH.raf = 0; if (TH.io) TH.io.disconnect();
    box.replaceChildren(); box.classList.add('thg');
    /* delta = Veränderung zum Vorjahr in Mt (nicht in Prozent) */
    const trend = (d) => (d > 0 ? '+' : '−') + nf(Math.abs(d), 1) + ' Mt';
    const fig = el('div', 'b-fig'); fig.setAttribute('role', 'img'); fig.setAttribute('aria-label', blk.rows.map((r) => `${r.name} ${nf(r.wert, 1)} Mt${r.delta ? `, ${trend(r.delta)} zum Vorjahr` : ''}`).join('; '));
    const cv = el('canvas'); fig.append(cv);
    box.append(fig, el('p', 'note', `Fläche = Ausstoß · rot und aufsteigend = mehr als im Vorjahr, grün und absinkend = weniger, grau = kaum verändert · ${blk.quelle}`));
    const W = fig.clientWidth || 360, H = fig.clientHeight || W * 5 / 6, K = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * K); cv.height = Math.round(H * K);
    const g = cv.getContext('2d');
    const sum = d3.sum(blk.rows, (r) => r.wert);
    const rgba = (c, a) => { const m = d3.rgb(c); return `rgba(${m.r},${m.g},${m.b},${a})`; };
    /* Plätze: so groß wie möglich, ohne dass sich Wolken berühren (nutzt das ganze Rechteck) */
    const plaetze = () => {
      const gap = W * .02, rand = 6; let best = null;
      for (let f = .66; f > .3; f -= .02) {
        const k = Math.sqrt(W * H * f / Math.PI / sum); const L = blk.rows.map((d, i) => ({ data: d, r: Math.sqrt(d.wert) * k, x: W * (.5 + .32 * Math.cos(i * 2.4)), y: H * (.5 + .32 * Math.sin(i * 2.4)) }));
        const inBox = () => L.forEach((n) => { n.x = Math.max(n.r + rand, Math.min(W - n.r - rand, n.x)); n.y = Math.max(n.r + rand, Math.min(H - n.r - rand, n.y)); });
        const sim = d3.forceSimulation(L).force('c', d3.forceCollide((n) => n.r + gap / 2).strength(1).iterations(6)).stop(); for (let i = 0; i < 260; i++) { sim.tick(); inBox(); }
        best = L; if (L.every((a, i) => L.every((b, j) => j <= i || Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r + gap * .8))) break;
      }
      return best;
    };
    const N = plaetze().sort((a, b) => b.r - a.r).map((n, i) => {
        const d = n.data, dl = d.delta || 0; const h = dl > 0 ? .28 - Math.min(.28, dl / 12) : dl < 0 ? .82 + Math.min(.18, -dl / 30) : null;
        const c = h == null ? '#8f8f9b' : wert(h), hell = h == null ? (HELL() ? '#5f606c' : '#d5d5de') : (HELL() ? d3.color(wert(h)).darker(.8) : d3.color(wert(h)).brighter(.9)).formatRgb();
        const lb = el('div', 'bl'), li = el('div'); const v = el('div', 'bv'), num = el('span', null, '0'); v.append(num, el('small', null, 'Mt'));
        const nm = el('div', 'bn', d.name.replace('& ', '&\u00a0')); nm.style.width = Math.round(n.r * 1.8) + 'px'; const wort = Math.max(...d.name.split(' ').map((w) => w.length)); nm.style.fontSize = Math.max(9, Math.min(13, n.r * 1.75 / (wort * .54))).toFixed(1) + 'px'; li.append(nm, v); if (dl) li.append(el('div', 'bd ' + DASH.klasse(dl, -1), trend(dl))); lb.append(li); fig.append(lb);
        return { d, dl, i, c, hell, r: n.r, hx: n.x, hy: n.y, x: n.x, y: n.y, vx: 0, vy: 0, s: 0, hov: 0, lb, num, wert: -1,
          pts: d3.range(Math.round(d.wert / 6)).map((k) => ({ a: k * 2.39996, q: Math.sqrt((k + .5) / (d.wert / 6)), p: (k * .618) % 1, z: .7 + (k * .37) % 1 })) };
      });
    let hover = null, last = 0;
    const outBack = (t) => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2;
    const step = (now, dt) => {
      const T = (now - TH.t0) / 1000;
      N.forEach((n) => {
        const e = MOTION ? Math.max(0, Math.min(1, (T - n.i * .16) / 1.25)) : 1; n.s = outBack(e);
        n.hov += ((n === hover ? 1 : 0) - n.hov) * Math.min(1, dt * 9);
        /* Heimatpunkt: startet unter dem Bild, treibt später leicht */
        const lift = (1 - (1 - (1 - e) ** 3)) * (H * .55), dr = MOTION ? W * .006 : 0;
        const tx = n.hx + Math.sin(T * .55 + n.i * 1.9) * dr, ty = n.hy + lift + Math.cos(T * .43 + n.i * 2.3) * dr;
        n.vx = (n.vx + (tx - n.x) * 26 * dt) * Math.exp(-6.5 * dt); n.vy = (n.vy + (ty - n.y) * 26 * dt) * Math.exp(-6.5 * dt);
        if (e < 1 || !MOTION) { n.x = tx; n.y = ty; n.vx = n.vy = 0; } else { n.x += n.vx * dt * 6; n.y += n.vy * dt * 6; }
        n.R = n.r * n.s * (1 + n.hov * .07);
        const w = e < 1 ? n.d.wert * (1 - (1 - e) ** 3) : n.d.wert, tt = nf(w, 0); if (tt !== n.wert) { n.wert = tt; n.num.textContent = tt; }
        n.lb.classList.toggle('fertig', e >= 1);
      });
      /* berühren sich zwei Wolken, weichen sie aus (die kleinere stärker) */
      for (let a = 0; a < N.length; a++) for (let b = a + 1; b < N.length; b++) {
        const p = N[a], q = N[b], dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1, o = p.R + q.R + W * .008 - L;
        if (o > 0) { const m = p.R * p.R + q.R * q.R || 1, fp = q.R * q.R / m, fq = p.R * p.R / m; p.x -= dx / L * o * fp; p.y -= dy / L * o * fp; q.x += dx / L * o * fq; q.y += dy / L * o * fq; }
      }
      N.forEach((n) => { n.x = Math.max(n.R + 2, Math.min(W - n.R - 2, n.x)); if (T > 2.4 || !MOTION) n.y = Math.max(n.R + 2, Math.min(H - n.R - 2, n.y)); });
    };
    const blob = (n, T) => {
      const M = 40, R = (k) => { const a = k / M * Math.PI * 2; return n.R * (1 + .012 * Math.sin(2 * a + T * .7 + n.i) + .011 * Math.sin(3 * a - T * .9 + n.i * 2) + .006 * Math.sin(5 * a + T * 1.3)); };
      const P = d3.range(M).map((k) => { const a = k / M * Math.PI * 2, r = R(k); return [n.x + Math.cos(a) * r, n.y + Math.sin(a) * r]; });
      g.beginPath(); P.forEach((p, k) => { const q = P[(k + 1) % M], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (!k) { const o = P[M - 1]; g.moveTo((o[0] + p[0]) / 2, (o[1] + p[1]) / 2); } g.quadraticCurveTo(p[0], p[1], mx, my); }); g.closePath();
    };
    const glow = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(c, a)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    const paint = (now) => {
      const T = MOTION ? (now - TH.t0) / 1000 : 4; g.setTransform(K, 0, 0, K, 0, 0); g.clearRect(0, 0, W, H);
      N.forEach((n) => {
        n.lb.style.transform = `translate(${n.x.toFixed(1)}px,${n.y.toFixed(1)}px)`; n.lb.style.opacity = Math.max(0, Math.min(1, (n.s - .55) * 2.6)); if (n.R < 1) return;
        blob(n, T); g.save(); g.clip();
        const f = g.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.R * 1.02); f.addColorStop(0, rgba(n.c, .2)); f.addColorStop(.72, rgba(n.c, .34)); f.addColorStop(1, rgba(n.c, .82)); g.fillStyle = f; g.fillRect(n.x - n.R * 1.1, n.y - n.R * 1.1, n.R * 2.2, n.R * 2.2);
        /* wandernde Wärme im Inneren */
        for (let k = 0; k < 3; k++) { const a = T * (.22 + k * .07) * (k % 2 ? -1 : 1) + n.i + k * 2.1, q = n.R * .56; glow(n.x + Math.cos(a) * q, n.y + Math.sin(a * 1.1) * q, n.R * .72, k === 1 ? n.hell : n.c, .34 + n.hov * .14); }
        /* Punkte: ein Punkt steht für 6 Mt, sie steigen, sinken oder schweben */
        g.fillStyle = rgba(n.hell, .75); const dir = Math.sign(n.dl), v = .05 + Math.min(.06, Math.abs(n.dl) * .01);
        n.pts.forEach((p) => {
          let x, y, al = 1;
          if (dir) { const u = (p.p + T * v * p.z) % 1; const q = Math.sin(p.a * 3.7) * .86; const half = Math.sqrt(1 - q * q); x = q + Math.sin(T * .8 + p.a) * .03; y = (dir > 0 ? 1 - 2 * u : 2 * u - 1) * half; al = Math.min(1, u * 6, (1 - u) * 6); }
          else { x = Math.cos(p.a + T * .05) * p.q * .86; y = Math.sin(p.a + T * .05) * p.q * .86; }
          g.globalAlpha = al; g.beginPath(); g.arc(n.x + x * n.R, n.y + y * n.R, 1.1 * p.z + .3, 0, 7); g.fill();
        });
        g.globalAlpha = 1;
        /* ruhiger Grund hinter der Schrift */
        glow(n.x, n.y, n.R * .8, HELL() ? '#ffffff' : '#08080f', .5); g.restore();
        blob(n, T); g.lineWidth = 1.2; g.strokeStyle = rgba(n.hell, .55 + n.hov * .4); g.stroke();
      });
    };
    const frame = (now) => { TH.raf = requestAnimationFrame(frame); const dt = Math.min(.033, (now - last) / 1000 || .016); last = now; step(now, dt); paint(now); };
    const t = tip(box);
    const hit = (ev) => { const b = cv.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top; return N.find((n) => Math.hypot(n.x - x, n.y - y) < n.R) || null; };
    const over = (ev) => { const n = hit(ev); if (n !== hover) { hover = n; if (n) showTip(box, t, [[n.d.name], [`${nf(n.d.wert, 1)} Mt CO₂-Äquivalente`, nf(n.d.wert / sum * 100, 0) + ' % der Summe'], n.dl ? ['Zum Vorjahr', el('span', DASH.klasse(n.dl, -1), `${trend(n.dl)} (${n.dl > 0 ? '+' : '−'}${nf(Math.abs(n.dl) / (n.d.wert - n.dl) * 100, 1)} %)`)] : ['kaum verändert zum Vorjahr']], fig.offsetLeft + n.x, 0); else t.style.opacity = 0; } };
    fig.addEventListener('pointermove', over); fig.addEventListener('pointerdown', over); ['pointerleave', 'mouseleave'].forEach((e) => fig.addEventListener(e, () => { hover = null; t.style.opacity = 0; }));
    if (!MOTION || !('IntersectionObserver' in window)) { TH.t0 = performance.now() - 1e4; step(performance.now(), .016); paint(performance.now()); return; }
    TH.io = new IntersectionObserver((es) => {
      const on = es[es.length - 1].isIntersecting;
      if (on && !TH.raf) { if (!TH.t0) TH.t0 = performance.now() + 250; last = performance.now(); TH.raf = requestAnimationFrame(frame); } else if (!on && TH.raf) { cancelAnimationFrame(TH.raf); TH.raf = 0; }
    }, { threshold: .2 });
    TH.io.observe(fig);
  }

  /* Symbole für die Kennzahl-Kacheln */
  const ICONS = {
    brutto: ['y', '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'],
    saldo: ['c', '<path d="M3 8h15m-4-4 4 4-4 4M21 16H6m4-4-4 4 4 4"/>'],
    pv: ['y', '<g class="sun"><circle cx="18" cy="5" r="2"/><path d="M18 0.5v1.2M18 8.3v1.2M13.5 5h1.2M21.3 5h1.2M14.8 1.8l.8.8M20.4 7.4l.8.8M14.8 8.2l.8-.8M20.4 2.6l.8-.8"/></g><path d="M3 11h14l2 7H1z M2 14.5h16 M7.6 11 6.8 18 M12.4 11l.8 7 M10 18v3 M6 21h8"/>'],
    wind: ['b', '<path d="M12 11.5 11.4 22h1.2z M9 22h6"/><g class="rot"><path d="M12 10.8c-.6-2.4-.5-6.2 0-8.8.5 2.6.6 6.4 0 8.8zM12.6 11.6c2.3.8 5.5 2.8 7.5 4.6-2.5-.9-5.8-2.7-7.5-4.6zM11.4 11.6c-1.7 1.9-5 3.7-7.5 4.6 2-1.8 5.2-3.8 7.5-4.6z"/><circle cx="12" cy="11.2" r="1"/></g>'],
    speicher: ['g', '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M21 10.5v3"/><rect class="chg" x="4" y="9" width="13" height="6" rx="1"/>'],
    gasverbrauch: ['o', '<path class="flm" d="M12 2.5c3.5 4 5.5 6.8 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2.3 1-3.9 2.2-5.1-.1 2.1.9 3.4 2.2 3.6-.4-3.2.1-6 1.1-9z"/>'],
    lng: ['c', '<g class="bob"><path d="M2 15h20l-2.5 4.5h-15z M5 15v-4h11l3 4 M8 11V7.5h3.5V11"/></g><path class="wav" d="M1 22c2 0 2-1.2 4-1.2s2 1.2 4 1.2 2-1.2 4-1.2 2 1.2 4 1.2 2-1.2 4-1.2"/>'],
    thg: ['m', '<path class="drift" d="M7 18.5h10.5a4 4 0 0 0 .4-7.98A6.2 6.2 0 0 0 6 10.8a3.9 3.9 0 0 0 1 7.7z"/><path d="M9.5 14.8h1.6M13 14.8h1.6" stroke-linecap="round"/>'],
  };
  /* Symbole weiß, nur Windrad und Speicher in ihrer Farbe */
  const ICOL = { b: () => ET.wind, g: () => ET.batt };
  function addIcon(card, id) {
    const ic = ICONS[id]; if (!ic) return; const s = sv('svg', { viewBox: '0 0 24 24', class: 'ico ico-' + id, 'aria-hidden': 'true' }); const f = ICOL[ic[0]] ? ICOL[ic[0]]() : WS(1); s.style.setProperty('--ic', f); if (!RICHT[id] || id === 'thg') card.style.setProperty('--glut', ICOL[ic[0]] ? f : FARBLOS.v); s.innerHTML = ic[1]; card.prepend(s); card.classList.add('has-ico');
  }

  /* Deutschland trägt im Vergleich genau die Zahl der Startseite, solange beide von heute sind */
  const euRows = () => {
    if (!S.europa) return [];
    const tag = (o) => (o && o.stand ? berlinDay(new Date(o.stand)) : null), ee = kRow('ee_heute'), gleich = ee && tag(S.europa) === tag(S.mix);
    return rows(S.europa).map((r) => (gleich && r.code === 'DE' ? { ...r, anteil: +ee.wert } : r));
  };
  function drawEuropa() {
    const box = $('#c-europa'); const rs = euRows();
    if (!rs.length) { box.replaceChildren(el('p', 'err', 'Der Europa-Vergleich erscheint nach dem nächsten Update.')); return; }
    const d = rs.map((r) => ({ label: r.land, code: r.code, v: +r.anteil })).sort((a, b) => b.v - a.v);
    box.replaceChildren(...d.map((r) => { const t = el('div', 't wf' + (r.label === 'Deutschland' ? ' de' : '') + (lum(r.v / 100) ? "" : " dark")); t.style.background = wert(r.v / 100); const pc = el('div', 'pc', nf(r.v, 0)); pc.append(el('small', null, '%')); t.append(el('div', 'code', r.code || ''), pc, el('div', 'nm', r.label)); t.title = `${r.label}: ${nf(r.v, 1)} % Ökostrom an der Last`; t.dataset.code = r.code || ''; t.tabIndex = 0;
      const go = () => { if (G.focusTo) G.focusTo(r.code); $$('#c-europa .t').forEach((x) => x.classList.toggle('on', x === t)); };
      t.addEventListener('pointerenter', go); t.addEventListener('focus', go); t.addEventListener('click', go); return t; }));
    fluss(box, { weich: 16, weite: 14, glimmen: .1, mass: 80 });
    box.onpointerleave = () => { if (G.focusTo) G.focusTo(null); $$('#c-europa .t').forEach((x) => x.classList.remove('on')); };
    if (G.redraw) G.redraw();
    $('#europa-stand').textContent = 'Stand ' + fmtDT.format(new Date(S.europa.stand)) + ' Uhr';
    const i = d.findIndex((r) => r.label === 'Deutschland');
    if (i >= 0) {
      $('#eu-rank').replaceChildren(el('span', null, `Platz ${i + 1}`), el('small', null, `von ${d.length} Ländern`));
      const avg = d3.mean(d, (r) => r.v); const de = d[i].v;
      $('#eu-text').replaceChildren('Deutschland deckt heute ', el('b', null, nf(de, 0) + ' %'), ` seines Verbrauchs mit Ökostrom, ${de >= avg ? 'über' : 'unter'} dem Schnitt von `, el('b', null, nf(avg, 0) + ' %'), `. Vorne: ${d[0].label} mit ${nf(d[0].v, 0)} %.`);
    }
  }

  function drawWelt() {
    const box = $('#c-welt'); const pick = (k) => S.welt.find((r) => r.kennzahl === k);
    const d = [['Solar', pick('davon durch Solar gedeckt')], ['Solar und Wind', pick('davon durch Solar + Wind gedeckt')]].filter((r) => r[1]).map(([l, r]) => ({ label: l, v: +r.wert, ee: true }));
    if (d.length) hrows(box, d, { fmt: (v) => nf(v, 0) + ' %', max: 100 });
  }

  /* Europa-Karte: flach, einmal als SVG gezeichnet (keine Dauerberechnung), Länder nach heutigem
     Ökostrom-Anteil eingefärbt (Wärmebild-Skala). Hover/Antippen zeigt den Wert, Kacheln heben das Land hervor. */
  const G = { started: false, geo: null, focus: null };
  async function startGlobe() {
    if (G.started || !window.d3) return; G.started = true;
    const wrap = $('.globe-wrap'); const tipEl = $('#globe-tip');
    try { G.geo = await loadGeo(); } catch (e) { G.started = false; return; }
    const feats = G.geo.countries; const de = feats.find((f) => f.id === 'DE'); const deC = de ? d3.geoCentroid(de) : [10, 51];
    feats.forEach((f) => { f.c = d3.geoCentroid(f); f.dist = d3.geoDistance(f.c, deC); });
    const data = () => { const m = new Map(); euRows().forEach((r) => m.set(r.code, r)); return m; };
    const rankOf = () => { const rs = euRows().sort((x, y) => y.anteil - x.anteil); return new Map(rs.map((r, i) => [r.code, [i + 1, rs.length]])); };
    /* Ausschnitt nur aus den Ländern der Rangliste, ohne ferne Inseln und Überseegebiete (Svalbard, Kanaren, Französisch-Guayana …) */
    const inEu = (p) => { const c = d3.geoCentroid({ type: 'Polygon', coordinates: p }); return c[0] > -25 && c[0] < 45 && c[1] > 34 && c[1] < 72 && !(c[0] < -5 && c[1] > 65); };
    feats.forEach((f) => { const gm = f.geometry; const ps0 = gm.type === 'Polygon' ? [gm.coordinates] : gm.type === 'MultiPolygon' ? gm.coordinates : []; f.eu = { type: 'Feature', id: f.id, properties: f.properties, geometry: { type: 'MultiPolygon', coordinates: ps0.filter(inEu) } }; });
    const fitGeo = (dm) => {
      const polys = [];
      feats.filter((f) => dm.has(f.id)).forEach((f) => polys.push(...f.eu.geometry.coordinates));
      return polys.length ? { type: 'MultiPolygon', coordinates: polys } : { type: 'MultiPoint', coordinates: [[-10, 36], [31, 36], [-10, 70.5], [31, 70.5]] };
    };
    /* auf kleinen Karten fließt weniger, damit auch kleine Länder ihre Farbe behalten */
    const kartenFluss = () => { const k = Math.min(1, wrap.clientWidth / 700); return { weich: 6 * k, weite: 8 * k, glimmen: .2, mass: 60 * k }; };
    let size = '';
    const build = () => {
      const W = Math.max(280, Math.round(wrap.clientWidth || 640)), H = Math.max(320, Math.round(wrap.clientHeight || 560));
      const dm = data(); size = W + 'x' + H + ':' + dm.size;
      /* Handy: Karte zwischen Kopf und Farbskala einpassen, damit Länder nicht unter der Schrift liegen */
      const kopf = wrap.parentElement.querySelector('.c-h'), skala = wrap.parentElement.querySelector('.heat-leg'), b0 = wrap.getBoundingClientRect();
      const top = W < 520 ? kopf.getBoundingClientRect().bottom - b0.top + 12 : 74, bot = W < 520 ? b0.bottom - skala.getBoundingClientRect().top + 12 : 52;
      const proj = d3.geoConicConformal().parallels([40, 62]).rotate([-12, 0]).fitExtent([[18, top], [W - 18, H - bot]], fitGeo(dm));
      const path = d3.geoPath(proj);
      const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'emap').attr('role', 'img').attr('aria-label', 'Karte: Europa, Länder eingefärbt nach Ökostrom-Anteil heute');
      svg.append('path').datum(d3.geoGraticule().step([10, 10])()).attr('class', 'grat').attr('d', path);
      svg.append('path').datum(G.geo.land).attr('class', 'land').attr('d', path);
      const g = svg.append('g').attr('class', 'ctys');
      const ps = g.selectAll('path').data(feats.filter((f) => dm.has(f.id))).join('path').attr('d', (f) => path(f.eu)).attr('class', (f) => 'cty wf' + (f.id === 'DE' ? ' de' : '')).style('--d', (f) => Math.round(f.dist * 900) + 'ms');
      const labs = svg.append('g').attr('class', 'labs');
      const paint = () => {
        const dm2 = data();
        ps.attr('fill', (f) => { const r = dm2.get(f.id); return r ? wert(+r.anteil / 100) : WS(.08); });
        labs.selectAll('text').data(feats.filter((f) => dm2.get(f.id) && path.area(f.eu) > 700), (f) => f.id).join('text')
          .attr('x', (f) => path.centroid(f.eu)[0]).attr('y', (f) => path.centroid(f.eu)[1] + 3.5).attr('text-anchor', 'middle')
          .attr('class', (f) => lum(+dm2.get(f.id).anteil / 100) ? 'dk' : '').text((f) => f.id);
      };
      const showTip = (f, ev) => {
        if (!f) { tipEl.hidden = true; return; }
        const r = data().get(f.id); const rk = rankOf().get(f.id); const b = wrap.getBoundingClientRect();
        tipEl.replaceChildren(el('small', null, (r && r.land) || f.properties.name || f.id), el('b', null, r ? nf(+r.anteil, 1) + ' %' : 'keine Daten'), el('small', null, r && rk ? `Ökostrom an der Last · Platz ${rk[0]}/${rk[1]}` : 'Energy-Charts liefert hier nichts'));
        /* in die untere Ecke gegenüber dem Zeiger, damit die Karte unter dem Zeiger frei bleibt */
        tipEl.hidden = false; const tw = tipEl.offsetWidth / 2 + 16; tipEl.style.left = (ev.clientX - b.left > b.width / 2 ? tw : b.width - tw) + 'px'; tipEl.style.top = (b.height - 2) + 'px';
      };
      const tileOn = (id) => $$('#c-europa .t').forEach((t) => t.classList.toggle('on', t.dataset.code === id));
      const mark = (id) => { ps.classed('on', (f) => f.id === id); g.select('.cty.de').raise(); if (id) ps.filter((f) => f.id === id).raise(); };
      ps.on('pointerenter pointermove', (ev, f) => { mark(f.id); tileOn(f.id); showTip(f, ev); })
        .on('pointerleave mouseleave', () => { mark(G.focus); tileOn(G.focus); tipEl.hidden = true; })
        .on('click', (ev, f) => { mark(f.id); tileOn(f.id); showTip(f, ev); });
      const old = wrap.querySelector('svg.emap'); if (old) old.replaceWith(svg.node()); else wrap.prepend(svg.node());
      G.focusTo = (id) => { G.focus = id || null; mark(G.focus); };
      G.redraw = () => { if (data().size !== dm.size) { build(); return; } paint(); mark(G.focus); fluss(wrap, kartenFluss()); };
      paint(); mark(G.focus); fluss(wrap, kartenFluss());
    };
    build(); requestAnimationFrame(() => wrap.classList.add('drawn'));
    /* Größe der Kachel ändert sich (Fenster, Rangliste) → neu zeichnen */
    let rt = 0;
    new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (Math.round(wrap.clientWidth) + 'x' + Math.round(wrap.clientHeight) + ':' + data().size !== size) build(); }, 160); }).observe(wrap);
  }

  /* Nachrichten */
  const EN_RX = /\b(the|and|of|to|for|with|is|are|was|will|has|its|from|by|on|as|at|this|that|be)\b/gi;
  const looksEn = (t) => { const w = (t || '').match(/[A-Za-zÄÖÜäöüß]+/g) || []; return w.length >= 3 && !/[äöüß]/.test(t) && ((t.match(EN_RX) || []).length / w.length > .08); };
  function drawNews() {
    const ul = $('#news-liste'); ul.replaceChildren();
    const q = S.q.trim().toLowerCase();
    const text = (r) => [r.titel_de, r.titel, r.zusammenfassung, r.teaser_de, r.teaser, r.quelle, r.art === 'presse' ? 'Pressemeldung' : ''].filter(Boolean).join(' ').toLowerCase();
    const neueste = (a, b) => (b.ts || b.datum).localeCompare(a.ts || a.datum), presse = (r) => r.art === 'presse';
    let list = S.news.filter((r) => (!S.region || (S.region === 'Presse' ? presse(r) : r.region === S.region)) && (!q || text(r).includes(q))).sort(neueste);
    /* Unter „Alle“ behalten die fünf neuesten Pressemeldungen einen Platz, sonst verdrängen die vielen Tagesnachrichten sie */
    if (!S.region && !q) { const fest = list.filter(presse).slice(0, 5); list = [...fest, ...list.filter((r) => !fest.includes(r)).slice(0, 18 - fest.length)].sort(neueste); }
    list = list.slice(0, 18);
    if (!list.length) { const li = el('li'); li.append(el('span', 'empty', q ? `Keine Meldung enthält „${S.q.trim()}“.` : 'Keine Meldungen in dieser Auswahl.')); ul.append(li); return; }
    const hl = (node, t) => { if (!q) { node.textContent = t; return; } const i = t.toLowerCase().indexOf(q); if (i < 0) { node.textContent = t; return; } node.append(t.slice(0, i), el('mark', null, t.slice(i, i + q.length)), t.slice(i + q.length)); };
    const fD = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: 'numeric', month: 'short' }), fT = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' });
    list.forEach((r, i) => {
      const li = el('li'); li._r = r; const dt = new Date(r.ts || r.datum + 'T12:00:00Z');
      const when = el('div', 'when'); when.append(el('b', null, fD.format(dt)), r.ts && fT.format(dt) !== '00:00' ? fT.format(dt) + ' Uhr' : '') /* 00:00: der Feed nennt nur den Tag */;
      /* Logos der Unternehmen, um die es in der Überschrift geht oder die selbst die Quelle sind */
      const fi = [...new Set([...LOGOS.finde(r.titel_de || r.titel), ...LOGOS.finde(r.quelle)])].slice(0, 3); if (fi.length) { const z = el('div', 'lgs'); z.append(...fi.map((id) => LOGOS.el(id))); when.append(z); }
      const body = el('div'); const h = el('h3'); hl(h, r.titel_de || r.titel); body.append(h);
      /* Zusammenfassung immer auf Deutsch: englischer Teaser ohne Übersetzung wird weggelassen */
      const sum = r.zusammenfassung || r.teaser_de || (r.teaser && !looksEn(r.teaser) ? r.teaser : ''); if (sum) { const p = el('p', 'sum'); hl(p, sum); body.append(p); }
      const meta = el('div', 'm'); meta.append(el('span', 'reg', r.region)); if (r.art === 'presse') meta.append(el('span', 'reg', 'Pressemeldung')); meta.append(el('span', null, r.quelle));
      const u = safeUrl(r.url); if (u) { const a = el('a', null, 'Zum Artikel ↗'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; meta.append(a); }
      body.append(meta); li.append(when, body);
      if (MOTION) li.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: Math.min(i, 10) * 25, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      ul.append(li);
    });
  }

  /* ---------------- Aktienkurse ----------------
     data/aktien_liste.json: Kurs und Vergleichskurse aller Firmen, damit Liste, Suche, Startseite und Laufband sofort da sind.
     data/kurse/<Kürzel>.json: Verläufe einer Firma, lädt erst nahe der Karte und nur für die gewählte Firma.
     Der Live-Proxy liefert den laufenden Handelstag nach; ohne ihn bleibt der Stand des letzten Datenlaufs.
     data/aktien_suche.json: Verzeichnis aller an Xetra und in Frankfurt gehandelten Aktien, lädt erst mit der Suche. Kurse und Verläufe dazu kommen
     einzeln vom Live-Proxy (S.akT: Kurse der Treffer, S.akX: geöffnete Aktien).
     data/aktien_ohne.json: bekannte Energieunternehmen ohne eigene Aktie und wem sie gehören. */
  Object.assign(S, { ak: null, akL: null, akStd: {}, akV: {}, akMode: 'tag', akWer: 'RWE.DE', akQ: '', akAuf: false, akX: {}, akT: {}, akHin: null, akVz: null, akOhne: [] });
  const TAGMS = 864e5;
  const akPunkte = (q, ms) => { let z = q.t0; return q.dt.map((d, i) => ({ t: (z += d) * ms, k: q.k[i] })); };
  /* Den Tag aus dem Live-Abruf an die gespeicherten Vortage hängen */
  function akLive() {
    if (!S.ak || !S.akL) return;
    S.ak.firmen.forEach((f) => { const l = S.akL[f.sym]; if (l && l.zeit > f.zeit) Object.assign(f, { kurs: l.kurs, zeit: l.zeit, vortag: l.vortag || f.vortag, live: l }); });
  }
  async function ladeAktien() {
    if (!LIVE || !S.ak) return;
    try { const r = await j(`${LIVE}/aktien`); S.akL = Object.fromEntries(r.firmen.map((f) => [f.sym, f])); akLive(); const x = S.akX[S.akWer]; if (x && Date.now() - x.um > 1e5) await ladeFremd(x).catch(() => {}); await ladeStunde(); } catch (e) { console.info('Live-Kurse nicht erreichbar, nutze gespeicherte Daten.', e); }
  }
  async function ladeStunde() {
    if (!LIVE || !S.akL || S.akMode !== 'std') return; const s = S.akWer;
    try { const f = (await j(`${LIVE}/aktien?s=${encodeURIComponent(s)}`)).firmen[0]; if (f) S.akStd[s] = f; } catch (e) { /* dann in 5-Minuten-Schritten */ }
  }
  /* Verläufe der gewählten Firma holen, nach jedem Datenlauf neu. Bis dahin gilt der vorige Stand. */
  async function ladeVerlauf(sym) {
    if (S.akX[sym]) return;
    const da = S.akV[sym], stand = S.ak.stand; if (da && (da.stand === stand || da.laedt)) return;
    S.akV[sym] = { ...da, laedt: true };
    try { S.akV[sym] = { ...await j(`data/kurse/${encodeURIComponent(sym)}.json?v=${Date.parse(stand)}`), stand }; }
    catch (e) { S.akV[sym] = { ...da, stand, fehlt: !(da && da.kurz) }; console.info('Kursverlauf nicht erreichbar.', sym, e); }
    if (S.akWer === sym) drawAktien();
  }
  const akFinde = (sym) => S.ak.firmen.find((f) => f.sym === sym) || S.akX[sym];
  /* Verzeichnis für die Suche. ISIN-Land als Name. */
  const akLandName = new Intl.DisplayNames(['de'], { type: 'region' });
  const akLand = (c) => { try { return akLandName.of(c); } catch (e) { return ''; } };
  async function ladeVerzeichnis() {
    if (S.akVz) return; S.akVz = { laedt: true };
    const [v, o] = await Promise.allSettled([j('data/aktien_suche.json'), j('data/aktien_ohne.json')]);
    if (o.status === 'fulfilled') S.akOhne = o.value.firmen;
    S.akVz = v.status === 'fulfilled' ? { a: v.value.firmen.map(([sym, name, land, auch]) => ({ sym, name, land: akLand(land), art: sym.endsWith('.DE') ? 'Xetra' : 'Börse Frankfurt', gruppe: 'x', such: ' ' + akGlatt(`${name} ${auch || ''} ${sym.split('.')[0]}`).replace(/[-/&]/g, ' ') })) } : null;
    if (S.akQ.trim()) { akListe(); ladeTreffer(); }
  }
  /* Kurse der sichtbaren Treffer, erst wenn beim Tippen eine Pause ist */
  let akUhr = 0;
  function ladeTreffer() {
    clearTimeout(akUhr); if (!LIVE || !S.akQ.trim() || !S.akVz || !S.akVz.a) return;
    akUhr = setTimeout(async () => {
      const q = S.akQ, fehlt = akWeitere(q).map((x) => x.sym).filter((s) => !S.akT[s] || Date.now() - S.akT[s].um > 12e4); if (!fehlt.length) return;
      try { const r = await j(`${LIVE}/aktien?liste=${fehlt.map(encodeURIComponent).join(',')}`), da = Object.fromEntries(r.firmen.map((f) => [f.sym, f])); fehlt.forEach((s) => { S.akT[s] = { um: Date.now(), f: da[s] || null }; }); } catch (e) { console.info('Kurse zur Suche nicht erreichbar.', e); return; }
      if (S.akQ === q) akListe();
    }, 400);
  }
  /* Eine Aktie außerhalb der Liste mit Kurs und Verläufen öffnen oder auffrischen */
  async function ladeFremd(x) {
    const r = await j(`${LIVE}/aktien/firma?s=${encodeURIComponent(x.sym)}`);
    S.akX[x.sym] = { ...r.firma, name: x.name, land: x.land, art: x.art, gruppe: 'x', um: Date.now() }; S.akV[x.sym] = r.verlauf;
  }
  /* Vergleichskurs für die Liste, ohne den ganzen Verlauf. Regeln wie in akReihe(). */
  function akBasis(f, mode) {
    const T = f.zeit * 1000, b = f.b, ab = new Date(T), bis = (a, t) => { const x = a.filter((p) => p[0] * TAGMS <= t); return (x[x.length - 1] || a[0] || [])[1]; };
    if (mode === 'tag') return f.vortag;
    if (mode === 'std') { if (!f.live) return b.std ?? f.vortag; const x = akPunkte(f.live, 6e4).filter((p) => p.t <= T - 36e5); return x.length ? x[x.length - 1].k : f.vortag; }
    if (mode === 'zehn' || mode === 'alle') return b[mode];
    if (mode === 'woche') return bis(b.woche, Date.parse(berlinDay(new Date(T - 7 * TAGMS)) + 'T23:59:59Z'));
    if (mode === 'monat') ab.setMonth(ab.getMonth() - 1); else ab.setFullYear(ab.getFullYear() - 1);
    return bis(b[mode], +ab);
  }
  /* Verlauf und Vergleichskurs (Schlusskurs vor Beginn des Zeitraums) */
  function akReihe(f, mode) {
    const T = f.zeit * 1000, l = S.akV[f.sym], tag = berlinDay(new Date(T)); if (!l || !l.kurz) return null;
    const heute = (q) => akPunkte(q, 6e4).filter((p) => p.t <= T + 6e4);
    let kurz = heute(l.kurz); if (f.live) { const h = heute(f.live); kurz = [...kurz.filter((p) => p.t < h[0].t), ...h]; }
    const schluss = { t: T, k: f.kurs }, mit = (a) => (a.length && T - a[a.length - 1].t < 6e4 ? [...a.slice(0, -1), schluss] : [...a, schluss]);
    const vor = (a, t) => { const x = a.filter((p) => p.t <= t); return x.length ? x[x.length - 1].k : null; };
    if (mode === 'tag') return { p: mit(kurz.filter((p) => berlinDay(new Date(p.t)) === tag)), basis: f.vortag };
    if (mode === 'std') { const m = S.akStd[f.sym]; const q = m && m.zeit >= f.zeit ? heute(m) : kurz; const p = q.filter((x) => x.t >= T - 36e5); return { p: mit(p), basis: vor(q, T - 36e5) ?? vor(kurz, T - 36e5) ?? f.vortag }; }
    if (mode === 'alle') { const p = akPunkte(l.alle, TAGMS); return { p: mit(p), basis: p[0].k, seit: p[0].t }; }
    const tage = akPunkte(l.tag, TAGMS), ab = new Date(T);
    if (mode === 'woche') { const t0 = T - 7 * TAGMS, d0 = Date.parse(berlinDay(new Date(t0)) + 'T23:59:59Z'); return { p: mit(kurz.filter((p) => Date.parse(berlinDay(new Date(p.t)) + 'T12:00:00Z') > d0)), basis: vor(tage, d0) ?? kurz[0].k }; }
    if (mode === 'zehn') { const p = akPunkte(l.woche, TAGMS); return { p: mit(p), basis: p[0].k, seit: p[0].t }; }
    if (mode === 'monat') ab.setMonth(ab.getMonth() - 1); else ab.setFullYear(ab.getFullYear() - 1);
    const p = tage.filter((x) => x.t > +ab); return { p: mit(p), basis: vor(tage, +ab) ?? (p[0] || schluss).k };
  }
  const akProz = (a, b) => (a / b - 1) * 100;
  const akCls = (v) => (Math.abs(v) < .005 ? 'null' : v > 0 ? 'auf' : 'ab');
  const akPz = (v, d = 2) => (akCls(v) === 'null' ? '' : v > 0 ? '+' : '−') + nf(Math.abs(v), d) + ' %';
  const akGeld = (v, f) => nf(v, f.waehrung === 'JPY' ? 0 : 2) + ' ' + ({ EUR: '€', USD: '$', GBP: '£' }[f.waehrung] || f.waehrung);
  const akDT = (o) => { const f = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', ...o }); return (t) => f.format(new Date(t)); };
  /* je Zeitraum: Satzteil, Beschriftung im Info-Fenster, Achse [Gruppe, Text]: beschriftet wird der erste Punkt jeder neuen Gruppe */
  const AK = {
    std: ['in der letzten Handelsstunde', akDT({ hour: '2-digit', minute: '2-digit' }), [(t) => Math.floor(t / 6e5), (t) => hhmm(Math.floor(t / 6e5) * 600)]],
    tag: ['gegenüber dem Schlusskurs am Handelstag davor', akDT({ hour: '2-digit', minute: '2-digit' }), [(t) => Math.floor(t / 36e5), (t) => hhmm(Math.floor(t / 36e5) * 3600)]],
    woche: ['in einer Woche', akDT({ weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), [(t) => berlinDay(new Date(t)), (t) => akDT({ weekday: 'short', day: 'numeric' })(t).replace('.,', '')]],
    monat: ['in einem Monat', akDT({ weekday: 'short', day: 'numeric', month: 'short' }), [(t) => Math.floor((t / TAGMS + 3) / 7), akDT({ day: 'numeric', month: 'short' })]],
    jahr: ['in einem Jahr', akDT({ day: 'numeric', month: 'short', year: 'numeric' }), [(t) => berlinDay(new Date(t)).slice(0, 7), akDT({ month: 'short' })]],
    zehn: ['in zehn Jahren', akDT({ day: 'numeric', month: 'short', year: 'numeric' }), [(t) => berlinDay(new Date(t)).slice(0, 4), akDT({ year: 'numeric' })]],
    alle: ['', akDT({ month: 'long', year: 'numeric' }), [(t) => berlinDay(new Date(t)).slice(0, 4), akDT({ year: 'numeric' })]],
  };
  /* Suche: jedes Wort muss am Anfang eines Wortes stehen, ab drei Buchstaben auch mittendrin. Treffer im Namen zuerst. */
  const AKG = [['de', 'Deutschland'], ['eu', 'Europa'], ['welt', 'Welt']];
  const AKWORT = { 'Öl und Gas': 'Erdöl Erdgas Mineralöl LNG', 'Kernkraft': 'Atomkraft Atomenergie Kernenergie Uran', 'Solartechnik': 'Photovoltaik PV Sonne', 'Wind und Solar': 'Windkraft Windenergie Photovoltaik Erneuerbare', 'Windkraft': 'Windenergie Turbinen Erneuerbare',
    'Netze': 'Stromnetz Gasnetz Netzbetreiber', 'Netze und Vertrieb': 'Stromnetz Netzbetreiber Versorger', 'Versorger': 'Energieversorger Strom', 'Wasserstoff': 'H2 Elektrolyse Brennstoffzelle', 'Batterien, E-Autos': 'Akku Elektroauto Speicher', 'Großbritannien': 'England UK', 'USA': 'Amerika' };
  const akGlatt = (s) => s.toLowerCase().replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.'’+]/g, '');
  const akHat = (text, w) => (' ' + akGlatt(text).replace(/[-/]/g, ' ')).includes((w.length < 3 ? ' ' : '') + w);
  function akSuche(q) {
    const w = akGlatt(q).split(/[\s\-/]+/).filter(Boolean), alles = (f) => [f.name, f.sym, f.land, f.art, AKG.find(([g]) => g === f.gruppe)[1], AKWORT[f.art], AKWORT[f.land]].join(' ');
    const rang = (f) => (akGlatt(f.name).startsWith(w[0]) ? 0 : w.every((x) => akHat(f.name, x)) ? 1 : 2);
    return S.ak.firmen.filter((f) => w.every((x) => akHat(alles(f), x))).sort((a, b) => rang(a) - rang(b));
  }
  /* Treffer unter allen Börsenfirmen: Der Suchtext muss am Wortanfang stehen, ganze Namen und Xetra zuerst */
  function akWeitere(q) {
    const w = akGlatt(q).split(/[\s\-/&]+/).filter(Boolean); if (!S.akVz || !S.akVz.a || w.join('').length < 2) return [];
    const voll = w.join(' '), rang = (x) => (x.such === ' ' + voll || x.such.startsWith(` ${voll} `) ? 0 : x.such.includes(` ${voll} `) ? 1 : x.such.startsWith(' ' + voll) ? 2 : 3) + (x.art === 'Xetra' ? 0 : .5);
    return S.akVz.a.filter((x) => w.every((y) => x.such.includes(' ' + y))).map((x) => [rang(x), x]).sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).slice(0, 15).map(([, x]) => x);
  }
  /* Unternehmen ohne eigene Aktie */
  function akOhne(q) { const w = akGlatt(q).split(/[\s\-/]+/).filter(Boolean); return w.join('').length < 2 ? [] : S.akOhne.filter((o) => { const t = ' ' + akGlatt(`${o.name} ${o.auch || ''}`).replace(/[-/]/g, ' '); return w.every((x) => t.includes(' ' + x)); }).slice(0, 8); }
  const AKWIE = { zu: 'gehört zu', mehr: 'gehört mehrheitlich zu', teil: 'keine eigene Aktie, beteiligt ist' };
  function waehleAktie(sym) { if (S.akHin && S.akHin.sym !== sym) S.akHin = null; S.akWer = sym; drawAktien(); akInSicht(); if (S.akMode === 'std') ladeStunde().then(drawAktien); }
  /* Die gewählte Firma im rollbaren Teil der Liste zeigen */
  function akInSicht() { const l = $('#ak-liste'), b = l && l.querySelector('[aria-pressed=true]'); if (!b || l.scrollHeight <= l.clientHeight) return; const o = b.getBoundingClientRect().top - l.getBoundingClientRect().top; if (o < 0 || o > l.clientHeight - 60) l.scrollTop += o - l.clientHeight / 3; }
  function akListe() {
    const F = S.ak.firmen, q = S.akQ.trim(), such = !!akGlatt(q), treffer = such ? akSuche(q) : F, mode = S.akMode, liste = $('#ak-liste'), hatte = liste.contains(document.activeElement);
    const hin = () => { const k = $('.ak-v').getBoundingClientRect(); if (k.bottom < innerHeight * .4 || k.top < -k.height * .4) window.fahreZu($('#card-aktien')); };
    const zeile = (x) => {
      const an = x.sym === S.akWer, r = an && akReihe(x, mode), bas = r ? r.basis : x.b ? akBasis(x, mode) : mode === 'tag' ? x.vortag : null, v = bas ? akProz(x.kurs, bas) : null, b = el('button', x.haupt || such ? '' : 'neben'); b.type = 'button'; b.setAttribute('aria-pressed', String(an));
      const n = el('span', 'n', x.name); n.append(el('small', null, x.gruppe === 'de' ? x.art : `${x.land} · ${x.art}`));
      b.append(n, el('span', 'k', x.kurs ? akGeld(x.kurs, x) : ''), el('span', 'v ' + (v == null ? 'null' : akCls(v)), v == null ? '–' : akPz(v, Math.abs(v) >= 100 ? 0 : 2)));
      b.onclick = async () => {
        if (x.gruppe === 'x' && !S.akX[x.sym]) {
          if (b.dataset.laedt) return; b.dataset.laedt = '1'; b.lastChild.className = 'v null'; b.lastChild.textContent = 'lädt';
          const q = S.akQ; try { await ladeFremd(x); } catch (e) { delete b.dataset.laedt; b.lastChild.textContent = 'kein Kurs'; console.info('Aktie nicht erreichbar.', x.sym, e); return; }
          if (S.akQ !== q) return;
        }
        waehleAktie(x.sym); hin();
      };
      if (an && hatte) requestAnimationFrame(() => b.focus({ preventScroll: true })); return b;
    };
    /* Ohne eigene Aktie: Der Tipp führt zur Mutter an der Börse, sonst steht nur da, wem das Unternehmen gehört */
    const ohne = (o) => {
      const f = o.sym && akFinde(o.sym), b = el(f ? 'button' : 'div', 'ohne'), n = el('span', 'n', o.name); if (f) b.type = 'button';
      n.append(el('small', null, f ? `${AKWIE[o.wie]} ${f.name}` : `Eigentümer: ${o.eigner || '–'}`)); b.append(n, el('span', 'z', f ? `Aktie von ${f.name}` : 'keine Aktie'));
      if (f) b.onclick = () => { S.akHin = o; waehleAktie(o.sym); hin(); }; return b;
    };
    const teil = (titel, a) => { const u = el('div', 'ak-gr'); u.append(el('h4', null, titel), ...a.map((x) => (x instanceof Node ? x : zeile(x)))); return u; };
    if (such) {
      const o = akOhne(q).map(ohne), w = akWeitere(q).map((x) => S.akX[x.sym] || { ...x, ...(S.akT[x.sym] && S.akT[x.sym].f) }).filter((x) => S.akX[x.sym] || !S.akT[x.sym] || S.akT[x.sym].f), t = [];
      if (treffer.length) t.push(teil('Energiebranche', treffer)); if (o.length) t.push(teil('Ohne eigene Aktie', o)); if (w.length) t.push(teil('Alle Branchen', w));
      if (!t.length) t.push(el('p', 'ak-leer', S.akVz && S.akVz.laedt ? 'Die Suche lädt noch.' : `Zu „${q}“ gibt es keine Aktie, die in Frankfurt oder an Xetra gehandelt wird. Viele Stadtwerke und Netzbetreiber sind nicht an der Börse.`));
      liste.replaceChildren(...t);
    } else {
      const x = Object.values(S.akX);
      liste.replaceChildren(...[...(x.length ? [teil('Aus der Suche', x)] : []), ...AKG.map(([g, n]) => teil(n, F.filter((f) => f.gruppe === g))).filter((u) => u.children.length > 1)]);
    }
    liste.classList.toggle('knapp', !such && !S.akAuf);
    const m = $('#ak-mehr'); m.hidden = such; m.textContent = S.akAuf ? 'Weniger zeigen' : `Alle ${F.length} Unternehmen zeigen`; m.setAttribute('aria-expanded', String(S.akAuf));
  }
  function drawAktien() {
    const card = $('#card-aktien'); if (!card) return; card.hidden = !(S.ak && S.ak.firmen.length); if (card.hidden) return;
    segInit('#ak-seg', 'akMode', () => { drawAktien(); if (S.akMode === 'std') ladeStunde().then(drawAktien); });
    const F = S.ak.firmen, f = akFinde(S.akWer) || F[0], qi = $('#ak-q'); S.akWer = f.sym;
    if (!card._init) {
      card._init = true; qi.placeholder = 'Alle Unternehmen durchsuchen';
      qi.addEventListener('focus', ladeVerzeichnis);
      qi.addEventListener('input', () => { S.akQ = qi.value; ladeVerzeichnis(); $('#ak-liste').scrollTop = 0; akListe(); ladeTreffer(); });
      qi.addEventListener('keydown', (e) => { if (e.key === 'Enter' && S.akQ.trim()) { const b = $('#ak-liste button'); if (b) { qi.blur(); b.click(); } } else if (e.key === 'Escape' && qi.value) { e.preventDefault(); qi.value = S.akQ = ''; akListe(); } });
      $('#ak-mehr').onclick = () => { S.akAuf = !S.akAuf; akListe(); };
      nzNear(card, () => { card._nah = true; ladeVerlauf(S.akWer); });
    } else if (card._nah) ladeVerlauf(f.sym);
    const mode = S.akMode, [satz, wann, [gruppe, text]] = AK[mode];
    akListe();
    /* Kopf */
    const r = akReihe(f, mode), box = $('#c-aktie'); $('#ak-name').replaceChildren(f.name, el('span', null, `${f.art}, ${f.land}`)); { const h = $('#ak-hin'), o = S.akHin; if (h) { h.hidden = !o; h.textContent = o ? (o.wie === 'teil' ? `${o.name} hat keine eigene Aktie. ${f.name} ist beteiligt, deshalb steht hier deren Kurs.` : `${o.name} hat keine eigene Aktie und ${AKWIE[o.wie]} ${f.name}. Hier steht deshalb der Kurs von ${f.name}.`) : ''; } } $('#ak-kurs').textContent = akGeld(f.kurs, f);
    const pz = $('#ak-proz'), mi = $('#ak-minis'); if (!r) { pz.textContent = ''; $('#ak-satz').textContent = (S.akV[f.sym] || {}).fehlt ? 'Der Verlauf ist gerade nicht erreichbar.' : 'Der Verlauf lädt noch.'; mi.replaceChildren(); svgIn(box, 300); return; }
    const v = akProz(f.kurs, r.basis), P = r.p, cls = akCls(v); pz.textContent = `${cls === 'auf' ? '▲ ' : cls === 'ab' ? '▼ ' : ''}${akPz(v)}`; pz.className = cls;
    const jung = mode === 'alle' || r.seit && Date.now() - r.seit < 9.8 * 365.25 * TAGMS;
    $('#ak-satz').textContent = jung ? `seit ${akDT({ month: 'long', year: 'numeric' })(r.seit)}, weiter reichen die Kurse nicht zurück` : satz;
    const lo = d3.min(P, (p) => p.k), hi = d3.max(P, (p) => p.k);
    mi.replaceChildren(...[['Höchster', akGeld(hi, f)], ['Tiefster', akGeld(lo, f)], ['Letzter Kurs', fmtDT.format(new Date(f.zeit * 1000)) + ' Uhr']].map(([a, b]) => { const d = el('div'); d.append(el('span', null, a), el('b', null, b)); return d; }));
    /* Verlauf. Stunde und Tag nach Uhrzeit, längere Zeiträume Punkt für Punkt, damit Nächte und Wochenenden keine Lücken reißen */
    const H = innerWidth > 1000 ? 430 : box.clientWidth < 500 ? 230 : 330, m = { t: 14, r: 10, b: 26, l: 48 }, [svg, W] = svgIn(box, H);
    if (P.length < 2) { svg.append('text').attr('class', 'ann').attr('x', W / 2).attr('y', H / 2).attr('text-anchor', 'middle').text('In diesem Zeitraum gab es keinen Handel.'); return; }
    const uhr = mode === 'std' || mode === 'tag', xs = d3.scaleLinear().domain(uhr ? [P[0].t, P[P.length - 1].t] : [0, P.length - 1]).range([m.l, W - m.r]), x = (i) => xs(uhr ? P[i].t : i);
    const zeigB = !r.seit, a0 = Math.min(lo, zeigB ? r.basis : lo), a1 = Math.max(hi, zeigB ? r.basis : hi), luft = (a1 - a0 || a1 * .01) * .08;
    const y = d3.scaleLinear().domain([Math.max(0, a0 - luft), a1 + luft]).range([H - m.b, m.t]);
    const stufe = d3.tickStep(...y.domain(), 5); yGrid(svg, y, m, W, (q) => nf(q, stufe < .1 ? 2 : stufe < 1 ? 1 : 0), 5);
    /* Achse: volle Stunden, Tage, Monate, Jahre, ausgedünnt nach Platz */
    let mk = []; P.forEach((p, i) => { if (i ? gruppe(p.t) !== gruppe(P[i - 1].t) : mode === 'woche') mk.push(i); });
    const platz = mode === 'woche' ? 46 : 52, n = Math.max(1, Math.ceil(mk.length / Math.floor((W - m.l - m.r) / platz))); mk = mk.filter((_, i) => i % n === 0);
    svg.append('g').selectAll('text').data(mk).join('text').attr('class', 'ann').attr('x', x).attr('y', H - 7).attr('text-anchor', (i) => (x(i) > W - 30 ? 'end' : 'middle')).text((i) => text(P[i].t));
    const col = cls === 'ab' ? css('--rot') : cls === 'auf' ? C.green : C.mute, defs = svg.append('defs');
    const gr = defs.append('linearGradient').attr('id', 'ak-grad').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1); gr.append('stop').attr('offset', 0).attr('stop-color', col).attr('stop-opacity', .28); gr.append('stop').attr('offset', 1).attr('stop-color', col).attr('stop-opacity', 0);
    const idx = d3.range(P.length), clip = defs.append('clipPath').attr('id', 'clip-ak').append('rect').attr('height', H).attr('width', W);
    const g = svg.append('g').attr('clip-path', 'url(#clip-ak)');
    g.append('path').attr('fill', 'url(#ak-grad)').attr('d', d3.area().x(x).y0(H - m.b).y1((i) => y(P[i].k))(idx));
    g.append('path').attr('fill', 'none').attr('stroke', col).attr('stroke-width', 2).attr('stroke-linejoin', 'round').attr('d', d3.line().x(x).y((i) => y(P[i].k))(idx));
    if (zeigB) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(r.basis)).attr('y2', y(r.basis)).attr('stroke', C.mute).attr('stroke-dasharray', '3 4');
    const lx = P.length - 1; svg.append('circle').attr('cx', x(lx)).attr('cy', y(P[lx].k)).attr('r', 4).attr('fill', col).attr('stroke', C.bg).attr('stroke-width', 2);
    const bild = f.sym + mode; if (MOTION && box._bild !== bild) clip.attr('width', m.l).transition().duration(700).ease(d3.easeCubicOut).attr('width', W); box._bild = bild;
    const t = tip(box), ln = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', C.faint).style('opacity', 0), pt = svg.append('circle').attr('r', 4).attr('fill', C.fg).style('opacity', 0);
    const bis = d3.bisector((p) => p.t).center;
    svg.append('rect').attr('x', m.l).attr('y', 0).attr('width', W - m.l - m.r).attr('height', H - m.b).attr('fill', 'transparent').style('touch-action', 'pan-y')
      .on('pointerdown pointermove', (ev) => { const q = xs.invert(d3.pointer(ev)[0]), i = Math.max(0, Math.min(lx, uhr ? bis(P, q) : Math.round(q))), p = P[i]; ln.attr('x1', x(i)).attr('x2', x(i)).style('opacity', 1); pt.attr('cx', x(i)).attr('cy', y(p.k)).style('opacity', 1);
        const d = akProz(p.k, r.basis); showTip(box, t, [[(mode === 'zehn' && i < lx ? 'Woche ab ' : '') + wann(p.t) + (uhr || mode === 'woche' ? ' Uhr' : '')], [f.name, akGeld(p.k, f)], [mode === 'tag' ? 'Zum Vortag' : 'Seit Beginn', el('span', DASH.klasse(akCls(d) === 'null' ? 0 : d, 1), akPz(d))]], x(i), 20); })
      .on('pointerleave mouseleave pointercancel', () => { t.style.opacity = 0; ln.style('opacity', 0); pt.style('opacity', 0); });
  }

  /* ---------------- Dashboard ---------------- (dashboard.js zeichnet die Kacheln, hier kommen die Live-Werte dazu) */
  /* Schlagzeilen der letzten zwei Tage: wichtige zuerst, dann Deutschland, dann der Rest; erneut veröffentlichte Rückblicke zuletzt. Je Quelle höchstens drei. */
  const newsAlter = (r) => Date.now() - new Date(r.ts || r.datum + 'T12:00:00Z');
  const newsRang = (r) => (/Jahresrückblick|Rückblick 20/.test(r.titel) ? 3 : melder && melder.istWichtig(r) ? 0 : r.region === 'Deutschland' ? 1 : 2);
  const schlagzeilen = (n) => { const je = {}; return S.news.filter((r) => newsAlter(r) < 2 * TAGMS && newsAlter(r) > -36e5 && (r.titel_de || !looksEn(r.titel))).sort((a, b) => newsRang(a) - newsRang(b) || newsAlter(a) - newsAlter(b)).filter((r) => (je[r.quelle] = (je[r.quelle] || 0) + 1) <= 3).slice(0, n); };
  /* eine Meldung in der Liste zeigen, notfalls den Filter dafür umstellen */
  const zeigMeldung = (r) => { const li = () => $$('#news-liste>li').find((x) => x._r === r); if (!li()) { S.region = r.art === 'presse' ? 'Presse' : r.region; S.q = ''; $('#news-q').value = ''; $$('.filter button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.region === S.region))); drawNews(); }
    const z = li(); window.fahreZu(z || $('#news')); if (z) { z.classList.add('ziel'); setTimeout(() => z.classList.remove('ziel'), 6000); } };

  /* ---------------- Startseite ----------------
     Alles, was sich täglich oder öfter ändert, auf einen Blick. Jede Zahl führt zu ihrer Karte. Ist ein Wert nicht von heute, steht sein Datum dabei. */
  const zahlDatum = (r) => { const q = /(\d\d)\.(\d\d)\.(\d{4})/.exec((r && r.quelle) || ''); return q && { tag: `${q[3]}-${q[2]}-${q[1]}`, kurz: `${q[1]}.${q[2]}.` }; };
  const tagKurz = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
  const gestern = () => berlinDay(new Date(Date.now() - TAGMS));
  function drawStart() {
    const h = +hhmm(Date.now() / 1000).slice(0, 2), heute = berlinDay();
    const setze = (id, wert, unter, alt = false, einheit) => {
      $('#st-' + id).textContent = wert ?? '–'; const [text, cls] = [unter].flat(), sub = $(`#st-${id}-s`); sub.textContent = fest(text || (wert == null ? 'derzeit keine Daten' : '')); sub.className = 'stz-s' + (cls ? ' ' + cls : ''); if (einheit) $(`#st-${id}-e`).textContent = einheit;
      $('#st-' + id).closest('.stz').classList.toggle('alt', alt);
    };
    /* Wärmebild der Startseite: Jede Kachel glüht in der Farbe ihrer Bewertung (0 rot, 1 grün), bei alten Werten nicht */
    const glut = (id, t) => { const k = $('#st-' + id).closest('.stz'); if (t == null || Number.isNaN(t) || k.classList.contains('alt')) k.style.removeProperty('--glut'); else k.style.setProperty('--glut', schein(t)); };
    /* Veränderung mit Farbe: gut = 1, wenn mehr günstig ist, sonst -1 */
    const pfeil = (v, d, u, gut) => (Math.abs(v) < .5 / 10 ** d ? 'unverändert' : [(v > 0 ? '▲ ' : '▼ ') + nf(Math.abs(v), d) + ' ' + u, DASH.klasse(v, gut)]);

    /* Strom: Anteil der Erneuerbaren und CO₂ aus demselben Strommix */
    const ee = kRow('ee_heute'), ser = S.mix && S.mix.series, lr = ser && ser[ser.length - 1], mixTag = S.mix && S.mix.stand ? berlinDay(new Date(S.mix.stand)) : null, mixAlt = !!mixTag && mixTag !== heute;
    const vort = (S.ee30 || []).find((r) => r.datum === gestern());
    if (ee) {
      const jetzt = lr && lr.last ? (lr.wind + lr.solar + lr.bio) / lr.last * 100 : null;
      setze('ee', nf(+ee.wert, 0), mixAlt ? 'Stand ' + tagKurz(mixTag) : vort ? pfeil(+ee.wert - vort.anteil, 0, 'Pp. zu gestern', 1) : jetzt != null ? `zuletzt ${nf(jetzt, 0)} %` : 'der Last', mixAlt); glut('ee', +ee.wert / 90);
    } else setze('ee');
    const gen = (r) => r.wind + r.solar + r.bio + r.gas + r.kohle + r.rest, voll = (ser || []).filter((r) => gen(r) > 1), co = (r) => co2Of(r) / gen(r) * 1000;
    if (voll.length) { const c = co(voll[voll.length - 1]); setze('co2', nf(c, 0), mixAlt ? 'Stand ' + tagKurz(mixTag) : pfeil(c - voll.reduce((a, r) => a + co(r), 0) / voll.length, 0, 'g zum Tagesmittel', -1), mixAlt); glut('co2', 1 - c / 600); } else setze('co2');
    { const cj = co2Jahr(), v = $('#st-co2').parentNode; let k = $('#st-co2-j'); if (cj) { if (!k) { k = el('span', 'stz-j'); k.id = 'st-co2-j'; v.append(k); } k.replaceChildren(el('span', null, cj.jahr === +heute.slice(0, 4) ? 'Jahresmittel' : `Mittel ${cj.jahr}`), el('span', null, `${nf(cj.g, 0)} g`)); } }

    /* Börsenpreis: Tageswert, Säulen je Stunde und die günstigste Zeit, die noch kommt */
    const pr = (v, dez) => nf(v, dez).replace('-', '−'), f = S.ct ? .1 : 1, u = S.ct ? 'ct/kWh' : '€/MWh', d = S.ct ? 1 : 0, tage = heatData('preis').filter((r) => r.h.some((v) => v != null)), pt = tage.find((r) => r.datum === heute) || tage[tage.length - 1];
    const mittel = (a) => { const x = a.filter((v) => v != null); return x.reduce((p, c) => p + c, 0) / x.length; }, box = $('#st-preis'); box.replaceChildren();
    if (pt) {
      const alt = pt.datum !== heute, vor = !alt && tage.find((r) => r.datum === gestern()), m = mittel(pt.h);
      setze('boerse', pr(m * f, d), alt ? 'vom ' + tagKurz(pt.datum) : vor ? pfeil((m - mittel(vor.h)) * f, d, 'zu gestern', -1) : 'Mittel des Tages', alt, u); glut('boerse', preisLage()(m));
      $('#st-preis-t').textContent = alt ? `Strompreis am ${tagKurz(pt.datum)}` : 'Strompreis heute';
      /* oben drei Kennzahlen, darunter die Säulen je Stunde mit Skala; vergangene Stunden sind blasser, denn „Günstigste“ und „Teuerste“ meinen die Stunden, die noch kommen */
      const da = pt.h.filter((v) => v != null), y = d3.scaleLinear().domain([Math.min(...da, 0) * f, Math.max(...da, 10) * f]).nice(4), [y0, y1] = y.domain(), hoch = (v) => (v - y0) / (y1 - y0) * 100, uhr = (i) => `${i}–${i + 1} Uhr`;
      const farbe = preisWert();
      const werte = el('div', 'st-werte'), kz = (name, i) => { const z = el('div', 'st-kz'), n = el('span', 'st-kn', name), q = el('i'), w = el('b', null, pr(pt.h[i] * f, d)); q.style.background = farbe(pt.h[i]); n.prepend(q); w.append(el('small', null, u)); z.append(n, w, el('span', 'st-ku', uhr(i))); werte.append(z); };
      const nach = pt.h.map((v, i) => [v, i]).filter(([v, i]) => v != null && !alt && i >= h).sort((a, b) => a[0] - b[0]);
      if (!alt && pt.h[h] != null) kz('Jetzt', h);
      if (nach.length > 1) { kz('Günstigste', nach[0][1]); kz('Teuerste', nach[nach.length - 1][1]); }
      if (alt) werte.append(el('p', 'st-hin', 'Für heute sind noch keine Preise da.'));
      const reihe = el('div', 'st-bal' + (alt ? ' alt' : '')); reihe.setAttribute('role', 'img'); reihe.setAttribute('aria-label', `Börsenstrompreis je Stunde, von ${pr(Math.min(...da) * f, d)} bis ${pr(Math.max(...da) * f, d)} ${u}`);
      y.ticks(3).forEach((v) => { const l = el('u', v === 0 ? 'null' : null, pr(v, 0)); l.style.bottom = hoch(v) + '%'; reihe.append(l); });
      pt.h.forEach((v, i) => { const c = el('span', alt || i > h ? null : i === h ? 'jetzt' : 'vorbei'); c.style.left = i / 24 * 100 + '%'; if (v != null) { const b = el('i', 'wf'); b.style.bottom = hoch(Math.min(v, 0) * f) + '%'; b.style.height = Math.abs(v * f) / (y1 - y0) * 100 + '%'; b.style.background = farbe(v); if (v < 0) b.classList.add('minus'); c.title = `${uhr(i)}: ${pr(v * f, d)} ${u}`; c.append(b); } reihe.append(c); });
      const achse = el('div', 'st-ax'); [0, 3, 6, 9, 12, 15, 18, 21].forEach((x) => { const t = el('span', null, x); t.style.left = (x + .5) / 24 * 100 + '%'; achse.append(t); }); /* mittig unter der Säule, die zu dieser Stunde beginnt */
      box.append(werte, reihe, achse); { const bb = reihe.clientWidth / 24; fluss(reihe, { weich: Math.min(6, bb * .4), weite: Math.min(10, bb * .65), glimmen: .24, mass: 48 }); }
    } else { setze('boerse'); box.append(el('p', 'st-hin', 'Derzeit sind keine Preise da.')); }

    /* Gas, Öl, Tanken: Zahl und Veränderung */
    const g = kRow('gas_de'); setze('gas', g && nf(+g.wert, 1), g && ((x) => (x ? pfeil(+x[1].replace('−', '-').replace(',', '.'), 2, 'Pp. zum Vortag', 1) : g.kontext))(/^Tagesveränderung ([+−-]?[\d,]+)/.exec(g.kontext || ''))); glut('gas', g && +g.wert / 100);
    for (const [id, dez] of [['ttf', 1], ['brent', 1]]) {
      const r = kRow(id); if (!r) { setze(id); continue; }
      const [v, e, dd] = conv(r), q = zahlDatum(r), alt = q && Date.now() - Date.parse(q.tag + 'T12:00:00Z') > 3.5 * TAGMS, x = /^([+−-]?[\d,]+) % in 30 Tagen/.exec(r.kontext || '');
      setze(id, nf(v, dd ?? dez), alt ? 'Stand ' + q.kurz : x ? pfeil(+x[1].replace('−', '-').replace(',', '.'), 0, '% in 30 Tagen', -1) : r.kontext, !!alt, e); glut(id, x ? .5 - +x[1].replace('−', '-').replace(',', '.') / 30 : null);
    }
    const kr = (S.ks && S.ks.reihe) || [], k1 = kr[kr.length - 1], k0 = kr[kr.length - 2]; setze('super', k1 && nf(k1.super, 2), k1 && k0 && pfeil((k1.super - k0.super) * 100, 1, 'ct zur Vorwoche', -1)); glut('super', k1 && k0 ? .5 - (k1.super - k0.super) * 10 : null);

    /* Aktien: die größten Gewinner und Verlierer des letzten Handelstags unter den wichtigsten Firmen in Deutschland und Europa (gleiche Handelszeiten) */
    const akTag = (x) => berlinDay(new Date(x.zeit * 1000)), nah = S.ak ? S.ak.firmen.filter((x) => x.haupt && x.gruppe !== 'welt') : [], neu = nah.map(akTag).sort().pop(), fi = nah.filter((x) => akTag(x) === neu).map((x) => [x, akProz(x.kurs, x.vortag)]).sort((a, b) => b[1] - a[1]), wahl = fi.length > 6 ? [...fi.slice(0, 3), ...fi.slice(-3)] : fi;
    $('#st-aktien').replaceChildren(...wahl.map(([x, v]) => { const z = zeile(x.name, akPz(v, 1), akGeld(x.kurs, x), DASH.klasse(akCls(v) === 'null' ? 0 : v, 1), () => { history.pushState(null, '', '#card-aktien'); waehleAktie(x.sym); window.fahreZu($('#card-aktien')); }); return z; }));
    if (fi.length) { const t = Math.max(...fi.map(([x]) => x.zeit)) * 1000; $('#st-aktien').append(el('p', 'st-hin', berlinDay(new Date(t)) === heute ? `Größte Bewegungen heute, ${hhmm(t / 1000)} Uhr` : `Größte Bewegungen, ${new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(t))}`)); } else $('#st-aktien').append(el('p', 'st-hin', 'Derzeit sind keine Kurse da.'));

    drawStartWetter();
  }
  /* Mini-Wetterkarte: nur Aachen und Kerken mit den wichtigsten Werten (Toms Wunsch, 27.12.2026: ohne Luftdruck; mehr liegt in data/startwetter.json, update.py Abschnitt 17b).
     Grenzen im Ausschnitt aus Natural Earth 1:10 Mio.: erst die deutsche Westgrenze von Süd nach Nord, dann Belgien/Luxemburg und Belgien/Niederlande. */
  const SW_GRENZE = [[[6.111,50.106],[6.118,50.121],[6.125,50.128],[6.129,50.134],[6.125,50.139],[6.115,50.146],[6.118,50.15],[6.122,50.161],[6.122,50.165],[6.133,50.168],[6.151,50.17],[6.158,50.173],[6.165,50.182],[6.165,50.194],[6.161,50.205],[6.147,50.214],[6.158,50.222],[6.179,50.232],[6.19,50.242],[6.212,50.249],[6.255,50.256],[6.273,50.268],[6.266,50.276],[6.269,50.286],[6.277,50.297],[6.287,50.303],[6.298,50.308],[6.309,50.308],[6.323,50.305],[6.334,50.303],[6.363,50.307],[6.374,50.315],[6.374,50.324],[6.374,50.329],[6.338,50.367],[6.338,50.379],[6.345,50.393],[6.349,50.416],[6.352,50.433],[6.349,50.437],[6.341,50.438],[6.331,50.447],[6.327,50.457],[6.323,50.465],[6.327,50.474],[6.338,50.481],[6.32,50.482],[6.277,50.487],[6.259,50.492],[6.259,50.494],[6.255,50.494],[6.251,50.494],[6.251,50.492],[6.215,50.486],[6.208,50.486],[6.197,50.491],[6.19,50.503],[6.183,50.506],[6.19,50.516],[6.179,50.516],[6.172,50.518],[6.169,50.523],[6.176,50.53],[6.161,50.543],[6.179,50.562],[6.212,50.579],[6.233,50.587],[6.233,50.59],[6.244,50.599],[6.251,50.609],[6.248,50.614],[6.179,50.616],[6.158,50.622],[6.147,50.636],[6.161,50.643],[6.1,50.702],[6.082,50.714],[6.064,50.715],[6.025,50.707],[6.01,50.709],[6.007,50.717],[6.01,50.727],[6.01,50.737],[5.996,50.742],[5.992,50.744],[5.992,50.746],[5.992,50.747],[5.996,50.751],[5.996,50.763],[5.992,50.769],[5.981,50.773],[5.974,50.781],[5.967,50.795],[5.985,50.793],[5.999,50.801],[6.003,50.813],[6.003,50.822],[5.999,50.83],[6.01,50.84],[6.025,50.845],[6.046,50.844],[6.057,50.852],[6.064,50.862],[6.064,50.871],[6.053,50.891],[6.057,50.898],[6.061,50.903],[6.064,50.908],[6.032,50.915],[6.007,50.925],[5.999,50.93],[5.996,50.938],[5.996,50.952],[5.999,50.96],[6.007,50.969],[6.003,50.974],[5.967,50.97],[5.942,50.977],[5.927,50.977],[5.913,50.975],[5.888,50.967],[5.873,50.965],[5.873,50.991],[5.859,51.019],[5.852,51.043],[5.881,51.051],[5.895,51.048],[5.906,51.038],[5.92,51.029],[5.938,51.031],[5.949,51.039],[5.971,51.065],[5.981,51.075],[6.075,51.121],[6.133,51.139],[6.147,51.153],[6.125,51.164],[6.151,51.176],[6.158,51.18],[6.133,51.185],[6.086,51.163],[6.061,51.171],[6.053,51.19],[6.057,51.212],[6.064,51.232],[6.075,51.242],[6.097,51.259],[6.147,51.318],[6.158,51.325],[6.183,51.335],[6.194,51.345],[6.197,51.357],[6.201,51.379],[6.208,51.387],[6.194,51.399],[6.194,51.418],[6.201,51.438],[6.205,51.458],[6.201,51.477],[6.194,51.509],[6.154,51.538],[6.086,51.595],[6.082,51.609],[6.086,51.622],[6.1,51.644],[6.032,51.663],[6.01,51.681],[6.021,51.71],[6.014,51.717],[5.989,51.727],[5.978,51.73],[5.949,51.73],[5.938,51.732],[5.942,51.742],[5.945,51.747],[5.963,51.757],[5.963,51.776],[5.949,51.796],[5.927,51.806],[5.931,51.816],[5.949,51.823],[5.989,51.828],[6.007,51.833],[6.028,51.842],[6.043,51.847],[6.082,51.853],[6.115,51.848],[6.14,51.845],[6.158,51.842],[6.143,51.855],[6.104,51.879],[6.093,51.885],[6.125,51.897],[6.158,51.887],[6.19,51.872],[6.226,51.862],[6.255,51.867],[6.266,51.867],[6.273,51.862],[6.284,51.85],[6.287,51.847],[6.327,51.843],[6.341,51.837],[6.345,51.821],[6.381,51.828],[6.388,51.838],[6.377,51.86],[6.442,51.848],[6.464,51.848],[6.478,51.853],[6.529,51.877],[6.629,51.897],[6.716,51.899],[6.745,51.909],[6.766,51.926],[6.791,51.951],[6.799,51.956],[6.806,51.958],[6.809,51.96],[6.813,51.973],[6.809,51.98],[6.802,51.985],[6.777,52.002],[6.712,52.024],[6.691,52.027],[6.676,52.034],[6.673,52.049],[6.68,52.061],[6.691,52.063],[6.698,52.063],[6.712,52.068],[6.719,52.073],[6.727,52.086],[6.734,52.091],[6.748,52.103],[6.766,52.108],[6.77,52.108],[6.831,52.113],[6.842,52.12],[6.867,52.147],[6.885,52.161],[6.928,52.173],[6.946,52.183]],[[5.888,50.107],[5.927,50.118],[5.942,50.128],[5.949,50.143],[5.953,50.156],[5.96,50.165],[5.981,50.166],[5.999,50.175],[6.003,50.17],[6.007,50.161],[6.014,50.153],[6.025,50.151],[6.028,50.15],[6.039,50.148],[6.061,50.151],[6.071,50.155],[6.075,50.158],[6.086,50.16],[6.097,50.151],[6.1,50.143],[6.1,50.133],[6.104,50.124],[6.118,50.121]],[[4.909,51.392],[4.93,51.396],[4.955,51.411],[4.981,51.431],[4.995,51.446],[5.002,51.458],[5.006,51.468],[5.013,51.475],[5.027,51.477],[5.031,51.475],[5.06,51.462],[5.081,51.438],[5.078,51.421],[5.067,51.406],[5.063,51.384],[5.067,51.374],[5.103,51.35],[5.107,51.342],[5.117,51.32],[5.125,51.313],[5.139,51.308],[5.179,51.31],[5.197,51.308],[5.215,51.294],[5.215,51.259],[5.233,51.256],[5.24,51.257],[5.272,51.262],[5.387,51.259],[5.409,51.264],[5.452,51.283],[5.47,51.288],[5.492,51.286],[5.517,51.278],[5.535,51.262],[5.542,51.242],[5.546,51.22],[5.553,51.217],[5.567,51.208],[5.625,51.197],[5.639,51.191],[5.647,51.185],[5.657,51.18],[5.675,51.18],[5.719,51.185],[5.729,51.183],[5.747,51.178],[5.769,51.159],[5.78,51.153],[5.812,51.158],[5.83,51.156],[5.837,51.144],[5.841,51.139],[5.827,51.131],[5.823,51.119],[5.845,51.104],[5.837,51.1],[5.827,51.097],[5.816,51.095],[5.805,51.097],[5.809,51.09],[5.809,51.087],[5.812,51.082],[5.805,51.068],[5.798,51.061],[5.791,51.055],[5.78,51.061],[5.773,51.058],[5.765,51.048],[5.765,51.034],[5.776,51.024],[5.762,50.999],[5.722,50.96],[5.744,50.964],[5.755,50.964],[5.765,50.96],[5.751,50.947],[5.737,50.925],[5.722,50.911],[5.719,50.909],[5.704,50.906],[5.693,50.904],[5.621,50.852],[5.625,50.83],[5.639,50.815],[5.657,50.808],[5.665,50.805],[5.686,50.798],[5.701,50.796],[5.697,50.785],[5.69,50.761],[5.708,50.754],[5.719,50.752],[5.729,50.754],[5.733,50.759],[5.744,50.769],[5.751,50.773],[5.762,50.771],[5.783,50.758],[5.794,50.752],[5.881,50.754],[5.891,50.751],[5.902,50.749],[5.974,50.747],[5.996,50.751]]];
  const wmo = (c, tag) => (c <= 1 ? [tag ? 'sonne' : 'nacht', c ? 'meist klar' : tag ? 'sonnig' : 'klar'] : c === 2 ? [tag ? 'heiter' : 'nachtklar', 'teils bewölkt'] : c === 3 ? ['wolke', 'bedeckt'] : c <= 48 ? ['nebel', 'Nebel'] : c <= 57 ? ['regen', 'Nieselregen']
    : c <= 67 ? ['regen', c === 61 ? 'leichter Regen' : c === 65 ? 'starker Regen' : c >= 66 ? 'Eisregen' : 'Regen'] : c <= 77 ? ['schnee', 'Schnee'] : c <= 82 ? ['regen', 'Schauer'] : c <= 86 ? ['schnee', 'Schneeschauer'] : ['gewitter', 'Gewitter']);
  /* Wind auf der Mini-Karte: Schweife ziehen in Windrichtung, je stärker der Wind, desto schneller, länger und dichter. Richtung und Tempo richten sich an beiden Orten
     nach den Werten der Tabelle, dazwischen wird gemittelt; dazu kommt ein leichtes Schlängeln um diese Richtung. Hinter Schildern und am Rand blendet eine Maske die Schweife ab.
     Die Farbe kommt aus dem CSS (color von .ow-w). */
  let owW = null;
  function owWind(karte, B, H, orte) {
    const alt = owW; if (alt) alt.stop();
    const dpr = Math.min(3, devicePixelRatio || 1), cv = el('canvas', 'ow-w'), g = cv.getContext('2d'); cv.width = Math.round(B * dpr); cv.height = Math.round(H * dpr);
    const [n, s] = orte.map((o) => ({ y: o.y, u: -Math.sin(o.d) * o.v, w: Math.cos(o.d) * o.v })).sort((a, b) => a.y - b.y), v0 = d3.mean(orte, (o) => o.v);
    /* Tempo in Bildpunkten je Sekunde und Schweiflänge; auch bei Flaute bewegt sich noch etwas */
    const tempo = (v) => 9 + 7.5 * Math.min(v, 20), lang = Math.min(92, 32 + 5 * v0), N = Math.round(B * H / 39000 * Math.min(64, 40 + 1.8 * v0));
    const feld = (x, y, t) => { const q = Math.max(0, Math.min(1, (y - n.y) / (s.y - n.y || 1))), u = n.u + (s.u - n.u) * q, w = n.w + (s.w - n.w) * q, v = Math.hypot(u, w);
      const a = Math.atan2(w, u) + .17 * Math.sin(x * .027 + y * .034 + t * .32) + .09 * Math.sin(x * .051 - y * .043 - t * .47); return [Math.cos(a), Math.sin(a), tempo(v)]; };
    const da = (p) => p.x > -lang && p.y > -lang && p.x < B + lang && p.y < H + lang;
    /* neue Schweife dort beginnen lassen, wo gerade am meisten Platz ist */
    const neu = (P, alter) => { let best = null, weit = -1; for (let k = 0; k < 7; k++) { const x = Math.random() * (B + 40) - 20, y = Math.random() * (H + 20) - 10, e = P.reduce((m, p) => Math.min(m, (p.x - x) ** 2 + ((p.y - y) * 1.6) ** 2), 1e9); if (e > weit) { weit = e; best = [x, y]; } }
      const z = Math.random(); return { x: best[0], y: best[1], z, t: alter ? Math.random() * 4 : 0, weg: alter ? lang : 0, ende: 3.4 + Math.random() * 3.2 }; };
    let P = alt && alt.B === B && alt.H === H ? alt.P.slice(0, N) : [], zeit = alt ? alt.zeit() : 0; const voll = !P.length; while (P.length < N) P.push(neu(P, voll));
    const schritt = (dt) => { zeit += dt; P.forEach((p, k) => { const [a, b, v] = feld(p.x, p.y, zeit), m = v * (.72 + .5 * p.z) * dt; p.x += a * m; p.y += b * m; p.weg += m; p.t += dt; if (p.t > p.ende || !da(p)) P[k] = neu(P.filter((q) => q !== p)); }); };
    /* Maske in halber Auflösung: weicher Rand, schwächer hinter Schrift und Symbolen */
    let maske = null, farbe = '', farbeT = -1;
    const maskeBauen = () => {
      const c = document.createElement('canvas'); c.width = Math.ceil(B / 2); c.height = Math.ceil(H / 2); const m = c.getContext('2d'), r0 = karte.getBoundingClientRect(), k = r0.width / B || 1; m.scale(c.width / B, c.height / H); m.fillStyle = '#000'; m.fillRect(0, 0, B, H);
      m.globalCompositeOperation = 'destination-out';
      karte.querySelectorAll('.ow-o>*,.ow-au').forEach((e) => { const r = e.getBoundingClientRect(), w = Math.min(r.width / k, e.classList.contains('ow-au') ? 112 : 1e3) / 2 + 13, h = r.height / k / 2 + 9; m.save(); m.translate((r.left + r.width / 2 - r0.left) / k, (r.top + r.height / 2 - r0.top) / k); m.scale(w, h);
        const f = m.createRadialGradient(0, 0, .35, 0, 0, 1); f.addColorStop(0, 'rgba(0,0,0,.72)'); f.addColorStop(1, 'transparent'); m.fillStyle = f; m.fillRect(-1, -1, 2, 2); m.restore(); });
      m.globalCompositeOperation = 'destination-in'; const e = 16; [[0, 0, e, 0], [B, 0, B - e, 0], [0, 0, 0, e], [0, H, 0, H - e]].forEach(([a, b, x, y]) => { const f = m.createLinearGradient(a, b, x, y); f.addColorStop(0, 'transparent'); f.addColorStop(1, '#000'); m.fillStyle = f; m.fillRect(0, 0, B, H); });
      return c;
    };
    const K = 12, X = new Float32Array(K + 1), Y = new Float32Array(K + 1), glatt = (q) => (q <= 0 ? 0 : q >= 1 ? 1 : q * q * (3 - 2 * q));
    const malen = () => {
      if (farbeT < 0 || zeit - farbeT > .2) { farbeT = zeit; const c = d3.rgb(getComputedStyle(cv).color); farbe = `rgba(${c.r},${c.g},${c.b},`; }
      maske = maske || maskeBauen(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cv.width, cv.height); g.setTransform(cv.width / B, 0, 0, cv.height / H, 0, 0);
      P.forEach((p) => {
        const L = Math.min(p.weg, lang * (.65 + .5 * p.z)), alpha = (.3 + .55 * p.z * p.z) * glatt(p.t / .7) * glatt((p.ende - p.t) / 1.1); if (L < 2 || alpha < .01) return;
        /* Schweif vom Kopf aus rückwärts durch das Windfeld, als Band, das nach hinten spitz zuläuft */
        X[0] = p.x; Y[0] = p.y; for (let k = 1; k <= K; k++) { const [a, b] = feld(X[k - 1], Y[k - 1], zeit); X[k] = X[k - 1] - a * L / K; Y[k] = Y[k - 1] - b * L / K; }
        const br = .42 + .62 * p.z, f = g.createLinearGradient(X[K], Y[K], X[0], Y[0]); f.addColorStop(0, farbe + '0)'); f.addColorStop(.45, farbe + (alpha * .28).toFixed(3) + ')'); f.addColorStop(1, farbe + alpha.toFixed(3) + ')'); g.fillStyle = f;
        const rand = (k, m) => { const i = Math.max(0, k - 1), o = Math.min(K, k + 1), dx = X[i] - X[o], dy = Y[i] - Y[o], l = Math.hypot(dx, dy) || 1, h = br * Math.pow(1 - k / K, .7) * m; return [X[k] - dy / l * h, Y[k] + dx / l * h]; };
        g.beginPath(); for (let k = K; k >= 0; k--) g.lineTo(...rand(k, 1)); const w = Math.atan2(Y[0] - Y[1], X[0] - X[1]); g.arc(X[0], Y[0], br, w + Math.PI / 2, w - Math.PI / 2, true); for (let k = 0; k <= K; k++) g.lineTo(...rand(k, -1)); g.fill();
      });
      g.globalCompositeOperation = 'destination-in'; g.drawImage(maske, 0, 0, B, H);
    };
    let raf = 0, last = 0, sicht = true, aus = false;
    const lauf = (ts) => { raf = 0; schritt(Math.min(.05, Math.max(0, (ts - last) / 1000))); last = ts; malen(); los(); };
    const los = () => { if (!raf && !aus && MOTION && sicht && !document.hidden) raf = requestAnimationFrame(lauf); };
    const vis = () => { last = performance.now(); los(); }; document.addEventListener('visibilitychange', vis);
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { sicht = es[es.length - 1].isIntersecting; vis(); }) : null; if (io) io.observe(karte);
    owW = { B, H, P, zeit: () => zeit, stop: () => { aus = true; cancelAnimationFrame(raf); if (io) io.disconnect(); document.removeEventListener('visibilitychange', vis); } };
    /* erstes Bild, sobald die Karte steht und die Schrift geladen ist; ohne Animation bleibt es dabei */
    requestAnimationFrame(() => { if (!aus) { malen(); vis(); } }); if (document.fonts) document.fonts.ready.then(() => { if (!aus) { maske = null; if (!MOTION) malen(); } });
    return cv;
  }
  let owRo = null, owMass = '';
  function drawStartWetter() {
    const box = $('#st-wetter'), mass = () => box.clientWidth + 'x' + box.clientHeight; owMass = mass();
    if (!owRo && 'ResizeObserver' in window) { owRo = new ResizeObserver(() => { if (mass() !== owMass) drawStartWetter(); }); owRo.observe(box); }
    const D = S.sw, i = D && D.orte ? Math.floor((Date.now() / 1000 - D.t0) / 3600) : -1; box.replaceChildren();
    if (i < 0 || i >= D.n - 1 || D.orte[0].t[i] == null) { box.append(el('p', 'st-hin', 'Wetterdaten folgen mit der nächsten Aktualisierung.')); return; }
    const karte = el('div', 'ow-k'), tab = el('table', 'ow-t'); box.append(karte, tab);
    /* Tabelle: eine Spalte je Ort */
    const O = ['Aachen', 'Kerken'].map((n) => D.orte.find((o) => o.ort === n)), kopf = el('tr'); kopf.append(el('td'), ...O.map((o) => { const h = el('th', null, o.ort); h.scope = 'col'; return h; }));
    const tagI = d3.range(D.n).filter((x) => berlinDay(new Date((D.t0 + x * 3600) * 1000)) === berlinDay()), spanne = (o) => { const t = tagI.map((x) => o.t[x]); return Math.min(...t) < 0 ? `${deg0(Math.min(...t))} bis ${deg0(Math.max(...t))}` : `${deg0(Math.min(...t))}–${deg0(Math.max(...t))}`; };
    const pfeilW = (o) => { const a = el('span', 'ow-p'); a.style.transform = `rotate(${o.d[i]}deg)`; a.setAttribute('aria-hidden', 'true'); a.textContent = '↓'; return [a, nf(o.w[i] / 3.6, 1)]; }; /* Daten in km/h, Anzeige wie auf der großen Wetterkarte in m/s (Toms Wunsch, 27.12.2026) */
    const reihen = [['Temperatur', '°C', (o) => nf(o.t[i], 1)], ['Gefühlt', '°C', (o) => nf(o.gef[i], 1)], ['Heute', '°C', spanne], [O.some((o) => /schnee/i.test(wmo(o.code[i])[1])) ? 'Niederschlag' : 'Regen', 'mm', (o) => nf(o.n[i + 1], 1)], ...(O.every((o) => o.nw && o.nw[i + 1] != null) ? [['Regenrisiko', '%', (o) => nf(o.nw[i + 1], 0)]] : []),
      ['Wind', 'm/s', pfeilW], ['Sonne', 'W/m²', (o) => nf(o.r[i], 0)]];
    const tb = el('tbody'); tb.append(kopf, ...reihen.map(([n, u, f]) => { const r = el('tr'), h = el('th', null, n); h.scope = 'row'; h.append(el('small', null, u)); r.append(h, ...O.map((o) => { const z = el('td'); z.append(...[f(o)].flat()); return z; })); return r; })); tab.append(tb);
    /* Karte: Ausschnitt so, dass beide Orte samt Schild Platz haben */
    const B = karte.clientWidth || 150, H = karte.clientHeight || 220, flach = H < 195, proj = d3.geoMercator().fitExtent([[B * .5 - 60, 46], [B * .5 + 60, H - (flach ? 46 : 68)]], { type: 'MultiPoint', coordinates: [[6.255, 51.45], [6.255, 50.78]] });
    const pfad = (l) => 'M' + l.map((q) => proj(q).map((x) => x.toFixed(1))).join('L'), svg = sv('svg', { viewBox: `0 0 ${B} ${H}`, 'aria-hidden': 'true' }, karte), ost = proj([12, 50])[0];
    sv('path', { d: `${pfad(SW_GRENZE[0])}L${ost},${proj([6, 52.183])[1]}L${ost},${proj([6, 50.106])[1]}Z`, class: 'ow-de' }, svg);
    SW_GRENZE.slice(1).forEach((l) => sv('path', { d: pfad(l), class: 'ow-g' }, svg));
    [['NL', 5.93, 51.27], ['DE', 6.5, 51.1]].forEach(([n, lo, la]) => { const [x, y] = proj([lo, la]); if (x > 8 && x < B - 8) sv('text', { x, y, class: 'ow-l' }, svg).textContent = n; });
    O.forEach((o) => { const [x, y] = proj(o.ll), [k, txt] = wmo(o.code[i], o.tag[i]), m = el('div', 'ow-o'), z = el('span', 'ow-oz'); m.style.left = x + 'px'; m.style.top = y + 'px'; m.style.setProperty('--dx', Math.round(Math.max(46 - x, Math.min(0, B - 46 - x))) + 'px'); /* Schilder bleiben im Bild */ z.append(wxIcon(k), el('b', null, deg0(o.t[i]) + '°')); m.append(z, el('span', 'ow-on', o.ort), flach ? '' : el('small', null, txt)); karte.append(m); });
    const au = (x) => hhmm(x), tg = Math.max(0, O[0].auf.findIndex((x) => berlinDay(new Date(x * 1000)) === berlinDay()));
    karte.append(el('p', 'ow-au', `Sonne ${au(O[0].auf[tg])}–${au(O[0].unter[tg])}`));
    svg.after(owWind(karte, B, H, O.map((o) => ({ y: proj(o.ll)[1], v: o.w[i] / 3.6, d: o.d[i] * Math.PI / 180 }))));
    karte.setAttribute('role', 'img'); karte.setAttribute('aria-label', O.map((o) => `${o.ort}: ${wmo(o.code[i], o.tag[i])[1]}, ${deg0(o.t[i])} Grad`).join('; '));
  }

  /* Zeile einer Startkarte: Name, Zusatz, Wert; mit Ziel wird sie zum Knopf */
  function zeile(name, wert, zusatz, cls, los) {
    const z = el(los ? 'button' : 'div', 'st-z'); if (los) { z.type = 'button'; z.addEventListener('click', los); }
    const n = el('span', 'st-zn', name); if (zusatz) n.append(el('small', null, zusatz)); z.append(n, el('b', cls || null, wert)); return z;
  }

  /* ---------------- Laufband ---------------- (laufband.js zeichnet und bewegt, hier entsteht der Inhalt) */
  let band = null;
  function drawBand() {
    if (!band) return;
    const zu = (sel) => () => { const z = $(sel); if (z) window.fahreZu(z.hidden ? z.closest('.sec') : z); };
    const wert = (id, name, ziel, d = 1) => { const r = kRow(id); if (!r) return null; const [v, u, dd] = conv(r); /* ältere Werte mit ihrem Datum zeigen */ const q = /(\d\d)\.(\d\d)\.(\d{4})/.exec(r.quelle || ''), alt = q && Date.now() - Date.parse(`${q[3]}-${q[2]}-${q[1]}T12:00:00Z`) > 3.5 * TAGMS; return { n: name + (alt ? ` (${q[1]}.${q[2]}.)` : ''), w: nf(v, dd ?? d) + ' ' + u, los: zu(ziel) }; };
    const fr = S.freq.rows[S.freq.rows.length - 1], fNeu = fr && Date.now() / 1000 - fr.t < 900;
    /* Börsenpreis der laufenden Viertelstunde, sonst (Daten von gestern) keiner */
    let preis = null; if (S.preis && S.preis.datum === berlinDay()) { const i = nowIdx(S.preis.rows.map((r) => r.zeit)); if (i >= 0) preis = { n: 'Börsenstrom jetzt', w: nf(S.preis.rows[i].preis * (S.ct ? .1 : 1), S.ct ? 2 : 1) + (S.ct ? ' ct/kWh' : ' €/MWh'), los: zu('#c-preis') }; }
    const netz = [fNeu && { n: 'Netzfrequenz', w: ($('#side-f').textContent || nf(fr.hz, 3)) + ' Hz', hz: true, los: zu('.freq') }, preis, wert('ee_heute', 'Ökostrom heute', '#card-sankey'), wert('gas_de', 'Gasspeicher', '#tanks', 2)];
    const markt = [wert('ttf', 'Gaspreis TTF', '[data-tile="ttf"]', 2), wert('brent', 'Ölpreis Brent', '[data-tile="brent"]', 2), wert('co2', 'CO₂-Preis', '[data-tile="co2"]', 2)];
    const ak = (g) => (S.ak ? S.ak.firmen : []).filter((f) => f.gruppe === g && f.haupt).map((f) => { const v = akProz(f.kurs, f.vortag); return { n: f.name, w: akGeld(f.kurs, f), v: akPz(v), cls: akCls(v), los: () => { waehleAktie(f.sym); window.fahreZu($('#card-aktien')); } }; });
    const news = schlagzeilen(8).map((r) => ({ t: r.titel_de || r.titel, q: r.quelle, los: () => zeigMeldung(r) }));
    const N = (i) => ['Nachrichten', news.slice(i, i + 2)];
    band.zeige([['Netz', netz], N(0), ['Aktien', ak('de')], N(2), ['Märkte', markt], N(4), ['Aktien', [...ak('eu'), ...ak('welt')]], N(6)].map(([n, l]) => [n, l.filter(Boolean)]).filter(([, l]) => l.length));
  }

  /* ---------------- Netzkarten: Stromnetz und Wasserstoff-Kernnetz ----------------
     Daten: assets/netz-strom.json (scripts/build_netz.py), assets/netz-gas.json (scripts/build_netz_gas.py) und assets/netz-h2.json
     (scripts/build_netz_h2.py). Sie werden erst geladen, wenn die Karte in die Nähe des Bildes kommt. */
  const NZ_NB = ['DE', 'NL', 'BE', 'LU', 'FR', 'DK', 'SE', 'PL', 'CZ', 'AT', 'CH', 'LI', 'IT'];
  /* wichtigste zuerst: Was einen schon gesetzten Namen überdecken würde, erscheint erst beim Hineinzoomen */
  const NZ_ORTE = [['Kerken', 6.43, 51.45], ['Hamburg', 9.99, 53.55], ['Berlin', 13.4, 52.52], ['Köln', 6.96, 50.94], ['Frankfurt', 8.68, 50.11], ['München', 11.58, 48.14], ['Stuttgart', 9.18, 48.78], ['Leipzig', 12.37, 51.34], ['Hannover', 9.73, 52.37], ['Nürnberg', 11.08, 49.45], ['Bremen', 8.8, 53.08], ['Rostock', 12.1, 54.09], ['Dortmund', 7.47, 51.51], ['Aachen', 6.08, 50.78]];
  const nzP = {}; const nzLoad = (n) => (nzP[n] = nzP[n] || j(`assets/${n}.json`, 30000).catch((e) => { nzP[n] = null; throw e; }));
  const nzNear = (box, f) => { if (box._near) { f(); return; } if (box._nz) return; box._nz = true; const go = () => { box._near = true; f(); };
    if (!('IntersectionObserver' in window)) { go(); return; } const io = new IntersectionObserver((es) => { if (es[es.length - 1].isIntersecting && !document.documentElement.classList.contains('fahrt')) { io.disconnect(); go(); } }, { rootMargin: '900px 0px' }); io.observe(box);
    /* Während eines Themen-Sprungs keine Karte bauen (das ruckelt), danach neu nachsehen */
    addEventListener('fahrt-ende', () => { if (!box._near) { io.unobserve(box); io.observe(box); } }); };

  /* Beim Auffrischen der Live-Daten bleibt die Karte samt Zoom stehen, neu gebaut wird nur bei neuer Breite */
  const nzDa = (box) => { if (box._netz && box._bw === box.clientWidth) return true; box._bw = box.clientWidth; return false; };

  /* Gemeinsame Kartenfläche: Leinwand mit Zoom (Knöpfe, Doppelklick, Zwei-Finger-Geste, Strg + Mausrad), Info am nächsten Linienzug.
     lines: [{c: [Grad·1000, Differenzen …], …}], draw(ctx, k) zeichnet die Linien, pick(line) entscheidet, ob eine Linie gerade sichtbar ist. */
  function netzKarte(box, geo, lines, opt) {
    if (box._netz) box._netz.stop();
    const W = Math.min(660, Math.max(260, box.clientWidth)), H = Math.round(W * 1.22), dpr = Math.min(2, devicePixelRatio || 1), KMAX = 9;
    const de = geo.countries.find((f) => f.id === 'DE');
    const proj = d3.geoConicConformal().parallels([48, 54]).rotate([-10.4, 0]).fitExtent([[W * .05, H * .06], [W * .95, H * .97]], de), gp = d3.geoPath(proj);
    const deP = new Path2D(gp(de)), nbP = new Path2D(geo.countries.filter((f) => NZ_NB.includes(f.id) && f.id !== 'DE').map(gp).join(''));
    lines.forEach((l) => { let x = 0, y = 0; const p = new Float32Array(l.c.length); let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
      for (let i = 0; i < l.c.length; i += 2) { x += l.c[i]; y += l.c[i + 1]; const q = proj([x / 1000, y / 1000]); p[i] = q[0]; p[i + 1] = q[1]; a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); }
      l.p = p; l.bb = [a, b, c, d]; });
    const wrap = el('div', 'nz-map'); wrap.style.aspectRatio = `${W} / ${H}`; wrap.style.maxWidth = W + 'px';
    const cv = el('canvas'); cv.width = W * dpr; cv.height = H * dpr; const lab = el('div', 'nz-labs'); const ctl = el('div', 'nz-zoom'); wrap.append(cv, lab, ctl);
    const t = tip(box); box.replaceChildren(wrap, t); const g = cv.getContext('2d');
    let T = d3.zoomIdentity, raf = 0, hot = null;
    const labs = (opt.orte || NZ_ORTE).map(([n, lo, la, ohne]) => { const q = proj([lo, la]), e = el('span', 'nz-o' + (q[0] > W * .8 ? ' li' : '') + (ohne ? ' op' : ''), n); lab.append(e); return { e, q, t: n }; });
    const paint = () => {
      raf = 0; const k = T.k; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      g.setTransform(dpr * k, 0, 0, dpr * k, dpr * T.x, dpr * T.y); g.lineJoin = g.lineCap = 'round';
      g.fillStyle = WS(.025); g.fill(nbP); g.strokeStyle = WS(.1); g.lineWidth = .7 / k; g.stroke(nbP);
      g.fillStyle = PL(.76); g.fill(deP); g.strokeStyle = WS(.38); g.lineWidth = 1 / k; g.stroke(deP);
      opt.draw(g, k, W, proj);
      if (hot) { const hp = new Path2D(); (hot.grp ? lines.filter((l) => l.grp === hot.grp) : [hot]).forEach((l) => nzTrace(hp, l.p)); g.strokeStyle = WS(.95); g.lineWidth = 3.4 / k; g.stroke(hp); }
      /* Rand läuft weich aus */
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalCompositeOperation = 'destination-in';
      const e = 26; [[0, 0, e, 0], [W, 0, W - e, 0], [0, 0, 0, e], [0, H, 0, H - e]].forEach(([x0, y0, x1, y1]) => { const r = g.createLinearGradient(x0, y0, x1, y1); r.addColorStop(0, 'transparent'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, W, H); });
      g.globalCompositeOperation = 'source-over';
      /* Ortsnamen: wichtigste zuerst, was einen schon gesetzten Namen überdecken würde, bleibt weg */
      const set = []; labs.forEach((o) => { const x = o.q[0] * k + T.x, y = o.q[1] * k + T.y, li = o.q[0] > W * .8, w = o.t.length * 6.8 + 8, a = li ? x - w : x - 3, sc = W / (wrap.clientWidth || W);
        const on = x > 8 && x < W - (li ? 8 : 40) && y > 14 && y < H - 14 && !set.some((r) => a < r[0] + r[2] && a + w * sc > r[0] && Math.abs(y - r[1]) < 17 * sc); if (on) set.push([a, y, w * sc]);
        o.e.style.opacity = on ? 1 : 0; o.e.style.transform = `translate(${(x / W * wrap.clientWidth).toFixed(1)}px,${(y / H * wrap.clientHeight).toFixed(1)}px)`; });
    };
    const redraw = () => { raf = raf || requestAnimationFrame(paint); };
    const sel = d3.select(cv);
    const zoom = d3.zoom().scaleExtent([1, KMAX]).translateExtent([[0, 0], [W, H]]).extent([[0, 0], [W, H]])
      /* Seite bleibt scrollbar: Mausrad nur mit Strg, ein Finger verschiebt erst, wenn hineingezoomt ist */
      .filter((ev) => (ev.type === 'wheel' ? ev.ctrlKey || ev.metaKey : ev.type.startsWith('touch') ? ev.touches.length > 1 || T.k > 1.01 : !ev.button && (ev.type === 'dblclick' || T.k > 1.01)))
      .on('zoom', (ev) => { T = ev.transform; cv.style.cursor = T.k > 1.01 ? 'grab' : ''; cv.style.touchAction = T.k > 1.01 ? 'none' : 'pan-y'; t.style.opacity = 0; upd(); redraw(); });
    const by = (f) => sel.transition().duration(MOTION ? 320 : 0).ease(d3.easeCubicOut).call(zoom.scaleBy, f);
    const mkB = (txt, aria, f) => { const b = el('button', null, txt); b.type = 'button'; b.setAttribute('aria-label', aria); b.addEventListener('click', f); ctl.append(b); return b; };
    const bi = mkB('+', 'Karte vergrößern', () => by(1.8)), bo = mkB('−', 'Karte verkleinern', () => by(1 / 1.8)), br = mkB('⤢', 'Ganze Karte zeigen', () => sel.transition().duration(MOTION ? 420 : 0).ease(d3.easeCubicOut).call(zoom.transform, d3.zoomIdentity));
    const upd = () => { bi.disabled = T.k >= KMAX - .01; bo.disabled = br.disabled = T.k <= 1.01; };
    cv.style.touchAction = 'pan-y'; sel.call(zoom); upd();
    /* nächste Linie zum Zeiger */
    const near = (x, y) => { const r = (W < 420 ? 16 : 10) / T.k; let best = r * r, hit = null;
      lines.forEach((l) => { if (!opt.pick(l)) return; const b = l.bb; if (x < b[0] - r || x > b[2] + r || y < b[1] - r || y > b[3] + r) return; const p = l.p, w = opt.prio ? opt.prio(l) : 1;
        for (let i = 2; i < p.length; i += 2) { const ax = p[i - 2], ay = p[i - 1], dx = p[i] - ax, dy = p[i + 1] - ay, L = dx * dx + dy * dy, q = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0, u = x - ax - q * dx, v = y - ay - q * dy, s = (u * u + v * v) * w; if (s < best) { best = s; hit = l; } } });
      return hit; };
    const point = (ev) => { const r = cv.getBoundingClientRect(), sx = (ev.clientX - r.left) / r.width * W, sy = (ev.clientY - r.top) / r.height * H; const h = near((sx - T.x) / T.k, (sy - T.y) / T.k);
      if (h !== hot) { hot = h; redraw(); } if (h) showTip(box, t, opt.info(h), ev.clientX - box.getBoundingClientRect().left); else t.style.opacity = 0; };
    const off = () => { if (hot) { hot = null; redraw(); } t.style.opacity = 0; };
    cv.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' && !ev.buttons) point(ev); }); cv.addEventListener('click', point); cv.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') off(); }); cv.addEventListener('mouseleave', off);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(redraw) : null; if (ro) ro.observe(wrap);
    paint();
    return (box._netz = { redraw, clear: off, W, H, stop: () => { cancelAnimationFrame(raf); if (ro) ro.disconnect(); } });
  }
  const nzTrace = (path, p) => { path.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) path.lineTo(p[i], p[i + 1]); };

  /* Stromnetz ab 110 kV. Maske je Leitung: 1 Gleichstrom, 2 380 kV, 4 220 kV, 8 110 kV */
  /* Spannung wie im Wärmebild: je höher, desto heißer */
  const NZV = je([
    { b: 8, k: '110', c: '#3fbf6a', w: .75, n: '110 kV', t: 'Hochspannung' },
    { b: 4, k: '220', c: '#ffc23c', w: 1.5, n: '220 kV', t: 'Höchstspannung' },
    { b: 2, k: '380', c: '#ff4638', w: 1.9, n: '380 kV', t: 'Höchstspannung' },
    { b: 1, k: 'hgue', c: '#fff3cf', w: 3, n: 'Gleichstrom', t: 'HGÜ' },
  ]);
  /* Übertragungsnetzbetreiber: Name laut Daten, Hausfarbe. Amprion (#9e007e) und TenneT (#6ea4c3) im selben Farbton heller, damit sie auf Schwarz leuchten */
  const NZB = je({ Amprion: '#e322b9', TenneT: '#45a9e6', '50Hertz': '#f0801a', TransnetBW: '#d9d800' }), NZX = '#9a9aa6';
  const nzB = (o) => { const n = (o || '').split(', ')[0]; return NZB[n] ? n : 'sonst'; };
  S.nzMode = 'alle'; S.nzOp = null;
  function drawNetz() {
    const box = $('#c-netz'); if (!box) return;
    segInit('#nz-seg', 'nzMode', () => box._netz && box._netz.mode());
    nzNear(box, async () => {
      let geo, D; try { [geo, D] = await Promise.all([loadGeo(), nzLoad('netz-strom')]); } catch (e) { box.replaceChildren(el('p', 'err', 'Die Netzkarte lässt sich gerade nicht laden.')); return; }
      if (nzDa(box)) return;
      const lines = D.l.map(([m, o, kab, n, c]) => ({ m, o: D.ops[o], b: nzB(D.ops[o]), kab, n, c }));
      const MASK = { alle: 15, hoch: 7, mittel: 8, betreiber: 7 }; const on = () => MASK[S.nzMode] || 15, byOp = () => S.nzMode === 'betreiber', opOn = (b) => !S.nzOp || S.nzOp === b;
      const paths = {}; let subP = null;
      /* Trägt ein Mast mehrere Ebenen, zählt in der Gesamtansicht die höchste */
      const top = (m, mask) => { const x = m & mask; return x & 1 ? 1 : x & 2 ? 2 : x & 4 ? 4 : x & 8 ? 8 : 0; };
      const build = (mask) => { if (paths[mask]) return paths[mask]; const P = {}; NZV.forEach((v) => { P[v.b] = new Path2D(); }); lines.forEach((l) => { const v = top(l.m, mask); if (v) nzTrace(P[v], l.p); }); return (paths[mask] = P); };
      let opP = null;
      const drawOps = (g, z, fine) => {
        if (!opP) { opP = {}; ['sonst', ...Object.keys(NZB)].forEach((b) => { opP[b] = new Path2D(); }); lines.forEach((l) => { if (l.m & 7) nzTrace(opP[l.b], l.p); }); }
        const w = 1.9 * (.55 + .45 * fine);
        Object.keys(opP).sort((a, b) => opOn(a) - opOn(b)).forEach((b) => { const a = opOn(b); g.strokeStyle = a ? NZB[b] || NZX : NZX;
          if (a && NZB[b]) { g.globalAlpha = .16; g.lineWidth = w * 4 / z; g.stroke(opP[b]); }
          g.globalAlpha = a ? 1 : .3; g.lineWidth = w * (a ? 1 : .6) / z; g.stroke(opP[b]); });
      };
      const K = netzKarte(box, geo, lines, {
        pick: (l) => !!(l.m & on()) && (!byOp() || opOn(l.b)), prio: (l) => (l.m & 7 ? .35 : 1),
        draw: (g, k, W, proj) => {
          const mask = on(), P = build(mask), z = Math.pow(k, .62), fine = Math.min(1, W / 620);
          if (byOp()) drawOps(g, z, fine);
          else NZV.forEach((v) => { if (!(mask & v.b)) return; const w = v.w * (v.b === 8 && mask === 8 ? 1.25 : 1) * (.55 + .45 * fine);
            if (v.b !== 8) { g.strokeStyle = v.c; g.globalAlpha = .16; g.lineWidth = w * 4 / z; g.stroke(P[v.b]); }
            g.globalAlpha = v.b === 8 ? (mask === 8 ? .95 : .62) : 1; g.strokeStyle = v.c; g.lineWidth = w / z; g.stroke(P[v.b]); });
          g.globalAlpha = 1;
          if (mask & 6) { subP = subP || D.s.map(([x, y]) => proj([x / 1000, y / 1000])); const r = (.9 + .5 * fine) * Math.pow(k, .45) / k; g.fillStyle = WS(1); g.beginPath(); subP.forEach(([x, y]) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }); g.fill(); }
        },
        info: (l) => { const lv = NZV.filter((v) => l.m & v.b).reverse(); return [[l.n || (l.kab ? 'Kabel' : 'Freileitung')], ...lv.map((v) => [v.n, v.t, v.c]), ...(l.n && l.kab ? [['Kabel']] : []), ...(l.o ? [[l.o, 'Betreiber', byOp() ? NZB[l.b] || NZX : null, LOGOS.finde(l.o).slice(0, 2)]] : [])]; },
      });
      const bl = $('#nz-betreiber'), rows = [...bl.querySelectorAll('[data-op]')];
      rows.forEach((r) => { const n = r.dataset.op; r.style.setProperty('--c', NZB[n] || NZX); if (!NZB[n]) return; r.querySelector('.km').textContent = `${nf(Math.round(D.uenb[n] / 100) * 100)} km Trassen`;
        const b = r.querySelector('b'); if (!b.dataset.logo && LOGOS.finde(n).length) { b.dataset.logo = n; const id = LOGOS.finde(n)[0], im = new Image(); im.onload = () => b.replaceChildren(LOGOS.el(id)); im.src = LOGOS.src(id); }
        r.querySelector('button').onclick = () => { S.nzOp = S.nzOp === n ? null : n; K.mode(); }; });
      K.mode = () => { K.clear(); K.redraw(); const m = on(); bl.hidden = !byOp(); $('#nz-stufen').hidden = byOp();
        rows.forEach((r) => { r.classList.toggle('off', !opOn(r.dataset.op)); const b = r.querySelector('button'); if (b) b.setAttribute('aria-pressed', S.nzOp === r.dataset.op); });
        $$('#nz-stufen [data-b]').forEach((r) => r.classList.toggle('off', !(+r.dataset.b & m))); };
      K.mode();
    });
  }

  /* Ferngasnetz. Maske je Leitung: 1 H-Gas, 2 L-Gas, 4 Pipeline durch die Nordsee. Daten: assets/netz-gas.json (scripts/build_netz_gas.py) */
  const GZV = je([{ b: 4, c: '#ff2f45', n: 'Nordsee-Pipeline', t: 'aus Norwegen' }, { b: 1, c: '#ff8a3c', n: 'H-Gas', t: 'hoher Brennwert' }, { b: 2, c: '#ffe04a', n: 'L-Gas', t: 'niedriger Brennwert' }]), GZL = '#2fe07c', GZS = '#6fd8d2';
  /* Fernleitungsnetzbetreiber: Farben aus den Logos, dunkle Töne aufgehellt, ähnliche Gelb- und Blautöne auseinandergezogen */
  const GZB = je({ OGE: '#2f7fe0', ONTRAS: '#ffffff', 'Gasunie Deutschland': '#a3a3ad', Thyssengas: '#5b54ff', GASCADE: '#d6124f', 'terranets bw': '#ffb300', bayernets: '#ff7a3a', Nowega: '#6f9cc0', 'NaTran Deutschland': '#ffe95c', Fluxys: '#a9a4f5', 'GTG Nord': '#00a0b8', Ferngas: '#19c3ff' }), GZX = '#6d5f55';
  /* Häfen mit LNG-Terminal ohne eigenen Punkt, dort steht schon das Zeichen für das Terminal */
  const GZ_ORTE = [['Emden', 7.2, 53.37], ['Wilhelmshaven', 8.1, 53.64, 1], ['Brunsbüttel', 9.17, 53.89, 1], ['Mukran', 13.59, 54.48, 1], ['Stade', 9.51, 53.65, 1], ['Lubmin', 13.62, 54.13], ['Waidhaus', 12.5, 49.64]];
  /* Höchster zulässiger Druck in bar: Stufen von unten nach oben, d = [von, bis], negativ = nur ungefähr */
  const GZP = je([[50, '#1fae5c'], [64.9, '#8fd850'], [75.9, '#f3d04a'], [89.9, '#ff9a3c'], [120, '#ff4f3a'], [999, '#ff2f8a']]);
  const gzDruck = (d) => { if (d == null) return null; const v = [].concat(d).map(Math.abs), i = GZP.findIndex(([w]) => Math.max(...v) <= w), z = (x) => nf(x, x % 1 ? 1 : 0); return { s: i + 1, c: GZP[i][1], ca: d < 0, t: (d < 0 ? 'etwa ' : '') + v.map(z).join(' bis ') + ' bar' }; };
  S.gzMode = 'alle'; S.gzOp = null; S.gzP = null;
  /* Kennung des Firmenlogos (assets/logos.js); ohne Logo bleibt der Name stehen */
  const firmenlogo = (n) => (window.LOGOS ? LOGOS.finde(n).slice(0, 1) : null);
  function drawGasNetz() {
    const box = $('#c-gasnetz'); if (!box) return;
    segInit('#gz-seg', 'gzMode', () => box._netz && box._netz.mode());
    nzNear(box, async () => {
      let geo, D; try { [geo, D] = await Promise.all([loadGeo(), nzLoad('netz-gas')]); } catch (e) { box.replaceChildren(el('p', 'err', 'Die Netzkarte lässt sich gerade nicht laden.')); return; }
      if (nzDa(box)) return;
      const key = (o) => (o.startsWith('Fluxys') ? 'Fluxys' : o), ops = D.ops.map((s) => (s ? s.split(', ') : []));
      const lines = D.l.map(([m, o, n, c, d]) => ({ m, n, c, d: gzDruck(d), ops: ops[o], k: ops[o].map(key).filter((x) => GZB[x]), grp: n || undefined }));
      const pts = D.s.map(([x, y, art, n]) => ({ pt: art, n, c: [x, y, 0, 0] }));
      const MASK = { alle: 7, h: 1, l: 2, betreiber: 7, druck: 7 }, on = () => MASK[S.gzMode] || 7, byOp = () => S.gzMode === 'betreiber', opOn = (l) => !S.gzOp || l.k.includes(S.gzOp), byP = () => S.gzMode === 'druck', pOn = (l) => !S.gzP || !!l.d && l.d.s === S.gzP, ptOn = () => S.gzMode === 'alle' || S.gzMode === 'h';
      /* Führt eine Trasse beide Gasarten, zählt in der Gesamtansicht das L-Gas */
      const top = (m) => (m & 4 ? 4 : m & 2 ? 2 : 1); const P = {}, OP = new Map(), DP = new Map(); let ready = false;
      const build = () => { if (ready) return; ready = true; GZV.forEach((v) => { P[v.b] = new Path2D(); P['a' + v.b] = new Path2D(); });
        lines.forEach((l) => { nzTrace(P['a' + top(l.m)], l.p); GZV.forEach((v) => { if (l.m & v.b) nzTrace(P[v.b], l.p); }); const s = l.k.join('|'); if (!OP.has(s)) OP.set(s, { k: l.k, p: new Path2D() }); nzTrace(OP.get(s).p, l.p); const t = l.d ? l.d.s * 2 + !l.d.ca : 0; if (!DP.has(t)) DP.set(t, { d: l.d, p: new Path2D() }); nzTrace(DP.get(t).p, l.p); }); };
      const strich = (g, p, c, w, z) => { g.strokeStyle = c; g.globalAlpha = .16; g.lineWidth = w * 4 / z; g.stroke(p); g.globalAlpha = 1; g.lineWidth = w / z; g.stroke(p); };
      /* Gemeinsame Leitungen: Farben der Betreiber wechseln sich ab */
      const drawOps = (g, z, w) => [...OP.values()].sort((a, b) => opOn(a) - opOn(b) || a.k.length - b.k.length).forEach(({ k, p }) => {
        if (S.gzOp && !k.includes(S.gzOp) || !k.length) { g.strokeStyle = S.gzOp ? NZX : GZX; g.globalAlpha = S.gzOp ? .3 : 1; g.lineWidth = w * (S.gzOp ? .6 : .8) / z; g.stroke(p); g.globalAlpha = 1; return; }
        const f = S.gzOp ? [S.gzOp] : k, d = 7 / z; strich(g, p, GZB[f[0]], w, z); g.lineCap = 'butt';
        for (let i = 1; i < f.length; i += 1) { g.setLineDash([d, d * (f.length - 1)]); g.lineDashOffset = -d * i; g.strokeStyle = GZB[f[i]]; g.stroke(p); } g.setLineDash([]); g.lineDashOffset = 0; g.lineCap = 'round'; });
      /* Hoher Druck liegt oben, ungefähre Werte bleiben blass, ohne Angabe grau */
      const drawP = (g, z, w) => [...DP.entries()].sort((a, b) => pOn(a[1]) - pOn(b[1]) || a[0] - b[0]).forEach(([, { d, p }]) => {
        if (d && !d.ca && pOn({ d })) return strich(g, p, d.c, w, z);
        const an = pOn({ d }); g.strokeStyle = d && an ? d.c : GZX; g.globalAlpha = an ? (d ? .5 : 1) : .3; g.lineWidth = w * (d && an ? .9 : an ? .8 : .6) / z; g.stroke(p); g.globalAlpha = 1; });
      const K = netzKarte(box, geo, [...lines, ...pts], {
        orte: [...GZ_ORTE, ...NZ_ORTE.filter(([n]) => n !== 'Rostock')], prio: (l) => (l.pt ? .2 : 1), pick: (l) => (l.pt ? ptOn() || l.pt === 2 : !!(l.m & on()) && (!byOp() || opOn(l)) && (!byP() || pOn(l))),
        draw: (g, k, W) => {
          build(); const z = Math.pow(k, .62), f = .55 + .45 * Math.min(1, W / 620), w = 1.7 * f;
          if (byOp()) drawOps(g, z, w); else if (byP()) drawP(g, z, w); else GZV.forEach((v) => { if (on() & v.b) strich(g, P[(on() === 7 ? 'a' : '') + v.b], v.c, w, z); });
          const r = 2.7 * f * Math.pow(k, .4) / k; g.strokeStyle = PL(.9); g.lineWidth = 1.2 * f * Math.pow(k, .4) / k;
          pts.forEach((q) => { if (!ptOn() && q.pt !== 2) return; const [x, y] = q.p; g.beginPath(); if (q.pt === 2) { g.fillStyle = byOp() || byP() ? WS(1) : FB(GZL); g.arc(x, y, r * (ptOn() ? 1.45 : 1), 0, 7); } else { g.fillStyle = FB(GZS); g.rect(x - r, y - r, 2 * r, 2 * r); } g.fill(); g.stroke(); });
        },
        info: (l) => (l.pt ? [[l.n], [l.pt === 2 ? 'LNG-Terminal' : 'Gasspeicher', '', l.pt === 2 ? (byOp() || byP() ? WS(1) : FB(GZL)) : FB(GZS)]]
          : [[l.n || 'Ferngasleitung'], ...(l.d ? [[l.d.t, l.m === 4 ? 'an der Küste' : 'höchstens zulässig', byP() ? l.d.c : null]] : byP() ? [['Druck nicht bekannt']] : []), ...GZV.filter((v) => l.m & v.b).map((v) => [v.n, v.t, byP() ? null : v.c]), ...l.ops.map((o) => [o, 'Betreiber', byOp() ? GZB[key(o)] || GZX : null, firmenlogo(o)])]),
      });
      const bl = $('#gz-betreiber'), rows = [...bl.querySelectorAll('[data-op]')];
      rows.forEach((r) => { const n = r.dataset.op; r.style.setProperty('--c', GZB[n] || GZX); const b = r.querySelector('button'); if (!b) return; b.onclick = () => { S.gzOp = S.gzOp === n ? null : n; K.mode(); };
        /* Logo statt des Namens, die Farbe der Leitungen zeigt der Strich am Rand; Bildzeichen mit zu kleiner Schrift behalten den Namen daneben */
        const [id] = firmenlogo(n) || [], t = b.querySelector('b'); if (!id || t.querySelector('.lg')) return;
        const im = new Image(); im.onload = () => { const z = LOGOS.zeichen(id), lg = LOGOS.el(id, z); if (!z) lg.setAttribute('aria-label', n); t.replaceChildren(lg, ...(z ? [n] : [])); }; im.src = LOGOS.src(id); });
      const dl = $('#gz-druck'), dr = [...dl.querySelectorAll('[data-p]')];
      dr.forEach((r) => { const n = +r.dataset.p; r.querySelector('button').onclick = () => { S.gzP = S.gzP === n ? null : n; K.mode(); }; });
      K.mode = () => { K.clear(); K.redraw(); bl.hidden = !byOp(); dl.hidden = !byP(); $('#gz-stufen').hidden = byOp() || byP();
        dr.forEach((r) => { const n = +r.dataset.p; r.classList.toggle('off', !!S.gzP && S.gzP !== n); r.querySelector('button').setAttribute('aria-pressed', S.gzP === n); });
        rows.forEach((r) => { r.classList.toggle('off', !!S.gzOp && S.gzOp !== r.dataset.op); const b = r.querySelector('button'); if (b) b.setAttribute('aria-pressed', S.gzOp === r.dataset.op); });
        $$('#gz-stufen [data-b]').forEach((r) => { const b = +r.dataset.b; r.classList.toggle('off', b ? !(b & on()) : !ptOn()); }); };
      K.mode();
    });
  }

  /* Wasserstoff-Kernnetz: geplante Inbetriebnahme je Leitung laut Genehmigung */
  const H2N = je([['#ffc23c', 'Umgestellte Erdgasleitung'], ['#ff6a3c', 'Neubau']]), H2B = '#3ddc74';
  S.h2Jahr = 2032;
  function drawH2Netz() {
    const box = $('#c-h2netz'); if (!box) return;
    nzNear(box, async () => {
      let geo, D; try { [geo, D] = await Promise.all([loadGeo(), nzLoad('netz-h2')]); } catch (e) { box.replaceChildren(el('p', 'err', 'Die Netzkarte lässt sich gerade nicht laden.')); return; }
      if (nzDa(box)) return;
      const M = D.m.map(([art, jahr, firma, n, km, ein]) => ({ art, jahr, firma, n, km, ein })), lines = D.l.map(([i, c]) => ({ ...M[i], c, grp: M[i] })); const Y0 = 2025, Y1 = 2032;
      const da = (l, y) => l.jahr <= y;
      const K = netzKarte(box, geo, lines, {
        orte: D.o.map(([x, y, n]) => [n, x / 1000, y / 1000]), pick: () => true, prio: (l) => (da(l, S.h2Jahr) ? .6 : 1),
        draw: (g, k, W) => {
          const z = Math.pow(k, .62), f = .6 + .4 * Math.min(1, W / 620), y = S.h2Jahr; const P = { plan: new Path2D(), 0: new Path2D(), 1: new Path2D(), ein: new Path2D() };
          lines.forEach((l) => nzTrace(!da(l, y) ? P.plan : l.ein ? P.ein : P[l.art], l.p));
          g.strokeStyle = WS(.3); g.lineWidth = 1.1 * f / z; g.setLineDash([3 / z, 4 / z]); g.stroke(P.plan); g.setLineDash([]);
          [[P[0], H2N[0][0]], [P[1], H2N[1][0]], [P.ein, FB(H2B)]].forEach(([p, c]) => { g.strokeStyle = c; g.globalAlpha = .17; g.lineWidth = 8.5 * f / z; g.stroke(p); g.globalAlpha = 1; g.lineWidth = 2.5 * f / z; g.stroke(p); });
        },
        info: (l) => [[l.n], [l.ein ? 'in Betrieb' : 'geplant bis Ende ' + l.jahr, '', l.ein ? FB(H2B) : H2N[l.art][0]], [H2N[l.art][1]], ...(l.km ? [[nf(l.km, l.km < 10 ? 1 : 0) + ' km']] : []), ...(l.firma ? [[l.firma, 'Betreiber', null, LOGOS.finde(l.firma).slice(0, 3)]] : [])],
      });
      /* Ausbau je Jahr als Balken, zugleich Auswahl des Jahres */
      const jahre = d3.range(Y0, Y1 + 1), sum = (y, a) => d3.sum(M, (l) => (da(l, y) && (a == null || l.art === a) ? l.km : 0)), tot = sum(Y1); const list = $('#h2n-jahre'), rg = $('#h2n-t'), pb = $('#h2n-play'); let timer = 0;
      const set = (y) => {
        S.h2Jahr = Math.max(Y0, Math.min(Y1, y)); K.clear(); K.redraw(); const v = sum(S.h2Jahr);
        if (rg) { rg.value = S.h2Jahr; rg.style.setProperty('--p', (S.h2Jahr - Y0) / (Y1 - Y0) * 100 + '%'); rg.setAttribute('aria-valuetext', 'Ende ' + S.h2Jahr); }
        const tg = $('#h2n-tag'); if (tg) tg.textContent = 'Plan bis Ende ' + S.h2Jahr;
        const lb = $('#h2n-bis'); if (lb) lb.textContent = 'Fertig bis Ende ' + S.h2Jahr;
        const b = $('#h2n-km'); if (b) b.replaceChildren(nf(Math.round(v / 10) * 10, 0) + ' km ', el('em', null, nf(v / tot * 100, 0) + ' %'));
        if (list) [...list.children].forEach((r) => r.classList.toggle('on', +r.dataset.y === S.h2Jahr));
      };
      const play = (on) => { clearInterval(timer); timer = 0; if (pb) { pb.replaceChildren(wxIcon(on ? 'pause' : 'start')); pb.setAttribute('aria-label', on ? 'Anhalten' : 'Ausbau abspielen'); }
        if (on) { if (S.h2Jahr >= Y1) set(Y0); timer = setInterval(() => { if (!cvOn()) { play(false); return; } if (S.h2Jahr >= Y1) play(false); else set(S.h2Jahr + 1); }, 1100); } };
      const cvOn = () => box._netz === K && box.isConnected;
      if (list) list.replaceChildren(...jahre.map((y) => { const li = el('li'); li.dataset.y = y; const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', `Ende ${y}: ${nf(sum(y), 0)} Kilometer`);
        const bar = el('span', 'h2n-bar'); [0, 1].forEach((a) => { const i = el('i'); i.style.width = sum(y, a) / tot * 100 + '%'; i.style.background = H2N[a][0]; bar.append(i); });
        b.append(el('span', 'y', y), bar, el('span', 'v', nf(Math.round(sum(y) / 10) * 10, 0) + ' km')); b.addEventListener('click', () => { play(false); set(y); }); li.append(b); return li; }));
      if (rg) rg.oninput = () => { play(false); set(+rg.value); }; if (pb) pb.onclick = () => play(!timer);
      legendSet('#h2n-legend', [[FB(H2B), 'in Betrieb'], [H2N[0][0], 'umgestellte Erdgasleitung'], [H2N[1][0], 'Neubau'], [WS(.35), 'kommt später']]);
      play(false); set(S.h2Jahr);
    });
    const H = S.zk && S.zk.h2, e = $('#h2n-ein'); if (H && e) e.replaceChildren(nf(H.netz_km, 0) + ' km ', el('em', null, nf(H.netz_km / H.netz_ziel_km * 100, 0) + ' %'));
  }

  /* Stand und nächstes Update je Karte. Automatische Daten: Zeitpunkt des letzten Datenlaufs.
     Von Hand gepflegte Jahreswerte: Erscheinungstermin der nächsten Ausgabe der Quelle (voraussichtlich). */
  const fD = (iso) => { try { return new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso)); } catch (e) { return iso; } };
  const autoT = () => (S.meta && S.meta.updated ? fmtDT.format(new Date(S.meta.updated)) + ' Uhr' : '');
  const UPD = {
    live15: () => [S.mix && S.mix.ende ? fmtDT.format(new Date(S.mix.ende * 1000)) + ' Uhr' : autoT(), 'alle 15 Minuten'], /* letzter Messwert, nicht der letzte Datenlauf */
    std: () => [autoT(), 'stündlich automatisch'],
    kw: () => [autoT(), 'Leistung stündlich, Kraftwerksliste monatlich (Marktstammdatenregister)'],
    freq: () => [null, S.freq.quelle === 'nfm' ? 'live, alle 3 Sekunden' : 'live, jede Sekunde'],
    wx: () => [S.wx ? fmtDT.format(new Date(S.wx.stand)) + ' Uhr' : '', 'alle 3 Stunden (Wettermodell, keine Messwerte)'],
    fst: () => ['Regelwerk der Netzbetreiber, Bericht 2023', 'nur bei neuen Regeln'],
    da: () => [S.preis && S.preis.datum && S.preis.datum !== berlinDay() ? tagMonat(S.preis.datum) : autoT(), 'stündlich, Preise für morgen ab etwa 13 Uhr'],
    bdew_ev: () => ['BDEW, Jahr 2025 (vorläufig)', 'voraussichtlich Anfang 2027 mit den Zahlen für 2026'],
    ageb_eev: () => ['AG Energiebilanzen 04/2026, Jahr 2024', 'voraussichtlich Frühjahr 2027 (Jahr 2025)'],
    ageb_anw: () => ['Anwendungsbilanz 2024', 'voraussichtlich Herbst 2027 (Jahr 2025)'],
    heiz: () => ['BDEW 06/2026', 'voraussichtlich Sommer 2027'],
    pev: () => ['Jahr 2025, vorläufig', 'voraussichtlich Anfang 2027 mit den Zahlen für 2026'],
    spa: () => ['BDEW-Strompreisanalyse 10/2026', 'voraussichtlich Anfang 2027'],
    gasimp: () => ['Bundesnetzagentur, Jahr 2025', 'voraussichtlich Januar 2027 (Jahr 2026)'],
    thg: () => ['UBA März 2026, Jahr 2025', 'voraussichtlich März 2027 (Jahr 2026)'],
    bdew_ee: () => ['BDEW/ZSW 09.12.2026, vorläufig', 'endgültige Zahlen voraussichtlich März 2027 (UBA)'],
    uba_ee: () => ['UBA, Jahr 2025; 2026 vorläufig', 'voraussichtlich März 2027'],
    agsi: () => [(kRow('gas_de') && kRow('gas_de').quelle || '').replace(/^.*Gastag /, 'Gastag '), 'täglich automatisch (neuer Gastag meist am Folgetag)'],
    aktien: () => [S.ak ? fmtDT.format(new Date(Math.max(...S.ak.firmen.map((f) => f.zeit)) * 1000)) + ' Uhr' : '', S.akL ? 'alle 2 Minuten während der Handelszeit, etwa 15 Minuten verzögert' : 'mit jedem Datenlauf, etwa 15 Minuten verzögert'],
    ntp: () => [autoT(), 'stündlich (Intraday-Index mit etwa einem Tag Verzug)'],
    mw: () => [autoT(), 'monatlich, Anfang des Folgemonats'],
    oil: () => [S.ks && S.ks.stand ? 'Preise vom ' + fD(S.ks.stand) : '', 'wöchentlich (EU Weekly Oil Bulletin)'],
    h2: () => [S.zk && S.zk.h2 ? 'Stand ' + S.zk.h2.stand + ', ' + S.zk.h2.quelle : '', 'vierteljährlich mit dem nächsten Wasserstoffmonitor'],
    h2c: () => [autoT(), 'stündlich (Strom-, Gas- und CO₂-Preise)'],
    netz: () => ['OpenStreetMap, 12/2026', 'etwa einmal im Jahr (Leitungen ändern sich langsam)'],
    gasnetz: () => ['Netzentwicklungsplan 2025 (Netz von 09/2025), OpenStreetMap 12/2026', 'mit dem nächsten Netzentwicklungsplan'],
    h2netz: () => ['Genehmigung vom 22.10.2024, in Betrieb laut Netzbetreibern 10/2026', 'mit dem Netzentwicklungsplan Gas und Wasserstoff'],
    modi: () => ['Busse und Bahn 2025, Lkw 01.10.2025', 'voraussichtlich März 2027 (Bahn-Bericht, KBA)'],
    kba_neu: () => [S.zk && S.zk.emob ? S.zk.emob.monat : '', 'monatlich, Anfang des Folgemonats (KBA)'],
    kba_best: () => [S.zk && S.zk.emob ? S.zk.emob.bestand_stand : '', 'vierteljährlich, nächster Stichtag 01.01.2027'],
    km100: () => [autoT(), 'mit jedem neuen Sprit- und Strompreis'],
    lade: () => [S.zk && S.zk.emob ? S.zk.emob.lade_stand : '', 'monatlich (Ladesäulenregister)'],
    gruen: () => ['Studie 11/2026, Strommix 2025, Netz live', 'Netzanteil stündlich, Rest bei neuen Studien'],
    ember: () => ['Ember Global Electricity Review 2026', 'voraussichtlich April 2027'],
    w_prim: () => { const r = S.wd.primaer.welt; return ['Daten bis ' + r[r.length - 1][0], 'automatisch, sobald neue Jahreswerte erscheinen (meist im Sommer)']; },
    w_strom: () => { const r = S.wd.strom; return ['Daten bis ' + r[r.length - 1][0], 'automatisch, sobald neue Jahreswerte erscheinen (meist im Frühjahr)']; },
    w_zubau: () => { const r = S.wd.zubau.solar.jahre; return ['Daten bis ' + r[r.length - 1], 'automatisch, sobald neue Jahreswerte erscheinen (meist im Sommer)']; },
    w_co2: () => ['Daten bis ' + S.wd.co2.jahr, 'automatisch, sobald neue Jahreswerte erscheinen (meist im November)'],
    w_kosten: () => ['IRENA 07/2026, Jahr ' + S.ab.kosten.jahr, 'voraussichtlich ' + S.ab.kosten.naechste],
    w_speicher: () => [S.ab.speicher.stand, 'wenn neue Zahlen von Battery Charts vorliegen'],
    w_rz: () => ['IEA 2026, Bitkom 11/2026', 'voraussichtlich Herbst 2027'],
    w_woche: () => [S.wo.geprueft ? fD(S.wo.geprueft + 'T12:00:00Z') : '', 'täglich geprüft, neue Woche sobald vollständig'],
    w_last: () => ['Jahr ' + S.ab.auslastung.jahr, 'voraussichtlich Frühjahr 2027 (Jahr 2026)'],
    recht: () => ['20.12.2026', 'bei neuen Beschlüssen'],
    wea: () => ['Herstellerunterlagen 2019–2024', 'bei neuen Anlagentypen'],
    fakt: () => [null, 'neue Jahreswerte voraussichtlich Frühjahr 2027'],
    'tile:std': () => [null, 'stündlich automatisch'],
    'tile:boerse': () => [null, 'stündlich automatisch'],
    'tile:ttf': () => [null, 'stündlich automatisch'],
    'tile:brent': () => [null, 'stündlich automatisch'],
    'tile:co2': () => [null, 'automatisch, sobald neu gemeldet'],
    'tile:ee_jahr': () => [null, 'endgültig voraussichtlich März 2027'],
    'tile:strom_hh': () => [null, 'voraussichtlich Frühjahr 2027 (2. Halbjahr 2026)'],
    'tile:gas_hh': () => [null, 'voraussichtlich Frühjahr 2027 (2. Halbjahr 2026)'],
  };

  /* Quellen: ein Register für alle Karten (Name, Link, Lizenz, Logo aus logos.js). Behördenlogos mit Bundesadler bewusst nicht, er ist als Hoheitszeichen geschützt. Jede Karte zeigt ihre Quellen verlinkt in der Stand-Zeile. */
  const QS = {
    ec: ['Energy-Charts (Fraunhofer ISE)', 'https://www.energy-charts.info/', 'CC BY 4.0', 'fraunhofer'],
    nfm: ['netzfrequenzmessung.de (Ersatz für die Netzfrequenz)', 'https://www.netzfrequenzmessung.de/', 'private Nutzung'],
    smard: ['SMARD (Bundesnetzagentur)', 'https://www.smard.de/', 'CC BY 4.0', 'smard'],
    dwd: ['Deutscher Wetterdienst (Modell ICON)', 'https://www.dwd.de/', 'CC BY 4.0', 'dwd'],
    om: ['Open-Meteo', 'https://open-meteo.com/', 'CC BY 4.0', 'openmeteo'],
    mastr: ['Marktstammdatenregister (BNetzA)', 'https://www.marktstammdatenregister.de/', 'DL-DE/BY-2-0'],
    wl: ['Deutsche Wortliste (enz/german-wordlist, Tanglet)', 'https://github.com/enz/german-wordlist', 'Wortliste für Wortspiele', 'github'],
    opsd: ['Open Power System Data', 'https://open-power-system-data.org/', 'offene Daten, Namensnennung', 'opsd'],
    entsoe: ['ENTSO-E Transparency Platform', 'https://transparency.entsoe.eu/', 'Nutzungsbedingungen ENTSO-E', 'entsoe'],
    fnn: ['VDE FNN / Übertragungsnetzbetreiber', 'https://www.vde.com/de/fnn', 'zitiert', 'vde'],
    ntp: ['Netztransparenz.de (Übertragungsnetzbetreiber)', 'https://www.netztransparenz.de/', 'Nutzungsbedingungen Netztransparenz', 'netztransparenz'],
    agsi: ['GIE AGSI+', 'https://agsi.gie.eu/', 'Namensnennung GIE', 'agsi'],
    bnetza: ['Bundesnetzagentur', 'https://www.bundesnetzagentur.de/', 'zitiert'],
    osm: ['OpenStreetMap-Mitwirkende', 'https://www.openstreetmap.org/copyright', 'ODbL 1.0', 'osm'],
    fnb: ['FNB Gas (Wasserstoff-Kernnetz)', 'https://fnb-gas.de/wasserstofftransport/wasserstoff-kernnetz/', 'zitiert', 'fnb'],
    fnbg: ['FNB Gas (Netzentwicklungsplan 2025, Infoblatt 04/2026)', 'https://fnb-gas.de/netzentwicklungsplaene/', 'zitiert', 'fnb'],
    gascade: ['GASCADE', 'https://www.gascade.de/ueber-uns/unsere-infrastruktur', 'zitiert', 'gascade'],
    europipe: ['Wikipedia (Europipe)', 'https://de.wikipedia.org/wiki/Europipe_(Pipeline)', 'CC BY-SA 4.0', 'wikipedia'],
    enbw: ['EnBW', 'https://www.enbw.com/unternehmen/themen/netze/gasnetz.html', 'zitiert', 'enbw'],
    regionetz: ['Regionetz', 'https://www.regionetz.de/fileadmin/regionetz/content/Dokumente/TAB/Regionetz_TAB-Gas2021_final.pdf', 'zitiert', 'regionetz'],
    lkd: ['DIW Berlin (LKD-EU)', 'https://zenodo.org/record/1044463', 'CC BY 4.0', 'diw'],
    bdew: ['BDEW', 'https://www.bdew.de/service/daten-und-grafiken/', 'zitiert', 'bdew'],
    ageb: ['AG Energiebilanzen', 'https://ag-energiebilanzen.de/', 'zitiert', 'ageb'],
    uba: ['Umweltbundesamt / AGEE-Stat', 'https://www.umweltbundesamt.de/themen/klima-energie/erneuerbare-energien/erneuerbare-energien-in-zahlen', 'zitiert', 'uba'],
    destatis: ['Destatis', 'https://www.destatis.de/', 'DL-DE/BY-2-0'],
    oil: ['EU-Kommission, Weekly Oil Bulletin', 'https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en', 'CC BY 4.0', 'ec'],
    ice: ['ICE-Futures (über Yahoo Finance)', 'https://finance.yahoo.com/', 'zitiert', 'ice'],
    yahoo: ['Yahoo Finance (Kurse der Heimatbörsen)', 'https://finance.yahoo.com/', 'zitiert'],
    dboerse: ['Deutsche Börse (Verzeichnis der handelbaren Aktien)', 'https://www.cashmarket.deutsche-boerse.com/cash-en/trading/Tradable-Instruments-Xetra/Downloads', 'zitiert'],
    co2: ['ICE EUA-Future (über GMK Center)', 'https://gmk.center/', 'zitiert', 'gmk'],
    kba: ['Kraftfahrt-Bundesamt', 'https://www.kba.de/', 'zitiert'],
    db: ['Deutsche Bahn', 'https://ir.deutschebahn.com/', 'zitiert', 'db'],
    isi: ['Fraunhofer ISI / Transport & Environment', 'https://www.transportenvironment.org/', 'zitiert', 'fraunhofer'],
    eu: ['EUR-Lex (Amtsblatt der EU)', 'https://eur-lex.europa.eu/', 'amtliches Werk', 'eu'],
    breg: ['Bundesregierung', 'https://www.bundesregierung.de/', 'zitiert'],
    iea: ['IEA', 'https://www.iea.org/', 'zitiert', 'iea'],
    ember: ['Ember', 'https://ember-energy.org/', 'CC BY 4.0', 'ember'],
    nordex: ['Nordex, Genehmigungsunterlagen N163/5.X (Technische Beschreibung, Abmessungen, Fundament, Kennzeichnung)', 'https://www.uvp-verbund.de/documents-ige-ng/igc_st/9412BB32-65BE-451E-92C8-C6D6476DDE02/2.2_Technische_Beschreibung_N163.pdf', 'Herstellerangaben, öffentlich ausgelegt', 'nordex'],
    three: ['three.js (3D-Darstellung)', 'https://threejs.org/', 'MIT-Lizenz', 'three'],
    bc: ['Battery Charts (RWTH Aachen)', 'https://battery-charts.de/', 'CC BY 4.0', 'rwth'],
    owid: ['Our World in Data (Energie)', 'https://github.com/owid/energy-data', 'CC BY 4.0'],
    owidc: ['Our World in Data (CO₂, Global Carbon Project)', 'https://github.com/owid/co2-data', 'CC BY 4.0'],
    irena: ['IRENA', 'https://www.irena.org/Data', 'Nutzung mit Quellenangabe'],
    bitkom: ['Bitkom', 'https://www.bitkom.org/Presse/Presseinformation/KI-Boom-treibt-Rechenzentren-in-Deutschland', 'zitiert'],
    ise: ['Fraunhofer ISE (Jahreszahlen 2025)', 'https://www.ise.fraunhofer.de/', 'zitiert', 'fraunhofer'],
    nea: ['Nationale Energiebehörde Chinas (über Jiemian)', 'https://en.jiemian.com/article/13951849.html', 'zitiert'],
    dpa: ['dpa', 'https://www.dpa.com/', 'zitiert', 'dpa'],
    bgbl: ['Bundesgesetzblatt', 'https://www.recht.bund.de/', 'amtliches Werk'],
    brat: ['Bundesrat', 'https://www.bundesrat.de/', 'zitiert'],
    bmwe: ['Bundeswirtschaftsministerium', 'https://www.bundeswirtschaftsministerium.de/', 'zitiert'],
    dehst: ['Deutsche Emissionshandelsstelle (UBA)', 'https://www.dehst.de/', 'zitiert', 'dehst'],
    rat: ['Rat der EU', 'https://www.consilium.europa.eu/de/', 'zitiert'],
    ep: ['Europäisches Parlament', 'https://www.europarl.europa.eu/', 'zitiert'],
    unfccc: ['UNFCCC (UN-Klimasekretariat)', 'https://unfccc.int/', 'zitiert'],
  };
  /* Gesetzes-Karten: offizielle Stellen je Karte */
  const LAWQ = [[/Gebäude/, ['bgbl', 'breg']], [/EEG/, ['brat', 'bgbl']], [/Netzpaket/, ['brat', 'bnetza']], [/Gaskraftwerke/, ['bmwe', 'bgbl']], [/Entlastungen/, ['breg']],
    [/CO₂-Preis/, ['dehst', 'eu']], [/2040/, ['rat', 'ep']], [/russischem/, ['rat', 'ep']], [/Kyoto|Pariser|Weltklima/, ['unfccc']], [/G7/, ['breg']]];
  function drawLawSrc() {
    $$('article.law').forEach((card) => {
      const h = (card.querySelector('h3') || {}).textContent || ''; const m = LAWQ.find(([rx]) => rx.test(h)); if (!m) return;
      let p = card.querySelector(':scope > .stamp'); if (!p) { p = el('p', 'stamp'); card.append(p); }
      p.replaceChildren(srcSpan(m[1]));
    });
  }
  const SRCK = {
    live15: ['smard', 'ec'], std: ['ec'], kw: ['mastr', 'opsd', 'ec'], freq: ['ec'], wx: ['dwd', 'om'], fst: ['fnn', 'entsoe'], da: ['smard', 'ec'],
    bdew_ev: ['bdew'], ageb_eev: ['ageb'], ageb_anw: ['ageb'], heiz: ['bdew'], pev: ['ageb', 'bdew'], spa: ['bdew', 'bmwe'], gasimp: ['bnetza'],
    thg: ['uba'], bdew_ee: ['bdew'], uba_ee: ['uba'], agsi: ['agsi'], ntp: ['ntp'], mw: ['ntp'], oil: ['oil'], aktien: ['yahoo', 'dboerse'],
    netz: ['osm', 'bnetza'], gasnetz: ['osm', 'fnbg', 'lkd', 'gascade', 'bnetza', 'enbw', 'regionetz', 'europipe'], h2netz: ['bnetza', 'fnb', 'bdew'], h2: ['bdew', 'breg'], h2c: ['ec', 'ice', 'co2', 'iea'], modi: ['kba', 'db', 'breg', 'eu'], kba_neu: ['kba'], kba_best: ['kba'],
    km100: ['oil', 'bdew', 'bnetza'], lade: ['bnetza'], gruen: ['isi', 'uba', 'db', 'ec'], ember: ['ember'], w_prim: ['owid'], w_strom: ['ember', 'owid'], w_zubau: ['irena', 'owid'], w_co2: ['owidc'], w_kosten: ['irena'], w_speicher: ['bc'], w_rz: ['iea', 'bitkom', 'bdew'], w_woche: ['smard'], w_last: ['bnetza', 'ise', 'nea'], recht: ['bgbl', 'breg', 'rat', 'unfccc'], wea: ['nordex'], 'tile:std': ['ec'],
  };
  /* Karten mit gemeinsamem Schlüssel, aber anderer Quelle: nach Überschrift */
  /* Überschrift, Quellen, Zeitpunkt der Daten (kann bei einer Störung älter sein als der letzte Datenlauf) */
  const srchOf = (card) => { const h = card.classList.contains('heat-card') ? 'Heatmap' : (card.querySelector('h3') || {}).textContent || ''; return SRCH.find(([rx]) => rx.test(h)); };
  const SRCH = [
    [/grenze/i, () => [...idsOf(S.gf && S.gf.quelle), 'entsoe'], () => S.gf && S.gf.datum && new Date((dayStartBerlin(S.gf.datum) + +S.gf.stand.slice(0, 2) * 3600 + +S.gf.stand.slice(3) * 60) * 1000)],
    [/Strommix im Vergleich/, () => idsOf(S.vgl && S.vgl.quelle), () => S.vgl && S.vgl.stand],
    [/Tag für Tag/, () => idsOf(S.ee30Q), () => S.ee30S],
    [/Day-Ahead und Intraday/, () => ['ntp', ...idsOf(S.hp && S.hp.quelle)]],
    [/^Heatmap$/, () => idsOf(`${(S.hp && S.hp.quelle) || ''} ${(S.he && S.he.quelle) || ''}`), () => S.he && S.he.stand],
  ];
  /* Kacheln: Quelle steht im Datensatz, hier nur dem Register zuordnen */
  const SRCX = [[/energy-charts/i, 'ec'], [/smard/i, 'smard'], [/agsi/i, 'agsi'], [/yahoo/i, 'ice'], [/gmk/i, 'co2'], [/destatis/i, 'destatis'], [/bdew|zsw/i, 'bdew'], [/ember/i, 'ember'], [/uba|umweltbundesamt/i, 'uba'],
    [/battery-charts/i, 'bc'], [/bundesnetzagentur/i, 'bnetza'], [/bundesregierung/i, 'breg'], [/dpa/i, 'dpa']];
  const idsOf = (q) => { const ids = SRCX.filter(([rx]) => rx.test(q || '')).map(([, id]) => id); return ids.includes('smard') ? ids.filter((id) => id !== 'bnetza') : ids; }; /* SMARD gehört zur Bundesnetzagentur */
  function srcIds(card) {
    const k = card.dataset.upd;
    const f = card.dataset.fakt ? ((S.vb && S.vb.fakten) || []).find((x) => x.id === card.dataset.fakt) : card.dataset.zfakt ? ((S.zk && S.zk.h2 && S.zk.h2.fakten) || []).find((x) => x.id === card.dataset.zfakt) : null;
    if (f) return idsOf(f.quelle);
    if (k === 'freq') return [S.freq.quelle];
    if (SRCK[k]) { const m = srchOf(card); const ids = m ? m[1]() : []; return ids.length ? ids : SRCK[k]; }
    if (k.startsWith('tile:')) { const r = kRow(k.slice(5)); return idsOf(r && r.quelle); }
    return [];
  }
  function srcSpan(ids) {
    const sp = el('span', 'src-l'); sp.append(ids.length > 1 ? 'Quellen: ' : 'Quelle: ');
    ids.forEach((id, i) => { const q = QS[id]; if (!q) return; if (i) sp.append(', '); const a = el('a', null, q[0]); a.href = q[1]; a.target = '_blank'; a.rel = 'noopener'; sp.append(a); });
    return sp;
  }
  function drawQuellen() {
    const ul = $('#quellen-liste'); if (!ul) return; ul.replaceChildren();
    /* mit Logo zuerst, danach die übrigen: so entstehen keine Löcher in der Logospalte */
    const q = Object.values(QS); [...q.filter((x) => x[3]), ...q.filter((x) => !x[3])].forEach(([n, u, lz, lg]) => {
      const li = el('li', lg ? null : 'ohne'); if (lg) { const f = el('span', 'ql'); f.append(LOGOS.el(lg, true)); li.append(f); }
      const a = el('a', null, n); a.href = u; a.target = '_blank'; a.rel = 'noopener'; li.append(a, el('span', 't', lz)); ul.append(li);
    });
  }
  function drawStamps() {
    $$('[data-upd]').forEach((card) => {
      const f = UPD[card.dataset.upd]; if (!f) return; let st, nx; try { [st, nx] = f(); } catch (e) { return; }
      const mm = SRCK[card.dataset.upd] && srchOf(card), am = mm && mm[2] && mm[2](); if (am) st = fmtDT.format(new Date(am)) + ' Uhr';
      let p = card.querySelector(':scope > .stamp'); if (!p) p = el('p', 'stamp');
      p.replaceChildren(); if (st) p.append(el('span', null, 'Stand ' + st.replace(/^Stand /, '')));
      if (nx) p.append(el('span', null, 'Update: ' + nx));
      const ids = srcIds(card); if (ids.length) p.append(srcSpan(ids));
      /* doppelte Quellenzeilen in der Karte entfernen, die Stand-Zeile nennt sie verlinkt */
      card.querySelectorAll('.note').forEach((n) => { if (n.dataset.keep != null) return; const t = n.textContent; if (/^\s*Quellen?:/.test(t)) n.remove(); else if (/Quellen?:/.test(t) && !n.children.length) n.textContent = t.replace(/\s*Quellen?:[\s\S]*$/, '').trim(); });
      card.append(p); /* immer ans Ende, auch nach Neuzeichnen */
    });
  }
  /* Karten zu Welt, Speichern, Rechenzentren und Vergleichswochen (assets/welt.js) */
  const WELTK = window.WELTKARTEN && window.d3 ? window.WELTKARTEN({ S, C, $, el, sv, nf, fest, ET, wert, hitze, tankFig, nid, svgIn, yGrid, showTip, tip, segInit, legendSet, hrows, first, FB }) : [];
  function drawAll() {
    readColors();
    drawText();
    $$('[data-share]').forEach(drawShare); $$('[data-bars]').forEach(drawBars); $$('[data-houses]').forEach(drawHouses); $$('[data-coins]').forEach((b) => drawCoins(b));
    $$('.heat').forEach((b) => { try { drawHeat(b); } catch (e) { console.error(e); } });
    try { drawTanks(); } catch (e) { console.error(e); }
    try { drawLiters(); } catch (e) { console.error(e); }
    [drawCO2, drawSek, drawH2, drawH2Cost, drawEV, drawEVB, drawKm100, drawLade, drawModi, drawGruen, drawEESek].forEach((f) => { try { f(); } catch (e) { console.error(f.name, e); } });
    drawNews(); try { drawZL(); } catch (e) { console.error(e); }
    if (!window.d3) return;
    $$('[data-gasflow]').forEach((b) => drawGasFlow(b).catch((e) => console.error(e)));
    drawKW().catch((e) => console.error('drawKW', e));
    drawWetter().catch((e) => console.error('drawWetter', e));
    try { drawNetz(); drawGasNetz(); drawH2Netz(); } catch (e) { console.error('drawNetz', e); }
    [drawStack, drawVgl, drawPreis, drawEE30, drawJahr, drawErz, drawEuropa, drawWelt, drawThg, drawFreq, drawIntraday, drawNrv, drawMW, drawSprit, drawEuSprit, drawSankey, drawMerit, drawGrenz, drawFStufen, drawAktien, ...WELTK].forEach((f) => { try { f(); } catch (e) { console.error(f.name, e); } });
    try { drawStamps(); drawQuellen(); drawLawSrc(); } catch (e) { console.error('drawStamps', e); }
    drawBand(); drawStart();
  }

  /* ---------------- Interaktion ---------------- */
  function interactions() {
    const reveal = (n) => { n.classList.add('in'); setTimeout(() => { n.style.transitionDelay = ''; }, 1400); };
    if ('IntersectionObserver' in window && MOTION) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px', threshold: .06 });
      $$('.rv').forEach((n) => { const sib = n.parentElement ? [...n.parentElement.children].filter((c) => c.classList.contains('rv')).indexOf(n) : 0; n.style.transitionDelay = Math.min(sib, 8) * 30 + 'ms'; io.observe(n); });
    } else $$('.rv').forEach(reveal);
    /* Navigation: Fortschritt, Themen, Sprünge */
    /* Europakarte nicht erst beim Hinscrollen zeichnen (das ruckelte), sondern in einer Ruhepause nach dem Laden */
    (window.requestIdleCallback || ((f) => setTimeout(f, 600)))(() => startGlobe(), { timeout: 2500 });
    if ('IntersectionObserver' in window) {
      /* Animationen in Abschnitten außerhalb des Bildes anhalten */
      const io3 = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('idle', !e.isIntersecting)), { rootMargin: '15% 0px 15% 0px' });
      $$('.sec').forEach((x) => io3.observe(x));
    }
    const bar = $('#topbar'), prog = $('#prog');
    let ticking = false;
    const onScroll = () => {
      ticking = false;
      const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
      if (bar) bar.classList.toggle('solid', y > 40);
      if (prog) prog.style.setProperty('--p', max > 0 ? Math.min(1, y / max).toFixed(4) : 0);
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
    /* Sprung innerhalb eines Themas: eigene Fahrt statt des Browser-Sprungs. Sie dauert bei weiten Wegen länger, bremst weich ab und misst das Ziel in
       jedem Bild neu, damit sie auch dann genau ankommt, wenn unterwegs Karten ihre Höhe ändern. Eine Berührung bricht sie ab. */
    const root = document.documentElement; let fahrt = null;
    const zielY = (z) => {
      if (z === root) return 0;
      const pad = (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(z).scrollMarginTop) || 0);
      return Math.max(0, Math.min(root.scrollHeight - innerHeight, z.getBoundingClientRect().top + scrollY - pad));
    };
    let haltAus = null;
    const fahrtEnde = () => {
      if (!fahrt) return;
      cancelAnimationFrame(fahrt.raf); fahrt = null; root.classList.remove('fahrt');
      dispatchEvent(new Event('fahrt-ende'));
    };
    const loslassen = () => { fahrtEnde(); if (haltAus) haltAus(); };
    ['touchstart', 'wheel', 'pointerdown', 'keydown'].forEach((t) => addEventListener(t, loslassen, { passive: true, capture: true }));
    /* Nach der Ankunft noch kurz am Ziel bleiben, falls dort gerade eine Karte aufgeht */
    const halten = (z) => {
      if (!('ResizeObserver' in window)) return;
      const ro = new ResizeObserver(() => { const y = zielY(z); if (Math.abs(y - scrollY) > 1) scrollTo({ top: y, behavior: 'instant' }); }); ro.observe(document.body);
      const t = setTimeout(() => haltAus && haltAus(), 3000);
      haltAus = () => { clearTimeout(t); ro.disconnect(); haltAus = null; };
    };
    /* anderes Thema zeigen und dort bei z beginnen; false, wenn es schon zu sehen ist */
    const wechsle = (thema, z) => {
      if (!DASH.zeige(thema)) return false;
      loslassen(); root.classList.add('wechsel'); scrollTo({ top: zielY(z), behavior: 'instant' }); halten(z);
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('wechsel'))); return true;
    };
    /* z = Ziel im Lagebild oder root für den Anfang des Themas. Liegt es in einem anderen Thema, wird sofort dorthin gewechselt. */
    const fahreZu = (z) => {
      loslassen();
      const th = z.closest('.thema'); if (th && wechsle(th.dataset.thema, z)) return;
      const y0 = scrollY, dy = zielY(z) - y0, weg = Math.abs(dy);
      if (!MOTION || weg < 2) { scrollTo({ top: y0 + dy, behavior: 'instant' }); halten(z); return; }
      /* Karten auf dem Weg sofort zeigen, ihr Einblenden würde nur bremsen. Die am Ziel blenden wie gewohnt ein. */
      const von = Math.min(0, dy), bis = Math.max(0, dy) + innerHeight;
      $$('.rv:not(.in)').filter((n) => { const b = n.getBoundingClientRect(); return b.bottom > von && b.top < bis && (z === root || !z.contains(n)); }).forEach((n) => n.classList.add('sofort', 'in'));
      const dauer = Math.min(2800, 600 + 9.5 * Math.sqrt(weg)), f = (p) => .5 - .5 * Math.cos(Math.PI * p);
      let p = 0, y = y0, zuletzt = y0, t0 = 0, start = 0;
      fahrt = { raf: 0 }; root.classList.add('fahrt');
      const bild = (t) => {
        /* Stockt das Gerät, wird die Fahrt länger statt sprunghaft, höchstens aber um 40 % */
        start = start || t; const q = Math.min(1, Math.max(p + Math.min(34, t0 ? t - t0 : 16) / dauer, (t - start) / (dauer * 1.4))); t0 = t;
        if (Math.abs(scrollY - zuletzt) > 1.5) y += scrollY - zuletzt;
        const ziel = zielY(z); y = q >= 1 ? ziel : ziel - (ziel - y) * (1 - f(q)) / (1 - f(p)); p = q;
        scrollTo(0, y); zuletzt = scrollY;
        if (p < 1) fahrt.raf = requestAnimationFrame(bild); else { fahrtEnde(); halten(z); }
      };
      fahrt.raf = requestAnimationFrame(bild);
    };
    window.fahreZu = fahreZu;
    /* Themenleiste und Name führen an den Anfang eines Themas, Startseite und Sprungmarken zu einem Abschnitt */
    const oben = (thema) => { if (!wechsle(thema, root)) fahreZu(root); };
    const geheZu = (hash, a) => {
      const id = hash.slice(1), z = id && id !== 'top' && document.getElementById(id), th = z && z.closest('.thema');
      if (!z) oben('start'); else if (!th) return; else if (a && a.dataset.thema) oben(th.dataset.thema); else fahreZu(z);
      /* Mit der Tastatur geht es danach am Ziel weiter, wie beim normalen Sprung */
      return z;
    };
    $$('#tabs a, .teile a, #start a, .brand[href="#top"]').forEach((a) => a.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const hash = a.getAttribute('href');
      e.preventDefault(); if ((location.hash || '#top') !== hash) history.pushState(null, '', hash);
      const z = geheZu(hash, a); if (!e.detail && z) { z.tabIndex = -1; z.focus({ preventScroll: true }); }
    }));
    /* Zurück-Taste und Links mit Sprungziel */
    history.scrollRestoration = 'manual';
    const vonHash = () => { if (!/^#(technik|spiele)/.test(location.hash)) geheZu(location.hash); };
    addEventListener('popstate', vonHash);
    /* Jeder Tag beginnt auf der Startseite: Liegt das Lagebild seit gestern offen oder stellt der Browser den alten Tab wieder her, geht es dorthin zurück. Links mit Sprungziel gelten weiter. */
    const neuerTag = () => { const h = berlinDay(), alt = store.get('lagebild-tag'); store.set('lagebild-tag', h); return !!alt && alt !== h; };
    const zumStart = () => { if (/^#(technik|spiele)/.test(location.hash)) return; history.replaceState(null, '', '#top'); oben('start'); };
    const nav = performance.getEntriesByType('navigation')[0], wieder = nav && nav.type !== 'navigate';
    if (neuerTag() && wieder) zumStart(); else if (location.hash) vonHash();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && neuerTag()) zumStart(); });
    sekSeg();
    segInit('#sp-seg', 'sp', () => { drawSpSub(); $$('[data-coins]').forEach((x) => drawCoins(x, true)); });
    /* Heatmap-Umschalter */
    const seg = $('.heat-card .seg'), segInd = seg && $('.seg-ind', seg);
    const segMove = () => { const b = seg && seg.querySelector('[aria-selected="true"]'); if (!b || !segInd) return; segInd.style.width = b.offsetWidth + 'px'; segInd.style.transform = `translateX(${b.offsetLeft - 4}px)`; segInd.style.left = '4px'; };
    if (seg) {
      $$('button', seg).forEach((b) => b.addEventListener('click', () => {
        $$('button', seg).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
        $$('.heat-view').forEach((v) => v.classList.toggle('on', v.dataset.view === b.dataset.heat));
        $('#he-tag').textContent = $(b.dataset.heat === 'preis' ? '#hp-tag' : '#he-tag').dataset.n || $('#he-tag').textContent;
        segMove(); if (window.WAERMEBILD) WAERMEBILD.wechsel();
      }));
      requestAnimationFrame(segMove); addEventListener('resize', segMove); document.fonts && document.fonts.ready.then(() => { segMove(); });
    }
    $$('[data-info]').forEach((b) => b.addEventListener('click', () => openInfo(b.dataset.info)));
    const ct = $('#pref-ct');
    if (ct) { ct.checked = S.ct; ct.addEventListener('change', () => { S.ct = ct.checked; store.set('lagebild-ct', S.ct ? '1' : '0'); drawAll(); }); }
    /* Animationen: Knopf in der Leiste, Kästchen in der Fußzeile. Danach alles einmal neu zeichnen, stehend oder bewegt */
    RUHE.knopf($('#topbar'), $('#topbar .hz')); RUHE.haken($('#pref-motion'));
    addEventListener('ruhe', () => {
      MOTION = !RUHE.an; if (band) band.still(!MOTION); if (!MOTION) $$('.rv').forEach(reveal);
      fc.key = ''; if (MOTION && fc.tick && !fc.raf && !fc.off) fc.tick(); rotStart();
      requestAnimationFrame(() => setTimeout(drawAll)); /* erst wechselt der Knopf, dann rechnet die Seite */
    });
    /* Light Mode: Schalter in der Leiste und in der Fußzeile. Nach dem Wechsel alles in den neuen Farben zeichnen, auch was sonst stehen bleibt (Netzkarten) */
    if (window.LICHT) {
      /* Legenden der Netzkarten: ihre Farben stehen als --c im HTML und wechseln wie die Linien */
      const lgd = $$('#nz-stufen li, #gz-stufen li, #gz-druck li').map((l) => [l, l.style.getPropertyValue('--c').trim()]);
      const legenden = () => lgd.forEach(([l, c]) => { if (c) l.style.setProperty('--c', FB(c)); }); legenden();
      LICHT.knopf($('#topbar'), $('#topbar .hz')); LICHT.haken($('#pref-licht'));
      addEventListener('licht', () => { legenden(); ['#c-netz', '#c-gasnetz', '#c-h2netz'].forEach((q) => { const b = $(q); if (b) b._netz = null; }); { const n = $('#ee-sek + .note'); if (n) n.remove(); } ['#ee-sek', '#c-leistung'].forEach((q) => { const b = $(q); if (b) b.replaceChildren(); }); drawAll(); });
    }
    if (window.FLUSS) ['#fluss-btn', '#pref-fluss'].forEach((q) => FLUSS.knopf($(q)));
    /* Automatisch aktualisieren: Knopf im Kopf und Schalter in der Fußzeile stellen dasselbe ein */
    const ab = $('#auto-btn'), ap = $('#pref-auto');
    const setAuto = (on) => { store.set('lagebild-auto', on ? 'on' : 'off'); S.auto = on; if (ab) ab.setAttribute('aria-checked', String(on)); if (ap) ap.checked = on; };
    setAuto(S.auto);
    const wechsel = (on) => { setAuto(on); if (on) refresh(); };
    if (ab) ab.addEventListener('click', () => wechsel(!S.auto)); if (ap) ap.addEventListener('change', () => wechsel(ap.checked));
    const m = $('#modal'); if (m) { m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); }); m.addEventListener('cancel', (e) => { e.preventDefault(); closeModal(); }); }
    /* Glossar-Suche */
    const gq = $('#gl-q'), gn = $('#gl-n'); const gall = $$('.gl-cat details');
    const glFilter = () => {
      const q = (gq.value || '').trim().toLowerCase(); let n = 0;
      gall.forEach((d) => { const hit = !q || d.textContent.toLowerCase().includes(q); d.hidden = !hit; if (hit) n++; if (q && hit && d.querySelector('summary').textContent.toLowerCase().includes(q)) d.open = true; });
      $$('.gl-cat').forEach((c) => c.classList.toggle('empty', !c.querySelector('details:not([hidden])')));
      gn.textContent = q ? (n ? `${n} Treffer` : 'Kein Begriff gefunden') : '';
    };
    if (gq) { gq.addEventListener('input', glFilter); glFilter(); }
    const qi = $('#news-q'); if (qi) { let tq; qi.addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(() => { S.q = qi.value; drawNews(); }, 120); }); }
    $$('.filter button').forEach((b) => b.addEventListener('click', () => { S.region = b.dataset.region; $$('.filter button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); drawNews(); }));
    let rw, lastW = innerWidth; addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rw); rw = setTimeout(drawAll, 160); });
  }

  /* Benachrichtigungen (melder.js): fällt das Modul aus, läuft die Seite ohne sie weiter */
  let melder = null;
  const melde = (f, x) => { if (melder) try { melder[f](x); } catch (e) { console.error('Meldungen', e); } };
  const melderDa = import('./melder.js').then((m) => { melder = m; melde('start'); drawBand(); drawStart(); }).catch((e) => console.info('Meldungen nicht verfügbar.', e));
  import('./laufband.js').then((m) => { m.start({ still: !MOTION }); band = m; drawBand(); }).catch((e) => console.info('Laufband nicht verfügbar.', e));
  /* Aktienkurse während der Handelszeit (werktags 8 bis 22:30 Uhr, von Hongkong bis New York) alle zwei Minuten nachladen */
  setInterval(async () => { const b = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Berlin' })); if (document.hidden || !S.auto || !S.akL || !(b.getDay() % 6) || b.getHours() < 8 || b.getHours() * 60 + b.getMinutes() > 1350) return; await ladeAktien(); drawAktien(); drawStamps(); drawBand(); drawStart(); }, 2 * 60 * 1000);
  async function refresh() { await loadLocal(); drawAll(); await loadLive(); S.geprueft = true; drawAll(); await melderDa; melde('daten', S); }
  interactions();
  refresh().then(startFreq);
  setInterval(() => { if (S.auto) refresh(); }, 15 * 60 * 1000);
  let hiddenAt = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (S.auto && Date.now() - hiddenAt > 5 * 60 * 1000) refresh(); });
})();
