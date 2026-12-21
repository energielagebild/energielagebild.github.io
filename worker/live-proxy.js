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
 *   /ec/public_power  Strommix (Durchreiche, 5 min Cache)
 *   /ec/price         Day-Ahead-Preis (Durchreiche, 5 min Cache)
 *   /ec/public_power_forecast  Prognose Last/Wind/Solar (Durchreiche, 15 min Cache)
 *   /smard/mix?start=&end=     Strommix aus SMARD (Bundesnetzagentur) als zweite Quelle, im Format
 *                     von Energy-Charts (unix_seconds + production_types). SMARD ist oft ~1 h aktueller.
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
async function smardMix(start, end) {
  const out = await Promise.all(Object.entries(SMARD_F).map(async ([f, name]) => {
    const idx = (await smardJson(`${f}/DE/index_quarterhour.json`, 1800)).timestamps || [];
    const want = idx.filter((t) => t <= start * 1000).pop() ?? idx[idx.length - 1];
    const files = [want, ...idx.filter((t) => t > want && t < end * 1000)];
    const m = new Map();
    for (const ts of files) {
      const js = await smardJson(`${f}/DE/${f}_DE_quarterhour_${ts}.json`, 300);
      for (const [ms, v] of js.series || []) { const t = Math.floor(ms / 1000); if (t >= start && t < end && v != null) m.set(t, v * 4); }
    }
    return [name, m];
  }));
  const times = [...new Set(out.flatMap(([, m]) => [...m.keys()]))].sort((a, b) => a - b);
  const pts = out.map(([name, m]) => ({ name, data: times.map((t) => (m.has(t) ? Math.round(m.get(t) * 10) / 10 : null)) }));
  const load = pts.find((p) => p.name === 'Load');
  const share = times.map((t, i) => { const l = load && load.data[i]; if (!l) return null; let e = 0, any = false; for (const p of pts) if (EE.has(p.name) && p.data[i] != null) { e += p.data[i]; any = true; } return any ? Math.round(e / l * 1000) / 10 : null; });
  pts.push({ name: 'Renewable share of load', data: share });
  return { unix_seconds: times, production_types: pts, quelle: 'SMARD' };
}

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
const FQ = { t: [], v: [], fetchedAt: 0, blockedUntil: 0, pending: null, last: '' };
async function refreshFreq() {
  const nowMs = Date.now();
  if (nowMs - FQ.fetchedAt < 10000 || nowMs < FQ.blockedUntil) return;
  if (FQ.pending) return FQ.pending;
  FQ.pending = (async () => {
    FQ.fetchedAt = nowMs;
    const now = Math.floor(nowMs / 1000);
    const from = FQ.t.length ? Math.max(now - 900, FQ.t[FQ.t.length - 1] - 30) : now - 900;
    try {
      const r = await fetch(`${UPSTREAM}/v2/frequency?start=${from}&end=${now}`, { headers: { 'Accept': 'application/json', 'User-Agent': 'energie-lagebild-proxy' } });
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
      FQ.t = keys; FQ.v = keys.map((t) => m.get(t));
    } catch (e) { FQ.last = 'Fehler ' + e.message; } finally { FQ.pending = null; }
  })();
  return FQ.pending;
}

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== 'GET') return new Response('Nur GET', { status: 405, headers: cors(origin) });

    let res;
    if (url.pathname === '/frequenz') {
      const s = Math.min(900, Math.max(10, parseInt(url.searchParams.get('s') || '300', 10) || 300));
      await refreshFreq();
      const cut = Math.floor(Date.now() / 1000) - s; let i0 = 0; while (i0 < FQ.t.length && FQ.t[i0] < cut) i0++;
      const body = JSON.stringify({ unix_seconds: FQ.t.slice(i0), data: FQ.v.slice(i0), fetched: Math.floor(FQ.fetchedAt / 1000), upstream: FQ.last });
      res = new Response(body, { status: FQ.t.length ? 200 : 503, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
    } else if (url.pathname === '/smard/mix') {
      const now = Math.floor(Date.now() / 1000);
      const end = Math.min(now + 3600, parseInt(url.searchParams.get('end') || '0', 10) || now);
      const start = Math.max(end - 3 * 86400, parseInt(url.searchParams.get('start') || '0', 10) || end - 86400);
      try { res = new Response(JSON.stringify(await smardMix(start, end)), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' } }); }
      catch (e) { res = new Response(JSON.stringify({ error: String(e.message || e) }), { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8' } }); }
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
