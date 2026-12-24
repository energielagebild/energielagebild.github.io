/* Tagesspiele: Stromwort, Vier Leitungen, Energie-Schätzer.
   Jeden Tag um Mitternacht (Berlin) neu, Serien und Spielstände im localStorage. */
(() => {
  'use strict';
  const S = window.SPIELE;
  const navBtn = document.getElementById('play-btn');
  if (!S || !navBtn) return;
  /* Spiele als eigene Seite rechts neben dem Lagebild: Knopf am rechten Rand statt in der Leiste */
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'play-btn play-edge gm-slide-el'; btn.setAttribute('aria-controls', 'spiele');
  btn.innerHTML = navBtn.innerHTML.replace('<span class="pb-in"></span>', '<span class="pb-in"><i class="pb-sh"></i></span>').replace('<span class="pb-t">Spiele</span>', '<span class="pb-t">Spiele</span><svg class="pb-ar" viewBox="0 0 256 256" aria-hidden="true" fill="currentColor"><path d="M181.66,133.66l-80,80a8,8,0,0,1-11.32-11.32L164.69,128,90.34,53.66a8,8,0,0,1,11.32-11.32l80,80A8,8,0,0,1,181.66,133.66Z"/></svg>');
  navBtn.remove(); btn.id = 'play-btn';
  /* Handy (Toms Wunsch): runder, schwebender Knopf unten rechts über der Leiste, Leiste bleibt frei */
  const mqFab = matchMedia('(max-width:720px)');
  const placeBtn = () => { const f = mqFab.matches; btn.classList.toggle('play-edge', !f); btn.classList.toggle('pb-fab', f); };
  placeBtn(); mqFab.addEventListener('change', placeBtn);
  document.body.appendChild(btn);

  /* Farbring aller Randknöpfe (Spiele, Technik, Lagebild): ruhig ~6 s pro Runde, unter dem Zeiger ~0,6 s.
     --hv (0…1) sagt dem CSS, wie weit der Knopf „hochgedreht“ ist: Ring breiter, Schein größer.
     Der Winkel wird fortgeschrieben und das Tempo weich angeglichen, damit der Ring beim Wechsel nicht springt. */
  (() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const SLOW = 60, FAST = 620; // Grad pro Sekunde
    const HOT = matchMedia('(hover: hover)').matches ? ':hover' : ':active'; // auf dem Handy bleibt :hover nach dem Tippen hängen
    let ang = 0, last = 0, list = [], tList = 0;
    const st = new WeakMap();
    const tick = (now) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
      if (now - tList > 1000) { list = [...document.querySelectorAll('.play-btn')]; tList = now; }
      if (!document.hidden) for (const b of list) {
        const s = st.get(b) || { a: ang, v: SLOW, h: 0 }; const hot = b.matches(HOT), want = hot ? FAST : b.classList.contains('all') ? SLOW * 0.6 : SLOW;
        s.v += (want - s.v) * Math.min(1, dt * (hot ? 7 : 3)); s.a = (s.a + s.v * dt) % 360; st.set(b, s);
        b.style.setProperty('--pr', s.a.toFixed(1) + 'deg');
        const h = Math.abs(hot - s.h) < .004 ? +hot : s.h + (hot - s.h) * Math.min(1, dt * (hot ? 9 : 4));
        if (h !== s.h) { s.h = h; b.style.setProperty('--hv', h.toFixed(3)); }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })();

  /* ---------- Helfer ---------- */
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wait = (ms) => new Promise((r) => setTimeout(r, RM ? 0 : ms));
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('spiel:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('spiel:' + k, JSON.stringify(v)); } catch (e) { /* privat */ } }
  };
  /* Einmaliger Neustart aller Spielstände (Toms Wunsch, 21.12.2026) */
  try {
    if (localStorage.getItem('spiel:reset') !== 'r2') {
      Object.keys(localStorage).filter((k) => k.startsWith('spiel:')).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem('spiel:reset', 'r2');
    }
  } catch (e) { /* privat */ }
  /* Schätzer mit neuen Fragen (Jahreszahlen, Technik): heutige Runde einmal neu (21.12.2026) */
  try { if (localStorage.getItem('spiel:reset-s') !== 's3') { Object.keys(localStorage).filter((k) => k.startsWith('spiel:schaetz:')).forEach((k) => localStorage.removeItem(k)); localStorage.setItem('spiel:reset-s', 's3'); } } catch (e) { /* privat */ }
  const nf = (v, d = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
  const icon = (k, cls = '') => `<svg class="ph ${cls}" viewBox="0 0 256 256" aria-hidden="true" fill="currentColor">${S.icons[k] || ''}</svg>`;

  const berlin = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const shiftDay = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  let TODAY, YDAY, DAYNO;
  const setDay = () => {
    TODAY = berlin(new Date());
    YDAY = shiftDay(TODAY, -1);
    DAYNO = Math.round((Date.parse(TODAY) - Date.parse('2026-12-21')) / 864e5) + 1;
  };
  setDay();
  const msToMidnight = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
    return ((24 - +p.hour - 1) * 3600 + (59 - +p.minute) * 60 + (60 - +p.second)) * 1000;
  };
  const hms = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((x) => String(x).padStart(2, '0')).join(':'); };

  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const shuffle = (arr, r) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const mod = (a, n) => ((a % n) + n) % n;

  /* Serien: ein Tag zählt, wenn gewonnen (Wort, Leitungen) bzw. gespielt (Schätzer) */
  const stats = (g) => LS.get('stats:' + g, { streak: 0, best: 0, last: '', played: 0, won: 0, dist: {} });
  const liveStreak = (g) => { const s = stats(g); return (s.last === TODAY || s.last === YDAY) ? s.streak : 0; };
  const record = (g, won, key) => {
    const s = stats(g);
    if (s.lastPlayed === TODAY) return s;
    s.lastPlayed = TODAY; s.played++;
    if (won) { s.won++; s.streak = s.last === YDAY ? s.streak + 1 : 1; s.last = TODAY; s.best = Math.max(s.best, s.streak); }
    else s.streak = 0;
    if (key != null) s.dist[key] = (s.dist[key] || 0) + 1;
    LS.set('stats:' + g, s);
    return s;
  };

  /* ---------- Rahmen ---------- */
  const GAMES = [
    { k: 'wort', name: 'Stromwort', ic: 'text-aa', sub: 'Errate den Energiebegriff in acht Versuchen.' },
    { k: 'leit', name: 'Vier Leitungen', ic: 'plugs-connected', sub: 'Sortiere 16 Begriffe in vier Gruppen.' },
    { k: 'schaetz', name: 'Energie-Schätzer', ic: 'target', sub: 'Fünf Zahlen schätzen: aus den Daten von gestern und fürs Bauchgefühl.' }
  ];
  const isDone = (k) => !!(LS.get(k + ':' + TODAY, {}).done);
  const updBadge = () => {
    const open = GAMES.filter((g) => !isDone(g.k)).length;
    btn.dataset.open = open;
    dispatchEvent(new CustomEvent('spiele-offen', { detail: open }));
    btn.querySelector('.pb-n').textContent = open ? open : '';
    btn.classList.toggle('all', !open);
    btn.setAttribute('aria-label', open ? `Tagesspiele, ${open} offen` : 'Tagesspiele, alle gespielt');
  };

  const dlg = el('div', 'gm');
  dlg.id = 'spiele'; dlg.hidden = true;
  dlg.setAttribute('role', 'region'); dlg.setAttribute('aria-label', 'Tagesspiele');
  dlg.innerHTML = `<button class="gm-home play-btn play-edge play-home" type="button" aria-label="Zurück zum Lagebild"><span class="pb-in"><i class="pb-sh"></i></span><svg class="pb-ar" viewBox="0 0 256 256" aria-hidden="true" fill="currentColor"><path d="M165.66,202.34a8,8,0,0,1-11.32,11.32l-80-80a8,8,0,0,1,0-11.32l80-80a8,8,0,0,1,11.32,11.32L91.31,128Z"/></svg><span class="pb-t">Lagebild</span></button>
    <div class="gm-panel">
      <header class="gm-h">
        <button class="gm-ib gm-back" type="button" aria-label="Zurück zur Übersicht"><svg class="ph" viewBox="0 0 256 256" aria-hidden="true" fill="currentColor"><path d="M165.66,202.34a8,8,0,0,1-11.32,11.32l-80-80a8,8,0,0,1,0-11.32l80-80a8,8,0,0,1,11.32,11.32L91.31,128Z"/></svg></button>
        <div class="gm-t"><b></b><small></small></div>
        <button class="gm-ib gm-x" type="button" aria-label="Schließen">${icon('x')}</button>
      </header>
      <div class="gm-body"></div>
    </div>
    <canvas class="gm-fx" aria-hidden="true"></canvas>
    <div class="gm-toast" role="status" aria-live="polite"></div>`;
  document.body.appendChild(dlg);
  const body = dlg.querySelector('.gm-body');
  const titleB = dlg.querySelector('.gm-t b'), titleS = dlg.querySelector('.gm-t small');
  const backBtn = dlg.querySelector('.gm-back');
  let view = 'hub', keyHandler = null, timers = [];
  const clearTimers = () => { timers.forEach(clearInterval); timers = []; };

  const toastEl = dlg.querySelector('.gm-toast');
  let toastT;
  const toast = (msg) => { toastEl.textContent = msg; toastEl.classList.remove('on'); void toastEl.offsetWidth; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 1900); };

  const dateLabel = () => new Date(Date.parse(TODAY + 'T12:00:00Z')).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

  const OPEN_MS = 950, CLOSE_MS = 800; let mvT, firstShow = false, closing = false;
  /* Kamerafahrt: alle Ebenen (Hauptseite, Spiele-Seite, Wärmebild) laufen mit EINER gemeinsamen Startzeit.
     Die Animationen werden erst angelegt, dann gemeinsam gestartet, sobald alle bereit sind;
     so kann keine Ebene hinterherhinken, auch wenn der Browser für die große Hauptseite länger braucht. */
  const EZ = 'cubic-bezier(.55,0,.25,1)';
  const pageEls = () => [...document.body.children].filter((e) => e.id !== 'bg' && e.id !== 'laufband' && e !== dlg && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(e.tagName));
  let fly = [];
  const travel = (dir, ms, done) => {
    const h = document.documentElement, W = dlg.getBoundingClientRect().width || innerWidth;
    fly.forEach((a) => a.cancel());
    const from = dir > 0 ? 0 : 1, to = dir > 0 ? 1 : 0, o = { duration: RM ? 1 : ms, easing: EZ, fill: 'forwards' };
    const panel = dlg.querySelector('.gm-panel');
    fly = pageEls().map((e) => e.animate([{ translate: `${-W * from}px 0` }, { translate: `${-W * to}px 0` }], o));
    fly.push(dlg.animate([{ translate: `${W * (1 - from)}px 0` }, { translate: `${W * (1 - to)}px 0` }], o));
    fly.push(panel.animate([{ transform: `scale(${from ? 1 : .94})` }, { transform: `scale(${to ? 1 : .94})` }], o));
    fly.forEach((a) => a.pause());
    Promise.all(fly.map((a) => a.ready)).then(() => requestAnimationFrame((t) => {
      const st = document.timeline.currentTime;
      fly.forEach((a) => { a.startTime = st; });
      if (window.bgCam) window.bgCam(to * W / innerWidth, RM ? 1 : ms, st);
      if (window.bandCam) window.bandCam(dir * W, RM ? 1 : ms, st);
      const last = fly[0]; (last ? last.finished : Promise.resolve()).then(done, () => {});
    }));
  };
  const open = (k) => {
    const d = TODAY; setDay(); if (d !== TODAY) updBadge();
    if (!dlg.hidden) { show(k || 'hub'); return; }
    const h = document.documentElement;
    /* vorbereiten: Glas und Animationen der Hauptseite ruhen, Ebenen anlegen, Spiele-Seite fertig rendern */
    h.classList.add('gm-prep', 'gm-lock', 'gm-first', 'gm-mv'); firstShow = true;
    dlg.hidden = false;
    dlg.style.translate = '100vw 0';
    show(k || 'hub');
    requestAnimationFrame(() => {
      dlg.style.translate = '';
      travel(1, OPEN_MS, () => { h.classList.remove('gm-mv'); if (!backBtn.hidden) backBtn.focus({ preventScroll: true }); });
    });
  };
  const close = () => {
    if (dlg.hidden || closing) return;
    closing = true; clearTimers(); keyHandler = null;
    const h = document.documentElement;
    h.classList.remove('gm-first'); h.classList.add('gm-mv');
    travel(-1, CLOSE_MS, () => {
      fly.forEach((a) => a.cancel()); fly = [];
      dlg.hidden = true; body.innerHTML = ''; closing = false;
      h.classList.remove('gm-lock', 'gm-mv', 'gm-prep');
      btn.focus({ preventScroll: true }); updBadge();
    });
  };
  const show = (k) => {
    if (!firstShow) document.documentElement.classList.remove('gm-first'); firstShow = false;
    clearTimers(); keyHandler = null; view = k;
    body.classList.remove('in'); void body.offsetWidth;
    body.innerHTML = '';
    dlg.dataset.view = k;
    backBtn.hidden = k === 'hub'; /* in der Übersicht führt der Randknopf „Lagebild“ zurück */
    if (k === 'hub') hub(); else if (k === 'wort') wort(); else if (k === 'leit') leit(); else if (k === 'schaetz') schaetz();
    body.classList.add('in');
    body.scrollTop = 0;
  };
  btn.addEventListener('click', () => open());
  dlg.querySelector('.gm-x').addEventListener('click', close);
  dlg.querySelector('.gm-home').addEventListener('click', close);
  addEventListener('zum-lagebild', close); /* Laufband */
  backBtn.addEventListener('click', () => { if (view === 'hub') close(); else { show('hub'); updBadge(); } });
  /* Wischen: vom rechten Rand nach links öffnet, auf der Übersicht nach rechts schließt */
  let sw = null;
  addEventListener('touchstart', (e) => { const t = e.touches[0]; sw = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, edge: t.clientX > innerWidth - 28 } : null; }, { passive: true });
  addEventListener('touchend', (e) => {
    if (!sw) return; const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y; const s0 = sw; sw = null;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    if (dlg.hidden && s0.edge && dx < 0) open();
    else if (!dlg.hidden && view === 'hub' && dx > 0 && !e.target.closest('input,.l-grid,.w-board')) close();
  }, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (dlg.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); if (view === 'hub') close(); else { show('hub'); updBadge(); } return; }
    if (keyHandler && !e.ctrlKey && !e.metaKey && !e.altKey) keyHandler(e);
  });
  if (location.hash === '#spiele') setTimeout(() => open(), 400);

  /* ---------- Konfetti in Wärmebildfarben ---------- */
  const fx = dlg.querySelector('.gm-fx');
  const HEAT = ['#2d24a8', '#1f7cf0', '#1fd2d0', '#57e36b', '#f2ea32', '#ff7a1a', '#ef1f2f'];
  const confetti = (from) => {
    if (RM) return;
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    fx.width = W * dpr; fx.height = H * dpr;
    const c = fx.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ox = from ? from.x : W / 2, oy = from ? from.y : H * 0.4;
    const P = Array.from({ length: 170 }, (_, i) => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 7 + Math.random() * 11;
      return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4,
        w: 5 + Math.random() * 7, h: 3 + Math.random() * 5, col: HEAT[i % HEAT.length], sh: Math.random() < 0.3 };
    });
    const t0 = performance.now();
    const step = (t) => {
      const k = (t - t0) / 1000;
      c.clearRect(0, 0, W, H);
      P.forEach((p) => {
        p.vy += 0.32; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.globalAlpha = Math.max(0, 1 - Math.max(0, k - 1.6) / 0.8);
        c.fillStyle = p.col;
        if (p.sh) { c.beginPath(); c.arc(0, 0, p.h * 0.7, 0, 6.28); c.fill(); } else c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1);
        c.restore();
      });
      if (k < 2.4) requestAnimationFrame(step); else c.clearRect(0, 0, W, H);
    };
    requestAnimationFrame(step);
  };
  const centerOf = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

  /* Zahl hochzählen */
  const countUp = (node, to, dec = 0, ms = 900, suffix = '') => {
    if (RM) { node.textContent = nf(to, dec) + suffix; return; }
    const t0 = performance.now();
    const f = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); node.textContent = nf(to * e, dec) + suffix; if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  };

  /* Teilen */
  const share = async (text) => {
    const full = text + '\nenergielagebild.github.io';
    try {
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ text: full }); return; }
      await navigator.clipboard.writeText(full); toast('Ergebnis kopiert');
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      const ta = el('textarea'); ta.value = full; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('Ergebnis kopiert'); } catch (er) { toast('Kopieren nicht möglich'); }
      ta.remove();
    }
  };

  /* Ergebnisblock mit Serie und Countdown */
  const footer = (g, shareText) => {
    const s = stats(g);
    const f = el('div', 'gm-foot');
    f.innerHTML = `<div class="gm-stats">
        <div><b>${s.played}</b><small>gespielt</small></div>
        <div class="fire"><b>${icon('fire')}${liveStreak(g)}</b><small>Serie</small></div>
        <div><b>${s.best}</b><small>beste Serie</small></div>
        <div class="nx"><b class="cd">${hms(msToMidnight())}</b><small>bis zum nächsten</small></div>
      </div>
      <button class="gm-btn hot gm-share" type="button">${icon('share-network')}Ergebnis teilen</button>`;
    f.querySelector('.gm-share').addEventListener('click', () => share(shareText));
    const cd = f.querySelector('.cd');
    timers.push(setInterval(() => {
      const ms = msToMidnight(); cd.textContent = hms(ms);
      if (ms < 1500) setTimeout(() => { setDay(); updBadge(); if (!dlg.hidden) show(view); }, 2000);
    }, 1000));
    return f;
  };

  /* ---------- Übersicht ---------- */
  function hub() {
    titleB.textContent = 'Tagesspiele';
    titleS.textContent = `Nr. ${DAYNO} · ${dateLabel()}`;
    const wrap = el('div', 'gm-hub');
    GAMES.forEach((g, i) => {
      const st = LS.get(g.k + ':' + TODAY, {});
      const s = liveStreak(g.k);
      const c = el('button', 'gm-card c-' + g.k);
      c.type = 'button';
      c.style.setProperty('--i', i);
      let res = '';
      if (st.done) {
        if (g.k === 'wort') res = st.won ? `Gelöst in ${st.guesses.length}/8` : 'Heute nicht gelöst';
        if (g.k === 'leit') res = st.won ? `Gelöst mit ${st.mist} Fehler${st.mist === 1 ? '' : 'n'}` : 'Heute nicht gelöst';
        if (g.k === 'schaetz') res = `${st.total} von 500 Punkten`;
      }
      c.innerHTML = `<span class="art" aria-hidden="true">${art(g.k)}</span>
        <span class="tx"><span class="nm">${icon(g.ic, 'gi')}${g.name}</span><span class="sb">${g.sub}</span></span>
        <span class="meta">${st.done ? `<span class="done">${res}</span>` : '<span class="new">Heute offen</span>'}${s ? `<span class="str">${icon('fire')}${s}</span>` : ''}</span>`;
      c.addEventListener('click', () => show(g.k));
      wrap.appendChild(c);
    });
    body.appendChild(wrap);
  }
  /* kleine animierte Bilder für die Karten */
  function art(k) {
    if (k === 'wort') {
      const w = 'STROM'.split(''), cl = ['h', 'p', 'h', 'a', 'h'];
      return `<span class="a-wort">${w.map((ch, i) => `<i class="${cl[i]}" style="--i:${i}">${ch}</i>`).join('')}</span>`;
    }
    if (k === 'leit') {
      let s = '<span class="a-leit">';
      for (let i = 0; i < 16; i++) s += `<i class="g${[0, 1, 2, 3][(i * 7 + (i >> 2)) % 4]}" style="--i:${i}"></i>`;
      return s + '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M12 12 L37 37 L62 12 L87 37"/><path d="M12 62 L37 87 L62 62 L87 87"/></svg></span>';
    }
    return `<span class="a-schaetz"><svg viewBox="0 0 120 70"><defs><linearGradient id="gmg" x1="0" x2="1"><stop offset="0" stop-color="#1f7cf0"/><stop offset=".5" stop-color="#57e36b"/><stop offset=".78" stop-color="#f2ea32"/><stop offset="1" stop-color="#ef1f2f"/></linearGradient></defs>
      <path d="M12 62 A48 48 0 0 1 108 62" fill="none" stroke="url(#gmg)" stroke-width="9" stroke-linecap="round"/>
      <g class="nd"><line x1="60" y1="62" x2="60" y2="22" stroke="#f5f5f7" stroke-width="3" stroke-linecap="round"/></g><circle cx="60" cy="62" r="5" fill="#f5f5f7"/></svg></span>`;
  }

  /* ---------- Stromwort ---------- */
  const WORDS = S.woerter;
  let dictP = null;
  const loadDict = () => dictP || (dictP = fetch('assets/woerter-de.txt').then((r) => (r.ok ? r.text() : '')).then((t) => (t ? new Set(t.split('\n')) : null)).catch(() => null));
  const wordOrder = shuffle(WORDS.map((_, i) => i), rng(hash('stromwort-v1')));
  function wort() {
    titleB.textContent = 'Stromwort';
    titleS.textContent = `Nr. ${DAYNO} · ${dateLabel()}`;
    const [W, CAT, EXPL, GL] = WORDS[wordOrder[mod(DAYNO - 1, wordOrder.length)]];
    const L = W.length, MAX = 8, key = 'wort:' + TODAY;
    loadDict();
    const st = LS.get(key, { guesses: [], done: false, won: false });
    if (st.w && st.w !== W) { st.guesses = []; st.done = false; st.won = false; }
    st.w = W;
    let cur = '';

    const score = (g) => {
      const res = Array(L).fill('a'), rest = {};
      for (let i = 0; i < L; i++) { if (g[i] === W[i]) res[i] = 'h'; else rest[W[i]] = (rest[W[i]] || 0) + 1; }
      for (let i = 0; i < L; i++) if (res[i] !== 'h' && rest[g[i]]) { res[i] = 'p'; rest[g[i]]--; }
      return res;
    };

    const root = el('div', 'gm-wort');
    root.style.setProperty('--L', L);
    root.innerHTML = `<p class="gm-hint"><span>${L} Buchstaben</span><span>Thema: <b>${esc(CAT)}</b></span><span class="lg"><i class="h"></i>richtig <i class="p"></i>woanders <i class="a"></i>nicht drin</span></p>
      <div class="w-grid" role="grid" aria-label="Rateraster"></div>
      <div class="w-end"></div>
      <div class="w-kb" aria-label="Tastatur"></div>`;
    const grid = root.querySelector('.w-grid');
    const rows = [];
    for (let r = 0; r < MAX; r++) {
      const row = el('div', 'w-row'); row.setAttribute('role', 'row');
      const cells = [];
      for (let i = 0; i < L; i++) { const t = el('div', 'w-t'); t.setAttribute('role', 'gridcell'); t.innerHTML = '<span class="f"></span><span class="b"></span>'; row.appendChild(t); cells.push(t); }
      grid.appendChild(row); rows.push({ row, cells });
    }
    const KB = ['QWERTZUIOP', 'ASDFGHJKL', '⏎YXCVBNM⌫'];
    const kb = root.querySelector('.w-kb'); const keys = {};
    KB.forEach((line) => {
      const r = el('div', 'k-row');
      [...line].forEach((ch) => {
        const b = el('button', 'k'); b.type = 'button';
        if (ch === '⏎') { b.classList.add('wide'); b.textContent = 'Prüfen'; b.dataset.k = 'Enter'; }
        else if (ch === '⌫') { b.classList.add('wide'); b.innerHTML = icon('backspace'); b.dataset.k = 'Backspace'; b.setAttribute('aria-label', 'Löschen'); }
        else { b.textContent = ch; b.dataset.k = ch; keys[ch] = b; }
        r.appendChild(b);
      });
      kb.appendChild(r);
    });
    body.appendChild(root);

    const rank = { a: 1, p: 2, h: 3 };
    const paintKeys = () => {
      const best = {};
      st.guesses.forEach((g) => score(g).forEach((s, i) => { if (!best[g[i]] || rank[s] > rank[best[g[i]]]) best[g[i]] = s; }));
      Object.entries(best).forEach(([ch, s]) => { if (keys[ch]) keys[ch].className = 'k ' + s; });
    };
    const setRow = (r, word, res, instant) => {
      rows[r].cells.forEach((t, i) => {
        const ch = word[i] || '';
        t.querySelectorAll('span').forEach((s) => { s.textContent = ch; });
        t.classList.toggle('fill', !!ch);
        if (res) { t.classList.add(res[i]); if (instant) t.classList.add('flip', 'now'); }
      });
    };
    st.guesses.forEach((g, r) => setRow(r, g, score(g), true));
    paintKeys();

    let busy = false;
    const draw = () => { if (st.done) return; setRow(st.guesses.length, cur); };
    const shake = (msg) => { const r = rows[st.guesses.length].row; r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); toast(msg); };
    const submit = async () => {
      if (busy || st.done) return;
      if (cur.length < L) { shake('Zu wenige Buchstaben'); return; }
      if (st.guesses.includes(cur)) { shake('Schon probiert'); return; }
      busy = true;
      const dict = await loadDict();
      if (dict && !dict.has(cur) && !WORDS.some((w) => w[0] === cur)) { busy = false; shake('Kein bekanntes Wort'); return; }
      const r = st.guesses.length, res = score(cur);
      st.guesses.push(cur); const g = cur; cur = '';
      rows[r].cells.forEach((t, i) => { t.classList.add(res[i]); t.style.setProperty('--d', i * 110 + 'ms'); t.classList.add('flip'); });
      await wait(110 * L + 380);
      paintKeys();
      if (g === W) { st.done = true; st.won = true; }
      else if (st.guesses.length >= MAX) { st.done = true; st.won = false; }
      LS.set(key, st);
      if (st.done) {
        record('wort', st.won, st.won ? st.guesses.length : 'x');
        updBadge();
        if (st.won) {
          rows[r].row.classList.add('win');
          await wait(60 * L + 300);
          confetti(centerOf(rows[r].row));
        }
        end(true);
      }
      busy = false;
    };
    const press = (k) => {
      if (st.done || busy) return;
      if (k === 'Enter') return submit();
      if (k === 'Backspace') { cur = cur.slice(0, -1); draw(); return; }
      let ch = k.toUpperCase();
      const map = { 'Ä': 'AE', 'Ö': 'OE', 'Ü': 'UE', 'ß': 'SS' };
      ch = map[ch] || ch;
      if (!/^[A-Z]+$/.test(ch)) return;
      for (const c of ch) if (cur.length < L) {
        cur += c; draw();
        const t = rows[st.guesses.length].cells[cur.length - 1];
        t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop');
      }
    };
    kb.addEventListener('click', (e) => { const b = e.target.closest('.k'); if (b) press(b.dataset.k); });
    keyHandler = (e) => {
      if (e.key === 'Enter' || e.key === 'Backspace' || /^[a-zäöüß]$/i.test(e.key)) { e.preventDefault(); press(e.key); }
    };
    draw();

    const end = (fresh) => {
      root.classList.add('over');
      const box = root.querySelector('.w-end');
      const n = st.guesses.length;
      const word = W.charAt(0) + W.slice(1).toLowerCase().replace(/ae/g, 'ä').replace(/oe/g, 'ö').replace(/ue/g, 'ü');
      box.innerHTML = `<div class="gm-res ${st.won ? 'won' : 'lost'}">
        <p class="eyebrow">${st.won ? ['Wahnsinn!', 'Genial!', 'Stark!', 'Sehr gut!', 'Gut gemacht!', 'Geschafft!', 'Puh, geschafft!', 'Ganz knapp!'][n - 1] : 'Diesmal nicht'}</p>
        <h3 class="rw">${[...W].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</h3>
        <p class="ex">${esc(EXPL)}</p>
        ${GL ? `<button class="gm-link" type="button" data-gl="${esc(GL)}">Im Glossar: ${esc(GL)} →</button>` : ''}
      </div>`;
      const s = stats('wort');
      const dist = el('div', 'gm-dist');
      const mx = Math.max(1, ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => s.dist[i] || 0));
      dist.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<div class="dr${st.won && i === n ? ' me' : ''}"><span>${i}</span><i style="--w:${((s.dist[i] || 0) / mx) * 100}%"><b>${s.dist[i] || 0}</b></i></div>`).join('');
      box.appendChild(dist);
      const sym = { h: '🟩', p: '🟦', a: '⬛' };
      box.appendChild(footer('wort', `Stromwort Nr. ${DAYNO} · ${st.won ? n : 'X'}/8\n` + st.guesses.map((g) => score(g).map((x) => sym[x]).join('')).join('\n')));
      glLink(box);
      if (fresh) setTimeout(() => box.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'nearest' }), 150);
      void word;
    };
    if (st.done) end(false);
  }

  /* Glossar öffnen */
  const glLink = (box) => box.querySelectorAll('[data-gl]').forEach((b) => b.addEventListener('click', () => {
    const t = b.dataset.gl;
    close();
    const s = [...document.querySelectorAll('#glossar summary')].find((x) => x.textContent.trim() === t);
    setTimeout(() => {
      if (s) { s.parentElement.open = true; s.scrollIntoView({ behavior: 'smooth', block: 'center' }); s.parentElement.classList.add('gm-flash'); setTimeout(() => s.parentElement.classList.remove('gm-flash'), 2400); }
      else location.hash = '#glossar';
    }, RM ? 0 : 280);
  }));

  /* ---------- Vier Leitungen ---------- */
  const LV = ['Leicht', 'Mittel', 'Knifflig', 'Schwer'];
  const raetselOrder = S.raetsel ? shuffle(S.raetsel.map((_, i) => i), rng(hash('raetsel-v1'))) : [];
  const pickGroups = (day) => {
    if (S.raetsel && S.raetsel.length) return S.raetsel[raetselOrder[mod(DAYNO - 1, raetselOrder.length)]].slice().sort((a, b) => a.l - b.l);
    const r = rng(hash('leitungen-v1-' + day));
    const out = [], fams = new Set(), terms = new Set();
    for (let l = 0; l < 4; l++) {
      const cand = shuffle(S.gruppen.filter((g) => g.l === l), r);
      const g = cand.find((x) => !x.f.some((f) => fams.has(f)) && !x.t.some((t) => terms.has(t))) || cand[0];
      g.f.forEach((f) => fams.add(f)); g.t.forEach((t) => terms.add(t));
      out.push(g);
    }
    return out;
  };
  function leit() {
    titleB.textContent = 'Vier Leitungen';
    titleS.textContent = `Nr. ${DAYNO} · ${dateLabel()}`;
    const groups = pickGroups(TODAY);
    const key = 'leit:' + TODAY;
    const st = LS.get(key, { solved: [], tries: [], mist: 0, done: false, won: false });
    const r0 = rng(hash('leit-order-' + TODAY));
    let order = st.order || shuffle(groups.flatMap((g) => g.t), r0);
    st.order = order;
    const groupOf = (t) => groups.findIndex((g) => g.t.includes(t));
    if (st.order && !st.order.every((t) => groupOf(t) >= 0)) { st.solved = []; st.tries = []; st.mist = 0; st.done = false; st.won = false; st.order = null; }
    let sel = [];

    const root = el('div', 'gm-leit');
    root.innerHTML = `<p class="gm-hint"><span>Finde vier Gruppen à vier Begriffe.</span><span class="lg">${LV.map((x, i) => `<i class="g${i}"></i>${x}`).join(' ')}</span></p>
      <div class="l-solved"></div><div class="l-grid"></div>
      <div class="l-mist"><span>Fehler übrig</span><span class="dots">${[0, 1, 2, 3].map((i) => `<i style="--i:${i}">${icon('lightning')}</i>`).join('')}</span></div>
      <div class="l-ctl"><button class="gm-btn ghost" data-a="mix" type="button">Mischen</button><button class="gm-btn ghost" data-a="clr" type="button">Abwählen</button><button class="gm-btn hot" data-a="go" type="button" disabled>Prüfen</button></div>
      <div class="l-end"></div>`;
    body.appendChild(root);
    const solvedEl = root.querySelector('.l-solved'), gridEl = root.querySelector('.l-grid');
    const goBtn = root.querySelector('[data-a="go"]');
    const dots = [...root.querySelectorAll('.dots i')];

    const bar = (gi, instant) => {
      const g = groups[gi];
      const b = el('div', `l-bar g${g.l}${instant ? '' : ' grow'}`);
      b.innerHTML = `<b>${esc(g.n)}</b><span>${g.t.map(esc).join(' · ')}</span>`;
      solvedEl.appendChild(b);
      return b;
    };
    const tiles = {};
    const fit = (t) => (t.length > 17 ? 'xs' : t.length > 12 ? 's' : '');
    const renderGrid = () => {
      gridEl.innerHTML = '';
      order.filter((t) => !st.solved.includes(groupOf(t))).forEach((t, i) => {
        const b = el('button', 'l-t ' + fit(t)); b.type = 'button';
        b.style.setProperty('--i', i);
        b.innerHTML = `<span>${esc(t)}</span>`;
        b.classList.toggle('sel', sel.includes(t));
        b.addEventListener('click', () => toggle(t, b));
        gridEl.appendChild(b); tiles[t] = b;
      });
    };
    const paintMist = () => dots.forEach((d, i) => d.classList.toggle('off', i >= 4 - st.mist));
    const toggle = (t, b) => {
      if (st.done) return;
      if (sel.includes(t)) sel = sel.filter((x) => x !== t);
      else if (sel.length < 4) sel.push(t);
      else { toast('Höchstens vier'); return; }
      b.classList.toggle('sel', sel.includes(t));
      goBtn.disabled = sel.length !== 4;
    };
    st.solved.forEach((gi) => bar(gi, true));
    renderGrid(); paintMist();

    // FLIP: Kacheln neu anordnen mit Bewegung
    const flip = (fn) => {
      const before = {};
      Object.entries(tiles).forEach(([t, b]) => { if (b.isConnected) before[t] = b.getBoundingClientRect(); });
      fn();
      if (RM) return;
      Object.entries(tiles).forEach(([t, b]) => {
        const a = before[t]; if (!a || !b.isConnected) return;
        const n = b.getBoundingClientRect();
        const dx = a.left - n.left, dy = a.top - n.top;
        if (!dx && !dy) return;
        b.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
      });
    };

    const check = async () => {
      if (sel.length !== 4 || st.done) return;
      const sig = sel.slice().sort().join('|');
      if (st.tries.some((x) => x.slice().sort().join('|') === sig)) { toast('Schon probiert'); return; }
      st.tries.push(sel.slice());
      goBtn.disabled = true;
      // kurzes Hüpfen der Auswahl
      sel.forEach((t, i) => { const b = tiles[t]; b.style.setProperty('--j', i); b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); });
      await wait(520);
      const gis = sel.map(groupOf);
      const ok = gis.every((g) => g === gis[0]);
      if (ok) {
        const gi = gis[0];
        // Kacheln nach oben ziehen, dann zur Leiste verschmelzen
        flip(() => { order = [...groups[gi].t, ...order.filter((t) => !groups[gi].t.includes(t))]; st.order = order; renderGrid(); sel.forEach((t) => tiles[t].classList.add('sel')); });
        await wait(430);
        groups[gi].t.forEach((t) => tiles[t].classList.add('melt'));
        await wait(260);
        st.solved.push(gi); sel = [];
        flip(() => { renderGrid(); bar(gi); });
        if (st.solved.length === 4) { st.done = true; st.won = true; }
      } else {
        const cnt = {}; gis.forEach((g) => { cnt[g] = (cnt[g] || 0) + 1; });
        if (Math.max(...Object.values(cnt)) === 3) toast('Einer fehlt noch …');
        sel.forEach((t) => { const b = tiles[t]; b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); });
        st.mist++; paintMist();
        const d = dots[4 - st.mist]; if (d) { d.classList.add('zap'); }
        if (st.mist >= 4) { st.done = true; st.won = false; }
      }
      LS.set(key, st);
      if (st.done) {
        sel = [];
        if (!st.won) {
          await wait(500);
          for (const g of groups.map((_, i) => i).filter((i) => !st.solved.includes(i))) {
            st.solved.push(g);
            flip(() => { renderGrid(); bar(g); });
            await wait(420);
          }
          LS.set(key, st);
        }
        record('leit', st.won, st.won ? st.mist : 'x');
        updBadge();
        if (st.won) confetti(centerOf(solvedEl));
        end(true);
      } else goBtn.disabled = sel.length !== 4;
    };
    root.querySelector('.l-ctl').addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]'); if (!a || st.done) return;
      if (a.dataset.a === 'mix') { flip(() => { const rest = order.filter((t) => !st.solved.includes(groupOf(t))); order = shuffle(rest, Math.random); st.order = order; LS.set(key, st); renderGrid(); }); }
      if (a.dataset.a === 'clr') { sel = []; Object.values(tiles).forEach((b) => b.classList.remove('sel')); goBtn.disabled = true; }
      if (a.dataset.a === 'go') check();
    });
    keyHandler = (e) => { if (e.key === 'Enter' && !goBtn.disabled) { e.preventDefault(); check(); } };

    const end = (fresh) => {
      root.classList.add('over');
      const box = root.querySelector('.l-end');
      const sq = ['🟦', '🟩', '🟨', '🟥'];
      const txt = `Vier Leitungen Nr. ${DAYNO} · ${st.won ? st.mist + ' Fehler' : 'nicht gelöst'}\n` + st.tries.map((tr) => tr.map((t) => sq[groups[groupOf(t)].l]).join('')).join('\n');
      box.innerHTML = `<div class="gm-res ${st.won ? 'won' : 'lost'}"><p class="eyebrow">${st.won ? ['Perfekt, ohne Fehler!', 'Stark!', 'Gut gemacht!', 'Knapp geschafft!'][st.mist] : 'Diesmal nicht'}</p>
        <div class="l-path">${st.tries.map((tr) => `<div>${tr.map((t) => `<i class="g${groups[groupOf(t)].l}"></i>`).join('')}</div>`).join('')}</div></div>`;
      /* Kurz erklärt: jeder Begriff mit einem Satz, nach Gruppen */
      const ex = el('div', 'l-ex');
      ex.innerHTML = `<p class="eyebrow">Die Begriffe kurz erklärt</p>` + [...groups].sort((a, b) => a.l - b.l).map((g, gi) => `<div class="l-exg g${g.l}" style="--i:${gi}"><h4>${esc(g.n)}</h4><dl>${g.t.map((t, i) => `<div><dt>${esc(t)}</dt><dd>${esc((g.e && g.e[i]) || '')}</dd></div>`).join('')}</dl></div>`).join('');
      box.appendChild(ex);
      box.appendChild(footer('leit', txt));
      if (fresh) setTimeout(() => box.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'nearest' }), 200);
    };
    if (st.done) end(false);
  }

  /* ---------- Energie-Schätzer ---------- */
  let DATA = null;
  const loadData = async () => {
    if (DATA) return DATA;
    const get = (f) => fetch('data/' + f + '.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [ee30, hp, he, kz, ks, mv] = await Promise.all(['ee30', 'heat_preis', 'heat_ee', 'kennzahlen', 'kraftstoff', 'mixvergleich'].map(get));
    DATA = { ee30, hp, he, kz, ks, mv };
    return DATA;
  };
  const dayLabel = (iso) => (iso === YDAY ? 'gestern' : 'am ' + new Date(Date.parse(iso + 'T12:00:00Z')).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', timeZone: 'UTC' }));
  const lastRow = (rows, maxDay) => (rows || []).filter((r) => r.datum <= maxDay && (!r.h || r.h.filter((v) => v != null).length >= 24)).slice(-1)[0];
  const kzv = (d, id) => { const r = (d.kz || []).find((x) => x.id === id); return r ? r : null; };
  const QS = [
    (d) => { const r = lastRow(d.ee30 && d.ee30.rows, YDAY); return r && { id: 'ee', q: `Wie viel Prozent des Stromverbrauchs (Last) deckten ${dayLabel(r.datum)} die Erneuerbaren im Tagesmittel?`, u: '%', min: 0, max: 100, step: 1, dec: 1, v: r.anteil, link: '#jetzt', ll: 'Strom heute' }; },
    (d) => { const r = lastRow(d.hp && d.hp.rows, YDAY); if (!r) return null; const m = Math.max(...r.h), i = r.h.indexOf(m); return { id: 'pmax', q: `Was kostete die teuerste Stunde ${dayLabel(r.datum)} an der Strombörse (Day-Ahead, Deutschland)?`, u: '€/MWh', min: 0, max: 500, step: 5, dec: 0, v: m, note: `um ${i} Uhr`, link: '#heatmap', ll: 'Heatmap Börsenpreis' }; },
    (d) => { const r = lastRow(d.hp && d.hp.rows, YDAY); if (!r) return null; const m = Math.min(...r.h), i = r.h.indexOf(m); return { id: 'pmin', q: `Was kostete die günstigste Stunde ${dayLabel(r.datum)} an der Strombörse (Day-Ahead, Deutschland)?`, u: '€/MWh', min: -100, max: 300, step: 5, dec: 0, v: m, note: `um ${i} Uhr`, link: '#heatmap', ll: 'Heatmap Börsenpreis' }; },
    (d) => { const r = lastRow(d.hp && d.hp.rows, YDAY); if (!r) return null; const m = r.h.reduce((a, b) => a + b, 0) / r.h.length; return { id: 'pavg', q: `Wie hoch war der Börsenstrompreis ${dayLabel(r.datum)} im Tagesmittel (Day-Ahead, Deutschland)?`, u: '€/MWh', min: 0, max: 350, step: 5, dec: 0, v: m, link: '#heatmap', ll: 'Heatmap Börsenpreis' }; },
    (d) => { const r = lastRow(d.he && d.he.rows, YDAY); if (!r) return null; const m = Math.max(...r.h), i = r.h.indexOf(m); return { id: 'eemax', q: `Wie viel Prozent des Stromverbrauchs (Last) deckten die Erneuerbaren ${dayLabel(r.datum)} in der besten Stunde?`, u: '%', min: 0, max: 100, step: 1, dec: 1, v: m, note: `um ${i} Uhr`, link: '#heatmap', ll: 'Heatmap Erneuerbare' }; },
    (d) => { const r = kzv(d, 'gas_de'); return r && { id: 'gas', q: 'Zu wie viel Prozent sind die deutschen Gasspeicher laut letzter Meldung gefüllt?', u: '%', min: 0, max: 100, step: 1, dec: 1, v: r.wert, link: '#maerkte', ll: 'Gasspeicher' }; },
    (d) => { const r = kzv(d, 'ttf'); return r && { id: 'ttf', q: 'Was kostet eine Megawattstunde Erdgas im Großhandel (TTF, Frontmonat, letzter Schlusskurs)?', u: '€/MWh', min: 0, max: 150, step: 1, dec: 1, v: r.wert, link: '#jetzt', ll: 'Kennzahlen' }; },
    (d) => { const r = kzv(d, 'co2'); return r && { id: 'co2', q: 'Was kostete eine Tonne CO₂ im EU-Emissionshandel zuletzt?', u: '€/t', min: 0, max: 200, step: 1, dec: 0, v: r.wert, link: '#jetzt', ll: 'Kennzahlen' }; },
    (d) => { const r = kzv(d, 'brent'); return r && { id: 'brent', q: 'Wie viel kostet ein Barrel Rohöl der Sorte Brent (Frontmonat, letzter Schlusskurs)?', u: '$', min: 20, max: 160, step: 1, dec: 1, v: r.wert, link: '#jetzt', ll: 'Kennzahlen' }; },
    (d) => { const rs = d.ks && d.ks.reihe; const r = rs && rs[rs.length - 1]; return r && r.super && { id: 'super', q: 'Was kostete ein Liter Super E5 in Deutschland laut letztem EU-Wochenbericht im Schnitt?', u: '€/l', min: 1.2, max: 2.6, step: 0.01, dec: 2, v: r.super, link: '#kraftstoff', ll: 'Tanken & Heizen' }; },
    (d) => { const rs = d.ks && d.ks.reihe; const r = rs && rs[rs.length - 1]; return r && r.super && r.super_netto && { id: 'tax', q: 'Wie viel Prozent vom Preis für Super E5 sind Steuern und Abgaben (Energiesteuer, CO₂-Preis, Mehrwertsteuer)?', u: '%', min: 0, max: 100, step: 1, dec: 0, v: (1 - r.super_netto / r.super) * 100, link: '#kraftstoff', ll: 'Tanken & Heizen' }; },
    (d) => { const a = d.mv && d.mv.tage7 && d.mv.tage7.anteile; return a && a.Wind != null && { id: 'wind', q: 'Welchen Anteil hatte Windstrom an der öffentlichen Nettostromerzeugung der letzten sieben Tage?', u: '%', min: 0, max: 100, step: 1, dec: 1, v: a.Wind, link: '#jetzt', ll: 'Strommix' }; },
    (d) => { const a = d.mv && d.mv.tage7 && d.mv.tage7.anteile; return a && a.Braunkohle != null && { id: 'bk', q: 'Welchen Anteil hatte Braunkohle an der öffentlichen Nettostromerzeugung der letzten sieben Tage?', u: '%', min: 0, max: 60, step: 1, dec: 1, v: a.Braunkohle, link: '#jetzt', ll: 'Strommix' }; },
    (d) => { const r = kzv(d, 'strom_hh'); return r && { id: 'hh', q: 'Was zahlten Haushalte im letzten gemeldeten Halbjahr im Schnitt für eine Kilowattstunde Strom, alles inklusive (Statistisches Bundesamt)?', u: 'ct/kWh', min: 10, max: 70, step: 0.5, dec: 1, v: r.wert, link: '#verbrauch', ll: 'Verbrauch' }; }
  ];
  /* Größenordnungs-Fragen (log): Punkte nach Faktor, nicht nach Abstand */
  const nice = (v) => { if (v <= 0) return 0; const e = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / e) * e; };
  const pts = (q, guess) => {
    if (q.log) { const f = Math.abs(Math.log(guess / q.v)); return Math.round(100 * Math.max(0, 1 - f / Math.log(3)) ** 1.15); }
    const tol = q.tol || (q.max - q.min) * 0.22;
    return Math.round(100 * Math.max(0, 1 - Math.abs(guess - q.v) / tol) ** 1.3);
  };
  const decs = (v) => { const c = Math.round(Math.abs(v) * 100) % 100; return c ? (c % 10 ? 2 : 1) : 0; };
  /* "34,1" "34.1" "1.250" "1.250,5" → Zahl */
  const parseNum = (t, yr) => {
    t = String(t).trim().replace(/\s/g, '').replace('−', '-');
    if (!t || t === '-') return null;
    if (yr) t = t.replace(/\./g, '');
    else if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    const v = parseFloat(t);
    return Number.isFinite(v) ? v : null;
  };
  const fq = (q, v, d) => (q.yr ? String(Math.round(v)) : nf(v, d)); /* Jahreszahlen ohne Tausenderpunkt */
  async function schaetz() {
    titleB.textContent = 'Energie-Schätzer';
    titleS.textContent = `Nr. ${DAYNO} · ${dateLabel()}`;
    const root = el('div', 'gm-sch');
    root.innerHTML = '<div class="s-load">Lade die Daten …</div>';
    body.appendChild(root);
    const key = 'schaetz:' + TODAY;
    let st = LS.get(key, null);
    if (st && st.qs && S.fakten && !st.qs.some((q) => String(q.id).startsWith('f'))) st = null;
    if (!st || !st.qs) {
      const d = await loadData();
      const all = QS.map((f) => { try { return f(d); } catch (e) { return null; } }).filter(Boolean);
      if (all.length < 5) { root.innerHTML = '<div class="s-load">Die Daten konnten gerade nicht geladen werden.</div>'; return; }
      const r = rng(hash('schaetz-v1-' + TODAY));
      const first = all.find((q) => q.id === 'ee');
      const rest = shuffle(all.filter((q) => q !== first), r);
      const facts0 = shuffle((S.fakten || []).map((f, i) => ({ id: 'f' + i, k: f.k, q: f.q, u: f.u, min: f.min, max: f.max, step: f.step || 1, log: f.log, yr: f.yr, tol: f.tol, dec: f.log ? (f.v < 10 ? (f.v < 1 ? 2 : 1) : 0) : (f.step || 1) < 0.1 ? 2 : (f.step || 1) < 1 ? 1 : 0, v: f.v, note: f.src, x: f.x })), r);
      // je Tag eine Jahreszahl, ein technischer Wert und eine weitere Bauchgefühl-Frage
      const fy = facts0.find((f) => f.k === 'jahr'), ft = facts0.find((f) => f.k === 'tech'), fo = facts0.find((f) => !f.k);
      const facts = [fy, ft, fo].filter(Boolean);
      // Mischung: Ökostrom gestern, eine weitere Datenfrage, drei Fragen fürs Bauchgefühl
      const pick = first ? [first] : [];
      pick.push(...rest.slice(0, 5 - pick.length - Math.min(3, facts.length)));
      pick.push(...facts.slice(0, 5 - pick.length));
      const ord = shuffle(pick.slice(1), r); pick.splice(1, pick.length - 1, ...ord);
      st = { qs: pick, ans: [], done: false };
      LS.set(key, st);
    }
    if (view !== 'schaetz') return;
    root.innerHTML = `<div class="s-steps">${st.qs.map((_, i) => `<i style="--i:${i}"></i>`).join('')}</div><div class="s-stage"></div><div class="s-end"></div>`;
    const steps = [...root.querySelectorAll('.s-steps i')];
    const stage = root.querySelector('.s-stage');
    const paintSteps = () => steps.forEach((s, i) => { s.className = i < st.ans.length ? (st.ans[i].p >= 70 ? 'hi' : st.ans[i].p >= 30 ? 'mid' : 'lo') : i === st.ans.length ? 's-cur' : ''; });
    paintSteps();

    const ask = (i) => {
      const q = st.qs[i];
      const lmin = Math.log(q.min > 0 ? q.min : 1), lmax = Math.log(q.max);
      const toVal = (x) => (q.log ? nice(Math.exp(lmin + (lmax - lmin) * x / 1000)) : Math.round(x / q.step) * q.step);
      const pos = (v) => (q.log ? ((Math.log(Math.max(v, q.min > 0 ? q.min : 1)) - lmin) / (lmax - lmin)) * 100 : ((v - q.min) / (q.max - q.min)) * 100);
      const rMin = q.log ? 0 : q.min, rMax = q.log ? 1000 : q.max, rStep = q.log ? 1 : q.step;
      let x0 = q.log ? 500 : Math.round((q.min + (q.max - q.min) / 2) / q.step) * q.step;
      let val = toVal(x0);
      const dShow = q.log ? (val < 1 ? 2 : val < 10 ? 1 : 0) : q.step < 0.1 ? 2 : q.step < 1 ? 1 : 0;
      stage.innerHTML = '';
      const c = el('div', 's-q');
      c.innerHTML = `<p class="eyebrow">Frage ${i + 1} von ${st.qs.length}</p>
        <h3>${esc(q.q)}</h3>
        <div class="s-val"><button class="s-pm" type="button" data-d="-1" aria-label="weniger">−</button><input class="s-in" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${fq(q, val, dShow)}" aria-label="Deine Schätzung, auch zum Eintippen">${q.u ? `<small>${esc(q.u)}</small>` : ''}<button class="s-pm" type="button" data-d="1" aria-label="mehr">+</button></div>
        <div class="s-track" style="--pn:${pos(val) / 100}">
          <input type="range" min="${rMin}" max="${rMax}" step="${rStep}" value="${x0}" aria-label="Deine Schätzung">
          <span class="s-true" hidden><i></i><em></em></span>
        </div>
        <div class="s-scale"><span>${fq(q, q.min, q.step < 1 && !q.log ? 1 : q.min > 0 && q.min < 1 ? 2 : 0)}</span><span>${fq(q, q.max, q.step < 1 && !q.log ? 1 : 0)} ${esc(q.u)}</span></div>
        <div class="s-out"></div>
        <div class="s-ctl"><button class="gm-btn hot" type="button">Schätzen</button></div>`;
      stage.appendChild(c);
      const inp = c.querySelector('input[type=range]'), vb = c.querySelector('.s-in'), tr = c.querySelector('.s-track');
      const fmt = (v) => fq(q, v, Math.max(decs(v), q.log ? (v < 1 ? 2 : v < 10 ? 1 : 0) : dShow));
      const upd = () => { val = toVal(+inp.value); vb.value = fmt(val); tr.style.setProperty('--pn', pos(val) / 100); };
      inp.addEventListener('input', upd);
      /* Eintippen: bis zwei Nachkommastellen, Komma oder Punkt */
      const lo = q.log ? (q.min > 0 ? q.min : 1) : q.min;
      vb.addEventListener('input', () => {
        const v = parseNum(vb.value, q.yr);
        if (v == null) return;
        val = Math.round(Math.min(q.max, Math.max(lo, v)) * 100) / 100;
        inp.value = q.log ? Math.round(pos(val) * 10) : val;
        tr.style.setProperty('--pn', pos(val) / 100);
      });
      vb.addEventListener('focus', () => vb.select());
      vb.addEventListener('blur', () => { vb.value = fmt(val); });
      c.querySelectorAll('.s-pm').forEach((b) => b.addEventListener('click', () => {
        if (inp.disabled) return;
        const d = +b.dataset.d;
        if (q.log) { let x = +inp.value; const v0 = val; do { x += d; } while (x >= 0 && x <= 1000 && toVal(x) === v0); inp.value = Math.max(0, Math.min(1000, x)); }
        else inp.value = Math.max(q.min, Math.min(q.max, +inp.value + d * q.step));
        if (!q.log && decs(val)) { inp.value = val; val = Math.round(Math.max(q.min, Math.min(q.max, val + d * q.step)) * 100) / 100; vb.value = fmt(val); tr.style.setProperty('--pn', pos(val) / 100); inp.value = val; }
        else upd();
        vb.classList.remove('bump'); void vb.offsetWidth; vb.classList.add('bump');
      }));
      const go = c.querySelector('.gm-btn');
      let revealed = false;
      const reveal = async () => {
        if (revealed) { next(); return; }
        revealed = true; inp.disabled = true; vb.disabled = true; vb.value = fmt(val); go.disabled = true;
        const p = pts(q, val);
        st.ans.push({ g: val, p }); LS.set(key, st);
        const t = c.querySelector('.s-true');
        t.hidden = false; t.style.setProperty('--tn', Math.max(0, Math.min(100, pos(q.v))) / 100);
        t.querySelector('em').textContent = fq(q, q.v, q.dec);
        tr.classList.add('rev');
        await wait(650);
        const out = c.querySelector('.s-out');
        const diff = val - q.v;
        out.innerHTML = `<div class="s-real"><span>Echter Wert</span><b><span class="cu">0</span>${q.u ? ' ' + esc(q.u) : ''}</b>${q.note ? `<small>${esc(q.note)}</small>` : ''}</div>
          <div class="s-pts"><span>${q.log ? (Math.abs(diff) < q.v * 0.05 ? 'Fast genau getroffen' : `Du lagst ${val > q.v ? 'um den Faktor ' + nf(val / q.v, 1) + ' zu hoch' : 'um den Faktor ' + nf(q.v / val, 1) + ' zu niedrig'}`) : q.yr ? (Math.round(diff) === 0 ? 'Aufs Jahr genau!' : `Du lagst ${nf(Math.abs(Math.round(diff)), 0)} Jahr${Math.abs(Math.round(diff)) === 1 ? '' : 'e'} zu ${diff > 0 ? 'spät' : 'früh'}`) : `Abweichung ${diff >= 0 ? '+' : '−'}${nf(Math.abs(diff), Math.max(q.dec, dShow))} ${q.u === '%' ? 'Prozentpunkte' : esc(q.u)}`}</span><div class="pb"><i style="--w:${p}%"></i></div><b><span class="cp">0</span> Punkte</b></div>
          ${q.x ? `<p class="s-x">${esc(q.x)}</p>` : ''}
          ${q.link ? `<a class="gm-link" href="${q.link}" data-go>Zur Karte: ${esc(q.ll)} →</a>` : ''}`;
        if (q.yr) out.querySelector('.cu').textContent = fq(q, q.v, 0); else countUp(out.querySelector('.cu'), q.v, q.dec, 800);
        countUp(out.querySelector('.cp'), p, 0, 900);
        const lk = out.querySelector('[data-go]'); if (lk) lk.addEventListener('click', () => close());
        paintSteps();
        if (p >= 90) confetti(centerOf(t));
        go.textContent = i + 1 < st.qs.length ? 'Nächste Frage' : 'Auswertung';
        go.disabled = false; go.focus({ preventScroll: true });
      };
      const next = () => {
        if (i + 1 < st.qs.length) { c.classList.add('out'); setTimeout(() => ask(i + 1), RM ? 0 : 200); }
        else finish(true);
      };
      go.addEventListener('click', reveal);
      keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); reveal(); } };
    };

    const finish = (fresh) => {
      keyHandler = null;
      st.done = true; st.total = st.ans.reduce((a, b) => a + b.p, 0);
      if (fresh) { LS.set(key, st); record('schaetz', true, Math.floor(st.total / 100)); updBadge(); }
      paintSteps();
      stage.innerHTML = '';
      const box = root.querySelector('.s-end');
      const tot = st.total;
      const verdict = tot >= 425 ? 'Netzleitstelle!' : tot >= 330 ? 'Energieprofi' : tot >= 220 ? 'Solide Prognose' : tot >= 120 ? 'Mit Schwankungen' : 'Dunkelflaute';
      box.innerHTML = `<div class="gm-res won"><p class="eyebrow">${verdict}</p>
        <div class="s-total"><b class="ct">0</b><small>von 500 Punkten</small></div>
        <div class="s-list">${st.qs.map((q, i) => { const a = st.ans[i]; return `<a ${q.link ? `href="${q.link}" data-go` : ''} class="s-li" style="--i:${i}"><span class="q">${esc(q.q)}</span><span class="v">Du: ${fq(q, a.g, Math.max(decs(a.g), q.log ? (a.g < 1 ? 2 : a.g < 10 ? 1 : 0) : q.step < 0.1 ? 2 : q.step < 1 ? 1 : 0))} · echt: ${fq(q, q.v, q.dec)} ${esc(q.u)}</span><b class="${a.p >= 70 ? 'hi' : a.p >= 30 ? 'mid' : 'lo'}">${a.p}</b></a>`; }).join('')}</div></div>`;
      box.querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', () => close()));
      countUp(box.querySelector('.ct'), tot, 0, 1200);
      const sq = (p) => (p >= 90 ? '🟥' : p >= 70 ? '🟧' : p >= 40 ? '🟨' : p >= 15 ? '🟩' : '🟦');
      box.appendChild(footer('schaetz', `Energie-Schätzer Nr. ${DAYNO} · ${tot}/500\n` + st.ans.map((a) => sq(a.p)).join('')));
      if (fresh && tot >= 330) setTimeout(() => confetti(centerOf(box.querySelector('.s-total'))), 500);
    };

    if (st.done || st.ans.length >= st.qs.length) finish(!st.done);
    else ask(st.ans.length);
  }

  updBadge();
  // Mitternacht im Hintergrund: Zähler im Knopf aktualisieren
  setInterval(() => { const d = TODAY; setDay(); if (d !== TODAY) updBadge(); }, 60000);
})();
