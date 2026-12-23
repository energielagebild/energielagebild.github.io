/* Energie-Lagebild – Hintergrund.
   Ein ruhiges Wärmebild (WebGL): verwirbeltes Rauschen, auf die Wärmebild-Skala gelegt,
   darüber liegt das Glas (glass.js). Die "Temperatur" folgt dem Abschnitt, der gerade zu sehen ist;
   oben im Kopf hängt sie am heutigen Börsenstrompreis (app.js setzt data-hero-temp).
   Gerendert in angepasster Auflösung mit voller Bildrate, pausiert im Hintergrund-Tab. */
const cv = document.getElementById('bg');
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || root.classList.contains('still');
const gl = cv && (cv.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power', preserveDrawingBuffer: false }));

if (gl) {
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  /* Die Szene als eigener Baustein: das Glas (glass.js) rechnet damit genau dasselbe Wärmebild */
  const sceneSrc = `precision mediump float;
#define VK 1.65
#define VP .82
uniform vec2 uR;uniform float uK,uT,uTemp,uS,uA,uTm,uX;uniform vec2 uM;uniform vec3 uP[6];
vec3 pal(float t){
  t=clamp(t,0.,1.);
  vec3 c0=vec3(.02,.01,.06),c1=vec3(.08,.04,.24),c2=vec3(.18,.14,.66),c3=vec3(.12,.49,.94),
       c4=vec3(.12,.82,.82),c5=vec3(.34,.89,.42),c6=vec3(.95,.92,.2),c7=vec3(1.,.36,.05),c8=vec3(.86,.0,.05);
  float s=t*8.;
  vec3 c=mix(c0,c1,clamp(s,0.,1.));
  c=mix(c,c2,clamp(s-1.,0.,1.));c=mix(c,c3,clamp(s-2.,0.,1.));c=mix(c,c4,clamp(s-3.,0.,1.));
  c=mix(c,c5,clamp(s-4.,0.,1.));c=mix(c,c6,clamp(s-5.,0.,1.));c=mix(c,c7,clamp(s-6.,0.,1.));c=mix(c,c8,clamp(s-7.,0.,1.));
  return c;
}
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
/* Wertrauschen mit quintischer Glättung: keine Kanten, keine Ecken */
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.42;}return s/.7882;}
float blob(vec2 p,vec2 c,float r){vec2 d=p-c;return exp(-dot(d,d)/(r*r));}
/* Die Wärmebild-Szene an einer Bildschirmstelle fc (Pixel) */
vec3 scene(vec2 fc){
  float vy=uR.y*uK;float a=uR.x/vy;vec2 p=(fc-.5*uR)/vy;
  p/=mix(.7,1.,clamp(a,0.,1.)); /* Hochformat: Flecken etwas kleiner */
  float t=uT;
  /* Konvektion: warme Luft steigt, das ganze Feld treibt langsam nach oben; beim Scrollen läuft es mit */
  vec2 q=p+vec2(uX*a/mix(.7,1.,clamp(a,0.,1.)),uS*.55-t*.012); /* uX: Kamera-Schwenk in Bildschirmbreiten (Spiele-Seite) */
  /* 1) Umgebungswärme: verwirbeltes Rauschen (Domain Warping nach Inigo Quilez), sehr langsam */
  vec2 w1=vec2(fbm(q*1.6+vec2(0.,t*.02)),fbm(q*1.6+vec2(5.2,1.3)-t*.017));
  vec2 w2=vec2(fbm(q*1.6+.9*w1+vec2(1.7,9.2)+t*.025),fbm(q*1.6+.9*w1+vec2(8.3,2.8)-t*.02));
  float amb=fbm(q*1.6+1.0*w2);
  vec2 qw=q+.17*(w2-.5);
  /* 2) Wärmequellen auf einem unregelmäßigen Raster: jede heizt auf, gibt die Wärme ab und
        zerfließt dabei wie bei echter Wärmeleitung (Radius wächst mit der Wurzel der Zeit, Spitze sinkt) */
  float f=0.;const float S=.38;vec2 g=floor(qw/S);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 c=g+vec2(float(i),float(j));vec2 r=h2(c);vec2 r2=h2(c+17.3);
    float per=11.+10.*r2.x;float ag=fract(t/per+r.x*3.7);
    float amp=smoothstep(0.,.22,ag)*(1.-smoothstep(.45,1.,ag))*(.55+.75*r2.y);
    float rad=S*(.22+.30*sqrt(ag))*(.85+.3*r.y);
    vec2 pos=(c+.5+.28*(r-.5))*S+vec2(.03*sin(t*.2+6.283*r2.y),.06*ag);
    f+=amp*(.55+.45/(.6+ag*1.6))*blob(qw,pos,rad);
  }
  f=f*1.05+smoothstep(.3,.85,amb)*.5;
  f*=.9; /* etwas zurückgenommen (Toms Wunsch: rund 20 % weniger Wärmebild) */
  /* Cursor: eine Wärmespur, die dem Zeiger ohne Verzögerung folgt und nachglüht */
  for(int i=0;i<6;i++){f+=uP[i].z*blob(p,uP[i].xy,.075+.018*float(i));}
  /* Wärmebild-Skala über den ganzen Bereich bis Rot und Weißglut */
  float v=1.-exp(-f*VK);
  v=smoothstep(.04,.97,v);
  float idx=.02+.98*pow(v,VP);float hot=smoothstep(.93,1.15,idx+.07*smoothstep(.72,.9,idx));idx=min(1.,idx+.07*smoothstep(.72,.9,idx));
  vec3 col=pal(idx)*(.16+.84*smoothstep(.0,.5,v));
  /* Lavakern: tiefes, sattes Rot mit leicht glühender Maserung statt flacher Fläche */
  col=mix(col,mix(vec3(.62,0.,.03),vec3(1.,.16,.04),smoothstep(.35,.75,amb)),hot*.75);
  col*=.56+.46*smoothstep(.74,.93,idx);
  /* kräftiger, wie unter dem Glas: Sättigung und Helligkeit angehoben, keine Höhenlinien mehr */
  float lu=dot(col,vec3(.2126,.7152,.0722));col=max(mix(vec3(lu),col,1.42),0.)*.8;
  return col;
}
`;
  const fs = sceneSrc + `void main(){
  vec2 fc=gl_FragCoord.xy;vec2 uv=.5+(fc-.5*uR)/(uR*vec2(1.,uK));
  vec3 col=scene(fc);
  /* Vignette */
  float vg=smoothstep(1.25,.25,length((uv-.5)*vec2(1.1,1.3)));
  col*=.35+.65*vg;
  /* Korn und Dithering direkt im Shader (spart eine Mischebene über der ganzen Seite) */
  col+=(h(fc+fract(uT*.37)*91.)-.5)*(1.6/255.+.008*length(col));
  gl_FragColor=vec4(col,1.);
}`;
  const ext = gl.getExtension('OES_standard_derivatives');
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  try {
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, (ext ? '#extension GL_OES_standard_derivatives : enable\n' : '#define fwidth(x) (0.02)\n') + fs));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uR', 'uK', 'uT', 'uTemp', 'uS', 'uM', 'uP', 'uA', 'uTm', 'uX'].forEach((k) => { U[k] = gl.getUniformLocation(pr, k); });

    /* Das Feld ist weich, daher reicht eine niedrige Renderauflösung (CSS skaliert glatt hoch).
       Die Auflösung passt sich an: bleibt die Bildrate unter der Bildwiederholrate des Monitors,
       wird sie gesenkt, ist Luft, wird sie wieder erhöht. So läuft es mit 120/144 Hz. */
    let Q = 0.85;
    /* Auf dem Handy ragt die Leinwand über den sichtbaren Bereich hinaus (unter Notch und Browserleiste);
       uK hält Maßstab und Mitte am sichtbaren Bereich, damit das Bild gleich bleibt. */
    let K = 1;
    const size = () => { const ch = cv.clientHeight || innerHeight; K = Math.min(1, innerHeight / ch); const w = Math.max(2, Math.round(innerWidth * Q)), hh = Math.max(2, Math.round(ch * Q)); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; gl.viewport(0, 0, w, hh); } };
    size(); addEventListener('resize', size);
    const perf = { n: 0, sum: 0, best: 1e9 };
    const adapt = (ms) => {
      perf.n++; perf.sum += ms; perf.best = Math.min(perf.best, ms);
      if (perf.n < 90) return;
      const avg = perf.sum / perf.n, ideal = Math.max(4, perf.best); // beste Framezeit ≈ Monitor-Takt
      if (avg > ideal * 1.35 && Q > 0.5) { Q = Math.max(0.5, Q - 0.06); size(); }
      else if (avg < ideal * 1.08 && Q < 1) { Q = Math.min(1, Q + 0.05); size(); }
      perf.n = 0; perf.sum = 0; perf.best = 1e9;
    };

    /* Temperatur je Abschnitt */
    const BASE = { hero: .7, jetzt: .62, system: .68, heatmap: .78, verbrauch: .5, ausbau: .4, maerkte: .74, kraftstoff: .6, wasserstoff: .52, emobil: .44, europa: .46, recht: .4, news: .56, glossar: .44 };
    let target = BASE.hero, temp = 0; // startet kalt und wärmt auf
    const tempRaw = (k) => (k === 'hero' && root.dataset.heroTemp ? Math.max(.35, Math.min(1, +root.dataset.heroTemp)) : BASE[k] ?? .6); const tempOf = () => .62; /* überall gleiche Farbverhältnisse (Toms Wunsch) */
    let active = 'hero'; const CALM = new Set(['hero', 'jetzt', 'system']); let act = 0, tm = 0;
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { active = e.target.dataset.temp; target = tempOf(active); } }), { rootMargin: '-45% 0px -50% 0px' });
      document.querySelectorAll('[data-temp]').forEach((s) => io.observe(s));
    }
    new MutationObserver(() => { target = tempOf(active); }).observe(root, { attributes: true, attributeFilter: ['data-hero-temp'] });

    let mx = 0, my = 0, tmx = 0, tmy = 0, hasP = false, pmx = 0, pmy = 0, energy = 0;
    /* Spurpunkte: der erste sitzt genau am Zeiger, jeder weitere läuft dem vorigen nach */
    const trail = Array.from({ length: 6 }, () => [0, 0]); const P = new Float32Array(18);
    const toP = (x, y) => { const k = 1 / Math.max(1, innerHeight) / (innerWidth >= innerHeight ? 1 : (0.62 + 0.38 * innerWidth / innerHeight)); return [(x - innerWidth / 2) * k, -(y - innerHeight / 2) * k]; };
    addEventListener('pointermove', (e) => { [tmx, tmy] = toP(e.clientX, e.clientY); if (!hasP) { hasP = true; trail.forEach((t) => { t[0] = tmx; t[1] = tmy; }); pmx = tmx; pmy = tmy; } }, { passive: true });
    document.addEventListener('pointerleave', () => { hasP = false; });

    let last = 0, t0 = performance.now(), sc = 0;
    /* Kamera-Schwenk: dieselbe Kurve wie der Seitenwechsel in games.css (easeInOutQuart) */
    let cam = 0, camFrom = 0, camTo = 0, camT0 = 0, camMs = 1;
    /* dieselbe cubic-bezier wie --gm-ez in games.css, damit Wärmebild und Seite exakt gleich laufen */
    const bez = (x1, y1, x2, y2) => {
      const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
      const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t, dX = (t) => (3 * ax * t + 2 * bx) * t + cx;
      return (x) => { let t = x; for (let i = 0; i < 8; i++) { const e = X(t) - x, d = dX(t); if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break; t -= e / d; } t = Math.min(1, Math.max(0, t)); return Y(t); };
    };
    const eio = bez(.55, 0, .25, 1);
    window.bgCam = (to, ms, at) => { camFrom = cam; camTo = to; camT0 = at == null ? performance.now() : at; camMs = Math.max(1, ms); if (reduce) { cam = to; last = 0; frame(performance.now() + 1e4); } };
    /* Schnittstelle zum Glas: gleiche Szene, gleicher Moment, gleicher Frame */
    const SC = window.bgScene = { src: sceneSrc, t: 0, s: 0, x: 0, P, q: Q, reduce, draw: null };
    const frame = (now) => {
      if (!document.hidden) {
        const ms = last ? now - last : 16; const dt = Math.min(.1, ms / 1000); last = now; if (ms < 100 && now - camT0 > camMs + 300) adapt(ms); /* während des Kameraschwenks keine Auflösungssprünge */
        temp += (target - temp) * Math.min(1, dt * 1.6);
        act += ((CALM.has(active) ? 0 : 1) - act) * Math.min(1, dt * .8); tm += dt * (1 + act * 2.2);
        const want = scrollY / Math.max(1, innerHeight); sc += (want - sc) * Math.min(1, dt * 4);
        mx += (tmx - mx) * Math.min(1, dt * 2); my += (tmy - my) * Math.min(1, dt * 2);
        /* Spur: Kopf direkt am Zeiger, Glieder folgen frameraten-unabhängig */
        trail[0][0] = tmx; trail[0][1] = tmy;
        for (let i = 1; i < 6; i++) { const k = 1 - Math.exp(-dt * (26 - i * 3)); trail[i][0] += (trail[i - 1][0] - trail[i][0]) * k; trail[i][1] += (trail[i - 1][1] - trail[i][1]) * k; }
        const sp = Math.hypot(tmx - pmx, tmy - pmy) / Math.max(dt, 1e-3); pmx = tmx; pmy = tmy;
        energy += ((hasP ? Math.min(1, .25 + sp * .45) : 0) - energy) * (1 - Math.exp(-dt * (sp > .05 ? 10 : 2.5)));
        for (let i = 0; i < 6; i++) { P[i * 3] = trail[i][0]; P[i * 3 + 1] = trail[i][1]; P[i * 3 + 2] = energy * (.42 - i * .055); }
        gl.uniform3fv(U.uP, P);
        gl.uniform2f(U.uR, cv.width, cv.height); gl.uniform1f(U.uK, K); gl.uniform1f(U.uT, (now - t0) / 1000); gl.uniform1f(U.uTemp, temp);
        { const k = Math.min(1, (performance.now() - camT0) / camMs); cam = camFrom + (camTo - camFrom) * (reduce ? 1 : eio(k)); }
        gl.uniform1f(U.uX, cam);
        gl.uniform1f(U.uS, sc); gl.uniform1f(U.uA, act); gl.uniform1f(U.uTm, tm); gl.uniform2f(U.uM, mx, my);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        SC.q = Q; SC.t = (now - t0) / 1000; SC.s = sc; SC.x = cam; if (SC.draw) SC.draw(now);
        if (!cv.classList.contains('on')) { cv.classList.add('on'); root.classList.add('gl'); }
      }
      if (!reduce) requestAnimationFrame(frame);
    };
    if (reduce) {
      // ein ruhiges Standbild, beim Abschnittswechsel neu gezeichnet
      temp = target; const still = () => { temp = target; last = 0; frame(performance.now() + 1e4); };
      still(); addEventListener('resize', still);
      setInterval(() => { if (Math.abs(temp - target) > .01) still(); }, 600);
    } else requestAnimationFrame(frame);
  } catch (e) { console.info('Hintergrund ohne WebGL.', e); }
}
