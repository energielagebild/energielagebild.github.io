/*
 * Energie-Lagebild – Live-Proxy (Cloudflare Worker)
 *
 * Energy-Charts erlaubt Browser-Abfragen nur von der eigenen Domain (CORS).
 * Dieser Worker holt die Daten serverseitig ab und gibt sie mit passenden
 * CORS-Kopfzeilen an die Website weiter. Er speichert nichts und braucht
 * keine Schlüssel.
 *
 *   /frequenz?s=300   Netzfrequenz, letzte s Sekunden (10–900), ~1 s Cache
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

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== 'GET') return new Response('Nur GET', { status: 405, headers: cors(origin) });

    let res;
    if (url.pathname === '/frequenz') {
      const s = Math.min(900, Math.max(10, parseInt(url.searchParams.get('s') || '300', 10) || 300));
      const now = Math.floor(Date.now() / 1000);
      res = await upstream(`${UPSTREAM}/v2/frequency?start=${now - s}&end=${now}`, 1);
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
