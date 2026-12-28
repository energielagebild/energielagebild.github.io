/* Energie-Lagebild – Glas.
   Jede Glasfläche ist eine echte Linse (WebGL): Die Mitte ist klar, am Rand ist die Scheibe rund geschliffen.
   Dort werden die Blitze dahinter weit nach innen gebrochen, sodass sie sich stauchen und spiegeln, und die
   Farben spalten sich kaum merklich auf.

   Damit beim Scrollen nichts springt, liegt die Glas-Leinwand nicht fest im Fenster, sondern in der Seite:
   Der Browser schiebt sie zusammen mit den Karten, und in jedem Frame rückt sie dem Fenster nach.
   Dahinter steckt dieselbe Szene wie in bg.js, einmal je Frame gerendert, deshalb ist das Glas günstiger als ein
   backdrop-filter und läuft auch in Safari und auf dem iPhone. */
const root = document.documentElement;
const SC = window.bgScene;

const VS = 'attribute vec2 p;uniform vec4 uQ;uniform vec2 uC;varying vec2 vP;void main(){vP=mix(uQ.xy,uQ.xy+uQ.zw,p);gl_Position=vec4(vP.x/uC.x*2.-1.,1.-vP.y/uC.y*2.,0.,1.);}';
/* Fassung des Hintergrunds für den Bereich der Glas-Leinwand */
const SCENE_MAIN = `uniform vec2 uO;
void main(){gl_FragColor=vec4(scene(gl_FragCoord.xy+uO),1.);}`;
const LENS = `precision highp float;
varying vec2 vP;
uniform sampler2D uTex;
uniform vec2 uC,uM;uniform vec4 uB;uniform float uRad,uW,uA,uTint,uPx,uG,uBl,uHell;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
/* Abstand zum Rand eines Rechtecks mit runden Ecken, innen negativ */
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec2 dir(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;vec2 m=max(q,0.);vec2 n=dot(m,m)>0.?normalize(m):(q.x>q.y?vec2(1.,0.):vec2(0.,1.));return n*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);}
vec3 tex(vec2 p){return texture2D(uTex,vec2(p.x/uC.x,1.-p.y/uC.y)).rgb;}
void main(){
  vec2 b=uB.zw*.5,p=vP-uB.xy-b;
  float sd=box(p,b,uRad),cover=clamp(.5-sd/uPx,0.,1.);
  /* Die Scheibe liegt vor dem Hintergrund: weicher Schatten, nach unten versetzt */
  float schatten=mix(.62,.16,uHell)*exp(-max(0.,box(p-vec2(0.,uW*.16),b,uRad))/(uW*.26))*(1.-smoothstep(uW*.5,uW*.72,sd));
  if(cover<=0.){gl_FragColor=vec4(0.,0.,0.,schatten*uA);return;}
  /* Schliff: für die Brechung mindestens so rund wie der Rand breit ist, sonst entstehen Knicke in den Ecken */
  float R=min(max(uRad,uW*1.12),min(b.x,b.y));
  float d=max(0.,-box(p,b,R)),u=1.-clamp(d/uW,0.,1.);
  vec3 ink=mix(vec3(.03,.03,.034),vec3(.014,.014,.01),uHell),col=ink;
  /* Zur Mitte hin geht die Linse in reine Tönung über, dort scheint der Hintergrund selbst durch */
  float w=smoothstep(0.,.3,u);
  if(u>0.){
    vec2 n=dir(p,b,R);
    /* Wölbung wie eine geschliffene Kante: flach zur Mitte, steil am Rand. Nach außen wird das Bild gestaucht und spiegelt sich. */
    float s=uW*(1.1*u*u+3.1*pow(u,5.));
    /* Spektrum in neun Schritten statt drei Farbauszügen: Blau bricht stärker als Rot. Die Summe ist wieder Weiß, und
       weil jeder Bildpunkt über die Stauchung mittelt, bleiben feine Blitze ruhig und glatt. */
    vec3 sum=vec3(0.),gew=vec3(0.);float breit=.05+.05*u;
    float zufall=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
    for(int i=0;i<9;i++){
      float t=(float(i)+zufall*.7-4.)/4.;
      vec3 g=max(vec3(0.),1.-abs(vec3(t+.62,t,t-.62))*vec3(.95,1.15,.95));
      sum+=g*tex(vP-n*(s*(1.+t*breit)+t*(.6+2.2*u)));gew+=g;
    }
    col=sum/gew;
    float edge=max(0.,-sd),k=u*u;
    /* Tönung nur unter dem Inhalt, der geschliffene Rand bleibt klar und sammelt Licht */
    col=mix(col,ink,uTint*(1.-.97*smoothstep(.64,.92,u)));
    col*=1.+.75*k;
    /* Spiegelung der Umgebung an der steilen Kante (Fresnel) */
    float fres=pow(u,5.);
    col+=tex(vP+n*(4.+uW*.9*(1.-u)))*fres*.45;
    /* Licht von oben links, Gegenlicht unten rechts, dazu der Zeiger als Lichtquelle; ein Einschlag lässt die Kanten aufblitzen */
    float l=dot(n,normalize(vec2(-.62,-.78)));
    float lobe=.10+.90*pow(max(l,0.),3.)+.62*pow(max(-l,0.),4.);
    float pt=uG*exp(-dot(vP-uM,vP-uM)/52000.);
    float licht=(lobe+pt*.9)*(1.+uBl*.9);
    /* Kante: haarfeine helle Linie, darunter eine dunkle Kehle, dahinter der weiche Schein im Glas. Das gibt der Scheibe Dicke. */
    float linie=1.-smoothstep(.55*uPx,.9+uPx,abs(edge-.6));
    float kehle=smoothstep(1.2,2.6,edge)*(1.-smoothstep(2.6,uW*.22,edge));
    float zweite=exp(-pow((edge-uW*.17)/(uW*.05),2.));
    col*=1.-.38*kehle;
    col+=linie*.85*licht+zweite*.075*licht+(pow(u,4.)*.10+k*.03)*licht;
  }
  col=1.-exp(-col*1.18);col*=1.18;
  col+=(hash(gl_FragCoord.xy+7.)-.5)*(2./255.);
  vec4 glas=mix(vec4(ink,1.)*uTint,vec4(clamp(col,0.,1.),1.),w);
  /* Light Mode: dieselbe Scheibe, Schwarz und Weiß getauscht (Farben sind mit der Deckkraft malgenommen) */
  glas.rgb=mix(glas.rgb,glas.a-glas.rgb,uHell);
  gl_FragColor=(glas*cover+vec4(0.,0.,0.,schatten*(1.-cover)))*uA;
}`;

/* Eine Glas-Ebene: eine Leinwand, die alle übergebenen Flächen als Linsen zeichnet */
function layer(cv, opt) {
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const program = (v, f, names) => {
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, v)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, f));
    gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'Glas-Shader');
    const u = {}; names.forEach((k) => { u[k] = gl.getUniformLocation(pr, k); }); return { pr, u };
  };
  const scene = program('attribute vec2 p;void main(){gl_Position=vec4(p*2.-1.,0.,1.);}', SC.src + SCENE_MAIN, ['uR', 'uK', 'uT', 'uX', 'uP', 'uO', 'uZ', 'uF', 'uL', 'uE', 'uImg', 'uTakt']);
  gl.useProgram(scene.pr); gl.uniform1i(scene.u.uImg, 0); gl.uniform1i(scene.u.uTakt, 1);
  const lens = program(VS, LENS, ['uQ', 'uC', 'uM', 'uB', 'uRad', 'uW', 'uA', 'uTint', 'uPx', 'uG', 'uBl', 'uHell']);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  /* das Hintergrundbild aus bg.js, neu geladen, wenn sich dort die Größe ändert */
  const img = gl.createTexture(), takt = gl.createTexture(); let imgV = -1;
  const tex = gl.createTexture(), fb = gl.createFramebuffer();
  [takt, img, tex].forEach((t) => { gl.bindTexture(gl.TEXTURE_2D, t);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); });
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let w = 0, h = 0, dpr = 1, tw = 0, th = 0, lost = false, blank = true, slow = false, lastY = 0;
  cv.addEventListener('webglcontextlost', () => { lost = true; root.classList.remove('glw'); });
  const size = (W, H) => {
    /* Schafft das Gerät die Bildrate nicht (bg.js hat seine Auflösung schon ganz gesenkt), wird das Glas dauerhaft gröber */
    if (SC.q <= .5) slow = true;
    const D = Math.min(slow ? 1.25 : 2, devicePixelRatio || 1); if (W === w && H === h && D === dpr) return;
    w = W; h = H; dpr = D; cv.width = Math.round(w * D); cv.height = Math.round(h * D); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const q = Math.min(1, (slow ? 500 : 900) / Math.min(innerWidth, innerHeight)); /* feine Blitze brauchen fast die volle Auflösung */
    tw = Math.max(2, Math.round(w * q)); th = Math.max(2, Math.round(h * q));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  };
  return {
    get lost() { return lost; },
    draw(els, ptr) {
      if (lost || !SC.v) return;
      opt.place(size);
      const o = cv.getBoundingClientRect(), list = [];
      for (const e of els) {
        const a = opt.alpha ? opt.alpha(e.el) : 1; if (a <= .004) continue;
        const r = e.el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8 || r.bottom < o.top || r.top > o.bottom || r.right < o.left || r.left > o.right) continue;
        list.push([r.left - o.left, r.top - o.top, r.width, r.height, a, e]);
      }
      if (!list.length && blank) return;
      /* Außerhalb des Fensters nur so viel zeichnen, wie das Scrolltempo gerade braucht */
      const over = Math.min(h, 80 + 5 * Math.abs(scrollY - lastY)); lastY = scrollY;
      const vis0 = Math.max(0, -o.top - over), vis1 = Math.min(h, innerHeight - o.top + over);
      if (list.length) {
        /* 1. Hintergrund in die Textur */
        const q = th / h, U = scene.u;
        gl.bindTexture(gl.TEXTURE_2D, img);
        if (imgV !== SC.v) { imgV = SC.v; gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, SC.img);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, takt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, SC.takt); gl.activeTexture(gl.TEXTURE0); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, tw, th); gl.disable(gl.BLEND); gl.useProgram(scene.pr);
        gl.uniform2f(U.uR, innerWidth * q, innerHeight * q); gl.uniform1f(U.uK, 1); gl.uniform1f(U.uT, SC.t); gl.uniform2f(U.uZ, SC.z[0], SC.z[1]); gl.uniform1f(U.uX, SC.x); gl.uniform4fv(U.uF, SC.F); gl.uniform4fv(U.uL, SC.L); gl.uniform2fv(U.uE, SC.E);
        gl.uniform3fv(U.uP, SC.P); gl.uniform2f(U.uO, o.left * q, (innerHeight - o.bottom) * q);
        /* Reserve von 270 px: weiter greift die Brechung am Rand nicht nach innen */
        const s0 = Math.max(0, Math.floor((h - vis1 - 270) * q)), s1 = Math.min(th, Math.ceil((h - vis0 + 270) * q));
        gl.enable(gl.SCISSOR_TEST); gl.scissor(0, s0, tw, Math.max(1, s1 - s0));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.SCISSOR_TEST); gl.bindTexture(gl.TEXTURE_2D, tex);
      }
      /* 2. Linsen */
      const L = lens.u;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.useProgram(lens.pr); gl.uniform2f(L.uC, w, h); gl.uniform1f(L.uPx, 1 / dpr);
      gl.uniform2f(L.uM, ptr.x - o.left, ptr.y - o.top); gl.uniform1f(L.uG, ptr.on); gl.uniform1f(L.uHell, SC.hell); gl.uniform1f(L.uBl, Math.max(0, SC.E[0], ...SC.F) - .14);
      for (const [x, y, bw, bh, a, e] of list) {
        const m = Math.min(bw, bh), rad = Math.min(e.r, m / 2), W = Math.max(10, Math.min(44, m * .3)), R = Math.min(Math.max(rad, W * 1.12), m / 2);
        /* Teuer ist nur der geschliffene Rand: vier Streifen. Die Mitte ist reine Tönung und wird als Fläche gefüllt. */
        const I = Math.max(W, R - (R - W) * .7071), px = (v) => Math.round(v * dpr) / dpr;
        const aus = Math.ceil(W * .75), T = Math.max(y - aus, vis0), B = Math.min(y + bh + aus, vis1); if (B <= T) continue;
        const x0 = px(x + I), x1 = px(x + bw - I), y0 = Math.min(px(B), Math.max(px(T), px(y + I))), y1 = Math.max(y0, Math.min(px(B), px(y + bh - I)));
        gl.uniform4f(L.uB, x, y, bw, bh); gl.uniform1f(L.uRad, rad); gl.uniform1f(L.uW, W); gl.uniform1f(L.uA, a); gl.uniform1f(L.uTint, e.tint);
        for (const [qx, qy, qr, qb] of [[x - aus, T, x + bw + aus, y0], [x - aus, y1, x + bw + aus, B], [x - aus, y0, x0, y1], [x1, y0, x + bw + aus, y1]]) {
          if (qr <= qx || qb <= qy) continue; gl.uniform4f(L.uQ, qx, qy, qr - qx, qb - qy); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        if (x1 > x0 && y1 > y0) {
          const k = e.tint * a, t = (x, y) => (x + (1 - y - x) * SC.hell) * k; gl.enable(gl.SCISSOR_TEST); gl.clearColor(t(.03, .014), t(.03, .014), t(.034, .01), k);
          gl.scissor(Math.round(x0 * dpr), cv.height - Math.round(y1 * dpr), Math.round((x1 - x0) * dpr), Math.round((y1 - y0) * dpr)); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
        }
      }
      blank = !list.length;
    },
  };
}

if (SC) {
  try {
    const radius = (el) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const ptr = { x: 0, y: 0, on: 0, want: 0 };
    addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.want = e.pointerType === 'mouse' ? 1 : 0; }, { passive: true });
    document.addEventListener('pointerleave', () => { ptr.want = 0; });

    /* ---- Hauptseite ---- */
    const cv = document.createElement('canvas'); cv.id = 'glas'; cv.setAttribute('aria-hidden', 'true');
    /* in <main>, das seitlich abschneidet: sonst verbreitert die Leinwand auf dem Handy die Seite, wenn alles zur Seite fährt */
    const main = document.querySelector('main'); main.prepend(cv);
    let docH = main.offsetHeight, top = main.offsetTop;
    const page = layer(cv, {
      place(size) {
        /* oben und unten übersteht die Leinwand das Fenster, damit auch schnelles Scrollen keine Lücke zeigt */
        const H = Math.min(docH, Math.round(innerHeight * 1.5)); size(root.clientWidth, H);
        const y = Math.max(0, Math.min(docH - H, Math.round(scrollY - top - (H - innerHeight) / 2)));
        cv.style.transform = `translateY(${y}px)`;
      },
      /* Karten blenden beim ersten Erscheinen ein, das Glas blendet mit */
      alpha(el) {
        const f = fade.get(el); if (!f) return 1;
        if (!f.classList.contains('in')) return root.classList.contains('js') ? +getComputedStyle(f).opacity : 1;
        const o = +getComputedStyle(f).opacity; if (o > .999) fade.delete(el); return o;
      },
    });
    const fade = new Map(), near = new Map(), known = new WeakSet();
    new ResizeObserver(() => { docH = main.offsetHeight; top = main.offsetTop; }).observe(main);
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) near.set(e.target, { el: e.target, r: radius(e.target), tint: .88 }); else near.delete(e.target);
    }), { rootMargin: '30% 0px' });
    const scan = () => document.querySelectorAll('main :is(.glass,.news,.filter,.search),.foot').forEach((el) => {
      if (known.has(el)) return; known.add(el); const f = el.closest('.rv'); if (f) fade.set(el, f); io.observe(el);
    });
    addEventListener('resize', () => near.forEach((e) => { e.r = radius(e.el); }));

    /* ---- Technik- und Spiele-Seite: eigene Ebene, erst beim ersten Öffnen angelegt ---- */
    const side = new Map();
    const sideDraw = () => ['.tk', '.gm'].forEach((sel) => {
      const host = document.querySelector('body>' + sel); if (!host || host.hidden) return;
      const panel = host.querySelector(sel + '-panel'); if (!panel) return;
      let s = side.get(host);
      if (!s) {
        const c = document.createElement('canvas'); c.className = 'glas'; c.setAttribute('aria-hidden', 'true'); host.prepend(c);
        s = { L: layer(c, { place: (size) => size(host.clientWidth, host.clientHeight) }), e: { el: panel, r: 0, tint: .93 } }; side.set(host, s);
      }
      /* auf dem Handy füllt die Seite den ganzen Bildschirm: kein Rand, also auch keine Linse */
      s.e.r = radius(panel); const on = !!s.L && !s.L.lost && s.e.r > 0;
      if (panel.classList.contains('lens') !== on) panel.classList.toggle('lens', on);
      if (s.L) s.L.draw(on ? [s.e] : [], ptr);
    });

    if (page) {
      scan(); new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
      let first = true;
      SC.draw = () => {
        ptr.on = SC.reduce ? 0 : ptr.on + (ptr.want - ptr.on) * .12;
        const c = root.classList, away = c.contains('gm-prep') && !c.contains('gm-mv'); /* Hauptseite ist gerade nicht zu sehen */
        if (!away) page.draw(near.values(), ptr);
        sideDraw();
        if (first && !page.lost && SC.v) { first = false; c.add('glw'); }
      };
      /* Animationen aus (ruhe.js): nur neu zeichnen, wenn sich etwas verschiebt. Nach jedem Anlass noch kurz weiter, bis alles an seinem Platz ist. */
      let bis = 0, raf = 0, mind = 0; // mind: so viele Bilder kommen auf langsamen Geräten in jedem Fall noch
      const nach = () => { raf = 0; if (!SC.reduce) return; if (SC.draw) SC.draw(); if (mind-- > 0 || performance.now() < bis) raf = requestAnimationFrame(nach); };
      const wach = () => { if (!SC.reduce) return; bis = performance.now() + 250; mind = 4; raf = raf || requestAnimationFrame(nach); };
      wach(); ['scroll', 'resize', 'click', 'keydown', 'ruhe', 'licht'].forEach((t) => addEventListener(t, wach, { passive: true, capture: true }));
      new ResizeObserver(wach).observe(main); setInterval(() => { if (SC.reduce) raf = raf || requestAnimationFrame(nach); }, 1000);
    } else cv.remove();
  } catch (e) { root.classList.remove('glw'); SC.draw = null; document.querySelectorAll('#glas').forEach((c) => c.remove()); console.info('Glas ohne WebGL.', e); }
}

/* ---- Info-Fenster ----
   Es liegt über Text statt über dem Hintergrund. Chromium kann dort die Seite selbst brechen (SVG-Filter als
   backdrop-filter, Verschiebungskarte mit demselben Schliff); andere Browser behalten das Milchglas. */
const modal = document.getElementById('modal');
const chromium = !!(navigator.userAgentData && navigator.userAgentData.brands && navigator.userAgentData.brands.some((b) => /Chromium/.test(b.brand)));
if (modal && chromium && CSS.supports('backdrop-filter', 'url(#a)')) {
  const NS = 'http://www.w3.org/2000/svg';
  const host = document.createElementNS(NS, 'svg'); host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'; document.body.append(host);
  const BAND = 40, PUSH = 150; let key = '';
  /* Verschiebungskarte: rot = x, grün = y, 128 = keine Verschiebung */
  const mapURL = (w, h, r) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const R = Math.max(r, BAND * 1.12);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = x + .5 - w / 2, py = y + .5 - h / 2, qx = Math.abs(px) - w / 2 + R, qy = Math.abs(py) - h / 2 + R;
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), ml = Math.hypot(mx, my), sd = ml + Math.min(Math.max(qx, qy), 0) - R;
      const nx = (ml ? mx / ml : qx > qy ? 1 : 0) * (px < 0 ? -1 : 1), ny = (ml ? my / ml : qx > qy ? 0 : 1) * (py < 0 ? -1 : 1);
      const m = Math.pow(1 - Math.min(1, Math.max(0, -sd / BAND)), 2.3), i = (y * w + x) * 4;
      d[i] = 128 - nx * m * 127; d[i + 1] = 128 - ny * m * 127; d[i + 2] = 128; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); return c.toDataURL('image/png');
  };
  const fit = () => {
    const w = modal.offsetWidth, h = modal.offsetHeight; if (w < 8 || h < 8 || key === w + 'x' + h) return; key = w + 'x' + h;
    const id = 'lens-' + key, ch = (s, res, m) => `<feDisplacementMap in="b" in2="m" scale="${PUSH * 2 * s}" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix type="matrix" values="${m}" result="${res}"/>`;
    host.innerHTML = `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feImage href="${mapURL(w, h, parseFloat(getComputedStyle(modal).borderTopLeftRadius) || 0)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/>
      ${ch(.985, 'r', '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0')}${ch(1, 'g', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0')}${ch(1.015, 'bl', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0')}
      <feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="bl" mode="screen"/></filter>`;
    modal.style.backdropFilter = `url(#${id}) saturate(1.2)`; modal.classList.add('lens');
  };
  new ResizeObserver(fit).observe(modal);
}
