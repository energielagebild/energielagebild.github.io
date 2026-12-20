/* Energie-Lagebild – Hintergrund.
   Ein ruhiges Wärmebild (WebGL): verwirbeltes Rauschen, auf die Wärmebild-Skala gelegt,
   dazu feine Höhenlinien. Die "Temperatur" folgt dem Abschnitt, der gerade zu sehen ist;
   oben im Kopf hängt sie am heutigen Börsenstrompreis (app.js setzt data-hero-temp).
   Gerendert in niedriger Auflösung und ~30 fps, pausiert im Hintergrund-Tab. */
const cv = document.getElementById('bg');
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || root.classList.contains('still');
const gl = cv && (cv.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power', preserveDrawingBuffer: false }));

if (gl) {
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision mediump float;
uniform vec2 uR;uniform float uT,uTemp,uS;uniform vec2 uM;
vec3 pal(float t){
  t=clamp(t,0.,1.);
  vec3 c0=vec3(.02,.01,.06),c1=vec3(.08,.04,.24),c2=vec3(.18,.14,.66),c3=vec3(.12,.49,.94),
       c4=vec3(.12,.82,.82),c5=vec3(.34,.89,.42),c6=vec3(.95,.92,.2),c7=vec3(1.,.48,.1),c8=vec3(.94,.12,.18);
  float s=t*8.;
  vec3 c=mix(c0,c1,clamp(s,0.,1.));
  c=mix(c,c2,clamp(s-1.,0.,1.));c=mix(c,c3,clamp(s-2.,0.,1.));c=mix(c,c4,clamp(s-3.,0.,1.));
  c=mix(c,c5,clamp(s-4.,0.,1.));c=mix(c,c6,clamp(s-5.,0.,1.));c=mix(c,c7,clamp(s-6.,0.,1.));c=mix(c,c8,clamp(s-7.,0.,1.));
  return c;
}
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/uR;vec2 p=(gl_FragCoord.xy-.5*uR)/min(uR.x,uR.y);
  p.y+=uS*.35;
  float t=uT*.035;
  vec2 q=vec2(fbm(p*1.4+vec2(0.,t)),fbm(p*1.4+vec2(5.2,1.3)-t));
  vec2 r=vec2(fbm(p*1.6+2.*q+vec2(1.7,9.2)+t*.6),fbm(p*1.6+2.*q+vec2(8.3,2.8)-t*.4));
  float f=fbm(p*1.3+2.2*r);
  f+=.10*exp(-6.*length(p-uM));
  /* Wärme: Feld weich auf 0..1, dunkel dominiert, Glut nur an den Spitzen */
  float v=smoothstep(.38,.92,f);
  /* wie eine Wärmebildkamera: Spitzen heiß, Flanken kühler; uTemp verschiebt alles Richtung Rot */
  float idx=v*(.42+.5*uTemp)+uTemp*.2+.04;
  vec3 col=pal(idx)*smoothstep(.0,.5,v)*.7;
  /* Höhenlinien */
  float lv=f*14.;float w=fwidth(lv);
  float line=1.-smoothstep(0.,w*1.2,abs(fract(lv)-.5)*2.-1.+w*1.2);
  col+=pal(idx+.06)*line*.10*smoothstep(.25,.6,f);
  /* Vignette */
  float vg=smoothstep(1.25,.25,length((uv-.5)*vec2(1.1,1.3)));
  col*=.35+.65*vg;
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
    const U = {}; ['uR', 'uT', 'uTemp', 'uS', 'uM'].forEach((k) => { U[k] = gl.getUniformLocation(pr, k); });

    const Q = 0.4; // Auflösung relativ zum Bildschirm; CSS skaliert weich hoch
    const size = () => { const w = Math.max(2, Math.round(innerWidth * Q)), hh = Math.max(2, Math.round(innerHeight * Q)); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; gl.viewport(0, 0, w, hh); } };
    size(); addEventListener('resize', size);

    /* Temperatur je Abschnitt */
    const BASE = { hero: .7, jetzt: .62, heatmap: .78, verbrauch: .5, ausbau: .4, maerkte: .74, europa: .46, welt: .36, news: .56 };
    let target = BASE.hero, temp = 0; // startet kalt und wärmt auf
    const tempOf = (k) => (k === 'hero' && root.dataset.heroTemp ? Math.max(.35, Math.min(1, +root.dataset.heroTemp)) : BASE[k] ?? .6);
    let active = 'hero';
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { active = e.target.dataset.temp; target = tempOf(active); } }), { rootMargin: '-45% 0px -50% 0px' });
      document.querySelectorAll('[data-temp]').forEach((s) => io.observe(s));
    }
    new MutationObserver(() => { target = tempOf(active); }).observe(root, { attributes: true, attributeFilter: ['data-hero-temp'] });

    let mx = 0, my = 0, tmx = 0, tmy = 0;
    addEventListener('pointermove', (e) => { const m = Math.min(innerWidth, innerHeight); tmx = (e.clientX - innerWidth / 2) / m; tmy = -(e.clientY - innerHeight / 2) / m; }, { passive: true });

    let last = 0, t0 = performance.now(), sc = 0;
    const frame = (now) => {
      if (!document.hidden && now - last > 33) {
        const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
        temp += (target - temp) * Math.min(1, dt * 1.6);
        const want = scrollY / Math.max(1, innerHeight); sc += (want - sc) * Math.min(1, dt * 4);
        mx += (tmx - mx) * dt * 2; my += (tmy - my) * dt * 2;
        gl.uniform2f(U.uR, cv.width, cv.height); gl.uniform1f(U.uT, (now - t0) / 1000); gl.uniform1f(U.uTemp, temp);
        gl.uniform1f(U.uS, sc); gl.uniform2f(U.uM, mx, my);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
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
