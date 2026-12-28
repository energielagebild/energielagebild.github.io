/* Meldungen: Hinweise mit kurzen Tönen, solange die Seite offen ist.
   app.js ruft start() einmal auf, daten(S) nach jeder Aktualisierung und frequenz(rows) nach jedem Messpaket.
   Einstellungen, Verlauf und gemerkte Werte liegen nur im Browser (localStorage). */

const K = 'lagebild-meldungen';
const lies = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(`${K}-${k}`) || '{}') }; } catch (e) { return { ...d }; } };
const merke = (k, v) => { try { localStorage.setItem(`${K}-${k}`, JSON.stringify(v)); } catch (e) { /* privat */ } };

const ARTEN = {
  frequenz: { t: 'Netzfrequenz', d: 'Unter 49,90 oder über 50,10 Hz', ton: 'tief', c: 'var(--rot,#ff5a54)', ic: 'welle', ziel: '#jetzt', rang: 4 },
  wichtig: { t: 'Wichtige Nachrichten', d: 'Zur Energieversorgung in Deutschland', ton: 'wichtig', c: 'var(--weiss,#ffffff)', ic: 'achtung', ziel: '#news', rang: 3 },
  news: { t: 'Alle anderen Nachrichten', d: 'Gesammelt, sobald neue da sind', ton: 'kurz', c: 'var(--weiss,#ffffff)', ic: 'zeitung', ziel: '#news', rang: 1 },
  preis: { t: 'Börsenstrompreis', d: 'Negativ oder ab 250 €/MWh', ton: 'kurz', c: 'var(--weiss,#ffffff)', ic: 'kurve', ziel: '#jetzt', rang: 2 },
  oeko: { t: 'Ökostrom', d: 'Unter 20 % oder ab 80 % der Last', ton: 'kurz', c: 'var(--green,#3ddc74)', ic: 'kurve', ziel: '#jetzt', rang: 2 },
  gas: { t: 'Gasspeicher', d: 'Alle 5 Prozentpunkte', ton: 'kurz', c: 'var(--weiss,#ffffff)', ic: 'kurve', ziel: '#maerkte', rang: 2 },
  zahlen: { t: 'Weitere Zahlen', d: 'Gas- und Ölpreis ab 5 % Sprung, Sprit, neue Jahreswerte', ton: 'kurz', c: 'var(--weiss,#ffffff)', ic: 'kurve', ziel: '#maerkte', rang: 2 },
};
const OPT0 = { an: true, ton: true, laut: 60, system: false, aus: [] };
const MEM0 = { zuletzt: 0, news: null, werte: {} };

/* Phosphor Icons, duotone (MIT) */
const ICONS = {
  glocke: ['M208,192H48a8,8,0,0,1-6.88-12C47.71,168.6,56,139.81,56,104a72,72,0,0,1,144,0c0,35.82,8.3,64.6,14.9,76A8,8,0,0,1,208,192Z', 'M221.8,175.94C216.25,166.38,208,139.33,208,104a80,80,0,1,0-160,0c0,35.34-8.26,62.38-13.81,71.94A16,16,0,0,0,48,200H88.81a40,40,0,0,0,78.38,0H208a16,16,0,0,0,13.8-24.06ZM128,216a24,24,0,0,1-22.62-16h45.24A24,24,0,0,1,128,216ZM48,184c7.7-13.24,16-43.92,16-80a64,64,0,1,1,128,0c0,36.05,8.28,66.73,16,80Z'],
  stumm: ['M208,192H48a8,8,0,0,1-6.88-12C47.71,168.6,56,139.81,56,104a72,72,0,0,1,144,0c0,35.82,8.3,64.6,14.9,76A8,8,0,0,1,208,192Z', 'M53.92,34.62A8,8,0,1,0,42.08,45.38L58.82,63.8A79.59,79.59,0,0,0,48,104c0,35.34-8.26,62.38-13.81,71.94A16,16,0,0,0,48,200H88.8a40,40,0,0,0,78.4,0h15.44l19.44,21.38a8,8,0,1,0,11.84-10.76ZM128,216a24,24,0,0,1-22.62-16h45.24A24,24,0,0,1,128,216ZM48,184c7.7-13.24,16-43.92,16-80a63.65,63.65,0,0,1,6.26-27.62L168.09,184Zm166-4.73a8.13,8.13,0,0,1-2.93.55,8,8,0,0,1-7.44-5.08C196.35,156.19,192,129.75,192,104A64,64,0,0,0,96.43,48.31a8,8,0,0,1-7.9-13.91A80,80,0,0,1,208,104c0,35.35,8.05,58.59,10.52,64.88A8,8,0,0,1,214,179.25Z'],
  laut: ['M80,88v80H32a8,8,0,0,1-8-8V96a8,8,0,0,1,8-8Z', 'M155.51,24.81a8,8,0,0,0-8.42.88L77.25,80H32A16,16,0,0,0,16,96v64a16,16,0,0,0,16,16H77.25l69.84,54.31A8,8,0,0,0,160,224V32A8,8,0,0,0,155.51,24.81ZM32,96H72v64H32ZM144,207.64,88,164.09V91.91l56-43.55Zm54-106.08a40,40,0,0,1,0,52.88,8,8,0,0,1-12-10.58,24,24,0,0,0,0-31.72,8,8,0,0,1,12-10.58ZM248,128a79.9,79.9,0,0,1-20.37,53.34,8,8,0,0,1-11.92-10.67,64,64,0,0,0,0-85.33,8,8,0,1,1,11.92-10.67A79.83,79.83,0,0,1,248,128Z'],
  welle: ['M232,128c-52,110.85-78,55.43-104,0ZM24,128H128C102,72.57,76,17.15,24,128Z', 'M239.24,131.4c-22,46.8-41.4,68.6-61.2,68.6-25.1,0-40.73-33.32-57.28-68.6C107.7,103.56,92.9,72,78,72c-16.4,0-36.31,37.21-46.72,59.4a8,8,0,0,1-14.48-6.8C38.71,77.8,58.16,56,78,56c25.1,0,40.73,33.32,57.28,68.6C148.3,152.44,163.1,184,178,184c16.4,0,36.31-37.21,46.72-59.4a8,8,0,0,1,14.48,6.8Z'],
  achtung: ['M224,128a96,96,0,1,1-96-96A96,96,0,0,1,224,128Z', 'M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm-8-80V80a8,8,0,0,1,16,0v56a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,172Z'],
  zeitung: ['M224,64V184a16,16,0,0,1-16,16H32a16,16,0,0,0,16-16V64a8,8,0,0,1,8-8H216A8,8,0,0,1,224,64Z', 'M88,112a8,8,0,0,1,8-8h80a8,8,0,0,1,0,16H96A8,8,0,0,1,88,112Zm8,40h80a8,8,0,0,0,0-16H96a8,8,0,0,0,0,16ZM232,64V184a24,24,0,0,1-24,24H32A24,24,0,0,1,8,184.11V88a8,8,0,0,1,16,0v96a8,8,0,0,0,16,0V64A16,16,0,0,1,56,48H216A16,16,0,0,1,232,64Zm-16,0H56V184a23.84,23.84,0,0,1-1.37,8H208a8,8,0,0,0,8-8Z'],
  kurve: ['M224,64V208H32V48H208A16,16,0,0,1,224,64Z', 'M232,208a8,8,0,0,1-8,8H32a8,8,0,0,1-8-8V48a8,8,0,0,1,16,0V156.69l50.34-50.35a8,8,0,0,1,11.32,0L128,132.69,180.69,80H160a8,8,0,0,1,0-16h40a8,8,0,0,1,8,8v40a8,8,0,0,1-16,0V91.31l-58.34,58.35a8,8,0,0,1-11.32,0L96,123.31l-56,56V200H224A8,8,0,0,1,232,208Z'],
  zu: ['', 'M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z']
};

const nf = (v, d = 0) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v).replace('-', '−');
const uhr = (ms, s) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', ...(s ? { second: '2-digit' } : {}) }).format(ms);
const tag = (ms) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(ms);
const el = (n, cls, txt) => { const e = document.createElement(n); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const knopf = (cls, txt) => { const b = el('button', cls, txt); b.type = 'button'; return b; };
function icon(name) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 256 256'); s.setAttribute('fill', 'currentColor'); s.setAttribute('aria-hidden', 'true');
  ICONS[name].forEach((d, i) => { if (!d) return; const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); if (!i) p.setAttribute('opacity', '.2'); s.append(p); });
  return s;
}

/* ---------------- Töne ----------------
   Alles wird im Browser erzeugt, keine Tondateien. Eigene Töne haben nur Netzfrequenz und wichtige
   Nachrichten, alles andere teilt sich den kurzen. Jede Note: Beginn, Dauer (s), Frequenz (Hz), Lautstärke. */
const KLANG = {
  tief: { teil: [[1, 1], [2, .35], [3, .12]], n: [[0, .34, 659.3, .9], [.17, .34, 523.3, .9], [.34, .75, 392, 1]] },
  hoch: { teil: [[1, 1], [2, .35], [3, .12]], n: [[0, .34, 392, .9], [.17, .34, 523.3, .9], [.34, .75, 659.3, 1]] },
  wichtig: { teil: [[1, 1], [2.76, .22], [5.4, .07]], n: [[0, .9, 784, .9], [.2, 1.1, 1174.7, .8]] },
  kurz: { teil: [[1, 1], [4, .18]], n: [[0, .22, 523.3, .8], [.11, .3, 784, .8]] },
};
/* Setzt einen Ton ab Zeitpunkt t in einen (Offline-)AudioContext, gibt sein Ende zurück */
export function klinge(ctx, ziel, name, t) {
  let ende = t;
  KLANG[name].n.forEach(([ab, dauer, hz, vol]) => KLANG[name].teil.forEach(([m, a]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), s = t + ab, d = dauer / Math.sqrt(m);
    o.frequency.value = hz * m;
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol * a * .4, s + .006); g.gain.exponentialRampToValueAtTime(.0001, s + d);
    o.connect(g).connect(ziel); o.start(s); o.stop(s + d + .02); ende = Math.max(ende, s + d);
  }));
  return ende;
}
let ctx = null, spielt = 0;
/* Browser erlauben Ton erst nach einer Eingabe auf der Seite. Vorher bleibt eine Meldung stumm. */
const frei = () => !!ctx && ctx.state !== 'closed';
function entsperren() {
  if (ctx) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try { ctx = new A(); ctx.resume().then(ruhen); } catch (e) { ctx = null; }
}
/* zwischen den Tönen schläft die Tonausgabe */
const ruhen = () => { if (!spielt) ctx.suspend(); };
async function spiele(name) {
  entsperren(); if (!frei()) return;
  spielt++;
  try {
    await ctx.resume();
    const g = ctx.createGain(); g.gain.value = (opt.laut / 100) ** 1.6 * 1.4; g.connect(ctx.destination);
    const ende = klinge(ctx, g, name, ctx.currentTime + .03);
    setTimeout(() => { g.disconnect(); spielt--; ruhen(); }, (ende - ctx.currentTime + .3) * 1000);
  } catch (e) { spielt--; console.info('Ton nicht möglich.', e); }
}

/* ---------------- Zustand ---------------- */
let opt = lies('opt', OPT0), mem = lies('mem', MEM0), fq = lies('frequenz', {}), verlauf = lies('verlauf', { l: [], neu: 0 });
let gestartet = false, erste = true;
const will = (art) => opt.an && !opt.aus.includes(art);

/* Meldungen eines Durchgangs sammeln: höchstens ein Ton, der wichtigste */
let korb = [], korbT = 0;
function melde(m) {
  const a = ARTEN[m.art]; if (!will(m.art)) return;
  if (verlauf.l.some((x) => x.id === m.id)) return;
  verlauf.l.unshift({ id: m.id, art: m.art, titel: m.titel, text: m.text || '', url: m.url || null, ziel: m.ziel || a.ziel, at: Date.now() });
  verlauf.l.length = Math.min(verlauf.l.length, 30); verlauf.neu++; merke('verlauf', verlauf); zeichne();
  if (m.leise) return;
  korb.push({ ...verlauf.l[0], ton: m.ton || a.ton, rang: a.rang });
  clearTimeout(korbT); korbT = setTimeout(ausgeben, 60);
}
function ausgeben() {
  const l = korb.sort((a, b) => b.rang - a.rang); korb = []; if (!l.length) return;
  const mitTon = opt.ton && opt.laut > 0 && frei();
  if (mitTon) spiele(l[0].ton);
  if (tafel.hidden) l.slice(0, 3).reverse().forEach(zeigeHinweis); /* sonst steht sie schon in der offenen Tafel */
  if (opt.system && 'Notification' in window && Notification.permission === 'granted' && (document.hidden || !document.hasFocus())) l.slice(0, 3).forEach((m, i) => {
    try {
      const n = new Notification(m.titel, { body: m.text, tag: m.id, icon: 'assets/icon-180.png', silent: mitTon || !opt.ton || i > 0 });
      n.onclick = () => { window.focus(); gehe(m); n.close(); };
    } catch (e) { /* Android erlaubt das nur über einen Service Worker */ }
  });
}
function gehe(m) {
  if (m.url) { window.open(m.url, '_blank', 'noopener'); return; }
  const z = document.querySelector(m.ziel); if (z) { if (window.fahreZu) window.fahreZu(z); else z.scrollIntoView(); }
}

/* ---------------- Auslöser: Netzfrequenz ---------------- */
const stufe = (hz) => (hz < 49.8 ? -2 : hz < 49.9 ? -1 : hz > 50.2 ? 2 : hz > 50.1 ? 1 : 0);
export function frequenz(rows) {
  if (!gestartet) return;
  const f = fq, jetzt = Date.now() / 1000, neu = rows.filter((r) => r.t > (f.t || 0) && r.t > jetzt - 900); if (!neu.length) return;
  let treffer = null;
  neu.forEach((r) => {
    /* Lücke in den Messwerten: Dauer neu zählen */
    if (r.t - (f.t || 0) > 15) { f.ab1 = f.ab2 = f.ruhe = null; }
    const s = stufe(r.hz), v = Math.sign(s);
    if (v !== f.v) { f.v = v; f.ab1 = f.ab2 = null; }
    f.ab1 = v ? f.ab1 ?? r.t : null; f.ab2 = Math.abs(s) === 2 ? f.ab2 ?? r.t : null;
    f.ruhe = Math.abs(r.hz - 50) <= .05 ? f.ruhe ?? r.t : null;
    /* Erst nach einer ruhigen Minute im üblichen Band gilt das Ereignis als beendet */
    if (f.aktiv && f.ruhe && r.t - f.ruhe >= 60) { f.aktiv = 0; f.ende = r.t; }
    /* Mindestens 5 s über der Schwelle, damit einzelne Ausreißer nicht zählen */
    const st = f.ab2 && r.t - f.ab2 >= 5 ? 2 : f.ab1 && r.t - f.ab1 >= 5 ? 1 : 0;
    if (st && st * v !== f.aktiv && !(Math.sign(f.aktiv) === v && Math.abs(f.aktiv) >= st)) {
      const wieder = st === 1 && f.ende && r.t - f.ende < 600;
      f.aktiv = st * v; if (!wieder) treffer = { st, v, t: r.t, hz: r.hz };
    }
    f.t = r.t;
  });
  merke('frequenz', f);
  if (!treffer) return;
  const { st, v, t, hz } = treffer;
  melde({
    art: 'frequenz', id: `hz-${t}`, ton: v < 0 ? 'tief' : 'hoch', leise: jetzt - t > 300,
    titel: `Netzfrequenz ${st === 2 ? 'sehr ' : ''}${v < 0 ? 'niedrig' : 'hoch'}: ${nf(hz, 3)} Hz`,
    text: `${uhr(t * 1000, true)} Uhr. Im Verbundnetz wird gerade mehr Strom ${v < 0 ? 'verbraucht als erzeugt' : 'erzeugt als verbraucht'}${st === 2 ? ', der Normalbereich von 49,8 bis 50,2 Hz ist verlassen' : ''}.`,
  });
}

/* ---------------- Auslöser: Nachrichten ---------------- */
const NIE = /\bim test\b|\btop \d+|bestenliste|powerbank|power ?station|steckdose|smart ?home|iphone|camping|dividende|aktie|kursziel|anleger|fu(ß|ss)ball|bundesliga|stadion|stadium|rot-wei(ss|ß)|hinrunde|rückrunde|\bfans?\b|rabatt|schnäppchen|umfrage|podcast|netzteil|\bakkus?\b|notstromaggregat/i;
const FERN = /ukrain|kiew|kyjiw|russland|moskau|kuba|havanna|spani|portugal|frankreich|französisch|itali|polen|polnisch|österreich|schweiz|niederland|belgi|dänemark|schweden|norweg|finnland|griechenland|großbritannien|britisch|london|\busa?\b|amerika|texas|kaliforni|kanada|china|chines|japan|indien|pakistan|südafrika|australien|venezuela|iran|irak|israel|libanon|syrien|türkei|saudi|brasilien|chile|argentinien|mexiko|puerto rico/i;
const HIER = /deutsch|bundesnetzagentur|bundesregierung|bundestag|bundeswirtschaft|amprion|tennet|50hertz|transnetbw|berlin|hamburg|bayern|nrw|nordrhein/i;
const LAGE = /stromausf(a|ä)ll|blackout|brownout|netzausfall|lastabwurf|stromabschaltung|strommangel|versorgungs(sicherheit|lage|engpass|krise)|energie(versorgung|krise|notstand)|(strom|gas|wärme)versorgung|(netz|system)stabilität|netzengp(a|ä)ss|dunkelflaute|gas(mangel|notlage)|(frühwarn|alarm|notfall)stufe|notfallplan gas|gasspeicher|kraftwerksstrategie|kraftwerkssicherheit|(netz|kapazitäts)reserve/i;
const ANLAGE = /strom(netz|trasse|kabel|leitung|mast)|hochspannung|umspannwerk|pipeline|gas(leitung|netz|lieferung)|öllieferung|seekabel|kraftwerk|\blng|raffinerie|energieinfrastruktur/i;
const VORFALL = /sabotage|anschlag|angriff|angegriffen|explosion|explodier|\bbrand\b|großbrand|\bfeuer|störung|ausfall|ausgefallen|abgeschaltet|abschaltung|stillstand|havarie|\bleck|stopp|unterbroch|drosselt/i;
export function istWichtig(r) {
  const titel = r.titel_de || r.titel || '', alles = `${titel} ${r.zusammenfassung || r.teaser_de || r.teaser || ''}`;
  if (NIE.test(titel)) return false;
  if (r.region !== 'Deutschland' && !HIER.test(alles)) return false;
  if (FERN.test(titel) && !HIER.test(titel)) return false;
  return LAGE.test(titel) || (ANLAGE.test(titel) && VORFALL.test(titel));
}
/* Titel und Text einer Meldung, Veränderungen grün oder rot: beim Gasspeicher ist mehr günstig, bei Preisen weniger */
const zeilen = (m, text) => { const gut = { gas: 1, zahlen: -1 }[m.art], f = (tag, s) => { const n = el(tag); n.append(gut ? DASH.abw(s, gut) : s); return n; }; return [f('b', m.titel), f('span', text)]; };
const kenn = (r) => (r.titel || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, '').slice(0, 70);
function nachrichten(rows, leise) {
  if (!rows || !rows.length) return;
  const bekannt = new Set(mem.news || []), start = !mem.news;
  const frisch = rows.filter((r) => !bekannt.has(kenn(r)));
  mem.news = [...frisch.map(kenn), ...(mem.news || [])].slice(0, 400);
  if (start) return; /* erster Besuch: nur merken */
  const neu = frisch.filter((r) => Date.now() - Date.parse(r.ts || r.datum) < 36 * 36e5).sort((a, b) => (b.ts || b.datum).localeCompare(a.ts || a.datum));
  const url = (r) => (/^https?:\/\//.test(r.url || '') ? r.url : null), titel = (r) => r.titel_de || r.titel;
  const w = will('wichtig') ? neu.filter(istWichtig) : [], rest = neu.filter((r) => !w.includes(r));
  if (rest.length === 1) melde({ art: 'news', id: 'n-' + kenn(rest[0]), titel: titel(rest[0]), text: rest[0].quelle, url: url(rest[0]), leise });
  else if (rest.length) melde({ art: 'news', id: 'n-' + kenn(rest[0]), titel: `${rest.length} neue Nachrichten`, text: `${titel(rest[0])} (${rest[0].quelle}) und ${rest.length === 2 ? 'eine weitere' : `${rest.length - 1} weitere`}`, leise });
  w.slice(0, 3).reverse().forEach((r) => melde({ art: 'wichtig', id: 'n-' + kenn(r), titel: titel(r), text: r.quelle, url: url(r), leise }));
}

/* ---------------- Auslöser: Statistiken ---------------- */
/* Meldet nur den Eintritt in einen Bereich; verlassen ist er erst mit etwas Abstand (hyst) zur Schwelle */
function bereich(key, wert, unten, oben, hyst) {
  const alt = mem.werte[key]; let b = alt || 'mitte';
  if (wert < unten) b = 'unten'; else if (wert >= oben) b = 'oben';
  else if (b === 'unten' ? wert >= unten + hyst : wert < oben - hyst) b = 'mitte';
  mem.werte[key] = b;
  return alt && b !== alt && b !== 'mitte' ? b : null;
}
let preise = null;
function preis(leise) {
  if (!preise || preise.datum !== tag(Date.now())) return;
  const jetzt = uhr(Date.now()), i = preise.rows.findLastIndex((r) => r.zeit <= jetzt); if (i < 0) return;
  const p = +preise.rows[i].preis, b = bereich('preis', p, 0, 250, 0); if (!b) return;
  const alle = preise.rows.map((r) => +r.preis);
  melde({ art: 'preis', id: `preis-${preise.datum}-${preise.rows[i].zeit}`, titel: b === 'unten' ? `Börsenstrompreis negativ: ${nf(p)} €/MWh` : `Börsenstrompreis hoch: ${nf(p)} €/MWh`, text: `Ab ${preise.rows[i].zeit} Uhr. Heute zwischen ${nf(Math.min(...alle))} und ${nf(Math.max(...alle))} €/MWh.`, leise });
}
const JAHR = ['ee_jahr', 'co2', 'strom_hh', 'gas_hh', 'welt_ee', 'welt_solar'];
const stellen = (v) => Math.min(2, (String(v).split('.')[1] || '').length);
function statistiken(S, leise) {
  const w = mem.werte, k = (id) => S.k.find((r) => r.id === id), t = Date.now();
  if (S.preis && S.preis.datum) { preise = S.preis; preis(leise); }

  /* geschätzte Anteile lösen keine Meldung aus */
  const anteil = S.live.mix && !Object.keys(S.mix.geschaetzt || {}).length && S.mix.by && S.mix.by['Renewable share of load'];
  if (anteil) {
    const v = anteil.findLast((x) => x != null), b = v == null ? null : bereich('oeko', v, 20, 80, 5);
    if (b) melde({ art: 'oeko', id: `oeko-${t}`, titel: `Ökostrom bei ${nf(v)} % der Last`, text: b === 'unten' ? 'Wind und Sonne liefern gerade wenig, andere Kraftwerke und Importe decken den Rest.' : v >= 100 ? 'Erneuerbare erzeugen gerade mehr Strom, als in Deutschland verbraucht wird.' : 'Erneuerbare decken gerade den größten Teil des Verbrauchs.', leise });
  }

  const g = k('gas_de');
  if (g) {
    const v = +g.wert, a = w.gas;
    if (a == null) w.gas = v;
    else if (v !== a) {
      const runter = v < a, m = runter ? Math.ceil(v / 5 + 1e-9) * 5 : Math.floor(v / 5) * 5;
      /* dieselbe Marke erst wieder, wenn der Füllstand sich einen Punkt entfernt hatte */
      if (w.gasM != null && Math.abs(a - w.gasM) >= 1) w.gasM = null;
      if ((runter ? a >= m && v < m : a < m && v >= m) && m !== w.gasM) { w.gasM = m; melde({ art: 'gas', id: `gas-${m}-${tag(t)}`, titel: `Gasspeicher ${runter ? 'unter' : 'über'} ${m} %`, text: `Füllstand in Deutschland: ${nf(v, 1)} %. ${g.kontext || ''}`.trim(), leise }); }
      w.gas = v;
    }
  }

  ['ttf', 'brent'].forEach((id) => {
    const r = k(id); if (!r) return; const v = +r.wert, a = w[id];
    if (!a) { w[id] = { v, t }; return; }
    const d = (v / a.v - 1) * 100;
    if (Math.abs(d) >= 5) { melde({ art: 'zahlen', id: `${id}-${t}`, titel: `${r.label} ${d > 0 ? '+' : '−'}${nf(Math.abs(d), 1)} %`, text: `Jetzt ${nf(v, 2)} ${r.einheit}, am ${new Date(a.t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} um ${uhr(a.t)} Uhr waren es ${nf(a.v, 2)}.`, leise }); w[id] = { v, t }; } else if (t - a.t > 864e5) w[id] = { v, t };
  });

  JAHR.forEach((id) => {
    const r = k(id); if (!r) return; const a = w[id]; w[id] = +r.wert;
    if (a != null && a !== +r.wert) melde({ art: 'zahlen', id: `${id}-${r.wert}`, titel: `Neuer Wert: ${r.label}`, text: `${nf(+r.wert, stellen(r.wert))} ${r.einheit}, vorher ${nf(a, stellen(a))}.`, ziel: { co2: '#maerkte', ee_jahr: '#ausbau', strom_hh: '#verbrauch', gas_hh: '#verbrauch' }[id] || '#europa', leise });
  });

  const s = S.ks && S.ks.reihe && S.ks.reihe.slice(-2);
  if (s && s.length === 2) {
    const [a, b] = s, d = (x) => { const c = Math.round((b[x] - a[x]) * 100); return c ? ` (${c > 0 ? '+' : '−'}${Math.abs(c)} ct)` : ''; };
    if (w.sprit && w.sprit !== b.datum) melde({ art: 'zahlen', id: `sprit-${b.datum}`, titel: 'Neue Spritpreise', text: `Super ${nf(b.super, 2)} €${d('super')}, Diesel ${nf(b.diesel, 2)} €${d('diesel')} je Liter, Durchschnitt für Deutschland.`, ziel: '#kraftstoff', leise });
    w.sprit = b.datum;
  }
}

/* Nach jeder Aktualisierung. Beim Öffnen der Seite landet Verpasstes still im Verlauf, statt alles auf einmal zu melden. */
export function daten(S) {
  if (!gestartet) return;
  mem = lies('mem', MEM0); /* ein zweiter Tab kann schon gemeldet haben */
  const leise = erste && Date.now() - mem.zuletzt > 10 * 6e4; erste = false;
  nachrichten(S.news, leise); statistiken(S, leise);
  mem.zuletzt = Date.now(); merke('mem', mem);
}
/* app.js fragt die Netzfrequenz dann auch bei verdecktem Tab ab */
export const imHintergrund = () => gestartet && will('frequenz');

/* ---------------- Oberfläche ---------------- */
let glocke, zahl, tafel, liste, stapel, zumVerlauf;
function zeigeHinweis(m) {
  const a = ARTEN[m.art], n = el('div', 'ml-t'); n.style.setProperty('--c', a.c); n.setAttribute('role', a.rang > 2 ? 'alert' : 'status');
  const b = knopf('ml-go'), tx = el('span', 'ml-x'); tx.append(...zeilen(m, m.text)); b.append(icon(a.ic), tx);
  const zu = knopf('ml-zu'); zu.setAttribute('aria-label', 'Meldung schließen'); zu.append(icon('zu'));
  n.append(b, zu); stapel.prepend(n);
  if (!document.documentElement.classList.contains('still')) n.animate([{ opacity: 0, transform: 'translateY(-10px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' });
  while (stapel.childElementCount > 3) stapel.lastElementChild.remove();
  /* oberste Ebene, damit Hinweise auch über Spielen, Technik und Vollbild liegen */
  if (stapel.showPopover) { if (stapel.matches(':popover-open')) stapel.hidePopover(); stapel.showPopover(); }
  let timer = 0;
  const weg = () => { clearTimeout(timer); document.removeEventListener('visibilitychange', lauf); n.classList.add('aus'); setTimeout(() => { n.remove(); if (!stapel.childElementCount && stapel.hidePopover && stapel.matches(':popover-open')) stapel.hidePopover(); }, 220); };
  const lauf = () => { clearTimeout(timer); if (!document.hidden) timer = setTimeout(weg, a.rang > 2 ? 20000 : 8000); };
  document.addEventListener('visibilitychange', lauf); lauf();
  n.addEventListener('pointerenter', () => clearTimeout(timer)); n.addEventListener('pointerleave', lauf);
  b.addEventListener('click', () => { gehe(m); weg(); }); zu.addEventListener('click', weg);
}
function schalter(txt, an, f, desc) {
  const l = el('label', 'sw ml-sw'), i = el('input'); i.type = 'checkbox'; i.checked = an; i.addEventListener('change', () => f(i.checked, i));
  const t = el('span', 'ml-x'); t.append(el('b', null, txt)); if (desc) t.append(el('span', null, desc));
  l.append(t, i, el('span', 'tr')); return l;
}
const wann = (ms) => { const m = Math.round((Date.now() - ms) / 6e4); return m < 1 ? 'gerade' : m < 60 ? `vor ${m} Min.` : tag(ms) === tag(Date.now()) ? `${uhr(ms)} Uhr` : new Date(ms).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }); };
function zeichne() {
  if (!glocke) return;
  const offen = !tafel.hidden && !liste.hidden; if (offen) { verlauf.neu = 0; merke('verlauf', verlauf); }
  zahl.textContent = verlauf.neu ? (verlauf.neu > 9 ? '9+' : verlauf.neu) : '';
  glocke.replaceChildren(icon(opt.an ? 'glocke' : 'stumm'), zahl);
  glocke.setAttribute('aria-label', `Meldungen${verlauf.neu ? `, ${verlauf.neu} neu` : ''}`);
  if (!offen) return;
  liste.replaceChildren();
  if (!verlauf.l.length) { liste.append(el('p', 'ml-leer', opt.an ? 'Noch keine Meldungen. Sobald etwas passiert, steht es hier.' : 'Benachrichtigungen sind ausgeschaltet.')); return; }
  verlauf.l.forEach((m) => { const a = ARTEN[m.art], b = knopf('ml-go'), t = el('span', 'ml-x'); b.style.setProperty('--c', a.c); t.append(...zeilen(m, `${wann(m.at)} · ${m.text}`)); b.append(icon(a.ic), t); b.addEventListener('click', () => { gehe(m); if (!m.url) oeffne(false); }); liste.append(b); });
}
function einstellungen(box) {
  const sichern = () => { merke('opt', opt); zeichne(); };
  const alles = el('div', 'ml-alles');
  const matt = () => { alles.inert = !opt.an; };
  const laut = el('input', 'ml-laut'); laut.type = 'range'; laut.min = 0; laut.max = 100; laut.step = 5; laut.value = opt.laut; laut.setAttribute('aria-label', 'Lautstärke');
  const fuell = () => { laut.style.setProperty('--v', opt.laut + '%'); laut.disabled = !opt.ton; }; fuell();
  laut.addEventListener('input', () => { opt.laut = +laut.value; fuell(); sichern(); }); laut.addEventListener('change', () => spiele('kurz'));
  alles.append(schalter('Töne', opt.ton, (v) => { opt.ton = v; fuell(); sichern(); if (v) spiele('kurz'); }), laut);
  if ('Notification' in window) {
    const hinweis = () => (Notification.permission === 'denied' ? 'Im Browser blockiert, dort in den Website-Einstellungen erlauben' : 'Wenn du gerade in einem anderen Tab oder Programm bist');
    const s = schalter('Als Systemmeldung', opt.system && Notification.permission === 'granted', async (v, i) => {
      if (v && Notification.permission !== 'granted') { try { await Notification.requestPermission(); } catch (e) { /* abgelehnt */ } }
      opt.system = v && Notification.permission === 'granted'; i.checked = opt.system; s.querySelector('.ml-x span').textContent = hinweis(); sichern();
    }, hinweis());
    alles.append(s);
  }
  alles.append(el('p', 'ml-h', 'Worüber'));
  Object.entries(ARTEN).forEach(([id, a]) => {
    const z = el('div', 'ml-z'), h = knopf('ml-hoer'); h.setAttribute('aria-label', `Ton für ${a.t} anhören`); h.title = 'Ton anhören'; h.style.setProperty('--c', a.c); h.append(icon('laut')); h.addEventListener('click', () => spiele(a.ton));
    z.append(h, schalter(a.t, !opt.aus.includes(id), (v) => { opt.aus = opt.aus.filter((x) => x !== id); if (!v) opt.aus.push(id); sichern(); }, a.d)); alles.append(z);
  });
  box.append(schalter('Benachrichtigungen', opt.an, (v) => { opt.an = v; matt(); sichern(); }, 'Solange die Seite geöffnet ist'), alles); matt();
}
function oeffne(auf) {
  if (auf === !tafel.hidden) return;
  tafel.hidden = !auf; glocke.setAttribute('aria-expanded', String(auf));
  if (auf) { stapel.querySelectorAll('.ml-zu').forEach((b) => b.click()); if (verlauf.neu) zumVerlauf(); }
  zeichne();
}
/* Tafel gleitet nach unten (1) oder oben (-1) hinaus, ab ist der schon gezogene Weg */
function schiebeWeg(richtung, ab = 0) {
  const fertig = () => { tafel.style.transform = ''; oeffne(false); };
  if (document.documentElement.classList.contains('still')) { fertig(); return; }
  tafel.animate([{ transform: `translateY(${ab}px)`, opacity: 1 }, { transform: `translateY(${ab + richtung * 140}px)`, opacity: 0 }], { duration: 200, easing: 'cubic-bezier(.4,0,1,1)' }).onfinish = fertig;
}
/* Leiste und Kopf greifen: am Handy nach unten, am PC in beide Richtungen wegziehen. Kurze Wege federn zurück. */
function ziehbar(flaeche) {
  let y0 = null, dy = 0, zieht = false, zuletzt = null, tempo = 0;
  flaeche.addEventListener('pointerdown', (e) => { if (e.button) return; y0 = e.clientY; dy = 0; tempo = 0; zieht = false; zuletzt = [e.timeStamp, e.clientY]; });
  flaeche.addEventListener('pointermove', (e) => {
    if (y0 == null) return;
    if (!e.buttons) { los(e); return; } /* außerhalb des Fensters losgelassen */
    dy = e.clientY - y0;
    if (!zieht) { if (Math.abs(dy) < 6) return; zieht = true; flaeche.setPointerCapture(e.pointerId); }
    if (dy < 0 && innerWidth <= 720) dy *= .15;
    const dt = e.timeStamp - zuletzt[0]; if (dt > 0) tempo = (e.clientY - zuletzt[1]) / dt; zuletzt = [e.timeStamp, e.clientY];
    tafel.style.transform = `translateY(${dy}px)`;
  });
  const los = (e) => {
    if (y0 == null) return; y0 = null; if (!zieht) return;
    const wurf = Math.abs(tempo) > .5 && Math.sign(tempo) === Math.sign(dy) && e.timeStamp - zuletzt[0] < 80;
    if (e.type === 'pointerup' && (dy > 70 || dy < -45 || (wurf && Math.abs(dy) > 14))) { schiebeWeg(Math.sign(dy), dy); return; }
    tafel.style.transform = '';
    if (!document.documentElement.classList.contains('still')) tafel.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' });
  };
  flaeche.addEventListener('pointerup', los); flaeche.addEventListener('pointercancel', los);
  /* nach dem Ziehen kein Klick auf Leiste oder Reiter */
  flaeche.addEventListener('click', (e) => { if (zieht) { zieht = false; e.stopPropagation(); e.preventDefault(); } }, true);
}
export function start() {
  const bar = document.getElementById('topbar'); if (!bar || gestartet) return;
  const css = el('link'); css.rel = 'stylesheet'; css.href = new URL('melder.css', import.meta.url).href; document.head.append(css);
  glocke = knopf('ml-btn'); glocke.setAttribute('aria-expanded', 'false'); glocke.setAttribute('aria-controls', 'meldungen'); zahl = el('span', 'ml-n');
  bar.insertBefore(glocke, bar.querySelector('.hz'));
  tafel = el('section', 'ml-p'); tafel.id = 'meldungen'; tafel.hidden = true; tafel.setAttribute('aria-label', 'Meldungen');
  liste = el('div', 'ml-l'); const ein = el('div', 'ml-e'); ein.hidden = true; einstellungen(ein);
  const kopf = el('div', 'ml-k'), tabs = [['Meldungen', liste], ['Einstellungen', ein]].map(([t, box]) => { const b = knopf(null, t); b.setAttribute('aria-pressed', String(box === liste)); b.addEventListener('click', () => { [liste, ein].forEach((x) => { x.hidden = x !== box; }); tabs.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); zeichne(); }); return b; });
  zumVerlauf = () => tabs[0].click();
  const griff = knopf('ml-g'), oben = el('div', 'ml-o'); griff.setAttribute('aria-label', 'Meldungen schließen'); griff.title = 'Antippen oder wegziehen'; griff.addEventListener('click', () => schiebeWeg(1));
  kopf.append(...tabs); oben.append(griff, kopf); ziehbar(oben); tafel.append(oben, liste, ein); bar.after(tafel);
  /* außerhalb von body: die Kamerafahrt zu Spielen und Technik verschiebt alle Kinder von body */
  stapel = el('div', 'ml-s'); if ('popover' in stapel) stapel.popover = 'manual'; document.documentElement.append(stapel);
  glocke.addEventListener('click', () => oeffne(tafel.hidden));
  addEventListener('pointerdown', (e) => { if (!tafel.hidden && !tafel.contains(e.target) && !glocke.contains(e.target) && !stapel.contains(e.target)) oeffne(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !tafel.hidden) { oeffne(false); glocke.focus(); } });
  ['pointerup', 'keydown'].forEach((t) => addEventListener(t, entsperren, { once: true, capture: true }));
  addEventListener('storage', (e) => { if (e.key === `${K}-verlauf`) verlauf = lies('verlauf', { l: [], neu: 0 }); else if (e.key === `${K}-opt`) opt = lies('opt', OPT0); else return; zeichne(); });
  setInterval(() => { if (!preise) return; mem = lies('mem', MEM0); preis(false); merke('mem', mem); }, 6e4);
  gestartet = true; zeichne();
}
