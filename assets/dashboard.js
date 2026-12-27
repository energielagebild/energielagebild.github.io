/* Themen: Das Lagebild beginnt mit der Startseite (alles Aktuelle auf einen Blick, Toms Wunsch, 27.12.2026), danach kommen sechs Themen.
   Immer eines ist zu sehen. Gewechselt wird über die Themenleiste, am PC oben, am Handy unten wie bei Instagram. Den Wechsel selbst
   macht fahreZu() in app.js, die Startseite füllt dort drawStart().
   Neuer Abschnitt: in _src/index.html in das passende <div class="thema"> setzen und hier unter teile eintragen.
   Symbole: Phosphor Icons duotone (MIT). */
window.DASH = (() => {
  'use strict';
  const THEMEN = [
    { id: 'start', name: 'Start', teile: [],
      ic: '<path d="M216,116.69V216H152V152H104v64H40V116.69l82.34-82.35a8,8,0,0,1,11.32,0Z" opacity="0.2"/><path d="M240,208H224V136l2.34,2.34A8,8,0,0,0,237.66,127L139.31,28.68a16,16,0,0,0-22.62,0L18.34,127a8,8,0,0,0,11.32,11.31L32,136v72H16a8,8,0,0,0,0,16H240a8,8,0,0,0,0-16ZM48,120l80-80,80,80v88H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48Zm96,88H112V160h32Z"/>' },
    { id: 'strom', name: 'Strom', teile: [['jetzt', 'Strom heute'], ['system', 'Stromnetz'], ['heatmap', 'Heatmaps']],
      ic: '<path d="M96,240l16-80L48,136,160,16,144,96l64,24Z" opacity="0.2"/><path d="M215.79,118.17a8,8,0,0,0-5-5.66L153.18,90.9l14.66-73.33a8,8,0,0,0-13.69-7l-112,120a8,8,0,0,0,3,13l57.63,21.61L88.16,238.43a8,8,0,0,0,13.69,7l112-120A8,8,0,0,0,215.79,118.17ZM109.37,214l10.47-52.38a8,8,0,0,0-5-9.06L62,132.71l84.62-90.66L136.16,94.43a8,8,0,0,0,5,9.06l52.8,19.8Z"/>' },
    { id: 'verbrauch', name: 'Verbrauch', teile: [['verbrauch', 'Wofür Energie'], ['kraftstoff', 'Tanken & Heizen']],
      ic: '<path d="M216,136v80H40V88l64,48V88l64,48Z" opacity="0.2"/><path d="M116,176a8,8,0,0,1-8,8H80a8,8,0,0,1,0-16h28A8,8,0,0,1,116,176Zm60-8H148a8,8,0,0,0,0,16h28a8,8,0,0,0,0-16Zm64,48a8,8,0,0,1-8,8H24a8,8,0,0,1,0-16h8V88a8,8,0,0,1,12.8-6.4L96,120V88a8,8,0,0,1,12.8-6.4l38.74,29.05L159.1,29.74A16.08,16.08,0,0,1,174.94,16h18.12A16.08,16.08,0,0,1,208.9,29.74l15,105.13s.08.78.08,1.13v72h8A8,8,0,0,1,240,216Zm-77.86-94.4,8.53,6.4h36.11L193.06,32H174.94ZM48,208H208V144H168a8,8,0,0,1-4.8-1.6l-14.4-10.8,0,0L112,104v32a8,8,0,0,1-12.8,6.4L48,104Z"/>' },
    { id: 'maerkte', name: 'Märkte', teile: [['maerkte', 'Versorgung & Märkte']],
      ic: '<path d="M224,64V208H32V48H208A16,16,0,0,1,224,64Z" opacity="0.2"/><path d="M232,208a8,8,0,0,1-8,8H32a8,8,0,0,1-8-8V48a8,8,0,0,1,16,0V156.69l50.34-50.35a8,8,0,0,1,11.32,0L128,132.69,180.69,80H160a8,8,0,0,1,0-16h40a8,8,0,0,1,8,8v40a8,8,0,0,1-16,0V91.31l-58.34,58.35a8,8,0,0,1-11.32,0L96,123.31l-56,56V200H224A8,8,0,0,1,232,208Z"/>' },
    { id: 'zukunft', name: 'Zukunft', teile: [['ausbau', 'Ausbau'], ['stromspeicher', 'Speicher'], ['wasserstoff', 'Wasserstoff'], ['emobil', 'E-Mobilität']],
      ic: '<path d="M120,96a24,24,0,1,1,24-24A24,24,0,0,1,120,96Zm88-16a24,24,0,1,0,24,24A24,24,0,0,0,208,80Zm-56,80a24,24,0,1,0,24,24A24,24,0,0,0,152,160Z" opacity="0.2"/><path d="M184,184a32,32,0,0,1-32,32c-13.7,0-26.95-8.93-31.5-21.22a8,8,0,0,1,15-5.56C137.74,195.27,145,200,152,200a16,16,0,0,0,0-32H40a8,8,0,0,1,0-16H152A32,32,0,0,1,184,184Zm-64-80a32,32,0,0,0,0-64c-13.7,0-26.95,8.93-31.5,21.22a8,8,0,0,0,15,5.56C105.74,60.73,113,56,120,56a16,16,0,0,1,0,32H24a8,8,0,0,0,0,16Zm88-32c-13.7,0-26.95,8.93-31.5,21.22a8,8,0,0,0,15,5.56C193.74,92.73,201,88,208,88a16,16,0,0,1,0,32H32a8,8,0,0,0,0,16H208a32,32,0,0,0,0-64Z"/>' },
    { id: 'news', name: 'News', teile: [['news', 'Nachrichten']],
      ic: '<path d="M224,64V184a16,16,0,0,1-16,16H32a16,16,0,0,0,16-16V64a8,8,0,0,1,8-8H216A8,8,0,0,1,224,64Z" opacity="0.2"/><path d="M88,112a8,8,0,0,1,8-8h80a8,8,0,0,1,0,16H96A8,8,0,0,1,88,112Zm8,40h80a8,8,0,0,0,0-16H96a8,8,0,0,0,0,16ZM232,64V184a24,24,0,0,1-24,24H32A24,24,0,0,1,8,184.11V88a8,8,0,0,1,16,0v96a8,8,0,0,0,16,0V64A16,16,0,0,1,56,48H216A16,16,0,0,1,232,64Zm-16,0H56V184a23.84,23.84,0,0,1-1.37,8H208a8,8,0,0,0,8-8Z"/>' },
    { id: 'welt', name: 'Welt', teile: [['europa', 'Europa'], ['weltenergie', 'Energie der Welt'], ['recht', 'Recht & Regeln'], ['glossar', 'Glossar'], ['quellen', 'Quellen & Anzeige']],
      ic: '<path d="M213.09,172.48a96,96,0,0,1-80.41,51.41l3.17-16.44a8,8,0,0,0-2-6.95l-19.74-20.33a8,8,0,0,1-1.44-8.69l13.7-30.74a8,8,0,0,1,8.38-4.67l22.82,3.08a8.11,8.11,0,0,1,3.12,1.11ZM116.71,95,129,88.24a7.46,7.46,0,0,0,1.5-1.07l26.91-24.33A8,8,0,0,0,159,53l-10.5-18.81A96.62,96.62,0,0,0,128,32,95.61,95.61,0,0,0,67.78,53.23L56,81.08A8,8,0,0,0,55.88,87l11.5,30.67a8,8,0,0,0,5.81,5l2.69.58L89.2,100a8,8,0,0,1,6.94-4h16.71A7.9,7.9,0,0,0,116.71,95Z" opacity="0.2"/><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm88,104a87.62,87.62,0,0,1-6.4,32.94l-44.7-27.49a15.92,15.92,0,0,0-6.24-2.23l-22.82-3.08a16.11,16.11,0,0,0-16,7.86h-8.72l-3.8-7.86a15.91,15.91,0,0,0-11-8.67l-8-1.73L96.14,104h16.71a16.06,16.06,0,0,0,7.73-2l12.25-6.76a16.62,16.62,0,0,0,3-2.14l26.91-24.34A15.93,15.93,0,0,0,166,49.1l-.36-.65A88.11,88.11,0,0,1,216,128ZM143.31,41.34,152,56.9,125.09,81.24,112.85,88H96.14a16,16,0,0,0-13.88,8l-8.73,15.23L63.38,84.19,74.32,58.32a87.87,87.87,0,0,1,69-17ZM40,128a87.53,87.53,0,0,1,8.54-37.8l11.34,30.27a16,16,0,0,0,11.62,10l21.43,4.61L96.74,143a16.09,16.09,0,0,0,14.4,9h1.48l-7.23,16.23a16,16,0,0,0,2.86,17.37l.14.14L128,205.94l-1.94,10A88.11,88.11,0,0,1,40,128Zm102.58,86.78,1.13-5.81a16.09,16.09,0,0,0-4-13.9,1.85,1.85,0,0,1-.14-.14L120,174.74,133.7,144l22.82,3.08,45.72,28.12A88.18,88.18,0,0,1,142.58,214.78Z"/>' }
  ];
  const $ = (s) => document.querySelector(s), $$ = (s) => document.querySelectorAll(s);
  const svg = (p) => `<svg class="ph" viewBox="0 0 256 256" aria-hidden="true" fill="currentColor">${p}</svg>`;
  const esc = (s) => s.replace(/&/g, '&amp;');
  const ziel = (t) => (t.teile.length ? '#' + t.teile[0][0] : '#top');

  $('#tabs').innerHTML = THEMEN.map((t) => `<a href="${ziel(t)}" data-thema="${t.id}">${svg(t.ic)}<span>${t.name}</span></a>`).join('');
  /* Sprungmarken zu den Abschnitten eines Themas */
  THEMEN.forEach((t) => { const n = $(`nav.teile[data-teile="${t.id}"]`); if (n) n.innerHTML = t.teile.map(([id, name]) => `<a href="#${id}">${esc(name)}</a>`).join(''); });

  /* zeigt ein Thema an; true, wenn es vorher nicht zu sehen war */
  const zeige = (id) => {
    if ($('.thema.an').dataset.thema === id) return false;
    $$('.thema').forEach((x) => x.classList.toggle('an', x.dataset.thema === id)); markiere(id); teilBald(); return true;
  };
  const markiere = (id) => $$('#tabs a').forEach((a) => { const on = a.dataset.thema === id; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  markiere($('.thema.an').dataset.thema);

  /* Handy: runde Knöpfe beim Lesen aus dem Weg (dashboard.css). Oben und am Ende sind sie da, beim Zurückscrollen für drei Sekunden. */
  let yWende = 0, yAlt = 0, fabUhr = 0;
  addEventListener('scroll', () => {
    const y = scrollY, k = document.documentElement.classList; if ((y > yAlt) !== (yAlt > yWende)) yWende = yAlt; yAlt = y;
    const rand = y < 40 || y + innerHeight > document.documentElement.scrollHeight - 60;
    if (rand || y < yWende - 16) { k.remove('fab-weg'); clearTimeout(fabUhr); if (!rand) fabUhr = setTimeout(() => k.add('fab-weg'), 3000); } else if (y > yWende + 16) k.add('fab-weg');
  }, { passive: true });

  /* Handy: Die Sprungmarken bleiben beim Lesen oben stehen und zeigen, welcher Abschnitt gerade zu sehen ist (Toms Wunsch, 27.12.2026; dashboard.css).
     Am PC scrollen sie mit, dort ist keine markiert. */
  const schmal = matchMedia('(max-width:720px)');
  let teilBild = 0;
  const teil = (id) => {
    const n = $('.thema.an .teile'); if (!n) return;
    n.querySelectorAll('a').forEach((a) => {
      const on = a.hash === '#' + id; if (on === a.classList.contains('on')) return;
      a.classList.toggle('on', on); if (!on) { a.removeAttribute('aria-current'); return; }
      a.setAttribute('aria-current', 'true'); n.scrollTo({ left: a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    });
  };
  const teilPruefen = () => {
    teilBild = 0; const n = $('.thema.an .teile'); if (!n) return;
    if (!schmal.matches) { n.classList.remove('fest'); teil(''); return; }
    const b = n.getBoundingClientRect(), oben = parseFloat(getComputedStyle(n).top) || 0;
    n.classList.toggle('fest', scrollY > 0 && b.top <= oben + 1);
    if (document.documentElement.classList.contains('fahrt')) return; /* unterwegs nicht jeden Abschnitt aufleuchten lassen */
    const ids = [...n.querySelectorAll('a')].map((a) => a.hash.slice(1));
    const ende = scrollY > 0 && scrollY + innerHeight > document.documentElement.scrollHeight - 4;
    teil(ende ? ids[ids.length - 1] : ids.filter((id) => document.getElementById(id).getBoundingClientRect().top <= b.bottom + innerHeight * .25).pop() || ids[0]);
  };
  const teilBald = () => { teilBild = teilBild || requestAnimationFrame(teilPruefen); };
  addEventListener('scroll', teilBald, { passive: true }); ['resize', 'fahrt-ende'].forEach((e) => addEventListener(e, teilBald));
  $$('.teile').forEach((n) => n.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && schmal.matches) teil(a.hash.slice(1)); }));

  /* Veränderungen sind überall grün oder rot (Toms Wunsch, 27.12.2026): Grün ist die günstige Richtung, also mehr Ökostrom oder Gasvorrat, aber
     sinkende Preise, weniger Verbrauch und weniger CO₂. gut = 1: mehr ist günstig, gut = -1: weniger ist günstig. */
  const klasse = (v, gut) => (!v || !gut ? 't-neutral' : v * gut > 0 ? 't-gut' : 't-schlecht');
  /* Text mit eingefärbten Zahlen, die ein Vorzeichen tragen, etwa „+2,2 % zum Vorjahr, 60 % Industrie“ */
  const abw = (text, gut) => {
    const f = document.createDocumentFragment(); let z = 0;
    for (const m of (text || '').matchAll(/(^|[\s(])([+−-])(\d[\d.,]*\d|\d)([\s\u00a0](?:%|Pp\.?|TWh|Mt|ct))?/g)) {
      const a = m.index + m[1].length, b = document.createElement('span'), v = parseFloat(m[3].replace(/\./g, '').replace(',', '.')) * (m[2] === '+' ? 1 : -1);
      b.className = klasse(v, gut); b.textContent = (v < 0 ? '−' : '+') + m[3] + (m[4] ? '\u00a0' + m[4].trim() : ''); f.append(text.slice(z, a), b); z = m.index + m[0].length;
    }
    f.append((text || '').slice(z)); return f;
  };
  /* Symbol für den Weg zurück zum Lagebild, auf den Randknöpfen von Technik und Spielen (statt des Wortes, Toms Wunsch, 27.12.2026) */
  const lagebild = svg('<path d="M224,56V176a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V56a8,8,0,0,1,8-8H216A8,8,0,0,1,224,56Z" opacity="0.2"/><path d="M216,40H136V24a8,8,0,0,0-16,0V40H40A16,16,0,0,0,24,56V176a16,16,0,0,0,16,16H79.36L57.75,219a8,8,0,0,0,12.5,10l29.59-37h56.32l29.59,37a8,8,0,1,0,12.5-10l-21.61-27H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,136H40V56H216V176ZM104,120v24a8,8,0,0,1-16,0V120a8,8,0,0,1,16,0Zm32-16v40a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Zm32-16v56a8,8,0,0,1-16,0V88a8,8,0,0,1,16,0Z"/>');
  return { zeige, klasse, abw, lagebild };
})();
