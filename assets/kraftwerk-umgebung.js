/* Umgebung für die 3D-Kraftwerke: Himmel mit Sonne und Wolken am Tag, Mond und Sternen in der Nacht, dazu Landschaft bis zum Horizont.
   Eigener Baustein: Ein Modell liefert { umgebung: {...} }, build() ruft umgebung() auf und danach je Bild tick().
   Bewusst grob und sparsam: Himmel und Boden werden einmal in Bilder vorgerechnet, danach kostet jeder Bildpunkt nur einen Griff in die Textur.
   Die Landschaft ist frei gestaltet und soll nur den Eindruck der Gegend geben, sie ist keine Karte.
   Angaben in Weltkoordinaten (Meter, x = Osten, z = Süden):
   feld    [x0, z0, x1, z1]  Rechteck des Werksgeländes, dort bleibt die Landschaft frei
   mond    [x, y, z]         Richtung zum Mond
   haine   [[x, z, rx, rz]]  Wäldchen (höchstens 16)
   wege    [[x0, z0, x1, z1, halbe Breite, Art]]  Art 0 Straße, 1 Gleis (höchstens 8)
   orte    [[x, z, r, n]]    Dörfer
   fluss   { n: [nx, nz], ab, breit }  Fluss: Abstand vom Nullpunkt in Richtung n
   becken  [[x0, z0, x1, z1]]  Hafenbecken (höchstens 4), hallen [[x, z, b, h, t]], stadt { x, z, r, n, turm: [x, z] }
   leitung { x, z, dz, n }   Freileitung nach Süden
   windpark { orte: [[x, z]], dreh }  ferne Windräder, dreh = Rotorwinkel (vom Modell je Bild gesetzt), wege mit kies: true = Schotterweg
   einzel  Zahl der einzelnen Bäume rund um das Gelände (sonst 80) */
export function umgebung({ T, renderer, scene, sonne }, cfg) {
  // Sonnenscheibe etwas tiefer als das Licht, damit sie beim Umrunden ins Bild kommt
  const scheibe = new T.Vector3(sonne.x, 0.17, sonne.z).normalize();
  const U = { uN: { value: 0 }, uDim: { value: 0 }, uT: { value: 0 } }, V3 = (...a) => new T.Vector3(...a), root = new T.Group(); scene.add(root);
  let seed = cfg.seed || 17; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rauschen = `float hh(vec2 p){ p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
    float vv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }`;
  // Farbe am Horizont: Himmel und Dunst nutzen dieselbe, damit die Landschaft nahtlos übergeht
  const dunst = `uniform float uN, uDim, uT; // uT: 0 klar, 1 bedeckt, darüber wird es dunkel
    vec3 grau(vec3 c, vec3 g){ return mix(c, g, min(uT, 1.)) * (1. - .7 * max(uT - 1., 0.)); }
    vec3 horizont(){ return mix(grau(vec3(.80, .87, .92), vec3(.66, .70, .73)), vec3(.075, .095, .16), uN); }
    vec3 gedimmt(vec3 c){ return mix(c, c * .25 + vec3(.022, .030, .044), uDim); }`; // Innenansicht: Hintergrund tritt zurück

  /* ---------- Himmel ---------- */
  const mond = V3(...(cfg.mond || [-0.3, 0.3, -1])).normalize();
  // Einmal zeichnen: Shader über ein ganzes Bild laufen lassen und als Textur behalten
  const backen = (w, h, kopf, rumpf, uniforms, wrap) => { const t = new T.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), sc = new T.Scene(), g = new T.PlaneGeometry(2, 2), m = new T.ShaderMaterial({ depthTest: false, uniforms, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 vU; ' + rauschen + kopf + ' void main(){ ' + rumpf + ' }' });
    const q = new T.Mesh(g, m); q.frustumCulled = false; sc.add(q); if (wrap) t.texture.wrapS = T.RepeatWrapping; t.texture.anisotropy = 4; const alt = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.render(sc, new T.Camera()); renderer.setRenderTarget(alt); g.dispose(); m.dispose(); return t.texture; };
  // Himmelsbild: x = Himmelsrichtung, y = Höhe. Rot/Grün/Blau = Tag, Deckkraft = Wolken für die Nacht
  const bild = backen(2048, 512, `uniform vec3 uS;
      float wolke(vec2 p){ return vv(p) * .52 + vv(p * 2.1 + 3.) * .26 + vv(p * 4.3 + 7.) * .14 + vv(p * 8.9) * .08; }`, `
      float az = vU.x * 6.2831853, el = vU.y * vU.y * 1.5707963; vec3 d = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el)); float h = d.y, s = max(dot(d, uS), 0.);
      vec3 c = mix(vec3(.80, .87, .92), vec3(.20, .43, .74), pow(h, .5)); c += vec3(1., .86, .62) * (pow(s, 6.) * .12 + pow(s, 60.) * .25);
      vec2 p = d.xz / (h + .12) * 1.5; float w = wolke(p), k = smoothstep(.50, .74, w) * smoothstep(.015, .16, h) * (1. - .9 * pow(s, 90.)), l = clamp((wolke(p + uS.xz * .10) - w) * 3. + .5, 0., 1.); c = mix(c, mix(vec3(1., .995, .98), vec3(.70, .76, .84), l), k * .88);
      float e = abs(az - 3.1415927) * 1.2, gr = .0035 + .010 * vv(vec2(e * 5. + 9., 1.)) + .004 * vv(vec2(e * 21., 4.)); c = mix(c, vec3(.60, .69, .76), (1. - smoothstep(gr - .0025, gr, h)) * smoothstep(-.002, .008, h) * .8);
      gl_FragColor = vec4(c, k);`, { uS: { value: scheibe } }, true);
  const himmel = new T.Mesh(new T.SphereGeometry(8500, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, uB: { value: bild }, uS: { value: scheibe }, uM: { value: mond } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uS, uM; uniform sampler2D uB; ${rauschen} ${dunst}
      void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.), s = max(dot(d, uS), 0.), m = max(dot(d, uM), 0.), az = atan(d.z, d.x);
        vec4 b = textureLod(uB, vec2(az / 6.2831853, sqrt(asin(h) / 1.5707963)), 0.); vec3 c = mix(b.rgb, vec3(1., .90, .62), pow(s, 260.) * .75); c = mix(c, vec3(1., .985, .90), smoothstep(.99945, .99962, s));
        if (uT > .01) c = grau(c, mix(vec3(.66, .70, .73), vec3(.47, .52, .57), sqrt(h)) * (1.06 - .16 * b.a));
        if (uN > .01) { vec3 nacht = mix(vec3(.075, .095, .16), vec3(.012, .020, .052), pow(h, .45)); nacht += vec3(.55, .65, .9) * (pow(m, 30.) * .10 + pow(m, 400.) * .28);
          vec2 g = vec2(az * 95., d.y * 105.), i = floor(g); vec2 o = vec2(hh(i + 3.), hh(i + 5.)) * .6 + .2; float q = hh(i + 11.), e = length((fract(g) - o) * vec2(max(.25, sqrt(1. - d.y * d.y)), 1.)); nacht += vec3(.85, .9, 1.) * step(.80, q) * smoothstep(.11, .02, e) * (q - .72) * 3. * smoothstep(.02, .22, h);
          vec3 a = normalize(cross(uM, vec3(0., 1., 0.))), t = cross(a, uM); vec2 v = vec2(dot(d, a), dot(d, t)) / .024; float r = length(v); if (m > .9 && r < 1.1) nacht = mix(nacht, vec3(.96, .95, .90) * (.78 + .22 * smoothstep(.35, .62, vv(v * 1.7 + 4.) * .6 + vv(v * 4.) * .4)) * (1. - .18 * r * r), smoothstep(1., .95, r));
          nacht = mix(nacht, vec3(.075, .09, .135) + vec3(.16, .19, .26) * pow(m, 14.), b.a * .55); c = mix(c, nacht, uN); }
        c = mix(horizont(), c, smoothstep(-.026, 0., d.y)); gl_FragColor = vec4(gedimmt(c) + (hh(gl_FragCoord.xy) - .5) / 255., 1.); }` }));
  himmel.renderOrder = -100; himmel.frustumCulled = false; root.add(himmel);

  /* ---------- Dunst für alles, was draußen steht ---------- */
  // uFeld = Werksgelände (x0, z0, x1, z1). In der Innenansicht bleibt es hell, der Rest tritt nach außen hin zurück.
  const uFeld = { value: new T.Vector4(...cfg.feld) }, abstand = 'uniform vec4 uFeld; float abstand(vec2 p){ return length(max(max(uFeld.xy - p, p - uFeld.zw), 0.)); }\n';
  const draussen = (m, extra) => { m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U, { uFeld }, extra ? extra.uniforms : {});
      sh.vertexShader = 'varying vec3 vPw;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 pw = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          pw = instanceMatrix * pw;
        #endif
        vPw = (modelMatrix * pw).xyz;`);
      sh.fragmentShader = dunst + abstand + 'varying vec3 vPw;\n' + (extra ? extra.kopf : '') + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (extra ? extra.farbe : ''))
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n { float dd = length(vViewPosition); float f = max(1. - exp(-pow(dd / 3600., 1.6)), smoothstep(4800., 7600., dd)); vec3 q = mix(gl_FragColor.rgb, horizont(), f); gl_FragColor.rgb = mix(q, gedimmt(q), smoothstep(0., 260., abstand(vPw.xz))); }'); };
    m.customProgramCacheKey = () => 'draussen' + (extra ? 1 : 0); return m; };
  const matt = (color, flatShading = false) => draussen(new T.MeshLambertMaterial({ color, flatShading }));

  /* ---------- Landschaft: Felder, Wege, Wasser, als eine Fläche, die mit der Kamera mitwandert ---------- */
  const fuell = (l, n, k) => Array.from({ length: n }, (_, i) => new T.Vector4(...(l[i] || [1e6, 1e6, 1, 1]).slice(k || 0, (k || 0) + 4)));
  const F = cfg.fluss, ST = cfg.stadt;
  const wege = (cfg.wege || []).flatMap((w) => w.p.slice(1).map((q, i) => [...w.p[i], ...q, w.b / 2])); // Teilstrecken, dort stehen keine Bäume und Häuser
  const GR = 3200, karte = backen(2048, 2048,
    `uniform vec4 uFluss, uHain[16], uBeck[4], uOrt[8]; uniform vec3 uStadt; float nass = 0.;
      ${abstand}`, `
      vec2 p = vec2(vU.x - .5, .5 - vU.y) * 6400.; float fw = 3.2;
      vec2 q = vec2(p.x * .956 + p.y * .292, p.y * .956 - p.x * .292); q += (vv(q * .003) - .5) * 60.; float sp = floor(q.x / 210.), rb = 100. + 150. * hh(vec2(sp, 7.)), ze = floor(q.y / rb + hh(vec2(sp, 3.))), id = hh(vec2(sp, ze) + 21.);
      vec3 c = id < .30 ? vec3(.36, .45, .22) : id < .50 ? vec3(.63, .57, .35) : id < .68 ? vec3(.28, .39, .19) : id < .82 ? vec3(.44, .36, .27) : vec3(.47, .53, .28);
      c *= .90 + .20 * vv(p * .02) + .10 * vv(p * .11);
      vec2 r = vec2(fract(q.x / 210.) * 210., fract(q.y / rb + hh(vec2(sp, 3.))) * rb); float ra = min(min(r.x, 210. - r.x), min(r.y, rb - r.y)); c = mix(c, vec3(.27, .35, .19), 1. - smoothstep(1.5, 4. + fw, ra));
      c = mix(vec3(.43, .505, .31) * (.90 + .14 * vv(p * .02) + .08 * vv(p * .09)), c, smoothstep(60., 190., abstand(p) + 90. * (vv(p * .013) - .5))); // Wiese um das Werk, läuft in die Felder aus
      for (int i = 0; i < 16; i++) { float e = length((p - uHain[i].xy) / uHain[i].zw); e += (vv(p * .035) - .5) * .35; c = mix(c, vec3(.19, .27, .13) * (.8 + .5 * vv(p * .16)), 1. - smoothstep(.95, 1.08, e)); }
      for (int i = 0; i < 8; i++) { float e = length(p - uOrt[i].xy) / uOrt[i].z; c = mix(c, vec3(.40, .44, .30) * (.85 + .4 * vv(p * .06)), (1. - smoothstep(.8, 1.1, e)) * .8); }
      { float e = length(p - uStadt.xy) / uStadt.z + (vv(p * .004) - .5) * .3; vec2 b = abs(fract(p / vec2(95., 70.)) - .5); float st = smoothstep(.40, .44, max(b.x, b.y)); c = mix(c, mix(vec3(.50, .49, .46) * (.8 + .4 * hh(floor(p / vec2(95., 70.)))), vec3(.34, .35, .37), st), 1. - smoothstep(.9, 1.05, e)); }
      { float e = dot(p, uFluss.xy) - uFluss.z + 46. * sin(dot(p, vec2(-uFluss.y, uFluss.x)) * .0016 + .6), w = uFluss.w; c = mix(c, vec3(.40, .48, .28), 1. - smoothstep(90., 130., abs(e - w * .5) - w * .5)); c = mix(c, vec3(.60, .57, .49), 1. - smoothstep(9., 13. + fw, abs(e - w * .5) - w * .5)); nass = 1. - smoothstep(0., 2. + fw, abs(e - w * .5) - w * .5); }
      for (int i = 0; i < 4; i++) { vec4 b = uBeck[i]; vec2 e = abs(p - (b.xy + b.zw) * .5) - abs(b.zw - b.xy) * .5; float m = max(e.x, e.y); c = mix(c, vec3(.55, .54, .51), 1. - smoothstep(26., 30. + fw, m)); nass = max(nass, 1. - smoothstep(0., 1.5 + fw, m)); }
      c = mix(c, vec3(.30, .43, .50) + .05 * vv(p * vec2(.02, .05)), nass); gl_FragColor = vec4(c, 1.);`,
    { uHain: { value: fuell(cfg.haine || [], 16) }, uFeld,
      uFluss: { value: F ? new T.Vector4(...F.n, F.ab, F.breit) : new T.Vector4(0, 0, 1e6, 1) }, uBeck: { value: fuell([...(cfg.becken || []), ...Array(4).fill([1e6, 1e6, 1e6 + 1, 1e6 + 1])], 4) }, uStadt: { value: ST ? new T.Vector3(ST.x, ST.z, ST.r) : new T.Vector3(1e6, 1e6, 1) }, uOrt: { value: fuell(cfg.orte || [], 8) } });
  const bildchen = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.colorSpace = T.SRGBColorSpace; return t; };
  // Körnung, damit Wiese und Felder aus der Nähe nicht verwaschen wirken
  const korn = bildchen(256, 256, (g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { const v = Math.floor(80 + rnd() * 96); g.fillStyle = `rgba(${v},${v},${v},.55)`; g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 2, 2 + rnd() * 2); } }); korn.colorSpace = T.NoColorSpace;
  const lo = cfg.loch || [1e6, 1e6, 1e6, 1e6]; // Grube, dort ist der Boden offen
  const boden = new T.Mesh(new T.CircleGeometry(8200, 48).rotateX(-Math.PI / 2), draussen(new T.MeshLambertMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 40 }), { uniforms: { uLoch: { value: new T.Vector4(...lo) }, uK: { value: karte }, uKorn: { value: korn } }, kopf: 'uniform vec4 uLoch; uniform sampler2D uK, uKorn;',
    farbe: `{ vec2 p = vPw.xz; if (p.x > uLoch.x && p.y > uLoch.y && p.x < uLoch.z && p.y < uLoch.w) discard; vec2 u = vec2(p.x, -p.y) / ${(GR * 2).toFixed(1)} + .5; vec3 c = texture2D(uK, u).rgb; vec2 e = abs(u - .5); c = mix(c, vec3(.42, .47, .29), smoothstep(.44, .495, max(e.x, e.y))); c *= .72 + .56 * texture2D(uKorn, p / 34.).r; diffuseColor.rgb = pow(c * .93, vec3(2.2)); }` }));
  boden.receiveShadow = true; boden.frustumCulled = false; root.add(boden);
  // Werksfläche: Wiese ist im Bild durchsichtig, darunter liegt derselbe Boden wie draußen
  const hell = new T.Color().setScalar(1.4);
  for (const m of cfg.platten || []) { const t = m.material.map; m.material = draussen(new T.MeshLambertMaterial({ map: t, alphaTest: 0.5, color: hell })); m.receiveShadow = true; }
  // Straßen und Gleise laufen als Bänder ins Umland weiter: p = Punkte, b = Breite in Metern
  const belag = (b, gleis, kies) => bildchen(gleis ? 256 : 128, 128, (g, w, h) => { const M = w / b, L = 6 / h; // 6 m Länge je Bild
    g.fillStyle = gleis ? '#6b645a' : '#2f3134'; g.fillRect(0, 0, w, h);
    if (kies) { g.fillStyle = '#a39b8b'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(92,84,72,.3)'; for (const q of [-1, 1]) g.fillRect(w / 2 + q * 1.0 * M - 0.25 * M, 0, 0.5 * M, h); return; }
    if (!gleis) { g.fillStyle = 'rgba(235,235,225,.7)'; g.fillRect(w / 2 - 0.19 * M, h / 2, 0.38 * M, h / 2); return; }
    g.fillStyle = '#4b4741'; for (let k = 0; k < 10; k++) g.fillRect(w / 2 - 1.2 * M, k * h / 10, 2.4 * M, 0.28 / L); g.fillStyle = '#8b8f94'; for (const s of [-1, 1]) g.fillRect(w / 2 + s * 0.75 * M - 0.09 * M, 0, 0.18 * M, h); });
  for (const { p, b, gleis, kies } of cfg.wege || []) { const q = [p[0]]; // Ecken ausrunden
    for (let i = 1; i < p.length - 1; i++) { const [A, B, C] = [p[i - 1], p[i], p[i + 1]].map((v) => new T.Vector2(...v)), l1 = A.distanceTo(B), l2 = B.distanceTo(C), R = Math.min(140, l1 * 0.48, l2 * 0.48), a = B.clone().lerp(A, R / l1), c = B.clone().lerp(C, R / l2); for (let k = 0; k <= 12; k++) { const t = k / 12, u = 1 - t; q.push([u * u * a.x + 2 * u * t * B.x + t * t * c.x, u * u * a.y + 2 * u * t * B.y + t * t * c.y]); } }
    q.push(p[p.length - 1]); const po = [], uv = [], no = [], ix = []; let L = 0;
    q.forEach(([x, z], i) => { const v = q[Math.max(0, i - 1)], n = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(n[0] - v[0], n[1] - v[1]), dx = (n[0] - v[0]) / l, dz = (n[1] - v[1]) / l; if (i) L += Math.hypot(x - v[0], z - v[1]);
      for (const s of [-1, 1]) { po.push(x - dz * s * b / 2, 0.05, z + dx * s * b / 2); uv.push((s + 1) / 2, L / 6); no.push(0, 1, 0); } if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(po, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(no, 3)); g.setIndex(ix);
    const m = new T.Mesh(g, draussen(new T.MeshLambertMaterial({ map: belag(b, gleis, kies), side: T.DoubleSide, color: hell, polygonOffset: true, polygonOffsetUnits: gleis ? -20 : 0 }))); m.receiveShadow = true; m.frustumCulled = false; root.add(m); }

  /* ---------- Bäume, Häuser, Hallen, Stadt ---------- */
  const m4 = new T.Matrix4(), qt = new T.Quaternion(), UP = V3(0, 1, 0), LICHT = [];
  const viele = (geo, mat, list) => { if (!list.length) return null; const im = new T.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, a, b, c, ry, f], i) => { im.setMatrixAt(i, m4.compose(V3(x, y, z), qt.setFromAxisAngle(UP, ry || 0), V3(a, b, c))); if (f !== undefined) im.setColorAt(i, new T.Color(f)); }); im.frustumCulled = false; root.add(im); return im; };
  const frei = (x, z, r = 12) => !(x > cfg.feld[0] - r && z > cfg.feld[1] - r && x < cfg.feld[2] + r && z < cfg.feld[3] + r)
    && !wege.some(([a, b, c, d, w]) => { const L = (c - a) ** 2 + (d - b) ** 2, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / L)); return Math.hypot(x - a - t * (c - a), z - b - t * (d - b)) < w + r; })
    && !(F && (() => { const e = x * F.n[0] + z * F.n[1] - F.ab; return e > -60 && e < F.breit + 60; })()) && !(cfg.becken || []).some(([a, b, c, d]) => x > a - r - 6 && x < c + r + 6 && z > b - r - 6 && z < d + r + 6);
  { const kr = [], gr = [0x3f5f34, 0x486a38, 0x35522d, 0x54703c], baum = (x, z, s) => { const h = (9 + rnd() * 8) * s, r = (4 + rnd() * 3) * s; kr.push([x, h * 0.55, z, r, h * 0.58, r, rnd() * 6, gr[Math.floor(rnd() * 4)]]); };
    for (const [x, z, a, b] of cfg.haine || []) { const n = Math.hypot(x, z) > 1100 ? 0 : Math.min(45, Math.round(a * b / 160)); for (let i = 0; i < n; i++) { const w = rnd() * 6.283, q = Math.sqrt(rnd()) * 0.95, X = x + Math.cos(w) * a * q, Z = z + Math.sin(w) * b * q; if (frei(X, Z, 7)) baum(X, Z, 1.5); } }
    for (let i = 0; i < 90; i++) { const w = rnd() * 6.283, q = 300 + rnd() * 800, X = Math.cos(w) * q, Z = Math.sin(w) * q; if (frei(X, Z, 14)) baum(X, Z, 1); }
    viele(new T.IcosahedronGeometry(1, 0), matt(0xffffff, true), kr);
    // Einzelne Bäume in der Wiese rund um das Werk, gleiche Machart wie auf dem Gelände
    const nk = [], ns = [], [a, b, c, d] = cfg.feld; for (let i = 0; i < 400 && nk.length < (cfg.einzel ?? 80); i++) { const X = a - 170 + rnd() * (c - a + 340), Z = b - 170 + rnd() * (d - b + 340); if (!frei(X, Z, 7)) continue; const h = 7 + rnd() * 8, r = 2.8 + rnd() * 2.4; nk.push([X, 1 + h * 0.6, Z, r, r * 1.3, r, rnd() * 6, 0x3f5f34]); ns.push([X, h * 0.25, Z, 0.25, h * 0.5, 0.25]); }
    viele(new T.IcosahedronGeometry(1, 1), matt(0xffffff, true), nk); viele(new T.CylinderGeometry(1, 1, 1, 5), matt(0x4a3b2e), ns); }
  { const wa = [], da = [], dach = new T.CylinderGeometry(0.7072, 0.7072, 1, 3, 1).rotateX(Math.PI / 2).rotateZ(0); // Satteldach als liegendes Dreiecksprisma
    dach.computeBoundingBox(); { const b = dach.boundingBox, s = b.getSize(V3()), c = b.getCenter(V3()); dach.translate(-c.x, -b.min.y, -c.z).scale(1 / s.x, 1 / s.y, 1 / s.z); }
    for (const [x, z, r, n] of cfg.orte || []) for (let i = 0; i < n * 0.3; i++) { const w = rnd() * 6.283, q = Math.sqrt(rnd()) * r, X = x + Math.cos(w) * q, Z = z + Math.sin(w) * q; if (!frei(X, Z, 12)) continue; const b = 11 + rnd() * 4, l = 14 + rnd() * 8, h = 6 + rnd() * 2, ry = (rnd() < 0.5 ? 0.3 : 1.87) + rnd() * 0.12; wa.push([X, h / 2, Z, b, h, l, ry, [0xe6e0d4, 0xd9cfbd, 0xb98f77, 0xefece4][Math.floor(rnd() * 4)]]); da.push([X, h, Z, b + 1, 3.6 + rnd(), l + 0.8, ry, [0x7a4334, 0x6b3a2e, 0x54504d][Math.floor(rnd() * 3)]]); if (rnd() < 0.7) LICHT.push([X + (rnd() - 0.5) * 14, 2.5 + rnd() * 3, Z + (rnd() - 0.5) * 16]); }
    for (const [x, z, b, h, t, f] of cfg.hallen || []) { wa.push([x, h / 2, z, b, h, t, 0, f || 0xb9bdc0]); for (let i = 0; i < 5; i++) LICHT.push([x + (rnd() - 0.5) * (b + 8), h * 0.8, z + (rnd() < 0.5 ? -1 : 1) * (t / 2 + 1)]); }
    if (ST) for (let i = 0; i < ST.n * 0.4; i++) { const w = rnd() * 6.283, q = Math.sqrt(rnd()) * ST.r * 0.95, X = (Math.floor((ST.x + Math.cos(w) * q) / 95) + 0.5) * 95 + (rnd() - 0.5) * 30, Z = (Math.floor((ST.z + Math.sin(w) * q) / 70) + 0.5) * 70 + (rnd() - 0.5) * 16; if (!frei(X, Z, 45)) continue; const h = rnd() < 0.05 ? 50 + rnd() * 70 : 14 + rnd() * 16, b = h > 40 ? 26 : 34 + rnd() * 24; wa.push([X, h / 2, Z, b, h, h > 40 ? 26 : 24 + rnd() * 18, 0, [0xd2ccc1, 0xb7afa4, 0xc9c7c4, 0x9fa9b1, 0xa98672][Math.floor(rnd() * 5)]]); for (let j = 0; j < (h > 40 ? 6 : 2); j++) LICHT.push([X + (rnd() - 0.5) * b, rnd() * h, Z + 22]); }
    viele(new T.BoxGeometry(1, 1, 1), matt(0xffffff), wa); viele(dach, matt(0xffffff, true), da); }
  if (ST && ST.turm) { // Fernsehturm: schlanker Betonschaft mit Kanzel, 240 m
    const [x, z] = ST.turm, p = [[0, 0], [9.5, 0], [6, 30], [4.6, 90], [4, 158], [7, 164], [16, 172], [16.5, 178], [13, 181], [10, 184], [9, 190], [3, 193], [1.6, 206], [0.9, 222], [0.5, 240], [0, 240]].map(([r, y]) => new T.Vector2(r, y)), q = new T.Mesh(new T.LatheGeometry(p, 28), matt(0xc9c6bf)); q.position.set(x, 0, z); root.add(q); for (let y = 30; y < 240; y += 14) LICHT.push([x, y, z + 8]); }
  if (cfg.leitung) { const { x, z, dz, n } = cfg.leitung, stab = [], seil = []; for (let i = 0; i <= n; i++) { const Z = z + dz * i; if (i) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) stab.push([x + a * 4.4, 0, Z + b * 4.4, x + a * 0.5, 56, Z + b * 0.5, 0.3]); for (let k = 0; k < 6; k++) { const y0 = 56 * k / 6, y1 = y0 + 56 / 6, w0 = 4.4 - 3.9 * k / 6, w1 = 4.4 - 3.9 * (k + 1) / 6; for (const s of [-1, 1]) stab.push([x - w0, y0, Z + s * w0, x + w1, y1, Z + s * w1, 0.14], [x + s * w0, y0, Z - w0, x + s * w1, y1, Z + w1, 0.14]); } for (const [y, w] of [[34, 15], [44, 11]]) stab.push([x - w, y, Z, x + w, y, Z, 0.28], [x - w, y, Z, x, y + 3.4, Z, 0.18], [x + w, y, Z, x, y + 3.4, Z, 0.18]); }
      if (i < n) for (const [y, w] of [[34, 15], [34, 8], [44, 11]]) for (const s of [-1, 1]) for (let k = 0; k < 12; k++) { const f = (t) => y - 2.5 - 9 * 4 * t * (1 - t); seil.push(x + s * w, f(k / 12), Z + dz * k / 12, x + s * w, f((k + 1) / 12), Z + dz * (k + 1) / 12); } }
    const im = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 5), matt(0x8d959c), stab.length); stab.forEach(([a, b, c, d, e, f, r], i) => { const A = V3(a, b, c), D = V3(d, e, f).sub(A), L = D.length(); im.setMatrixAt(i, m4.compose(A.addScaledVector(D, 0.5), qt.setFromUnitVectors(UP, D.normalize()), V3(r, L, r))); }); im.frustumCulled = false; root.add(im);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(seil, 3)); const lm = new T.LineBasicMaterial({ color: 0x30363c, transparent: true, opacity: 0.55 }); root.add(new T.LineSegments(g, lm)); }
  // Ferne Windräder: grobe Körper, alle Rotoren teilen sich ein Netz und drehen gemeinsam
  const raeder = []; if (cfg.windpark) { const o = cfg.windpark.orte, W = 0xdfe1de, R = 0xc0182c;
    viele(new T.CylinderGeometry(0.46, 1, 1, 16), matt(0xffffff), o.map(([x, z]) => [x, 51, z, 4.75, 102, 4.75, 0, 0xc4c1b8])); viele(new T.CylinderGeometry(0.81, 1, 1, 14), matt(0xffffff), [...o.map(([x, z]) => [x, 131.5, z, 2.2, 59, 2.2, 0, W]), ...o.map(([x, z]) => [x, 40, z, 4.05, 3, 4.05, 0, R])]);
    viele(new T.BoxGeometry(1, 1, 1), matt(0xffffff), [...o.map(([x, z]) => [x + 1.8, 163.1, z, 12.8, 4, 4.3, 0, W]), ...o.map(([x, z]) => [x + 6.6, 166.5, z, 2.6, 2.8, 3.2, 0, W])]);
    const po = []; for (let k = 0; k < 3; k++) { const a = k * 2.0943951, c = Math.cos(a), s = Math.sin(a), q = [[0, 1.5, 1.5], [10, 2.9, 0.8], [40, 1.6, 0.35], [81.5, 0.2, 0.08]], P = ([r, b, d], i) => { const [x, z] = [[d, 0], [0, b], [-d, 0], [0, -b * 0.6]][i % 4]; return [x - r * r * 0.0006, r * c - z * s, r * s + z * c]; }; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const A = P(q[i], j), B = P(q[i], j + 1), C = P(q[i + 1], j), E = P(q[i + 1], j + 1); po.push(...A, ...C, ...B, ...B, ...C, ...E); } }
    const g = T.mergeGeometries([(() => { const t = new T.BufferGeometry(); t.setAttribute('position', new T.Float32BufferAttribute(po, 3)); t.computeVertexNormals(); return t; })(), (() => { const t = new T.SphereGeometry(2.8, 14, 10).toNonIndexed(); t.deleteAttribute('uv'); return t; })()]), m = matt(W); m.side = T.DoubleSide;
    o.forEach(([x, z], i) => { const r = new T.Mesh(g, m); r.position.set(x - 7.5, 164, z); r.userData.ab = i * 0.7; root.add(r); raeder.push(r); }); }
  // Bahnübergänge mit Halbschranken und Andreaskreuz. x, z = Mitte, b = Straßenbreite, d = Abstand zum Gleis, zu = geschlossen. Die Straße läuft in x-Richtung, quer = in z-Richtung.
  { const kl = [], rot = [], X = V3(1, 0, 0), ROT = 0xc8241c, WEISS = 0xf1f1ee, GRAU = 0x5c6268;
    for (const { x, z, b, d, zu, quer } of cfg.schranken || []) { const G = new T.Matrix4().makeRotationY(quer ? Math.PI / 2 : 0).setPosition(x, 0, z), teil = (M, w, h, t, f, l = kl) => l.push([G.clone().multiply(M).scale(V3(w, h, t)), f]), T3 = (a, c, e) => new T.Matrix4().makeTranslation(a, c, e);
      for (const s of [-1, 1]) { const r = -s, z0 = r * (b / 2 + 1), L = b / 2 + 0.8, n = 5; // rechte Fahrspur in Richtung Gleis
        teil(T3(s * d, 0.6, z0), 0.45, 1.2, 0.6, GRAU);
        const arm = T3(s * d, 1.15, z0).multiply(new T.Matrix4().makeRotationAxis(X, zu ? 0 : r * 1.35)); // Baum dreht um den Pfosten
        for (let k = 0; k < n; k++) teil(arm.clone().multiply(T3(0, 0, -r * (k + 0.5) * L / n)), 0.16, 0.2, L / n, k % 2 ? WEISS : ROT);
        teil(arm.clone().multiply(T3(0, 0, r * 0.6)), 0.3, 0.4, 0.7, GRAU);
        const kx = s * (d + 1.1), kz = r * (b / 2 + 1.9); teil(T3(kx, 1.5, kz), 0.12, 3, 0.12, GRAU);
        for (const w of [-1, 1]) { const K = T3(kx + s * 0.09, 3, kz).multiply(new T.Matrix4().makeRotationAxis(X, w * Math.PI / 4)); teil(K, 0.05 + w * 0.01, 0.26, 1, WEISS); for (const e of [-1, 1]) teil(K.clone().multiply(T3(0, 0, e * 0.72)), 0.05 + w * 0.01, 0.26, 0.44, ROT); }
        teil(T3(kx + s * 0.12, 2, kz), 0.14, 0.7, 0.5, 0x1c1f22); if (zu) teil(T3(kx + s * 0.2, 2.1, kz), 0.06, 0.26, 0.26, 0xff2a1a, rot); } }
    for (const [l, mat] of [[kl, matt(0xffffff)], [rot, new T.MeshBasicMaterial({ color: 0xffffff })]]) if (l.length) { const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat, l.length); l.forEach(([M, f], i) => { im.setMatrixAt(i, M); im.setColorAt(i, new T.Color(f)); }); im.frustumCulled = false; im.castShadow = true; root.add(im); } }
  // Lichter in Häusern und Straßen, nur nachts
  const lp = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(LICHT.flat(), 3)), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: U,
    vertexShader: 'varying float vF; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; float d = -q.z; gl_PointSize = clamp(2600. / d, 1.6, 9.); vF = clamp(1.25 - d / 4200., .15, 1.); }',
    fragmentShader: 'uniform float uN, uDim; varying float vF; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .74, .40) * (1. - smoothstep(.1, 1., r)) * uN * vF * (1. - .85 * uDim), 1.); }' })); lp.frustumCulled = false; lp.visible = false; root.add(lp);
  const ml = new T.DirectionalLight(0x9db4e6, 0); ml.position.set(mond.x, 0.55, mond.z).multiplyScalar(500); root.add(ml); // Mondlicht

  return {
    // n: 0 Tag bis 1 Nacht, innen: 0 außen bis 1 Innenansicht
    // trueb: 0 klar, 1 bedeckt, bis 2 dämmrig
    tick(camera, n, innen, trueb = 0) { U.uN.value = n; U.uT.value = trueb; U.uDim.value = innen; himmel.position.copy(camera.position); boden.position.set(camera.position.x, 0, camera.position.z); lp.visible = n > 0.02; ml.intensity = 1.1 * n; for (const r of raeder) r.rotation.x = cfg.windpark.dreh + r.userData.ab; },
  };
}
