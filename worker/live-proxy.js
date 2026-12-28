/*
 * Energie-Lagebild – Live-Proxy (Cloudflare Worker)
 *
 * Energy-Charts erlaubt Browser-Abfragen nur von der eigenen Domain (CORS).
 * Dieser Worker holt die Daten serverseitig ab und gibt sie mit passenden
 * CORS-Kopfzeilen an die Website weiter. Er braucht keine Schlüssel.
 *
 *   /frequenz?s=300   Netzfrequenz, letzte s Sekunden (10–900). Der Worker fragt Energy-Charts
 *                     höchstens alle 10 s ab (die Quelle liefert ohnehin in Paketen) und hält
 *                     die letzten 15 Minuten im Speicher. Bei 429 bedient er aus dem Puffer.
 *                     Ist Energy-Charts gestört oder älter als 5 Minuten, springt netzfrequenzmessung.de ein
 *                     (Mittelwert über 3 s, nur private Nutzung, höchstens 1 Abfrage/s; hier höchstens alle 3 s).
 *                     Das Feld quelle nennt, woher die Werte stammen: ec oder nfm. Quellen werden nie gemischt.
 *   /ec/public_power  Strommix (Durchreiche, 5 min Cache)
 *   /ec/price         Day-Ahead-Preis (Durchreiche, 5 min Cache)
 *   /ec/public_power_forecast  Prognose Last/Wind/Solar (Durchreiche, 15 min Cache)
 *   /smard/mix?start=&end=     Strommix aus SMARD (Bundesnetzagentur) als zweite Quelle, im Format
 *                     von Energy-Charts (unix_seconds + production_types). SMARD ist oft ~1 h aktueller.
 *                     &gebiet=TenneT (auch 50Hertz, Amprion, TransnetBW): dasselbe für ein Netzgebiet, dazu die
 *                     Prognosen vom Vortag. Daraus ergänzt die Website Werte, die ein Netzbetreiber nicht gemeldet hat.
 *   /aktien           Kurse aller Firmen aus AKTIEN für den laufenden Handelstag, 5-Minuten-Schritte (1 min Cache)
 *   /aktien?s=RWE.DE  eine Firma in 1-Minuten-Schritten, für die Ansicht „letzte Stunde“
 *                     Das geht mit jedem Börsenkürzel, auch außerhalb der Liste.
 *   /aktien?liste=A,B Kurse von höchstens 20 beliebigen Aktien, für die Treffer der Suche
 *   /aktien/firma?s=  Kurs, Vergleichskurse und Verläufe einer beliebigen Aktie, im Format von data/aktien_liste.json und data/kurse
 *                     Quelle Yahoo Finance, etwa 15 Minuten verzögert. Zeiten wie in data/kurse: t0 + dt in Minuten.
 */
const UPSTREAM = 'https://api.energy-charts.info';
const ALLOWED_ORIGINS = [
  'https://toms865.github.io',
  'https://energielagebild.github.io',
  'http://localhost:8767',
];
const PASS = { '/ec/public_power': 300, '/ec/price': 300, '/ec/public_power_forecast': 900 };

/* SMARD-Filter -> Namen wie bei Energy-Charts. Werte sind MWh je Viertelstunde, daher x4 = MW. */
const SMARD = 'https://www.smard.de/app/chart_data';
const SMARD_F = { 410: 'Load', 1223: 'Fossil brown coal / lignite', 4069: 'Fossil hard coal', 4071: 'Fossil gas', 4067: 'Wind onshore', 1225: 'Wind offshore', 4068: 'Solar', 4066: 'Biomass', 1226: 'Hydro Run-of-River', 1228: 'Geothermal', 1227: 'Others', 4070: 'Hydro pumped storage' };
const EE = new Set(['Wind onshore', 'Wind offshore', 'Solar', 'Biomass', 'Hydro Run-of-River', 'Geothermal']);
async function smardJson(path, ttl) {
  const r = await fetch(`${SMARD}/${path}`, { headers: { 'Accept': 'application/json', 'User-Agent': 'energie-lagebild-proxy' }, cf: { cacheTtl: ttl, cacheEverything: true } });
  if (!r.ok) throw new Error(`SMARD ${r.status} ${path}`);
  return r.json();
}
/* Prognosen vom Vortag, nur für einzelne Netzgebiete abgefragt */
const SMARD_P = { 411: 'Prognose Load', 123: 'Prognose Wind onshore', 3791: 'Prognose Wind offshore', 125: 'Prognose Solar' };
const GEBIETE = new Set(['50Hertz', 'Amprion', 'TenneT', 'TransnetBW']);
async function smardMix(start, end, gebiet = 'DE') {
  const out = (await Promise.all(Object.entries(gebiet === 'DE' ? SMARD_F : { ...SMARD_F, ...SMARD_P }).map(async ([f, name]) => {
    let idx;
    /* Manche Reihen gibt es in einem Netzgebiet nicht (Wind auf See bei Amprion): 404, die Reihe fehlt dann in der Antwort */
    try { idx = (await smardJson(`${f}/${gebiet}/index_quarterhour.json`, 1800)).timestamps || []; }
    catch (e) { if (gebiet !== 'DE' && /^SMARD 404/.test(e.message)) return null; throw e; }
    const want = idx.filter((t) => t <= start * 1000).pop() ?? idx[idx.length - 1];
    const files = [want, ...idx.filter((t) => t > want && t < end * 1000)];
    const m = new Map();
    for (const ts of files) {
      const js = await smardJson(`${f}/${gebiet}/${f}_${gebiet}_quarterhour_${ts}.json`, 300);
      for (const [ms, v] of js.series || []) { const t = Math.floor(ms / 1000); if (t >= start && t < end && v != null) m.set(t, v * 4); }
    }
    return [name, m];
  }))).filter(Boolean);
  const times = [...new Set(out.flatMap(([, m]) => [...m.keys()]))].sort((a, b) => a - b);
  const pts = out.map(([name, m]) => ({ name, data: times.map((t) => (m.has(t) ? Math.round(m.get(t) * 10) / 10 : null)) }));
  const load = pts.find((p) => p.name === 'Load');
  const share = times.map((t, i) => { const l = load && load.data[i]; if (!l) return null; let e = 0, any = false; for (const p of pts) if (EE.has(p.name) && p.data[i] != null) { e += p.data[i]; any = true; } return any ? Math.round(e / l * 1000) / 10 : null; });
  pts.push({ name: 'Renewable share of load', data: share });
  return { unix_seconds: times, production_types: pts, quelle: 'SMARD', gebiet };
}

/* Aktienkurse: dieselbe Liste wie AKTIEN in scripts/update.py */
const AKTIEN = [
  'RWE.DE', 'EOAN.DE', 'EBK.DE', 'UN0.DE', 'MVV1.DE', 'ENR.DE', 'SIE.DE', 'NDX1.DE', 'S92.DE', 'NCH2.DE', 'F3C.DE', '2GB.DE',
  'VH2.DE', 'VBK.DE', 'ETG.DE', 'EKT.DE', 'PNE3.DE', 'HRPK.DE', 'LEC.F', 'MNV6.F', 'WWG.F', 'AB9.DE', 'ABO.DE', 'H2O.DE',
  'H2A.DE', 'PFS0.DE', 'GBF.DE', 'KSB3.DE', 'DEZ.DE', 'IFX.DE', 'WCH.DE', 'NDA.DE', 'SGL.DE', 'IBU.DE', '4DS.DE', 'DR0.DE',
  'HMU.DE', 'ENEL.MI', 'IBE.MC', 'ENGI.PA', 'ORSTED.CO', 'VWS.CO', 'SHELL.AS', 'TTE.PA', 'BP.L', 'EQNR.OL', 'ENI.MI', 'REP.MC',
  'OMV.VI', 'GALP.LS', 'PKN.WA', 'SSE.L', 'CNA.L', 'DRX.L', 'NG.L', 'ELE.MC', 'NTGY.MC', 'RED.MC', 'ENG.MC', 'ANE.MC',
  'SLR.MC', 'EDP.LS', 'EDPR.LS', 'A2A.MI', 'TRN.MI', 'SRG.MI', 'VER.VI', 'EVN.VI', 'BKW.SW', 'NEAG.SW', 'CEZ.PR', 'PGE.WA',
  'FORTUM.HE', 'ELI.BR', 'VIE.PA', 'SU.PA', 'ABBN.SW', 'LAND.SW', 'PRY.MI', 'NEX.PA', 'NKT.CO', 'AI.PA', 'NEL.OL', 'ITM.L',
  'ALFEN.AS', 'NEE', 'CEG', 'DUK', 'SO', 'VST', 'XOM', 'CVX', 'COP', 'LNG', 'ENB.TO', '2222.SR',
  '0857.HK', 'GEV', '7011.T', '6501.T', 'BE', 'PLUG', 'FSLR', 'ENPH', '601012.SS', '300274.SZ', '2208.HK', 'CCJ',
  'OKLO', 'TSLA', '1211.HK', '300750.SZ',
];
/* Letzter guter Stand je Abfrage (pro Instanz). Drosselt Yahoo (429), pausieren die Abfragen fünf Minuten und dieser Stand wird weiter ausgeliefert. */
const AK = { m: new Map(), blockedUntil: 0 };
async function gepuffert(key, laden) {
  const alt = AK.m.get(key), nowMs = Date.now();
  if (alt && (nowMs - alt.at < 60000 || nowMs < AK.blockedUntil)) return alt.v;
  if (nowMs < AK.blockedUntil) throw new Error(`Yahoo pausiert ${key}`);
  try { const v = await laden(); AK.m.delete(key); AK.m.set(key, { at: nowMs, v }); if (AK.m.size > 200) AK.m.delete(AK.m.keys().next().value); return v; }
  catch (e) { if (/^Yahoo 429/.test(e.message)) AK.blockedUntil = nowMs + 300000; if (alt) return alt.v; throw e; }
}
async function yahoo(pfad, ttl = 60) {
  const r = await fetch(`https://query1.finance.yahoo.com/${pfad}`, { headers: { 'Accept': 'application/json', 'User-Agent': 'energie-lagebild-proxy' }, cf: { cacheTtl: ttl, cacheEverything: true } });
  if (!r.ok) throw new Error(`Yahoo ${r.status}`);
  return r.json();
}
/* Antwort von Yahoo (eine Firma) ins Format der Seite. London notiert in Pence, die Seite zeigt Pfund. */
function kurzform(sym, d) {
  const m = d.meta, f = m.currency === 'GBp' ? .01 : 1, kl = (d.indicators.quote[0] || {}).close || [];
  const rund = (v) => (v * f < 10 ? Math.round(v * f * 1000) / 1000 : Math.round(v * f * 100) / 100);
  const p = (d.timestamp || []).map((t, i) => [Math.floor(t / 60), kl[i]]).filter((x) => x[1]);
  if (!p.length || Math.floor(m.regularMarketTime / 60) > p[p.length - 1][0]) p.push([Math.floor(m.regularMarketTime / 60), m.regularMarketPrice]);
  return { sym, waehrung: f === 1 ? m.currency : 'GBP', kurs: rund(m.regularMarketPrice), zeit: m.regularMarketTime, vortag: rund(m.chartPreviousClose), t0: p[0][0], dt: p.map((x, i) => (i ? x[0] - p[i - 1][0] : 0)), k: p.map((x) => rund(x[1])) };
}
const eineAktie = (sym) => gepuffert(sym, async () => kurzform(sym, (await yahoo(`v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=1m`)).chart.result[0]));
/* Sammelabfrage, höchstens 20 Firmen je Aufruf */
const vieleAktien = (syms) => gepuffert(syms.join(), async () => (await yahoo(`v7/finance/spark?symbols=${syms.map(encodeURIComponent).join(',')}&range=1d&interval=5m`)).spark.result.filter((x) => x.response).map((x) => kurzform(x.symbol, x.response[0])));

/* ---- Beliebige Aktien aus der Suche ----
   Das Verzeichnis dazu ist data/aktien_suche.json: alles, was an Xetra (.DE) oder in Frankfurt (.F) gehandelt wird. */
const KUERZEL = /^[A-Z0-9][A-Z0-9.&-]{0,19}$/;
/* Eine Aktie mit allen Verläufen. Rechnet wie Abschnitt 18 in scripts/update.py, nur ohne die dort von Hand gepflegten Korrekturen. */
const TAG = 86400;
const eineFirma = (sym) => gepuffert('!' + sym, async () => {
  const hol = async (spanne, schritt, ttl) => { const r = (await yahoo(`v7/finance/spark?symbols=${encodeURIComponent(sym)}&range=${spanne}&interval=${schritt}`, ttl)).spark.result[0]; if (!r || !r.response) throw new Error('keine Kurse'); return r.response[0]; };
  const [d5, dt, dw, dm] = await Promise.all([hol('5d', '5m', 60), hol('2y', '1d', 300), hol('10y', '1wk', 3600), hol('max', '1mo', 3600)]);
  const m = d5.meta, f = m.currency === 'GBp' ? .01 : 1, off = m.gmtoffset || 0;
  if (m.instrumentType !== 'EQUITY') throw new Error('keine Aktie');
  const rund = (v) => (v < 10 ? Math.round(v * 1000) / 1000 : Math.round(v * 100) / 100);
  const reihe = (r) => { const k = (r.indicators.quote[0] || {}).close || []; return (r.timestamp || []).map((t, i) => [t, k[i] * f]).filter((x) => x[1]); };
  const tagVon = (t) => Math.floor((t + off) / TAG), monat = (t) => new Date((t + off) * 1000).toISOString().slice(0, 7);
  const kurven = (p, teiler) => { const z = p.map((x) => Math.floor(x[0] / teiler)); return { t0: z[0], dt: z.map((x, i) => (i ? x - z[i - 1] : 0)), k: p.map((x) => rund(x[1])) }; };
  const kurs = m.regularMarketPrice * f, zeit = m.regularMarketTime, heute = tagVon(zeit);
  const vorMonaten = (n) => { const d = new Date(heute * TAG * 1000), t = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - n); d.setUTCDate(Math.min(t, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.getTime() / 1000 / TAG; };
  const jahr = vorMonaten(12), tage = reihe(dt).filter(([t]) => tagVon(t) < heute && tagVon(t) >= jahr - 10);
  let p5 = reihe(d5); p5 = p5.filter(([t], i) => tagVon(t) === heute || t % 900 === 0 || !i || tagVon(p5[i - 1][0]) !== tagVon(t));
  if (!p5.length || zeit > p5[p5.length - 1][0]) p5.push([zeit, kurs]);
  if (!tage.length) throw new Error('keine Kurse');
  const kurz = kurven(p5, 60), tag = kurven(tage.map(([t, k]) => [t + 7200, k]), TAG);
  const wo = reihe(dw).filter(([t]) => tagVon(t) <= heute - 7).map(([t, k]) => [t + 43200, k]);
  const schluss = new Map(); for (const [t, k] of reihe(dm)) if (monat(t + 7200) < monat(zeit)) schluss.set(monat(t + 7200), k);
  const mo = [...schluss].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, v]) => [Date.parse(k + '-01T12:00:00Z') / 1000, v]);
  /* Junge Aktien haben noch keine Wochen- oder Monatsreihe: dann gelten die Tageskurse */
  const woche = wo.length ? kurven(wo, TAG) : tag, alle = mo.length ? kurven(mo, TAG) : tag;
  const ab = (n) => { const d = tage.map(([t, k]) => [Math.floor((t + 7200) / TAG), rund(k)]), vor = d.filter((x) => x[0] <= n); return [...vor.slice(-1), ...d.filter((x) => x[0] > n && x[0] <= n + 7)]; };
  const std = p5.filter(([t]) => t <= zeit - 3600);
  return {
    firma: { sym, waehrung: f === 1 ? m.currency : 'GBP', kurs: rund(kurs), zeit, vortag: rund(tage[tage.length - 1][1]),
      b: { std: std.length ? rund(std[std.length - 1][1]) : null, woche: ab(heute - 7), monat: ab(vorMonaten(1)), jahr: ab(jahr), zehn: woche.k[0], alle: alle.k[0] } },
    verlauf: { kurz, tag, woche, alle },
  };
});

function cors(origin) {
  const h = { 'Vary': 'Origin', 'X-Content-Type-Options': 'nosniff' };
  if (ALLOWED_ORIGINS.includes(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'GET, OPTIONS';
  }
  return h;
}

async function upstream(url, ttl) {
  const r = await fetch(url, {
    headers: { 'Accept': 'application/json', 'User-Agent': 'energie-lagebild-proxy' },
    cf: { cacheTtl: ttl, cacheEverything: true },
  });
  return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${ttl}` } });
}

/* Frequenz-Puffer im Speicher des Workers (pro Instanz) */
const FQ = { t: [], v: [], fetchedAt: 0, blockedUntil: 0, pending: null, last: '', fails: 0 };
async function refreshFreq() {
  const nowMs = Date.now();
  if (nowMs - FQ.fetchedAt < 10000 || nowMs < FQ.blockedUntil) return;
  if (FQ.pending) return FQ.pending;
  FQ.pending = (async () => {
    FQ.fetchedAt = nowMs; let ok = false;
    const now = Math.floor(nowMs / 1000);
    const from = FQ.t.length ? Math.max(now - 900, FQ.t[FQ.t.length - 1] - 30) : now - 900;
    try {
      const r = await fetch(`${UPSTREAM}/v2/frequency?start=${from}&end=${now}`, { headers: { 'Accept': 'application/json', 'User-Agent': 'energie-lagebild-proxy' }, signal: AbortSignal.timeout(8000) });
      FQ.last = `${r.status} ${new Date(nowMs).toISOString()}`;
      if (r.status === 429) { const ra = parseInt(r.headers.get('Retry-After') || '60', 10); FQ.blockedUntil = nowMs + Math.min(600, Math.max(10, ra || 60)) * 1000; FQ.last += ` retry ${ra}`; return; }
      if (!r.ok) return;
      const js = await r.json();
      let ts = [], vs = [];
      if (Array.isArray(js.unix_seconds)) { ts = js.unix_seconds; vs = js.data || js.frequency || []; }
      else if (Array.isArray(js.data)) {
        // Schema v2: data = [{ timestamp: ISO, values: { <Reihe>: Hz } }]
        for (const d of js.data) {
          const t = Math.floor(Date.parse(d && d.timestamp) / 1000);
          const v = Object.values((d && d.values) || {}).find((x) => typeof x === 'number');
          if (Number.isFinite(t) && v !== undefined) { ts.push(t); vs.push(v); }
        }
      }
      FQ.last += ` n=${ts.length}`;
      const m = new Map(FQ.t.map((t, i) => [t, FQ.v[i]]));
      ts.forEach((t, i) => { if (typeof vs[i] === 'number' && vs[i] > 49 && vs[i] < 51) m.set(t, vs[i]); });
      const keys = [...m.keys()].sort((a, b) => a - b).filter((t) => t >= now - 900);
      FQ.t = keys; FQ.v = keys.map((t) => m.get(t)); ok = ts.length > 0;
    } catch (e) { FQ.last = 'Fehler ' + e.message; } finally {
      FQ.pending = null; FQ.fails = ok ? 0 : FQ.fails + 1;
      /* Bei anhaltender Störung nur noch einmal pro Minute nachfragen */
      if (FQ.fails >= 3) FQ.blockedUntil = Math.max(FQ.blockedUntil, nowMs + 60000);
    }
  })();
  return FQ.pending;
}

/* Ersatzquelle: https://www.netzfrequenzmessung.de/aktuelles.htm, liefert nur den neuesten Wert:
   <r><f>49.976</f><z>2025-09-30T16:37:41+00:00</z></r> */
const NFM = 'https://dat.netzfrequenzmessung.de:9080/frequenz.xml';
const NF = { t: [], v: [], fetchedAt: 0, blockedUntil: 0, pending: null, last: '', fails: 0 };
async function refreshErsatz() {
  const nowMs = Date.now();
  if (nowMs - NF.fetchedAt < 3000 || nowMs < NF.blockedUntil) return;
  if (NF.pending) return NF.pending;
  NF.pending = (async () => {
    NF.fetchedAt = nowMs; let ok = false;
    try {
      const r = await fetch(NFM, { headers: { 'User-Agent': 'energie-lagebild-proxy' }, signal: AbortSignal.timeout(4000) });
      NF.last = `${r.status} ${new Date(nowMs).toISOString()}`;
      if (!r.ok) return;
      const x = await r.text(), now = Date.now() / 1000;
      const hz = parseFloat((x.match(/<f>\s*([\d.]+)\s*<\/f>/) || [])[1]), t = Math.floor(Date.parse((x.match(/<z>\s*([^<]+?)\s*<\/z>/) || [])[1]) / 1000);
      if (!(hz > 49 && hz < 51) || !(Math.abs(now - t) < ERSATZ_FRISCH)) { NF.last += ' unbrauchbar'; return; }
      ok = true;
      if (NF.t.length && t <= NF.t[NF.t.length - 1]) return;
      NF.t.push(t); NF.v.push(hz);
      let i = 0; while (NF.t[i] < now - 900) i++;
      NF.t.splice(0, i); NF.v.splice(0, i);
    } catch (e) { NF.last = 'Fehler ' + e.message; } finally {
      NF.pending = null; NF.fails = ok ? 0 : NF.fails + 1;
      if (NF.fails >= 3) NF.blockedUntil = nowMs + 30000;
    }
  })();
  return NF.pending;
}

/* Welche Quelle gilt? Energy-Charts, solange der neueste Wert höchstens 5 Minuten alt ist (üblich sind 1–3),
   sonst die Ersatzquelle, sonst die Quelle mit dem jüngsten Wert. */
const EC_FRISCH = 300, ERSATZ_FRISCH = 60;
const alter = (q) => (q.t.length ? Date.now() / 1000 - q.t[q.t.length - 1] : Infinity);
async function frequenz(ctx) {
  const warte = (p, ms) => { ctx.waitUntil(p); return Promise.race([p, new Promise((f) => setTimeout(f, ms))]); };
  /* Beide Quellen gleichzeitig fragen, sobald Energy-Charts nicht frisch ist: die Website wartet höchstens 5 s */
  if (alter(FQ) <= EC_FRISCH) await warte(refreshFreq(), 2500);
  else await Promise.all([warte(refreshFreq(), 2500), warte(refreshErsatz(), 4000)]);
  if (alter(FQ) <= EC_FRISCH) return ['ec', FQ];
  if (alter(NF) <= ERSATZ_FRISCH) return ['nfm', NF];
  return alter(NF) < alter(FQ) ? ['nfm', NF] : ['ec', FQ];
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== 'GET') return new Response('Nur GET', { status: 405, headers: cors(origin) });

    let res;
    if (url.pathname === '/frequenz') {
      const s = Math.min(900, Math.max(10, parseInt(url.searchParams.get('s') || '300', 10) || 300));
      const [quelle, Q] = await frequenz(ctx);
      const cut = Math.floor(Date.now() / 1000) - s; let i0 = 0; while (i0 < Q.t.length && Q.t[i0] < cut) i0++;
      const body = JSON.stringify({ unix_seconds: Q.t.slice(i0), data: Q.v.slice(i0), quelle, fetched: Math.floor(Q.fetchedAt / 1000), upstream: { ec: FQ.last, nfm: NF.last } });
      res = new Response(body, { status: Q.t.length ? 200 : 503, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
    } else if (url.pathname === '/smard/mix') {
      const now = Math.floor(Date.now() / 1000);
      const end = Math.min(now + 3600, parseInt(url.searchParams.get('end') || '0', 10) || now);
      const start = Math.max(end - 3 * 86400, parseInt(url.searchParams.get('start') || '0', 10) || end - 86400);
      const gebiet = url.searchParams.get('gebiet') || 'DE';
      if (gebiet !== 'DE' && !GEBIETE.has(gebiet)) return new Response('Unbekanntes Netzgebiet', { status: 400, headers: cors(origin) });
      try { res = new Response(JSON.stringify(await smardMix(start, end, gebiet)), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' } }); }
      catch (e) { res = new Response(JSON.stringify({ error: String(e.message || e) }), { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8' } }); }
    } else if (url.pathname === '/aktien') {
      const s = url.searchParams.get('s');
      const wahl = url.searchParams.get('liste'), frei = wahl ? wahl.split(',') : s ? [s] : [];
      if (frei.length > 20 || !frei.every((x) => KUERZEL.test(x))) return new Response('Unbekannte Aktie', { status: 400, headers: cors(origin) });
      const teile = wahl ? [frei] : []; if (!wahl) for (let i = 0; i < AKTIEN.length; i += 20) teile.push(AKTIEN.slice(i, i + 20));
      const a = await Promise.allSettled(s ? [eineAktie(s)] : teile.map(vieleAktien));
      const firmen = a.filter((x) => x.status === 'fulfilled').flatMap((x) => x.value), fehler = a.filter((x) => x.status === 'rejected').map((x) => String(x.reason.message || x.reason));
      res = new Response(JSON.stringify({ firmen, fehler }), { status: firmen.length || (wahl && !fehler.length) ? 200 : 502, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': firmen.length ? 'public, max-age=60' : 'no-store' } });
    } else if (url.pathname === '/aktien/firma') {
      const s = url.searchParams.get('s') || '';
      if (!KUERZEL.test(s)) return new Response('Unbekannte Aktie', { status: 400, headers: cors(origin) });
      try { res = new Response(JSON.stringify(await eineFirma(s)), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' } }); }
      catch (e) { res = new Response(JSON.stringify({ error: String(e.message || e) }), { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }); }
    } else if (PASS[url.pathname]) {
      const q = new URLSearchParams();
      for (const k of ['country', 'bzn', 'start', 'end', 'production_type', 'forecast_type']) { const v = url.searchParams.get(k); if (v && /^[\w:.+-]{1,40}$/.test(v)) q.set(k, v); }
      res = await upstream(`${UPSTREAM}${url.pathname.slice(3)}?${q}`, PASS[url.pathname]);
    } else {
      return new Response('Nicht gefunden', { status: 404, headers: cors(origin) });
    }
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors(origin))) h.set(k, v);
    return new Response(res.body, { status: res.status, headers: h });
  },
};
