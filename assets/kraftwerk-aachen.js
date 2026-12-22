/* Aktuelles Wetter in Aachen für die 3D-Modelle (data/aachen.json, siehe scripts/update.py Abschnitt 17).
   Stundenwerte des Wettermodells ICON (DWD) über Open-Meteo, der Browser rechnet auf die aktuelle Minute um. Modellwerte, keine Messwerte. */
export const AACHEN_QUELLEN = {
  icon: ['Deutscher Wetterdienst, Wettermodell ICON', 'https://www.dwd.de/'],
  om: ['Open-Meteo (CC BY 4.0)', 'https://open-meteo.com/'],
};
const tag = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric' });
const uhr = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' });
export const uhrzeit = (t) => uhr.format(new Date(t * 1000));

let daten = null, geholt = 0;
async function lade() {
  if (daten && Date.now() - geholt < 15 * 6e4) return daten;
  const r = await fetch(`data/aachen.json?v=${Math.floor(Date.now() / 6e4)}`, { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status);
  daten = await r.json(); geholt = Date.now(); return daten;
}

/* Windgeschwindigkeit in Höhe h (m über Grund) aus den Modellhöhen 10, 120 und 180 m, dazwischen Potenzgesetz */
function windIn(w, h) {
  const [[h0, v0], [h1, v1]] = h <= 120 ? [[10, w.w10], [120, w.w120]] : [[120, w.w120], [180, w.w180]];
  if (v0 < 0.3 || v1 < 0.3) return Math.max(0, v0 + (v1 - v0) * (h - h0) / (h1 - h0));
  return v0 * Math.pow(h / h0, Math.log(v1 / v0) / Math.log(h1 / h0));
}

/* Sonnenstand über Aachen (Näherung nach dem Astronomical Almanac, auf etwa 0,1° genau): Höhe und Azimut in rad, Azimut 0 = Süden, positiv = Westen */
function sonne(t, [lon, lat]) {
  const r = Math.PI / 180, n = t / 86400 - 10957.5, L = 280.46 + 0.9856474 * n, a = (357.528 + 0.9856003 * n) * r, l = (L + 1.915 * Math.sin(a) + 0.02 * Math.sin(2 * a)) * r, e = 23.439 * r;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dek = Math.asin(Math.sin(e) * Math.sin(l)), H = (280.46062 + 360.98564737 * n + lon) * r - ra, b = lat * r;
  return { hoehe: Math.asin(Math.sin(b) * Math.sin(dek) + Math.cos(b) * Math.cos(dek) * Math.cos(H)), azimut: Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(b) - Math.tan(dek) * Math.cos(b)) };
}

/* Wetter zum Zeitpunkt t (Unix-Sekunden): Temperatur t in °C, g = Einstrahlung waagerecht und gti = auf 20° nach Süden geneigte Module in W/m²,
   dni = direkte Strahlung senkrecht zur Sonne in W/m², sonne = { hoehe, azimut } in rad, p = Luftdruck in hPa, rho = Luftdichte in kg/m³, d = Windrichtung in Grad, wind(h) = Wind in m/s in der Höhe h, dunkel = Sonne unter dem Horizont */
function wetter(D, t) {
  const x = (t - D.t0) / 3600, i = Math.min(D.n - 2, Math.floor(x)), f = Math.min(1, x - i), w = { zeit: t, stand: D.stand, ort: D.ort };
  for (const k of ['t', 'g', 'gti', 'dni', 'p', 'w10', 'w120', 'w180']) if (D[k]) w[k] = D[k][i] + (D[k][i + 1] - D[k][i]) * f;
  w.d = (D.d[i] + ((D.d[i + 1] - D.d[i] + 540) % 360 - 180) * f + 360) % 360;
  w.rho = w.p * 100 / (287.05 * (w.t + 273.15)); w.wind = (h) => windIn(w, h); w.dunkel = w.g < 2; w.sonne = sonne(t, D.ll);
  return w;
}

/* Liefert das Wetter für jetzt und den Verlauf des heutigen Tages (0 bis 24 Uhr, alle 15 Minuten) */
export async function aachen() {
  const D = await lade(), t = Date.now() / 1000;
  if (t < D.t0 || t > D.t0 + (D.n - 1) * 3600) throw new Error('Wetterdaten für Aachen sind veraltet');
  const heute = [], h = tag.format(new Date());
  for (let q = D.t0; q <= D.t0 + (D.n - 1) * 3600; q += 900) if (tag.format(new Date(q * 1000)) === h) heute.push(wetter(D, q));
  return { ...wetter(D, t), heute };
}
