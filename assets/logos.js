/* Firmenlogos für Lagebild und Technik-Seite. Dateien: assets/logos/<id>.webp, gebaut mit scripts/build_logos.py.
   Gezeigt wird die Form als Maske in der Schriftfarbe, damit alle Logos auf dunklem Grund lesbar und ruhig bleiben.
   Neues Logo: Datei bauen und hier eintragen: id: [Name, Breite ÷ Höhe, Muster für Firmennamen in Daten und Texten]. */
window.LOGOS = (() => {
  const L = {
    amprion: ['Amprion', 2.15, /\bAmprion\b/],
    tennet: ['TenneT', 5.51, /\bTenneT\b/i],
    '50hertz': ['50Hertz', 3.78, /\b50 ?Hertz\b/i],
    transnetbw: ['TransnetBW', 8.31, /\bTransnet ?BW\b/i],
    rwe: ['RWE', 3.48, /\bRWE\b/],
    leag: ['LEAG', 4.89, /\bLEAG\b|Lausitz Energie/],
    enbw: ['EnBW', 5.70, /\bEnBW\b/],
    vattenfall: ['Vattenfall', 6.46, /\bVattenfall\b/],
    swd: ['Stadtwerke Düsseldorf', 3.90, /Stadtwerke Düsseldorf/],
    basf: ['BASF', 5.26, /\bBASF\b/],
    volkswagen: ['Volkswagen', 1.00, /\bVolkswagen\b|\bVW\b/],
    siemens: ['Siemens', 6.00, /\bSiemens\b(?! Energy)|\bS[GS]T5-|\bSICAM\b/],
    nordex: ['Nordex', 4.33, /\bNordex\b/],
    byd: ['BYD', 5.19, /\bBYD\b/],
    ecostor: ['ECO STOR', 4.00, /\bECO ?STOR\b/],
    ksb: ['KSB', 3.51, /\bKSB\b/],
    huawei: ['Huawei', 1.33, /\bHuawei\b/],
    jinko: ['JinkoSolar', 2.98, /\bJinko ?Solar\b/i],
    shell: ['Shell', 1.08, /\bShell\b/],
    equinor: ['Equinor', 2.53, /\bEquinor\b/],
    oge: ['OGE', 3.21, /\bOGE\b|Open Grid Europe/],
    ontras: ['ONTRAS', 7.30, /\bONTRAS\b/i],
    gasunie: ['Gasunie', 4.57, /\bGasunie\b/],
    thyssengas: ['Thyssengas', 4.72, /\bThyssengas\b/],
    gascade: ['GASCADE', 0.99, /\bGASCADE\b/i],
    bayernets: ['bayernets', 3.69, /\bbayernets\b/i],
    nowega: ['Nowega', 3.81, /\bNowega\b/],
    gtg: ['GTG Nord', 1.08, /\bGTG Nord\b/],
    terranets: ['terranets bw', 3.81, /\bterranets\b/i],
    fluxys: ['Fluxys', 2.51, /\bFluxys\b/],
    natran: ['NaTran Deutschland', 2.80, /\bNaTran\b/],
    ferngas: ['Ferngas', 4.04, /\bFerngas\b(?!netz)/],
    engie: ['ENGIE', 2.77, /\bENGIE\b/i],
    aral: ['Aral', 1.00, /\bAral\b/],
    db: ['Deutsche Bahn', 1.43, /\bDeutschen? Bahn\b/],
    abb: ['ABB', 2.60, /\bABB\b/],
    tesla: ['Tesla', 1.00, /\bTeslas?\b/],
    schneider: ['Schneider Electric', 1.03, /\bSchneider Electric\b/],
    hitachi: ['Hitachi Energy', 6.16, /\bHitachi\b/],
  };
  const src = (id) => `assets/logos/${id}.webp`;
  /* Optischer Ausgleich: lange Schriftzüge flacher, kompakte Zeichen höher, damit alle etwa gleich groß wirken */
  const k = (r) => Math.min(1.7, Math.max(.72, Math.sqrt(3.6 / r))).toFixed(2);
  const css = (id) => `--r:${L[id][1]};--k:${k(L[id][1])};-webkit-mask-image:url(${src(id)});mask-image:url(${src(id)})`;
  const html = (id, still) => (L[id] ? `<span class="lg" style="${css(id)}" ${still ? 'aria-hidden="true"' : `role="img" aria-label="${L[id][0]}"`}></span>` : '');
  const el = (id, still) => { const t = document.createElement('template'); t.innerHTML = html(id, still); return t.content.firstChild; };
  /* Alle Firmen, die in einem Text vorkommen, in der Reihenfolge ihrer Nennung */
  const finde = (text) => Object.entries(L).map(([id, [, , rx]]) => [id, (text || '').search(rx)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]).map(([id]) => id);
  /* Bildzeichen ohne Schriftzug brauchen den Namen daneben */
  const zeichen = (id) => L[id][1] < 1.6;
  return { html, el, finde, src, zeichen, name: (id) => (L[id] || [''])[0] };
})();
