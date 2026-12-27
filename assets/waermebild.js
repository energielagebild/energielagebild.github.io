/* Energie-Lagebild – Wärmebild aus echten Daten.
   Der frühere Wärmebild-Hintergrund lebt hier als Diagramm weiter: 14 Tage mal 24 Stunden als fließende Fläche statt einzelner Kacheln.
   In der Mitte jeder Stunde steht genau die Farbe ihres Werts, dazwischen verlaufen die Werte weich; bewegt werden nur die Übergänge.
   Aufruf aus drawHeat (app.js): WAERMEBILD(schluessel, raster, werte, farben, bewegt). Ohne WebGL bleiben die Kacheln stehen. */
window.WAERMEBILD = (() => {
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
varying vec2 v;uniform sampler2D uD;uniform vec2 uN;uniform vec3 uC[7];uniform float uT,uIn;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.62+n(p*2.1+vec2(3.7,1.9))*.38;}
/* Wert (x) und ob es ihn gibt (y) an der Kachel c */
vec2 d(vec2 c){vec4 t=texture2D(uD,(clamp(c,vec2(0.),uN-1.)+.5)/uN);return vec2(t.r,t.a);}
vec3 pal(float t){t=clamp(t,0.,1.)*6.;vec3 c=uC[0];
  for(int i=0;i<6;i++)c=mix(c,uC[i+1],clamp(t-float(i),0.,1.));return c;}
void main(){
  vec2 g=v*uN;
  /* Wärme steigt: das Rauschen zieht langsam nach oben und verschiebt nur die Grenzen zwischen den Stunden */
  vec2 q=g*vec2(.42,.62)+vec2(0.,uT*.16);
  g+=.62*(vec2(fb(q),fb(q+vec2(7.3,2.1)))-.5);
  vec2 s=g-.5,i=floor(s),f=smoothstep(.12,.88,fract(s));
  vec2 a=d(i),b=d(i+vec2(1,0)),c=d(i+vec2(0,1)),e=d(i+vec2(1,1));
  float wa=(1.-f.x)*(1.-f.y)*a.y,wb=f.x*(1.-f.y)*b.y,wc=(1.-f.x)*f.y*c.y,we=f.x*f.y*e.y,w=wa+wb+wc+we;
  float x=(a.x*wa+b.x*wb+c.x*wc+e.x*we)/max(w,1e-4);
  vec3 col=pal(x);
  /* leichtes Glimmen, die Farbe selbst bleibt */
  col*=.86+.22*fb(g*.55+vec2(uT*.05,uT*.12));
  /* Aufwärmen beim ersten Anzeigen: die zwei Wochen laufen Stunde für Stunde ein */
  float z=(floor(v.y*uN.y)+v.x)/uN.y,an=smoothstep(0.,.12,uIn*1.14-z);
  float al=smoothstep(.35,.65,w)*an;
  col+=vec3(1.)*(1.-an)*an*1.6;
  gl_FragColor=vec4(col*al,al);
}`;
  const alle = new Map();
  const neu = () => {
    const cv = document.createElement('canvas'); cv.className = 'wbild'; cv.setAttribute('aria-hidden', 'true');
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) return null;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, x]) => gl.texParameteri(gl.TEXTURE_2D, k, x));
    const U = {}; ['uN', 'uC', 'uT', 'uIn'].forEach((k) => { U[k] = gl.getUniformLocation(pr, k); });
    const B = { cv, gl, sichtbar: false, start: 0, lauf: 0, bewegt: true, raster: null };
    /* genau über die Kacheln legen, ohne Datumsspalte und Stundenzeile */
    B.lege = () => {
      const z = B.raster.querySelectorAll('.cell'); if (!z.length) return; const a = z[0], e = z[z.length - 1];
      const x = a.offsetLeft, y = a.offsetTop, w = e.offsetLeft + e.offsetWidth - x, hh = e.offsetTop + e.offsetHeight - y; if (w < 8 || hh < 8) return;
      cv.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px`;
      const D = Math.min(1.5, devicePixelRatio || 1), W = Math.round(w * D), H = Math.round(hh * D); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
    };
    B.zeichne = (t) => {
      if (!B.start) B.start = t; gl.uniform1f(U.uT, B.bewegt ? t / 1000 : 0); gl.uniform1f(U.uIn, B.bewegt ? Math.min(1, (t - B.start) / 2600) : 1);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const bild = (t) => { B.lauf = 0; if (!B.sichtbar) return; if (!document.hidden) B.zeichne(t); if (B.bewegt) B.lauf = requestAnimationFrame(bild); };
    B.los = () => { if (B.sichtbar && !B.lauf) B.lauf = requestAnimationFrame(bild); };
    B.daten = (werte, farben) => {
      const zn = werte.length, sp = werte[0].length, px = new Uint8Array(zn * sp * 4);
      werte.forEach((r, y) => r.forEach((x, k) => { if (x == null) return; const i = (y * sp + k) * 4; px[i] = px[i + 1] = px[i + 2] = Math.round(x * 255); px[i + 3] = 255; }));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sp, zn, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.uniform2f(U.uN, sp, zn);
      gl.uniform3fv(U.uC, new Float32Array(farben.flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255))));
    };
    /* nur rechnen, wenn die Heatmap zu sehen ist */
    new IntersectionObserver((es) => { B.sichtbar = es[es.length - 1].isIntersecting && getComputedStyle(cv).visibility !== 'hidden'; if (B.sichtbar) { B.lege(); B.los(); } }, { threshold: .05 }).observe(cv);
    cv.addEventListener('webglcontextlost', () => { B.weg = true; B.sichtbar = false; if (B.raster) B.raster.classList.remove('fliesst'); cv.remove(); });
    return B;
  };
  const ro = new ResizeObserver((es) => es.forEach((e) => { const B = [...alle.values()].find((b) => b && b.raster === e.target); if (B) { B.lege(); if (!B.bewegt && B.sichtbar) B.los(); } }));
  const f = (key, raster, werte, farben, bewegt) => {
    try {
      if (!alle.has(key)) alle.set(key, neu()); const B = alle.get(key); if (!B || B.weg) return;
      if (B.raster) ro.unobserve(B.raster); B.raster = raster; B.bewegt = bewegt; raster.append(B.cv); raster.classList.add('fliesst'); B.daten(werte, farben); B.lege(); ro.observe(raster); B.los();
    } catch (e) { alle.set(key, null); raster.classList.remove('fliesst'); console.info('Wärmebild ohne WebGL.', e); }
  };
  /* nach dem Umschalten zwischen Ökostrom und Preis: das jetzt sichtbare Bild starten, das andere anhalten */
  f.wechsel = () => alle.forEach((B) => { if (!B || B.weg) return; const an = !!B.cv.closest('.heat-view.on') && !(window.FLUSS && !FLUSS.an); const r = B.cv.getBoundingClientRect(); B.sichtbar = an && r.bottom > 0 && r.top < innerHeight; if (B.sichtbar) { B.start = 0; B.lege(); B.los(); } });
  return f;
})();
