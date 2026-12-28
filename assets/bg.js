/* Energie-Lagebild – Hintergrund.
   Blitze auf Schwarz, nach Toms Vorlage neu gezeichnet: Querformat assets/blitz-quer.webp, Hochformat assets/blitz-hoch.webp.
   Dazu gehört je eine Taktkarte (blitz-…-takt.webp): links, zu welchem der äußeren vier Blitze eine Stelle gehört,
   rechts grün ihr Weg vom Ursprung des Blitzes und rot der Anteil des fünften Blitzes, der durch die Mitte geht. Damit schlägt jeder Blitz für sich ein: Licht läuft den Kanal entlang, flackert zwei-, dreimal
   auf und glimmt nach. Am Zeiger leuchten die Blitze ebenfalls auf. Darüber liegt das Glas (glass.js), das dieselbe Szene
   am Rand bricht. Sind die Animationen aus (ruhe.js), steht das Bild: blitz-…-scharf.webp enthält dieselben Blitze ohne jedes Leuchten.
   Ohne WebGL zeigt .bg-fallback (style.css) dasselbe Bild unbewegt. */
const cv = document.getElementById('bg');
const root = document.documentElement;
let reduce = RUHE.an;
const gl = cv && (cv.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power', preserveDrawingBuffer: false }));

if (gl) {
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  /* Die Szene als eigener Baustein: das Glas (glass.js) rechnet damit genau dasselbe Bild */
  const sceneSrc = `precision highp float;
uniform vec2 uR,uZ;uniform float uK,uT,uX;uniform vec3 uP[6];uniform sampler2D uImg,uTakt;uniform vec4 uF,uL;uniform vec2 uE;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
/* Die Szene an einer Bildschirmstelle fc (Pixel). p: Bildschirmmitte = 0, eine Fensterhöhe = 1; uZ: Größe des Bilds darin */
vec3 scene(vec2 fc){
  float vy=uR.y*uK;vec2 p=(fc-.5*uR)/vy;
  vec2 q=p/uZ+.5;
  /* Schwenk zur Technik- und Spiele-Seite: das Bild läuft gespiegelt weiter, dadurch gibt es keine Kante */
  q.x=mod(q.x+uX*uR.x/vy/uZ.x,2.);if(q.x>1.)q.x=2.-q.x;
  float b=texture2D(uImg,vec2(q.x,1.-q.y)).r;
  /* Welcher Blitz (Anteile g, der mittlere m) und wie weit vom Ursprung (d0) */
  float tx=clamp(q.x,.004,.996)*.5;vec3 a=texture2D(uTakt,vec2(tx,1.-q.y)).rgb;
  vec4 g=vec4(a,max(0.,1.-a.r-a.g-a.b));g/=g.r+g.g+g.b+g.a+1e-4;
  vec3 w=texture2D(uTakt,vec2(tx+.5,1.-q.y)).rgb;float d0=w.g,m=w.r;g*=1.-m;
  /* ruhiges Atmen, dann der Einschlag: uL ist die Spitze des laufenden Lichts, uF die Helligkeit des Blitzes; uE beides für den mittleren */
  float k=.62+.14*n(q*3.2+vec2(uT*.09,-uT*.07));
  vec4 spitze=vec4(d0)-uL;k+=.55*(dot(g,exp(-spitze*spitze/.0032))+m*exp(-(d0-uE.y)*(d0-uE.y)/.0032));
  float hell=dot(g,uF)+m*uE.x;
  /* am Zeiger leuchten die Blitze auf und klingen nach */
  for(int i=0;i<6;i++){vec2 d=p-uP[i].xy;float r=.10+.02*float(i);k+=uP[i].z*exp(-dot(d,d)/(r*r));}
  return vec3(b*k+hell*.80*pow(b,.8));
}
`;
  const fs = sceneSrc + `uniform float uHell;void main(){
  vec3 col=scene(gl_FragCoord.xy);
  /* Dithering gegen Stufen im weichen Leuchten */
  col+=(h(gl_FragCoord.xy+fract(uT*.37)*91.)-.5)*(1.4/255.)*step(.004,col.r);
  /* Light Mode: schwarze Blitze auf Weiß, etwas zurückgenommen, damit dunkle Schrift darauf lesbar bleibt */
  gl_FragColor=vec4(mix(col,1.-col*.86,uHell),1.);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  try {
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uR', 'uK', 'uT', 'uP', 'uX', 'uZ', 'uF', 'uL', 'uE', 'uImg', 'uTakt', 'uHell'].forEach((k) => { U[k] = gl.getUniformLocation(pr, k); });

    /* Q: Anteil der vollen Bildschirmauflösung. Feine Blitze brauchen echte Pixel, darum höchstens 2 je CSS-Pixel und nie unter 1.
       Bleibt die Bildrate unter der des Monitors, wird die Auflösung gesenkt, ist Luft, wieder erhöht (120/144 Hz). */
    let Q = 1;
    const scale = () => { const d = Math.min(2, devicePixelRatio || 1); return Math.max(Math.min(1, d), d * Q); };
    /* Auf dem Handy ragt die Leinwand über den sichtbaren Bereich hinaus (unter Notch und Browserleiste);
       uK hält Maßstab und Mitte am sichtbaren Bereich, damit das Glas dieselbe Stelle trifft. */
    let K = 1; const Z = [1, 1];
    /* Das Bild wird einmal hochwertig auf Bildschirmgröße gerechnet und dann 1:1 gezeichnet: scharfe Linien ohne Flimmern */
    const bild = {}, tafel = document.createElement('canvas'); let version = 0, masz = '', takt = null;
    const art = () => (innerWidth / innerHeight < .8 ? 'hoch' : 'quer');
    const hole = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const lade = (a, s) => bild[a + s] || (bild[a + s] = Promise.all([hole(`assets/blitz-${a}${s ? '-scharf' : ''}.webp`), hole(`assets/blitz-${a}-takt.webp`)]));
    const textur = (nr) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + nr); gl.bindTexture(gl.TEXTURE_2D, t); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); };
    textur(1); textur(0); gl.uniform1i(U.uImg, 0); gl.uniform1i(U.uTakt, 1);
    const maxT = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const setze = async () => {
      const a = art(), s = reduce, [i, tk] = await lade(a, s); if (a !== art() || s !== reduce) return;
      const A = i.naturalWidth / i.naturalHeight, ch = cv.clientHeight || innerHeight, hoehe = Math.max(ch / innerHeight, innerWidth / innerHeight / A);
      const d = Math.min(2, devicePixelRatio || 1), w = Math.min(maxT, i.naturalWidth, Math.round(hoehe * A * innerHeight * d)), hh = Math.round(w / A);
      Z[0] = hoehe * A; Z[1] = hoehe; const m = a + s + w; if (m === masz) return; masz = m;
      tafel.width = w; tafel.height = hh; const g = tafel.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, w, hh);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, tafel);
      gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, tk); gl.activeTexture(gl.TEXTURE0);
      SC.takt = tk; version++;
    };
    const size = () => { const ch = cv.clientHeight || innerHeight, s = scale(); K = Math.min(1, innerHeight / ch); const w = Math.max(2, Math.round(innerWidth * s)), hh = Math.max(2, Math.round(ch * s)); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; gl.viewport(0, 0, w, hh); } };
    size();
    const perf = { n: 0, sum: 0, best: 1e9 };
    const adapt = (ms) => {
      perf.n++; perf.sum += ms; perf.best = Math.min(perf.best, ms);
      if (perf.n < 90) return;
      const avg = perf.sum / perf.n, ideal = Math.max(4, perf.best); // beste Framezeit ≈ Monitor-Takt
      if (avg > ideal * 1.35 && Q > 0.5) { Q = Math.max(0.5, Q - 0.06); size(); }
      else if (avg < ideal * 1.08 && Q < 1) { Q = Math.min(1, Q + 0.05); size(); }
      perf.n = 0; perf.sum = 0; perf.best = 1e9;
    };

    let tmx = 0, tmy = 0, hasP = false, pmx = 0, pmy = 0, energy = 0;
    /* Spurpunkte: der erste sitzt genau am Zeiger, jeder weitere läuft dem vorigen nach */
    const trail = Array.from({ length: 6 }, () => [0, 0]); const P = new Float32Array(18);
    const toP = (x, y) => { const k = 1 / Math.max(1, innerHeight); return [(x - innerWidth / 2) * k, -(y - innerHeight / 2) * k]; };
    addEventListener('pointermove', (e) => { [tmx, tmy] = toP(e.clientX, e.clientY); if (!hasP) { hasP = true; trail.forEach((t) => { t[0] = tmx; t[1] = tmy; }); pmx = tmx; pmy = tmy; } }, { passive: true });
    document.addEventListener('pointerleave', () => { hasP = false; });

    let last = 0, raf = 0; const t0 = performance.now();
    /* Kamera-Schwenk: dieselbe Kurve wie der Seitenwechsel in games.css (easeInOutQuart) */
    let cam = 0, camFrom = 0, camTo = 0, camT0 = 0, camMs = 1;
    /* dieselbe cubic-bezier wie --gm-ez in games.css, damit Hintergrund und Seite exakt gleich laufen */
    const bez = (x1, y1, x2, y2) => {
      const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
      const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t, dX = (t) => (3 * ax * t + 2 * bx) * t + cx;
      return (x) => { let t = x; for (let i = 0; i < 8; i++) { const e = X(t) - x, d = dX(t); if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break; t -= e / d; } t = Math.min(1, Math.max(0, t)); return Y(t); };
    };
    const eio = bez(.55, 0, .25, 1);
    window.bgCam = (to, ms, at) => { camFrom = cam; camTo = to; camT0 = at == null ? performance.now() : at; camMs = Math.max(1, ms); if (reduce) { cam = to; frame(performance.now()); } };
    /* Einschläge: nie zwei Blitze zugleich, je Einschlag höchstens drei sanfte Lichtstöße (unter der Grenze für Blitzlicht-Empfindliche) */
    const F = new Float32Array(5), L = new Float32Array(5).fill(-1), E = new Float32Array(2), vier = (x) => x.subarray(0, 4);
    const LAUF = .34, schlag = { nr: -1, seit: 0, stoesse: [] }; let naechster = 1.4;
    const blitze = (t) => {
      if (t > naechster) {
        let nr = Math.floor(Math.random() * 5); if (nr === schlag.nr) nr = (nr + 1) % 5;
        let z = LAUF * .8; const stoesse = [[z, 1]]; for (let i = Math.floor(Math.random() * 3); i > 0; i--) { z += .15 + Math.random() * .16; stoesse.push([z, .5 + Math.random() * .4]); }
        Object.assign(schlag, { nr, seit: t, stoesse }); naechster = t + 1.8 + Math.random() * 2.8;
      }
      for (let i = 0; i < 5; i++) { F[i] = .07 + .07 * Math.sin(t * (.9 + i * .17) + i * 1.9); L[i] = -1; }
      if (schlag.nr < 0) return;
      const s = t - schlag.seit; if (s < LAUF) L[schlag.nr] = s / LAUF * 1.15 - .05;
      let h = 0; for (const [z, k] of schlag.stoesse) { const u = s - z; if (u > 0) h = Math.max(h, k * Math.min(1, u / .035) * (.62 * Math.exp(-u / .1) + .38 * Math.exp(-u / .75))); }
      F[schlag.nr] += h;
    };
    /* Schnittstelle zum Glas: gleiche Szene, gleicher Moment, gleicher Frame */
    const SC = window.bgScene = { src: sceneSrc, img: tafel, takt: null, F: vier(F), L: vier(L), E, v: 0, z: Z, t: 0, x: 0, P, q: Q, reduce, hell: 0, draw: null };
    /* hell: 0 = Dark Mode, 1 = Light Mode; ohne View Transitions (licht.js) wandert der Wert weich */
    let hell = root.classList.contains('hell') ? 1 : 0;
    const frame = (now) => {
      raf = 0;
      if (!document.hidden && version) {
        const ms = last ? now - last : 16; const dt = Math.min(.1, ms / 1000); last = now; if (ms < 100 && now - camT0 > camMs + 300) adapt(ms); /* während des Kameraschwenks keine Auflösungssprünge */
        /* Spur: Kopf direkt am Zeiger, Glieder folgen frameraten-unabhängig */
        trail[0][0] = tmx; trail[0][1] = tmy;
        for (let i = 1; i < 6; i++) { const k = 1 - Math.exp(-dt * (26 - i * 3)); trail[i][0] += (trail[i - 1][0] - trail[i][0]) * k; trail[i][1] += (trail[i - 1][1] - trail[i][1]) * k; }
        const sp = Math.hypot(tmx - pmx, tmy - pmy) / Math.max(dt, 1e-3); pmx = tmx; pmy = tmy;
        energy += ((hasP ? Math.min(1, .25 + sp * .45) : 0) - energy) * (1 - Math.exp(-dt * (sp > .05 ? 10 : 2.5)));
        for (let i = 0; i < 6; i++) { P[i * 3] = trail[i][0]; P[i * 3 + 1] = trail[i][1]; P[i * 3 + 2] = reduce ? 0 : energy * (.30 - i * .042); }
        gl.uniform3fv(U.uP, P);
        gl.uniform2f(U.uR, cv.width, cv.height); gl.uniform1f(U.uK, K); gl.uniform1f(U.uT, reduce ? 0 : (now - t0) / 1000); gl.uniform2f(U.uZ, Z[0], Z[1]);
        { const k = Math.min(1, (performance.now() - camT0) / camMs); cam = camFrom + (camTo - camFrom) * (reduce ? 1 : eio(k)); }
        gl.uniform1f(U.uX, cam);
        if (reduce) { F.fill(.1); L.fill(-1); } else blitze((now - t0) / 1000);
        gl.uniform4fv(U.uF, vier(F)); gl.uniform4fv(U.uL, vier(L)); E[0] = F[4]; E[1] = L[4]; gl.uniform2fv(U.uE, E);
        { const z = root.classList.contains('hell') ? 1 : 0; hell = root.classList.contains('licht-weich') ? hell + (z - hell) * (1 - Math.exp(-dt * 5)) : z; SC.hell = hell; gl.uniform1f(U.uHell, hell); }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        SC.q = Q; SC.t = reduce ? 0 : (now - t0) / 1000; SC.v = version; SC.x = cam; if (SC.draw) SC.draw(now);
        if (!cv.classList.contains('on')) { cv.classList.add('on'); root.classList.add('gl'); }
      }
      if (!reduce) raf = requestAnimationFrame(frame);
    };
    const los = () => { if (reduce) frame(performance.now()); else raf = raf || requestAnimationFrame(frame); };
    /* erst zeichnen, wenn das Bild da ist; bis dahin steht dasselbe Bild als .bg-fallback. Ohne Bewegung genügt ein Standbild. */
    setze().then(los, (e) => console.info('Hintergrundbild fehlt.', e));
    addEventListener('licht', () => { if (reduce) los(); });
    /* Animationen aus oder an: erst das passende Bild holen, dann in einem Zug wechseln. Das Standbild steht in voller Auflösung. */
    addEventListener('ruhe', () => {
      reduce = SC.reduce = RUHE.an; last = 0;
      if (reduce) { cancelAnimationFrame(raf); raf = 0; Q = 1; size(); frame(performance.now()); }
      setze().then(los, los);
    });
    addEventListener('resize', () => { size(); setze().then(() => { if (reduce) frame(performance.now()); }, () => {}); });
  } catch (e) { console.info('Hintergrund ohne WebGL.', e); }
}
