/* Tagesspiele: Stromwort, Vier Leitungen, Energie-Schätzer.
   Jeden Tag um Mitternacht (Berlin) neu, Serien und Spielstände im localStorage. */
(() => {
  'use strict';
  const S = window.SPIELE;
  const btn = document.getElementById('play-btn');
  if (!S || !btn) return;

  /* ---------- Helfer ---------- */
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wait = (ms) => new Promise((r) => setTimeout(r, RM ? 0 : ms));
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('spiel:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('spiel:' + k, JSON.stringify(v)); } catch (e) { /* privat */ } }
  };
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
    { k: 'bohr', name: 'Tiefenbohrung', ic: 'drop', sub: 'Nenne seltene Antworten und bohre möglichst tief.' },
    { k: 'schaetz', name: 'Energie-Schätzer', ic: 'target', sub: 'Fünf Zahlen schätzen: aus den Daten von gestern und fürs Bauchgefühl.' }
  ];
  const isDone = (k) => !!(LS.get(k + ':' + TODAY, {}).done);
  const updBadge = () => {
    const open = GAMES.filter((g) => !isDone(g.k)).length;
    btn.dataset.open = open;
    btn.querySelector('.pb-n').textContent = open ? open : '';
    btn.classList.toggle('all', !open);
    btn.setAttribute('aria-label', open ? `Tagesspiele, ${open} offen` : 'Tagesspiele, alle gespielt');
  };

  const dlg = el('div', 'gm');
  dlg.id = 'spiele'; dlg.hidden = true;
  dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-label', 'Tagesspiele');
  dlg.innerHTML = `<div class="gm-bg"></div>
    <div class="gm-panel">
      <header class="gm-h">
        <button class="gm-ib gm-back" type="button" aria-label="Zurück zur Übersicht">${icon('arrow-left')}</button>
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

  const open = (k) => {
    const d = TODAY; setDay(); if (d !== TODAY) updBadge();
    if (dlg.hidden) {
      dlg.hidden = false;
      document.documentElement.classList.add('gm-lock');
      requestAnimationFrame(() => dlg.classList.add('on'));
    }
    show(k || 'hub');
  };
  const close = () => {
    dlg.classList.remove('on'); clearTimers(); keyHandler = null;
    document.documentElement.classList.remove('gm-lock');
    setTimeout(() => { dlg.hidden = true; body.innerHTML = ''; }, RM ? 0 : 260);
    btn.focus({ preventScroll: true });
    updBadge();
  };
  const show = (k) => {
    clearTimers(); keyHandler = null; view = k;
    body.classList.remove('in'); void body.offsetWidth;
    body.innerHTML = '';
    dlg.dataset.view = k;
    backBtn.hidden = k === 'hub';
    if (k === 'hub') hub(); else if (k === 'wort') wort(); else if (k === 'leit') leit(); else if (k === 'schaetz') schaetz(); else if (k === 'bohr') bohr();
    body.classList.add('in');
    body.scrollTop = 0;
  };
  btn.addEventListener('click', () => open());
  dlg.querySelector('.gm-x').addEventListener('click', close);
  dlg.querySelector('.gm-bg').addEventListener('click', close);
  backBtn.addEventListener('click', () => { show('hub'); updBadge(); });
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
        if (g.k === 'bohr') res = `${nf(st.total || 0)} m tief`;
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
    if (k === 'bohr') return `<span class="a-bohr"><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span class="sh"></span><span class="bt"></span></span>`;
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
    (d) => { const r = lastRow(d.ee30 && d.ee30.rows, YDAY); return r && { id: 'ee', q: `Wie viel Prozent des Stroms kamen ${dayLabel(r.datum)} aus Erneuerbaren?`, u: '%', min: 0, max: 100, step: 1, dec: 1, v: r.anteil, link: '#jetzt', ll: 'Strom heute' }; },
    (d) => { const r = lastRow(d.hp && d.hp.rows, YDAY); if (!r) return null; const m = Math.max(...r.h), i = r.h.indexOf(m); return { id: 'pmax', q: `Was kostete die teuerste Stunde ${dayLabel(r.datum)} an der Strombörse?`, u: '€/MWh', min: 0, max: 500, step: 5, dec: 0, v: m, note: `um ${i} Uhr`, link: '#heatmap', ll: 'Heatmap Börsenpreis' }; },
    (d) => { const r = lastRow(d.hp && d.hp.rows, YDAY); if (!r) return null; const m = Math.min(...r.h), i = r.h.indexOf(m); return { id: 'pmin', q: `Und die günstigste Stunde ${dayLabel(r.datum)}?`, u: '€/MWh', min: -100, max: 300, step: 5, dec: 0, v: m, note: `um ${i} Uhr`, link: '#heatmap', ll: 'Heatmap Börsenpreis' }; },
    (d) => { const r = lastRow(d.hp && d.hp.rows, YDAY); if (!r) return null; const m = r.h.reduce((a, b) => a + b, 0) / r.h.length; return { id: 'pavg', q: `Wie hoch war der durchschnittliche Börsenstrompreis ${dayLabel(r.datum)}?`, u: '€/MWh', min: 0, max: 350, step: 5, dec: 0, v: m, link: '#heatmap', ll: 'Heatmap Börsenpreis' }; },
    (d) => { const r = lastRow(d.he && d.he.rows, YDAY); if (!r) return null; const m = Math.max(...r.h), i = r.h.indexOf(m); return { id: 'eemax', q: `Wie hoch war der Ökostrom-Anteil ${dayLabel(r.datum)} in der besten Stunde?`, u: '%', min: 0, max: 100, step: 1, dec: 1, v: m, note: `um ${i} Uhr`, link: '#heatmap', ll: 'Heatmap Erneuerbare' }; },
    (d) => { const r = kzv(d, 'gas_de'); return r && { id: 'gas', q: 'Wie voll sind die deutschen Gasspeicher gerade?', u: '%', min: 0, max: 100, step: 1, dec: 1, v: r.wert, link: '#maerkte', ll: 'Gasspeicher' }; },
    (d) => { const r = kzv(d, 'ttf'); return r && { id: 'ttf', q: 'Was kostet Erdgas im Großhandel (TTF, Frontmonat)?', u: '€/MWh', min: 0, max: 150, step: 1, dec: 1, v: r.wert, link: '#jetzt', ll: 'Kennzahlen' }; },
    (d) => { const r = kzv(d, 'co2'); return r && { id: 'co2', q: 'Was kostet eine Tonne CO₂ im EU-Emissionshandel?', u: '€/t', min: 0, max: 200, step: 1, dec: 0, v: r.wert, link: '#jetzt', ll: 'Kennzahlen' }; },
    (d) => { const r = kzv(d, 'brent'); return r && { id: 'brent', q: 'Wie viel kostet ein Barrel Rohöl der Sorte Brent?', u: '$', min: 20, max: 160, step: 1, dec: 1, v: r.wert, link: '#jetzt', ll: 'Kennzahlen' }; },
    (d) => { const rs = d.ks && d.ks.reihe; const r = rs && rs[rs.length - 1]; return r && r.super && { id: 'super', q: 'Was kostet ein Liter Super E5 in Deutschland im Schnitt?', u: '€/l', min: 1.2, max: 2.6, step: 0.01, dec: 2, v: r.super, link: '#kraftstoff', ll: 'Tanken & Heizen' }; },
    (d) => { const rs = d.ks && d.ks.reihe; const r = rs && rs[rs.length - 1]; return r && r.super && r.super_netto && { id: 'tax', q: 'Wie viel Prozent vom Superpreis sind Steuern und Abgaben?', u: '%', min: 0, max: 100, step: 1, dec: 0, v: (1 - r.super_netto / r.super) * 100, link: '#kraftstoff', ll: 'Tanken & Heizen' }; },
    (d) => { const a = d.mv && d.mv.tage7 && d.mv.tage7.anteile; return a && a.Wind != null && { id: 'wind', q: 'Welchen Anteil hatte Windstrom an der Erzeugung der letzten sieben Tage?', u: '%', min: 0, max: 100, step: 1, dec: 1, v: a.Wind, link: '#jetzt', ll: 'Strommix' }; },
    (d) => { const a = d.mv && d.mv.tage7 && d.mv.tage7.anteile; return a && a.Braunkohle != null && { id: 'bk', q: 'Wie viel Prozent des Stroms kamen in den letzten sieben Tagen aus Braunkohle?', u: '%', min: 0, max: 60, step: 1, dec: 1, v: a.Braunkohle, link: '#jetzt', ll: 'Strommix' }; },
    (d) => { const r = kzv(d, 'strom_hh'); return r && { id: 'hh', q: 'Was zahlen Haushalte im Schnitt für eine Kilowattstunde Strom?', u: 'ct/kWh', min: 10, max: 70, step: 0.5, dec: 1, v: r.wert, link: '#verbrauch', ll: 'Verbrauch' }; }
  ];
  const pts = (q, guess) => {
    const tol = (q.max - q.min) * 0.22;
    return Math.round(100 * Math.max(0, 1 - Math.abs(guess - q.v) / tol) ** 1.3);
  };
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
      const facts = shuffle((S.fakten || []).map((f, i) => ({ id: 'f' + i, q: f.q, u: f.u, min: f.min, max: f.max, step: f.step, dec: f.step < 0.1 ? 2 : f.step < 1 ? 1 : 0, v: f.v, note: f.src })), r);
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
      const mid = q.min + (q.max - q.min) / 2;
      let val = Math.round(mid / q.step) * q.step;
      const pos = (v) => ((v - q.min) / (q.max - q.min)) * 100;
      stage.innerHTML = '';
      const c = el('div', 's-q');
      c.innerHTML = `<p class="eyebrow">Frage ${i + 1} von ${st.qs.length}</p>
        <h3>${esc(q.q)}</h3>
        <div class="s-val"><b>${nf(val, q.step < 0.1 ? 2 : q.step < 1 ? 1 : 0)}</b><small>${esc(q.u)}</small></div>
        <div class="s-track" style="--p:${pos(val)}%">
          <input type="range" min="${q.min}" max="${q.max}" step="${q.step}" value="${val}" aria-label="Deine Schätzung">
          <span class="s-true" hidden><i></i><em></em></span>
        </div>
        <div class="s-scale"><span>${nf(q.min, q.step < 1 ? 1 : 0)}</span><span>${nf(q.max, q.step < 1 ? 1 : 0)} ${esc(q.u)}</span></div>
        <div class="s-out"></div>
        <div class="s-ctl"><button class="gm-btn hot" type="button">Schätzen</button></div>`;
      stage.appendChild(c);
      const inp = c.querySelector('input'), vb = c.querySelector('.s-val b'), tr = c.querySelector('.s-track');
      const dShow = q.step < 0.1 ? 2 : q.step < 1 ? 1 : 0;
      inp.addEventListener('input', () => { val = +inp.value; vb.textContent = nf(val, dShow); tr.style.setProperty('--p', pos(val) + '%'); });
      const go = c.querySelector('.gm-btn');
      let revealed = false;
      const reveal = async () => {
        if (revealed) { next(); return; }
        revealed = true; inp.disabled = true; go.disabled = true;
        const p = pts(q, val);
        st.ans.push({ g: val, p }); LS.set(key, st);
        const t = c.querySelector('.s-true');
        t.hidden = false; t.style.setProperty('--t', Math.max(0, Math.min(100, pos(q.v))) + '%');
        t.querySelector('em').textContent = nf(q.v, q.dec);
        tr.classList.add('rev');
        await wait(650);
        const out = c.querySelector('.s-out');
        const diff = val - q.v;
        out.innerHTML = `<div class="s-real"><span>Echter Wert</span><b><span class="cu">0</span> ${esc(q.u)}</b>${q.note ? `<small>${esc(q.note)}</small>` : ''}</div>
          <div class="s-pts"><span>Abweichung ${diff >= 0 ? '+' : '−'}${nf(Math.abs(diff), Math.max(q.dec, dShow))} ${esc(q.u)}</span><div class="pb"><i style="--w:${p}%"></i></div><b><span class="cp">0</span> Punkte</b></div>
          ${q.link ? `<a class="gm-link" href="${q.link}" data-go>Zur Karte: ${esc(q.ll)} →</a>` : ''}`;
        countUp(out.querySelector('.cu'), q.v, q.dec, 800);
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
        <div class="s-list">${st.qs.map((q, i) => { const a = st.ans[i]; return `<a ${q.link ? `href="${q.link}" data-go` : ''} class="s-li" style="--i:${i}"><span class="q">${esc(q.q)}</span><span class="v">Du: ${nf(a.g, q.step < 0.1 ? 2 : q.step < 1 ? 1 : 0)} · echt: ${nf(q.v, q.dec)} ${esc(q.u)}</span><b class="${a.p >= 70 ? 'hi' : a.p >= 30 ? 'mid' : 'lo'}">${a.p}</b></a>`; }).join('')}</div></div>`;
      box.querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', () => close()));
      countUp(box.querySelector('.ct'), tot, 0, 1200);
      const sq = (p) => (p >= 90 ? '🟥' : p >= 70 ? '🟧' : p >= 40 ? '🟨' : p >= 15 ? '🟩' : '🟦');
      box.appendChild(footer('schaetz', `Energie-Schätzer Nr. ${DAYNO} · ${tot}/500\n` + st.ans.map((a) => sq(a.p)).join('')));
      if (fresh && tot >= 330) setTimeout(() => confetti(centerOf(box.querySelector('.s-total'))), 500);
    };

    if (st.done || st.ans.length >= st.qs.length) finish(!st.done);
    else ask(st.ans.length);
  }

  /* ---------- Tiefenbohrung: seltene Antworten bohren tiefer ---------- */
  const TIER = [
    { n: 'Nicht gültig', m: 0, c: 't0', e: '⬛' },
    { n: 'Häufig', m: 100, c: 't1', e: '🟫' },
    { n: 'Selten', m: 300, c: 't2', e: '🟧' },
    { n: 'Tiefenfund', m: 700, c: 't3', e: '🟥' },
    { n: 'Einer unter Millionen', m: 1500, c: 't4', e: '💎' }
  ];
  const LAYERS = [
    [0, 'Mutterboden', '#5a3b22'], [150, 'Sand und Kies', '#8a6a3a'], [600, 'Ton', '#6b5a4a'], [1200, 'Sandstein', '#9a5a32'],
    [2000, 'Kalkstein', '#7d7a70'], [3200, 'Salzstock', '#a7a2b0'], [4500, 'Granit', '#4a4550'], [6000, 'Heißes Tiefenwasser', '#c0442a'], [8500, 'Glühendes Gestein', '#ff5a1a']
  ];
  const layerAt = (m) => LAYERS.filter((l) => m >= l[0]).pop();
  const norm = (x) => String(x).toLowerCase().replace(/₂/g, '2').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');
  const lev = (a, b) => {
    if (Math.abs(a.length - b.length) > 2) return 9;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  };
  const judge = async (q, raw) => {
    const x = norm(raw);
    if (x.length < 2) return { t: 0 };
    let best = null;
    for (const [t, ...names] of q.a) for (const nm of names) {
      const y = norm(nm);
      if (y === x) return { t, name: names[0] === nm ? nm : nm };
      const tol = y.length >= 9 ? 2 : y.length >= 5 ? 1 : 0;
      if (tol && (!best || best.t < t) && lev(x, y) <= tol) best = { t, name: nm };
    }
    if (best) return best;
    if (q.r) { // Regel: Wortanfang/-ende, echtes Wort aus der Wortliste
      const [kind, part, t] = q.r;
      const up = x.toUpperCase();
      const ok = kind === 'pre' ? x.startsWith(part) && x.length > part.length + 2 : x.endsWith(part) && x.length > part.length + 2;
      if (ok) { const dict = await loadDict(); if (!dict || dict.has(up)) return { t, name: raw.trim() }; }
    }
    return { t: 0 };
  };
  const bohrOrder = S.bohr ? shuffle(S.bohr.map((_, i) => i), rng(hash('bohr-v1'))) : [];
  function bohr() {
    titleB.textContent = 'Tiefenbohrung';
    titleS.textContent = `Nr. ${DAYNO} · ${dateLabel()}`;
    const N = Math.min(7, bohrOrder.length), SEC = 25;
    const qs = Array.from({ length: N }, (_, i) => S.bohr[bohrOrder[mod((DAYNO - 1) * N + i, bohrOrder.length)]]);
    const key = 'bohr:' + TODAY;
    const st = LS.get(key, { ans: [], done: false });
    const depth = () => st.ans.reduce((a, b) => a + TIER[b.t].m, 0);
    const MAXD = 9000;

    const root = el('div', 'gm-bohr');
    root.innerHTML = `<div class="b-shaft" aria-hidden="true">
        <div class="b-rig">${icon('drop')}</div>
        <div class="b-earth">${LAYERS.map((l, i) => { const nx = (LAYERS[i + 1] || [MAXD])[0]; return `<i style="top:${(l[0] / MAXD) * 100}%;height:${((nx - l[0]) / MAXD) * 100}%;--lc:${l[2]}"><em>${l[1]}</em></i>`; }).join('')}
          <span class="b-hole"></span><span class="b-bit"></span></div>
      </div>
      <div class="b-main"><div class="b-top"><div class="b-depth"><b>0</b><small>m tief</small></div><div class="b-layer"></div></div><div class="b-stage"></div><div class="b-end"></div></div>`;
    body.appendChild(root);
    const hole = root.querySelector('.b-hole'), bit = root.querySelector('.b-bit');
    const dB = root.querySelector('.b-depth b'), lyr = root.querySelector('.b-layer');
    const stage = root.querySelector('.b-stage');
    let shown = 0;
    const paintDepth = (anim) => {
      const d = depth(), pc = Math.min(100, (d / MAXD) * 100);
      hole.style.height = pc + '%'; bit.style.top = pc + '%';
      root.classList.toggle('drill', !!anim);
      if (anim) { countFrom(dB, shown, d, 1100); setTimeout(() => root.classList.remove('drill'), 1150); } else dB.textContent = nf(d);
      shown = d;
      const L = layerAt(d); lyr.innerHTML = `<i style="background:${L[2]}"></i>${L[1]}`;
    };
    const countFrom = (node, a, b, ms) => {
      if (RM) { node.textContent = nf(b); return; }
      const t0 = performance.now();
      const f = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); node.textContent = nf(Math.round(a + (b - a) * e)); if (k < 1) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    };
    paintDepth(false);

    const rareList = (q, t) => q.a.filter((x) => x[0] >= Math.max(3, t + 1)).flatMap((x) => x.slice(1).filter((n) => n.length > 3).slice(0, 3).map((n) => [x[0], n])).slice(0, 5);

    const ask = (i) => {
      const q = qs[i];
      stage.innerHTML = '';
      const c = el('div', 'b-q');
      c.innerHTML = `<p class="eyebrow">Frage ${i + 1} von ${N}</p>
        <h3>${esc(q.q)}</h3>
        <div class="b-timer"><i></i><span>${SEC}</span></div>
        <form class="b-form" autocomplete="off"><input type="text" maxlength="40" placeholder="Deine Antwort" aria-label="Deine Antwort" enterkeyhint="go" autocapitalize="sentences" spellcheck="false"><button class="gm-btn hot" type="submit">Bohren</button></form>
        <div class="b-out"></div>`;
      stage.appendChild(c);
      const inp = c.querySelector('input'), form = c.querySelector('form'), bar = c.querySelector('.b-timer i'), sec = c.querySelector('.b-timer span');
      setTimeout(() => inp.focus({ preventScroll: true }), 50);
      const t0 = Date.now(); let fin = false;
      const tick = setInterval(() => {
        const left = Math.max(0, SEC - (Date.now() - t0) / 1000);
        bar.style.transform = `scaleX(${left / SEC})`; sec.textContent = Math.ceil(left);
        c.classList.toggle('hurry', left < 6);
        if (left <= 0) submit(true);
      }, 100);
      timers.push(tick);
      const submit = async (timeout) => {
        if (fin) return; fin = true; clearInterval(tick);
        inp.disabled = true; form.querySelector('button').disabled = true;
        const raw = timeout ? '' : inp.value;
        const r = timeout && !inp.value.trim() ? { t: 0 } : await judge(q, timeout ? inp.value : raw);
        st.ans.push({ a: (timeout ? inp.value : raw).trim(), t: r.t, n: r.name || '' }); LS.set(key, st);
        const T = TIER[r.t];
        const out = c.querySelector('.b-out');
        const rl = rareList(q, r.t);
        out.innerHTML = `<div class="b-res ${T.c}"><span class="tg">${r.t === 4 ? icon('diamond') : ''}${T.n}</span><b>${r.t ? '+' + nf(T.m) + ' m' : (timeout && !inp.value.trim() ? 'Zeit abgelaufen' : 'Kein Treffer')}</b></div>
          ${rl.length ? `<p class="b-rare"><span>${r.t >= 3 ? 'Ebenfalls tief:' : 'Tiefer wären gewesen:'}</span> ${rl.map(([t, n]) => `<em class="t${t}">${esc(n)}</em>`).join(' ')}</p>` : ''}
          <div class="s-ctl"><button class="gm-btn hot" type="button">${i + 1 < N ? 'Weiterbohren' : 'Auswertung'}</button></div>`;
        paintDepth(r.t > 0);
        if (r.t === 4) confetti(centerOf(out.querySelector('.b-res')));
        const nb = out.querySelector('.gm-btn');
        nb.focus({ preventScroll: true });
        nb.addEventListener('click', () => { if (i + 1 < N) { c.classList.add('out'); setTimeout(() => ask(i + 1), RM ? 0 : 200); } else finish(true); });
        keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); nb.click(); } };
      };
      form.addEventListener('submit', (e) => { e.preventDefault(); if (inp.value.trim()) submit(false); });
      keyHandler = null;
    };

    const finish = (fresh) => {
      keyHandler = null;
      st.done = true; st.total = depth();
      if (fresh) { LS.set(key, st); record('bohr', true, null); updBadge(); }
      stage.innerHTML = '';
      const d = st.total, L = layerAt(d);
      const box = root.querySelector('.b-end');
      box.innerHTML = `<div class="gm-res won"><p class="eyebrow">Bohrung beendet</p>
        <div class="s-total"><b class="ct">0</b><small>Meter tief · ${esc(L[1])}</small></div>
        <p class="b-cmp">${d >= 9000 ? 'Tiefer als fast jede Bohrung in Deutschland.' : d >= 6000 ? 'Hier holt man Wärme für Geothermie-Kraftwerke.' : d >= 3000 ? 'So tief liegen viele Erdgaslagerstätten.' : d >= 1000 ? 'Hier beginnen tiefe Erdwärmebohrungen.' : 'Erdwärmesonden für Häuser reichen etwa 100 Meter tief.'}</p>
        <div class="s-list">${qs.map((q, i) => { const a = st.ans[i] || { a: '', t: 0 }; return `<div class="s-li" style="--i:${i}"><span class="q">${esc(q.q)}</span><span class="v">${a.a ? esc(a.a) : '–'}${a.t ? ' · ' + TIER[a.t].n : ''}</span><b class="b${a.t}">${a.t ? '+' + nf(TIER[a.t].m) : '0'}</b></div>`; }).join('')}</div></div>`;
      countUp(box.querySelector('.ct'), d, 0, 1300);
      box.appendChild(footer('bohr', `Tiefenbohrung Nr. ${DAYNO} · ${nf(d)} m\n` + st.ans.map((a) => TIER[a.t].e).join('')));
      if (fresh && d >= 4000) setTimeout(() => confetti(centerOf(box.querySelector('.s-total'))), 500);
    };

    if (st.done || st.ans.length >= N) finish(!st.done);
    else {
      const p = el('div', 'b-start');
      if (!st.ans.length) {
        p.innerHTML = `<p>Sieben Fragen, je ${SEC} Sekunden. Gesucht sind richtige Antworten, die möglichst wenige nennen: Je seltener, desto tiefer bohrst du.</p>
          <div class="b-tiers">${TIER.slice(1).map((t) => `<span class="${t.c}">${t.n} <b>+${nf(t.m)} m</b></span>`).join('')}</div>
          <div class="s-ctl"><button class="gm-btn hot" type="button">Bohrung starten</button></div>`;
        stage.appendChild(p);
        p.querySelector('button').addEventListener('click', () => ask(0));
        keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); ask(0); } };
      } else ask(st.ans.length);
    }
  }

  updBadge();
  // Mitternacht im Hintergrund: Zähler im Knopf aktualisieren
  setInterval(() => { const d = TODAY; setDay(); if (d !== TODAY) updBadge(); }, 60000);
})();
