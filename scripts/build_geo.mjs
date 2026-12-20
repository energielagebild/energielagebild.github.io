// Erzeugt assets/geo.json: Länder Europas (50m, mit ISO-Kürzel) und die übrige Landmasse (110m) für den Globus.
// Aufruf: npm install && npm run geo
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
import { presimplify, simplify, quantile } from 'topojson-simplify';

const load = (f) => JSON.parse(readFileSync(new URL(`../node_modules/world-atlas/${f}`, import.meta.url)));
const ISO = { 8: 'AL', 40: 'AT', 56: 'BE', 70: 'BA', 100: 'BG', 112: 'BY', 191: 'HR', 196: 'CY', 203: 'CZ', 208: 'DK', 233: 'EE', 246: 'FI', 250: 'FR', 276: 'DE', 300: 'GR', 348: 'HU', 352: 'IS', 372: 'IE', 380: 'IT', 428: 'LV', 440: 'LT', 442: 'LU', 498: 'MD', 499: 'ME', 528: 'NL', 807: 'MK', 578: 'NO', 616: 'PL', 620: 'PT', 642: 'RO', 688: 'RS', 703: 'SK', 705: 'SI', 724: 'ES', 752: 'SE', 756: 'CH', 804: 'UA', 826: 'GB', 643: 'RU', 792: 'TR', 0: 'XK' };
const DE = { AL: 'Albanien', AT: 'Österreich', BE: 'Belgien', BA: 'Bosnien und Herzegowina', BG: 'Bulgarien', BY: 'Belarus', HR: 'Kroatien', CY: 'Zypern', CZ: 'Tschechien', DK: 'Dänemark', EE: 'Estland', FI: 'Finnland', FR: 'Frankreich', DE: 'Deutschland', GR: 'Griechenland', HU: 'Ungarn', IS: 'Island', IE: 'Irland', IT: 'Italien', LV: 'Lettland', LT: 'Litauen', LU: 'Luxemburg', MD: 'Moldau', ME: 'Montenegro', NL: 'Niederlande', MK: 'Nordmazedonien', NO: 'Norwegen', PL: 'Polen', PT: 'Portugal', RO: 'Rumänien', RS: 'Serbien', SK: 'Slowakei', SI: 'Slowenien', ES: 'Spanien', SE: 'Schweden', CH: 'Schweiz', UA: 'Ukraine', GB: 'Vereinigtes Königreich', RU: 'Russland', TR: 'Türkei', XK: 'Kosovo' };
// Koordinaten auf 0,01° runden (≈ 1 km), doppelte Punkte und zu kleine Ringe entfernen
const ring = (r, k) => { const o = []; r.forEach(([x, y]) => { const p = [Math.round(x * k) / k, Math.round(y * k) / k]; const q = o[o.length - 1]; if (!q || q[0] !== p[0] || q[1] !== p[1]) o.push(p); }); return o.length >= 4 ? o : null; };
const poly = (p, k) => { const rs = p.map((r) => ring(r, k)); return rs[0] ? rs.filter(Boolean) : null; };
const geom = (g, k) => g.type === 'Polygon' ? { type: 'Polygon', coordinates: poly(g.coordinates, k) } : { type: 'MultiPolygon', coordinates: g.coordinates.map((p) => poly(p, k)).filter(Boolean) };

const c10 = load('countries-10m.json');
// 10m-Grenzen, vereinfacht: so detailliert wie nötig, Datei bleibt klein
const c50 = simplify(presimplify(c10), quantile(presimplify(c10), +(process.env.GEO_Q || .18)));
const countries = feature(c50, c50.objects.countries).features
  .filter((f) => ISO[+f.id] !== undefined || f.properties.name === 'Kosovo')
  .map((f) => { const id = ISO[+f.id] || 'XK'; return { type: 'Feature', id, properties: { name: DE[id] || f.properties.name }, geometry: geom(f.geometry, 100) }; });
const l110 = load('land-110m.json');
const land = feature(l110, l110.objects.land);
land.features.forEach((f) => { f.geometry = geom(f.geometry, 10); });
writeFileSync(new URL('../assets/geo.json', import.meta.url), JSON.stringify({ countries, land: land.features[0].geometry }));
console.log('Länder:', countries.length);
