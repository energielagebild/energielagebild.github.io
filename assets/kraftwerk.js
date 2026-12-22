/* „Kraftwerke von innen“: eigene Seite links neben dem Lagebild (wie die Spiele rechts),
   darauf ein Raster der Anlagen. Jede Anlage ist ein interaktives 3D-Modell (three.js, erst beim Öffnen geladen).
   Maße in Metern. Gemeinsamer Unterbau in build(), jede Anlage liefert ihr Modell über MODELS[id]. */
import { WIND, PV, GAS, QUELLEN, betrieb, pvBetrieb, gasBetrieb } from './kraftwerk-inhalt.js';
import { KOHLE, KOHLE_QUELLEN, modelKohle } from './kraftwerk-braunkohle.js';
import { BATT, BATT_QUELLEN, modelBatt } from './kraftwerk-batterie.js';
import { umgebung } from './kraftwerk-umgebung.js';
Object.assign(QUELLEN, KOHLE_QUELLEN, BATT_QUELLEN);

const IC = {
  max: '<path d="M220,48V88a12,12,0,0,1-24,0V60H168a12,12,0,0,1,0-24h40A12,12,0,0,1,220,48ZM88,196H60V168a12,12,0,0,0-24,0v40a12,12,0,0,0,12,12H88a12,12,0,0,0,0-24Zm120-40a12,12,0,0,0-12,12v28H168a12,12,0,0,0,0,24h40a12,12,0,0,0,12-12V168A12,12,0,0,0,208,156ZM88,36H48A12,12,0,0,0,36,48V88a12,12,0,0,0,24,0V60H88a12,12,0,0,0,0-24Z"/>',
  min: '<path d="M148,96V48a12,12,0,0,1,24,0V84h36a12,12,0,0,1,0,24H160A12,12,0,0,1,148,96ZM96,148H48a12,12,0,0,0,0,24H84v36a12,12,0,0,0,24,0V160A12,12,0,0,0,96,148Zm112,0H160a12,12,0,0,0-12,12v48a12,12,0,0,0,24,0V172h36a12,12,0,0,0,0-24ZM96,36A12,12,0,0,0,84,48V84H48a12,12,0,0,0,0,24H96a12,12,0,0,0,12-12V48A12,12,0,0,0,96,36Z"/>',
  plus: '<path d="M228,128a12,12,0,0,1-12,12H140v76a12,12,0,0,1-24,0V140H40a12,12,0,0,1,0-24h76V40a12,12,0,0,1,24,0v76h76A12,12,0,0,1,228,128Z"/>',
  minus: '<path d="M228,128a12,12,0,0,1-12,12H40a12,12,0,0,1,0-24H216A12,12,0,0,1,228,128Z"/>',
  home: '<path d="M228,128a100,100,0,0,1-98.66,100H128a99.39,99.39,0,0,1-68.62-27.29,12,12,0,0,1,16.48-17.45,76,76,0,1,0-1.57-109c-.13.13-.25.25-.39.37L54.89,92H72a12,12,0,0,1,0,24H24a12,12,0,0,1-12-12V56a12,12,0,0,1,24,0V76.72L57.48,57.06A100,100,0,0,1,228,128Z"/>',
  l: '<path d="M168.49,199.51a12,12,0,0,1-17,17l-80-80a12,12,0,0,1,0-17l80-80a12,12,0,0,1,17,17L97,128Z"/>',
  moon: '<path d="M235.54,150.21a104.84,104.84,0,0,1-37,52.91A104,104,0,0,1,32,120,103.09,103.09,0,0,1,52.88,57.48a104.84,104.84,0,0,1,52.91-37,8,8,0,0,1,10,10,88.08,88.08,0,0,0,109.8,109.8,8,8,0,0,1,10,10Z"/>',
  r: '<path d="M184.49,136.49l-80,80a12,12,0,0,1-17-17L159,128,87.51,56.49a12,12,0,1,1,17-17l80,80A12,12,0,0,1,184.49,136.49Z"/>',
};
IC.play = '<path d="M76,36.4V219.6a4,4,0,0,0,6.1,3.4L230.3,131.4a4,4,0,0,0,0-6.8L82.1,33A4,4,0,0,0,76,36.4Z"/>';
IC.xr = '<path d="M40,88V216H168V88Zm20,20h88v88H60Zm28-68V72h20V60h88v88H184v20h32V40Z"/><path d="M88,72v16h20V72Zm80,76v20h16V148Z" opacity=".45"/>';
IC.pause = '<path d="M68,40h44V216H68Zm76,0h44V216H144Z"/>';
IC.next = '<path d="M52,40V216L164,128ZM180,40h28V216H180Z"/>';
IC.x = '<path d="M205.7,74.3,154,128l51.7,53.7-24,24L128,152,74.3,205.7l-24-24L102,128,50.3,74.3l24-24L128,104l53.7-53.7Z"/>';
const svg = (k) => `<svg viewBox="0 0 256 256" aria-hidden="true">${IC[k]}</svg>`;
const fmt = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let MOTION = true;
const inView = (el) => { if (!el.isConnected || el.closest('[hidden]')) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
try { MOTION = matchMedia('(prefers-reduced-motion: no-preference)').matches && localStorage.getItem('lagebild-motion') !== 'off'; } catch (e) { /* */ }

/* ---------- Bedienfeld je Anlage: Regler, Kurve, Anzeigen ---------- */
const row = (l, v, u) => [l, v, u];
WIND.ctl = {
  label: 'Windgeschwindigkeit auf Nabenhöhe', min: 0, max: 30, step: 0.5, value: 9, out: (v) => fmt(v, 1) + ' m/s',
  state: (v) => betrieb(v),
  curve: { x: [0, 30], y: [0, 6], xt: [0, 5, 10, 15, 20, 25, 30], yt: [[5.7, '5,7']], f: (v) => betrieb(v).P, mark: (b) => [b.v, b.P], aria: 'Leistungskurve: Leistung in MW über Windgeschwindigkeit in m/s' },
  read: (b) => ({ rows: [
    row('Leistung', fmt(b.P, 2), 'MW'), row('Im Wind (Rotorfläche)', b.pw >= 100 ? fmt(b.pw, 0) : fmt(b.pw, 1), 'MW'),
    row('Leistungsbeiwert c<sub>P</sub>', fmt(b.cp, 2), '/ Betz 0,59'), row('Rotor', fmt(b.n, 1), 'U/min'),
    row('Generator', fmt(b.ng, 0), 'U/min'), row('Blattwinkel', fmt(b.pitch, 0), '°'), row('Blattspitze', fmt(b.tip, 0), 'km/h')], st: b.st }),
};
PV.ctl = {
  label: 'Sonneneinstrahlung auf die Module (Luft 20 °C)', min: 0, max: 1100, step: 10, value: 700, out: (v) => fmt(v, 0) + ' W/m²',
  state: (g) => pvBetrieb(g),
  curve: { x: [0, 1100], y: [0, 320], xt: [0, 200, 400, 600, 800, 1000], yt: [[300, '300']], f: (g) => pvBetrieb(g).ac, mark: (b) => [b.G, b.ac], aria: 'Leistung des Wechselrichters in kW über der Einstrahlung in W/m²' },
  read: (b) => ({ rows: [
    row('Leistung (AC)', fmt(b.ac, 0), 'kW'), row('Module (DC)', fmt(b.dc, 0), 'kW'), row('Zelltemperatur', fmt(b.Tc, 0), '°C'),
    row('Wirkungsgrad', fmt(b.eta, 1), '%'), row('String-Spannung', fmt(b.U, 0), 'V'), row('String-Strom', fmt(b.I, 1), 'A'),
    row('Reicht für', fmt(b.hh, 0), 'Haushalte')], st: b.st }),
};
GAS.ctl = {
  label: 'Last des Blocks', min: 0, max: 100, step: 1, value: 85, out: (v) => fmt(v, 0) + ' %',
  state: (l) => gasBetrieb(l),
  curve: { x: [0, 100], y: [0, 65], xt: [0, 20, 40, 60, 80, 100], yt: [[61.5, '61,5 %']], f: (l) => gasBetrieb(l).eta, mark: (b) => [b.l, b.eta], aria: 'Elektrischer Wirkungsgrad in Prozent über der Last in Prozent' },
  read: (b) => ({ rows: [
    row('Leistung', fmt(b.P, 0), 'MW'), row('Gasturbine', fmt(b.gt, 0), 'MW'), row('Dampfturbine', fmt(b.dt, 0), 'MW'),
    row('Wirkungsgrad', b.on ? fmt(b.eta, 1) : '–', '%'), row('Erdgas', fmt(Math.round(b.gas / 1000) * 1000, 0), 'm³/h'), row('Frischdampf', fmt(b.pD, 0), 'bar'),
    row('CO₂', b.on ? fmt(b.co2, 0) : '–', 'g/kWh')], st: b.st }),
};
const PLANTS = [WIND, PV, BATT, GAS, KOHLE];

/* ---------- Karte einer Anlage aufbauen ---------- */
function mountPlant(A, host) {
  const card = document.createElement('article');
  card.className = 'c pp'; card.id = 'pp-' + A.id; card.tabIndex = -1;
  card.innerHTML = `<div class="c-h"><h3>${esc(A.name)}</h3><span class="tag">${esc(A.modell)}</span></div>
      <div class="pp-grid">
        <div class="pp-stage">
          <canvas aria-label="3D-Modell ${esc(A.name)}: ziehen zum Drehen, Bauteile anklicken"></canvas>
          <div class="pp-dots"></div><div class="pp-tools"></div>
          <div class="pp-load"><span></span>3D-Modell wird geladen</div>
        </div>
        <aside class="pp-info" aria-live="polite"></aside>
      </div>
      <div class="pp-wind">
        <div class="pp-ws"><label for="pp-ws-${A.id}">${esc(A.ctl.label)}</label><output></output><input type="range" id="pp-ws-${A.id}" min="${A.ctl.min}" max="${A.ctl.max}" step="${A.ctl.step}" value="${A.ctl.value}"></div>
        <svg class="pp-curve" role="img" aria-label="${esc(A.ctl.curve.aria)}"></svg>
        <div class="pp-read"></div>
      </div>`;
  host.append(card);
  const ORDER = A.order;
  const stage = card.querySelector('.pp-stage'), info = card.querySelector('.pp-info'), dots = card.querySelector('.pp-dots');
  const tools = card.querySelector('.pp-tools'), load = card.querySelector('.pp-load');
  const ws = card.querySelector('input[type=range]'), wv = card.querySelector('output'), read = card.querySelector('.pp-read'), curve = card.querySelector('.pp-curve');
  if (A.ctl.min < 0) ws.classList.add('pp-bi');
  let sel = null, view = null;

  /* ---------- Infobereich ---------- */
  const srcLine = (ids) => '<p class="pp-src">' + (ids.length > 1 ? 'Quellen: ' : 'Quelle: ') + ids.map((i) => `<a href="${QUELLEN[i][1]}" target="_blank" rel="noopener">${esc(QUELLEN[i][0])}</a>`).join(', ') + '</p>';
  function renderInfo() {
    if (!sel) {
      info.innerHTML = `<p class="pp-lead">${esc(A.kurz)}</p>
        <div class="pp-kpis">${A.kpi.map(([v, u, l]) => `<div><b>${v}<small>${u}</small></b><span>${l}</span></div>`).join('')}</div>
        <dl class="pp-dl">${A.fakten.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        <div class="pp-chips">${ORDER.map((id, i) => `<button type="button" data-p="${id}"><i>${i + 1}</i>${esc(A.teile[id].t)}</button>`).join('')}</div>
        ${srcLine(A.src)}`;
    } else {
      const t = A.teile[sel], i = ORDER.indexOf(sel);
      info.innerHTML = `<div class="pp-nav"><button type="button" class="pp-back" data-a="ov">${svg('l')}Übersicht</button>
          <span class="pp-pg"><button type="button" data-a="prev" aria-label="Vorheriges Bauteil">${svg('l')}</button><span>${i + 1} / ${ORDER.length}</span><button type="button" data-a="next" aria-label="Nächstes Bauteil">${svg('r')}</button></span></div>
        <h4 class="pp-t">${esc(t.t)}</h4><p class="pp-lead">${esc(t.k)}</p>
        ${t.p.map((p) => `<p>${esc(p)}</p>`).join('')}
        <dl class="pp-dl">${t.z.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        ${srcLine(t.q)}`;
    }
    info.scrollTop = 0;
    dots.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.p === sel));
  }
  function select(id, fly = true) {
    sel = id && A.teile[id] ? id : null; renderInfo();
    if (view) { view.highlight(sel); if (fly) view.focus(sel); }
  }
  info.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p) select(b.dataset.p);
    else if (b.dataset.a === 'ov') select(null);
    else if (b.dataset.a === 'prev' || b.dataset.a === 'next') {
      const i = ORDER.indexOf(sel), n = ORDER.length; select(ORDER[(i + (b.dataset.a === 'next' ? 1 : n - 1)) % n]);
    }
  });
  card.addEventListener('keydown', (e) => {
    if (e.target.matches('input')) return;
    if (e.key === 'Escape') { if (card.classList.contains('pp-max')) { setMax(false); e.preventDefault(); } else if (sel) { select(null); e.preventDefault(); } }
    else if (sel && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const i = ORDER.indexOf(sel), n = ORDER.length; select(ORDER[(i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n]); e.preventDefault();
    }
  });
  renderInfo();

  /* ---------- Punkte im Modell ---------- */
  ORDER.forEach((id, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.p = id; b.setAttribute('aria-label', A.teile[id].t);
    b.innerHTML = `<i>${i + 1}</i><span>${esc(A.teile[id].t)}</span>`;
    b.addEventListener('click', () => select(id)); dots.append(b);
  });

  /* ---------- Werkzeuge ---------- */
  tools.innerHTML = `<button type="button" data-a="home" aria-label="Gesamtansicht">${svg('home')}</button><button type="button" data-a="in" aria-label="Näher">${svg('plus')}</button><button type="button" data-a="out" aria-label="Weiter weg">${svg('minus')}</button><button type="button" data-a="max" aria-label="Vollbild">${svg('max')}</button>`;
  const btnMax = tools.querySelector('[data-a="max"]');
  const ph = document.createComment('pp');
  function setMax(on) {
    // Vollbild: Karte an den body hängen, damit kein Vorfahr (Transform, Glas) das fixe Layout einschränkt
    if (on && !ph.parentNode) { card.before(ph); document.body.append(card); card.focus({ preventScroll: true }); }
    else if (!on && ph.parentNode) { ph.replaceWith(card); }
    card.classList.toggle('pp-max', on); document.documentElement.classList.toggle('pp-lock', on);
    btnMax.innerHTML = svg(on ? 'min' : 'max'); btnMax.setAttribute('aria-label', on ? 'Vollbild verlassen' : 'Vollbild');
    if (view) view.setFull(on);
  }
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
    if (a === 'max') setMax(!card.classList.contains('pp-max'));
    else if (!view) return;
    else if (a === 'home') { select(null, false); view.home(); }
    else if (a === 'xr') { const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Hülle zeigen' : 'Innenleben zeigen'); view.setXray(on); }
    else if (a === 'night') { const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); view.setNight(on); }
    else if (a === 'in') view.dolly(0.62); else if (a === 'out') view.dolly(1.6);
  });

  /* ---------- Führung: automatisch von Bauteil zu Bauteil, gesprochen (Web Speech, offline im Browser) mit Untertitel ---------- */
  const TOUR = A.tour;
  const tourApi = { stop() {} };
  if (TOUR) {
    tools.insertAdjacentHTML('afterbegin', `<button type="button" data-a="tour" aria-label="Erklärung starten">${svg('play')}</button>`);
    stage.insertAdjacentHTML('beforeend', `<div class="pp-cap" hidden><div class="pp-cap-h"><span class="pp-cap-n"></span><b></b><span class="pp-cap-b"><button type="button" data-t="p" aria-label="Pause">${svg('pause')}</button><button type="button" data-t="n" aria-label="Nächster Halt">${svg('next')}</button><button type="button" data-t="x" aria-label="Erklärung beenden">${svg('x')}</button></span></div><p></p><i class="pp-cap-bar"><i></i></i></div>`);
    const cap = stage.querySelector('.pp-cap'), capT = cap.querySelector('b'), capN = cap.querySelector('.pp-cap-n'), capP = cap.querySelector('p'), capBar = cap.querySelector('.pp-cap-bar i'), btnP = cap.querySelector('[data-t="p"]');
    const btnT = tools.querySelector('[data-a="tour"]');
    const SS = 'speechSynthesis' in window ? speechSynthesis : null;
    let idx = -1, run = false, paused = false, timer = 0, token = 0, keep = [];
    const voice = () => {
      const vs = SS ? SS.getVoices().filter((v) => /^de(-|_|$)/i.test(v.lang)) : [];
      const score = (v) => (/natural|online|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 3 : 0) + (/katja|conrad|amala|killian|seraphina|florian|anna|helena|hedda|stefan/i.test(v.name) ? 1 : 0) + (v.localService ? 0 : 1);
      return vs.sort((a, b) => score(b) - score(a))[0] || null;
    };
    if (SS) SS.addEventListener?.('voiceschanged', () => {});
    // Aufgenommene Sprecherstimme (scripts/stimme.py): eine MP3 je Halt, Zeitmarken je Satz. Fehlt sie, spricht der Browser.
    const TON = 'assets/technik/ton/', au = new Audio(); au.preload = 'auto';
    let ton = null, tonIdx = -1; // tonIdx: Halt, dessen Aufnahme gerade geladen ist
    const tonUrl = (i) => `${TON}${A.id}-${i}.mp3?v=${ton.v}`;
    const hush = () => { SS && SS.cancel(); au.pause(); };
    function sayTon(text, parts, done) {
      const my = ++token, M = ton.marken[idx], fail = () => { if (my === token) { ton = null; say(text, done); } };
      const cue = () => { if (my !== token) return; let k = 0; while (k + 1 < M.length && au.currentTime >= M[k + 1] - 0.1) k++; if (capP.textContent !== parts[k]) capP.textContent = parts[k]; };
      if (tonIdx !== idx) { tonIdx = idx; au.src = tonUrl(idx); }
      au.muted = false; au.ontimeupdate = cue; au.onerror = fail;
      au.onended = () => { if (my === token && run && !paused) { tonIdx = -1; timer = setTimeout(done, 900); } };
      cue(); au.play().then(() => { if (idx + 1 < TOUR.length) fetch(tonUrl(idx + 1)).catch(() => {}); }, fail); // nächsten Halt vorladen
    }
    function say(text, done) {
      if (ton && ton.marken[idx]) { const p = text.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/); if (p.length === ton.marken[idx].length) return sayTon(text, p, done); }
      const my = ++token;
      const parts = text.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/); // nur an Satzenden trennen, nie in Zahlen wie 105.000
      const spoken = (t) => t.replace(/(\d)\.(?=\d{3}\b)/g, '$1');
      if (!SS) { capP.textContent = text; timer = setTimeout(() => my === token && done(), Math.max(4000, text.length * 62)); return; }
      SS.cancel(); keep = []; capP.textContent = parts[0].trim();
      const v = voice(), t0 = performance.now(), minMs = text.length * 45; // fällt die Stimme aus, trotzdem lesbar weiterblättern
      parts.forEach((t, i) => {
        const u = new SpeechSynthesisUtterance(spoken(t.trim())); u.lang = 'de-DE'; if (v) u.voice = v; u.rate = 1.02; u.pitch = 1;
        u.onstart = () => { if (my === token) capP.textContent = t.trim(); };
        if (i === parts.length - 1) { u.onend = () => { if (my === token && run && !paused) timer = setTimeout(done, Math.max(900, minMs - (performance.now() - t0))); }; u.onerror = () => { if (my === token) capP.textContent = text; u.onend(); }; }
        keep.push(u); SS.speak(u);
      });
    }
    function show(i) {
      idx = i; const st = TOUR[i];
      cap.hidden = false; capT.textContent = st.t; capN.textContent = `${i + 1} / ${TOUR.length}`; capP.textContent = '';
      capBar.style.width = ((i + 1) / TOUR.length * 100).toFixed(1) + '%';
      if (st.p) select(st.p); else { select(null, false); view && view.home(); }
      clearTimeout(timer); hush(); tonIdx = -1; const my = ++token;
      timer = setTimeout(() => { if (my === token && run && !paused) say(st.s, next); }, 1300); // erst fliegen, dann sprechen
    }
    function next() { if (!run) return; if (idx + 1 >= TOUR.length) stop(); else show(idx + 1); }
    function start() {
      if (!ton) fetch(`${TON}${A.id}.json`).then((r) => r.ok ? r.json() : null).then((j) => { ton = j; }).catch(() => {});
      au.src = `${TON}${A.id}-0.mp3`; au.muted = true; au.play().then(() => { if (au.muted) au.pause(); }, () => {}); // Ton noch im Klick freischalten (iOS)
      run = true; paused = false; btnT.classList.add('on'); btnT.innerHTML = svg('pause'); btnT.setAttribute('aria-label', 'Erklärung pausieren'); btnP.innerHTML = svg('pause'); show(0); }
    function stop() { run = false; paused = false; token++; clearTimeout(timer); hush(); tonIdx = -1; cap.hidden = true; btnT.classList.remove('on'); btnT.innerHTML = svg('play'); btnT.setAttribute('aria-label', 'Erklärung starten'); }
    function togglePause() {
      if (!run) return;
      paused = !paused; token++; clearTimeout(timer); hush();
      btnP.innerHTML = svg(paused ? 'play' : 'pause'); btnP.setAttribute('aria-label', paused ? 'Weiter' : 'Pause');
      btnT.innerHTML = svg(paused ? 'play' : 'pause');
      if (!paused) say(TOUR[idx].s, next); // Aufnahme läuft weiter, die Browserstimme beginnt den Halt von vorn
    }
    btnT.addEventListener('click', (e) => { e.stopPropagation(); if (!run) start(); else togglePause(); });
    cap.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const t = b.dataset.t;
      if (t === 'p') togglePause(); else if (t === 'x') stop(); else if (t === 'n') { paused = false; btnP.innerHTML = svg('pause'); token++; hush(); next(); } });
    card.addEventListener('keydown', (e) => { if (e.key === 'Escape' && run) { stop(); e.stopPropagation(); } }, true);
    new IntersectionObserver((es) => { if (!es[0].isIntersecting && run) stop(); }).observe(card);
    window.addEventListener('pagehide', stop);
    tourApi.stop = stop;
  }

  /* ---------- Regler und Kurve ---------- */
  const C = A.ctl, K = C.curve;
  const W = 300, H = 96, X = (v) => 22 + (v - K.x[0]) / (K.x[1] - K.x[0]) * (W - 30), Y = (p) => H - 16 - (p - K.y[0]) / (K.y[1] - K.y[0]) * (H - 26);
  let pth = ''; for (let i = 0; i <= 240; i++) { const v = K.x[0] + (K.x[1] - K.x[0]) * i / 240; pth += (i ? 'L' : 'M') + X(v).toFixed(1) + ',' + Y(K.f(v)).toFixed(1); }
  curve.setAttribute('viewBox', `0 0 ${W} ${H}`);
  curve.innerHTML = `<g class="ax">${K.xt.map((v) => `<text x="${X(v)}" y="${H - 3}">${fmt(v)}</text>`).join('')}${K.yt.map(([v, l]) => `<text x="2" y="${Y(v) - 3}">${l}</text><line x1="${X(K.x[0])}" x2="${X(K.x[1])}" y1="${Y(v)}" y2="${Y(v)}"/>`).join('')}<line x1="${X(K.x[0])}" x2="${X(K.x[1])}" y1="${Y(K.y[0])}" y2="${Y(K.y[0])}"/></g>
    <path class="pc" d="${pth}"/><line class="mk-l" y1="${Y(K.y[1])}" y2="${Y(K.y[0])}"/><circle class="mk" r="4.5"/>`;
  const mkL = curve.querySelector('.mk-l'), mk = curve.querySelector('.mk');
  let lastRead = '';
  function show(b) {
    const [mx, my] = K.mark(b);
    mk.setAttribute('cx', X(mx)); mk.setAttribute('cy', Y(my)); mkL.setAttribute('x1', X(mx)); mkL.setAttribute('x2', X(mx));
    const r = C.read(b), html = r.rows.map(([l, v, u]) => `<div><span>${l}</span><b>${v}<small>${u}</small></b></div>`).join('') + `<p class="pp-st">${r.st}</p>`;
    if (html !== lastRead) { read.innerHTML = html; lastRead = html; }
    if (view) view.set(b);
  }
  function onInput() {
    const v = +ws.value;
    wv.textContent = C.out(v);
    ws.style.setProperty('--p', ((v - C.min) / (C.max - C.min) * 100).toFixed(1) + '%');
    show(C.state(v));
  }
  ws.addEventListener('input', onInput); onInput();
  // Anlagen mit Zeitverlauf (Speicher): Zustand läuft weiter, solange die Karte sichtbar ist
  if (C.live) {
    let t0 = 0, on = false;
    const tick = (t) => { if (!on) return; const dt = t0 ? Math.min(0.1, (t - t0) / 1000) : 0; t0 = t; show(C.step(+ws.value, dt)); requestAnimationFrame(tick); };
    const start = () => { if (!on) { on = true; t0 = 0; requestAnimationFrame(tick); } };
    new IntersectionObserver((es) => { if (es[0].isIntersecting) start(); else on = false; }).observe(card);
    setInterval(() => { if (!on && !document.hidden && inView(card)) start(); }, 600);
  }

  /* ---------- 3D laden ---------- */
  import('./vendor/three.min.js').then((T) => {
    view = build(T, { card, stage, dots, onPick: (id) => select(id), A });
    view.set(C.state(+ws.value)); view.highlight(sel);
    view.setFull(card.classList.contains('pp-max'));
    if (view.hasXray) tools.querySelector('[data-a="max"]').insertAdjacentHTML('beforebegin', `<button type="button" data-a="xr" aria-label="Innenleben zeigen" aria-pressed="false">${svg('xr')}</button>`);
    if (view.hasNight) tools.querySelector('[data-a="max"]').insertAdjacentHTML('beforebegin', `<button type="button" data-a="night" aria-label="Nachtansicht" aria-pressed="false">${svg('moon')}</button>`);
    load.classList.add('off');
  }).catch((e) => { console.error('kraftwerk', e); load.textContent = '3D-Modell konnte nicht geladen werden.'; });
  return { card };
}

/* =====================================================================
   3D-Szene: gemeinsamer Unterbau
   ===================================================================== */
function build(T, { card, stage, dots, onPick, A }) {
  const D = Math.PI / 180; let needs = true;
  const canvas = stage.querySelector('canvas');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  const DPR = Math.min(devicePixelRatio || 1, 2); let dpr = DPR; renderer.setPixelRatio(dpr);
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  // Außenlicht als Umgebung: Himmelsverlauf mit Sonnenfleck, einmal vorgerechnet (PMREM) – gibt Lack und Metall echte Spiegelungen
  const SUN = new T.Vector3(-0.5, 0.72, 0.48).normalize();
  {
    const env = new T.Scene();
    const sky = new T.Mesh(new T.SphereGeometry(50, 48, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: { uSun: { value: SUN } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 uSun;
        void main(){ float h = vD.y;
          vec3 zen = vec3(.20,.33,.62), hor = vec3(.78,.80,.84), gnd = vec3(.16,.15,.13);
          vec3 c = h > 0. ? mix(hor, zen, pow(h, .55)) : mix(hor * .55, gnd, pow(-h, .4));
          float s = max(dot(vD, uSun), 0.); c += vec3(1., .93, .8) * (pow(s, 900.) * 40. + pow(s, 12.) * .35);
          gl_FragColor = vec4(c, 1.); }`,
    }));
    env.add(sky);
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.02).texture; scene.environmentIntensity = 0.75; pm.dispose();
  }
  const hemi = new T.HemisphereLight(0xcfdcff, 0x2a2420, 0.35); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff1dc, 2.6); sun.castShadow = true; scene.add(sun, sun.target);
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0002; sun.shadow.radius = 3;
  const rim = new T.DirectionalLight(0x9fb8ff, 0.45); rim.position.set(200, 120, -200); scene.add(rim);
  // Schattenkamera folgt dem Blickpunkt: in der Gesamtansicht groß, in der Gondel fein aufgelöst
  let shMax = 170, shD = 500; // große Anlagen (mdl.shadowMax) brauchen mehr Abstand der Schattenkamera
  const shadowFit = (c, dist) => {
    const h = Math.max(5, Math.min(shMax, dist * 0.42)), sc = sun.shadow.camera;
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(SUN, shD);
    if (Math.abs(sc.right - h) / h > 0.04) { sc.left = -h; sc.right = h; sc.top = h; sc.bottom = -h; sc.near = shD - 200 - (shMax - 170); sc.far = shD + 260 + (shMax - 170); sc.updateProjectionMatrix(); sun.shadow.normalBias = h * 0.0012; }
  };
  const camera = new T.PerspectiveCamera(32, 1, 0.3, 4000);
  const controls = new T.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.screenSpacePanning = true;
  controls.minDistance = 5; controls.maxDistance = 1100; controls.maxPolarAngle = 0.62 * Math.PI; controls.zoomSpeed = 0.9;

  /* ---------- Materialien: pro Bauteil eigene Kopien, damit sich Teile einzeln hervorheben lassen ---------- */
  /* Oberflächen-Shader: weltfestes Rauschen (Wertrauschen, 3 Oktaven) variiert Farbe und Rauheit leicht,
     so wirken Beton, Guss und Lack nicht mehr wie Plastik. Kostet je Pixel nur ein paar Rechenschritte. */
  const NOISE = `varying vec3 vWp;
    float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
      return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float fbm(vec3 p){ return .5 * vn(p) + .3 * vn(p * 2.03) + .2 * vn(p * 4.11); }`;
  function surf(mat, { sc = 1, amp = 0.06, rough = 0.12, streak = 0 } = {}) {
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = NOISE + '\n' + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 np = vWp * ${sc.toFixed(3)}; ${streak ? 'np.y *= .12;' : ''}
          float nz = fbm(np); diffuseColor.rgb *= 1. + ${amp.toFixed(3)} * (nz - .5) * 2.;`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + ${rough.toFixed(3)} * (nz - .5) * 2., .04, 1.);`);
    };
    mat.customProgramCacheKey = () => 'surf' + sc + amp + rough + streak;
    return mat;
  }
  // Gondel- und Spinnerhülle: deckend aus der Ferne, beim Annähern Röntgenglas mit Fresnel-Kanten
  const XR = { value: 0 };
  function xrayMat(c, stripe = 0) {
    const m = new T.MeshPhysicalMaterial({ color: c, roughness: 0.35, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.2, transparent: true, side: T.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uX = XR;
      sh.vertexShader = 'varying float vLx;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLx = position.x;');
      sh.fragmentShader = 'uniform float uX; varying float vLx;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${stripe ? `if (abs(vLx) < ${stripe.toFixed(2)}) diffuseColor.rgb = vec3(.58, .006, .03);` : ''}`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float fr = pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 2.2);
        vec3 glassC = mix(gl_FragColor.rgb * .25, vec3(.75, .87, 1.), fr * .9);
        gl_FragColor = vec4(mix(gl_FragColor.rgb, glassC, uX), mix(gl_FragColor.a, .05 + .6 * fr, uX));`);
    };
    m.customProgramCacheKey = () => 'xray' + stripe;
    return m;
  }
  const M = {
    paint: () => surf(new T.MeshPhysicalMaterial({ color: 0xe6e7e3, roughness: 0.42, metalness: 0.02, clearcoat: 0.45, clearcoatRoughness: 0.25 }), { sc: 0.9, amp: 0.025, rough: 0.12 }),
    blade: () => surf(new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.0, clearcoat: 0.6, clearcoatRoughness: 0.18, side: T.DoubleSide }), { sc: 0.35, amp: 0.02, rough: 0.14, streak: 1 }),
    concrete: () => surf(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }), { sc: 1.6, amp: 0.09, rough: 0.08, streak: 1 }),
    steel: () => surf(new T.MeshStandardMaterial({ color: 0x8c96a2, roughness: 0.32, metalness: 0.85 }), { sc: 6, amp: 0.05, rough: 0.12 }),
    dark: () => surf(new T.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.5, metalness: 0.4 }), { sc: 5, amp: 0.06, rough: 0.1 }),
    cast: () => surf(new T.MeshStandardMaterial({ color: 0x5f6670, roughness: 0.62, metalness: 0.6 }), { sc: 9, amp: 0.1, rough: 0.18 }),
    copper: () => new T.MeshStandardMaterial({ color: 0xb87333, roughness: 0.32, metalness: 0.9 }),
    cab: () => surf(new T.MeshStandardMaterial({ color: 0xc9ccd2, roughness: 0.45, metalness: 0.15 }), { sc: 3, amp: 0.03, rough: 0.1 }),
    red: () => new T.MeshPhysicalMaterial({ color: 0xc8102e, roughness: 0.45, clearcoat: 0.4 }),
    lamp: () => new T.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 0, roughness: 0.3 }),
    shell: (c = 0xe6e7e3, stripe = 0) => xrayMat(c, stripe),
  };
  const PARTS = {}; // id -> { meshes:[], mats:[] }
  const pickables = [], shells = [];
  function reg(mesh, part, opt = {}) {
    mesh.userData.part = part; (PARTS[part] ||= { meshes: [], mats: [] });
    PARTS[part].meshes.push(mesh); for (const mt of [].concat(mesh.material)) if (!PARTS[part].mats.includes(mt)) PARTS[part].mats.push(mt);
    if (opt.shell) { mesh.userData.shell = true; shells.push(mesh); }
    pickables.push(mesh); return mesh;
  }
  const mesh = (g, m, part, opt) => reg(new T.Mesh(g, m), part, opt);
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cylX = (r1, r2, len, seg = 40) => new T.CylinderGeometry(r2, r1, len, seg).rotateZ(-Math.PI / 2); // Achse entlang +x, r1 vorn (−x)
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

  const world = new T.Group(); scene.add(world);

  /* ---------- Boden ---------- */
  {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    gr.addColorStop(0, 'rgba(20,22,30,.78)'); gr.addColorStop(0.55, 'rgba(14,15,22,.5)'); gr.addColorStop(1, 'rgba(10,10,15,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1;
    for (let r = 32; r < 256; r += 32) { g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke(); }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const ground = new T.Mesh(new T.CircleGeometry(300, 96).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    ground.renderOrder = 2; ground.userData.leer = true; world.add(ground);
  }

  /* Hilfen für sauberes Anordnen: Quader über ihre Grenzen anlegen (nichts „ineinander geschoben“),
     abgerundete Quader für Gussteile, Ringe (Kreisringe) über Innen-/Außenradius */
  const span = (x0, x1, y0, y1, z0, z1, mat, part, parent, r = 0) => {
    const g = r ? new T.RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 2, r) : box(x1 - x0, y1 - y0, z1 - z0);
    const m = at(mesh(g, mat, part), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(m); return m;
  };
  const annulus = (ri, ro, y0, y1, seg = 96) => new T.LatheGeometry([[ri, y0], [ro, y0], [ro, y1], [ri, y1], [ri, y0]].map(([r, y]) => new T.Vector2(r, y)), seg);
  const instRing = (geo, mat, n, place) => {
    const im = new T.InstancedMesh(geo, mat, n), m4 = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), sc = new T.Vector3(1, 1, 1);
    for (let k = 0; k < n; k++) { place(k, p, q, sc); im.setMatrixAt(k, m4.compose(p, q, sc)); }
    return im;
  };
  const boltGeo = new T.CylinderGeometry(0.035, 0.035, 1, 6);
  // Schraubenkranz auf einer Fläche: Achse 'y' (liegend im Ring um y) oder 'x'; Schraubenköpfe stehen h über der Fläche
  const bolts = (parent, part, n, r, at0, axis = 'y', h = 0.08, d = 1.2) => {
    const qx = new T.Quaternion().setFromEuler(new T.Euler(0, 0, Math.PI / 2));
    const im = instRing(boltGeo, M.steel(), n, (k, p, q, sc) => {
      const a = k / n * Math.PI * 2; sc.set(d, Math.abs(h), d);
      if (axis === 'y') { p.set(Math.cos(a) * r, at0 + h / 2, Math.sin(a) * r); q.identity(); }
      else { p.set(at0 + h / 2, Math.cos(a) * r, Math.sin(a) * r); q.copy(qx); }
    });
    parent.add(reg(im, part)); return im;
  };

  /* Leuchtende Fließstreifen auf Kabeln: zeigen, wohin der Strom gerade fließt. Phase und Stärke setzt das Modell. */
  const flow = (pts, r, color, parent, rep = 1, o = {}) => { // o.soft: lange, weiche Schwaden statt kurzer Striche; o.amp: Helligkeit
    const u = { uPh: { value: 0 }, uA: { value: 0 }, uR: { value: rep }, uS: { value: o.soft ? 1 : 0 }, uK: { value: o.amp ?? 1 }, uC: { value: new T.Color(color) }, uD: { value: new T.Color(o.c2 ?? color) } }; // o.c2: Farbe am Ende der Strecke
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.deck ? T.NormalBlending : T.AdditiveBlending, uniforms: u, // o.deck: Farbe deckend auftragen (auf hellen Rohren)
      vertexShader: 'varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uPh, uA, uR, uS, uK; uniform vec3 uC, uD; varying float vU; void main(){ float f = fract(vU * uR - uPh); float a = mix(smoothstep(0., .1, f) * (1. - smoothstep(.28, .4, f)), smoothstep(0., .55, f) * (1. - smoothstep(.6, 1., f)), uS); gl_FragColor = ' + (o.deck ? 'vec4(mix(uC, uD, vU), a * uA * uK)' : 'vec4(mix(uC, uD, vU) * a * uA * uK, 1.)') + '; }' });
    // pts: Punktliste, Kurve oder Liste davon (mehrere Strähnen in einem Netz)
    const list = pts.isBufferGeometry ? [] : (pts.getPoint || Array.isArray(pts[0][0]) || pts[0].getPoint) ? (pts.getPoint ? [pts] : pts) : [pts];
    const geos = list.map((q) => { const c = q.getPoint ? q : new T.CatmullRomCurve3(q.map((v) => new T.Vector3(...v)), false, 'catmullrom', 0.05);
      const viele = list.length > 6 && r < 0.15; // viele dünne Fäden: gröberes Netz, im Bild nicht zu unterscheiden
      return new T.TubeGeometry(c, Math.max(8, Math.round(c.getLength() * (viele ? 1.5 : 3)), (q.length || 4) * (viele ? 7 : 12)), r, r > 0.8 ? 24 : r > 0.25 ? 14 : viele ? 4 : 6); });
    let g = pts.isBufferGeometry ? pts : geos[0]; // fertiges Netz: uv.x = Meter
    if (geos.length > 1) { // einfache Zusammenführung (gleiche Attribute)
      const pos = [], uv = [], idx = []; let o = 0;
      for (const q of geos) { pos.push(...q.attributes.position.array); uv.push(...q.attributes.uv.array); for (const i of q.index.array) idx.push(i + o); o += q.attributes.position.count; q.dispose(); }
      g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    }
    const t = new T.Mesh(g, m); t.renderOrder = 4; t.userData.fx = true; parent.add(t);
    return u;
  };
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const mdl = MODELS[A.id]({ T, D, M, renderer, world, scene, sun, mesh, reg, span, box, cylX, at, annulus, instRing, bolts, flow, PARTS, V3, MOTION, XR });

  /* ---------- Schatten ---------- */
  world.traverse((o) => { if (o.isMesh && !o.userData.fx) { o.castShadow = !o.userData.lamp && !o.userData.noShadow; o.receiveShadow = true; } });
  {
    const sg = new T.Mesh(new T.CircleGeometry(300, 96).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.42, transparent: true, depthWrite: false }));
    sg.position.y = 0.02; sg.receiveShadow = true; sg.renderOrder = 3; sg.userData.leer = true; world.add(sg);
  }

  /* ---------- Umgebung: Himmel und Landschaft statt der dunklen Bodenscheibe, wenn das Modell sie beschreibt ---------- */
  const env = mdl.umgebung ? umgebung({ T, renderer, scene, sonne: SUN }, mdl.umgebung) : null;
  if (env) { SUN.set(-0.62, 0.52, 0.6).normalize(); world.traverse((o) => { if (o.userData.leer) o.visible = false; }); hemi.intensity = 0.6; camera.far = 9000; camera.updateProjectionMatrix(); }

  /* ---------- Hervorheben ---------- */
  const ORANGE = new T.Color(0xff7a1a), HOVER = new T.Color(0xffc48a);
  let selId = null, hovId = null;
  world.traverse((o) => { if (o.userData.lamp) o.material.userData.lampMat = true; });
  function paintSel() {
    for (const [id, p] of Object.entries(PARTS)) for (const m of p.mats) {
      if (m.userData.lampMat || !m.emissive) continue;
      if ((m.userData.keepColor || mdl.keepColors) && (id === selId || id === hovId)) { m.emissive.copy(m.color); m.emissiveIntensity = (id === selId ? 0.75 : 0.45) * (mdl.keepColors ? 0.25 : 1); } // eigene Farbe aufhellen statt orange
      else if (id === selId) { m.emissive.copy(ORANGE); m.emissiveIntensity = 0.55; }
      else if (id === hovId) { m.emissive.copy(HOVER); m.emissiveIntensity = 0.28; }
      else { m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = 0; }
    }
    needs = true;
  }

  /* ---------- Kamera ---------- */
  const ORDER = A.order, INNER = new Set(A.inner);
  const HOME = mdl.HOME;
  if (mdl.maxDist) controls.maxDistance = mdl.maxDist;
  if (mdl.shadowMax) { shMax = mdl.shadowMax; shD = 900; }
  if (mdl.minDist) controls.minDistance = mdl.minDist;
  if (mdl.near) { camera.near = mdl.near; camera.updateProjectionMatrix(); }
  camera.position.copy(HOME.p); controls.target.copy(HOME.t); controls.update();
  let fly = null;
  function flyTo(t, p, ms = 1100) { fly = { t0: performance.now(), ms, a: { t: controls.target.clone(), p: camera.position.clone() }, b: { t, p } }; needs = true; }
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const tmpBox = new T.Box3(), tmpV = new T.Vector3(), tmpS = new T.Sphere();
  function partBox(id) {
    tmpBox.makeEmpty(); world.updateMatrixWorld(true);
    for (const m of PARTS[id].meshes) tmpBox.expandByObject(m);
    return tmpBox;
  }
  // Blickrichtung (von der Szene aus zur Kamera) und Abstand je Bauteil; Mittelpunkt sonst aus der Hüllkugel
  const VIEW = mdl.VIEW || {};
  function focus(id) {
    if (!id) { home(); return; }
    const v = VIEW[id] || {}; let c, d = v.d;
    if (v.c) c = v.c(); else { partBox(id).getBoundingSphere(tmpS); c = tmpS.center.clone(); d = d || Math.max(9, tmpS.radius * 3.4); }
    const dir = v.dir ? V3(...v.dir).normalize() : camera.position.clone().sub(controls.target).normalize();
    flyTo(c, c.clone().addScaledVector(dir, d));
  }
  function home() { flyTo(HOME.t.clone(), HOME.p.clone()); }

  /* ---------- Punkte ---------- */
  const anchor = {};
  for (const id of ORDER) if (PARTS[id]) { partBox(id).getCenter(tmpV); anchor[id] = tmpV.clone(); }
  Object.assign(anchor, mdl.anchor || {});
  const dyn = mdl.dyn || {};
  // Punkte erst ab dieser Kameranähe zeigen, damit sie sich in der Gesamtansicht nicht stapeln
  const DOTR = mdl.DOTR || {};
  /* Schilder an einzelnen Komponenten: erscheinen, wenn das Bauteil gewählt ist. Überdecken sich zwei, bleibt das frühere stehen. */
  const TAGS = (mdl.schilder || []).map(([part, t, sub, p]) => { const el = document.createElement('div'); el.className = 'pp-tag'; el.innerHTML = `<b>${t}</b>${sub ? `<span>${sub}</span>` : ''}`; dots.appendChild(el); return { part, el, p: new T.Vector3(...p), w: 0, h: 0 }; });
  function schilder(W, H) {
    if (!TAGS.length) return;
    const da = [], sp = selId && (dyn[selId] ? dyn[selId](tmpV) : anchor[selId]);
    if (sp) { tmpV.copy(sp).project(camera); const x = (tmpV.x + 1) / 2 * W, y = (1 - tmpV.y) / 2 * H, n = dotEls[selId]?.querySelector('span'); da.push([x - 12, y - 13, x + 24 + (n ? n.offsetWidth : 0), y + 13]); } // Platz für den Punkt des gewählten Bauteils
    for (const g of TAGS) {
      let ok = g.part === selId && !fly;
      if (ok) {
        if (!g.w) { g.w = g.el.offsetWidth; g.h = g.el.offsetHeight; }
        tmpV.copy(g.p).project(camera); const x = (tmpV.x + 1) / 2 * W, y = (1 - tmpV.y) / 2 * H, r = [x - g.w / 2, y - g.h - 14, x + g.w / 2, y - 6];
        ok = tmpV.z < 1 && r[0] > 4 && r[2] < W - (H > 420 ? 58 : 4) && r[1] > 4 && y < H - 4 && !da.some((q) => r[0] < q[2] + 4 && r[2] > q[0] - 4 && r[1] < q[3] + 2 && r[3] > q[1] - 2);
        if (ok) { da.push(r); g.el.style.transform = `translate3d(${(x - g.w / 2).toFixed(1)}px,${(y - g.h - 14).toFixed(1)}px,0)`; }
      }
      g.el.classList.toggle('vis', ok);
    }
  }
  const dotEls = {}; dots.querySelectorAll('button').forEach((b) => { dotEls[b.dataset.p] = b; });

  /* ---------- Zeiger: Auswählen und Hover ---------- */
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  let xray = 0, down = null, xForce = false;
  function pick(e) {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickables, false);
    for (const h of hits) { if (h.object.userData.shell && (xray > 0.5 || mdl.eigenesGlas) && !(h.object.userData.schnitt && mdl.wand(h.point))) continue; if (!h.object.visible || !h.object.parent.visible || (mdl.hidden && mdl.hidden(h.point))) continue; return h.object.userData.part; }
    return null;
  }
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
    if (moved > 6) return; const id = pick(e); onPick(id);
  });
  let hovQ = null;
  const unhover = () => { hovQ = null; if (hovId) { dotEls[hovId] && dotEls[hovId].classList.remove('hov'); hovId = null; paintSel(); canvas.style.cursor = ''; } };
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) hovQ = e; });
  canvas.addEventListener('pointerleave', unhover); canvas.addEventListener('mouseleave', unhover);
  controls.addEventListener('start', () => { fly = null; });
  controls.addEventListener('change', () => { needs = true; });

  /* ---------- Größe, Sichtbarkeit, Vollbild ---------- */
  const coarse = matchMedia('(pointer: coarse)').matches;
  let full = false;
  function setFull(on) {
    full = on; controls.enableZoom = on || !coarse; controls.enabled = on || !coarse;
    canvas.style.touchAction = controls.enabled ? 'none' : 'pan-y';
    needs = true;
  }
  canvas.addEventListener('wheel', (e) => { if (!full && !e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); }, { capture: true, passive: true });
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); needs = true;
  }
  new ResizeObserver(resize).observe(stage); resize();
  let visible = true, running = false;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; kick(); }, { rootMargin: '100px' }).observe(stage);
  document.addEventListener('visibilitychange', kick);
  // Der Beobachter meldet sich nicht immer, wenn die Technik-Seite per Fahrt hereinkommt: ab und zu selbst nachsehen
  setInterval(() => { if (!running && !document.hidden && inView(stage)) { visible = true; kick(); } }, 600);

  /* ---------- Schleife ---------- */
  let last = performance.now(); const pf = { n: 0, s: 0 }; let night = 0, nightT = 0;
  function kick() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
  function loop(now) {
    if (!visible || document.hidden) { running = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // Auflösung passt sich an: ruckelt es, rendert die Szene etwas gröber, sonst wieder scharf
    pf.n++; pf.s += dt;
    if (pf.n >= 60) { const avg = pf.s / pf.n; pf.n = 0; pf.s = 0;
      if (avg > 1 / 45 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); }
      else if (avg < 1 / 100 && dpr < DPR) { dpr = Math.min(DPR, dpr + 0.25); renderer.setPixelRatio(dpr); resize(); } }
    mdl.tick(dt, now);
    // Nachtansicht: Licht weich herunterfahren, das Modell schaltet seine eigene Beleuchtung dazu
    if (night !== nightT) {
      night = nightT > night ? Math.min(nightT, night + dt * 1.2) : Math.max(nightT, night - dt * 1.2);
      const n = night * night * (3 - 2 * night);
      sun.intensity = 2.6 * (1 - 0.97 * n); rim.intensity = 0.45 * (1 - 0.5 * n); hemi.intensity = (env ? 0.6 : 0.35) * (1 - 0.6 * n);
      scene.environmentIntensity = 0.75 * (1 - 0.93 * n); mdl.night(n);
    }
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / fly.ms), e = ease(k);
      controls.target.lerpVectors(fly.a.t, fly.b.t, e); camera.position.lerpVectors(fly.a.p, fly.b.p, e);
      if (k >= 1) fly = null;
    }
    controls.update();
    if (env && camera.position.y < 1.6) camera.position.y = 1.6; // nicht unter die Landschaft
    shadowFit(controls.target, camera.position.distanceTo(controls.target));
    // Hüllen (Gondel, Container) durchsichtig, sobald man nahe ist oder ein Innenteil gewählt hat
    if (shells.length) {
      const xr = mdl.xray ? mdl.xray(camera, selId, INNER) : 0, tgt = xForce ? 1 : xr; // Knopf „Innenleben“ erzwingt die Röntgensicht
      xray += (tgt - xray) * Math.min(1, dt * 5); XR.value = xray;
      if (mdl.schnitt) mdl.schnitt(xray, camera, dt);
      for (const s of shells) {
        if (s.userData.schnitt) { s.castShadow = xray < 0.05; continue; } // Hallenhülle: wird geschnitten statt durchsichtig
        for (const m of [].concat(s.material)) m.depthWrite = xray < 0.5; s.castShadow = xray < 0.5;
        if (s.userData.edges) s.userData.edges.material.opacity = 0.16 * xray;
      }
    }
    if (hovQ) { const id = pick(hovQ); hovQ = null; if (id !== hovId) { if (dotEls[hovId]) dotEls[hovId].classList.remove('hov'); hovId = id; if (dotEls[id]) dotEls[id].classList.add('hov'); paintSel(); canvas.style.cursor = id ? 'pointer' : ''; } }
    if (env) env.tick(camera, night * night * (3 - 2 * night), xray);
    renderer.render(scene, camera);
    // Punkte projizieren
    const W = stage.clientWidth, H = stage.clientHeight;
    for (const id of ORDER) {
      const el = dotEls[id]; const p = dyn[id] ? dyn[id](tmpV) : anchor[id]; if (!p || !el) continue;
      const show = !(mdl.solo && mdl.solo()) && (id === selId || id === hovId || camera.position.distanceTo(p) < (DOTR[id] ?? 1e9));
      tmpV.copy(p).project(camera);
      const vis = show && tmpV.z < 1 && Math.abs(tmpV.x) < 1.05 && Math.abs(tmpV.y) < 1.05;
      el.classList.toggle('vis', vis);
      if (vis) el.style.transform = `translate3d(${((tmpV.x + 1) / 2 * W).toFixed(1)}px,${((1 - tmpV.y) / 2 * H).toFixed(1)}px,0)`;
    }
    schilder(W, H);
    needs = false;
    requestAnimationFrame(loop);
  }
  kick();

  return {
    highlight(id) { selId = id; paintSel(); },
    focus, home,
    dolly(f) { const d = camera.position.clone().sub(controls.target); const n = Math.min(controls.maxDistance, Math.max(controls.minDistance, d.length() * f)); flyTo(controls.target.clone(), controls.target.clone().add(d.setLength(n)), 500); kick(); },
    set(b) { mdl.set(b); kick(); }, setFull,
    hasNight: !!mdl.night, setNight(on) { nightT = on ? 1 : 0; kick(); },
    hasXray: shells.length > 0, setXray(on) { xForce = on; kick(); },
  };
}

/* =====================================================================
   Windenergieanlage (Nordex N163/5.X auf 164-m-Hybridturm). Wind kommt aus −x.
   ===================================================================== */
function modelWind(c) {
  const { T, D, M, world, mesh, reg, span, box, cylX, at, annulus, instRing, bolts, PARTS, V3, MOTION } = c;
  /* ---------- Fundament (Ø 24 m, 2,8 m hoch, 0,89 m eingebunden) ---------- */
  const slopeY = (r) => 1.31 - (r - 5.45) * (1.5 / 6.55); // Oberseite des Sporns
  {
    const prof = [[0, -0.89], [12, -0.89], [12, -0.19], [5.45, 1.31], [5.45, 1.91], [0, 1.91]].map(([r, y]) => new T.Vector2(r, y));
    const g = new T.LatheGeometry(prof, 96); const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([0.62, 0.6, 0.57], i * 3); g.setAttribute('color', new T.BufferAttribute(col, 3));
    world.add(mesh(g, M.concrete(), 'fundament'));
  }

  /* ---------- Turm: Betonteil bis ca. 102 m, darüber zwei Stahlsektionen ---------- */
  const TT = 161.1; // Turmkopf (Oberkante Flansch), Nabe dann auf 164 m
  const rAt = (y) => (y <= 102 ? 4.75 + (2.25 - 4.75) * Math.pow((y - 1.91) / (102 - 1.91), 0.85) : 2.2 + (1.78 - 2.2) * (y - 102) / (TT - 102));
  {
    const cuts = new Set([1.91, 38.5, 41.5, 102, 131.5, TT]); for (let y = 1.91 + 3.85; y < 102; y += 3.85) cuts.add(+y.toFixed(2));
    const ys = [...cuts].sort((a, b) => a - b);
    const prof = [], tag = [];
    ys.forEach((y, i) => {
      const r = rAt(y);
      if (i > 0) { prof.push(new T.Vector2(r, y)); tag.push(ys[i - 1]); }
      if (i < ys.length - 1) { prof.push(new T.Vector2(r, y)); tag.push(y); }
    });
    const g = new T.LatheGeometry(prof, 96);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), pc = prof.length;
    for (let i = 0; i < n; i++) {
      const y0 = tag[i % pc]; let c;
      if (y0 >= 38.5 && y0 < 41.5) c = [0.78, 0.06, 0.14];
      else if (y0 < 102) { const k = Math.round((y0 - 1.91) / 3.85) % 2 ? 0.015 : -0.015; c = [0.76 + k, 0.745 + k, 0.71 + k]; }
      else c = [0.88, 0.89, 0.875];
      col.set(c, i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
    world.add(mesh(g, M.concrete(), 'turm'));
    // Kopfflansch: schließt den Turm oben ab, darauf sitzt das Azimutlager
    world.add(at(mesh(annulus(1.45, rAt(TT), -0.06, 0), M.steel(), 'turm'), 0, TT, 0));
    // Tür (leicht zurückgesetzt), Rahmen, zwei Stufen vom Sockel auf den Sporn
    const rD = rAt(3.2);
    span(-rD - 0.02, -rD + 0.2, 1.91, 4.31, -0.6, 0.6, M.dark(), 'netz', world);
    span(-rD - 0.06, -rD + 0.02, 1.91, 4.43, -0.72, -0.6, M.steel(), 'netz', world);
    span(-rD - 0.06, -rD + 0.02, 1.91, 4.43, 0.6, 0.72, M.steel(), 'netz', world);
    span(-rD - 0.06, -rD + 0.02, 4.31, 4.43, -0.6, 0.6, M.steel(), 'netz', world);
    span(-5.8, -5.45, slopeY(5.8), 1.61, -0.8, 0.8, M.steel(), 'netz', world);
    span(-6.15, -5.8, slopeY(6.15), 1.31, -0.8, 0.8, M.steel(), 'netz', world);
    // Mittelspannungsschaltanlage im Turmfuß, Kabel durch das Fundament zum Umspannwerk
    span(1.0, 2.2, 1.91, 4.11, -1.6, 1.6, M.cab(), 'netz', world);
    const cable = new T.CatmullRomCurve3([new T.Vector3(1.6, 1.91, 0), new T.Vector3(1.6, -0.2, 0.6), new T.Vector3(3, -1.2, 16), new T.Vector3(12, -1.2, 80), new T.Vector3(20, -1.2, 150)]);
    world.add(mesh(new T.TubeGeometry(cable, 80, 0.18, 8), M.copper(), 'netz'));
    // Turmbefeuerung: 6 rote Dauerlichter auf ca. 102 m, je an einem kurzen Ausleger
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2, r0 = rAt(102.6), g = new T.Group(); g.position.set(0, 102.6, 0); g.rotation.y = -a; world.add(g);
      span(r0 - 0.05, r0 + 0.3, -0.04, 0.04, -0.04, 0.04, M.steel(), 'befeuerung', g);
      const l = at(mesh(new T.SphereGeometry(0.14, 14, 10), M.lamp(), 'befeuerung'), r0 + 0.42, 0, 0); l.userData.lamp = 'turm'; g.add(l);
    }
  }

  /* ---------- Gondel ----------
     Koordinaten der Gondel: Ursprung = Turmachse auf Flanschoberkante, x zeigt mit dem Wind nach hinten.
     Aufbau von unten: Azimutlager 0–0,25 m, Maschinenträger ab 0,25 m, Rahmen und Boden hinten, alles stößt nur aneinander. */
  const yaw = new T.Group(); yaw.position.y = TT; world.add(yaw);
  const NL = -4.6, NR = 8.2, NH = 4.0, NW = 4.3; // Maschinenhaus 12,8 × 4,3 × 4,0 m
  const TH = -5 * D, cT = Math.cos(TH), sT = Math.sin(TH);
  const T2Y = (x, y) => [0.5 + x * cT - y * sT, 2.2 + x * sT + y * cT]; // Triebstrang-Koordinaten → Gondel
  const SHAFT_FRONT = T2Y(-5.1, 0); // wo die Welle die Gondelfront durchstößt
  {
    // Hülle: Boden offen (Turmdurchgang), Front mit Öffnung für die Rotorwelle, roter Streifen per Shader
    const hb = new T.RoundedBoxGeometry(NR - NL, NH, NW, 4, 0.5).toNonIndexed();
    const P = hb.attributes.position, keep = [], hx = (NR - NL) / 2, hy = NH / 2;
    for (let i = 0; i < P.count; i += 3) {
      let floor = true, front = true;
      for (let j = 0; j < 3; j++) { if (Math.abs(P.getY(i + j) + hy) > 1e-3) floor = false; if (Math.abs(P.getX(i + j) + hx) > 1e-3) front = false; }
      if (!floor && !front) keep.push(i);
    }
    const cut = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) {
      const a = hb.attributes[k], arr = new Float32Array(keep.length * 3 * a.itemSize);
      keep.forEach((i, n) => { for (let j = 0; j < 3 * a.itemSize; j++) arr[n * 3 * a.itemSize + j] = a.array[i * a.itemSize + j]; });
      cut.setAttribute(k, new T.BufferAttribute(arr, a.itemSize));
    }
    const fs = new T.Shape(); fs.moveTo(-NW / 2 + 0.5, -hy + 0.5); fs.lineTo(NW / 2 - 0.5, -hy + 0.5); fs.lineTo(NW / 2 - 0.5, hy - 0.5); fs.lineTo(-NW / 2 + 0.5, hy - 0.5);
    const hole = new T.Path(); hole.absarc(0, SHAFT_FRONT[1] - hy, 0.85, 0, Math.PI * 2, true); fs.holes.push(hole);
    const fg = new T.ShapeGeometry(fs, 24).rotateY(-Math.PI / 2).toNonIndexed(); fg.translate(-hx, 0, 0);
    const hg = T.mergeGeometries([cut, fg]);
    const h = at(mesh(hg, M.shell(0xe6e7e3, 1.0), 'gondel', { shell: true }), (NL + NR) / 2, NH / 2, 0); yaw.add(h);
    const ed = new T.LineSegments(new T.EdgesGeometry(hg, 25), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); h.add(ed); h.userData.edges = ed;

    // Azimut: Drehlager (Ring 1,45–1,95 m) auf dem Turmflansch, innen verzahnt, sechs Antriebe hinten am Träger
    yaw.add(mesh(annulus(1.45, 1.95, 0, 0.25), M.steel(), 'azimut'));
    yaw.add(reg(instRing(new T.BoxGeometry(0.08, 0.2, 0.055), M.steel(), 140, (k, p, q) => { const a = k / 140 * Math.PI * 2; p.set(Math.cos(a) * 1.41, 0.125, Math.sin(a) * 1.41); q.setFromEuler(new T.Euler(0, -a, 0)); }), 'azimut'));
    bolts(yaw, 'azimut', 72, 1.85, 0.25, 'y', 0.07, 1.3);
    [-70, -42, -14, 14, 42, 70].forEach((deg) => {
      const a = deg * D, g = new T.Group(); g.position.set(Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25); yaw.add(g);
      g.add(at(mesh(new T.CylinderGeometry(0.13, 0.13, 0.2, 18), M.steel(), 'azimut'), 0, 0.13, 0)); // Ritzel im Zahnkranz
      g.add(at(mesh(new T.CylinderGeometry(0.2, 0.2, 0.43, 20), M.steel(), 'azimut'), 0, 0.65 + 0.215, 0)); // Planetengetriebe
      g.add(at(mesh(new T.CylinderGeometry(0.22, 0.22, 0.28, 20), M.dark(), 'azimut'), 0, 1.08 + 0.14, 0)); // Motor mit Bremse
    });

    // Maschinenträger (Guss): Grundplatte, Lagerbock vorn, Seitenwangen für die Getriebestützen
    span(-4.5, 1.4, 0.25, 0.65, -1.9, 1.9, M.cast(), 'gondel', yaw, 0.08);
    const brg = T2Y(-4.4, -1.1); // Unterkante Hauptlagergehäuse
    span(-4.45, -3.45, 0.65, brg[1] + 0.12, -0.95, 0.95, M.cast(), 'gondel', yaw, 0.08);
    for (const z of [-1, 1]) span(-3.45, 1.4, 0.65, 1.7, z < 0 ? -1.9 : 1.55, z < 0 ? -1.55 : 1.9, M.cast(), 'gondel', yaw, 0.06);
    // hinterer Rahmen: Längsträger, Querträger, Gitterrost als Boden
    for (const z of [-1, 1]) span(1.4, 8.0, 0.35, 0.65, z < 0 ? -1.9 : 1.55, z < 0 ? -1.55 : 1.9, M.cast(), 'gondel', yaw);
    for (const x of [4.0, 7.8]) span(x, x + 0.2, 0.35, 0.65, -1.55, 1.55, M.cast(), 'gondel', yaw);
    span(1.4, 8.0, 0.65, 0.69, -1.55, 1.55, M.dark(), 'gondel', yaw);
    // Kranbahn über den Schränken mit Laufkatze über dem Trafo
    span(1.6, 7.9, 3.8, 3.9, 1.05, 1.15, M.dark(), 'gondel', yaw);
    span(6.75, 7.25, 3.45, 3.8, 0.9, 1.3, M.red(), 'gondel', yaw);
    // Umrichter-Schränke auf dem Boden neben dem Generator
    for (let k = 0; k < 3; k++) span(3.3 + k * 0.8, 3.3 + k * 0.8 + 0.78, 0.69, 2.89, 1.25, 1.95, M.cab(), 'umrichter', yaw);
    // Transformator am Heck: Kessel, Kühlrippen an beiden Seiten, Durchführungen oben
    span(6.3, 7.9, 0.69, 2.59, -1.15, 1.15, M.dark(), 'trafo', yaw);
    for (let k = 0; k < 7; k++) for (const z of [-1, 1]) span(6.45 + k * 0.2, 6.49 + k * 0.2, 0.9, 2.4, z < 0 ? -1.4 : 1.15, z < 0 ? -1.15 : 1.4, M.dark(), 'trafo', yaw);
    for (const z of [-0.6, 0, 0.6]) yaw.add(at(mesh(new T.CylinderGeometry(0.08, 0.12, 0.5, 14), M.cab(), 'trafo'), 6.65, 2.84, z));
    // Rückkühler auf dem Dach (passiv): Grundrahmen, Seitenwände, Lamellen, Deckel
    {
      const c = new T.Group(); c.position.set(6.6, NH, 0); yaw.add(c);
      for (const z of [-1.6, 1.5]) span(-1.3, 1.3, 0, 0.12, z, z + 0.1, M.steel(), 'kuehlung', c);
      for (const z of [-1.6, 1.5]) span(-1.3, 1.3, 0.12, 2.67, z, z + 0.1, M.paint(), 'kuehlung', c);
      for (const x of [-1, 1]) for (const y of [[0.12, 0.2], [2.59, 2.67]]) span(x < 0 ? -1.3 : 1.2, x < 0 ? -1.2 : 1.3, y[0], y[1], -1.5, 1.5, M.steel(), 'kuehlung', c);
      for (let k = 0; k < 16; k++) { const z = -1.4 + k * (2.8 / 15); span(-1.2, 1.2, 0.15, 2.64, z - 0.015, z + 0.015, M.steel(), 'kuehlung', c); }
      span(-1.3, 1.3, 2.67, 2.77, -1.6, 1.6, M.paint(), 'kuehlung', c);
      for (const z of [-0.6, 0.6]) yaw.add(at(mesh(new T.CylinderGeometry(0.08, 0.08, 0.5, 12), M.steel(), 'kuehlung'), 5.6, NH - 0.1, z)); // Leitungen durchs Dach
    }
    // Dachluke und Geländer
    span(0.6, 1.6, NH, NH + 0.12, -0.45, 0.45, M.paint(), 'gondel', yaw);
    for (const z of [-1.55, 1.55]) {
      span(0.2, 4.2, NH + 1.0, NH + 1.04, z - 0.02, z + 0.02, M.steel(), 'gondel', yaw);
      for (let k = 0; k < 5; k++) yaw.add(at(mesh(new T.CylinderGeometry(0.02, 0.02, 1.0, 6), M.steel(), 'gondel'), 0.22 + k * 0.99, NH + 0.5, z));
    }
    // Windmessung über dem Kühler: Mast mit Schalenkreuz und Windfahne, Mast mit Ultraschallsensor
    const cups = new T.Group();
    for (const [z, kind] of [[-1.2, 'cup'], [1.2, 'us']]) {
      const g = new T.Group(); g.position.set(4.6, NH, z); yaw.add(g);
      g.add(at(mesh(new T.CylinderGeometry(0.05, 0.07, 3.0, 10), M.paint(), 'messung'), 0, 1.5, 0));
      if (kind === 'cup') {
        g.add(at(mesh(new T.CylinderGeometry(0.03, 0.03, 0.12, 8), M.steel(), 'messung'), 0, 3.06, 0));
        cups.position.y = 3.14; g.add(cups);
        for (let k = 0; k < 3; k++) {
          const a = k / 3 * Math.PI * 2, arm = at(mesh(box(0.3, 0.02, 0.02), M.paint(), 'messung'), Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16); arm.rotation.y = -a; cups.add(arm);
          const cup = at(mesh(new T.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.paint(), 'messung'), Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36); cup.rotation.set(0, -a, Math.PI / 2); cups.add(cup);
        }
        // Windfahne an einem Querarm unterhalb des Schalenkreuzes
        span(-0.02, 0.5, 2.7, 2.73, -0.015, 0.015, M.steel(), 'messung', g);
        span(0.5, 0.52, 2.62, 2.9, -0.015, 0.015, M.steel(), 'messung', g);
        span(0.52, 0.9, 2.66, 2.86, -0.008, 0.008, M.paint(), 'messung', g);
      } else {
        g.add(at(mesh(new T.CylinderGeometry(0.12, 0.12, 0.08, 16), M.paint(), 'messung'), 0, 3.04, 0));
        for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; g.add(at(mesh(new T.CylinderGeometry(0.015, 0.015, 0.3, 6), M.dark(), 'messung'), Math.cos(a) * 0.09, 3.23, Math.sin(a) * 0.09)); }
        g.add(at(mesh(new T.CylinderGeometry(0.12, 0.12, 0.06, 16), M.paint(), 'messung'), 0, 3.41, 0));
      }
    }
    // Gefahrenfeuer „W, rot“ als höchster Punkt auf dem Kühlerdeckel
    for (const z of [-1.3, 1.3]) {
      yaw.add(at(mesh(new T.CylinderGeometry(0.04, 0.05, 0.55, 8), M.paint(), 'befeuerung'), 7.6, NH + 2.77 + 0.275, z));
      const l = at(mesh(new T.SphereGeometry(0.15, 14, 10), M.lamp(), 'befeuerung'), 7.6, NH + 2.77 + 0.55 + 0.13, z); l.userData.lamp = 'dach'; yaw.add(l);
    }
    yaw.userData.cups = cups;
  }

  /* ---------- Triebstrang (um 5° geneigt) ----------
     Achse = x. Dreipunktlagerung: Hauptlager vorn auf dem Lagerbock, Getriebe hinten über zwei Stützen auf den Seitenwangen. */
  const tilt = new T.Group(); tilt.position.set(0.5, 2.2, 0); tilt.rotation.z = TH; yaw.add(tilt);
  const HX = -8.1; // Nabenmitte auf der Wellenachse
  const fast = new T.Group(); // schnelle Welle (Bremsscheibe, Kupplung)
  {
    tilt.add(at(mesh(cylX(0.62, 0.5, 3.45, 48), M.steel(), 'welle'), (-5.7 - 2.25) / 2, 0, 0)); // Hauptwelle: Nabenflansch bis Getriebe
    tilt.add(at(mesh(cylX(1.1, 1.1, 1.2, 64), M.cast(), 'welle'), -4.4, 0, 0)); // Hauptlagergehäuse
    bolts(tilt, 'welle', 36, 0.9, -3.8, 'x', 0.08, 1.4);
    // Getriebe: zwei Planetenstufen, Stirnradstufe mit versetzter schneller Welle
    tilt.add(at(mesh(cylX(1.45, 1.45, 1.25, 72), M.steel(), 'getriebe'), -1.625, 0, 0));
    tilt.add(at(mesh(cylX(1.2, 1.2, 0.95, 64), M.steel(), 'getriebe'), -0.525, 0, 0));
    span(-0.05, 1.05, -0.55, 1.35, -0.95, 0.95, M.steel(), 'getriebe', tilt, 0.12);
    bolts(tilt, 'getriebe', 44, 1.3, -2.25, 'x', -0.08, 1.3);
    tilt.add(at(mesh(new T.TorusGeometry(1.45, 0.05, 8, 72).rotateY(Math.PI / 2), M.dark(), 'getriebe'), -1.0, 0, 0));
    // Drehmomentstützen: Gussarme seitlich, ruhen über Elastomerlager auf den Seitenwangen (Oberkante 1,70 m)
    const armY = (1.76 - 2.2 - (-1.625) * sT) / cT; // Unterkante so, dass sie in der Gondel auf 1,76 m liegt
    for (const z of [-1, 1]) {
      span(-2.0, -1.25, armY, armY + 0.48, z < 0 ? -1.85 : 1.38, z < 0 ? -1.38 : 1.85, M.cast(), 'getriebe', tilt, 0.05);
      const [px, py] = T2Y(-1.625, armY); span(px - 0.32, px + 0.32, 1.7, py, z < 0 ? -1.85 : 1.55, z < 0 ? -1.55 : 1.85, M.dark(), 'getriebe', yaw);
    }
    // schnelle Welle mit Bremsscheibe und Kupplung
    fast.position.set(1.05, 0.9, 0); tilt.add(fast);
    fast.add(at(mesh(cylX(0.11, 0.11, 2.0), M.steel(), 'bremse'), 1.0, 0, 0));
    fast.add(at(mesh(cylX(0.6, 0.6, 0.07, 56), M.steel(), 'bremse'), 0.35, 0, 0));
    fast.add(at(mesh(cylX(0.24, 0.24, 0.35, 32), M.dark(), 'bremse'), 1.125, 0, 0));
    // Bremssattel greift über den Scheibenrand, gehalten von einer Konsole am Getriebe
    span(1.27, 1.53, 1.36, 1.62, -0.18, 0.18, M.red(), 'bremse', tilt);
    span(1.05, 1.27, 1.45, 1.6, -0.12, 0.12, M.steel(), 'bremse', tilt);
    // Generator: Ständer, radiale Kühlrippen, Lagerschilde, Schleifringgehäuse, Fußplatte
    const gen = new T.Group(); gen.position.set(3.7, 0.9, 0); tilt.add(gen);
    gen.add(mesh(cylX(0.95, 0.95, 2.4, 64), M.dark(), 'generator'));
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const r = at(mesh(box(2.1, 0.12, 0.04), M.dark(), 'generator'), 0, Math.cos(a) * 1.01, Math.sin(a) * 1.01); r.rotation.x = a; gen.add(r); }
    for (const x of [-1.14, 1.14]) gen.add(at(mesh(cylX(1.0, 1.0, 0.12, 64), M.copper(), 'generator'), x, 0, 0));
    span(1.2, 1.85, -0.4, 0.4, -0.4, 0.4, M.cab(), 'generator', gen, 0.05);
    span(-1.0, 1.0, -1.35, -0.93, -0.8, 0.8, M.cast(), 'generator', gen, 0.04); // Fußplatte unter dem Ständer
    // Generatorböcke mit Gummilagern vom Gitterrost bis unter die Fußplatte
    for (const lx of [-0.65, 0.65]) {
      const [px, py] = T2Y(3.7 + lx, 0.9 - 1.35);
      span(px - 0.2, px + 0.2, 0.69, py - 0.06, -0.7, 0.7, M.cast(), 'generator', yaw);
      span(px - 0.2, px + 0.2, py - 0.06, py + 0.01, -0.7, 0.7, M.dark(), 'generator', yaw);
    }
  }
  const rotor = new T.Group(); rotor.position.set(HX, 0, 0); tilt.add(rotor);
  const blades = [], pitchG = [];
  {
    // Blattachsen: je Arm um 120° versetzt, 4° Konus gegen den Wind
    const axes = [0, 1, 2].map((k) => new T.Vector3(-Math.sin(4 * D), Math.cos(4 * D), 0).applyAxisAngle(new T.Vector3(1, 0, 0), -k * 2 * Math.PI / 3));
    // Spinner (Hülle) mit Durchbrüchen für die Blätter
    const sp = []; for (let i = 0; i <= 28; i++) { const t = i / 28, x = -3.05 + t * 5.47; const r = x < 0.8 ? 2.85 * Math.sqrt(Math.max(0, 1 - ((x - 0.8) / 3.85) ** 2)) : 2.85; sp.push(new T.Vector2(Math.max(r, 0.001), x)); }
    const sgi = new T.LatheGeometry(sp, 128).rotateZ(-Math.PI / 2).toNonIndexed(); // Achse entlang x, Spitze gegen den Wind (−x)
    const SP = sgi.attributes.position, keep = [], c = new T.Vector3(), v = new T.Vector3();
    for (let i = 0; i < SP.count; i += 3) {
      c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(v.fromBufferAttribute(SP, i + j)); c.multiplyScalar(1 / 3);
      if (!axes.some((d) => { const t = c.dot(d); return t > 0 && c.clone().addScaledVector(d, -t).length() < 1.62; })) keep.push(i);
    }
    const sg = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) {
      const a = sgi.attributes[k], arr = new Float32Array(keep.length * 3 * a.itemSize);
      keep.forEach((i, n) => { for (let j = 0; j < 3 * a.itemSize; j++) arr[n * 3 * a.itemSize + j] = a.array[i * a.itemSize + j]; });
      sg.setAttribute(k, new T.BufferAttribute(arr, a.itemSize));
    }
    const spin = mesh(sg, M.shell(), 'nabe', { shell: true }); rotor.add(spin);
    const ed = new T.LineSegments(new T.EdgesGeometry(sg, 30), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); spin.add(ed); spin.userData.edges = ed;
    // Nabe als ein Gussteil: Kugelkörper, Flansch zur Welle, drei Hälse für die Pitchlager
    const hubMat = M.cast();
    rotor.add(mesh(new T.SphereGeometry(1.8, 48, 32), hubMat, 'nabe'));
    rotor.add(at(mesh(cylX(1.25, 1.25, 1.2, 64), hubMat, 'nabe'), 1.8, 0, 0));
    bolts(rotor, 'nabe', 48, 1.1, 2.4, 'x', 0.08, 1.4);
    // Pitchschränke mit Batterien vorn an der Nabe, je auf einer Konsole
    for (let k = 0; k < 3; k++) {
      const a = k * 2 * Math.PI / 3 + Math.PI / 3, g = new T.Group(); g.rotation.x = a; rotor.add(g);
      span(-2.37, -1.93, 0.62, 1.18, -0.24, 0.24, M.cab(), 'nabe', g, 0.03);
      g.add(at(mesh(cylX(0.06, 0.06, 0.4, 10), M.steel(), 'nabe'), -1.73, 0.9, 0));
    }
    for (let k = 0; k < 3; k++) {
      const arm = new T.Group(); arm.rotation.x = -k * 2 * Math.PI / 3; rotor.add(arm);
      const cone = new T.Group(); cone.rotation.z = 4 * D; arm.add(cone); // Konus 4°: Lager und Blatt gemeinsam
      cone.add(at(mesh(new T.CylinderGeometry(1.52, 1.52, 0.95, 64), hubMat, 'nabe'), 0, 1.275, 0)); // Hals (Teil des Gussteils)
      cone.add(at(mesh(new T.CylinderGeometry(1.6, 1.6, 0.35, 64), M.steel(), 'nabe'), 0, 1.75 + 0.175, 0)); // Pitchlager
      const pg = new T.Group(); pg.position.y = 2.1; cone.add(pg); pitchG.push(pg);
      const b = mesh(bladeGeo(T), M.blade(), 'blatt'); pg.add(b); blades.push(b);
      bolts(pg, 'blatt', 54, 1.38, 0, 'y', 0.06, 1.2); // Blattbolzen innen an der Wurzel
    }
  }

  /* ---------- Windpartikel ---------- */
  const NP = 1100, pos = new Float32Array(NP * 3), seed = new Float32Array(NP);
  const reseed = (i, x) => { pos[i * 3] = x; pos[i * 3 + 1] = 20 + Math.random() * 270; pos[i * 3 + 2] = (Math.random() - 0.5) * 300; seed[i] = 0.85 + Math.random() * 0.3; };
  for (let i = 0; i < NP; i++) reseed(i, -280 + Math.random() * 560);
  // Jeder Partikel ist ein kurzer Streifen (Kopf + Schweif), Länge folgt der Geschwindigkeit
  const seg = new Float32Array(NP * 6), sal = new Float32Array(NP * 2);
  for (let i = 0; i < NP; i++) { sal[i * 2] = 1; sal[i * 2 + 1] = 0; }
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(seg, 3)); pg.setAttribute('a', new T.BufferAttribute(sal, 1));
  const pmat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uO: { value: 0.5 } },
    vertexShader: 'attribute float a; varying float vA; void main(){ vA = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uO; varying float vA; void main(){ gl_FragColor = vec4(vec3(.62,.78,1.) * vA * uO, 1.); }',
  });
  const pts = new T.LineSegments(pg, pmat); pts.frustumCulled = false; world.add(pts);
  const writeSeg = (i, len) => { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; seg.set([x, y, z, x - len, y, z], i * 6); };
  for (let i = 0; i < NP; i++) writeSeg(i, 4);

  /* ---------- Ölleitung vom Getriebe zum Kühler (an der freien Seite entlang) ---------- */
  {
    const oil = new T.CatmullRomCurve3([[0.0, 2.24, -1.2], [0.4, 2.9, -1.62], [2.5, 3.55, -1.75], [5.2, 3.6, -1.7], [5.6, 3.65, -0.6]].map((q) => new T.Vector3(...q)));
    yaw.add(reg(new T.Mesh(new T.TubeGeometry(oil, 48, 0.06, 8), M.dark()), 'kuehlung'));
  }

  /* ---------- Betrieb ---------- */
  let wind = betrieb(9), nNow = 0, pitchNow = 0, ang = 0, angFast = 0, vNow = wind.v, aInd = 0.25;
  const lampDach = PARTS.befeuerung.meshes.find((m) => m.userData.lamp === 'dach');
  const hubW = new T.Vector3(), nacC = new T.Vector3();
  const DOTR = { gondel: 150, befeuerung: 150, netz: 150 }; ['welle', 'getriebe', 'bremse', 'generator', 'umrichter', 'trafo', 'kuehlung', 'messung', 'azimut'].forEach((id) => { DOTR[id] = 70; });
  return {
    HOME: { t: V3(0, 118, 0), p: V3(-250, 150, 330) },
    VIEW: {
      blatt: { c: () => rotor.getWorldPosition(V3()), dir: [-1, 0.18, 0.42], d: 250 },
      nabe: { dir: [-1, 0.3, -0.3], d: 24 },
      welle: { dir: [-0.35, 0.5, -1], d: 14 },
      getriebe: { dir: [-0.3, 0.5, -1], d: 15 },
      bremse: { dir: [0.15, 0.15, -1], d: 8 },
      generator: { dir: [0.08, 0.07, -1], d: 11 },
      umrichter: { dir: [0.25, 0.45, 1], d: 13 },
      trafo: { dir: [0.75, 0.28, -1], d: 12 },
      kuehlung: { dir: [0.6, 0.6, -1], d: 17 },
      messung: { dir: [0.2, 0.45, -1], d: 13 },
      befeuerung: { c: () => V3(0, 140, 0), dir: [-0.62, 0.12, 1], d: 290 },
      azimut: { dir: [-0.35, -0.5, -1], d: 13 },
      gondel: { c: () => yaw.localToWorld(V3(1.2, 2, 0)), dir: [0.7, 0.5, -1], d: 30 },
      turm: { c: () => V3(0, 85, 0), dir: [-0.62, 0.2, 1], d: 360 },
      fundament: { c: () => V3(0, 0, 0), dir: [0.55, 0.6, 0.8], d: 50 },
      netz: { c: () => V3(-2, 0, 10), dir: [-0.7, 0.55, 0.8], d: 42 },
    },
    anchor: { turm: V3(0, 70, 0), fundament: V3(0, 0.6, 9), netz: V3(-4.7, 3.2, 0) },
    dyn: {
      blatt: (v) => blades[0].localToWorld(v.set(0, 46, 0)),
      nabe: (v) => rotor.localToWorld(v.set(-2.2, 0, 0)),
      gondel: (v) => yaw.localToWorld(v.set(1.8, NH + 0.1, NW / 2)),
      befeuerung: (v) => lampDach.getWorldPosition(v),
    },
    DOTR,
    set(b) {
      wind = b;
      // Axialer Induktionsfaktor aus cP = 4a(1−a)² (Strahltheorie), kleine Lösung
      let lo = 0, hi = 1 / 3; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (4 * m * (1 - m) ** 2 < b.cp) lo = m; else hi = m; } aInd = lo;
    },
    xray(camera, sel, INNER) {
      yaw.localToWorld(nacC.set(1.8, 2, 0));
      return (camera.position.distanceTo(nacC) < 75 || (sel && (INNER.has(sel) || sel === 'nabe' || sel === 'welle'))) ? 1 : 0;
    },
    tick(dt, now) {
      // Drehzahl und Pitch folgen dem Wind mit Trägheit
      nNow += (wind.n - nNow) * Math.min(1, dt * 0.6); pitchNow += Math.sign(wind.pitch - pitchNow) * Math.min(Math.abs(wind.pitch - pitchNow), dt * 7);
      vNow += (wind.v - vNow) * Math.min(1, dt * 1.5);
      if (MOTION) {
        ang += nNow * 2 * Math.PI / 60 * dt; rotor.rotation.x = ang; // im Uhrzeigersinn, von vorn gesehen
        angFast += nNow * 121.5 * 2 * Math.PI / 60 * dt; fast.rotation.x = angFast % (Math.PI * 2);
        yaw.userData.cups.rotation.y -= vNow * 1.6 * dt;
      }
      pitchG.forEach((p) => { p.rotation.y = -pitchNow * D; }); // Vorderkante dreht in den Wind
      // Lampen: „Feuer W, rot“ 1 s an, 0,5 s aus, 1 s an, 1,5 s aus
      const ph = (now / 1000) % 4, on = ph < 1 || (ph >= 1.5 && ph < 2.5);
      for (const m of PARTS.befeuerung.meshes) if (m.userData.lamp) m.material.emissiveIntensity = m.userData.lamp === 'turm' ? 1.2 : (on ? 1.6 : 0.05);
      // Partikel: Strömung bremst im Rotor ab (Strahltheorie: Scheibe 1−a, Nachlauf 1−2a)
      rotor.getWorldPosition(hubW);
      if (MOTION) {
        const R2 = 81.5 * 81.5;
        for (let i = 0; i < NP; i++) {
          const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
          const rr = (y - hubW.y) ** 2 + z * z; let f = 1;
          if (rr < R2 * 1.1) { const s = (1 + Math.tanh((x - hubW.x) / 28)) / 2; f = 1 - aInd * (1 + s) * Math.min(1, (R2 * 1.1 - rr) / (R2 * 0.25)); }
          pos[i * 3] = x + vNow * f * seed[i] * dt * 2.2; // 2,2-fach beschleunigt, damit man die Strömung sieht
          if (pos[i * 3] > 280) reseed(i, -280);
          writeSeg(i, vNow * f * seed[i] * 0.9);
        }
        pg.attributes.position.needsUpdate = true;
      }
      pmat.uniforms.uO.value = Math.min(0.5, 0.1 + vNow / 30) * (wind.v < 0.5 ? 0 : 1);
    },
  };
}

/* =====================================================================
   Solarpark: ein Wechselrichter-Block, 13 Reihen à 2 Tische, je Tisch 2 × 13 Module (ein String).
   x = Osten, z = Süden, Module nach Süden um 20° geneigt.
   ===================================================================== */
function modelPV(c) {
  const { T, D, M, world, scene, sun, mesh, reg, span, at, flow, PARTS, V3, MOTION } = c;
  const TILT = 20 * D, ML = 2.278, MW = 1.134, MT = 0.03, GAP = 0.02, NC = 13;
  const TL = NC * MW + (NC - 1) * GAP, SL = 2 * ML + GAP; // Tischlänge 14,98 m, Schräglänge 4,576 m
  const XT = [-1.5 - TL / 2, 1.5 + TL / 2]; // Tischmitten, 3 m breite Gasse in der Mitte
  const NR = 13, PITCH = 7, Z0 = -44 + SL * Math.cos(TILT); // Unterkante Reihe 0
  const zLow = (i) => Z0 + i * PITCH, LOW = 0.8;
  /* Wiese im Zaun */
  {
    const g = new T.PlaneGeometry(44, 108, 1, 1).rotateX(-Math.PI / 2);
    const m = c.M.paint(); m.color.set(0x2f3b26); m.roughness = 0.95; m.clearcoat = 0;
    const w = at(new T.Mesh(g, m), 0, 0.01, -2); w.userData.noShadow = true; world.add(w);
  }
  /* Modul-Textur: 144 Halbzellen (6 × 24), dünne Kontaktfinger, Mittelfuge */
  const tex = (() => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const g = cv.getContext('2d');
    g.fillStyle = '#1b1f27'; g.fillRect(0, 0, 256, 512);
    const cw = 256 / 6, chh = (512 - 6) / 24;
    for (let r = 0; r < 24; r++) for (let k = 0; k < 6; k++) {
      const x = k * cw + 1.2, y = r * chh + (r >= 12 ? 6 : 0) + 1.2, w = cw - 2.4, h = chh - 2.4;
      const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#16203a'); gr.addColorStop(1, '#0d1426');
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(170,180,200,.22)'; for (let f = 1; f < 8; f++) g.fillRect(x + f * w / 8, y, 0.6, h);
    }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const glass = new T.MeshPhysicalMaterial({ map: tex, roughness: 0.12, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.05, color: 0xffffff });
  const back = new T.MeshPhysicalMaterial({ map: tex, roughness: 0.3, color: 0x9aa0aa });
  const frame = new T.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.35, metalness: 0.85 });
  const modGeo = new T.BoxGeometry(MW, MT, ML);
  const modMats = [frame, frame, glass, back, frame, frame];
  const tables = [];
  for (let i = 0; i < NR; i++) for (const xc of XT) {
    const g = new T.Group(); g.position.set(xc, LOW, zLow(i)); g.rotation.x = TILT; world.add(g); g.updateMatrixWorld(true);
    tables.push({ g, i, xc });
  }
  // Module als Instanzen: lokal z ∈ [−SL, 0] (hangaufwärts = −z), y ∈ [0, MT]
  const im = new T.InstancedMesh(modGeo, modMats, tables.length * NC * 2);
  { const m4 = new T.Matrix4(), o = new T.Object3D(); let n = 0;
    for (const tb of tables) for (let r = 0; r < 2; r++) for (let k = 0; k < NC; k++) {
      o.position.set(-TL / 2 + MW / 2 + k * (MW + GAP), MT / 2, -ML / 2 - r * (ML + GAP)); o.updateMatrix();
      im.setMatrixAt(n++, m4.multiplyMatrices(tb.g.matrixWorld, o.matrix));
    } }
  world.add(reg(im, 'modul'));
  // Unterkonstruktion: Pfetten (längs) auf Sparren (schräg) auf Pfosten (gerammt)
  const steel = M.steel(); steel.color.set(0xa7adb4); steel.roughness = 0.45;
  const pfe = [], spa = [], pfo = [];
  const PX = [-6.6, -3.3, 0, 3.3, 6.6];
  for (const tb of tables) {
    for (const z of [-0.45, -ML + 0.45, -ML - GAP - 0.45, -SL + 0.45]) pfe.push([tb, 0, -0.07, 0, z]);
    for (const x of PX) {
      spa.push([tb, x]);
      for (const zl of [-0.75, -3.75]) {
        const top = tb.g.localToWorld(V3(x, -0.21, zl));
        pfo.push([tb.xc + x, top.y, top.z]);
      }
    }
  }
  const inst = (geo, list, place) => { const m = new T.InstancedMesh(geo, steel, list.length), m4 = new T.Matrix4(), o = new T.Object3D(); list.forEach((e, n) => { place(o, e); o.updateMatrix(); m.setMatrixAt(n, e[0] && e[0].g ? m4.multiplyMatrices(e[0].g.matrixWorld, o.matrix) : o.matrix); }); world.add(reg(m, 'gestell')); };
  inst(new T.BoxGeometry(TL + 0.1, 0.07, 0.05), pfe, (o, e) => { o.position.set(0, -0.035, e[4]); o.rotation.set(0, 0, 0); });
  inst(new T.BoxGeometry(0.08, 0.14, SL - 0.3), spa, (o, e) => { o.position.set(e[1], -0.07 - 0.07, -SL / 2); });
  { // Pfosten: vom Boden (etwas eingegraben) bis unter den Sparren
    const geo = new T.BoxGeometry(0.1, 1, 0.07), m = new T.InstancedMesh(geo, steel, pfo.length), m4 = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3();
    pfo.forEach(([x, y, z], n) => { p.set(x, (y - 0.2) / 2, z); s.set(1, y + 0.2, 1); m.setMatrixAt(n, m4.compose(p, q, s)); });
    world.add(reg(m, 'gestell'));
  }
  /* Strings: je Tisch ein Kabel unter der oberen Pfette zur Gasse, dort in die Kabelrinne zum Wechselrichter */
  const INV = V3(0, 0, (zLow(6) + zLow(7) - SL * Math.cos(TILT)) / 2);
  span(-0.25, 0.25, 0, 0.14, zLow(0) - 3.5, zLow(NR - 1) - 0.5, M.dark(), 'string', world); // Kabelrinne in der Gasse
  const cab = M.dark(); cab.color.set(0x15161a);
  const flows = [];
  for (const tb of tables) {
    const side = Math.sign(tb.xc), a = tb.g.localToWorld(V3(-side * (TL / 2 - 0.6), -0.12, -SL / 2)), b = tb.g.localToWorld(V3(-side * (TL / 2 - 0.05), -0.12, -SL / 2));
    const zz = b.z, pts = [[side * 1.48, b.y, zz], [side * 0.6, 0.6, zz], [side * 0.15, 0.16, zz]];
    const tube = new T.TubeGeometry(new T.CatmullRomCurve3([a, b, ...pts.map((q) => V3(...q))]), 16, 0.012, 5);
    world.add(mesh(tube, cab, 'string'));
  }
  // Fluss in der Rinne: von beiden Enden zum Wechselrichter
  flows.push(flow([[0, 0.17, zLow(0) - 3.3], [0, 0.17, INV.z - 0.6]], 0.05, 0xffc23a, world, 16));
  flows.push(flow([[0, 0.17, zLow(NR - 1) - 0.7], [0, 0.17, INV.z + 0.6]], 0.05, 0xffc23a, world, 16));
  /* Wechselrichter auf eigenem Gestell mit Sonnendach */
  {
    const g = new T.Group(); g.position.copy(INV); world.add(g);
    for (const x of [-0.45, 0.45]) span(x - 0.04, x + 0.04, 0, 1.95, -0.035, 0.035, steel, 'wechselrichter', g);
    span(-0.55, 0.55, 1.95, 1.99, -0.6, 0.6, steel, 'wechselrichter', g); // Dach
    span(-0.5, 0.5, 0.62, 0.68, 0.035, 0.1, steel, 'wechselrichter', g); // Montageplatte
    span(-0.524, 0.524, 0.55, 1.282, 0.1, 0.495, M.cab(), 'wechselrichter', g, 0.03);
    for (let k = 0; k < 6; k++) g.add(at(mesh(new T.CylinderGeometry(0.025, 0.025, 0.05, 10), M.dark(), 'wechselrichter'), -0.38 + k * 0.15, 0.525, 0.3));
    span(-0.3, 0.3, 1.05, 1.12, 0.495, 0.5, M.dark(), 'wechselrichter', g); // Typenschild/Anzeige
  }
  /* AC-Kabel nach Norden zur Trafostation, im Boden (Kabelrinne) */
  const ST = V3(0, 0, -58);
  span(-0.2, 0.2, 0, 0.1, ST.z + 1.5, INV.z - 0.7, M.dark(), 'string', world);
  flows.push(flow([[0.0, 0.13, INV.z - 0.6], [0, 0.13, ST.z + 1.6]], 0.04, 0xffffff, world, 8));
  /* Trafostation (Beton-Fertigteil) */
  {
    const g = new T.Group(); g.position.copy(ST); world.add(g);
    const con = M.concrete(); con.vertexColors = false; con.color.set(0xb8b4ac);
    span(-2.1, 2.1, 0, 2.6, -1.3, 1.3, con, 'trafostation', g, 0.04);
    span(-2.25, 2.25, 2.6, 2.75, -1.45, 1.45, con, 'trafostation', g, 0.03);
    for (const x of [-1.4, 0, 1.4]) span(x - 0.5, x + 0.5, 0.15, 2.2, 1.3, 1.34, M.cab(), 'trafostation', g); // Türen Richtung Park
    for (const x of [-1.4, 0, 1.4]) for (let k = 0; k < 6; k++) span(x - 0.4, x + 0.4, 1.55 + k * 0.09, 1.58 + k * 0.09, 1.34, 1.37, M.dark(), 'trafostation', g); // Lüftungsgitter
  }
  /* Wetterstation am Rand */
  {
    const g = new T.Group(); g.position.set(-18.5, 0, -46); world.add(g);
    g.add(at(mesh(new T.CylinderGeometry(0.04, 0.05, 3, 10), steel, 'wetter'), 0, 1.5, 0));
    span(-0.02, 0.9, 2.6, 2.64, -0.02, 0.02, steel, 'wetter', g);
    for (const [x, tilt] of [[0.45, 0], [0.85, 20]]) {
      const p = new T.Group(); p.position.set(x, 2.64, 0); p.rotation.x = tilt * D; g.add(p);
      span(-0.1, 0.1, 0, 0.04, -0.1, 0.1, M.cab(), 'wetter', p);
      p.add(at(mesh(new T.SphereGeometry(0.05, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.55 }), 'wetter'), 0, 0.04, 0));
    }
    span(-0.2, 0.2, 1.0, 1.45, 0.05, 0.3, M.cab(), 'wetter', g, 0.02); // Datenlogger
  }
  /* Zaun: Pfosten alle 3 m, Maschendraht als Textur, Bodenabstand für Kleintiere */
  {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d');
    g2.strokeStyle = 'rgba(200,205,210,.9)'; g2.lineWidth = 2; g2.beginPath(); g2.moveTo(0, 32); g2.lineTo(32, 0); g2.lineTo(64, 32); g2.lineTo(32, 64); g2.closePath(); g2.stroke();
    const mt = new T.CanvasTexture(cv); mt.wrapS = mt.wrapT = T.RepeatWrapping;
    const X0 = -21, X1 = 21, Za = -52, Zb = 47;
    const side = (x0, z0, x1, z1, skip) => {
      const L = Math.hypot(x1 - x0, z1 - z0), t = mt.clone(); t.needsUpdate = true; t.repeat.set(L / 0.12, 1.85 / 0.12);
      const m = new T.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.3, side: T.DoubleSide, metalness: 0.6, roughness: 0.4 });
      const p = mesh(new T.PlaneGeometry(L, 1.85), m, 'zaun'); p.position.set((x0 + x1) / 2, 0.15 + 0.925, (z0 + z1) / 2); p.rotation.y = -Math.atan2(z1 - z0, x1 - x0); world.add(p); p.userData.noShadow = true;
      const n = Math.round(L / 3); for (let k = 0; k <= n; k++) { const f = k / n; world.add(at(mesh(new T.CylinderGeometry(0.03, 0.03, 2.1, 6), steel, 'zaun'), x0 + (x1 - x0) * f, 1.05, z0 + (z1 - z0) * f)); }
    };
    side(X0, Za, -2.5, Za); side(2.5, Za, X1, Za); side(X1, Za, X1, Zb); side(X1, Zb, X0, Zb); side(X0, Zb, X0, Za);
    // Tor zur Station
    for (const x of [-2.5, 2.5]) world.add(at(mesh(new T.CylinderGeometry(0.05, 0.05, 2.2, 8), steel, 'zaun'), x, 1.1, Za));
  }
  /* Netzanschluss: Kabel aus der Station in den Boden, Kabelmerkstein und Kabelweg zum Umspannwerk */
  {
    const cab2 = M.copper(); const curve = new T.CatmullRomCurve3([V3(1.2, 0.3, ST.z - 1.3), V3(1.2, -0.3, ST.z - 2.2), V3(3, -0.6, ST.z - 30), V3(8, -0.6, ST.z - 140)]);
    world.add(mesh(new T.TubeGeometry(curve, 40, 0.07, 8), cab2, 'netz'));
    span(1.0, 1.4, 0, 0.5, ST.z - 1.45, ST.z - 1.3, M.cab(), 'netz', world); // Kabelendverschluss außen
    for (let k = 1; k < 6; k++) world.add(at(mesh(new T.CylinderGeometry(0.08, 0.1, 0.35, 8), new T.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.6 }), 'netz'), 2.6 + k * 0.9, 0.17, ST.z - 8 - k * 18));
    flows.push(flow([[1.2, 0.3, ST.z - 1.3], [1.2, 0.05, ST.z - 2.2], [3, 0.04, ST.z - 30], [8, 0.04, ST.z - 140]], 0.1, 0xffffff, world, 14));
  }
  let st = pvBetrieb(700), pNow = 0;
  const modP = V3(XT[0] + 2, LOW + 1, zLow(NR - 1) - 1);
  return {
    HOME: { t: V3(0, 1, -4), p: V3(-62, 42, 92) }, maxDist: 420,
    VIEW: {
      modul: { c: () => V3(XT[0] + 3, 1.6, zLow(NR - 1) - 2), dir: [0.2, 0.55, 1], d: 15 },
      gestell: { c: () => V3(XT[1], 1.0, zLow(NR - 1) - 2.1), dir: [0.35, 0.3, -1], d: 6.5 },
      string: { c: () => V3(0, 0.6, INV.z + 6), dir: [0.55, 0.75, 1], d: 14 },
      wechselrichter: { c: () => V3(0, 1.0, INV.z + 0.3), dir: [0.35, 0.25, 1], d: 5.5 },
      trafostation: { c: () => V3(0, 1.4, ST.z), dir: [0.7, 0.45, 1], d: 14 },
      wetter: { c: () => V3(-18.1, 2.2, -46), dir: [-0.4, 0.35, 1], d: 5.5 },
      zaun: { c: () => V3(-21, 1, 47), dir: [-0.8, 0.45, 0.9], d: 22 },
      netz: { c: () => V3(2, 0.5, ST.z - 8), dir: [0.9, 0.7, -0.5], d: 24 },
    },
    anchor: { modul: modP, gestell: V3(XT[1] + TL / 2 - 0.4, 0.5, zLow(NR - 1) - 1.6), string: V3(0, 0.3, INV.z + 9), zaun: V3(-21, 1.6, 20), netz: V3(1.2, 0.6, ST.z - 1.4), wechselrichter: V3(0, 1.4, INV.z + 0.3), trafostation: V3(0, 2.9, ST.z) },
    set(b) { st = b; },
    tick(dt) {
      const k = st.dc / 392; pNow += (k - pNow) * Math.min(1, dt * 3);
      sun.intensity = 0.25 + 2.5 * Math.min(1, st.G / 1000); scene.environmentIntensity = 0.25 + 0.55 * Math.min(1, st.G / 1000);
      flows.forEach((u, n) => { if (MOTION) u.uPh.value += dt * (0.4 + 1.2 * pNow) * (n < 2 ? 1 : 0.8); u.uA.value = Math.min(1, pNow * 1.4); });
    },
  };
}

/* =====================================================================
   GuD-Block, Einwellenanordnung wie Düsseldorf-Lausward „Fortuna“ (Siemens SCC5-8000H 1S).
   Wellenstrang entlang x, von West nach Ost: Niederdruck- und HD/MD-Dampfturbine – SSS-Kupplung – Generator – Gasturbine.
   Gebäude: Maschinenhalle (Generator, Dampfturbine), Kesselhaus (Gasturbine, Abhitzekessel, Filterhaus auf dem Dach),
   „Stadtfenster“ (Glasturm um den Schornstein, Nordostende), Mehrzweckgebäude mit Fernwärmestation, Wärmespeicher.
   ===================================================================== */
function modelGas(c) {
  const { T, D, M, world, mesh, reg, span, at, flow, V3, XR, MOTION } = c;
  const SY = 8.5, TAU = Math.PI * 2; // Wellenmitte über Gelände
  const steel = M.steel(), con = M.concrete(); con.vertexColors = false; con.color.set(0xa9a59d);
  const lagging = M.cab(); lagging.color.set(0xd4d7db); lagging.metalness = 0.55; lagging.roughness = 0.38; // Blechverkleidung (Aluminium)
  const blue = M.paint(); blue.color.set(0x1d3f9e); // Schallhauben (Farbe wie vor Ort)
  const ym = new T.MeshStandardMaterial({ color: 0xf2c014, roughness: 0.45, metalness: 0.2 }); // Geländer, Treppen, Kran
  const gasM = new T.MeshStandardMaterial({ color: 0xe3b51c, roughness: 0.45, metalness: 0.1 }); // Brenngasleitungen gelb
  const dk = M.dark();
  const gnd = (x0, x1, z0, z1, col) => { const m = M.cab(); m.color.set(col); m.roughness = 1; const p = at(new T.Mesh(new T.BoxGeometry(x1 - x0, 0.1, z1 - z0), m), (x0 + x1) / 2, 0.05, (z0 + z1) / 2); p.userData.noShadow = true; world.add(p); };
  const TX0 = -64, TZ0 = -40;
  const NIGHT = { fac: [], glass: null, lines: null, halo: null, tower: null, lamps: null };
  /* ---------- Gelände: Kraftwerksgelände an der Lausward (nach Luftbildern): Asphalt, Betonflächen an den Gebäuden,
     Ringstraße, Werkstraße im Süden, Parkplatz, Grünstreifen mit Bäumen, Zaun und Laternen. Eine Textur, wenige Meshes. ---------- */
  let platte;
  {
    const SX0 = -155, SZ0 = -120, SW = 300, SD = 240, PX = 2048 / SW, cv = document.createElement('canvas'); cv.width = 2048; cv.height = Math.round(SD * PX);
    const g = cv.getContext('2d'), X = (x) => (x - SX0) * PX, Z = (z) => (z - SZ0) * PX;
    const R = (x0, z0, x1, z1, c) => { g.fillStyle = c; g.fillRect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX); };
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const speck = (x0, z0, x1, z1, n, cols, sz = 1.6) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(X(x0 + rnd() * (x1 - x0)), Z(z0 + rnd() * (z1 - z0)), sz, sz); } };
    // Schotter nur im Werk, die Wiese bleibt durchsichtig: dort liegt der Boden der Umgebung
    for (const q of [[-116, -74, 116, 51], [104, -60, 143, 51]]) { R(...q, '#5f5d57'); speck(...q, 13000, ['#6b6862', '#55534e', '#706c64']); }
    R(-104, -60, 104, 46, '#3e4043'); speck(-104, -60, 104, 46, 22000, ['#45474a', '#37393c']);                         // Asphalt Werksgelände
    // Betonflächen um die Gebäude
    const C = '#8c8a84';
    R(-87, -14, -47, 14, C); R(-51, -20, 17, 28, C); R(12, -23, 53, 17, C); R(48, -22, 77, 22, C); R(-3, -29, 13, -17, C);
    g.fillStyle = C; g.beginPath(); g.arc(X(TX0), Z(TZ0), 17 * PX, 0, Math.PI * 2); g.fill();
    // Straßen mit Mittellinie
    const road = (b, linie) => { const p = new Path2D(); linie(p); g.strokeStyle = '#2f3134'; g.lineWidth = b * PX; g.stroke(p); g.strokeStyle = 'rgba(235,235,225,.75)'; g.lineWidth = 2.2; g.setLineDash([3 * PX, 3 * PX]); g.stroke(p); g.setLineDash([]); };
    const ecke = (x, z, a, c) => { g.fillStyle = '#2f3134'; g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x + a), Z(z)); g.quadraticCurveTo(X(x), Z(z), X(x), Z(z + c)); g.closePath(); g.fill(); }; // ausgerundete Einmündung
    road(7.5, (p) => { p.moveTo(X(-108.25), Z(40)); p.lineTo(X(-108.25), Z(-57)); p.quadraticCurveTo(X(-108.25), Z(-66.25), X(-99), Z(-66.25)); p.lineTo(X(104), Z(-66.25)); });
    road(7.5, (p) => { p.moveTo(X(107.75), Z(40)); p.lineTo(X(107.75), Z(-110)); });
    road(7.5, (p) => { p.moveTo(X(-150), Z(43.75)); p.lineTo(X(140), Z(43.75)); });
    ecke(-112, 40, -5, -5); ecke(-104.5, 40, 2, -2); ecke(104, 40, -2, -2); ecke(111.5, 40, 5, -5); ecke(104, -62.5, -2, 2); ecke(104, -70, -5, -5);
    // Parkplatz mit Stellplätzen
    R(116, -30, 140, 30, '#35373a'); g.strokeStyle = 'rgba(230,230,220,.7)'; g.lineWidth = 1.5;
    for (let z = -28; z < 28; z += 2.6) { g.beginPath(); g.moveTo(X(116), Z(z)); g.lineTo(X(121), Z(z)); g.moveTo(X(135), Z(z)); g.lineTo(X(140), Z(z)); g.stroke(); }
    // Gleise der alten Kohlebahn im Norden
    g.lineWidth = 2.4 * PX; for (const [f, d] of [['#6b645a', []], ['#4b4741', [0.28 * PX, 0.32 * PX]]]) { g.strokeStyle = f; g.setLineDash(d); g.beginPath(); g.moveTo(X(-150), Z(-80)); g.lineTo(X(140), Z(-74)); g.stroke(); } g.setLineDash([]); R(104, -76.4, 111.5, -73, '#3b3d41'); // Bahnübergang
    g.strokeStyle = '#8b8f94'; g.lineWidth = 1.4; for (const o of [-0.72, 0.72]) { g.beginPath(); g.moveTo(X(-150), Z(-80 + o)); g.lineTo(X(140), Z(-74 + o)); g.stroke(); }
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const gm = new T.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0, alphaTest: 0.5 });
    const gp = new T.Mesh(new T.PlaneGeometry(SW, SD).rotateX(-Math.PI / 2), gm); gp.position.set(SX0 + SW / 2, 0.05, SZ0 + SD / 2); gp.userData.noShadow = true; world.add(gp); platte = gp;
    // Bäume im Süden und Westen (instanziert)
    const tg = new T.IcosahedronGeometry(1, 1), trunkG = new T.CylinderGeometry(0.18, 0.25, 1, 6);
    const tr = []; for (let i = 0; i < 70; i++) { const w = i < 46; tr.push(w ? [-145 + i * 6.2 + rnd() * 3, 56 + rnd() * 50] : [-148 + rnd() * 30, -112 + (i - 46) * 3.3 + rnd() * 3]); if (!w && Math.abs(tr[tr.length - 1][1] + 80) < 6) tr.pop(); } // Gleis bleibt frei
    const crown = new T.InstancedMesh(tg, new T.MeshStandardMaterial({ color: 0x3f5f34, roughness: 0.9, flatShading: true }), tr.length), trunk = new T.InstancedMesh(trunkG, new T.MeshStandardMaterial({ color: 0x4a3b2e, roughness: 1 }), tr.length);
    const mm = new T.Matrix4(), q = new T.Quaternion();
    tr.forEach(([x, z], i) => { const h = 6 + rnd() * 6, r = 2.4 + rnd() * 2; mm.compose(V3(x, 2 + h * 0.55, z), q, V3(r, r * 1.25, r)); crown.setMatrixAt(i, mm); mm.compose(V3(x, h * 0.3, z), q, V3(1, h * 0.6, 1)); trunk.setMatrixAt(i, mm); });
    world.add(crown, trunk);
    // Zaun (Doppelstabmatten angedeutet) und Laternen
    const fv = [], F = (a, b) => fv.push(...a, ...b);
    const fence = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 2.5); for (const y of [0.1, 1.1, 2.1]) F([x0, y, z0], [x1, y, z1]); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; F([x, 0.05, z], [x, 2.1, z]); } };
    fence(-102, 39.5, 102, 39.5); fence(-102, -60, -102, 39.5); fence(102, -60, 102, 39.5); fence(-102, -60, 102, -60);
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fv, 3));
    world.add(new T.LineSegments(fg, new T.LineBasicMaterial({ color: 0x8a9097, transparent: true, opacity: 0.6 })));
    // Straßenlaternen: konischer Mast mit Fußplatte, gebogener Ausleger über die Straße, daran fest der flache LED-Kopf
    const pole = M.steel(), kopf = M.dark(), lampM = new T.MeshStandardMaterial({ color: 0xd8dce0, emissive: 0xfff1d0, emissiveIntensity: 0, roughness: 0.4 });
    NIGHT.lamps = lampM;
    const lat = []; for (let x = -140; x <= 130; x += 30) lat.push([x === -110 ? -116 : x === -20 ? -24 : x, 38.4, -Math.PI / 2]); for (let z = -45; z <= 30; z += 25) lat.push([102.8, z, 0]); // Drehung: Ausleger zeigt zur Straße
    const arm = new T.CatmullRomCurve3([V3(0, 7.9, 0), V3(0.05, 8.5, 0), V3(0.45, 8.95, 0), V3(1.1, 9.1, 0), V3(1.9, 9.14, 0)]);
    const lm = new T.Matrix4(), teil = (g, m) => { const im = new T.InstancedMesh(g, m, lat.length); lat.forEach(([x, z, w], i) => im.setMatrixAt(i, lm.makeRotationY(w).setPosition(x, 0, z))); world.add(im); return im; };
    teil(new T.CylinderGeometry(0.065, 0.12, 7.95, 12).translate(0, 4.0, 0), pole); teil(new T.CylinderGeometry(0.22, 0.24, 0.14, 12).translate(0, 0.1, 0), kopf);
    teil(new T.TubeGeometry(arm, 14, 0.06, 8), pole); teil(new T.BoxGeometry(1.05, 0.12, 0.36).translate(2.3, 9.14, 0), kopf); teil(new T.BoxGeometry(0.85, 0.05, 0.28).translate(2.32, 9.06, 0), lampM);
    { // Lichtkegel am Boden, nur nachts
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,236,196,.8)'); gr.addColorStop(0.5, 'rgba(255,236,196,.25)'); gr.addColorStop(1, 'rgba(255,236,196,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; NIGHT.pools = new T.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
      const pm = teil(new T.PlaneGeometry(15, 13).rotateX(-Math.PI / 2).translate(2.6, 0.2, 0), NIGHT.pools); pm.visible = false; pm.renderOrder = 3; pm.userData.fx = true; NIGHT.poolMesh = pm;
    }
    // Nachbarschaft: Altbau des Kraftwerks Lausward (beiger Klinkerbau mit Fensterbändern) östlich vom Turm
    const ccv = document.createElement('canvas'); ccv.width = 128; ccv.height = 64; const cg = ccv.getContext('2d');
    cg.fillStyle = '#b9a88a'; cg.fillRect(0, 0, 128, 64); cg.fillStyle = '#56625e'; cg.fillRect(0, 10, 128, 18); cg.fillStyle = '#a3957a'; for (let x = 0; x < 128; x += 16) cg.fillRect(x, 10, 2, 18);
    const ct = new T.CanvasTexture(ccv); ct.colorSpace = T.SRGBColorSpace; ct.wrapS = T.RepeatWrapping; ct.repeat.set(5, 1);
    const old = new T.MeshStandardMaterial({ map: ct, roughness: 0.9 }), oldR = new T.MeshStandardMaterial({ color: 0x55575a, roughness: 0.9 });
    world.add(at(new T.Mesh(new T.BoxGeometry(26, 22, 44), [old, old, oldR, oldR, old, old]), 129, 11.1, -4));
    world.add(at(new T.Mesh(new T.BoxGeometry(14, 14, 20), [old, old, oldR, oldR, old, old]), 113, 7.1, -36));
  }
  // Rohre: gerade Abschnitte mit engen, runden Bögen (keine durchhängenden Splines)
  const pipeCurve = (pts, r) => {
    const P = pts.map((q) => V3(...q)), cp = new T.CurvePath();
    let cur = P[0].clone();
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1];
      const la = a.distanceTo(b), lc = b.distanceTo(c), R = Math.min(Math.max(r * 2.2, 0.5), la * 0.45, lc * 0.45);
      const p1 = b.clone().add(a.clone().sub(b).setLength(R)), p2 = b.clone().add(c.clone().sub(b).setLength(R));
      if (cur.distanceTo(p1) > 1e-3) cp.add(new T.LineCurve3(cur, p1));
      cp.add(new T.CubicBezierCurve3(p1, p1.clone().lerp(b, 0.5523), p2.clone().lerp(b, 0.5523), p2)); cur = p2;
    }
    cp.add(new T.LineCurve3(cur, P[P.length - 1]));
    return cp;
  };
  /* Verkleidete Rohrleitungen wie auf den Hallenfotos: gerade Schüsse, echte Kreisbögen (Biegeradius 1,5 × Durchmesser),
     Blechmantel aus Aluminium mit umlaufenden Falzen. rohrBahn() liefert Stützstellen {p, t, s} mit Lauflänge s in Metern. */
  const rohrBahn = (pts, r, n = 9) => {
    const Q = pts.map((q) => V3(...q)), out = []; let s = 0, last = null;
    const add = (p, t) => { if (last) s += last.distanceTo(p); last = p; out.push({ p, t, s }); };
    const L = (i) => Q[i].distanceTo(Q[i + 1]), lim = (i) => L(i) * (i === 0 || i === Q.length - 2 ? 0.95 : 0.48);
    add(Q[0], Q[1].clone().sub(Q[0]).normalize());
    for (let i = 1; i < Q.length - 1; i++) {
      const a = Q[i].clone().sub(Q[i - 1]).normalize(), b = Q[i + 1].clone().sub(Q[i]).normalize(), R = Math.min(r * 3, lim(i - 1), lim(i));
      const m = Q[i].clone().addScaledVector(a, -R).addScaledVector(b, R); // Mittelpunkt des Viertelkreises
      for (let k = 0; k <= n; k++) { const w = k / n * Math.PI / 2; add(m.clone().addScaledVector(b, -Math.cos(w) * R).addScaledVector(a, Math.sin(w) * R), a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)).normalize()); }
    }
    add(Q[Q.length - 1], Q[Q.length - 1].clone().sub(Q[Q.length - 2]).normalize());
    return out;
  };
  const rohrGeo = (pts, r, seg, dick = 0) => { // dick: Hülle etwas außerhalb des Rohrs, gleiche Bögen
    const B = rohrBahn(pts, r), pos = [], nor = [], uv = [], idx = [], q = new T.Quaternion();
    let N = Math.abs(B[0].t.y) < 0.9 ? V3(0, 1, 0) : V3(0, 0, 1), t0 = B[0].t; N.addScaledVector(t0, -N.dot(t0)).normalize();
    B.forEach(({ p, t, s }, i) => {
      q.setFromUnitVectors(t0, t); N.applyQuaternion(q); t0 = t; const W = t.clone().cross(N);
      for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, n = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(W, Math.sin(a)); pos.push(p.x + n.x * (r + dick), p.y + n.y * (r + dick), p.z + n.z * (r + dick)); nor.push(n.x, n.y, n.z); uv.push(s, k / seg); }
      if (i) for (let k = 0; k < seg; k++) { const o = (i - 1) * (seg + 1) + k, u = o + seg + 1; idx.push(o, o + 1, u, o + 1, u + 1, u); }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  };
  const falz = (() => { // Blechmantel: alle 0,9 m ein Falz
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 4; const g = cv.getContext('2d'); g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, 64, 4);
    g.fillStyle = '#6f757c'; g.fillRect(0, 0, 3, 4); g.fillStyle = '#ffffff'; g.fillRect(3, 0, 2, 4);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 0.9, 1); t.anisotropy = 8; return t;
  })();
  const mantel = {}; // je Bauteil ein eigenes Material, damit beim Auswählen nur dieses Bauteil heller wird
  const mantelM = (part, col = 0x9aa1a8) => (mantel[part + col] ||= Object.assign(new T.MeshStandardMaterial({ color: col, map: falz, metalness: 0.6, roughness: 0.42 }), { userData: { keepColor: true } }));
  const rohr = (pts, r, part, col, seg = r > 0.4 ? 24 : 14) => world.add(mesh(rohrGeo(pts, r, seg), mantelM(part, col), part));
  const flM = {}, flanschM = (part) => (flM[part] ||= Object.assign(M.dark(), { userData: { keepColor: true } }));
  // Flansch bzw. Ring um ein Rohr; ax = Rohrachse 'x' | 'y' | 'z'
  const flansch = (x, y, z, ax, r, part, d = 0.24, mat) => { const g = new T.CylinderGeometry(r, r, d, 28); if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); return world.add(at(mesh(g, mat || flanschM(part), part), x, y, z)); };
  // Rohrkennzeichnung wie im Kraftwerk: rotes Band mit Medium und Fließrichtung (dir), Vorderseite nach face
  const schild = (txt, p, dir, face, r, part, breit = 1.5, [grund, schrift] = ['#9c1f2b', '#fff']) => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = grund; g.fillRect(0, 0, 512, 256); g.fillStyle = schrift;
    g.font = '600 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k < 6; k++) { const x = 512 * (k + 0.5) / 6; if (k % 2) { g.fillRect(x - 6, 58, 12, 170); g.beginPath(); g.moveTo(x - 24, 62); g.lineTo(x, 20); g.lineTo(x + 24, 62); g.fill(); } else { g.save(); g.translate(x, 128); g.rotate(dir[0] < 0 ? Math.PI / 2 : -Math.PI / 2); /* Schrift immer aufrecht */ g.fillText(txt, 0, 0, 236); g.restore(); } }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const m = mesh(new T.CylinderGeometry(r + 0.015, r + 0.015, breit, 24, 1, true, -1.25, 2.5), new T.MeshStandardMaterial({ map: t, roughness: 0.6 }), part);
    const Y = V3(...dir), Z = V3(...face), X = Y.clone().cross(Z); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z)); m.position.set(...p); m.userData.noShadow = true; world.add(m);
  };
  const ctube = (pts, r, mat, part, seg = 8, tension = 0.02) => world.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((q) => V3(...q)), false, 'catmullrom', tension), Math.max(16, pts.length * 16), r, seg), mat, part)); // gebogene Leitungen, Seile
  const tube = (pts, r, mat, part, seg = 8) => world.add(mesh(new T.TubeGeometry(pipeCurve(pts, r), Math.max(24, pts.length * 28), r, seg), mat, part));
  const alongX = (g) => g.rotateZ(-Math.PI / 2);
  // Zylinder zwischen zwei Punkten (für schräge Brennkammern, Streben)
  const UP = V3(0, 1, 0);
  const cylAB = (a, b, r1, r2, mat, part, seg = 16) => {
    const A = V3(...a), B = V3(...b), d = B.clone().sub(A), L = d.length();
    const m = mesh(new T.CylinderGeometry(r2, r1, L, seg), mat, part);
    m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); world.add(m); return m;
  };
  // Punkt am Wellenstrang: x, Radius r, Winkel a (0 = oben)
  const P = (x, r, a) => [x, SY + Math.cos(a) * r, Math.sin(a) * r];
  const KL = (a) => [P(-2.4, 1.75, a), P(-2.4, 4.8, a), P(4.9, 4.8, a), P(4.9, 2.3, a)]; // Kühlluftleitung der Gasturbine
  // Geländer aus Handlauf, Knieleiste und Pfosten zwischen zwei Punkten auf Höhe y
  const rail = (x0, z0, x1, z1, y, part = 'halle') => {
    const L = Math.hypot(x1 - x0, z1 - z0), rot = -Math.atan2(z1 - z0, x1 - x0);
    for (const h of [0.55, 1.1]) { const b = new T.Mesh(new T.BoxGeometry(L, 0.05, 0.05), ym); b.position.set((x0 + x1) / 2, y + h, (z0 + z1) / 2); b.rotation.y = rot; world.add(b); }
    const n = Math.max(1, Math.round(L / 1.6)); for (let k = 0; k <= n; k++) world.add(at(new T.Mesh(new T.BoxGeometry(0.05, 1.1, 0.05), ym), x0 + (x1 - x0) * k / n, y + 0.55, z0 + (z1 - z0) * k / n));
  };

  /* Fassade wie in Düsseldorf (Fotos kadawittfeldarchitektur/Jens Kirchner): hellgraue, silbrig beschichtete Blechkassetten,
     dazwischen in festem Raster schmale, tiefer liegende dunkle Fugen mit Lamellen. Nachts leuchten genau diese Fugen grün (LED). */
  const SLOT = 6.4; // Achsabstand der Fugen in m
  const facTex = (n, hRep, base, slot) => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 256, 64);
    g.fillStyle = 'rgba(0,0,0,.07)'; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 1, 64); // Kassettenstöße
    g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, 0, 256, 1);
    if (slot) { g.fillStyle = slot; g.fillRect(112, 0, 32, 64); g.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 2; y < 64; y += 5) g.fillRect(114, y, 28, 2); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(112, 0, 3, 64); g.fillRect(141, 0, 3, 64); }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(n, hRep); t.anisotropy = 4; return t;
  };
  const glowTex = (n) => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 4; const g = cv.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, 0, 256, 4); // grüner Schimmer auf der ganzen Fassade
    const halo = g.createLinearGradient(60, 0, 196, 0); halo.addColorStop(0, 'rgba(255,255,255,0)'); halo.addColorStop(0.5, 'rgba(255,255,255,.45)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo; g.fillRect(60, 0, 136, 4);
    const gr = g.createLinearGradient(104, 0, 152, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.15, '#fff'); gr.addColorStop(0.85, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(104, 0, 48, 4);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.repeat.set(n, 1); return t;
  };
  // Gebäude als Röntgenhülle; je Seite eigenes Fugenraster, Dach dunkel; o.slot = false für die schwarzen Baukörper ohne Fugen
  // Halle: im Skelett-Modus verschwindet die vordere Hälfte (z > 0) ganz, die hintere bleibt als feste Wand stehen. Nur beim Blick von Norden wird sie zu Glas.
  const uN = { value: 0 }, vorn = new T.Group(), kante = new T.Group(); world.add(vorn, kante); kante.visible = false;
  const schnittMat = (c) => {
    const m = new T.MeshPhysicalMaterial({ color: c, roughness: 0.35, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.2, transparent: true, side: T.DoubleSide });
    m.onBeforeCompile = (sh) => { sh.uniforms.uX = XR; sh.uniforms.uN = uN;
      sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz;');
      sh.fragmentShader = 'uniform float uX, uN; varying vec3 vW;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', `if (uX > .01 && vW.z > 0. && vW.y > 38. * (1. - uX * 1.06)) discard;
          #include <color_fragment>
          if (!gl_FrontFacing) diffuseColor.rgb = vec3(.17, .2, .24) * (1. - .3 * step(.965, fract(vW.y / 3.1)));`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          float fr = pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 2.2), gx = uX * uN;
          gl_FragColor = vec4(mix(gl_FragColor.rgb, mix(gl_FragColor.rgb * .25, vec3(.75, .87, 1.), fr * .9), gx), mix(1., .05 + .6 * fr, gx));`);
    };
    m.customProgramCacheKey = () => 'schnitt'; m.forceSinglePass = true; return m; // ein Durchgang, sonst gilt jede Fläche als Vorderseite
  };
  // o.px / o.nx: statt der ganzen Ost- bzw. Westseite nur diese Felder [y0, y1, z0, z1], damit zwischen verbundenen Gebäuden keine Wand steht
  const shellBox = (x0, x1, y1, z0, z1, part, o = {}) => {
    const base = o.base || '#c9cdd2', slot = o.slot === false ? null : (o.slotC || '#6a7078');
    const nX = Math.max(1, Math.round((x1 - x0) / SLOT)), nZ = Math.max(1, Math.round((z1 - z0) / SLOT)), hr = y1 / 8;
    const mk = o.schnitt ? schnittMat : M.shell, leer = new T.MeshBasicMaterial({ visible: false });
    const side = (n) => { const m = mk(0xffffff); m.map = facTex(n, hr, base, slot); m.metalness = 0.3; m.roughness = 0.42; return m; };
    const sx = side(nZ), sz = side(nX), roof = mk(o.roof || 0x5d6168);
    const b = at(mesh(new T.BoxGeometry(x1 - x0, y1, z1 - z0), [o.px ? leer : sx, o.nx ? leer : sx, roof, roof, sz, sz], part, { shell: true }), (x0 + x1) / 2, y1 / 2 + 0.1, (z0 + z1) / 2); world.add(b);
    b.userData.schnitt = !!o.schnitt; if (o.schnitt) b.renderOrder = -1;
    for (const [felder, x, s] of [[o.px, x1, 1], [o.nx, x0, -1]]) for (const [ya, yb, za, zb] of felder || []) {
      const g = new T.PlaneGeometry(zb - za, yb - ya).rotateY(s * Math.PI / 2), uv = g.attributes.uv, p = g.attributes.position;
      for (let i = 0; i < 4; i++) uv.setXY(i, (s > 0 ? z1 - (p.getZ(i) + (za + zb) / 2) : p.getZ(i) + (za + zb) / 2 - z0) / (z1 - z0), (p.getY(i) + (ya + yb) / 2) / y1);
      const f = at(mesh(g, sx, part, { shell: true }), x, (ya + yb) / 2 + 0.1, (za + zb) / 2); f.userData.schnitt = !!o.schnitt; if (o.schnitt) f.renderOrder = -1; world.add(f);
    }
    if (slot) { // Leuchtschicht knapp vor der Fassade, nur Seitenflächen, nicht anklickbar
      const gm = (n) => new T.MeshBasicMaterial({ map: glowTex(n), color: 0x2bff8a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
      const gX = gm(nZ), gZ = gm(nX), no = new T.MeshBasicMaterial({ visible: false });
      const gw = at(new T.Mesh(new T.BoxGeometry(x1 - x0 + 0.08, y1 - (o.band || 0), z1 - z0 + 0.08), [o.px ? no : gX, o.nx ? no : gX, no, no, gZ, gZ]), (x0 + x1) / 2, (y1 + (o.band || 0)) / 2 + 0.1, (z0 + z1) / 2);
      gw.visible = false; gw.renderOrder = 4; gw.userData.noShadow = true; gw.userData.schnitt = !!o.schnitt; world.add(gw); NIGHT.fac.push(gw);
    }
    if (!o.schnitt && !o.px && !o.nx) { const ed = new T.LineSegments(new T.EdgesGeometry(b.geometry), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); b.add(ed); b.userData.edges = ed; }
    span(x0 - 0.4, x1 + 0.4, 0, 0.1, z0 - 0.4, z1 + 0.4, con, part, world);
    return b;
  };

  /* ---------- Grüner Lichtschein auf dem Gelände (nur nachts sichtbar) ---------- */
  {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128); gr.addColorStop(0, 'rgba(40,255,140,.5)'); gr.addColorStop(0.5, 'rgba(40,255,140,.16)'); gr.addColorStop(1, 'rgba(40,255,140,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
    NIGHT.halo = new T.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    const h = new T.Mesh(new T.PlaneGeometry(220, 120).rotateX(-Math.PI / 2), NIGHT.halo); h.position.set(-6, 0.16, 0); h.visible = false; h.renderOrder = 3; world.add(h);
  }
  /* ---------- Gebäude, in einer Linie (nach Lageplan und Ansichten des Architekten):
     West: Mehrzweckgebäude mit Fernwärme – Maschinenhalle (Dampfturbine, Generator, Gasturbine) mit schwarzem Sockelbau und Ansaughaus auf der Südseite –
     Kesselhaus (Abhitzekessel) – Ost: „Stadtfenster“ (Glasturm mit Schornstein) ---------- */
  const MH = { x0: -49.7, x1: 14, z: 17, h: 33 };            // Maschinenhalle, im Westen breit genug für beide Kühlwasserleitungen
  const KH = { x0: 14, x1: 50, z: 14, h: 42 };               // Kesselhaus
  const FW = { x0: -92, x1: -50, z0: -11, z1: 11, h: 28 };    // Mehrzweckgebäude mit Fernwärmestation
  shellBox(-37, MH.x1, MH.h, -MH.z, MH.z, 'halle', { band: 7, schnitt: true, nx: [], px: [[19, MH.h, -MH.z, MH.z], [0, 19, -MH.z, -KH.z]] });
  shellBox(MH.x0, -37, MH.h + 3, -MH.z, MH.z, 'halle', { schnitt: true, px: [[MH.h, MH.h + 3, -MH.z, MH.z]] });                        // höherer Kopfbau mit Treppenhaus
  shellBox(22, KH.x1, KH.h, -KH.z, KH.z, 'kessel', { nx: [[19, KH.h, -KH.z, KH.z]] });
  // niedriger Zwischenbau zwischen Halle und Kessel (Übergangsstück Gasturbine – Kessel), wie auf der Seitenansicht
  shellBox(KH.x0, 22, 19, -KH.z, MH.z, 'kessel', { base: '#5d636b', nx: [], px: [[0, 19, KH.z, MH.z]] });
  shellBox(24, 44, 34, -20, -KH.z - 0.05, 'kessel', { base: '#24272c', slot: false });
 // schwarzer Anbau an der Nordseite
  shellBox(FW.x0, FW.x1, FW.h, FW.z0, FW.z1, 'speicher');
  shellBox(-58, FW.x1 - 0.25, FW.h + 3, -6, FW.z1 - 0.25, 'speicher', { base: '#24272c', slot: false });
  // Schwarzer Sockelbau an der Nordseite (Rückseite) der Halle mit abgerundeter Westecke, darauf das Ansaughaus
  {
    const bm = M.shell(0x1f2226); bm.roughness = 0.5; bm.metalness = 0.4;
    shellBox(-32, MH.x1, 12, -25, -MH.z, 'halle', { base: '#1f2226', slot: false });
    const q = at(mesh(new T.CylinderGeometry(8, 8, 12, 32, 1, false, Math.PI, Math.PI / 2), bm, 'halle', { shell: true }), -32, 6.1, -MH.z); world.add(q);
  }
  // Schnittkante der offenen Halle
  {
    const km = new T.MeshStandardMaterial({ color: 0xdde2e8, roughness: 0.6 }), K = (x0, x1, y0, y1) => span(x0, x1, y0, y1, -0.4, 0, km, 'halle', kante);
    K(MH.x0, -37, MH.h + 2.75, MH.h + 3.1); K(-37.35, -37, MH.h, MH.h + 2.75); K(-37, MH.x1, MH.h - 0.25, MH.h + 0.1); K(MH.x0, MH.x0 + 0.35, 0.1, MH.h + 2.75); K(MH.x1 - 0.35, MH.x1, 19, MH.h - 0.25);
  }
  // Treppenturm als offenes schwarzes Stahlgerüst an der Nordostecke des Kesselhauses
  {
    const dkL = M.dark(); dkL.color.set(0x1c1e22); const x0 = 44.5, x1 = 49.5, z0 = -19.5, z1 = -KH.z, h = KH.h + 2;
    for (const x of [x0, x1]) for (const z of [z0, z1 - 0.3]) span(x - 0.2, x + 0.2, 0.1, h, z, z + 0.3, dkL, 'kessel', world);
    for (let y = 3; y < h; y += 3.6) { span(x0, x1, y, y + 0.25, z0, z0 + 0.25, dkL, 'kessel', world); span(x0 - 0.2, x0 + 0.2, y, y + 0.25, z0, z1, dkL, 'kessel', world); }
    for (let y = 3; y < h - 3.6; y += 3.6) { const d = cylAB([x0, y, z0 + 0.1], [x1, y + 3.6, z0 + 0.1], 0.07, 0.07, dkL, 'kessel', 4); }
  }
  // Dachaufbauten auf dem Kesselhaus (weiße Schalldämpfer- und Lüftungshauben)
  { const wm = M.cab(); wm.color.set(0xe9ebee); for (const [x, z, w] of [[26, -6, 5], [32, 5, 6], [38, -6, 5], [44, 5, 6]]) span(x - w / 2, x + w / 2, KH.h + 0.1, KH.h + 3.6, z - w / 2, z + w / 2, wm, 'kessel', world, 0.15); }
  // Dachhauben der Halle (weiße Lüfter in zwei Reihen, wie auf den Luftbildern)
  { const wm = M.cab(); wm.color.set(0xe9ebee); for (let x = -32; x <= 8; x += 5.6) for (const z of [-7, 7]) span(x - 1.2, x + 1.2, MH.h + 0.1, MH.h + 1.9, z - 1.2, z + 1.2, wm, 'halle', z > 0 ? vorn : world, 0.1); }
  // Nebenanlagen an der Nordseite: Reihe flacher Einhausungen mit gewölbtem Dach (Kühler, Hilfsaggregate)
  {
    const em = M.cab(); em.color.set(0xb7bcc2); const rm = M.cab(); rm.color.set(0x9aa0a7);
    for (let x = 18; x <= 44; x += 8.6) {
      span(x, x + 7.2, 0.1, 3.2, -36.2, -31.8, em, 'kessel', world, 0.08);
      const r = new T.Mesh(new T.CylinderGeometry(2.3, 2.3, 7.2, 16, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), rm); r.scale.set(1, 0.35, 0.96); r.position.set(x + 3.6, 3.2, -34); world.add(r);
    }
  }
  // Hallenkran (gelb) mit Kranbahnen
  {
    const y = 19, z = MH.z, cx = -21;
    for (const s of [-1, 1]) span(MH.x0 + 0.3, MH.x1 - 0.3, y, y + 0.6, s * (z - 0.6) - 0.15, s * (z - 0.6) + 0.15, dk, 'halle', s > 0 ? vorn : world);
    span(cx - 0.6, cx + 0.6, y + 0.6, y + 1.8, -z + 0.5, 0, ym, 'halle', world); span(cx - 0.6, cx + 0.6, y + 0.6, y + 1.8, 0, z - 0.5, ym, 'halle', vorn);
    span(cx - 1.2, cx + 1.2, y + 1.8, y + 2.6, -4, -2, ym, 'halle', world); // Katze
  }

  /* ---------- Maschinentisch: Betondecke auf Stützen, Bühnen mit gelben Geländern ---------- */
  // Unter dem Brennkammerteil ist die Decke offen: Verteilerringe und Kühlluftleitungen reichen tiefer
  span(-23, -2.2, 4.5, 5.5, -5, 5, con, 'halle', world); span(4.9, 8, 4.5, 5.5, -5, 5, con, 'halle', world);
  for (const x of [-22, -15, -9.6, -2.8, 5.5]) for (const z of [-4.2, 4.2]) span(x - 0.5, x + 0.5, 0.1, 4.5, z - 0.5, z + 0.5, con, 'halle', world);
  for (const z of [-4.95, 4.95]) { rail(-23, z, -2.2, z, 5.5); rail(4.9, z, 8, z, 5.5); }
  // Treppe von der Bühne nach unten (Gitterroststufen)
  for (const z of [5.1, 6.05]) cylAB([-14, 0.1, z], [-9.3, 5.5, z], 0.07, 0.07, dk, 'halle', 6); // Wangen
  for (let k = 0; k < 9; k++) span(-14 + k * 0.5, -13.5 + k * 0.5, 0.1 + k * 0.6, 0.18 + k * 0.6, 5.05, 6.1, dk, 'halle', world);

  /* ---------- Gasturbine (SGT5-8000H) ---------- */
  // Innenkontur des Strömungskanals (für Schaufellängen)
  const rIn = (x) => x < 0.45 ? 1.95 - (x + 5.8) * 0.3 / 6.1 : 2.1 + (x - 4) * 0.5 / 3;
  {
    // Gehäuse als Röntgenhülle: Verdichter (kegelig), dicker Brennkammermantel, Turbine, Abgasgehäuse, Diffusor
    const prof = [[2.2, -6.25], [1.95, -5.8], [1.66, 0.45], [2.95, 0.8], [2.95, 3.45], [2.12, 3.95], [2.1, 4.0], [2.6, 7.0], [2.95, 7.1], [2.95, 8.3], [3.25, 12]].map(([r, x]) => new T.Vector2(r, x));
    world.add(at(mesh(alongX(new T.LatheGeometry(prof, 72)), M.shell(0xc9ccd2), 'turbine', { shell: true }), 0, SY, 0));
    // Ringflansche an den Gehäusefugen
    for (const [x, r] of [[-5.8, 1.96], [0.45, 1.67], [3.95, 2.13], [7.0, 2.61], [8.3, 2.96]]) world.add(at(mesh(alongX(new T.CylinderGeometry(r + 0.2, r + 0.2, 0.18, 72, 1, true)), dk, 'turbine'), x, SY, 0));
    // Waagerechte Teilfuge mit Flansch und Schrauben, links und rechts am Verdichtergehäuse
    for (const s of [-1, 1]) {
      const r0 = 1.97, r1 = 1.68, L = 6.25, a = Math.atan2(r0 - r1, L);
      const f = mesh(new T.BoxGeometry(L, 0.28, 0.24), dk, 'verdichter'); f.position.set(-5.8 + L / 2, SY, s * ((r0 + r1) / 2 + 0.12)); f.rotation.y = s * a; world.add(f);
    }
    // Lager und Pratzen auf dem Maschinentisch
    span(-5.4, -4.4, 5.5, SY - rIn(-4.4) - 0.04, -1.5, 1.5, dk, 'verdichter', world);
    span(5.0, 6.0, 5.5, SY - 2.45, -1.7, 1.7, dk, 'turbine', world);
    // Kühlluftleitungen: zapfen Luft am Verdichter ab und führen sie außen um die Brennkammern zur Turbine
    for (const k of [2, 6, 10, 14]) {
      const a = (k + 0.5) / 16 * TAU; world.add(mesh(rohrGeo(KL(a), 0.17, 14), mantelM('turbine'), 'turbine'));
      for (const [x, r] of [[-2.4, 1.98], [4.9, 2.42]]) { const m = mesh(new T.CylinderGeometry(0.29, 0.29, 0.12, 20), flanschM('turbine'), 'turbine'); m.position.set(...P(x, r, a)); m.rotation.x = a; world.add(m); }
    }
  }
  const rotor = new T.Group(); rotor.position.set(0, SY, 0); world.add(rotor);
  const tbc = new T.MeshStandardMaterial({ color: 0xcdb98e, roughness: 0.5, metalness: 0.35 }); // keramische Wärmedämmschicht
  {
    rotor.add(mesh(alongX(new T.CylinderGeometry(1.05, 0.9, 6.25, 48)).translate(-2.7, 0, 0), M.cast(), 'verdichter'));
    rotor.add(mesh(alongX(new T.CylinderGeometry(0.85, 0.85, 3.55, 32)).translate(2.2, 0, 0), M.cast(), 'turbine')); // Zwischenwelle unter den Brennkammern
    rotor.add(mesh(alongX(new T.CylinderGeometry(1.35, 1.35, 3.0, 48)).translate(5.45, 0, 0), M.cast(), 'turbine'));
    rotor.add(mesh(alongX(new T.CylinderGeometry(0.45, 0.45, 2.85, 24)).translate(-7.25, 0, 0), steel, 'verdichter')); // Wellenstück zum Generator
    // Schaufelkränze: Laufschaufeln am Läufer, Leitschaufeln fest im Gehäuse
    const rows = (parent, xs, hub, tip, part, mat, n, w, tw, chord = 0.07) => {
      const geo = new T.BoxGeometry(w, 1, chord), im = new T.InstancedMesh(geo, mat, xs.length * n);
      const m4 = new T.Matrix4(), q = new T.Quaternion(), qt = new T.Quaternion().setFromEuler(new T.Euler(0, tw, 0)), p = new T.Vector3(), s = new T.Vector3();
      let k = 0;
      xs.forEach((x, i) => { const h0 = hub(x), h1 = tip(x), L = h1 - h0; for (let j = 0; j < n; j++) {
        const a = (j + i * 0.5) / n * TAU; q.setFromEuler(new T.Euler(a, 0, 0)).multiply(qt);
        p.set(x, Math.cos(a) * (h0 + L / 2), Math.sin(a) * (h0 + L / 2)); s.set(1, L, 1); im.setMatrixAt(k++, m4.compose(p, q, s)); } });
      parent.add(reg(im, part));
    };
    const vanes = new T.Group(); vanes.position.set(0, SY, 0); world.add(vanes);
    const hubC = (x) => 0.9 + (x + 5.8) * 0.15 / 6.25;
    const cx = Array.from({ length: 13 }, (_, k) => -5.45 + k * 0.45);
    rows(rotor, cx, hubC, (x) => rIn(x) - 0.05, 'verdichter', steel, 40, 0.15, 0.6);
    rows(vanes, [-5.68, ...cx.map((x) => x + 0.22)], (x) => hubC(x) + 0.04, (x) => rIn(x), 'verdichter', dk, 48, 0.11, -0.6);
    rows(rotor, [4.4, 5.1, 5.8, 6.5], () => 1.35, (x) => rIn(x) - 0.05, 'turbine', tbc, 32, 0.32, 0.75, 0.09);
    rows(vanes, [4.08, 4.78, 5.48, 6.18], () => 1.39, (x) => rIn(x), 'turbine', tbc, 24, 0.26, -0.75, 0.09);
    // Abgasgehäuse: Nabe mit Kegel und Streben
    vanes.add(mesh(alongX(new T.CylinderGeometry(0.25, 1.35, 3.6, 40)).translate(8.75, 0, 0), dk, 'turbine'));
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.3; vanes.add(at(mesh(new T.BoxGeometry(0.5, 1.75, 0.16).rotateX(a), dk, 'turbine'), 7.6, Math.cos(a) * 2.07, Math.sin(a) * 2.07)); }
  }
  /* 16 Rohrbrennkammern, schräg im Kreis: Brenner außen und vorn, Übergangsstück innen zum Turbineneintritt */
  const H0 = [0.95, 3.4], E0 = [3.95, 1.95]; // Brennerkopf und Austritt (x, Radius)
  {
    const liner = M.cast(), cover = dk, boss = M.cast();
    const ux = E0[0] - H0[0], ur = E0[1] - H0[1], L = Math.hypot(ux, ur), nx = ux / L, nr = ur / L;
    const at_ = (t, a) => P(H0[0] + nx * t, H0[1] + nr * t, a);
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * TAU;
      cylAB(at_(0, a), at_(1.6, a), 0.34, 0.34, liner, 'brennkammer', 20);           // Flammrohr
      cylAB(at_(1.6, a), at_(L, a), 0.34, 0.2, liner, 'brennkammer', 16);            // Übergangsstück zur ersten Leitschaufel
      cylAB(at_(-0.2, a), at_(0, a), 0.46, 0.46, cover, 'brennkammer', 24);          // Brennerdeckel mit Flansch
      cylAB(at_(1.0, a), at_(1.12, a), 0.5, 0.5, boss, 'brennkammer', 24);           // Durchführung im Mantel
      cylAB(at_(-0.55, a), at_(-0.2, a), 0.15, 0.2, steel, 'brennkammer', 12);       // Brennerlanze mit Anschlusskopf
      // Gasanschlüsse („Pigtails“) von drei Verteilerringen: Pilot, Hauptstufe A und B
      [[0.05, 0], [0.35, 0.09], [0.65, -0.09]].forEach(([xr, da], i) => {
        const tip = at_(-0.5 + i * 0.12, a + da * 0.4);
        ctube([P(xr, 4.15, a + da), P(xr + 0.12, 3.98, a + da * 0.7), tip], 0.035, gasM, 'gas', 5, 0.3);
      });
    }
    for (const x of [0.05, 0.35, 0.65]) world.add(at(mesh(new T.TorusGeometry(4.15, 0.09, 8, 96).rotateY(Math.PI / 2), gasM, 'gas'), x, SY, 0));
    for (const k of [0, 4, 8, 12]) { const a = (k + 0.5) / 16 * TAU; cylAB(P(0.35, 1.68, a), P(0.35, 4.06, a), 0.05, 0.05, dk, 'gas', 6); } // Halter
  }
  /* ---------- Ansaugkammer, Kanal und Ansaughaus auf dem schwarzen Sockelbau an der Nordseite (Rückseite) ---------- */
  {
    span(-8.7, -6.35, 5.5, 12.2, -3.2, 3.2, lagging, 'ansaug', world, 0.05); // Ansaugkammer mit Einlaufdüse
    span(-8.5, -6.55, 12.2, 20.5, -2.6, 2.6, lagging, 'ansaug', world);     // senkrechter Kanal
    span(-8.5, -6.55, 15.5, 20.5, -MH.z - 0.6, -2.6, lagging, 'ansaug', world); // waagerechter Kanal mit Schalldämpfern zur Nordseite
    for (let z = 5; z < MH.z; z += 4) span(-8.62, -6.43, 15.38, 20.62, -z - 0.25, -z, dk, 'ansaug', world); // Versteifungen
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#e4e6e8'; g.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 128; y += 16) { const gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#f4f5f6'); gr.addColorStop(0.7, '#c9ccd0'); gr.addColorStop(1, '#7d838b'); g.fillStyle = gr; g.fillRect(0, y, 256, 16); }
    g.fillStyle = '#a9aeb5'; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 2, 128);
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(3, 1);
    const louv = new T.MeshStandardMaterial({ map: tx, roughness: 0.6, metalness: 0.2 }), fh = M.cab(); fh.color.set(0xe9ebee);
    // Filterhaus: weißer Kasten, außen Reihen dreieckiger Wetterschutzhauben, die Luft strömt von unten hinein
    const FZ0 = -(MH.z + 0.6 + 8.6), FZ1 = -(MH.z + 0.6), FX0 = -14.5, FX1 = 2.5, FY0 = 12.1, FY1 = 22.6;
    const fw2 = M.cab(); fw2.color.set(0x5f656d); span(FX0, FX1, FY0, FY1, FZ0, FZ1, fw2, 'ansaug', world); span(FX0 - 0.05, FX1 + 0.05, FY1 - 0.5, FY1, FZ0 - 0.05, FZ1, fh, 'ansaug', world);
    const hoodM = M.cab(); hoodM.color.set(0xf1f2f3); hoodM.roughness = 0.45; const gapM = new T.MeshBasicMaterial({ color: 0x23272c });
    const tri = new T.Shape(); tri.moveTo(0, 0); tri.lineTo(0, 1.75); tri.lineTo(1.15, 0.05); tri.lineTo(0, 0);
    const NR = 5, RH = (FY1 - FY0 - 0.4) / NR;
    const hoods = (len, place) => { for (let k = 0; k < NR; k++) {
      const y = FY0 + 0.2 + k * RH, g = new T.ExtrudeGeometry(tri, { depth: len, bevelEnabled: false }); g.scale(1, RH * 0.78 / 1.75, 1);
      const m = mesh(g, hoodM, 'ansaug'); place(m, y + RH * 0.2); world.add(m);
      const gp = new T.Mesh(new T.PlaneGeometry(len, 1.1).rotateX(Math.PI / 2), gapM); place(gp, y + RH * 0.2, true); world.add(gp); } };
    // Nordseite (außen, -z), dann die beiden Stirnseiten
    hoods(FX1 - FX0, (m, y, gap) => { if (gap) { m.rotation.y = 0; m.position.set((FX0 + FX1) / 2, y + 0.06, FZ0 - 0.55); } else { m.rotation.y = Math.PI / 2; m.position.set(FX0, y, FZ0); } });
    hoods(FZ1 - FZ0, (m, y, gap) => { if (gap) { m.rotation.y = Math.PI / 2; m.position.set(FX1 + 0.55, y + 0.06, (FZ0 + FZ1) / 2); } else { m.rotation.y = 0; m.position.set(FX1, y, FZ0); } });
    hoods(FZ1 - FZ0, (m, y, gap) => { if (gap) { m.rotation.y = Math.PI / 2; m.position.set(FX0 - 0.55, y + 0.06, (FZ0 + FZ1) / 2); } else { m.rotation.y = Math.PI; m.position.set(FX0, y, FZ1); } });
    span(-14.6, 2.6, 22.6, 22.9, -MH.z - 9.0, -MH.z - 0.5, dk, 'ansaug', world);
  }

  // Blaue Schallhauben (Generator, Gasturbine) mit weißer Linienzeichnung, nach den Hallenfotos
  function blueHood(w, h, txt) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
    g.fillStyle = '#1f3f9c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#17307a'; g.lineWidth = 2;
    for (let x = 0; x < w; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.strokeStyle = 'rgba(235,242,255,.85)'; g.lineWidth = 3; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(w * 0.04, h * 0.78); g.lineTo(w * 0.04, h * 0.42); g.lineTo(w * 0.16, h * 0.42); g.lineTo(w * 0.16, h * 0.3); g.lineTo(w * 0.3, h * 0.3); g.lineTo(w * 0.3, h * 0.42); g.lineTo(w * 0.5, h * 0.42); g.lineTo(w * 0.5, h * 0.25); g.lineTo(w * 0.62, h * 0.25); g.lineTo(w * 0.62, h * 0.42); g.lineTo(w * 0.96, h * 0.42); g.lineTo(w * 0.96, h * 0.78); g.stroke();
    for (const x of [0.1, 0.23, 0.38, 0.56, 0.74, 0.88]) { g.beginPath(); g.arc(w * x, h * 0.6, h * 0.07, 0, Math.PI * 2); g.stroke(); }
    if (txt) { g.fillStyle = '#f2f5fb'; g.font = `600 ${Math.round(h * 0.11)}px sans-serif`; g.fillText(txt, w * 0.05, h * 0.18); }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const mk = (map) => new T.MeshStandardMaterial({ map, color: 0xffffff, roughness: 0.5, metalness: 0.1, transparent: true, opacity: 0.24, depthWrite: false }); // halb durchsichtig, damit die Maschine sichtbar bleibt
    const plain = document.createElement('canvas'); plain.width = 64; plain.height = 64; const pg = plain.getContext('2d'); pg.fillStyle = '#1f3f9c'; pg.fillRect(0, 0, 64, 64); pg.strokeStyle = '#17307a'; pg.lineWidth = 2; for (let x = 0; x < 64; x += 16) { pg.beginPath(); pg.moveTo(x, 0); pg.lineTo(x, 64); pg.stroke(); }
    const pt = new T.CanvasTexture(plain); pt.colorSpace = T.SRGBColorSpace;
    const r = { side: mk(t), end: mk(pt), top: mk(pt) };
    // nah dran ausblenden, damit die Maschine frei bleibt; aus mittlerer Entfernung als blaue Haube sichtbar
    r.fade = (mh) => { const c = new T.Vector3(); mh.onBeforeRender = (_r, _s, cam) => { mh.getWorldPosition(c); const o = 0.3 * Math.min(1, Math.max(0, (cam.position.distanceTo(c) - 22) / 30)); for (const m of [r.side, r.end, r.top]) m.opacity = o; }; return mh; };
    return r;
  }
  // Stahlskelett der Halle innen: Stützen an den Längswänden, Verbände, Dachbinder (hellgrau wie auf den Fotos)
  {
    const sf = M.cab(); sf.color.set(0xb4bac1); sf.metalness = 0.5; sf.roughness = 0.5;
    const zi = MH.z - 0.7, ht = MH.h - 0.4;
    for (let x = -45.05; x <= MH.x1 - 0.5; x += 6.3) { // Stützen stehen zwischen den Kühlwasserleitungen
      span(x - 0.25, x + 0.25, 0.1, ht, -zi - 0.25, -zi + 0.25, sf, 'halle', world); // Stützen an der Rückwand (vorn frei für den Blick hinein)
      for (const [za, zb, wo] of [[-zi, 0, world], [0, zi, vorn]]) {
        span(x - 0.15, x + 0.15, ht - 0.25, ht, za, zb, sf, 'halle', wo);          // Obergurt
        span(x - 0.15, x + 0.15, ht - 2.6, ht - 2.35, za, zb, sf, 'halle', wo);    // Untergurt
        for (let i = 0; i < 4; i++) wo.add(cylAB([x, ht - 2.45, za + i * zi / 4], [x, ht - 0.15, za + (i + 1) * zi / 4], 0.06, 0.06, sf, 'halle', 4));
      }
    }
    for (const s of [-1]) for (const y of [6, 12.5, 26]) span(MH.x0 + 0.8, MH.x1 - 0.3, y, y + 0.3, s * zi - 0.15, s * zi + 0.15, sf, 'halle', world); // Wandriegel
    for (const s of [-1]) for (let x = -45.05; x < MH.x1 - 6; x += 12.6) { cylAB([x, 12.8, s * zi], [x + 6.3, 19, s * zi], 0.08, 0.08, sf, 'halle', 4); cylAB([x + 6.3, 12.8, s * zi], [x, 19, s * zi], 0.08, 0.08, sf, 'halle', 4); }
  }
  /* ---------- Generator SGen5-3000W ---------- */
  {
    span(-22.4, -9.9, 5.5, 6.6, -1.9, 1.9, con, 'generator', world);
    const gm = M.paint(); gm.color.set(0x5c7f9e);
    span(-22.8, -9.5, 6.6, 10.4, -2.25, 2.25, gm, 'generator', world, 0.35);
    for (const x of [-22.8, -9.5]) world.add(at(mesh(alongX(new T.CylinderGeometry(1.3, 1.3, 0.5, 40)), dk, 'generator'), x + (x < -10 ? -0.25 : 0.25), SY, 0)); // Lagerschilde
    for (const x of [-18.2, -12.8]) span(x - 1.2, x + 1.2, 10.4, 11.2, -1.6, 1.6, dk, 'generator', world, 0.08); // Wasserstoffkühler
    world.add(at(mesh(alongX(new T.CylinderGeometry(0.45, 0.45, 1.15, 24)), steel, 'generator'), -8.93, SY, 0));
    // Blaue Schallhaube wie in der Halle: weiße Strichzeichnung und Aufschrift (wird beim Annähern durchsichtig)
    const hv = blueHood(1024, 256, '3.000 Umdrehungen/Minute · 462 Tonnen');
    world.add(hv.fade(at(mesh(new T.BoxGeometry(14.6, 6.6, 6.4), [hv.end, hv.end, hv.top, hv.top, hv.side, hv.side], 'generator'), -16.15, 5.5 + 3.3, 0)));
    // große blaue Haube über der Gasturbine (Verdichter bis Abgasgehäuse)
    const ht = blueHood(1024, 512, 'SGT5-8000H · 385 MW');
    world.add(ht.fade(at(mesh(new T.BoxGeometry(18.4, 10.5, 12.4), [ht.end, ht.end, ht.top, ht.top, ht.side, ht.side], 'turbine'), 3.1, 5.5 + 5.25, 0)));
  }
  /* ---------- SSS-Kupplung und Dampfturbine SST5-5000: HD/MD-Gehäuse in blauer Schallhaube, zweiflutiger ND-Teil ---------- */
  const STE = { x0: -31.5, x1: -23.4 }; // Schallhaube HD/MD
  const DY = 7.3;                                                       // Höhe der unteren Dampfstutzen
  const DX = { hd: -26.7, zh: -28.3, zk: -24.75, ue: -30.6 };          // Lage der Stutzen: Frischdampf, heiße und kalte Zwischenüberhitzung, MD-Abdampf/Überströmung
  const UZ = 7, UEB = [[DX.ue, 5.9, UZ], [DX.ue, 13.9, UZ], [DX.ue, 13.9, 0], [DX.ue, 18.3, 0], [-38.3, 18.3, 0]]; // Überströmleitung vom T-Stück am MD-Abdampf bis über die ND-Einströmung
  const RZ = [14.3, 15.6];                                      // Rohrtrasse an der Südwand (zwei Spalten)
  {
    world.add(at(mesh(alongX(new T.CylinderGeometry(0.75, 0.75, 0.9, 32)), M.cast(), 'dampfturbine'), -23.85, SY, 0)); // SSS-Kupplung
    world.add(at(mesh(alongX(new T.CylinderGeometry(0.4, 0.4, 0.42, 20)), steel, 'dampfturbine'), -23.19, SY, 0));
    // Schaufelreihen als Instanzen am gemeinsamen Läufer (dreht mit dem ganzen Strang)
    const bl = (xs, hub, tip, n, w, tw, mat) => {
      const im = new T.InstancedMesh(new T.BoxGeometry(w, 1, 0.05), mat, xs.length * n), m4 = new T.Matrix4(), q = new T.Quaternion(), qt = new T.Quaternion().setFromEuler(new T.Euler(0, tw, 0)), pp = new T.Vector3(), sc = new T.Vector3();
      let k = 0; xs.forEach((x, i) => { const h0 = hub(x, i), L = tip(x, i) - h0; for (let j = 0; j < n; j++) { const a = (j + i * 0.5) / n * TAU; q.setFromEuler(new T.Euler(a, 0, 0)).multiply(qt); pp.set(x, Math.cos(a) * (h0 + L / 2), Math.sin(a) * (h0 + L / 2)); sc.set(1, L, 1); im.setMatrixAt(k++, m4.compose(pp, q, sc)); } });
      rotor.add(reg(im, 'dampfturbine'));
    };
    const stl = M.steel(); stl.color.set(0xb9c0c8);
    // HD/MD-Teil in einem Gehäuse (gegenläufig): Frischdampf (600 °C/170 bar) tritt neben der Mitte ein und strömt im HD-Teil Richtung Generator,
    // der zwischenüberhitzte Dampf (600 °C/35 bar) daneben im MD-Teil in die Gegenrichtung
    world.add(at(mesh(alongX(new T.CylinderGeometry(0.62, 0.62, 7.4, 32)), stl, 'dampfturbine'), -27.6, SY, 0)); // Läufer
    for (const [x, r, L] of [[-25.7, 0.78, 2.2], [-27.5, 0.95, 1.1], [-29.35, 0.86, 2.2]]) world.add(at(mesh(alongX(new T.CylinderGeometry(r, r, L, 40)), stl, 'dampfturbine'), x, SY, 0)); // Trommeln, dazwischen der Ausgleichskolben
    bl(Array.from({ length: 9 }, (_, k) => -26.45 + k * 0.19), () => 0.78, (x, i) => 0.98 + i * 0.022, 56, 0.09, 0.55, stl);  // HD: kurze Schaufeln
    bl(Array.from({ length: 8 }, (_, k) => -28.55 - k * 0.21), () => 0.86, (x, i) => 1.12 + i * 0.05, 52, 0.1, -0.55, stl);  // MD: länger
    // Innengehäuse mit Einströmkammern (dick) und Abdampfkammern an beiden Enden
    const hpc = [[0.75, -31.1], [1.75, -31.1], [1.75, -30.25], [1.58, -30.1], [1.3, -28.75], [1.72, -28.65], [1.72, -27.95], [1.35, -27.85], [1.35, -27.1], [1.62, -27.0], [1.62, -26.4], [1.2, -26.3], [1.26, -25.15], [1.45, -25.05], [1.45, -24.45], [0.75, -24.45]].map(([r, x]) => new T.Vector2(r, x));
    world.add(at(mesh(alongX(new T.LatheGeometry(hpc, 48)), M.shell(0x6c737c), 'dampfturbine', { shell: true }), 0, SY, 0));
    for (const [x, r] of [[-30.2, 1.72], [-28.3, 1.76], [-26.7, 1.66], [-25.05, 1.5]]) world.add(at(mesh(alongX(new T.CylinderGeometry(r, r, 0.1, 48, 1, true)), dk, 'dampfturbine'), x, SY, 0)); // Gehäuserippen
    // Teilfuge mit Schraubenflansch und vier Pratzen auf dem Tisch
    for (const s of [-1, 1]) { span(-30.2, -25.0, SY - 0.12, SY + 0.12, s > 0 ? 1.3 : -1.62, s > 0 ? 1.62 : -1.3, dk, 'dampfturbine', world);
      for (const x of [-29.4, -25.6]) { span(x - 0.22, x + 0.22, 5.5, SY - 0.12, s * 2.0 - 0.2, s * 2.0 + 0.2, dk, 'dampfturbine', world); span(x - 0.22, x + 0.22, SY - 0.2, SY + 0.08, s > 0 ? 1.5 : -2.2, s > 0 ? 2.2 : -1.5, dk, 'dampfturbine', world); } }
    // Maschinentisch: zwei Längsbalken und Querriegel auf Stützen, dazwischen offen
    for (const s of [-1, 1]) span(-31.9, -23.3, 4.5, 5.5, s > 0 ? 1.6 : -2.9, s > 0 ? 2.9 : -1.6, con, 'dampfturbine', world);
    for (const [x0, x1] of [[-31.9, -31.15], [-24.45, -23.3]]) span(x0, x1, 4.5, 5.5, -1.6, 1.6, con, 'dampfturbine', world);
    span(-24.35, -23.5, 5.5, SY - 0.8, -0.95, 0.95, con, 'dampfturbine', world);                                          // Lagerbock an der Kupplung
    for (const x of [-28.9, -23.9]) for (const s of [-1, 1]) span(x - 0.4, x + 0.4, 0.1, 4.5, s * 2.25 - 0.4, s * 2.25 + 0.4, con, 'dampfturbine', world);
    /* Dampfanschlüsse, alle auf der Südseite (vorn), sauber angeflanscht:
       HD-Frischdampf und heiße Zwischenüberhitzung über je ein Schnellschluss- und Regelventil, kalte Zwischenüberhitzung aus dem HD-Abdampf, MD-Abdampf in die Überströmleitung */
    const guss = M.cast(); guss.color.set(0x747b84);
    for (const [x, r, R] of [[DX.hd, 0.42, 1.5], [DX.zh, 0.55, 1.6]]) {
      world.add(at(mesh(new T.CylinderGeometry(r - 0.06, r + 0.08, 1.0, 24).rotateX(Math.PI / 2), guss, 'dampfturbine'), x, SY, R + 0.05));       // Stutzen im Gehäuse
      world.add(at(mesh(new T.SphereGeometry(r + 0.18, 24, 16), guss, 'dampfturbine'), x, SY, 2.55));                                              // Ventilkörper
      world.add(at(mesh(new T.CylinderGeometry(0.3, 0.42, 1.0, 20), guss, 'dampfturbine'), x, SY + 0.95, 2.55));                                   // Ventilhaube
      world.add(at(mesh(new T.CylinderGeometry(0.2, 0.2, 1.5, 16), blue, 'dampfturbine'), x, SY + 2.15, 2.55));                                    // Stellantrieb
      flansch(x, SY, 3.12, 'z', r + 0.2, 'dampfturbine', 0.26); flansch(x, SY + 1.42, 2.55, 'y', 0.46, 'dampfturbine', 0.14);
    }
    flansch(DX.zk, DY, 1.45, 'z', 0.66, 'dampfturbine', 0.26); flansch(DX.ue, DY, 2.75, 'z', 0.95, 'dampfturbine', 0.26);
    for (const [x, y, r] of [[DX.hd, SY, 0.42], [DX.zh, SY, 0.55], [DX.zk, DY, 0.48], [DX.ue, DY, 0.75]]) flansch(x, y, 3.32, 'z', r + 0.1, 'dampfturbine', 0.1, blue); // Durchführung in der Schallhaube
    // Blaue Schallhaube mit Türen und Fenstern (wird beim Annähern durchsichtig)
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#1d3f9e'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#13296b'; g.lineWidth = 2;
    for (let x = 0; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
    g.fillStyle = '#0e1a3e'; g.fillRect(150, 50, 28, 76); g.fillStyle = '#9fb6d8'; g.fillRect(156, 58, 16, 14); g.fillRect(60, 40, 22, 14);
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
    const hm = M.shell(0xffffff); hm.map = tx;
    const hood = at(mesh(new T.BoxGeometry(STE.x1 - STE.x0, 7.2, 6.6), hm, 'dampfturbine', { shell: true }), (STE.x0 + STE.x1) / 2, 5.5 + 3.6, 0); world.add(hood);
    for (const s of [-1, 1]) { const x0 = s > 0 ? -29.6 : STE.x0 - 0.6; span(x0, STE.x1 + 0.4, 5.3, 5.5, s > 0 ? 3.3 : -4.4, s > 0 ? 4.4 : -3.3, dk, 'dampfturbine', world); rail(x0, s * 4.4, STE.x1 + 0.4, s * 4.4, 5.5, 'dampfturbine'); } // Bühnen neben der Haube, vorn frei für die Überströmleitung
    // Zweiflutiges Niederdruckgehäuse: Abdampf nach unten in den Kondensator
    // ND-Teil zweiflutig: Dampf tritt oben in der Mitte ein und strömt nach beiden Seiten durch je 5 Stufen, die letzten Schaufeln sind 1,15 m lang
    const ndm = M.shell(0xc3c8ce);
    const lpBox = at(mesh(new T.BoxGeometry(9.5, 7, 8.8), ndm, 'dampfturbine', { shell: true }), -36.65, 8.1, 0); world.add(lpBox);
    world.add(at(mesh(new T.CylinderGeometry(4.4, 4.4, 9.5, 48, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), ndm, 'dampfturbine', { shell: true }), -36.65, 11.6, 0)); // Haube, gewölbt quer zur Welle
    world.add(at(mesh(alongX(new T.CylinderGeometry(0.7, 0.7, 10.4, 32)), stl, 'dampfturbine'), -36.65, SY, 0));
    world.add(at(mesh(alongX(new T.CylinderGeometry(1.25, 1.55, 7.4, 48)), stl, 'dampfturbine'), -36.65, SY, 0)); // Trommel
    world.add(at(mesh(new T.CylinderGeometry(0.85, 0.85, 4.6, 32, 1, true), M.shell(0x9aa3ad), 'dampfturbine', { shell: true }), -36.65, 13.6, 0)); // Einströmschacht von oben
    world.add(at(mesh(new T.CylinderGeometry(0.85, 1.35, 0.9, 32, 1, true), M.shell(0x9aa3ad), 'dampfturbine', { shell: true }), -36.65, 10.85, 0));
    for (const sgn of [-1, 1]) bl([0.5, 1.15, 1.85, 2.6, 3.4].map((d) => -36.65 + sgn * d), (x) => 1.35 + Math.abs(x + 36.65) * 0.06, (x, i) => 1.35 + Math.abs(x + 36.65) * 0.06 + [0.28, 0.4, 0.58, 0.82, 1.15][i], 72, 0.16, sgn * 0.6, stl);
    // Abdampfstutzen nach unten in den Kondensator
    for (const [a, b, c, d] of [[-41.3, -40.9, -4.4, 4.4], [-32.4, -32.0, -4.4, 4.4], [-40.9, -32.4, -4.4, -4.0], [-40.9, -32.4, 4.0, 4.4]]) span(a, b, 4.5, 4.8, c, d, dk, 'dampfturbine', world); // offener Rahmen, der Dampf fällt hindurch
    for (const x of [-41.4, -31.9]) world.add(at(mesh(alongX(new T.CylinderGeometry(1.0, 1.0, 0.7, 32)), dk, 'dampfturbine'), x + (x < -36 ? -0.35 : 0.35), SY, 0)); // Lager
    /* Überströmleitung MD → ND wie auf den Hallenfotos: vorn aus der Haube heraus, senkrecht hoch, über die Haube zurück und von oben mittig in den ND-Teil.
       Oben sitzt ein T-Stück mit Blinddeckel, dazwischen Kompensatoren, unten ein Stahlrahmen. */
    const guss2 = M.cast(); guss2.color.set(0x747b84);
    rohr(UEB, 0.75, 'dampfturbine', undefined, 28);
    rohr([[-36.65, 18.3, 0], [-36.65, 16.1, 0]], 0.75, 'dampfturbine', undefined, 28);                       // Stutzen in den ND-Teil
    world.add(at(mesh(new T.CylinderGeometry(0.5, 0.75, 1.5, 28).rotateX(-Math.PI / 2), guss2, 'dampfturbine'), DX.ue, DY, 1.95)); // Stutzen am MD-Gehäuse
    rohr([[DX.ue, DY, 2.6], [DX.ue, DY, UZ]], 0.75, 'dampfturbine', undefined, 28);
    flansch(-38.35, 18.3, 0, 'x', 0.95, 'dampfturbine'); flansch(-36.65, 16.05, 0, 'y', 1.1, 'dampfturbine', 0.3); flansch(-36.65, 17.2, 0, 'y', 0.9, 'dampfturbine', 0.2);
    for (const x of [-34.9, -33.5]) flansch(x, 18.3, 0, 'x', 0.98, 'dampfturbine', 0.18);
    world.add(at(mesh(alongX(new T.CylinderGeometry(0.86, 0.86, 1.3, 28)), mantelM('dampfturbine', 0x858c94), 'dampfturbine'), -34.2, 18.3, 0));
    for (const y of [9.6, 11.4]) flansch(DX.ue, y, UZ, 'y', 0.95, 'dampfturbine', 0.16);
    { const fr = M.cab(); fr.color.set(0xc9c5b2); // Rahmen um den Fuß der Steigleitung
      for (const x of [DX.ue - 1.25, DX.ue + 1.25]) for (const z of [UZ - 1.25, UZ + 1.25]) span(x - 0.12, x + 0.12, 0.1, 6.1, z - 0.12, z + 0.12, fr, 'dampfturbine', world);
      for (const x of [DX.ue - 1.25, DX.ue + 1.25]) span(x - 0.12, x + 0.12, 6.1, 6.34, UZ - 1.37, UZ + 1.37, fr, 'dampfturbine', world);
      for (const z of [UZ - 1.25, UZ + 1.25]) span(DX.ue - 1.37, DX.ue + 1.37, 6.1, 6.34, z - 0.12, z + 0.12, fr, 'dampfturbine', world); }
  }
  /* ---------- Kondensator unter dem ND-Teil: Mantel, Rohrbündel (Titan/Edelstahl), Wasserkammern, Hotwell;
     Kühlwasser aus dem Rhein in zwei sehr dicken Leitungen unter dem Gelände ---------- */
  {
    const cm = M.shell(0x8e9aa6);
    world.add(at(mesh(new T.BoxGeometry(9.8, 4.4, 9.6), cm, 'kondensator', { shell: true }), -36.65, 2.3, 0));
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const g = cv.getContext('2d');
    g.fillStyle = '#2b3036'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#b7c0c9'; for (let y = 2; y < 64; y += 6) for (let x = 2; x < 64; x += 6) { g.beginPath(); g.arc(x + (y % 12 ? 3 : 0), y, 1.9, 0, TAU); g.fill(); }
    const bt = new T.CanvasTexture(cv); bt.wrapS = bt.wrapT = T.RepeatWrapping; bt.repeat.set(4, 3);
    const tb = new T.MeshStandardMaterial({ color: 0xffffff, map: bt, roughness: 0.4, metalness: 0.6 }), tbS = new T.MeshStandardMaterial({ color: 0xa9b3bd, roughness: 0.35, metalness: 0.7 });
    for (const z of [-2.4, 2.4]) world.add(at(mesh(new T.BoxGeometry(9.2, 3.0, 3.6), [tbS, tbS, tbS, tbS, tb, tb], 'kondensator'), -36.65, 2.4, z)); // zwei Rohrbündel
    world.add(at(mesh(new T.BoxGeometry(6, 0.9, 7), dk, 'kondensator'), -36.65, 0.55, 0)); // Hotwell
    // Wasserkammern an beiden Enden (Zweiwege-Kondensator): West mit Zu- und Ablauf, Ost als Umkehrkammer; gewölbte Deckel, Flansche
    const wk = M.paint(); wk.color.set(0x3a6a9e); wk.userData.keepColor = true;
    for (const [x0, x1, s] of [[-44.9, -41.6, -1], [-31.7, -29.6, 1]]) {
      span(x0, x1, 0.3, 4.3, -4.4, 4.4, wk, 'kondensator', world, 0.25);
      const fx = s < 0 ? x1 : x0; span(fx - 0.12, fx + 0.12, 0.2, 4.45, -4.6, 4.6, dk, 'kondensator', world); // Flansch zum Mantel
    }
    span(-36.65 - 0.5, -36.65 + 0.5, 0.1, 0.3, -4, 4, con, 'kondensator', world); // Lagerbock
  }
  // Kühlwasser: Zulauf und Rücklauf, je ca. 2,8 m dick, in einem offenen Kanal unter der Halle und weiter unter dem Gelände zum Rhein
  // nur gerade Strecken und Bögen, Abstand zwischen den Leitungen mindestens 1 m
  const KY = 1.45;
  const KW1 = [[-42.6, KY, 2.4], [-47.6, KY, 2.4], [-47.6, KY, -17.5], [-98, KY, -17.5], [-98, -3.5, -17.5]];   // Zulauf vom Rhein, von Westen in die Wasserkammer
  const KW2 = [[-43.2, KY, -3.8], [-43.2, KY, -21.3], [-98, KY, -21.3], [-98, -3.5, -21.3]];                        // Rücklauf, aus der Nordseite der Wasserkammer
  {
    const pm = M.paint(); pm.color.set(0x3a6a9e); pm.userData.keepColor = true;
    tube(KW1, 1.4, pm, 'kondensator', 24); tube(KW2, 1.4, pm, 'kondensator', 24);
    // Rohrsättel und Schacht, in dem die Leitungen im Westen in den Boden gehen
    for (const [x, z] of [[-47.6, -6], [-70, -17.5], [-85, -17.5], [-60, -21.3], [-80, -21.3], [-43.2, -12]]) span(x - (z === -6 || z === -12 ? 1.2 : 0.5), x + (z === -6 || z === -12 ? 1.2 : 0.5), 0.1, KY - 0.9, z - (z === -6 || z === -12 ? 0.5 : 1.2), z + (z === -6 || z === -12 ? 0.5 : 1.2), con, 'kondensator', world);
    span(-100, -96, 0, 0.14, -23.2, -15.6, M.dark(), 'kondensator', world);
  }
  /* ---------- Kondensat: zwei Pumpen hinter dem Kondensator, eine Leitung an der Rückwand entlang zum Vorwärmer am kalten Ende des Kessels ---------- */
  const WB = 0x7088a0; // Wasserleitungen: bläulicher Blechmantel
  const KO = [[-38.2, 0.95, -8.8], [20.6, 0.95, -8.8], [20.6, 0.95, -12.4], [45.4, 0.95, -12.4], [45.4, 3.2, -12.4], [45.4, 3.2, -10]];
  {
    const pmB = M.paint(); pmB.color.set(0x2f5f8f);
    for (const x of [-38.2, -35.1]) {
      rohr([[x, 0.75, -3.4], [x, 0.75, -6.4]], 0.24, 'kondensator', WB);
      span(x - 0.8, x + 0.8, 0.1, 0.3, -7.6, -6.0, con, 'kondensator', world);
      world.add(at(mesh(new T.CylinderGeometry(0.5, 0.5, 1.5, 24), pmB, 'kondensator'), x, 1.05, -6.8)); flansch(x, 1.85, -6.8, 'y', 0.6, 'kondensator', 0.12);
      world.add(at(mesh(new T.CylinderGeometry(0.42, 0.42, 1.5, 24), pmB, 'kondensator'), x, 2.7, -6.8));
      rohr([[x, 0.95, -7.2], [x, 0.95, -8.8]], 0.22, 'kondensator', WB);
    }
    rohr(KO, 0.28, 'kondensator', WB);
    for (let x = -30; x < 45; x += 7.5) { const z = x < 20 ? -8.8 : -12.4; span(x - 0.12, x + 0.12, 0.1, 0.68, z - 0.3, z + 0.3, dk, 'kondensator', world); }
  }
  /* ---------- Fernwärme: drei Heizdampfleitungen ins Mehrzweckgebäude, Heizkondensatoren, Speicher ---------- */
  const TX = TX0, TZ = TZ0;
  const HZ = [
    [[DX.ue, 5.9, UZ], [DX.ue, 3.4, UZ], [DX.ue, 3.4, 12.2], [-46.9, 3.4, 12.2], [-46.9, 3.4, 5.5], [-53, 3.4, 5.5], [-53, 8.6, 5.5], [-64, 8.6, 5.5], [-64, 4.8, 5.5]],
    [[-33.6, 9.2, -4.4], [-33.6, 9.2, -9.8], [-69, 9.2, -9.8], [-69, 9.2, -5.5], [-69, 4.8, -5.5]],
    [[-39.7, 9.2, -4.4], [-39.7, 9.2, -8.0], [-62, 9.2, -8.0], [-62, 9.2, -5.5], [-62, 4.8, -5.5]],
  ];
  {
    // Heizdampf 3,2 bar: am Fuß der Überströmleitung abgezweigt, vorn an der Halle entlang nach Westen (Tom-Foto), dann von oben in den ersten Heizkondensator.
    // Zwei weitere Anzapfungen mit niedrigerem Druck kommen hinten seitlich aus dem ND-Gehäuse und versorgen den zweiten.
    rohr(HZ[0], 0.7, 'speicher', undefined, 28); rohr(HZ[1], 0.6, 'speicher'); rohr(HZ[2], 0.6, 'speicher');
    flansch(DX.ue, 5.9, UZ, 'y', 0.92, 'speicher'); flansch(-34, 3.4, 12.2, 'x', 0.9, 'speicher', 0.5); flansch(-37, 3.4, 12.2, 'x', 0.88, 'speicher', 0.2);
    for (const i of [1, 2]) flansch(HZ[i][0][0], HZ[i][0][1], -4.6, 'z', 0.85, 'speicher', 0.3);
    flansch(-64, 5.0, 5.5, 'y', 0.9, 'speicher', 0.3); for (const x of [-62, -69]) flansch(x, 5.0, -5.5, 'y', 0.8, 'speicher', 0.3);
    for (const x of [-38, -44]) span(x - 0.3, x + 0.3, 0.1, 2.7, 11.6, 12.8, dk, 'speicher', world); // Rohrböcke
    schild('Heizdampf', [-41, 3.4, 12.2], [-1, 0, 0], [0, 0.6, 0.8], 0.7, 'speicher', 2.2);
    const hk = M.cab(); hk.color.set(0xb8bcc2);
    for (const z of [-5.5, 5.5]) {
      world.add(at(mesh(alongX(new T.CylinderGeometry(1.7, 1.7, 13, 40)), hk, 'speicher'), -67, 3.2, z));
      for (const x of [-73.5, -60.5]) world.add(at(mesh(alongX(new T.CylinderGeometry(1.8, 1.8, 0.35, 40)), dk, 'speicher'), x, 3.2, z));
      for (const x of [-71, -63]) span(x - 0.4, x + 0.4, 0.1, 1.6, z - 1.2, z + 1.2, con, 'speicher', world);
    }
    // Fernwärmestation im Mehrzweckgebäude: Umwälzpumpen, Sammler, Druckhaltung, Nachspeisung und Wasseraufbereitung
    {
      const rdM = M.cab(); rdM.color.set(0xa33b2a); const blM = M.cab(); blM.color.set(0x3b5f9a);
      const pm2 = M.paint(); pm2.color.set(0x3d6fa8); const mot = M.paint(); mot.color.set(0x5b6570);
      for (const z of [-6, -2, 2, 6]) {
        span(-85.2, -82.8, 0.1, 0.5, z - 1, z + 1, con, 'speicher', world);                                                           // Sockel
        world.add(at(mesh(new T.CylinderGeometry(0.75, 0.75, 1.3, 24), pm2, 'speicher'), -84, 1.15, z));                              // Pumpe
        world.add(at(mesh(new T.CylinderGeometry(0.55, 0.55, 1.5, 24), mot, 'speicher'), -84, 2.6, z));                               // Motor
        tube([[-84, 1.15, z], [-81, 1.15, z]], 0.32, lagging, 'speicher', 10); tube([[-84, 1.15, z], [-87, 1.15, z]], 0.32, lagging, 'speicher', 10);
      }
      tube([[-81, 1.15, -7.5], [-81, 1.15, 7.5]], 0.5, rdM, 'speicher', 12);   // Vorlaufsammler
      tube([[-87, 1.15, -7.5], [-87, 1.15, 7.5]], 0.5, blM, 'speicher', 12);    // Rücklaufsammler
      for (const z of [-5.5, 5.5]) tube([[-73.7, 3.2, z], [-78, 3.2, z], [-78, 1.15, z], [-81, 1.15, z]], 0.4, rdM, 'speicher', 10);
      // Bühne im Obergeschoss mit zwei liegenden Druckhaltebehältern
      span(-92, -76, 9.6, 10, -10.6, 10.6, con, 'speicher', world);
      for (const x of [-77.5, -90.5]) for (const z of [-10, 10]) span(x - 0.25, x + 0.25, 0.1, 9.6, z - 0.25, z + 0.25, dk, 'speicher', world);
      rail(-76.2, -10.4, -76.2, 10.4, 10);
      const dh = M.cab(); dh.color.set(0xd9dcdf);
      for (const x of [-88.5, -84]) { world.add(at(mesh(new T.CylinderGeometry(1.4, 1.4, 14, 32).rotateX(Math.PI / 2), dh, 'speicher'), x, 11.8, 0));
        for (const z of [-7, 7]) world.add(at(mesh(new T.SphereGeometry(1.4, 24, 12, 0, TAU, 0, Math.PI / 2).rotateX(z > 0 ? Math.PI / 2 : -Math.PI / 2), dh, 'speicher'), x, 11.8, z)); }
      // Wasseraufbereitung: Filter und Enthärter für das Nachspeisewasser
      for (const [x, z] of [[-56.5, 2], [-56.5, 5], [-56.5, 8]]) { world.add(at(mesh(new T.CylinderGeometry(0.9, 0.9, 3.6, 24), dh, 'speicher'), x, 2.0, z)); world.add(at(mesh(new T.SphereGeometry(0.9, 24, 8, 0, TAU, 0, Math.PI / 2), dh, 'speicher'), x, 3.8, z)); }
    }
    // Speicher: 57 m hoch, 30 m Durchmesser, druckloser Schichtspeicher
    const tm = M.paint(); tm.color.set(0x9fa7ad);
    world.add(at(mesh(new T.CylinderGeometry(15, 15, 57, 72), tm, 'speicher'), TX, 28.6, TZ));
    world.add(at(mesh(new T.SphereGeometry(15, 72, 12, 0, TAU, 0, 0.32), tm, 'speicher'), TX, 57.1 - 15 * Math.cos(0.32), TZ));
    for (let k = 1; k < 6; k++) world.add(at(mesh(new T.CylinderGeometry(15.08, 15.08, 0.3, 72, 1, true), dk, 'speicher'), TX, k * 9.5, TZ));
    const red = M.cab(); red.color.set(0xa33b2a); const bl = M.cab(); bl.color.set(0x3b5f9a);
    tube([[-61, 1.6, FW.z0 - 0.2], [-61, 1.6, -13], [-61, 4.6, -13], [-61, 4.6, -24], [-61, 1.6, -24], [-61, 1.6, -25.6]], 0.55, red, 'speicher', 10);
    tube([[-67, 1.6, FW.z0 - 0.2], [-67, 1.6, -13], [-67, 4.6, -13], [-67, 4.6, -24], [-67, 1.6, -24], [-67, 1.6, -25.6]], 0.55, bl, 'speicher', 10);
    for (const x of [-61, -67]) world.add(at(mesh(new T.CylinderGeometry(0.7, 0.7, 0.3, 20).rotateX(Math.PI / 2), dk, 'speicher'), x, 1.6, FW.z0 - 0.15));
    // Rohrbrücke (schwarzes Fachwerk) mit Fernwärmeleitungen nach Osten zur Stadt
    for (let x = -58; x <= -26; x += 6.4) for (const z of [27, 30.1]) { span(x - 0.2, x + 0.2, 0.1, 6, z, z + 0.4, dk, 'speicher', world); }
    span(-58.2, -25.8, 6, 6.4, 27, 30.5, dk, 'speicher', world);
    for (let x = -58; x < -27; x += 6.4) cylAB([x, 0.3, 27.2], [x + 6.4, 5.9, 27.2], 0.08, 0.08, dk, 'speicher', 4);
    for (const z of [15, 20, 25]) { span(-58, -54, 6, 6.35, z - 0.2, z + 0.2, dk, 'speicher', world); for (const x of [-57.8, -54.2]) span(x - 0.15, x + 0.15, 0.1, 6, z - 0.15, z + 0.15, dk, 'speicher', world); } // Rohrböcke
    // Vor- und Rücklauf: senkrecht aus dem Gebäude, gerade nach Süden, auf der Brücke nach Osten, am Ende senkrecht in den Boden
    tube([[-57, 1.6, FW.z1 + 0.2], [-57, 1.6, 12.2], [-57, 7.3, 12.2], [-57, 7.3, 29.4], [-24, 7.3, 29.4], [-24, 0.1, 29.4]], 0.45, lagging, 'speicher', 10);
    tube([[-55, 1.6, FW.z1 + 0.2], [-55, 1.6, 12.2], [-55, 7.3, 12.2], [-55, 7.3, 28.1], [-24, 7.3, 28.1], [-24, 0.1, 28.1]], 0.45, lagging, 'speicher', 10);
  }
  /* ---------- Abhitzekessel (liegend, Dreidruck, Benson): Übergangsstück, Gehäuse, Rohrbündel, Trommeln ---------- */
  const KX0 = 25, KX1 = 48, KY0 = 1, KY1 = 33, KZ = 10, STX = 59, STZ = -3, DK = KX0 - 19;
  const KS = { hd: 21 + DK, zh: 23.4 + DK, zk: 25.8 + DK, mt: 31 + DK, nt: 36.4 + DK }, FX = 0.6; // FX: Fallrohre laufen neben den Kesselstützen.  Lage auf dem Kesseldach: Sammler Frischdampf, heiße und kalte Zwischenüberhitzung, Trommeln MD und ND
  {
    const g = new T.BoxGeometry(1, 1, 1, 1, 1, 1), pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const sx = Math.sign(pa.getX(i)), sy = Math.sign(pa.getY(i)), sz = Math.sign(pa.getZ(i));
      if (sx < 0) pa.setXYZ(i, 12, SY + sy * 2.85, sz * 2.85); else pa.setXYZ(i, 22, 9 + sy * 8, sz * 7);
    }
    g.computeVertexNormals(); world.add(mesh(g, lagging, 'kessel'));
    // zweites Übergangsstück im hohen Teil: auf volle Kesselhöhe aufweiten
    const g3 = new T.BoxGeometry(1, 1, 1, 1, 1, 1), pb = g3.attributes.position;
    for (let i = 0; i < pb.count; i++) { const sx = Math.sign(pb.getX(i)), sy = Math.sign(pb.getY(i)), sz = Math.sign(pb.getZ(i)); if (sx < 0) pb.setXYZ(i, 22, 9 + sy * 8, sz * 7); else pb.setXYZ(i, KX0, (KY0 + KY1) / 2 + sy * (KY1 - KY0) / 2, sz * KZ); }
    g3.computeVertexNormals(); world.add(mesh(g3, lagging, 'kessel'));
    const kg = M.shell(0xb3b8be);
    const kb = at(mesh(new T.BoxGeometry(KX1 - KX0, KY1 - KY0, 2 * KZ), kg, 'kessel', { shell: true }), (KX0 + KX1) / 2, (KY0 + KY1) / 2, 0); world.add(kb);
    span(KX0 - 1, KX1 + 7, 0.1, KY0, -KZ - 1, KZ + 1, con, 'kessel', world);
    for (let x = KX0; x <= KX1 + 0.01; x += (KX1 - KX0) / 4) for (const s of [-1, 1]) span(x - 0.35, x + 0.35, KY0, KY1 + 0.4, s > 0 ? KZ : -KZ - 0.5, s > 0 ? KZ + 0.5 : -KZ, dk, 'kessel', world);
    span(KX0 - 0.35, KX1 + 0.35, KY1, KY1 + 0.4, -KZ - 0.5, KZ + 0.5, dk, 'kessel', world);
    // Rohrbündel: vorn Überhitzer/Zwischenüberhitzer (heiß), hinten Vorwärmer (kühl)
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 8; const g2 = cv.getContext('2d');
    for (let x = 0; x < 128; x += 4) { const gr = g2.createLinearGradient(x, 0, x + 4, 0); gr.addColorStop(0, '#333'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(1, '#333'); g2.fillStyle = gr; g2.fillRect(x, 0, 4, 8); }
    const tt = new T.CanvasTexture(cv); tt.wrapS = T.RepeatWrapping; tt.repeat.set(10, 1);
    [[21, 0xd2402a], [23.4, 0xd2402a], [25.8, 0xe8742a], [28.4, 0xe8a12a], [31, 0xd6c43a], [33.6, 0x6fae5a], [36.4, 0x4f8fc0], [39.4, 0x3f6fb0]].forEach(([x0, col]) => { const x = x0 + DK;
      const m = new T.MeshStandardMaterial({ color: col, map: tt, roughness: 0.55, metalness: 0.5 }); m.userData.keepColor = true;
      world.add(at(mesh(new T.BoxGeometry(1.4, KY1 - KY0 - 2.4, 2 * KZ - 0.8), m, 'kessel'), x, (KY0 + KY1) / 2, 0));
      world.add(at(mesh(new T.CylinderGeometry(0.3, 0.3, 2 * KZ - 0.8, 16).rotateX(Math.PI / 2), dk, 'kessel'), x, KY1 - 0.9, 0));
      world.add(at(mesh(new T.CylinderGeometry(0.3, 0.3, 2 * KZ - 0.8, 16).rotateX(Math.PI / 2), dk, 'kessel'), x, KY0 + 0.9, 0));
    });
    /* Auf dem Kesseldach: Sammler der Überhitzer, Benson-Abscheider (Hochdruck), Trommeln für Mittel- und Niederdruck.
       Kurze Steigrohre verbinden die Rohrbündel im Kessel mit Sammlern und Trommeln, Fallrohre führen außen am Gehäuse wieder nach unten. */
    const yD = KY1 + 0.4, stub = (x, z, y1, r = 0.13) => rohr([[x, KY1 - 0.9, z], [x, y1, z]], r, 'kessel', 0x868d95, 8);
    for (const [x, y, r] of [[KS.hd, 35.2, 0.42], [KS.zh, 35.2, 0.46], [KS.zk, 35.4, 0.42]]) {
      world.add(at(mesh(new T.CylinderGeometry(r, r, 15, 24).rotateX(Math.PI / 2), mantelM('kessel', 0x8f969e), 'kessel'), x, y, 0));                             // Sammler quer über dem Kessel
      for (const z of [-7.6, 7.6]) flansch(x, y, z, 'z', r + 0.08, 'kessel', 0.2);
      for (let z = -6.6; z < 7; z += 2.2) stub(x, z, y - r + 0.05);
      for (const z of [-5.5, 5.5]) span(x - 0.12, x + 0.12, yD, y - r, z - 0.12, z + 0.12, dk, 'kessel', world);
    }
    // Abscheider: stehender Behälter über dem Hochdruckverdampfer, Dampf geht oben zum Überhitzer, Restwasser unten zurück
    world.add(at(mesh(new T.CylinderGeometry(0.75, 0.75, 4.6, 28), mantelM('kessel', 0x8f969e), 'kessel'), 34.4, 36.9, -5)); flansch(34.4, 39.2, -5, 'y', 0.8, 'kessel', 0.14); flansch(34.4, 34.6, -5, 'y', 0.8, 'kessel', 0.14);
    for (const s of [-1, 1]) span(34.4 + s * 0.62 - 0.09, 34.4 + s * 0.62 + 0.09, yD, 34.6, -5.1, -4.9, dk, 'kessel', world);
    rohr([[34.4, 39.2, -5], [34.4, 40.2, -5], [28.2, 40.2, -5], [28.2, 32.1, -5]], 0.2, 'kessel', 0x868d95, 10);
    for (const z of [-2.6, -0.4]) rohr([[34.4, KY1 - 0.9, z], [34.4, 36.4, z], [34.4, 36.4, -4.3]].map((q, i) => i ? [q[0], q[1] + (z < -1 ? 0 : 1.2), q[2]] : q), 0.18, 'kessel', 0x868d95, 10);
    for (const [x, r] of [[KS.mt, 1.0], [KS.nt, 1.2]]) { const yc = KY1 + 1.3 + r;
      world.add(at(mesh(new T.CylinderGeometry(r, r, 12, 32).rotateX(Math.PI / 2), lagging, 'kessel'), x, yc, 0));
      for (const s of [-1, 1]) world.add(at(mesh(new T.SphereGeometry(r, 28, 10, 0, TAU, 0, Math.PI / 2).rotateX(s * Math.PI / 2).scale(1, 1, 0.5), lagging, 'kessel'), x, yc, s * 6)); // gewölbte Böden
      for (const z of [-4, 4]) span(x - 0.6, x + 0.6, yD, yc - r + 0.12, z - 0.25, z + 0.25, dk, 'kessel', world);
      for (const z of [-5.2, -2.6, 0, 2.6, 5.2]) stub(x, z, yc - r + 0.15, 0.16);                                                                                      // Steigrohre aus dem Verdampfer
      for (const s of [-1, 1]) rohr([[x + FX, yc - 0.2, s * 6.3], [x + FX, yc - 0.2, s * 11.1], [x + FX, KY0 + 0.9, s * 11.1], [x + FX, KY0 + 0.9, s * 9.6]], 0.24, 'kessel', 0x868d95, 12);  // Fallrohre außen am Kessel
    }
    // Mitteldruckdampf mischt sich in die kalte Zwischenüberhitzung
    rohr([[KS.mt, 36.2, 2], [KS.mt, 38.2, 2], [KS.zk, 38.2, 2], [KS.zk, 35.7, 2]], 0.22, 'kessel', 0x868d95, 10);
    // Austrittshaube: Kesselquerschnitt verjüngt sich auf den Abgaskanal, der waagerecht seitlich in den Schornstein mündet
    const g4 = new T.BoxGeometry(1, 1, 1, 1, 1, 1), pc = g4.attributes.position;
    for (let i = 0; i < pc.count; i++) { const sx = Math.sign(pc.getX(i)), sy = Math.sign(pc.getY(i)), sz = Math.sign(pc.getZ(i)); if (sx < 0) pc.setXYZ(i, KX1, (KY0 + KY1) / 2 + sy * (KY1 - KY0) / 2, sz * KZ); else pc.setXYZ(i, 52.5, 23 + sy * 5, STZ + sz * 4); }
    g4.computeVertexNormals(); world.add(mesh(g4, lagging, 'kessel'));
    span(52.5, STX - 3.6, 18, 28, STZ - 4, STZ + 4, lagging, 'kessel', world); // Abgaskanal
    for (const x of [52.5, 54.6]) span(x - 0.18, x + 0.18, 17.8, 28.2, STZ - 4.2, STZ + 4.2, dk, 'kessel', world); // Flansche, Kompensator
  }
  /* ---------- „Stadtfenster“: 58 m hoher Turm am Ostende (Schnitt kadawittfeldarchitektur), 38 m breit.
     Westteil gläsern um den Stahlschornstein (Ø 8,4 m), Besucherebene auf 45 m; Ostteil geschlossen mit Treppen, Aufzug, Technikräumen.
     Unten umschließt ein Kasten den Abgaseintritt in den Schornstein. ---------- */
  const GX0 = 50, GX1 = 68, GZ0 = -18.4, GZ1 = 19, GC = 18.4, GH = 58;
  {
    const dkT = M.dark();
    const sm = M.steel(); sm.color.set(0xc4c9cf); sm.roughness = 0.34;
    world.add(at(mesh(new T.CylinderGeometry(4.2, 4.2, 61, 56), sm, 'kamin'), STX, 30.6, STZ));
    world.add(at(mesh(new T.CylinderGeometry(5.4, 5.6, 1.2, 48), con, 'kamin'), STX, 0.6, STZ)); // Fundament
    for (const y of [26.2, 33, 41.5]) world.add(at(mesh(new T.CylinderGeometry(6, 6, 0.25, 56), dkT, 'kamin'), STX, y, STZ));
    world.add(at(mesh(new T.CylinderGeometry(6.2, 6.2, 0.35, 56), dkT, 'kamin'), STX, 61.2, STZ)); // Plattform oben
    world.add(at(mesh(new T.CylinderGeometry(6.2, 6.2, 1.1, 56, 1, true), new T.MeshStandardMaterial({ color: 0x9aa2ab, metalness: 0.6, roughness: 0.4, transparent: true, opacity: 0.55, side: T.DoubleSide }), 'kamin'), STX, 61.9, STZ));
    world.add(at(mesh(new T.CylinderGeometry(4.22, 4.22, 1.0, 56, 1, true), dkT, 'kamin'), STX, 61.1, STZ));
    // Decken mit Loch für den Schornstein: Besucherebene auf 45 m, Dach auf 58 m
    const slab = (y, tk, mat) => {
      const sh = new T.Shape(); sh.moveTo(GX0, -GZ0); sh.lineTo(GX1, -GZ0); sh.lineTo(GX1, -GC); sh.lineTo(GX0, -GC); sh.lineTo(GX0, -GZ0);
      const ho = new T.Path(); ho.absarc(STX, -STZ, 4.3, 0, TAU, true); sh.holes.push(ho);
      const g = new T.ExtrudeGeometry(sh, { depth: tk, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2);
      return at(mesh(g, mat, 'kamin'), 0, y, 0);
    };
    world.add(slab(44.7, 0.4, con)); world.add(slab(GH - 0.5, 0.6, dkT));
    for (const x of [GX0 + 0.5, GX1 - 0.5]) rail(x, GZ0 + 0.4, x, GC - 0.4, 45.1, 'kamin');
    // Stahlstützen der Glasfassaden (Ost ganz, West über dem Kesselhaus)
    for (let z = GZ0; z <= GC + 0.01; z += (GC - GZ0) / 10) { span(GX1 - 0.5, GX1, 0.1, GH, z - 0.18, z + 0.18, dkT, 'kamin', world); span(GX0, GX0 + 0.5, KH.h, GH, z - 0.18, z + 0.18, dkT, 'kamin', world); }
    // geschlossene Seiten: Nordwand, Südteil mit Treppen, Aufzug und Technikräumen; Vorbau unten an der Ostseite
    shellBox(GX0, GX1, GH, -19, GZ0, 'kamin', { base: '#cfd3d8', slot: false });
    // Südseite: dünne geschlossene Wand, so dick wie die Nordwand
    shellBox(GX0, GX1, GH, GC, GZ1, 'kamin', { base: '#cfd3d8', slot: false });
    shellBox(GX1, GX1 + 5.5, 32, -11.5, 9.5, 'kamin', { base: '#cfd3d8', slot: false });
    const gl = new T.MeshPhysicalMaterial({ color: 0x8fb6d0, roughness: 0.05, metalness: 0.35, transparent: true, opacity: 0.34, depthWrite: false, side: T.DoubleSide });
    const gt = at(new T.Mesh(new T.BoxGeometry(GX1 - GX0 - 0.06, GH - 0.7, GC - GZ0 - 0.06), gl), (GX0 + GX1) / 2, (GH - 0.7) / 2 + 0.15, (GZ0 + GC) / 2); // knapp innerhalb von Dach, Wänden und Anbau, damit nichts flackert gt.userData.noShadow = true; gt.renderOrder = 5; world.add(gt);
    const v = [], Ln = (a, b) => v.push(...a, ...b);
    for (let z = GZ0; z <= GC + 0.01; z += (GC - GZ0) / 20) { Ln([GX1 + 0.02, 0.1, z], [GX1 + 0.02, GH + 0.1, z]); Ln([GX0 - 0.02, KH.h, z], [GX0 - 0.02, GH + 0.1, z]); }
    for (let y = 0.1; y <= GH + 0.2; y += 3.9) { Ln([GX1 + 0.02, y, GZ0], [GX1 + 0.02, y, GC]); if (y > KH.h) Ln([GX0 - 0.02, y, GZ0], [GX0 - 0.02, y, GC]); }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    NIGHT.lines = new T.LineBasicMaterial({ color: 0x2a2f36, transparent: true, opacity: 0.85 }); NIGHT.glass = gl;
    world.add(new T.LineSegments(lg, NIGHT.lines));
    // Innen grünes Licht: Leuchtvolumen hinter dem Glas, nur nachts
    NIGHT.tower = new T.MeshBasicMaterial({ color: 0x14ff66, toneMapped: false, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.BackSide });
    const tl = at(new T.Mesh(new T.BoxGeometry(GX1 - GX0 - 0.6, GH - 0.6, GC - GZ0 - 0.6), NIGHT.tower), (GX0 + GX1) / 2, GH / 2 + 0.1, (GZ0 + GC) / 2); tl.visible = false; tl.renderOrder = 6; tl.userData.noShadow = true; world.add(tl); NIGHT.towerMesh = tl;
  }
  /* ---------- Blocktransformator, Eigenbedarfstransformator und gekapselte Ableitung ---------- */
  const BUS = [[1.35, -17.8], [0, -16], [-1.35, -14.2]].map(([z, x]) => [[-21.3, 11.4, z], [-21.3, 13.4, z], [x, 13.4, z], [x, 13.4, 30.7], [x, 4.6, 30.7], [x, 4.6, 33.05]]);
  {
    const tm = dk.clone(); tm.color.set(0x5d6268);
    const DZ = 16; const trafo = (x, w, h, dpt, nb, tp = 'trafo') => {
      span(x - w / 2 - 2, x + w / 2 + 2, 0.1, 0.6, 15.5 + DZ, 16.5 + DZ + dpt + 2, con, tp, world); // Ölauffangwanne
      span(x - w / 2, x + w / 2, 0.6, h, 17 + DZ, 17 + DZ + dpt, tm, tp, world, 0.1);
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) span(s < 0 ? x - w / 2 - 1.5 : x + w / 2, s < 0 ? x - w / 2 : x + w / 2 + 1.5, 1, h - 0.4, 17.3 + DZ + k * dpt / 6.5, 17.4 + DZ + k * dpt / 6.5, tm, tp, world); // Radiatoren
      world.add(at(mesh(alongX(new T.CylinderGeometry(0.55, 0.55, w * 0.6, 24)), tm, tp), x, h + 1.2, 17 + DZ + dpt - 0.8)); // Ausdehnungsgefäß
      for (const s of [-1, 1]) span(x + s * w * 0.2 - 0.1, x + s * w * 0.2 + 0.1, h, h + 0.7, 17 + DZ + dpt - 0.9, 17 + DZ + dpt - 0.7, tm, tp, world);
      const por = new T.MeshStandardMaterial({ color: 0x8a4a36, roughness: 0.3 });
      for (let k = 0; k < nb; k++) world.add(at(mesh(new T.CylinderGeometry(0.16, 0.32, 4, 16), por, tp), x - (nb - 1) + k * 2, h + 2, 18.3 + DZ));
    };
    trafo(-16, 6, 6, 4, 3); trafo(-3, 3, 3.8, 2.5, 0, 'eigen');
    // Generatorableitung wie auf den Hallenfotos: drei dicke, cremefarbene Mantelrohre, eins je Phase, aus dem Klemmenkasten oben auf dem Generator
    const bus = M.cab(); bus.color.set(0xcfc8ad); bus.roughness = 0.5; bus.userData.keepColor = true;
    const bt = M.cab(); bt.color.set(0xc4bda3);
    span(-22.4, -20.2, 10.4, 11.5, -2.05, 2.05, bt, 'trafo', world, 0.08);
    for (const b of BUS) {
      world.add(mesh(rohrGeo(b, 0.5, 24), bus, 'trafo'));
      flansch(b[0][0], 11.6, b[0][2], 'y', 0.62, 'trafo', 0.2, bus); flansch(b[1][0] + 1.9, 13.4, b[1][2], 'x', 0.57, 'trafo', 0.14, bus);
      for (const z of [6, 10, 14, 19, 27]) flansch(b[2][0], 13.4, z, 'z', 0.57, 'trafo', 0.14, bus);
      flansch(b[2][0], 8.6, 30.7, 'y', 0.57, 'trafo', 0.14, bus); flansch(b[2][0], 4.6, 32.85, 'z', 0.66, 'trafo', 0.24);
    }
    const ab = BUS[2][2][0]; // Abzweig zum Eigenbedarfstransformator
    world.add(mesh(rohrGeo([[ab, 13.4, 24], [-3, 13.4, 24], [-3, 13.4, 31], [-3, 2.8, 31], [-3, 2.8, 33.1]], 0.26, 14), bus, 'eigen')); flansch(ab + 0.62, 13.4, 24, 'x', 0.34, 'eigen', 0.14, bus); flansch(-3, 2.8, 32.9, 'z', 0.38, 'eigen', 0.2);
    for (const z of [21, 28.6]) { for (const x of [-19.6, -12.4]) span(x - 0.18, x + 0.18, 0.1, 12.5, z - 0.18, z + 0.18, dk, 'trafo', world); span(-19.8, -12.2, 12.5, 12.85, z - 0.2, z + 0.2, dk, 'trafo', world); } // Portale im Freien
    span(-3.15, -2.85, 0.1, 13.1, 23.85, 24.15, dk, 'trafo', world);
  }
  /* ---------- Netzanschluss: Portal und Leiterseile ---------- */
  let wireMid;
  {
    for (const x of [-20, -12]) world.add(at(mesh(new T.CylinderGeometry(0.22, 0.32, 16, 12), steel, 'netz'), x, 8.1, 52));
    span(-20.3, -11.7, 15.6, 16.3, 51.7, 52.3, steel, 'netz', world);
    const w = dk.clone(); w.color.set(0x222428);
    for (const [i, x] of [-18, -16, -14].entries()) {
      ctube([[x, 10, 34.3], [x, 12.6, 43], [x, 15.5, 52]], 0.04, w, 'netz', 5);
      ctube([[x, 15.5, 52], [x * 0.6 - 6, 17, 112], [x * 0.3 - 10, 24, 222]], 0.05, w, 'netz', 5);
      if (i === 1) wireMid = [[x, 10, 34.3], [x, 12.6, 43], [x, 15.5, 52], [x * 0.6 - 6, 17, 106], [x * 0.3 - 10, 24, 216]];
    }
  }
  const GL = [[12.3, 1.4, -38], [12.3, 1.4, -36.2], [12.3, 13.4, -36.2], [12.3, 13.4, -10.5], [0.35, 13.4, -10.5], [0.35, SY, -10.5], [0.35, SY, -5]];
  /* ---------- Gasversorgung auf der Rückseite: Gasdruckregel- und Vorwärmstation, Leitung über eine Fachwerk-Rohrbrücke in die Halle ---------- */
  {
    const gm = M.cab(); gm.color.set(0xc3c8ce); const rf = M.cab(); rf.color.set(0x9aa0a7);
    for (const [x0, x1] of [[-2, 6], [7, 14]]) { span(x0, x1, 0.1, 4.2, -47, -38, gm, 'gas', world, 0.05); span(x0 - 0.2, x1 + 0.2, 4.2, 4.45, -47.2, -37.8, rf, 'gas', world); }
    for (const x of [0, 2.5, 9, 11.5]) world.add(at(mesh(new T.CylinderGeometry(0.25, 0.25, 1.4, 12), steel, 'gas'), x, 5.1, -42.5)); // Ausbläser
    for (const z of [-44.5, -40.5]) world.add(at(mesh(alongX(new T.CylinderGeometry(0.9, 0.9, 6, 20)), steel, 'gas'), -6, 1.2, z)); // Filterabscheider
    // Rohrbrücke: schwarzes Fachwerk über den Sockelbau bis an die Hallenwand
    const dkG = M.dark(); dkG.color.set(0x1c1e22);
    for (let z = -37; z <= -17.5; z += 3.9) for (const x of [10.8, 13.2]) span(x - 0.2, x + 0.2, z < -26 ? 0.1 : 12, 13, z - 0.2, z + 0.2, dkG, 'gas', world);
    for (const x of [10.8, 13.2]) { span(x - 0.2, x + 0.2, 12.6, 13, -37.2, -17.3, dkG, 'gas', world); span(x - 0.2, x + 0.2, 10.6, 10.9, -37.2, -17.3, dkG, 'gas', world); }
    for (let z = -37; z < -18; z += 3.9) for (const x of [10.8, 13.2]) cylAB([x, 10.75, z], [x, 12.8, z + 3.9], 0.07, 0.07, dkG, 'gas', 4);
    span(10.6, 13.4, 12.95, 13.1, -37.2, -17.3, dkG, 'gas', world);
    for (const x of [10.8, 13.2]) cylAB([x, 0.3, -37], [x, 10.75, -33.1], 0.07, 0.07, dkG, 'gas', 4);
    // Gasleitung: aus der Station über die Rohrbrücke und durch die Hallenwand, in der Halle rechtwinklig zum Regelventil und seitlich in den Verteiler der drei Brennerringe
    world.add(mesh(rohrGeo(GL, 0.2, 14), gasM, 'gas'));
    flansch(12.3, 1.4, -37.9, 'z', 0.32, 'gas', 0.16); flansch(12.3, 13.4, -17.2, 'z', 0.32, 'gas', 0.3);
    for (const z of [-9.4, -7.4]) flansch(GL[5][0], SY, z, 'z', 0.34, 'gas', 0.14);
    world.add(at(mesh(new T.SphereGeometry(0.42, 20, 14), steel, 'gas'), GL[5][0], SY, -8.4)); world.add(at(mesh(new T.CylinderGeometry(0.13, 0.2, 1.1, 14), steel, 'gas'), GL[5][0], SY + 0.8, -8.4)); world.add(at(mesh(new T.CylinderGeometry(0.34, 0.34, 0.3, 20), blue, 'gas'), GL[5][0], SY + 1.45, -8.4)); // Regelventil
    world.add(at(mesh(alongX(new T.CylinderGeometry(0.18, 0.18, 1.3, 16)), gasM, 'gas'), GL[5][0], SY, -5.0));                                                              // Verteiler
    for (const x of [0.05, 0.35, 0.65]) world.add(at(mesh(new T.CylinderGeometry(0.08, 0.08, 0.8, 12).rotateX(Math.PI / 2), gasM, 'gas'), x, SY, -4.55));                    // je ein Anschluss pro Ring
    world.add(mesh(rohrGeo([[4, 1.2, -46.9], [4, 1.2, -53], [4, -1.2, -53]], 0.24, 14), gasM, 'gas')); flansch(4, 1.2, -47.1, 'z', 0.36, 'gas', 0.16); span(3.2, 4.8, 0.08, 0.2, -53.8, -52.2, con, 'gas', world); // Fernleitung kommt unterirdisch an
  }
  /* ---------- Frischdampf, heiße Zwischenüberhitzung, ND-Dampf: verkleidete Leitungen vom Kessel zur Dampfturbine ---------- */
  /* Von den Sammlern auf dem Kesseldach vorn am Kessel hinunter, durch den Zwischenbau und auf der Rohrtrasse unter der Galerie an der Südwand
     entlang bis zur Dampfturbine (wie auf den Hallenfotos). Jede Leitung hat eine eigene Ebene, deshalb kreuzt sich nichts. */
  const steig = { hd: [23.0, 11.4], zh: [23.0, 12.9], zk: [24.3, 11.4], nd: [24.3, 12.9] }, jog = [17.6, 19.4];
  const DL = {
    hd: [[KS.hd, 35.3, 3.3], [KS.hd, 37.2, 3.3], [KS.hd, 37.2, 11.4], [23.0, 37.2, 11.4], [23.0, SY, 11.4], [jog[0], SY, 11.4], [jog[0], SY, RZ[0]], [DX.hd, SY, RZ[0]], [DX.hd, SY, 3.2]],
    zh: [[KS.zh, 35.3, 3.3], [KS.zh, 37.2, 3.3], [KS.zh, 37.2, 12.9], [23.0, 37.2, 12.9], [23.0, SY, 12.9], [jog[1], SY, 12.9], [jog[1], SY, RZ[1]], [DX.zh, SY, RZ[1]], [DX.zh, SY, 3.2]],
    zk: [[DX.zk, DY, 1.0], [DX.zk, DY, RZ[0]], [jog[0], DY, RZ[0]], [jog[0], DY, 11.4], [24.3, DY, 11.4], [24.3, 35.4, 11.4], [KS.zk, 35.4, 11.4], [KS.zk, 35.4, 7.4]],
    nd: [[KS.nt, 36.7, 4.5], [KS.nt, 38.6, 4.5], [KS.nt, 38.6, 12.9], [KS.nt, 35.4, 12.9], [24.3, 35.4, 12.9], [24.3, DY, 12.9], [jog[1], DY, 12.9], [jog[1], DY, RZ[1]], [DX.ue, DY, RZ[1]], [DX.ue, DY, UZ]],
  };
  const DR = { hd: 0.42, zh: 0.55, zk: 0.48, nd: 0.46 };
  for (const k in DL) rohr(DL[k], DR[k], 'kessel');
  flansch(DX.zk, DY, 1.75, 'z', 0.66, 'kessel', 0.2); flansch(DX.ue, DY, UZ + 1.0, 'z', 0.64, 'kessel', 0.2);
  for (const x of [8, -12, -20.5]) for (const [k, t, y, z, d] of [['hd', 'HD-Dampf', SY, RZ[0], -1], ['zk', 'ZÜ kalt', DY, RZ[0], 1]]) schild(t, [x, y, z], [d, 0, 0], [0, 0.35, 0.94], DR[k], 'kessel');
  for (const x of [5, -15, -23.5]) for (const [k, t, y, z] of [['zh', 'ZÜ heiß', SY, RZ[1]], ['nd', 'ND-Dampf', DY, RZ[1]]]) schild(t, [x, y, z], [-1, 0, 0], [0, 0.35, 0.94], DR[k], 'kessel');
  {
    // Trasse: Stützen an der Wand, Kragarme, Hänger und darüber die Galerie mit Gitterrost und gelbem Geländer
    const sf = M.cab(); sf.color.set(0xb4bac1); sf.metalness = 0.45; sf.roughness = 0.5;
    const X0 = -31.6, X1 = 13.6, yG = 9.7, xs = []; for (let x = X0 + 0.4; x < X1; x += 6.3) xs.push(x);
    const inst = (geo, mat, list) => { const im = new T.InstancedMesh(geo, mat, list.length), m4 = new T.Matrix4(); list.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(...p))); world.add(reg(im, 'halle')); };
    inst(new T.BoxGeometry(0.3, yG, 0.3), sf, xs.map((x) => [x, 0.1 + yG / 2, 16.55]));
    inst(new T.BoxGeometry(0.24, 0.22, 2.9), sf, xs.map((x) => [x, DY - 0.62, 15.05])); inst(new T.BoxGeometry(0.24, 0.22, 2.9), sf, xs.map((x) => [x, yG - 0.12, 15.05]));
    inst(new T.CylinderGeometry(0.035, 0.035, yG - 0.2 - DY + 0.5, 6), dk, xs.flatMap((x) => [13.72, 14.95, 16.3].map((z) => [x, (yG - 0.2 + DY - 0.5) / 2, z])));
    span(X0, X1, yG, yG + 0.08, 13.6, 16.5, dk, 'halle', world);
    for (const h of [0.55, 1.1]) { const b = new T.Mesh(new T.BoxGeometry(X1 - X0, 0.05, 0.05), ym); b.position.set((X0 + X1) / 2, yG + 0.08 + h, 13.65); world.add(b); }
    const np = Math.round((X1 - X0) / 1.6), po = new T.InstancedMesh(new T.BoxGeometry(0.05, 1.1, 0.05), ym, np + 1), m4 = new T.Matrix4(); for (let k = 0; k <= np; k++) po.setMatrixAt(k, m4.makeTranslation(X0 + (X1 - X0) * k / np, yG + 0.63, 13.65)); world.add(po);
    // Führungen der Steigleitungen am Kesselgerüst
    for (const y of [13, 20, 27, 33]) { for (const z of [10.55, 13.55]) span(22.3, 25.2, y, y + 0.22, z - 0.1, z + 0.1, dk, 'kessel', world); for (const x of [22.35, 25.1]) span(x - 0.1, x + 0.1, y, y + 0.22, 10.45, 13.65, dk, 'kessel', world); }
  }
  /* Speisewasser: zwei Pumpen im schwarzen Anbau hinter dem Kessel, Saugseite aus dem Niederdruckteil, Druckseite in den Hochdruck-Vorwärmer */
  const SW = [[KS.nt + FX, 1.9, -11.1], [KS.nt + FX, 1.9, -15.3], [28.4, 1.9, -15.3]], SD = [[28.4, 2.6, -17.2], [28.4, 5.4, -17.2], [39.4, 5.4, -17.2], [39.4, 5.4, -10]];
  {
    const pb = M.paint(); pb.color.set(0x2f5f8f);
    rohr(SW, 0.3, 'kessel', WB); rohr(SD, 0.24, 'kessel', WB); rohr([[35.4, 2.6, -17.2], [35.4, 5.4, -17.2]], 0.22, 'kessel', WB);
    for (const x of [28.4, 35.4]) {
      span(x - 1.2, x + 4.6, 0.1, 0.8, -18.3, -16.1, con, 'kessel', world);
      world.add(at(mesh(alongX(new T.CylinderGeometry(0.75, 0.75, 1.8, 28)), pb, 'kessel'), x, 1.9, -17.2)); for (const d of [-0.95, 0.95]) flansch(x + d, 1.9, -17.2, 'x', 0.82, 'kessel', 0.14);
      world.add(at(mesh(alongX(new T.CylinderGeometry(0.16, 0.16, 0.7, 12)), steel, 'kessel'), x + 1.3, 1.9, -17.2));
      span(x + 1.6, x + 4.3, 0.8, 3.0, -18.1, -16.3, pb, 'kessel', world, 0.12);
      rohr([[x, 1.9, -15.3], [x, 1.9, -16.6]], 0.26, 'kessel', WB);
    }
  }

  // Farben der Rohrkennzeichnung nach DIN 2403: Wasser grün, Dampf rot, Luft grau, brennbare Gase gelb
  const WA = ['#2c7a3f', '#fff'], LU = ['#7d858c', '#fff'], GA = ['#f2c230', '#1a1a1a'];
  schild('Kühlwasser', [-47.6, KY, -9], [0, 0, -1], [-0.6, 0.8, 0], 1.4, 'kondensator', 3.4, WA); schild('Kühlwasser', [-43.2, KY, -16.5], [0, 0, -1], [-0.6, 0.8, 0], 1.4, 'kondensator', 3.4, WA);
  schild('Fernwärme', [-55, 7.3, 20], [0, 0, 1], [0.7, 0.7, 0], 0.45, 'speicher', 1.8, WA); schild('Heizdampf', [-58, 9.2, -9.8], [-1, 0, 0], [0, 0.8, 0.6], 0.6, 'speicher', 2);
  schild('Heizdampf', [-58.5, 8.6, 5.5], [-1, 0, 0], [0, 0.7, 0.7], 0.7, 'speicher', 2.2); schild('Erdgas', [12.3, 13.4, -21], [0, 0, 1], [0.6, 0.8, 0], 0.21, 'gas', 1.1, GA);
  schild('Dampf MD', [-34, 18.3, 0], [-1, 0, 0], [0, 0.2, 1], 0.76, 'dampfturbine', 2);
  /* ---------- Eigenbedarf: vom kleinen Trafo in eine Schaltanlage in der Halle, von dort über Kabeltrassen zu den großen Pumpen (Lage und Wege angenommen) ---------- */
  const EK = [
    [[-4.1, 1.7, 33], [-4.1, 1.7, 30], [-4.1, 0.5, 30], [-4.1, 0.5, 10.8]],                                                                       // Trafo – Schaltanlage
    [[-6, 2.7, 10.2], [-6, 3.7, 10.2], [-6, 3.7, -7.9], [-84, 3.7, -7.9], [-84, 3.7, 6.6]],                                                       // nach Westen: Kondensatpumpen, Umwälzpumpen der Fernwärme
    [[-6, 3.7, -7.9], [18.6, 3.7, -7.9], [18.6, 3.7, -13.3], [25.9, 3.7, -13.3], [25.9, 3.7, -18], [39, 3.7, -18]],                                  // nach Osten: Speisewasserpumpen
  ];
  {
    const sm = M.cab(); sm.color.set(0xc9cfd4); const tuer = M.cab(); tuer.color.set(0xaab2ba); const kb = M.paint(); kb.color.set(0xd98a1f); kb.userData.keepColor = true;
    span(-8.6, 3.4, 0.1, 0.25, 9.3, 11.1, con, 'eigen', world); span(-8.4, 3.2, 0.25, 2.6, 9.6, 10.8, sm, 'eigen', world, 0.05);
    for (let i = 0; i < 9; i++) { const x = -8.3 + i * 1.28; span(x, x + 1.16, 0.4, 2.45, 10.8, 10.84, tuer, 'eigen', world); span(x + 0.95, x + 1.0, 1.2, 1.6, 10.84, 10.9, dk, 'eigen', world); span(x + 0.25, x + 0.7, 1.95, 2.2, 10.84, 10.86, dk, 'eigen', world); }
    // Kabeltrasse: Pritsche mit Kabelbündel, unter der Pritsche Stützen bzw. Abhängungen
    for (const p of EK) for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]], v = Math.abs(a[1] - b[1]) > 0.01, w = 0.24, e = 0.24;
      span(Math.min(a[0], b[0]) - (a[0] === b[0] ? w : e), Math.max(a[0], b[0]) + (a[0] === b[0] ? w : e), v ? Math.min(a[1], b[1]) - 0.1 : a[1] - 0.1, v ? Math.max(a[1], b[1]) : a[1] - 0.04, Math.min(a[2], b[2]) - (a[2] === b[2] ? (v ? 0.04 : w) : e), Math.max(a[2], b[2]) + (a[2] === b[2] ? (v ? 0.04 : w) : e), dk, 'eigen', world); }
    for (const p of EK) for (const o of [-0.11, 0.11]) world.add(mesh(rohrGeo(p.map(([x, y, z], i) => { const q = p[Math.min(i + 1, p.length - 1)], v = p[Math.max(i - 1, 0)], lx = [v, q].some((n) => Math.abs(n[0] - x) > 0.01), lz = [v, q].some((n) => Math.abs(n[2] - z) > 0.01); return [x + (lz ? o : 0), y + 0.08, z + (lx ? o : 0)]; }), 0.08, 8), kb, 'eigen'));
    for (const x of [-79, -72, -56, -29, -22, -15, 3, 10]) span(x - 0.09, x + 0.09, 0.1, 3.6, -8.3, -8.12, dk, 'eigen', world);
    for (const [x, z] of [[-84, -3.9], [-84, 0.1], [-84, 4.1], [-6, 6.8], [-6, 1.5]]) span(x - 0.55, x - 0.37, 0.1, 3.6, z - 0.09, z + 0.09, dk, 'eigen', world);
    // Stiche zu den Motoren
    for (const x of [-38.2, -35.1]) world.add(mesh(rohrGeo([[x, 3.78, -7.9], [x, 3.78, -6.8], [x, 3.4, -6.8]], 0.07, 8), kb, 'eigen'));
    for (const x of [31.35, 38.35]) world.add(mesh(rohrGeo([[x, 3.78, -18], [x, 3.78, -17.4], [x, 2.95, -17.4]], 0.07, 8), kb, 'eigen'));
    for (const z of [-6, -2, 2, 6]) world.add(mesh(rohrGeo([[-84, 3.78, z], [-84, 3.3, z]], 0.07, 8), kb, 'eigen'));
  }

  /* ---------- Schilder an den Komponenten (nur beim gewählten Bauteil): [Bauteil, Name, Aufgabe, Ort] ---------- */
  const SCHILDER = [
    ['dampfturbine', 'Frischdampf', 'vom Kessel, 600 °C und 170 bar', [DX.hd, SY + 0.45, 7]],
    ['dampfturbine', 'Überströmleitung', 'Dampf vom Mittel- zum Niederdruckteil', [DX.ue, 12.4, UZ + 0.8]],
    ['dampfturbine', 'Heiße Zwischenüberhitzung', 'im Kessel wieder auf 600 °C erhitzt', [DX.zh, SY + 0.6, 10.5]],
    ['dampfturbine', 'Kalte Zwischenüberhitzung', 'zurück zum Aufheizen in den Kessel', [DX.zk, DY + 0.5, 4.2]],
    ['dampfturbine', 'Niederdruckteil', '', [-37.6, 11, 1.5]], ['dampfturbine', 'Hoch- und Mitteldruckteil', '', [-26.6, SY + 1.7, -0.5]],
    ['kondensator', 'Kühlwasser vom Rhein', '', [-47.6, KY + 1.5, -5]], ['kondensator', 'Kühlwasser zurück zum Rhein', '', [-43.2, KY + 1.5, -11.5]],
    ['kondensator', 'Kondensatpumpen', 'fördern das Wasser zurück zum Kessel', [-36.6, 3.6, -6.8]], ['kondensator', 'Wasserkammer', 'verteilt das Kühlwasser auf die Rohre', [-42.4, 4.5, 1.5]],
    ['verdichter', 'Kühlluft', 'kühlt die Turbinenschaufeln', P(-1, 5.1, 0)], ['turbine', 'Kühlluft', 'vom Verdichter zur Turbine', P(3, 5.1, 0)], ['turbine', 'Abgas', 'mit 627 °C weiter zum Kessel', P(9.5, 2.6, 0)],
    ['brennkammer', 'Brenngas', 'drei Ringe versorgen 16 Brennkammern', P(0.3, 4.4, -0.4)],
    ['generator', 'Generatorableitung', 'ein Rohr je Phase, führt zum Trafo', [-18.5, 14, 0]], ['generator', 'Kupplung', 'verbindet die Dampfturbine', [-23.8, SY + 0.9, 0]],
    ['trafo', 'Generatorableitung', 'ein Rohr je Phase', [-14.2, 14, 24]],
    ['kessel', 'Trommeln', 'trennen Dampf und Wasser', [KS.nt, 38, 4]], ['kessel', 'Dampfleitungen', 'zur Dampfturbine und zurück', [23.6, 26, 13.4]], ['kessel', 'Überhitzer', 'heißester Teil, 600 °C', [28, 24, 10]], ['kessel', 'Verdampfer', '', [37, 15, 10]],
    ['kessel', 'Vorwärmer', 'wärmt das Speisewasser', [45, 24, 10]], ['kessel', 'Fallrohre', 'Wasser läuft nach unten', [KS.nt + FX, 6, 11.3]], ['kessel', 'Dampfsammler', '', [KS.zh, 35.9, 6.6]],
    ['gas', 'Filter', 'halten Staub und Tropfen zurück', [-6, 2.2, -42.5]], ['gas', 'Mess- und Regelstation', 'misst, wärmt und regelt den Druck', [0.5, 4.6, -40]], ['gas', 'Gasleitung', 'zu den Brennkammern', [12.3, 13.7, -26]],
    ['speicher', 'Heizkondensatoren', 'Dampf erhitzt das Fernwärmewasser', [-66, 5.1, 0]], ['speicher', 'Umwälzpumpen', 'drücken das Wasser ins Netz', [-84, 3.5, 6]], ['speicher', 'Druckhaltung', 'hält den Druck im Netz stabil', [-86, 13.3, 4]],
    ['speicher', 'Wasseraufbereitung', '', [-56.5, 4.8, 8]], ['speicher', 'Heizdampf', 'aus der Dampfturbine', [-41, 4.2, 12.2]], ['speicher', 'Wärmespeicher', '35.000 m³ heißes Wasser', [TX, 30, TZ + 15]], ['speicher', 'Vor- und Rücklauf zur Stadt', '', [-56, 7.9, 21]],
    ['eigen', 'Eigenbedarfstransformator', 'zweigt Strom vom Generator ab', [-4.6, 7, 35]], ['eigen', 'Schaltanlage', 'verteilt den Strom im Kraftwerk', [-2.6, 2.7, 10.8]], ['eigen', 'Speisewasserpumpen', '', [35, 4.2, -18]],
    ['eigen', 'Kondensatpumpen', '', [-36.6, 3.9, -7.9]], ['eigen', 'Umwälzpumpen der Fernwärme', '', [-84, 4, 6]],
  ];

  /* ---------- Abgasfahne über dem Schornstein: weiche Wolken in einem Netz, die mit dem Wind nach Osten ziehen. Sichtbar ist in echt nur kondensierter Wasserdampf ---------- */
  const dampf = { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new T.Color(0.95, 0.96, 0.98) } };
  {
    const n = 46, g = new T.InstancedBufferGeometry(), pg = new T.PlaneGeometry(1, 1), a = new Float32Array(n * 3); g.index = pg.index; g.setAttribute('position', pg.attributes.position); g.setAttribute('uv', pg.attributes.uv); g.instanceCount = n;
    for (let i = 0; i < n; i++) { a[i * 3] = i / n; a[i * 3 + 1] = i * 2.4; a[i * 3 + 2] = ((i * 7) % 11) / 11; }
    g.setAttribute('aS', new T.InstancedBufferAttribute(a, 3));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: dampf,
      vertexShader: `attribute vec3 aS; uniform float uT; varying vec2 vU; varying float vF, vS;
        void main(){ float f = fract(aS.x + uT), h = f * 78., w = 1.5 * f + h * h * .013; vF = f; vS = aS.z; vU = uv - .5;
          vec3 c = vec3(w + cos(aS.y) * (1.8 + f * 9.) * aS.z, h * (1. - .3 * f), w * .3 + sin(aS.y) * (1.8 + f * 9.) * aS.z);
          vec4 p = modelViewMatrix * vec4(c, 1.); float r = aS.y + f * (aS.z - .5) * 2.; mat2 R = mat2(cos(r), sin(r), -sin(r), cos(r));
          p.xy += R * position.xy * mix(6.5, 26., pow(f, .9)) * (.65 + .6 * aS.z); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float uK; uniform vec3 uC; varying vec2 vU; varying float vF, vS;
        void main(){ float d = length(vU) * 2., n = .5 + .5 * sin(vU.x * 9. + vS * 20.) * sin(vU.y * 8. + vS * 31.);
          float a = pow(max(0., 1. - d), 1.5) * (.72 + .28 * n) * smoothstep(0., .05, vF) * pow(1. - vF, 1.6) * .68 * uK; if (a < .003) discard; gl_FragColor = vec4(uC * (.93 + .07 * vS), a); #include <colorspace_fragment>
        }`.replace('#include', '\n#include') });
    const w = new T.Mesh(g, m); w.position.set(STX, 61.3, STZ); w.frustumCulled = false; w.renderOrder = 7; w.userData.fx = true; world.add(w);
  }

  /* ---------- Fließstreifen ---------- */
  // n schraubenförmige Strähnen entlang der Welle von x0 nach x1 im Abstand r(x), Drall tw je Meter
  const strands = (n, x0, x1, r, tw) => Array.from({ length: n }, (_, k) => { const a0 = k / n * TAU, m = Math.max(6, Math.round(Math.abs(x1 - x0) * 3)); return Array.from({ length: m + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / m; return P(x, r(x), a0 + tw * Math.abs(x - x0)); }); });
  const weich = (p) => new T.CatmullRomCurve3(p.map((q) => V3(...q)), false, 'catmullrom', 0.5);
  // Stoffstrom auf einem Rohr: ein Streifen je `ab` Meter, sitzt knapp außerhalb des Mantels
  const strom = (pts, r, col, ab = 7, o = {}) => flow(rohrGeo(pts, r, r > 0.4 ? 24 : 14, 0.025), r, col, world, 1 / ab, { soft: true, amp: 0.8, deck: true, ...o });
  const mitte = (x) => (hubV(x) + rIn(x)) / 2, hubV = (x) => 0.9 + (x + 5.8) * 0.15 / 6.25;
  const kreis = (n, f, v = 0) => Array.from({ length: n }, (_, k) => f((k + v) / n * TAU));
  const nR = (x) => 1.72 + Math.pow(Math.abs(x + 36.65) / 3.6, 1.4) * 0.62;                                    // mittlerer Schaufelradius im ND-Teil
  const nT = (x) => { const d = Math.abs(x + 36.65), X = [0, 0.5, 1.15, 1.85, 2.6, 3.4, 4], R = [1.62, 1.72, 1.86, 2.08, 2.36, 2.75, 2.9]; for (let i = 1; i < 7; i++) if (d <= X[i]) return R[i - 1] + (R[i] - R[i - 1]) * (d - X[i - 1]) / (X[i] - X[i - 1]); return 2.9; }; // knapp außerhalb der Schaufelspitzen
  const F = {
    gas: strom(GL, 0.2, 0xfff3b0, 5, { amp: 0.9 }),
    // Gasturbine: Luft durch den Verdichter, um die Brennkammern herum zum Brennerkopf, Flammen, Heißgas durch die vier Stufen, Abgas in den Diffusor
    luft: flow([...strands(18, -6.2, 0.45, mitte, 0.5), ...strands(18, -6.2, 0.45, (x) => rIn(x) - 0.01, 0.35)], 0.04, 0x6fc0ff, world, 2.4, { soft: true, amp: 1, c2: 0xe8f6ff }),
    luft2: flow(kreis(16, (a) => weich([P(0.45, 1.45, a), P(1.5, 1.6, a), P(2.3, 2.1, a), P(1.9, 3.0, a), P(1.0, 3.75, a - 0.06), P(0.75, 3.55, a - 0.15)]), 0.5), 0.05, 0xd8ecff, world, 1.6, { soft: true, amp: 0.9, c2: 0xfff0d8 }),
    flamme: flow(kreis(16, (a) => { const L = Math.hypot(E0[0] - H0[0], E0[1] - H0[1]); return [-0.15, 0.6, 1.2, 1.8, 2.4, L].map((t) => P(H0[0] + (E0[0] - H0[0]) / L * t, H0[1] + (E0[1] - H0[1]) / L * t, a)); }), 0.37, 0xff9a2a, world, 1.5, { soft: true, amp: 0.8, c2: 0xff5a12 }),
    heiss: flow([...strands(24, 3.95, 7.2, (x) => (1.38 + rIn(x)) / 2, -0.7), ...strands(32, 3.95, 7.2, (x) => rIn(x) + 0.02, -0.4)], 0.055, 0xffc23a, world, 1.4, { soft: true, amp: 0.95, deck: true, c2: 0xf03a0c }),
    abgas: flow(kreis(28, (a) => weich([P(7.2, 2.03, a - 2.28), P(8.4, 1.95, a - 2.4), P(10, 1.75, a - 2.45), P(11.9, 1.9, a - 2.45)])), 0.07, 0xff4a14, world, 1.6, { soft: true, amp: 0.9, c2: 0xd83a10 }),
    // Abgas durch den Kessel: vorn heiß, hinten kühl
    ab: flow([[11.8, SY, 0], [22, 9.5, 0], [KX0, 17, 0], [KX1, 17, 0], [52.5, 23, STZ], [STX, 23, STZ], [STX, 63, STZ]], 0.5, 0xff7a2a, world, 7, { c2: 0x8fb8d8 }),
    abk: flow([-9.78, 9.78].flatMap((z) => [4, 7.5, 11, 14.5, 18, 21.5, 25, 28.5].map((y) => [[KX0 + 0.2, 9 + (y - 9) * 0.92, z], [KX0 + 4, y, z], [KX1 - 0.3, y, z]])), 0.1, 0xff5a1e, world, 3, { soft: true, amp: 0.75, c2: 0x3f8fe0 }),
    // Dampf in den Leitungen: Frischdampf und heiße Zwischenüberhitzung vom Kessel, kalte zurück zum Kessel, Niederdruckdampf in die Überströmleitung
    hdL: strom(DL.hd, DR.hd, 0xe8401c), zhL: strom(DL.zh, DR.zh, 0xf07a1e), zkL: strom(DL.zk, DR.zk, 0x2f86e0), ndL: strom(DL.nd, DR.nd, 0x7fc4e8),
    ue1: strom([[DX.ue, DY, 2.6], [DX.ue, DY, UZ - 0.75]], 0.75, 0xf0a840, 5), ue2: strom(UEB, 0.75, 0xf0a840, 6), ue3: strom([[-36.65, 17.5, 0], [-36.65, 16.1, 0]], 0.75, 0xf0a840, 3),
    hz: strom(HZ[0], 0.7, 0xe58a4a, 8), hz1: strom(HZ[1], 0.6, 0xe5a878, 8), hz2: strom(HZ[2], 0.6, 0xe5a878, 8),
    // Dampf in der Turbine: HD Richtung Generator, MD in die Gegenrichtung, ND von der Mitte nach beiden Seiten
    hdE: flow(kreis(6, (a) => weich([[DX.hd + Math.sin(a) * 0.2, SY + Math.cos(a) * 0.22, 2.2], [DX.hd + Math.sin(a) * 0.2, SY + Math.cos(a) * 0.22, 1.5], P(DX.hd, 1.32, Math.PI / 2 + (a - Math.PI) * 0.9)])), 0.05, 0xff8a58, world, 1, { soft: true, amp: 0.9 }),
    hd: flow([...strands(16, -26.65, -24.85, () => 0.92, 0.7), ...strands(24, -26.65, -24.85, (x) => 1.02 + (x + 26.45) * 0.116, 0.5)], 0.03, 0xf0481c, world, 1.3, { soft: true, amp: 0.95, deck: true, c2: 0xffc4a4 }),
    zhE: flow(kreis(6, (a) => weich([[DX.zh + Math.sin(a) * 0.25, SY + Math.cos(a) * 0.28, 2.2], [DX.zh + Math.sin(a) * 0.25, SY + Math.cos(a) * 0.28, 1.6], P(DX.zh, 1.4, Math.PI / 2 + (a - Math.PI) * 0.9)])), 0.05, 0xffa060, world, 1, { soft: true, amp: 0.9 }),
    md: flow([...strands(16, -28.4, -30.3, (x) => 1.02 + (-28.4 - x) * 0.09, -0.6), ...strands(24, -28.4, -30.2, (x) => 1.15 + (-28.55 - x) * 0.238, -0.4)], 0.035, 0xf5801e, world, 1.3, { soft: true, amp: 0.95, deck: true, c2: 0xffd9a8 }),
    ndE: flow(kreis(9, (a) => [[-36.65 + Math.sin(a) * 0.55, 15.9, Math.cos(a) * 0.55], [-36.65 + Math.sin(a) * 0.55, 12, Math.cos(a) * 0.55], [-36.65 + Math.sin(a) * 0.5, 10.35, Math.cos(a) * 0.95]]), 0.06, 0xffe6d0, world, 1.4, { soft: true, amp: 0.9 }),
    nd: flow([-1, 1].flatMap((s) => [...strands(16, -36.65 + s * 0.2, -36.65 + s * 3.65, nR, -s * 0.5), ...strands(24, -36.65 + s * 0.2, -36.65 + s * 3.65, (x) => nT(x), -s * 0.3)]), 0.05, 0xffd9b0, world, 1.5, { soft: true, amp: 0.95, deck: true, c2: 0x6fc0f5 }),
    // Abdampf: hinter den letzten Schaufeln nach außen und durch den offenen Boden in den Kondensator
    abdampf: flow([-1, 1].flatMap((s) => kreis(14, (a) => { const z = Math.sin(a), y = Math.cos(a), zu = (Math.abs(z) < 0.25 ? 0.25 * Math.sign(z || 1) : z) * 3.7, x = -36.65 + s * 3.7; return weich([P(x, 2.3, a), [x + s * 0.55, SY + y * 2.9, z * 3.0], [x + s * 0.5, SY + Math.min(0, y) * 2.2 - 0.8, zu], [x + s * 0.1, 5.4, zu], [x - s * 0.9, 4.0, zu]]); }, 0.5)), 0.055, 0x9fd4ff, world, 1.7, { soft: true, amp: 0.8 }),
    strom: strom(BUS[0], 0.5, 0x3f86e8, 9, { amp: 0.5 }), strom2: strom(BUS[1], 0.5, 0x3f86e8, 9, { amp: 0.5 }), strom3: strom(BUS[2], 0.5, 0x3f86e8, 9, { amp: 0.5 }), // drei Phasen, um je ein Drittel versetzt
    netz: flow(wireMid, 0.12, 0xffffff, world, 12),
    kw: flow(pipeCurve(KW2, 1.4), 1.5, 0x2f9bff, world, 7, { soft: true, amp: .55 }),
    kw2: flow(pipeCurve([...KW1].reverse(), 1.4), 1.5, 0x2f9bff, world, 7, { soft: true, amp: .55 }),
    fw: flow([[-55, 1.6, FW.z1 + 0.2], [-55, 1.6, 12.2], [-55, 7.3, 12.2], [-55, 7.3, 28.1], [-24, 7.3, 28.1], [-24, 0.1, 28.1]], 0.62, 0xff5a3a, world, 6),
  };
  F.strom2.uPh.value = 1 / 3; F.strom3.uPh.value = 2 / 3;
  // Kleine Wasserleitungen: nur ruhende Pfeile für die Fließrichtung
  {
    const pf = (pts, r, part, gap = 9, col = 0x4aa8ff) => { const l = []; for (let i = 0; i < pts.length - 1; i++) { const a = V3(...pts[i]), d = V3(...pts[i + 1]).sub(a), L = d.length(); if (L < 2.4) continue; d.normalize(); const n = Math.max(1, Math.round(L / gap)); for (let j = 0; j < n; j++) l.push([a.clone().addScaledVector(d, L * (j + 0.5) / n), d]); }
      const im = new T.InstancedMesh(new T.ConeGeometry(r * 1.9, r * 4.2, 16), Object.assign(new T.MeshStandardMaterial({ color: col, roughness: 0.5 }), { userData: { keepColor: true } }), l.length), m4 = new T.Matrix4(), q = new T.Quaternion(), e = V3(1, 1, 1);
      l.forEach(([p, d], i) => im.setMatrixAt(i, m4.compose(p, q.setFromUnitVectors(UP, d), e))); world.add(reg(im, part)); };
    pf(KO, 0.28, 'kondensator', 11); pf(SW, 0.3, 'kessel', 7); pf(SD, 0.24, 'kessel', 6);
    for (const p of EK) pf(p.map(([x, y, z]) => [x, y + 0.12, z]), 0.14, 'eigen', 6, 0xffd24a);
    for (const x of [KS.mt, KS.nt]) pf([[x + FX, 34, 11.1], [x + FX, 2, 11.1]], 0.24, 'kessel', 9);
  }

  /* ---------- Zustand und Animation ---------- */
  let st = { on: false, P: 0 }, k = 0, rot = 0;
  const boxDist = (p, x0, x1, y0, y1, z0, z1) => Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(y0 - p.y, 0, p.y - y1), Math.max(z0 - p.z, 0, p.z - z1));
  return {
    keepColors: true, // Auswahl hellt nur auf, damit Gas, Dampf und die echten Farben sichtbar bleiben
    HOME: { t: V3(-4, 19, 2), p: V3(196, 62, 208) }, maxDist: 650,
    // Lage an der Lausward: der Rhein im Nordwesten, Hafenbecken im Süden, die Stadt mit dem Rheinturm im Osten
    umgebung: { schranken: [{ x: 107.75, z: -74.7, b: 7.5, d: 3.6, quer: true }], feld: [-155, -120, 145, 120], seed: 41, mond: [-0.8, 0.085, -0.6], fluss: { n: [-0.6, -0.8], ab: 270, breit: 330 },
      becken: [[190, 250, 1150, 325], [60, 480, 1150, 555]], platten: [platte],
      wege: [{ b: 7.5, p: [[140, 43.75], [1500, 43.75]] }, { b: 7.5, p: [[-150, 43.75], [-240, 43.75], [-340, 260], [-480, 900], [-700, 2600]] }, { b: 7.5, p: [[107.75, -110], [107.75, -220], [260, -330], [900, -540], [2000, -900]] },
        { b: 2.4, gleis: true, p: [[140, -74], [420, -68], [1500, -30]] }, { b: 2.4, gleis: true, p: [[-150, -80], [-250, -80], [-385, 200], [-540, 900], [-790, 2600]] }],
      haine: [[-420, 60, 120, 70], [-560, 330, 160, 90], [-300, 420, 90, 60], [-900, 620, 220, 120], [-950, -950, 160, 80], [-300, -1100, 190, 90], [420, -1250, 170, 80], [-1500, -520, 200, 130], [-700, -1300, 220, 100]],
      orte: [[-1300, -1150, 260, 90], [-150, -1500, 280, 110], [-1700, 900, 260, 70]], stadt: { x: 2300, z: 250, r: 1300, n: 420, turm: [1800, 420] },
      hallen: [[230, 150, 70, 14, 60, 0xc4c8ca], [340, 160, 90, 12, 70, 0xa8b0b5], [480, 150, 110, 16, 60, 0xd0cdc4], [640, 165, 80, 22, 60, 0x8fa0ab], [260, 400, 120, 13, 70, 0xb5a08c], [430, 405, 100, 18, 80, 0xc9ccce], [620, 400, 130, 14, 70, 0x9fa8ae], [820, 400, 90, 26, 60, 0xd6d2c8], [300, 640, 140, 12, 80, 0xbfc4c7], [520, 650, 120, 17, 80, 0xa39a8e], [760, 160, 90, 13, 70, 0xb9bdc0]] },
    VIEW: {
      halle: { c: () => V3(-16, 14, 0), dir: [-0.4, 0.4, 1], d: 105 },
      ansaug: { c: () => V3(-8, 14, -22), dir: [-0.5, 0.45, -1], d: 72 },
      verdichter: { c: () => V3(-3, SY, 0), dir: [0.15, 0.35, 1], d: 13 },
      brennkammer: { c: () => V3(2.0, SY, 0), dir: [-0.35, 0.45, 1], d: 14 },
      turbine: { c: () => V3(5.5, SY, 0), dir: [0.55, 0.35, 1], d: 14 },
      generator: { c: () => V3(-15, SY + 1, 0), dir: [0.8, 0.42, 1], d: 25 },
      dampfturbine: { c: () => V3(-31.5, SY + 1, 0), dir: [0.42, 0.34, 1], d: 27 },
      kondensator: { c: () => V3(-40, 2, -4), dir: [-0.45, 0.5, 1], d: 34 },
      kessel: { c: () => V3(36, 20, 0), dir: [0.55, 0.4, 1], d: 95 },
      kamin: { c: () => V3(STX, 32, 0), dir: [0.9, 0.3, -0.7], d: 135 },
      speicher: { c: () => V3(-70, 8, -12), dir: [0.55, 0.6, 1], d: 105 },
      eigen: { c: () => V3(-15, 4, 8), dir: [0.22, 0.55, 1], d: 82 },
      trafo: { c: () => V3(-10, 5, 35), dir: [-0.35, 0.4, 1], d: 32 },
      gas: { c: () => V3(6, 6, -32), dir: [0.75, 0.6, -1], d: 70 },
      netz: { c: () => V3(-16, 10, 48), dir: [0.6, 0.4, 1], d: 58 },
    },
    anchor: {
      halle: V3(-41, MH.h + 4, MH.z), ansaug: V3(-6, 23.3, -MH.z - 4.9), verdichter: V3(-3, SY + 1.95, 0), brennkammer: V3(1.0, SY + 3.9, 0), turbine: V3(5.7, SY + 2.5, 0),
      generator: V3(-16, 11.3, 0), dampfturbine: V3(-27.5, 12.8, 0), kondensator: V3(-36.6, 2.4, 4.9), kessel: V3(37, KH.h + 4, 0), kamin: V3(STX, 63, STZ),
      speicher: V3(TX, 58, TZ), trafo: V3(-16, 10.3, 34.3), eigen: V3(-3, 4.6, 34), gas: V3(4, 5.6, -42.5), netz: V3(-16, 16.5, 52),
    },
    DOTR: { verdichter: 70, brennkammer: 70, turbine: 70, generator: 110, dampfturbine: 110, kondensator: 110, eigen: 160 },
    schilder: SCHILDER,
    wand: (p) => uN.value < 0.5 && p.z < 0, // feste Rückwand der Halle, auch im Skelett-Modus anklickbar
    schnitt(x, camera, dt) {
      const auf = x > 0.06; vorn.visible = !auf; kante.visible = auf;
      uN.value += ((camera.position.z < 0 ? 1 : 0) - uN.value) * Math.min(1, dt * 6);
      for (const g of NIGHT.fac) if (g.userData.schnitt) g.visible = !auf && NIGHT.n > 0.01;
    },
    set(b) { st = b; },
    night(n) {
      NIGHT.n = n; dampf.uC.value.setRGB(0.95 - 0.72 * n, 0.96 - 0.7 * n, 0.98 - 0.7 * n); NIGHT.pools.opacity = 0.55 * n; NIGHT.poolMesh.visible = n > 0.01;
      for (const g of NIGHT.fac) { g.visible = n > 0.01; for (const m of g.material) { m.opacity = n; m.color.set(0x14ff66); m.toneMapped = false; } }
      NIGHT.glass.emissive.set(0x18e060); NIGHT.glass.emissiveIntensity = 1.8 * n; NIGHT.glass.opacity = 0.16 + 0.12 * n;
      NIGHT.lines.color.set(0x2a2f36).lerp(new T.Color(0x6dffa8), n);
      NIGHT.halo.opacity = 1.0 * n; NIGHT.halo.visible = n > 0.01; NIGHT.tower.opacity = 0.6 * n; NIGHT.lamps.emissiveIntensity = 3 * n; NIGHT.towerMesh.visible = n > 0.01;
    },
    xray(camera, sel, INNER) {
      if (sel && (INNER.has(sel) || sel === 'kessel' || sel === 'speicher')) return 1;
      const p = camera.position;
      return boxDist(p, MH.x0, MH.x1, 0, MH.h, -MH.z, MH.z) < 12 || boxDist(p, KH.x0, KH.x1, 0, KH.h, -KH.z, KH.z) < 12 || boxDist(p, FW.x0, FW.x1, 0, FW.h, FW.z0, FW.z1) < 10 ? 1 : 0;
    },
    tick(dt) {
      const tgt = st.on ? st.P / 604 : 0; k += (tgt - k) * Math.min(1, dt * 2);
      // Läufer: sichtbar verlangsamt (in echt 50 Umdrehungen pro Sekunde)
      const w = st.on ? 2.4 : 0; rot += (w - rot) * Math.min(1, dt * 1.5);
      dampf.uK.value = Math.min(1, k * 1.5); if (MOTION) dampf.uT.value += dt * 0.028;
      if (MOTION) { rotor.rotation.x -= rot * dt; for (const u of Object.values(F)) u.uPh.value += dt * (0.4 + k) * 1.2; }
      for (const [n, u] of Object.entries(F)) u.uA.value = Math.min(1, k * (n === 'fw' ? 0.8 : 1.3));
    },
  };
}

/* Rotorblatt: 79,7 m, Profilschnitte von runder Wurzel zu dünnem Profil, Verwindung, Vorbiegung, rot-grau-rote Spitze */
function bladeGeo(T) {
  const L = 79.7, R0 = 0;
  const lerpTab = (tab, r) => { for (let i = 1; i < tab.length; i++) if (r <= tab[i][0]) { const [a, va] = tab[i - 1], [b, vb] = tab[i]; const t = (r - a) / (b - a); const s = t * t * (3 - 2 * t); return va + (vb - va) * (i === 1 || i === tab.length - 1 ? t : s * 0.5 + t * 0.5); } return tab[tab.length - 1][1]; };
  // Radius ab Blattwurzel (Wurzel sitzt 2,1 m vor Nabenmitte, Spitze dann bei ca. 81,5 m)
  const CH = [[0, 3.0], [1.6, 3.0], [8.2, 4.15], [18, 3.6], [33, 2.75], [48, 2.0], [60, 1.5], [69.45, 1.11], [76.5, 0.7], [79.2, 0.32], [79.7, 0.08]];
  const TH = [[0, 1.0], [1.6, 1.0], [8.2, 0.42], [18, 0.3], [33, 0.24], [48, 0.21], [79.7, 0.18]];
  const TW = [[0, 14], [8.2, 13], [18, 8], [33, 4], [48, 1.8], [79.7, -1]];
  const st = [];
  for (let r = 0; r < L; r += r < 10 ? 0.5 : r > 72 ? 0.5 : 1.5) st.push(r);
  st.push(L);
  // Farbfelder an der Spitze: je 6 m, rot-grau-rot (doppelte Ringe für harte Kanten)
  const bands = [L - 18, L - 12, L - 6];
  const rs = []; st.forEach((r) => rs.push(r));
  bands.forEach((b) => { rs.push(b - 1e-4); rs.push(b + 1e-4); });
  rs.sort((a, b) => a - b);
  const N = 56, pos = [], col = [], idx = [];
  const red = [0.78, 0.06, 0.14], grey = [0.78, 0.79, 0.78], white = [0.91, 0.92, 0.9];
  const colAt = (r) => { const d = L - r; if (d < 6) return red; if (d < 12) return grey; if (d < 18) return red; return white; };
  rs.forEach((r) => {
    const c = lerpTab(CH, r), t = lerpTab(TH, r), tw = lerpTab(TW, r) * Math.PI / 180;
    const bend = 3.95 * Math.pow(r / L, 2); // Vorbiegung gegen den Wind (−x)
    const circ = Math.min(1, Math.max(0, (t - 0.45) / 0.55)); const cb = circ * circ * (3 - 2 * circ);
    const ax = 0.32; // Pitchachse bei 32 % Profiltiefe
    const cs = Math.cos(tw), sn = Math.sin(tw), co = colAt(r);
    for (let k = 0; k < N; k++) {
      const ph = k / N * Math.PI * 2, u = (1 - Math.cos(ph)) / 2, up = ph <= Math.PI ? 1 : -1;
      const yt = 5 * t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
      const camber = 0.022 * 4 * u * (1 - u) * (1 - cb);
      let zA = (u - ax) * c, xA = (up * yt + camber) * c; // Profil: z entlang Sehne (Vorderkante −z, danach gespiegelt), x Dicke (Druckseite −x)
      const zC = -Math.cos(ph) * c / 2, xC = up * Math.sin(Math.abs(ph <= Math.PI ? ph : 2 * Math.PI - ph)) * c / 2;
      let z = zA + (zC - zA) * cb, x = xA + (xC - xA) * cb;
      // Verwindung um die Blattachse (y)
      const x2 = x * cs + z * sn, z2 = -x * sn + z * cs;
      pos.push(x2 - bend, R0 + r, -z2); col.push(...co); // gespiegelt: Vorderkante +z (Drehung im Uhrzeigersinn)
    }
  });
  const rings = rs.length;
  for (let i = 0; i < rings - 1; i++) for (let k = 0; k < N; k++) {
    const a = i * N + k, b = i * N + (k + 1) % N, c2 = (i + 1) * N + k, d = (i + 1) * N + (k + 1) % N;
    idx.push(a, b, c2, b, d, c2);
  }
  // Spitze schließen
  const tipC = pos.length / 3; const lastR = (rings - 1) * N; let cx = 0, cz = 0;
  for (let k = 0; k < N; k++) { cx += pos[(lastR + k) * 3]; cz += pos[(lastR + k) * 3 + 2]; }
  pos.push(cx / N, L + 0.02, cz / N); col.push(...red);
  for (let k = 0; k < N; k++) idx.push(lastR + k, lastR + (k + 1) % N, tipC);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const MODELS = { wind: modelWind, pv: modelPV, batt: modelBatt, gas: modelGas, kohle: modelKohle };

/* =====================================================================
   Technik-Seite: links neben dem Lagebild, Randknopf links, Fahrt wie bei den Spielen
   ===================================================================== */
const PH = {"factory": "<path d=\"M216,136v80H40V88l64,48V88l64,48Z\" opacity=\"0.2\"/><path d=\"M116,176a8,8,0,0,1-8,8H80a8,8,0,0,1,0-16h28A8,8,0,0,1,116,176Zm60-8H148a8,8,0,0,0,0,16h28a8,8,0,0,0,0-16Zm64,48a8,8,0,0,1-8,8H24a8,8,0,0,1,0-16h8V88a8,8,0,0,1,12.8-6.4L96,120V88a8,8,0,0,1,12.8-6.4l38.74,29.05L159.1,29.74A16.08,16.08,0,0,1,174.94,16h18.12A16.08,16.08,0,0,1,208.9,29.74l15,105.13s.08.78.08,1.13v72h8A8,8,0,0,1,240,216Zm-77.86-94.4,8.53,6.4h36.11L193.06,32H174.94ZM48,208H208V144H168a8,8,0,0,1-4.8-1.6l-14.4-10.8,0,0L112,104v32a8,8,0,0,1-12.8,6.4L48,104Z\"/>", "wind": "<path d=\"M120,96a24,24,0,1,1,24-24A24,24,0,0,1,120,96Zm88-16a24,24,0,1,0,24,24A24,24,0,0,0,208,80Zm-56,80a24,24,0,1,0,24,24A24,24,0,0,0,152,160Z\" opacity=\"0.2\"/><path d=\"M184,184a32,32,0,0,1-32,32c-13.7,0-26.95-8.93-31.5-21.22a8,8,0,0,1,15-5.56C137.74,195.27,145,200,152,200a16,16,0,0,0,0-32H40a8,8,0,0,1,0-16H152A32,32,0,0,1,184,184Zm-64-80a32,32,0,0,0,0-64c-13.7,0-26.95,8.93-31.5,21.22a8,8,0,0,0,15,5.56C105.74,60.73,113,56,120,56a16,16,0,0,1,0,32H24a8,8,0,0,0,0,16Zm88-32c-13.7,0-26.95,8.93-31.5,21.22a8,8,0,0,0,15,5.56C193.74,92.73,201,88,208,88a16,16,0,0,1,0,32H32a8,8,0,0,0,0,16H208a32,32,0,0,0,0-64Z\"/>", "solar-panel": "<path d=\"M232,216H24l40.7-72H191.3Z\" opacity=\"0.2\"/><path d=\"M32,104a8,8,0,0,1,8-8H56a8,8,0,0,1,0,16H40A8,8,0,0,1,32,104ZM71.43,58.75A8,8,0,0,0,82.75,47.43L71.43,36.12A8,8,0,0,0,60.12,47.43ZM128,40a8,8,0,0,0,8-8V16a8,8,0,0,0-16,0V32A8,8,0,0,0,128,40Zm50.91,21.09a8,8,0,0,0,5.66-2.34l11.31-11.32a8,8,0,0,0-11.31-11.31L173.25,47.43a8,8,0,0,0,5.66,13.66ZM192,104a8,8,0,0,0,8,8h16a8,8,0,0,0,0-16H200A8,8,0,0,0,192,104ZM88,112a8,8,0,0,0,8-8,32,32,0,0,1,64,0,8,8,0,0,0,16,0,48,48,0,0,0-96,0A8,8,0,0,0,88,112ZM238.91,220a8,8,0,0,1-6.91,4H24a8,8,0,0,1-7-11.94l40.69-72a8,8,0,0,1,7-4.06H191.3a8,8,0,0,1,7,4.06l40.69,72A8,8,0,0,1,238.91,220Zm-52.27-68H162.27l3.48,16h29.93Zm-37.26,16-3.48-16H110.1l-3.48,16Zm-46.24,16-5.21,24h60.14l-5.21-24ZM60.32,168H90.25l3.48-16H69.36ZM37.71,208H81.55l5.22-24H51.28Zm180.58,0-13.57-24H169.23l5.22,24Z\"/>", "battery-charging-vertical": "<path d=\"M192,56V224a16,16,0,0,1-16,16H80a16,16,0,0,1-16-16V56A16,16,0,0,1,80,40h96A16,16,0,0,1,192,56Z\" opacity=\"0.2\"/><path d=\"M150.81,131.79a8,8,0,0,1,.35,7.79l-16,32a8,8,0,0,1-14.32-7.16L131.06,144H112a8,8,0,0,1-7.16-11.58l16-32a8,8,0,1,1,14.32,7.16L124.94,128H144A8,8,0,0,1,150.81,131.79ZM96,16h64a8,8,0,0,0,0-16H96a8,8,0,0,0,0,16ZM200,56V224a24,24,0,0,1-24,24H80a24,24,0,0,1-24-24V56A24,24,0,0,1,80,32h96A24,24,0,0,1,200,56Zm-16,0a8,8,0,0,0-8-8H80a8,8,0,0,0-8,8V224a8,8,0,0,0,8,8h96a8,8,0,0,0,8-8Z\"/>", "flame": "<path d=\"M208,144A80,80,0,0,1,130.06,224,40,40,0,0,0,168,184c0-40-40-64-40-64s-40,24-40,64A40,40,0,0,0,125.94,224,80,80,0,0,1,48,144c0-72,80-120,80-120S208,72,208,144Z\" opacity=\"0.2\"/><path d=\"M173.79,51.48a221.25,221.25,0,0,0-41.67-34.34,8,8,0,0,0-8.24,0A221.25,221.25,0,0,0,82.21,51.48C54.59,80.48,40,112.47,40,144a88,88,0,0,0,176,0C216,112.47,201.41,80.48,173.79,51.48ZM96,184c0-27.67,22.53-47.28,32-54.3,9.48,7,32,26.63,32,54.3a32,32,0,0,1-64,0Zm77.27,15.93A47.8,47.8,0,0,0,176,184c0-44-42.09-69.79-43.88-70.86a8,8,0,0,0-8.24,0C122.09,114.21,80,140,80,184a47.8,47.8,0,0,0,2.73,15.93A71.88,71.88,0,0,1,56,144c0-34.41,20.4-63.15,37.52-81.19A216.21,216.21,0,0,1,128,33.54a215.77,215.77,0,0,1,34.48,29.27C193.49,95.5,200,125,200,144A71.88,71.88,0,0,1,173.27,199.93Z\"/>", "gear": "<path d=\"M207.86,123.18l16.78-21a99.14,99.14,0,0,0-10.07-24.29l-26.7-3a81,81,0,0,0-6.81-6.81l-3-26.71a99.43,99.43,0,0,0-24.3-10l-21,16.77a81.59,81.59,0,0,0-9.64,0l-21-16.78A99.14,99.14,0,0,0,77.91,41.43l-3,26.7a81,81,0,0,0-6.81,6.81l-26.71,3a99.43,99.43,0,0,0-10,24.3l16.77,21a81.59,81.59,0,0,0,0,9.64l-16.78,21a99.14,99.14,0,0,0,10.07,24.29l26.7,3a81,81,0,0,0,6.81,6.81l3,26.71a99.43,99.43,0,0,0,24.3,10l21-16.77a81.59,81.59,0,0,0,9.64,0l21,16.78a99.14,99.14,0,0,0,24.29-10.07l3-26.7a81,81,0,0,0,6.81-6.81l26.71-3a99.43,99.43,0,0,0,10-24.3l-16.77-21A81.59,81.59,0,0,0,207.86,123.18ZM128,168a40,40,0,1,1,40-40A40,40,0,0,1,128,168Z\" opacity=\"0.2\"/><path d=\"M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Zm88-29.84q.06-2.16,0-4.32l14.92-18.64a8,8,0,0,0,1.48-7.06,107.6,107.6,0,0,0-10.88-26.25,8,8,0,0,0-6-3.93l-23.72-2.64q-1.48-1.56-3-3L186,40.54a8,8,0,0,0-3.94-6,107.29,107.29,0,0,0-26.25-10.86,8,8,0,0,0-7.06,1.48L130.16,40Q128,40,125.84,40L107.2,25.11a8,8,0,0,0-7.06-1.48A107.6,107.6,0,0,0,73.89,34.51a8,8,0,0,0-3.93,6L67.32,64.27q-1.56,1.49-3,3L40.54,70a8,8,0,0,0-6,3.94,107.71,107.71,0,0,0-10.87,26.25,8,8,0,0,0,1.49,7.06L40,125.84Q40,128,40,130.16L25.11,148.8a8,8,0,0,0-1.48,7.06,107.6,107.6,0,0,0,10.88,26.25,8,8,0,0,0,6,3.93l23.72,2.64q1.49,1.56,3,3L70,215.46a8,8,0,0,0,3.94,6,107.71,107.71,0,0,0,26.25,10.87,8,8,0,0,0,7.06-1.49L125.84,216q2.16.06,4.32,0l18.64,14.92a8,8,0,0,0,7.06,1.48,107.21,107.21,0,0,0,26.25-10.88,8,8,0,0,0,3.93-6l2.64-23.72q1.56-1.48,3-3L215.46,186a8,8,0,0,0,6-3.94,107.71,107.71,0,0,0,10.87-26.25,8,8,0,0,0-1.49-7.06Zm-16.1-6.5a73.93,73.93,0,0,1,0,8.68,8,8,0,0,0,1.74,5.48l14.19,17.73a91.57,91.57,0,0,1-6.23,15L187,173.11a8,8,0,0,0-5.1,2.64,74.11,74.11,0,0,1-6.14,6.14,8,8,0,0,0-2.64,5.1l-2.51,22.58a91.32,91.32,0,0,1-15,6.23l-17.74-14.19a8,8,0,0,0-5-1.75h-.48a73.93,73.93,0,0,1-8.68,0,8.06,8.06,0,0,0-5.48,1.74L100.45,215.8a91.57,91.57,0,0,1-15-6.23L82.89,187a8,8,0,0,0-2.64-5.1,74.11,74.11,0,0,1-6.14-6.14,8,8,0,0,0-5.1-2.64L46.43,170.6a91.32,91.32,0,0,1-6.23-15l14.19-17.74a8,8,0,0,0,1.74-5.48,73.93,73.93,0,0,1,0-8.68,8,8,0,0,0-1.74-5.48L40.2,100.45a91.57,91.57,0,0,1,6.23-15L69,82.89a8,8,0,0,0,5.1-2.64,74.11,74.11,0,0,1,6.14-6.14A8,8,0,0,0,82.89,69L85.4,46.43a91.32,91.32,0,0,1,15-6.23l17.74,14.19a8,8,0,0,0,5.48,1.74,73.93,73.93,0,0,1,8.68,0,8.06,8.06,0,0,0,5.48-1.74L155.55,40.2a91.57,91.57,0,0,1,15,6.23L173.11,69a8,8,0,0,0,2.64,5.1,74.11,74.11,0,0,1,6.14,6.14,8,8,0,0,0,5.1,2.64l22.58,2.51a91.32,91.32,0,0,1,6.23,15l-14.19,17.74A8,8,0,0,0,199.87,123.66Z\"/>", "lightning": "<path d=\"M96,240l16-80L48,136,160,16,144,96l64,24Z\" opacity=\"0.2\"/><path d=\"M215.79,118.17a8,8,0,0,0-5-5.66L153.18,90.9l14.66-73.33a8,8,0,0,0-13.69-7l-112,120a8,8,0,0,0,3,13l57.63,21.61L88.16,238.43a8,8,0,0,0,13.69,7l112-120A8,8,0,0,0,215.79,118.17ZM109.37,214l10.47-52.38a8,8,0,0,0-5-9.06L62,132.71l84.62-90.66L136.16,94.43a8,8,0,0,0,5,9.06l52.8,19.8Z\"/>", "leaf": "<path d=\"M63.81,192.19c-47.89-79.81,16-159.62,151.64-151.64C223.43,176.23,143.62,240.08,63.81,192.19Z\" opacity=\"0.2\"/><path d=\"M223.45,40.07a8,8,0,0,0-7.52-7.52C139.8,28.08,78.82,51,52.82,94a87.09,87.09,0,0,0-12.76,49c.57,15.92,5.21,32,13.79,47.85l-19.51,19.5a8,8,0,0,0,11.32,11.32l19.5-19.51C81,210.73,97.09,215.37,113,215.94q1.67.06,3.33.06A86.93,86.93,0,0,0,162,203.18C205,177.18,227.93,116.21,223.45,40.07ZM153.75,189.5c-22.75,13.78-49.68,14-76.71.77l88.63-88.62a8,8,0,0,0-11.32-11.32L65.73,179c-13.19-27-13-54,.77-76.71,22.09-36.47,74.6-56.44,141.31-54.06C210.2,114.89,190.22,167.41,153.75,189.5Z\"/>", "battery-high": "<path d=\"M216,80v96a16,16,0,0,1-16,16H32a16,16,0,0,1-16-16V80A16,16,0,0,1,32,64H200A16,16,0,0,1,216,80Z\" opacity=\"0.2\"/><path d=\"M200,56H32A24,24,0,0,0,8,80v96a24,24,0,0,0,24,24H200a24,24,0,0,0,24-24V80A24,24,0,0,0,200,56Zm8,120a8,8,0,0,1-8,8H32a8,8,0,0,1-8-8V80a8,8,0,0,1,8-8H200a8,8,0,0,1,8,8ZM144,96v64a8,8,0,0,1-16,0V96a8,8,0,0,1,16,0Zm-40,0v64a8,8,0,0,1-16,0V96a8,8,0,0,1,16,0ZM64,96v64a8,8,0,0,1-16,0V96a8,8,0,0,1,16,0Zm192,0v64a8,8,0,0,1-16,0V96a8,8,0,0,1,16,0Z\"/>", "thermometer-hot": "<path d=\"M152,138V48a32,32,0,0,0-64,0v90a56,56,0,1,0,64,0Zm-32,70a24,24,0,1,1,24-24A24,24,0,0,1,120,208Z\" opacity=\"0.2\"/><path d=\"M128,153V48a8,8,0,0,0-16,0V153a32,32,0,1,0,16,0Zm-8,47a16,16,0,1,1,16-16A16,16,0,0,1,120,200Zm40-66V48a40,40,0,0,0-80,0v86a64,64,0,1,0,80,0Zm-40,98a48,48,0,0,1-27.42-87.4A8,8,0,0,0,96,138V48a24,24,0,0,1,48,0v90a8,8,0,0,0,3.42,6.56A48,48,0,0,1,120,232ZM177.3,80.77a8,8,0,0,1,2.33-11.07c15-9.79,26.87-4.75,35.51-1.06C223,72,227.76,74,235.63,68.89a8,8,0,0,1,8.74,13.41C237.88,86.53,232,88,226.69,88c-7,0-12.92-2.54-17.83-4.63C201,80,196.24,78,188.37,83.11A8,8,0,0,1,177.3,80.77Zm69.4,22.46a8,8,0,0,1-2.33,11.07C237.88,118.53,232,120,226.69,120c-7,0-12.92-2.54-17.83-4.63-7.87-3.36-12.62-5.38-20.49-.25a8,8,0,0,1-8.74-13.41c15-9.79,26.87-4.75,35.51-1.06,7.87,3.36,12.62,5.39,20.49.25A8,8,0,0,1,246.7,103.23Z\"/>", "plant": "<path d=\"M138.54,149.46C106.62,96.25,149.18,43.05,239.63,48.37,245,138.82,191.75,181.39,138.54,149.46ZM16.26,88.26c-3.8,64.61,34.21,95,72.21,72.21C111.27,122.47,80.87,84.46,16.26,88.26Z\" opacity=\"0.2\"/><path d=\"M247.63,47.89a8,8,0,0,0-7.52-7.52c-51.76-3-93.32,12.74-111.18,42.22-11.8,19.48-11.78,43.16-.16,65.74a71.37,71.37,0,0,0-14.17,26.95L98.33,159c7.82-16.33,7.52-33.36-1-47.49C84.09,89.73,53.62,78,15.79,80.27a8,8,0,0,0-7.52,7.52c-2.23,37.83,9.46,68.3,31.25,81.5A45.82,45.82,0,0,0,63.44,176,54.58,54.58,0,0,0,87,170.33l25,25V224a8,8,0,0,0,16,0V194.51a55.61,55.61,0,0,1,12.27-35,73.91,73.91,0,0,0,33.31,8.4,60.9,60.9,0,0,0,31.83-8.86C234.89,141.21,250.67,99.65,247.63,47.89ZM86.06,146.74l-24.41-24.4a8,8,0,0,0-11.31,11.31l24.41,24.41c-9.61,3.18-18.93,2.39-26.94-2.46C32.47,146.31,23.79,124.32,24,96c28.31-.25,50.31,8.47,59.6,23.81C88.45,127.82,89.24,137.14,86.06,146.74Zm111.06-1.36c-13.4,8.11-29.15,8.73-45.15,2l53.69-53.7a8,8,0,0,0-11.31-11.32L140.65,136c-6.76-16-6.15-31.76,2-45.15,13.94-23,47-35.8,89.33-34.83C232.94,98.34,220.14,131.44,197.12,145.38Z\"/>", "waves": "<path d=\"M216,70.39v112c-72,59.69-104-56.47-176,3.22v-112C112,13.92,144,130.08,216,70.39Z\" opacity=\"0.2\"/><path d=\"M222.16,177.25a8,8,0,0,1-1,11.25c-17.36,14.39-32.86,19.5-47,19.5-18.58,0-34.82-8.82-49.93-17-25.35-13.76-47.24-25.64-79.07.74a8,8,0,1,1-10.22-12.31c40.17-33.28,70.32-16.92,96.93-2.48,25.35,13.75,47.24,25.63,79.07-.74A8,8,0,0,1,222.16,177.25Zm-11.27-57c-31.83,26.38-53.72,14.5-79.07.74-26.61-14.43-56.76-30.79-96.93,2.49a8,8,0,0,0,10.22,12.31c31.83-26.38,53.72-14.5,79.07-.74,15.11,8.19,31.35,17,49.93,17,14.14,0,29.64-5.11,47-19.5a8,8,0,1,0-10.22-12.31ZM45.11,79.8c31.83-26.37,53.72-14.49,79.07-.74,15.11,8.2,31.35,17,49.93,17,14.14,0,29.64-5.12,47-19.5a8,8,0,1,0-10.22-12.31c-31.83,26.38-53.72,14.5-79.07.74C105.21,50.58,75.06,34.22,34.89,67.5A8,8,0,1,0,45.11,79.8Z\"/>", "share-network": "<path d=\"M208,200a32,32,0,1,1-32-32A32,32,0,0,1,208,200ZM176,88a32,32,0,1,0-32-32A32,32,0,0,0,176,88Z\" opacity=\"0.2\"/><path d=\"M176,160a39.89,39.89,0,0,0-28.62,12.09l-46.1-29.63a39.8,39.8,0,0,0,0-28.92l46.1-29.63a40,40,0,1,0-8.66-13.45l-46.1,29.63a40,40,0,1,0,0,55.82l46.1,29.63A40,40,0,1,0,176,160Zm0-128a24,24,0,1,1-24,24A24,24,0,0,1,176,32ZM64,152a24,24,0,1,1,24-24A24,24,0,0,1,64,152Zm112,72a24,24,0,1,1,24-24A24,24,0,0,1,176,224Z\"/>", "wave-sine": "<path d=\"M232,128c-52,110.85-78,55.43-104,0ZM24,128H128C102,72.57,76,17.15,24,128Z\" opacity=\"0.2\"/><path d=\"M239.24,131.4c-22,46.8-41.4,68.6-61.2,68.6-25.1,0-40.73-33.32-57.28-68.6C107.7,103.56,92.9,72,78,72c-16.4,0-36.31,37.21-46.72,59.4a8,8,0,0,1-14.48-6.8C38.71,77.8,58.16,56,78,56c25.1,0,40.73,33.32,57.28,68.6C148.3,152.44,163.1,184,178,184c16.4,0,36.31-37.21,46.72-59.4a8,8,0,0,1,14.48,6.8Z\"/>", "circuitry": "<path d=\"M208,40H48a8,8,0,0,0-8,8V208a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V48A8,8,0,0,0,208,40ZM88,184a16,16,0,1,1,16-16A16,16,0,0,1,88,184Zm80-64a16,16,0,1,1,16-16A16,16,0,0,1,168,120Z\" opacity=\"0.2\"/><path d=\"M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM88,160a8,8,0,1,1-8,8A8,8,0,0,1,88,160ZM48,48H80v97.38a24,24,0,1,0,16,0V115.31l48,48V208H48ZM208,208H160V160a8,8,0,0,0-2.34-5.66L96,92.69V48h32V72a8,8,0,0,0,2.34,5.66l16,16A23.74,23.74,0,0,0,144,104a24,24,0,1,0,24-24,23.74,23.74,0,0,0-10.34,2.35L144,68.69V48h64V208ZM168,96a8,8,0,1,1-8,8A8,8,0,0,1,168,96Z\"/>", "plugs-connected": "<path d=\"M185,127,127,185a24,24,0,0,1-33.94,0L71,162.91A24,24,0,0,1,71,129L129,71a24,24,0,0,1,33.94,0L185,93.09A24,24,0,0,1,185,127Z\" opacity=\"0.2\"/><path d=\"M237.66,18.34a8,8,0,0,0-11.32,0l-52.4,52.41-5.37-5.38a32.05,32.05,0,0,0-45.26,0L100,88.69l-6.34-6.35A8,8,0,0,0,82.34,93.66L88.69,100,65.37,123.31a32,32,0,0,0,0,45.26l5.38,5.37-52.41,52.4a8,8,0,0,0,11.32,11.32l52.4-52.41,5.37,5.38a32.06,32.06,0,0,0,45.26,0L156,167.31l6.34,6.35a8,8,0,0,0,11.32-11.32L167.31,156l23.32-23.31a32,32,0,0,0,0-45.26l-5.38-5.37,52.41-52.4A8,8,0,0,0,237.66,18.34Zm-116.29,161a16,16,0,0,1-22.62,0L76.69,157.25a16,16,0,0,1,0-22.62L100,111.31,144.69,156Zm57.94-57.94h0L156,144.69,111.31,100l23.32-23.31a16,16,0,0,1,22.62,0l22.06,22a16,16,0,0,1,0,22.63ZM88.57,35A8,8,0,0,1,103.43,29l8,20A8,8,0,0,1,96.57,55ZM24.57,93A8,8,0,0,1,35,88.57l20,8A8,8,0,0,1,49,111.43l-20-8A8,8,0,0,1,24.57,93ZM231.43,163a8,8,0,0,1-10.4,4.46l-20-8A8,8,0,1,1,207,144.57l20,8A8,8,0,0,1,231.43,163Zm-64,58.06A8,8,0,0,1,152.57,227l-8-20A8,8,0,0,1,159.43,201Z\"/>", "house-line": "<path d=\"M216,116.69V216H152V152H104v64H40V116.69l82.34-82.35a8,8,0,0,1,11.32,0Z\" opacity=\"0.2\"/><path d=\"M240,208H224V136l2.34,2.34A8,8,0,0,0,237.66,127L139.31,28.68a16,16,0,0,0-22.62,0L18.34,127a8,8,0,0,0,11.32,11.31L32,136v72H16a8,8,0,0,0,0,16H240a8,8,0,0,0,0-16ZM48,120l80-80,80,80v88H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48Zm96,88H112V160h32Z\"/>", "arrows-left-right": "<path d=\"M208,80v96H48V80Z\" opacity=\"0.2\"/><path d=\"M213.66,181.66l-32,32a8,8,0,0,1-11.32-11.32L188.69,184H48a8,8,0,0,1,0-16H188.69l-18.35-18.34a8,8,0,0,1,11.32-11.32l32,32A8,8,0,0,1,213.66,181.66Zm-139.32-64a8,8,0,0,0,11.32-11.32L67.31,88H208a8,8,0,0,0,0-16H67.31L85.66,53.66A8,8,0,0,0,74.34,42.34l-32,32a8,8,0,0,0,0,11.32Z\"/>", "engine": "<path d=\"M248,120v48a8,8,0,0,1-8,8H224l-37.66,37.66a8,8,0,0,1-5.65,2.34H103.31a8,8,0,0,1-5.65-2.34L58.34,174.34A8,8,0,0,1,56,168.69V80a8,8,0,0,1,8-8H180.69a8,8,0,0,1,5.65,2.34L224,112h16A8,8,0,0,1,248,120Z\" opacity=\"0.2\"/><path d=\"M240,104H227.31L192,68.69A15.86,15.86,0,0,0,180.69,64H140V40h24a8,8,0,0,0,0-16H100a8,8,0,0,0,0,16h24V64H64A16,16,0,0,0,48,80v52H24V108a8,8,0,0,0-16,0v64a8,8,0,0,0,16,0V148H48v20.69A15.86,15.86,0,0,0,52.69,180L92,219.31A15.86,15.86,0,0,0,103.31,224h77.38A15.86,15.86,0,0,0,192,219.31L227.31,184H240a16,16,0,0,0,16-16V120A16,16,0,0,0,240,104Zm0,64H224a8,8,0,0,0-5.66,2.34L180.69,208H103.31L64,168.69V80H180.69l37.65,37.66A8,8,0,0,0,224,120h16Z\"/>", "fire-simple": "<path d=\"M208,144a80,80,0,0,1-160,0c0-30.57,14.42-58.26,31-80l33,32,26.27-72C159.86,41.92,208,88.15,208,144Z\" opacity=\"0.2\"/><path d=\"M143.38,17.85a8,8,0,0,0-12.63,3.41l-22,60.41L84.59,58.26a8,8,0,0,0-11.93.89C51,87.53,40,116.08,40,144a88,88,0,0,0,176,0C216,84.55,165.21,36,143.38,17.85ZM128,216a72.08,72.08,0,0,1-72-72c0-22,8.09-44.79,24.06-67.84l26.37,25.58a8,8,0,0,0,13.09-3l22.27-61.07C164.21,58.08,200,97.91,200,144A72.08,72.08,0,0,1,128,216Z\"/>", "atom": "<path d=\"M210.26,210.26c-17.23,17.23-68-5.63-113.46-51.06S28.51,63,45.74,45.74s68,5.63,113.46,51.06S227.49,193,210.26,210.26Z\" opacity=\"0.2\"/><path d=\"M196.12,128c24.65-34.61,37.22-70.38,19.74-87.86S162.61,35.23,128,59.88C93.39,35.23,57.62,22.66,40.14,40.14S35.23,93.39,59.88,128c-24.65,34.61-37.22,70.38-19.74,87.86h0c5.63,5.63,13.15,8.14,21.91,8.14,18.48,0,42.48-11.17,66-27.88C151.47,212.83,175.47,224,194,224c8.76,0,16.29-2.52,21.91-8.14h0C233.34,198.38,220.77,162.61,196.12,128Zm8.43-76.55c7.64,7.64,2.48,32.4-18.52,63.28a300.33,300.33,0,0,0-21.19-23.57A300.33,300.33,0,0,0,141.27,70C172.15,49,196.91,43.8,204.55,51.45ZM176.29,128a289.14,289.14,0,0,1-22.76,25.53A289.14,289.14,0,0,1,128,176.29a289.14,289.14,0,0,1-25.53-22.76A289.14,289.14,0,0,1,79.71,128,298.62,298.62,0,0,1,128,79.71a289.14,289.14,0,0,1,25.53,22.76A289.14,289.14,0,0,1,176.29,128ZM51.45,51.45c2.2-2.21,5.83-3.35,10.62-3.35C73.89,48.1,92.76,55,114.72,70A304,304,0,0,0,91.16,91.16,300.33,300.33,0,0,0,70,114.73C49,83.85,43.81,59.09,51.45,51.45Zm0,153.1C43.81,196.91,49,172.15,70,141.27a300.33,300.33,0,0,0,21.19,23.57A304.18,304.18,0,0,0,114.73,186C83.85,207,59.09,212.2,51.45,204.55Zm153.1,0c-7.64,7.65-32.4,2.48-63.28-18.52a304.18,304.18,0,0,0,23.57-21.19A300.33,300.33,0,0,0,186,141.27C207,172.15,212.19,196.91,204.55,204.55ZM140,128a12,12,0,1,1-12-12A12,12,0,0,1,140,128Z\"/>", "fan": "<path d=\"M136.5,150.45A52,52,0,1,1,33,155.13l71.91-20.54h0A24,24,0,0,0,128,152a23.75,23.75,0,0,0,8.5-1.56Zm-32.19-26.31h0a24,24,0,0,1,29.52-19.42h0L152,32.17a52,52,0,1,0-47.69,92ZM201,105.5a52,52,0,0,0-57.84,3.91h0a24,24,0,0,1,2.06,35.26h0l53.74,52a52,52,0,0,0,2-91.2Z\" opacity=\"0.2\"/><path d=\"M233,135a60,60,0,0,0-89.62-35.45l16.39-65.44a8,8,0,0,0-3.45-8.68A60,60,0,1,0,95.69,128.91L30.82,147.44a8,8,0,0,0-5.8,7.32,60,60,0,0,0,44.42,60.66,60.52,60.52,0,0,0,15.62,2.07,60.07,60.07,0,0,0,59.88-62l48.48,46.92a8,8,0,0,0,9.25,1.35A60,60,0,0,0,233,135Zm-121-7a16,16,0,1,1,16,16A16,16,0,0,1,112,128ZM80,76a44,44,0,0,1,62.75-39.82L127.77,96A32,32,0,0,0,99.85,112.8,43.85,43.85,0,0,1,80,76Zm27,119.57a44,44,0,0,1-65.86-34.43l59.31-16.94A32,32,0,0,0,128,160l.91,0A43.82,43.82,0,0,1,107,195.57Zm106.17-23a43.92,43.92,0,0,1-13,14.14l-44.32-42.89a31.91,31.91,0,0,0-.59-32.57,44,44,0,0,1,57.91,61.32Z\"/>", "drop": "<path d=\"M208,144a80,80,0,0,1-160,0c0-72,80-128,80-128S208,72,208,144Z\" opacity=\"0.2\"/><path d=\"M174,47.75a254.19,254.19,0,0,0-41.45-38.3,8,8,0,0,0-9.18,0A254.19,254.19,0,0,0,82,47.75C54.51,79.32,40,112.6,40,144a88,88,0,0,0,176,0C216,112.6,201.49,79.32,174,47.75ZM128,216a72.08,72.08,0,0,1-72-72c0-57.23,55.47-105,72-118,16.53,13,72,60.75,72,118A72.08,72.08,0,0,1,128,216Zm55.89-62.66a57.6,57.6,0,0,1-46.56,46.55A8.75,8.75,0,0,1,136,200a8,8,0,0,1-1.32-15.89c16.57-2.79,30.63-16.85,33.44-33.45a8,8,0,0,1,15.78,2.68Z\"/>", "cylinder": "<path d=\"M192,60c0,19.88-28.65,36-64,36S64,79.88,64,60s28.65-36,64-36S192,40.12,192,60Z\" opacity=\"0.2\"/><path d=\"M128,16C87.63,16,56,35.33,56,60V196c0,24.67,31.63,44,72,44s72-19.33,72-44V60C200,35.33,168.37,16,128,16Zm0,16c26.49,0,56,11.5,56,28s-29.51,28-56,28S72,76.5,72,60,101.51,32,128,32Zm0,192c-29.83,0-56-13.08-56-28V88c13.1,9.85,33.14,16,56,16s42.9-6.2,56-16V196C184,210.92,157.83,224,128,224Z\"/>", "boat": "<path d=\"M224,125.77V152c0,56-96,80-96,80s-96-24-96-80V125.77a8,8,0,0,1,5.47-7.59L128,88l90.53,30.18A8,8,0,0,1,224,125.77Z\" opacity=\"0.2\"/><path d=\"M221.06,110.59,208,106.23V56a16,16,0,0,0-16-16H136V24a8,8,0,0,0-16,0V40H64A16,16,0,0,0,48,56v50.23l-13.06,4.36A16,16,0,0,0,24,125.77V152c0,61.54,97.89,86.72,102.06,87.76a8,8,0,0,0,3.88,0C134.11,238.72,232,213.54,232,152V125.77A16,16,0,0,0,221.06,110.59ZM64,56H192v44.9L130.53,80.41a8,8,0,0,0-5.06,0L64,100.9Zm152,96c0,24.91-23.68,43-43.55,53.83A228.13,228.13,0,0,1,128,223.72,226.85,226.85,0,0,1,83.81,206C47.6,186.35,40,165.79,40,152V125.77L120,99.1V168a8,8,0,0,0,16,0V99.1l80,26.67Z\"/>"};
const ico = (k) => `<svg class="ph" viewBox="0 0 256 256" aria-hidden="true" fill="currentColor">${PH[k]}</svg>`;
const CHEV_L = '<path d="M165.66,202.34a8,8,0,0,1-11.32,11.32l-80-80a8,8,0,0,1,0-11.32l80-80a8,8,0,0,1,11.32,11.32L91.31,128Z"/>';
const CHEV_R = '<path d="M181.66,133.66l-80,80a8,8,0,0,1-11.32-11.32L164.69,128,90.34,53.66a8,8,0,0,1,11.32-11.32l80,80A8,8,0,0,1,181.66,133.66Z"/>';
const TILES = [
  { A: WIND, ic: 'wind', col: '#3a6fd8', k: [['5,7', 'MW'], ['245', 'm hoch']], sub: 'Rotor, Getriebe, Generator und Trafo in 164 m Höhe.' },
  { A: PV, ic: 'solar-panel', col: '#f2c230', k: [['676', 'Module'], ['300', 'kW']], sub: 'Vom Modul über Strings und Wechselrichter bis ins Netz.' },
  { A: BATT, ic: 'battery-charging-vertical', col: '#5ee6b0', k: [['238', 'MWh'], ['103,5', 'MW']], sub: 'Von der einzelnen Zelle bis zum Umspannwerk, mit Blick zwischen die Elektroden.' },
  { A: GAS, ic: 'flame', col: '#ff8a2a', k: [['604', 'MW'], ['61,5', '%']], sub: 'Gasturbine, Abhitzekessel und Dampfturbine auf einer Welle.' },
  { A: KOHLE, ic: 'factory', col: '#a9713f', k: [['1.012', 'MW'], ['43', '%']], sub: 'Mühlen, Turmkessel, Dampfturbine, Rauchgasreinigung und Kühlturm.' },
  { soon: true, id: 'bhkw', name: 'Blockheizkraftwerk', ic: 'engine', col: '#ffb02e', sub: 'Ein Gasmotor liefert Strom, seine Abwärme heizt Gebäude.' },
  { soon: true, id: 'offshore', name: 'Offshore-Windpark', ic: 'wind', col: '#3a6fd8', sub: 'Große Anlagen im Meer mit Umspannplattform und Seekabel.' },
  { soon: true, id: 'wasserkraft', name: 'Wasserkraftwerk', ic: 'drop', col: '#6cc6ff', sub: 'Fließendes oder gestautes Wasser treibt eine Turbine an.' },
  { soon: true, id: 'geothermie', name: 'Geothermie', ic: 'thermometer-hot', col: '#ff6f91', sub: 'Heißes Wasser aus der Tiefe für Wärme und Strom.' },
  { soon: true, id: 'biomasse', name: 'Biomasse', ic: 'plant', col: '#34c46a', sub: 'Strom und Wärme aus Biogas und Holz.' },
  { soon: true, id: 'pumpspeicher', name: 'Pumpspeicher', ic: 'waves', col: '#22b5c0', sub: 'Zwei Wasserbecken, dazwischen Pumpe und Turbine.' },
  { soon: true, id: 'gasspeicher', name: 'Gasspeicher', ic: 'cylinder', col: '#ff8a2a', sub: 'Lagert Erdgas in Salzkavernen und porösem Gestein.' },
  { soon: true, id: 'lng', name: 'LNG-Terminal', ic: 'boat', col: '#ff8a2a', sub: 'Nimmt flüssiges Erdgas vom Schiff an und macht es wieder gasförmig.' },
  { soon: true, id: 'trafo', name: 'Transformator', ic: 'wave-sine', col: '#b9b4ff', sub: 'Zwei Wicklungen auf einem Eisenkern ändern die Spannung.' },
  { soon: true, id: 'umspannwerk', name: 'Umspannwerk', ic: 'circuitry', col: '#b9b4ff', sub: 'Sammelschienen, Leistungsschalter und Trennschalter verbinden die Netzebenen.' },
  { soon: true, id: 'leitung', name: 'Freileitung und Erdkabel', ic: 'plugs-connected', col: '#b9b4ff', sub: 'Masten, Leiterseile und Isolatoren, daneben das Kabel im Boden.' },
  { soon: true, id: 'ortsnetz', name: 'Ortsnetzstation', ic: 'house-line', col: '#b9b4ff', sub: 'Macht aus Mittelspannung die 400 Volt für die Häuser.' },
  { soon: true, id: 'hgue', name: 'Hochspannungs-Gleichstrom-Übertragung', ic: 'arrows-left-right', col: '#b9b4ff', sub: 'Umrichter und Gleichstromkabel für große Entfernungen.' },
  { soon: true, id: 'waermepumpe', name: 'Wärmepumpe', ic: 'fan', col: '#ff6f91', sub: 'Holt Wärme aus Luft, Erde oder Wasser und hebt sie auf Heiztemperatur.' },
  { soon: true, id: 'elektrolyseur', name: 'Elektrolyseur', ic: 'atom', col: '#6cc6ff', sub: 'Spaltet Wasser mit Strom in Wasserstoff und Sauerstoff.' },
];
/* Bereiche der Technik-Seite: tiles = Kennungen aus TILES in Anzeigereihenfolge. Neue Anlage: Kachel in TILES, Kennung hier eintragen */
const AREAS = [
  { id: 'kraftwerke', name: 'Kraftwerke', ic: 'lightning', col: '#ff8a2a', sub: 'Strom aus Gas und Kohle, unabhängig vom Wetter.', tiles: ['gas', 'kohle'] },
  { id: 'erneuerbare', name: 'Erneuerbare Energien', ic: 'leaf', col: '#57e36b', sub: 'Strom und Wärme aus Wind, Sonne, Wasser, Erde und Biomasse.', tiles: ['wind', 'pv', 'offshore', 'wasserkraft', 'geothermie', 'biomasse'] },
  { id: 'speicher', name: 'Speicher', ic: 'battery-high', col: '#5ee6b0', sub: 'Halten Strom und Gas vorrätig, bis sie gebraucht werden.', tiles: ['batt', 'pumpspeicher', 'gasspeicher', 'lng'] },
  { id: 'netz', name: 'Stromnetz', ic: 'share-network', col: '#b9b4ff', sub: 'Bringt den Strom vom Kraftwerk bis zur Steckdose.', tiles: ['trafo', 'umspannwerk', 'leitung', 'ortsnetz', 'hgue'] },
  { id: 'waerme', name: 'Wärme und Wasserstoff', ic: 'fire-simple', col: '#ff6f91', sub: 'Anlagen, die Heizwärme oder Wasserstoff erzeugen.', tiles: ['waermepumpe', 'bhkw', 'elektrolyseur'] },
];
const tileId = (t) => (t.soon ? t.id : t.A.id);
const areaTiles = (a) => a.tiles.map((id) => TILES.find((t) => tileId(t) === id));
const areaOf = (id) => AREAS.find((a) => a.tiles.includes(id));
const tileHTML = (t, i) => `<button type="button" class="tk-tile${t.soon ? ' soon' : ''}" ${t.soon ? 'disabled' : `data-plant="${t.A.id}"`} style="--c:${t.col};--i:${i}">
            <span class="tk-img">${t.soon ? `<span class="tk-ic">${ico(t.ic)}</span>` : `<img src="assets/technik/${t.A.id}.webp" alt="" loading="lazy" decoding="async"><span class="tk-ic sm">${ico(t.ic)}</span>`}</span>
            <span class="tk-txt">
            <span class="tk-nm">${esc(t.soon ? t.name : t.A.name)}</span>
            <span class="tk-sub">${esc(t.sub)}</span>
            ${t.soon ? '<span class="tk-soon">folgt</span>' : `<span class="tk-k">${t.k.map(([v, u]) => `<span><b>${v}</b> ${u}</span>`).join('')}</span>`}</span>
          </button>`;
const areaHTML = (a, i) => {
  const all = areaTiles(a), live = all.filter((t) => !t.soon), soon = all.filter((t) => t.soon);
  const pic = live.length ? live.map((t) => `<img src="assets/technik/${t.A.id}.webp" alt="" loading="lazy" decoding="async">`).join('') + `<span class="tk-ic sm">${ico(a.ic)}</span>` : `<span class="tk-ic">${ico(a.ic)}</span>`;
  return `<button type="button" class="tk-tile tk-area" data-area="${a.id}" style="--c:${a.col};--i:${i}">
            <span class="tk-img">${pic}</span>
            <span class="tk-txt">
            <span class="tk-nm">${esc(a.name)}</span>
            <span class="tk-sub">${esc(a.sub)}</span>
            <span class="tk-in">${live.map((t) => `<span>${esc(t.A.name)}</span>`).join('')}${soon.length ? `<span class="soon">Folgt: ${esc(soon.map((t) => t.name).join(', '))}</span>` : ''}</span></span>
          </button>`;
};

function page() {
  if (document.getElementById('technik-seite')) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const h = document.documentElement;
  /* Randknopf links (Handy: runder Knopf unten links) */
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'play-btn play-edge play-home tk-edge'; btn.setAttribute('aria-controls', 'technik-seite'); btn.setAttribute('aria-label', 'Technik: Anlagen von innen');
  btn.innerHTML = `<span class="pb-in"><i class="pb-sh"></i></span><svg class="pb-ar" viewBox="0 0 256 256" aria-hidden="true" fill="currentColor">${CHEV_L}</svg>${ico('gear')}<span class="pb-t">Technik</span>`;
  const mqFab = matchMedia('(max-width:720px)');
  const placeBtn = () => { const f = mqFab.matches; btn.classList.toggle('play-edge', !f); btn.classList.toggle('play-home', !f); btn.classList.toggle('pb-fab', f); };
  placeBtn(); mqFab.addEventListener('change', placeBtn);
  document.body.appendChild(btn);

  const pg = document.createElement('div');
  pg.className = 'tk'; pg.id = 'technik-seite'; pg.hidden = true;
  pg.setAttribute('role', 'region'); pg.setAttribute('aria-label', 'Technik: Anlagen von innen');
  pg.innerHTML = `<button class="tk-home play-btn play-edge" type="button" aria-label="Zurück zum Lagebild"><span class="pb-in"><i class="pb-sh"></i></span><span class="pb-t">Lagebild</span><svg class="pb-ar" viewBox="0 0 256 256" aria-hidden="true" fill="currentColor">${CHEV_R}</svg></button>
    <div class="tk-panel">
      <header class="tk-h">
        <button class="tk-ib tk-back" type="button" aria-label="Zurück zur Übersicht" hidden><svg class="ph" viewBox="0 0 256 256" aria-hidden="true" fill="currentColor">${CHEV_L}</svg></button>
        <div class="tk-t"><b>Technik von innen</b><small>Echte Anlagen als 3D-Modell. Jedes Bauteil lässt sich anklicken und wird erklärt.</small></div>
      </header>
      <div class="tk-body">
        <div class="tk-hub tk-areas">${AREAS.map(areaHTML).join('')}</div>
        ${AREAS.map((a) => `<div class="tk-hub" data-hub="${a.id}" hidden>${areaTiles(a).map(tileHTML).join('')}</div>`).join('')}
        <div class="tk-view" hidden></div>
      </div>
    </div>`;
  document.body.appendChild(pg);
  const hubs = [...pg.querySelectorAll('.tk-hub')], vw = pg.querySelector('.tk-view'), back = pg.querySelector('.tk-back'), body = pg.querySelector('.tk-body');
  const titleB = pg.querySelector('.tk-t b'), titleS = pg.querySelector('.tk-t small');
  const T0 = [titleB.textContent, titleS.textContent];
  const mounted = {}; let cur = null, area = null; // cur = offene Anlage, area = offener Bereich

  const setHash = (id) => { const x = '#technik' + (id ? '-' + id : ''); if (location.hash !== x) history.replaceState(null, '', x); };
  /* Ohne Bereich: Übersicht der Bereiche, mit Bereich: dessen Anlagen */
  function showHub(id = null) {
    cur = null; area = id; const a = AREAS.find((x) => x.id === id);
    vw.hidden = true; back.hidden = !a;
    hubs.forEach((x) => { x.hidden = (x.dataset.hub || null) !== id; });
    Object.values(mounted).forEach((m) => { m.card.hidden = true; });
    titleB.textContent = a ? a.name : T0[0]; titleS.textContent = a ? a.sub : T0[1]; body.scrollTop = 0;
    back.setAttribute('aria-label', 'Zurück zur Übersicht');
  }
  function showPlant(id) {
    const t = TILES.find((x) => x.A && x.A.id === id); if (!t) return;
    const a = areaOf(id); cur = id; area = a.id; hubs.forEach((x) => { x.hidden = true; }); vw.hidden = false; back.hidden = false;
    back.setAttribute('aria-label', `Zurück zu ${a.name}`);
    Object.entries(mounted).forEach(([k, m]) => { m.card.hidden = k !== id; });
    if (!mounted[id]) mounted[id] = mountPlant(t.A, vw);
    titleB.textContent = t.A.name; titleS.textContent = t.A.modell; body.scrollTop = 0;
    setHash(id);
  }
  /* id = Bereich oder Anlage */
  const show = (id) => { if (AREAS.some((a) => a.id === id)) { showHub(id); setHash(id); } else showPlant(id); };
  /* Eine Ebene zurück: Anlage → Bereich → Übersicht; der Fokus landet auf der Kachel, aus der man kommt */
  const up = () => {
    const from = cur || area; showHub(cur ? area : null); setHash(area);
    pg.querySelector(`[data-plant="${from}"],[data-area="${from}"]`)?.focus({ preventScroll: true });
  };
  body.addEventListener('click', (e) => { const b = e.target.closest('.tk-tile[data-plant],.tk-tile[data-area]'); if (b) { show(b.dataset.plant || b.dataset.area); back.focus({ preventScroll: true }); } });
  back.addEventListener('click', up);

  /* Fahrt: Hauptseite gleitet nach rechts, Technik-Seite kommt von links, Wärmebild schwenkt mit (gemeinsame Startzeit) */
  const OPEN_MS = 950, CLOSE_MS = 800, EZ = 'cubic-bezier(.55,0,.25,1)';
  const pageEls = () => [...document.body.children].filter((e) => e.id !== 'bg' && e !== pg && !e.classList.contains('pp-max') && !e.classList.contains('skip') && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(e.tagName));
  let fly = [], closing = false;
  const travel = (dir, ms, done) => {
    const W = pg.getBoundingClientRect().width || innerWidth;
    fly.forEach((a) => a.cancel());
    const from = dir > 0 ? 0 : 1, to = dir > 0 ? 1 : 0, o = { duration: RM ? 1 : ms, easing: EZ, fill: 'forwards' };
    const panel = pg.querySelector('.tk-panel');
    fly = pageEls().map((e) => e.animate([{ translate: `${W * from}px 0` }, { translate: `${W * to}px 0` }], o));
    fly.push(pg.animate([{ translate: `${-W * (1 - from)}px 0` }, { translate: `${-W * (1 - to)}px 0` }], o));
    fly.push(panel.animate([{ transform: `scale(${from ? 1 : .94})` }, { transform: `scale(${to ? 1 : .94})` }], o));
    fly.forEach((a) => a.pause());
    Promise.all(fly.map((a) => a.ready)).then(() => requestAnimationFrame(() => {
      const st = document.timeline.currentTime;
      fly.forEach((a) => { a.startTime = st; });
      if (window.bgCam) window.bgCam(-to * W / innerWidth, RM ? 1 : ms, st);
      fly[0].finished.then(done, () => {});
    }));
  };
  const open = (id) => {
    if (!pg.hidden) { if (id) show(id); return; }
    h.classList.add('gm-prep', 'gm-lock', 'gm-mv', 'tk-on');
    pg.hidden = false; pg.style.translate = '-100vw 0';
    showHub(); if (id) show(id); else setHash();
    requestAnimationFrame(() => { pg.style.translate = ''; travel(1, OPEN_MS, () => { h.classList.remove('gm-mv'); }); });
  };
  const close = () => {
    if (pg.hidden || closing) return; closing = true;
    h.classList.add('gm-mv');
    if (location.hash.startsWith('#technik')) history.replaceState(null, '', location.pathname + location.search);
    travel(-1, CLOSE_MS, () => {
      fly.forEach((a) => a.cancel()); fly = [];
      pg.hidden = true; closing = false;
      h.classList.remove('gm-lock', 'gm-mv', 'gm-prep', 'tk-on');
      btn.focus({ preventScroll: true });
    });
  };
  btn.addEventListener('click', () => open());
  pg.querySelector('.tk-home').addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (pg.hidden || e.defaultPrevented || e.key !== 'Escape' || document.querySelector('.pp-max')) return;
    e.preventDefault(); if (cur || area) up(); else close();
  });
  /* Wischen: vom linken Rand nach rechts öffnet, in der Übersicht nach links schließt */
  let sw = null;
  addEventListener('touchstart', (e) => { const t = e.touches[0]; sw = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, edge: t.clientX < 28 } : null; }, { passive: true });
  addEventListener('touchend', (e) => {
    if (!sw) return; const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y; const s0 = sw; sw = null;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    if (pg.hidden && s0.edge && dx > 0 && !document.getElementById('spiele')?.checkVisibility?.()) open();
    else if (!pg.hidden && !cur && dx < 0) close();
  }, { passive: true });
  const fromHash = () => { const m = location.hash.match(/^#technik(?:-(\w+))?$/); if (m) open(m[1]); };
  setTimeout(fromHash, 400);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', page); else page();
