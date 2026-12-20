/* Energie-Lagebild – Hintergrund.
   Ein ruhiges Wärmebild (WebGL): verwirbeltes Rauschen, auf die Wärmebild-Skala gelegt,
   dazu feine Höhenlinien. Die "Temperatur" folgt dem Abschnitt, der gerade zu sehen ist;
   oben im Kopf hängt sie am heutigen Börsenstrompreis (app.js setzt data-hero-temp).
   Unter den Glaskarten bricht der Shader das Bild wie echtes Glas (gewölbter Rand, leichte Farbaufspaltung).
   Gerendert in angepasster Auflösung mit voller Bildrate, pausiert im Hintergrund-Tab. */
const cv = document.getElementById('bg');
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || root.classList.contains('still');
const gl = cv && (cv.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power', preserveDrawingBuffer: false }));

if (gl) {
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision mediump float;
uniform vec2 uR;uniform float uT,uTemp,uS,uN,uE;uniform vec2 uM;uniform vec3 uP[6];uniform vec4 uC[16];uniform float uRr[16];
vec3 pal(float t){
  t=clamp(t,0.,1.);
  vec3 c0=vec3(.02,.01,.06),c1=vec3(.08,.04,.24),c2=vec3(.18,.14,.66),c3=vec3(.12,.49,.94),
       c4=vec3(.12,.82,.82),c5=vec3(.34,.89,.42),c6=vec3(.95,.92,.2),c7=vec3(1.,.48,.1),c8=vec3(.94,.12,.14);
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
float blob(vec2 p,vec2 c,float r){vec2 d=p-c;return exp(-dot(d,d)/(r*r));}
/* Die Wärmebild-Szene an einer Bildschirmstelle fc (Pixel) */
vec3 scene(vec2 fc){
  float a=uR.x/uR.y;vec2 p=(fc-.5*uR)/uR.y;
  p/=mix(.62,1.,clamp(a,0.,1.)); /* Hochformat: Flecken kleiner, mehr Abwechslung */
  float t=uT*.05;float sy=uS*.16;
  /* Raum leicht verbiegen: Flecken werden organisch, aber bleiben rund */
  vec2 q=p+.16*(vec2(n(p*1.1+vec2(t,0.)),n(p*1.1+vec2(4.3,-t)))-.5)+.06*(vec2(n(p*2.3-t*.7),n(p*2.3+vec2(9.1,t*.6)))-.5);
  /* Wärmequellen, langsam wandernd (wie Körper vor einer Wärmebildkamera) */
  float f=0.;
  f+=1.00*blob(q,vec2(.36*a*sin(t*.70+1.0), .20*cos(t*.55)+.12-sy),.36);
  f+=.90*blob(q,vec2(.44*a*cos(t*.43+2.0),-.24*sin(t*.61+.5)-sy*.6),.32);
  f+=.75*blob(q,vec2(.30*a*sin(t*.37+4.0), .30*sin(t*.47+2.2)+sy*.4),.28);
  f+=.70*blob(q,vec2(.48*a*cos(t*.29+5.1), .22*cos(t*.33+3.1)-.24),.30);
  f+=.60*blob(q,vec2(.18*a*sin(t*.52+2.7),-.34*cos(t*.41+1.4)+.18),.24);
  f+=.55*blob(q,vec2(-.52*a+.06*sin(t*.6),.30*sin(t*.23+.7)),.30);
  f+=.50*blob(q,vec2(.55*a+.06*cos(t*.5),-.28*cos(t*.27+2.)),.28);
  /* Cursor: eine Wärmespur, die dem Zeiger ohne Verzögerung folgt und nachglüht */
  for(int i=0;i<6;i++){f+=uP[i].z*blob(p,uP[i].xy,.075+.018*float(i));}
  /* Wärmebild-Skala: weiches Mapping, kühle Ränder, heiße Kerne */
  float v=1.-exp(-f*1.15);
  v=smoothstep(.05,.92,v);
  float idx=v*(.50+.42*uTemp)+uTemp*.12+.03;
  vec3 col=pal(idx)*(.18+.82*smoothstep(.0,.55,v));
  col=mix(col,vec3(1.,.93,.82),smoothstep(.93,1.,idx)*.35);
  col*=.56;
  /* feine Höhenlinien: zeigen im Glas schön, wie es das Licht bricht */
  float lv=f*9.;float w=fwidth(lv);
  float line=1.-smoothstep(0.,w*1.6,abs(fract(lv)-.5)*2.-1.+w*1.6);
  col+=col*line*.22;
  return col;
}
void main(){
  vec2 fc=gl_FragCoord.xy;vec2 uv=fc/uR;
  /* Liegt der Punkt unter einer Glaskarte? (abgerundetes Rechteck, Abstandsfeld) */
  float sd=1e5;vec2 nrm=vec2(0.);vec2 ctr=vec2(0.);
  for(int i=0;i<16;i++){
    if(float(i)>=uN)break;
    vec4 r=uC[i];vec2 c=.5*(r.xy+r.zw);vec2 b=.5*(r.zw-r.xy);float rr=min(uRr[i],min(b.x,b.y));
    vec2 pp=fc-c;vec2 qq=abs(pp)-b+rr;float d=length(max(qq,0.))+min(max(qq.x,qq.y),0.)-rr;
    if(d<0.){sd=d;vec2 m=max(qq,0.);nrm=(length(m)>0.?normalize(m):(qq.x>qq.y?vec2(1.,0.):vec2(0.,1.)))*sign(pp);ctr=c;}
  }
  vec3 col;
  if(sd<0.){
    /* Echtes Glas: am Rand gewölbt wie eine Linse, innen leicht vergrößernd.
       Der Rand holt sich das Bild von außen herein und spaltet die Farben leicht auf. */
    float s=clamp(-sd/uE,0.,1.);float bend=pow(1.-s,2.2);
    vec2 base=ctr+(fc-ctr)*.965;
    vec2 off=nrm*bend*uE*1.35;
    if(bend>.004){
      col=vec3(scene(base+off*.90).r,scene(base+off).g,scene(base+off*1.12).b);
    } else col=scene(base);
    /* etwas dunkler und kühler, damit Schrift lesbar bleibt */
    col=col*.66/(1.+dot(col,vec3(.3,.55,.15))*1.6)+vec3(.006,.007,.012);
    /* Lichtkante: oben links hell, unten rechts ein Hauch */
    float rim=smoothstep(2.2,0.,-sd);float lit=clamp(dot(nrm,normalize(vec2(-.55,.85))),-1.,1.);
    col+=vec3(1.)*(rim*(.10+.22*max(lit,0.))+bend*.05*max(lit,0.));
    col+=vec3(1.)*smoothstep(uE*.9,uE*.1,-sd)*.018;
  } else col=scene(fc);
  /* Vignette */
  float vg=smoothstep(1.25,.25,length((uv-.5)*vec2(1.1,1.3)));
  col*=.35+.65*vg;
  /* Korn und Dithering direkt im Shader (spart eine Mischebene über der ganzen Seite) */
  col+=(h(fc+fract(uT*.37)*91.)-.5)*(2./255.+.035*length(col));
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
    const U = {}; ['uR', 'uT', 'uTemp', 'uS', 'uM', 'uP', 'uN', 'uE', 'uC', 'uRr'].forEach((k) => { U[k] = gl.getUniformLocation(pr, k); });

    /* Das Feld ist weich, daher reicht eine niedrige Renderauflösung (CSS skaliert glatt hoch).
       Die Auflösung passt sich an: bleibt die Bildrate unter der Bildwiederholrate des Monitors,
       wird sie gesenkt, ist Luft, wird sie wieder erhöht. So läuft es mit 120/144 Hz. */
    let Q = 0.5;
    const size = () => { const w = Math.max(2, Math.round(innerWidth * Q)), hh = Math.max(2, Math.round(innerHeight * Q)); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; gl.viewport(0, 0, w, hh); } };
    size(); addEventListener('resize', size);
    const perf = { n: 0, sum: 0, best: 1e9 };
    const adapt = (ms) => {
      perf.n++; perf.sum += ms; perf.best = Math.min(perf.best, ms);
      if (perf.n < 90) return;
      const avg = perf.sum / perf.n, ideal = Math.max(4, perf.best); // beste Framezeit ≈ Monitor-Takt
      if (avg > ideal * 1.35 && Q > 0.28) { Q = Math.max(0.28, Q - 0.08); size(); }
      else if (avg < ideal * 1.08 && Q < 0.6) { Q = Math.min(0.6, Q + 0.04); size(); }
      perf.n = 0; perf.sum = 0; perf.best = 1e9;
    };

    /* Temperatur je Abschnitt */
    const BASE = { hero: .7, jetzt: .62, heatmap: .78, verbrauch: .5, ausbau: .4, maerkte: .74, europa: .46, welt: .36, news: .56, glossar: .44 };
    let target = BASE.hero, temp = 0; // startet kalt und wärmt auf
    const tempOf = (k) => (k === 'hero' && root.dataset.heroTemp ? Math.max(.35, Math.min(1, +root.dataset.heroTemp)) : BASE[k] ?? .6);
    let active = 'hero';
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

    /* Glasflächen: Karten, Nachrichten, Fußbereich und Navigation. Ihre Lage wird jedes Bild gemessen,
       der Shader bricht den Hintergrund darunter wie echtes Glas. */
    let panes = []; const CR = new Float32Array(64), RR = new Float32Array(16);
    const collect = () => { panes = [...document.querySelectorAll('.glass, .news, .foot')].map((e) => ({ e, r: parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0 })); };
    collect(); setInterval(collect, 1500); addEventListener('load', collect);
    const measure = () => {
      const k = cv.width / Math.max(1, innerWidth), H = innerHeight; let n = 0;
      for (const pn of panes) {
        if (n >= 16) break; const b = pn.e.getBoundingClientRect();
        if (b.bottom < 0 || b.top > H || b.width < 2 || pn.e.offsetParent === null && getComputedStyle(pn.e).position !== 'fixed') continue;
        CR[n * 4] = b.left * k; CR[n * 4 + 1] = (H - b.bottom) * k; CR[n * 4 + 2] = b.right * k; CR[n * 4 + 3] = (H - b.top) * k; RR[n] = Math.min(b.height / 2, pn.r) * k; n++;
      }
      gl.uniform4fv(U.uC, CR); gl.uniform1fv(U.uRr, RR); gl.uniform1f(U.uN, n); gl.uniform1f(U.uE, 30 * k);
    };

    let last = 0, t0 = performance.now(), sc = 0;
    const frame = (now) => {
      if (!document.hidden) {
        const ms = last ? now - last : 16; const dt = Math.min(.1, ms / 1000); last = now; if (ms < 100) adapt(ms);
        temp += (target - temp) * Math.min(1, dt * 1.6);
        const want = scrollY / Math.max(1, innerHeight); sc += (want - sc) * Math.min(1, dt * 4);
        mx += (tmx - mx) * Math.min(1, dt * 2); my += (tmy - my) * Math.min(1, dt * 2);
        /* Spur: Kopf direkt am Zeiger, Glieder folgen frameraten-unabhängig */
        trail[0][0] = tmx; trail[0][1] = tmy;
        for (let i = 1; i < 6; i++) { const k = 1 - Math.exp(-dt * (26 - i * 3)); trail[i][0] += (trail[i - 1][0] - trail[i][0]) * k; trail[i][1] += (trail[i - 1][1] - trail[i][1]) * k; }
        const sp = Math.hypot(tmx - pmx, tmy - pmy) / Math.max(dt, 1e-3); pmx = tmx; pmy = tmy;
        energy += ((hasP ? Math.min(1, .25 + sp * .45) : 0) - energy) * (1 - Math.exp(-dt * (sp > .05 ? 10 : 2.5)));
        for (let i = 0; i < 6; i++) { P[i * 3] = trail[i][0]; P[i * 3 + 1] = trail[i][1]; P[i * 3 + 2] = energy * (.42 - i * .055); }
        gl.uniform3fv(U.uP, P);
        gl.uniform2f(U.uR, cv.width, cv.height); gl.uniform1f(U.uT, (now - t0) / 1000); gl.uniform1f(U.uTemp, temp);
        gl.uniform1f(U.uS, sc); gl.uniform2f(U.uM, mx, my); measure();
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!cv.classList.contains('on')) { cv.classList.add('on'); root.classList.add('gl'); }
      }
      if (!reduce) requestAnimationFrame(frame);
    };
    if (reduce) {
      // ein ruhiges Standbild, beim Abschnittswechsel neu gezeichnet
      temp = target; const still = () => { temp = target; last = 0; frame(performance.now() + 1e4); };
      still(); addEventListener('resize', still); addEventListener('scroll', still, { passive: true });
      setInterval(() => { if (Math.abs(temp - target) > .01) still(); }, 600);
    } else requestAnimationFrame(frame);
  } catch (e) { console.info('Hintergrund ohne WebGL.', e); }
}
