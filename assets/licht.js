/* Energie-Lagebild – Dark Mode und Light Mode (Toms Wunsch, 28.12.2026).
   Dunkel ist die Grundform. Hell setzt die Klasse „hell“ am html: Schwarz und Weiß sind getauscht, die Datenfarben behalten Farbton und Bedeutung.
   Farben dazu: licht.css (Seite), readColors() in app.js (Grafiken), uHell in bg.js und glass.js (Blitze und Glas).
   Läuft als erstes Skript im Kopf, damit die Seite nie in der falschen Fassung aufblitzt.
   Schalter: LICHT.knopf(eltern, vor) baut einen, LICHT.haken(checkbox) verbindet ein Kästchen. Nach jedem Wechsel feuert window das Ereignis „licht“. */
window.LICHT = (() => {
  'use strict';
  const root = document.documentElement, KEY = 'lagebild-licht', schalter = new Set();
  let hell = false, laeuft = false;
  try { hell = localStorage.getItem(KEY) === 'hell'; } catch { /* privat */ }
  const stellen = () => schalter.forEach((b) => { if (b.type === 'checkbox') b.checked = hell; else { b.setAttribute('aria-checked', String(hell)); b.title = hell ? 'Zum Dark Mode wechseln' : 'Zum Light Mode wechseln'; } });
  const setzen = () => {
    root.classList.toggle('hell', hell);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = hell ? '#ffffff' : '#000000';
    stellen();
  };
  setzen(); document.addEventListener('DOMContentLoaded', setzen);
  const ruhig = () => { if (window.RUHE) return RUHE.an; try { return matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('lagebild-motion') === 'off'; } catch { return false; } };
  const anwenden = () => { setzen(); dispatchEvent(new Event('licht')); };

  /* Der Wechsel fließt: Vom Schalter aus läuft die neue Fassung mit breitem, weichem Rand über den ganzen Bildschirm.
     Der Browser hält dafür ein Bild der alten Fassung fest (View Transitions), die neue läuft darunter schon live, samt Blitzen.
     Ohne View Transitions gehen die Farben selbst weich ineinander über (Klasse licht-weich). */
  const wechsel = (von) => {
    if (laeuft) return; laeuft = true; hell = !hell; stellen();
    /* erst gleitet der Schalter hinüber, dann folgt die Seite: Das Neuzeichnen hielte ihn sonst mitten im Weg an */
    if (ruhig()) blenden(von); else setTimeout(() => blenden(von), 260);
  };
  const blenden = (von) => {
    try { localStorage.setItem(KEY, hell ? 'hell' : 'dunkel'); } catch { /* privat */ }
    const fertig = () => { laeuft = false; root.classList.remove('licht-welle', 'licht-weich'); };
    if (ruhig()) { anwenden(); fertig(); return; }
    if (!document.startViewTransition) { root.classList.add('licht-weich'); anwenden(); setTimeout(fertig, 1000); return; }
    const r = von && von.getBoundingClientRect(), da = r && r.width, x = da ? r.left + r.width / 2 : innerWidth / 2, y = da ? r.top + r.height / 2 : 0;
    root.classList.add('licht-welle');
    /* Grafiken, die ihre Daten erst holen, bekommen einen Augenblick, bevor das neue Bild aufgenommen wird */
    const vt = document.startViewTransition(async () => { anwenden(); await new Promise((ok) => setTimeout(ok, 40)); });
    vt.ready.then(() => {
      /* der Verlauf ist bis 55 % voll deckend, erst danach weich: am Ende muss dieser Kern die fernste Ecke erreichen */
      const weit = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) / .55 + 40;
      const bild = (d) => ({ maskSize: `${2 * d}px ${2 * d}px`, webkitMaskSize: `${2 * d}px ${2 * d}px`, maskPosition: `${x - d}px ${y - d}px`, webkitMaskPosition: `${x - d}px ${y - d}px` });
      root.animate([bild(0), bild(weit)], { duration: 1300, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'both', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
    vt.finished.then(fertig, fertig);
  };

  const SONNE = '<svg viewBox="0 0 256 256" aria-hidden="true" fill="currentColor"><path d="M120,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm72,88a64,64,0,1,1-64-64A64.07,64.07,0,0,1,192,128Zm-16,0a48,48,0,1,0-48,48A48.05,48.05,0,0,0,176,128ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-16-16A8,8,0,0,0,42.34,53.66Zm0,116.68-16,16a8,8,0,0,0,11.32,11.32l16-16a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l16-16a8,8,0,0,0-11.32-11.32l-16,16A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32-11.32ZM48,128a8,8,0,0,0-8-8H16a8,8,0,0,0,0,16H40A8,8,0,0,0,48,128Zm80,80a8,8,0,0,0-8,8v24a8,8,0,0,0,16,0V216A8,8,0,0,0,128,208Zm112-88H216a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Z"/></svg>';
  const MOND = '<svg viewBox="0 0 256 256" aria-hidden="true" fill="currentColor"><path d="M233.54,142.23a8,8,0,0,0-8-2,88.08,88.08,0,0,1-109.8-109.8,8,8,0,0,0-10-10,104.84,104.84,0,0,0-52.91,37A104,104,0,0,0,136,224a103.09,103.09,0,0,0,62.52-20.88,104.84,104.84,0,0,0,37-52.91A8,8,0,0,0,233.54,142.23ZM188.9,190.34A88,88,0,0,1,65.66,67.11a89,89,0,0,1,31.4-26A106,106,0,0,0,96,56,104.11,104.11,0,0,0,200,160a106,106,0,0,0,14.92-1.06A89,89,0,0,1,188.9,190.34Z"/></svg>';
  /* neuer Schalter in eltern, vor dem Element vor (ohne: ans Ende) */
  const knopf = (eltern, vor = null, klasse = '') => {
    if (!eltern) return null; const b = document.createElement('button');
    b.type = 'button'; b.className = 'lichts ' + klasse; b.setAttribute('role', 'switch'); b.setAttribute('aria-label', 'Light Mode'); b.innerHTML = `<i>${MOND}${SONNE}</i>`;
    b.addEventListener('click', (e) => { e.stopPropagation(); wechsel(b); }); eltern.insertBefore(b, vor); schalter.add(b); setzen(); return b;
  };
  const haken = (b) => { if (!b) return; schalter.add(b); b.addEventListener('change', () => { if (laeuft) { b.checked = hell; return; } wechsel(b.closest('label') || b); }); setzen(); };
  return { get hell() { return hell; }, knopf, haken };
})();
