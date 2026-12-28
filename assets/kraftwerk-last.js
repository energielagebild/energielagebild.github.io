/* „Aktuelle Last“ für einzelne Kraftwerksblöcke. Zuerst zählt der Messwert des Blocks (data/bloecke.json, von SMARD), wenn er höchstens
   drei Stunden alt ist. Betreiber müssen ihn aber erst fünf Tage nach dem Betrieb melden. Solange nichts Aktuelles da ist, gilt eine Schätzung
   nach der Einsatzreihenfolge am Strommarkt, auf der Seite als geschätzt beschriftet, mit dem letzten Messwert daneben: Ein Block läuft, wenn
   der Börsenpreis der laufenden Viertelstunde seine Kosten für Brennstoff und CO₂ deckt.
   Daten: data/bloecke.json, data/dayahead.json, data/kennzahlen.json, data/strommix.json (scripts/update.py, stündlich).

   So bekommt ein Block den Knopf: Eintrag in BLOECKE anlegen und in kraftwerk.js `X.ctl.last = () => lastJetzt('<id>')` setzen. Der Regler muss die Last in % führen.
   Für den Messwert die SMARD-Nummer des Blocks unter demselben Namen in scripts/update.py (SMARD_BLOECKE) eintragen.

   pn = Nettoleistung in MW, min = Mindestlast in % (wie im Betriebsmodell der Anlage), eta = Wirkungsgrad bei Volllast (Heizwert),
   ef = CO₂ je MWh Brennstoff (Heizwert), brenn(k) = Brennstoffkosten je MWh Heizwert, halten = so viele Stunden vor und zurück zählt der Preis,
   bevor der Block abfährt, waerme = liefert Fernwärme und bleibt in der Heizzeit mindestens auf Mindestlast,
   flotte = installierte Leistung aller Blöcke dieser Art in GW: Laufen davon mindestens 30 %, steht auch ein moderner Block nicht still */
export const LAST_QUELLEN = {
  lpreis: ['Energy-Charts, Day-Ahead-Preis', 'https://www.energy-charts.info/charts/price_spot_market/chart.htm?l=de&c=DE'],
  lblock: ['SMARD, Kraftwerksdaten', 'https://www.smard.de/home/downloadcenter/download-kraftwerksdaten'],
};
const FRISCH = 3 * 3600; // s, wie MIX_FRISCH in app.js
const BLOECKE = {
  gas: { pn: 595, min: 55, eta: 0.615, ef: 0.201, brenn: (k) => k.ttf / 0.902, was: 'Gas und CO₂', reihe: 'gas', alle: 'Alle deutschen Gaskraftwerke', halten: 4, waerme: true }, // TTF gilt je MWh Brennwert, Heizwert = 90,2 %
  kohle: { pn: 965, min: 50, eta: 0.43, ef: 0.407, brenn: () => 5, was: 'Braunkohle und CO₂', reihe: 'bk', alle: 'Alle deutschen Braunkohlekraftwerke', halten: 12, flotte: 14.8 }, // 5 €/MWh: angenommene Kosten aus dem eigenen Tagebau
};

const teile = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const jetztBerlin = () => { const [tag, zeit] = teile.format(new Date()).split(' '); return { tag, zeit, monat: +tag.slice(5, 7) }; };
const n0 = (x) => Math.round(x).toLocaleString('de-DE'), n1 = (x) => x.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const speicher = {}; // je Datei { zeit, inhalt }
async function hol(n) {
  const s = speicher[n]; if (s && Date.now() - s.zeit < 15 * 6e4) return s.inhalt;
  const r = await fetch(`data/${n}.json?v=${Math.floor(Date.now() / 6e4)}`, { cache: 'no-cache' }); if (!r.ok) throw new Error(n + ': HTTP ' + r.status);
  const inhalt = await r.json(); speicher[n] = { zeit: Date.now(), inhalt }; return inhalt;
}
async function lade() {
  const [preis, kenn, mix] = await Promise.all([hol('dayahead'), hol('kennzahlen'), hol('strommix').catch(() => null)]);
  return { preis, kenn, mix };
}

const datum = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: 'numeric', month: 'long' });
const uhr = (t) => teile.format(new Date(t * 1000)).slice(11);
/* Letzter Messwert des Blocks { v, mw, bis, frisch, tag, zeit } oder null */
async function gemessen(id) {
  const D = await hol('bloecke').catch(() => null), m = D && D.bloecke && D.bloecke[id]; if (!m || !(m.bis > 0) || !Number.isFinite(m.mw)) return null;
  const alter = Date.now() / 1000 - m.bis, mw = Math.max(0, m.mw), v = Math.min(100, Math.round(mw / BLOECKE[id].pn * 100));
  return { v, mw, frisch: alter <= FRISCH, tag: datum.format(new Date(m.von * 1000)), zeit: uhr(m.von) };
}
const lage = (v, mw, still = 'Block steht still') => (v ? `${n0(v)}\u00a0%, ${n0(mw)}\u00a0MW` : still);

/* Last in % aus Preis und Kosten; umfeld = mittlerer Preis der Stunden davor und danach */
export function schaetze(B, preis, kosten, umfeld, monat, gw) {
  const r = preis / kosten;
  if (r >= 1.1) return { v: 100, warum: 'Er verdient daran und läuft vermutlich mit voller Last.' };
  if (r >= 0.95) return { v: Math.round(B.min + (100 - B.min) * (r - 0.95) / 0.15), warum: 'Das hält sich etwa die Waage, vermutlich läuft er gedrosselt.' };
  if (umfeld >= kosten) return { v: B.min, warum: 'Das lohnt sich gerade nicht, davor oder danach aber schon. Vermutlich überbrückt er die Zeit mit Mindestlast.' };
  if (B.waerme && (monat >= 10 || monat <= 4) && r >= 0.5) return { v: B.min, warum: 'Das lohnt sich nicht, doch die Stadt braucht Fernwärme. Vermutlich läuft er mit Mindestlast.' };
  if (B.flotte && gw >= 0.3 * B.flotte) return { v: B.min, warum: 'Das lohnt sich gerade nicht. Abfahren und neu starten wäre aber teuer, vermutlich läuft er mit Mindestlast.' };
  return { v: 0, warum: 'Das lohnt sich nicht, vermutlich steht er still.' };
}

/* Liefert { v: Last in %, mw, text, gemessen, zeit } für jetzt, bei einer Schätzung auch mehr, quelle und letzte = letzter Messwert als Text.
   Wirft, wenn weder ein aktueller Messwert noch Preise für heute da sind */
export async function lastJetzt(id) {
  const M0 = await gemessen(id);
  if (M0 && M0.frisch) return { v: M0.v, mw: M0.mw, gemessen: true, zeit: M0.zeit, text: lage(M0.v, M0.mw) };
  const B = BLOECKE[id], D = await lade(), t = jetztBerlin();
  /* nach Mitternacht gilt der am Vortag gespeicherte Satz "morgen" */
  const M = D.preis.morgen, T0 = M && M.datum === t.tag ? M : D.preis, P = T0.rows || [];
  if (T0.datum !== t.tag) { delete speicher.dayahead; throw new Error('Strompreise für heute fehlen'); }
  const k = (n) => { const z = D.kenn.find((x) => x.id === n); if (!z || !(z.wert > 0)) throw new Error(n + ' fehlt'); return z.wert; };
  const min = (z) => +z.slice(0, 2) * 60 + +z.slice(3, 5), T = min(t.zeit), nah = P.filter((x) => x.preis != null && min(x.zeit) <= T).pop();
  if (!nah) throw new Error('Strompreis fehlt');
  const um = P.filter((x) => x.preis != null && Math.abs(min(x.zeit) - T) <= B.halten * 60), umfeld = um.reduce((a, x) => a + x.preis, 0) / um.length;
  const S = D.mix && D.mix.series, letzte = S && S.length && String(D.mix.stand || '').slice(0, 10) === t.tag ? S[S.length - 1] : null;
  const kosten = (B.brenn({ ttf: id === 'gas' ? k('ttf') : 0 }) + k('co2') * B.ef) / B.eta, { v, warum } = schaetze(B, nah.preis, kosten, umfeld, t.monat, letzte ? letzte[B.reihe] : 0);
  return { v, mw: B.pn * v / 100, gemessen: false, zeit: nah.zeit, quelle: D.preis.quelle, letzte: M0 ? `${M0.tag}, ${M0.zeit} Uhr: ${lage(M0.v, M0.mw, 'Block stand still')}` : '',
    text: v ? `rund ${n0(v)}\u00a0%, etwa ${n0(Math.round(B.pn * v / 500) * 5)}\u00a0MW` : 'Block steht vermutlich still',
    mehr: `Börsenstrom kostet gerade ${n0(nah.preis)} € je Megawattstunde, ${B.was} kosten den Block rund ${n0(kosten)} €. ${warum}` + (letzte && letzte[B.reihe] > 0 ? ` ${B.alle} zusammen lieferten um ${letzte.t} Uhr ${n1(letzte[B.reihe])} GW.` : '') };
}
