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
 */
const UPSTREAM = 'https://api.energy-charts.info';
const ALLOWED_ORIGINS = [
  'https://toms865.github.io',
  'http://localhost:8767',
];
const PASS = { '/ec/public_power': 300, '/ec/price': 300 };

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
    } else if (PASS[url.pathname]) {
      const q = new URLSearchParams();
      for (const k of ['country', 'bzn', 'start', 'end']) { const v = url.searchParams.get(k); if (v && /^[\w:.+-]{1,40}$/.test(v)) q.set(k, v); }
      res = await upstream(`${UPSTREAM}${url.pathname.slice(3)}?${q}`, PASS[url.pathname]);
    } else {
      return new Response('Nicht gefunden', { status: 404, headers: cors(origin) });
    }
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors(origin))) h.set(k, v);
    return new Response(res.body, { status: res.status, headers: h });
  },
};
