/* „Aktuelle Last“ für einzelne Kraftwerksblöcke. Messwerte je Block veröffentlicht niemand in Echtzeit (ENTSO-E erst nach fünf Tagen),
   deshalb eine Schätzung nach der Einsatzreihenfolge am Strommarkt: Ein Block läuft, wenn der Börsenpreis der laufenden Viertelstunde seine Kosten
   für Brennstoff und CO₂ deckt. Daten: data/dayahead.json, data/kennzahlen.json, data/strommix.json (scripts/update.py, stündlich).

   So bekommt ein Block den Knopf: Eintrag in BLOECKE anlegen und in kraftwerk.js `X.ctl.last = () => lastJetzt('<id>')` setzen. Der Regler muss die Last in % führen.

   pn = Nettoleistung in MW, min = Mindestlast in % (wie im Betriebsmodell der Anlage), eta = Wirkungsgrad bei Volllast (Heizwert),
   ef = CO₂ je MWh Brennstoff (Heizwert), brenn(k) = Brennstoffkosten je MWh Heizwert, halten = so viele Stunden vor und zurück zählt der Preis,
   bevor der Block abfährt, waerme = liefert Fernwärme und bleibt in der Heizzeit mindestens auf Mindestlast,
   flotte = installierte Leistung aller Blöcke dieser Art in GW: Laufen davon mindestens 30 %, steht auch ein moderner Block nicht still */
export const LAST_QUELLEN = {
  lpreis: ['Energy-Charts, Day-Ahead-Preis', 'https://www.energy-charts.info/charts/price_spot_market/chart.htm?l=de&c=DE'],
};
const BLOECKE = {
  gas: { pn: 595, min: 55, eta: 0.615, ef: 0.201, brenn: (k) => k.ttf / 0.902, was: 'Gas und CO₂', reihe: 'gas', alle: 'Alle deutschen Gaskraftwerke', halten: 4, waerme: true }, // TTF gilt je MWh Brennwert, Heizwert = 90,2 %
  kohle: { pn: 965, min: 50, eta: 0.43, ef: 0.407, brenn: () => 5, was: 'Braunkohle und CO₂', reihe: 'bk', alle: 'Alle deutschen Braunkohlekraftwerke', halten: 12, flotte: 14.8 }, // 5 €/MWh: angenommene Kosten aus dem eigenen Tagebau
};

const teile = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const jetztBerlin = () => { const [tag, zeit] = teile.format(new Date()).split(' '); return { tag, zeit, monat: +tag.slice(5, 7) }; };
const n0 = (x) => Math.round(x).toLocaleString('de-DE'), n1 = (x) => x.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

let daten = null, geholt = 0;
async function lade() {
  if (daten && Date.now() - geholt < 15 * 6e4) return daten;
  const hol = async (n) => { const r = await fetch(`data/${n}.json?v=${Math.floor(Date.now() / 6e4)}`, { cache: 'no-cache' }); if (!r.ok) throw new Error(n + ': HTTP ' + r.status); return r.json(); };
  const [preis, kenn, mix] = await Promise.all([hol('dayahead'), hol('kennzahlen'), hol('strommix').catch(() => null)]);
  daten = { preis, kenn, mix }; geholt = Date.now(); return daten;
}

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

/* Liefert { v: Last in %, mw, text, mehr, stand } für jetzt oder wirft, wenn Preise für heute fehlen */
export async function lastJetzt(id) {
  const B = BLOECKE[id], D = await lade(), t = jetztBerlin();
  /* nach Mitternacht gilt der am Vortag gespeicherte Satz "morgen" */
  const M = D.preis.morgen, T0 = M && M.datum === t.tag ? M : D.preis, P = T0.rows || [];
  if (T0.datum !== t.tag) { geholt = 0; throw new Error('Strompreise für heute fehlen'); }
  const k = (n) => { const z = D.kenn.find((x) => x.id === n); if (!z || !(z.wert > 0)) throw new Error(n + ' fehlt'); return z.wert; };
  const min = (z) => +z.slice(0, 2) * 60 + +z.slice(3, 5), T = min(t.zeit), nah = P.filter((x) => x.preis != null && min(x.zeit) <= T).pop();
  if (!nah) throw new Error('Strompreis fehlt');
  const um = P.filter((x) => x.preis != null && Math.abs(min(x.zeit) - T) <= B.halten * 60), umfeld = um.reduce((a, x) => a + x.preis, 0) / um.length;
  const S = D.mix && D.mix.series, letzte = S && S.length && String(D.mix.stand || '').slice(0, 10) === t.tag ? S[S.length - 1] : null;
  const kosten = (B.brenn({ ttf: id === 'gas' ? k('ttf') : 0 }) + k('co2') * B.ef) / B.eta, { v, warum } = schaetze(B, nah.preis, kosten, umfeld, t.monat, letzte ? letzte[B.reihe] : 0);
  return { v, mw: B.pn * v / 100, stand: D.preis.stand, zeit: nah.zeit,
    text: v ? `rund ${n0(v)} %, etwa ${n0(Math.round(B.pn * v / 500) * 5)} MW` : 'Block steht vermutlich still',
    mehr: `Börsenstrom kostet gerade ${n0(nah.preis)} € je Megawattstunde, ${B.was} kosten den Block rund ${n0(kosten)} €. ${warum}` + (letzte && letzte[B.reihe] > 0 ? ` ${B.alle} zusammen lieferten um ${letzte.t} Uhr ${n1(letzte[B.reihe])} GW.` : '') };
}
