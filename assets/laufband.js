/* Laufband am unteren, am Handy am oberen Rand, wie bei Nachrichtensendern. app.js übergibt den Inhalt mit zeige(), sobald neue Daten da sind.
   Der Streifen enthält den Inhalt dreimal und läuft um genau ein Drittel, dadurch schließt er ohne Naht an und hat links wie rechts
   genug Vorrat für den Seitenwechsel: Er liegt über Technik-Seite, Lagebild und Spiele-Seite, die Kamera fährt an ihm entlang (bandCam).
   Bewegt wird nur transform, das übernimmt die Grafikkarte. */
const TEMPO = 55; // Pixel je Sekunde
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
let box, sicht, streifen, lauf = null, opt = {}, gruppen = [], stand = '', ruhe = 0, fahrt = null;
const gruende = new Set(); // was das Band gerade anhält: Maus, Finger, Tastatur

const takt = () => { if (lauf) { if (gruende.size) lauf.pause(); else lauf.play(); } };
const halt = (g) => { if (!gruende.has(g)) { gruende.add(g); takt(); } };
const weiter = (g) => { if (gruende.delete(g)) takt(); };
/* Toms Wunsch (29.12.2026): Das Band steht nur, solange der Zeiger darauf ist. Browser melden das Verlassen nicht immer,
   deshalb wird, solange es wegen der Maus steht, zusätzlich nachgesehen, ob der Zeiger wirklich noch darauf ist. */
let blick = 0;
const mausWeg = () => { clearInterval(blick); blick = 0; weiter('maus'); };
const mausDa = () => { halt('maus'); if (!blick) blick = setInterval(() => { if (!sicht.matches(':hover')) mausWeg(); }, 300); };

function eintrag(x, kopie) {
  const b = el('button', 'lb-e'); b.type = 'button'; b.tabIndex = kopie ? -1 : 0; b._los = x.los;
  if (x.t) { b.append(el('span', 'lb-t', x.t), el('small', null, x.q)); return b; }
  const w = el('b', null, x.w); if (x.hz) w.dataset.hz = '';
  b.append(el('span', 'lb-n', x.n), w); if (x.v) b.append(el('i', x.cls, (x.cls === 'auf' ? '▲ ' : x.cls === 'ab' ? '▼ ' : '') + x.v));
  return b;
}
function teil(mal, kopie) {
  const h = el('div', 'lb-h'); if (kopie) h.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < mal; i++) gruppen.forEach(([name, l]) => { const g = el('div', 'lb-g'); g.dataset.gruppe = name; g.append(el('span', 'lb-k', name), ...l.map((x) => eintrag(x, kopie || i > 0))); h.append(g); });
  return h;
}
/* Neue Daten ändern Breiten und Schlagzeilen. Ein Eintrag, der gerade zu sehen ist, bleibt deshalb genau an seiner Stelle, der Rest ordnet sich um ihn. */
const name = (b) => b.firstChild.textContent;
const imBild = () => [...streifen.querySelectorAll('.lb-e')].map((b) => [name(b), b.getBoundingClientRect()]).filter(([, r]) => r.right > 0 && r.left < innerWidth).map(([n, r]) => [n, r.left]);
function festhalten(vorher) {
  const alle = [...streifen.querySelectorAll('.lb-e')];
  for (const [n, x] of vorher) {
    const weg = alle.filter((b) => name(b) === n).map((b) => b.getBoundingClientRect().left - x); if (!weg.length) continue;
    const dx = weg.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)), d = lauf.effect.getTiming().duration;
    lauf.currentTime = (((lauf.currentTime + dx / TEMPO * 1000) % d) + d) % d; return;
  }
}
function baue() {
  /* Stelle merken, damit neue Daten das Band nicht zurückspringen lassen */
  const vorher = lauf ? imBild() : [];
  const alt = streifen.firstChild ? streifen.firstChild.offsetWidth : 0, weg = lauf && alt ? (lauf.currentTime || 0) / 1000 * TEMPO % alt : 0;
  if (lauf) { lauf.cancel(); lauf = null; }
  streifen.replaceChildren(teil(1, false));
  const breite = streifen.firstChild.offsetWidth; if (!breite) return;
  /* Ein Teil ist mindestens zwei Bildschirme breit, sonst reicht der Vorrat bei der Fahrt nicht */
  const mal = Math.ceil(2 * sicht.clientWidth / breite);
  streifen.replaceChildren(teil(mal, true), teil(mal, false), teil(mal, true));
  const w = streifen.firstChild.offsetWidth;
  lauf = streifen.animate([{ transform: 'translate3d(calc(-100% / 3),0,0)' }, { transform: 'translate3d(calc(-200% / 3),0,0)' }], { duration: w / TEMPO * 1000, iterations: Infinity });
  lauf.currentTime = Math.min(weg, w - 1) / TEMPO * 1000; festhalten(vorher); takt();
}
/* Seitenwechsel (games.js, kraftwerk.js): Die Kamera rückt dx Pixel nach rechts, der Streifen gleitet mit derselben Startzeit und Kurve
   vorbei wie die Seiten und läuft dabei weiter. Am Ziel geht der Weg in die Laufzeit über, der Streifen wird also nie neu aufgebaut. */
function einrasten() {
  if (!fahrt) return; const { a, dx } = fahrt; fahrt = null; a.cancel(); if (!lauf) return;
  const d = lauf.effect.getTiming().duration; lauf.currentTime = ((((lauf.currentTime || 0) + dx / TEMPO * 1000) % d) + d) % d;
}
window.bandCam = (dx, ms, st) => {
  einrasten(); if (!lauf) return;
  const a = streifen.animate([{ translate: '0 0' }, { translate: `${-dx}px 0` }], { duration: ms, easing: 'cubic-bezier(.55,0,.25,1)', fill: 'forwards' });
  a.startTime = st; fahrt = { a, dx }; a.finished.then(() => { if (fahrt && fahrt.a === a) einrasten(); }, () => {});
};
/* Ein Eintrag führt zu seinem Thema im Lagebild. Sind Technik oder Spiele offen, fährt die Kamera erst zurück. */
function hin(los) {
  const h = document.documentElement; if (!h.classList.contains('gm-lock')) { los(); return; }
  const mo = new MutationObserver(() => { if (h.classList.contains('gm-lock')) return; mo.disconnect(); los(); });
  mo.observe(h, { attributeFilter: ['class'] }); dispatchEvent(new CustomEvent('zum-lagebild'));
}
/* Ohne Inhalt oder bei ausgeschalteten Animationen verschwindet das Band, sein Platz wird frei */
function sichtbar() { const an = gruppen.length > 0 && !opt.still; document.documentElement.classList.toggle('band-an', an); box.hidden = !an; return an; }
export function zeige(g) {
  gruppen = g; if (!box) return;
  if (!sichtbar()) return;
  /* Aktionen immer erneuern, neu aufbauen nur bei neuem Inhalt; die Frequenz läuft getrennt */
  const neu = JSON.stringify(g.map(([n, l]) => [n, l.map((x) => [x.n, x.t, x.hz ? '' : x.w, x.v])]));
  if (neu === stand && streifen.firstChild) { const l = g.flatMap(([, x]) => x); streifen.querySelectorAll('.lb-e').forEach((b, i) => { b._los = l[i % l.length].los; }); return; }
  stand = neu; baue();
}
export function frequenz(txt) { if (streifen) streifen.querySelectorAll('[data-hz]').forEach((n) => { n.textContent = txt + ' Hz'; }); }

function ziehen() {
  let x0 = 0, zeit0 = 0, id = null, weit = false;
  sicht.addEventListener('pointerdown', (e) => { if (e.button) return; id = e.pointerId; x0 = e.clientX; weit = false; clearTimeout(ruhe); halt('finger'); zeit0 = lauf ? lauf.currentTime || 0 : 0; });
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return; if (e.pointerType === 'mouse' && !e.buttons) { los(e); return; } /* Loslassen wurde nicht gemeldet, etwa wegen eines Kontextmenüs */
    if (!lauf) return; const dx = e.clientX - x0; if (!weit && Math.abs(dx) < 7) return; weit = true;
    const d = lauf.effect.getTiming().duration; lauf.currentTime = (((zeit0 - dx / TEMPO * 1000) % d) + d) % d;
  });
  const los = (e) => { if (e.pointerId !== id) return; id = null; clearTimeout(ruhe); /* nach dem Loslassen kurz stehen lassen, zum Lesen */ ruhe = setTimeout(() => weiter('finger'), e.pointerType === 'mouse' ? 0 : 2500); };
  addEventListener('pointerup', los); addEventListener('pointercancel', los);
  sicht.addEventListener('click', (e) => { const b = e.target.closest('.lb-e'); if (!b || weit) { weit = false; return; } if (!e.detail) weiter('taste'); /* mit der Eingabetaste gewählt */ if (b._los) hin(b._los); });
  sicht.addEventListener('mousedown', (e) => e.preventDefault()); /* Fokus bleibt, wo er war: Beim Stromwort soll die Eingabetaste weiter dem Spiel gehören */
  sicht.addEventListener('dragstart', (e) => e.preventDefault());
}

export function still(x) {
  if (!!opt.still === x) return; opt.still = x; if (!box) return;
  if (fahrt) { const { a } = fahrt; fahrt = null; a.cancel(); }
  if (sichtbar()) { baue(); return; }
  if (lauf) { lauf.cancel(); lauf = null; } stand = ''; mausWeg(); gruende.clear(); clearTimeout(ruhe);
}
export function start(o) {
  opt = o;
  const css = el('link'); css.rel = 'stylesheet'; css.href = new URL('laufband.css', import.meta.url).href; css.onload = () => { if (!box.hidden) baue(); }; document.head.append(css);
  box = el('aside', 'lb'); box.id = 'laufband'; box.hidden = true; box.setAttribute('aria-label', 'Laufband mit Live-Werten, Aktienkursen und Schlagzeilen');
  sicht = el('div', 'lb-s'); streifen = el('div', 'lb-b'); sicht.append(streifen);
  box.append(sicht); document.body.append(box);
  ['pointerenter', 'pointermove'].forEach((t) => sicht.addEventListener(t, (e) => { if (e.pointerType === 'mouse') mausDa(); })); ['pointerleave', 'mouseleave'].forEach((t) => sicht.addEventListener(t, mausWeg));
  /* Bewegt sich die Maus woanders, hält auch ein mit der Tastatur angesteuerter Eintrag das Band nicht mehr an */
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !box.contains(e.target)) { mausWeg(); weiter('taste'); } }, { passive: true, capture: true });
  sicht.addEventListener('focusin', (e) => { if (!e.target.matches(':focus-visible')) return; halt('taste'); zeigeFokus(e.target); }); sicht.addEventListener('focusout', () => { sicht.scrollLeft = 0; weiter('taste'); });
  /* Wischen am Band wechselt nicht die Seite, Tasten am Band bedienen kein Spiel */
  ['touchstart', 'touchend'].forEach((t) => box.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
  ziehen();
  let b = innerWidth; addEventListener('resize', () => { if (innerWidth === b) return; b = innerWidth; if (!box.hidden) baue(); });
}
/* Mit der Tastatur angesteuerte Einträge ins Bild holen */
function zeigeFokus(b) { if (!lauf) return; sicht.scrollLeft = 0; const d = lauf.effect.getTiming().duration; lauf.currentTime = Math.max(0, Math.min(d - 1, (b.getBoundingClientRect().left - b.closest('.lb-h').getBoundingClientRect().left - 40) / TEMPO * 1000)); }
