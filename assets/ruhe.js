/* Energie-Lagebild – alle Animationen aus (Toms Wunsch, 28.12.2026).
   „Aus“ setzt die Klasse „still“ am html (ruhe.css hält alle CSS-Animationen und Übergänge an) und feuert auf window das Ereignis „ruhe“:
   bg.js zeigt die Blitze scharf und ohne Leuchten, app.js, waermefluss.js, laufband.js, games.js und die 3D-Anlagen halten an.
   Gemerkt in localStorage (lagebild-motion). Ohne eigene Wahl gilt die Einstellung des Geräts („Bewegung reduzieren“).
   Neue Animationen müssen RUHE.an beachten. Knopf: RUHE.knopf(eltern, vor, klasse), Kästchen „Animationen“: RUHE.haken(checkbox). */
window.RUHE = (() => {
  'use strict';
  const root = document.documentElement, KEY = 'lagebild-motion', schalter = new Set();
  let wahl = null; try { wahl = localStorage.getItem(KEY); } catch { /* privat */ }
  let an = wahl ? wahl === 'off' : matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* Pause und Abspielen: Phosphor Icons duotone (MIT) */
  const svg = (a, b) => `<svg class="ph" viewBox="0 0 256 256" aria-hidden="true" fill="currentColor"><path d="${a}" opacity="0.2"/><path d="${b}"/></svg>`;
  const PAUSE = svg('M208,48V208a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V48a8,8,0,0,1,8-8h40A8,8,0,0,1,208,48ZM96,40H56a8,8,0,0,0-8,8V208a8,8,0,0,0,8,8H96a8,8,0,0,0,8-8V48A8,8,0,0,0,96,40Z', 'M200,32H160a16,16,0,0,0-16,16V208a16,16,0,0,0,16,16h40a16,16,0,0,0,16-16V48A16,16,0,0,0,200,32Zm0,176H160V48h40ZM96,32H56A16,16,0,0,0,40,48V208a16,16,0,0,0,16,16H96a16,16,0,0,0,16-16V48A16,16,0,0,0,96,32Zm0,176H56V48H96Z');
  const START = svg('M228.23,134.69,84.15,222.81A8,8,0,0,1,72,216.12V39.88a8,8,0,0,1,12.15-6.69l144.08,88.12A7.82,7.82,0,0,1,228.23,134.69Z', 'M232.4,114.49,88.32,26.35a16,16,0,0,0-16.2-.3A15.86,15.86,0,0,0,64,39.87V216.13A15.94,15.94,0,0,0,80,232a16.07,16.07,0,0,0,8.36-2.35L232.4,141.51a15.81,15.81,0,0,0,0-27ZM80,215.94V40l143.83,88Z');
  const stellen = () => schalter.forEach((b) => {
    if (b.type === 'checkbox') { b.checked = !an; return; }
    b.innerHTML = an ? START : PAUSE; b.title = an ? 'Animationen einschalten' : 'Animationen ausschalten'; b.setAttribute('aria-label', b.title);
  });
  root.classList.toggle('still', an);
  const setze = (x) => {
    if (x === an) return; an = x; try { localStorage.setItem(KEY, an ? 'off' : 'on'); } catch { /* privat */ }
    root.classList.toggle('still', an); stellen(); dispatchEvent(new Event('ruhe'));
  };
  const knopf = (eltern, vor = null, klasse = '') => {
    if (!eltern) return null; const b = document.createElement('button'); b.type = 'button'; b.className = 'ruhe-k ' + klasse;
    b.addEventListener('click', (e) => { e.stopPropagation(); setze(!an); }); eltern.insertBefore(b, vor); schalter.add(b); stellen(); return b;
  };
  const haken = (b) => { if (!b) return; schalter.add(b); b.addEventListener('change', () => setze(!b.checked)); stellen(); };
  return { get an() { return an; }, setze, knopf, haken };
})();
