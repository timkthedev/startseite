"use strict";
// Realistisch: gleicher Aufbau wie der Cartoon, aber Himmel, Ringplanet und Berge werden als
// 3D-Landschaft von der Grafikkarte berechnet (WebGL). Das Bild wird nur neu gerechnet, wenn sich
// Licht, Wetter oder Fenstergröße ändern. Station, Astronaut und Rakete bleiben SVG (siehe stile.css).
(() => {
  const VERTEX = "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }";

  const FRAGMENT = `
precision highp float;
uniform vec2 uGroesse;      // Bühne in CSS-Pixeln
uniform float uDichte;      // Gerätepixel pro CSS-Pixel
uniform vec2 uSvg;          // Maßstab und linker Rand der SVG-Landschaft (1600 x 300)
uniform vec3 uGestirn;      // Mitte (CSS-Pixel) und Radius von Sonne oder Mond
uniform float uPhase, uTag, uDaemmer, uWolken, uDunst, uEis;
uniform vec3 uLicht, uLichtfarbe, uBoden;

const mat2 DREH = mat2(0.8, 0.6, -0.6, 0.8);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float rauschen(vec2 x) {
  vec2 i = floor(x), f = fract(x);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { s += a * rauschen(p); p = DREH * p * 2.03; a *= 0.5; }
  return s;
}

// ---------- Gelände: x nach rechts, z in die Tiefe ----------
float grat5(vec2 p) {
  float s = 0.0, a = 0.5, w = 1.0;
  for (int i = 0; i < 5; i++) {
    float n = 1.0 - abs(2.0 * rauschen(p) - 1.0);
    n *= n; s += a * n * w; w = clamp(n * 1.7, 0.0, 1.0);
    p = DREH * p * 2.05; a *= 0.5;
  }
  return s;
}
float grat9(vec2 p) {
  float s = 0.0, a = 0.5, w = 1.0;
  for (int i = 0; i < 9; i++) {
    float n = 1.0 - abs(2.0 * rauschen(p) - 1.0);
    n *= n; s += a * n * w; w = clamp(n * 1.7, 0.0, 1.0);
    p = DREH * p * 2.05; a *= 0.52;
  }
  return s;
}
// Links niedriger, damit der Ringplanet über den Bergen steht
float maske(vec2 p) {
  return smoothstep(50.0, 135.0, p.y) * mix(0.34, 1.0, smoothstep(-0.75, 0.45, p.x / p.y));
}
float krater(vec2 p) {
  float h = 0.0;
  vec2 g = p / 11.0, id = floor(g);
  if (hash(id + 4.0) > 0.5) {
    vec2 o = 0.35 + 0.3 * vec2(hash(id + 9.0), hash(id + 17.0));
    float d = length(fract(g) - o) / (0.12 + 0.18 * hash(id + 23.0));
    h = -0.55 * smoothstep(1.0, 0.35, d) + 0.22 * exp(-pow((d - 1.05) * 5.0, 2.0));
  }
  return h;
}
float hoehe(vec2 p) { return 66.0 * pow(grat5(p * 0.0105 + 3.7), 1.55) * maske(p) + 0.9 * (rauschen(p * 0.09) - 0.5); }
float hoeheFein(vec2 p) {
  return 66.0 * pow(grat9(p * 0.0105 + 3.7), 1.55) * maske(p) + 0.9 * (rauschen(p * 0.09) - 0.5)
    + krater(p) + 0.16 * fbm(p * 0.9) + 0.05 * rauschen(p * 5.0);
}

vec3 sterne(vec2 px) {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i), s = 13.0 + fi * 9.0;
    vec2 g = px / s + fi * 37.0, id = floor(g);
    if (hash(id + 91.0) > 0.80) {
      vec2 o = 0.2 + 0.6 * vec2(hash(id + 11.0), hash(id + 23.0));
      float hell = pow(hash(id + 37.0), 5.0);
      float d = length(fract(g) - o) * s;
      vec3 ton = mix(vec3(1.0, 0.80, 0.62), vec3(0.70, 0.83, 1.0), hash(id + 51.0));
      c += ton * (0.10 + 1.9 * hell) * smoothstep(0.75 + 0.9 * hell, 0.0, d);
    }
  }
  vec2 q = px / 520.0;
  float band = exp(-pow((q.y - 0.62 + q.x * 0.24) * 2.6, 2.0));
  float staub = fbm(q * 3.4 + 4.0);
  c += band * (0.010 + 0.10 * pow(staub, 2.4)) * mix(vec3(0.50, 0.52, 0.95), vec3(1.0, 0.72, 0.55), fbm(q * 2.1 + 19.0));
  return c;
}

// Himmelsfarbe ohne Sterne, h = 0 am Horizont, 1 weit oben
vec3 luft(float h, float zurSonne) {
  h = max(h, 0.0);
  vec3 nacht = mix(vec3(0.020, 0.028, 0.062), vec3(0.0025, 0.004, 0.012), smoothstep(0.0, 0.55, h));
  vec3 tag = mix(vec3(0.34, 0.27, 0.25), vec3(0.018, 0.050, 0.135), pow(smoothstep(0.0, 0.85, h), 0.55));
  vec3 rot = mix(vec3(0.62, 0.20, 0.09), vec3(0.020, 0.014, 0.055), pow(smoothstep(0.0, 0.62, h), 0.60)) * (0.42 + 0.75 * zurSonne);
  return mix(mix(nacht, tag, uTag), rot, uDaemmer);
}

vec4 ringplanet(vec2 s) {
  vec2 q = (s - vec2(400.0, 118.0)) / 92.0;
  q.y = -q.y;
  q = mat2(0.970, -0.242, 0.242, 0.970) * q;
  vec3 L = normalize(vec3(uLicht.x * 0.970 + uLicht.y * 0.242, -uLicht.x * 0.242 + uLicht.y * 0.970, -uLicht.z + 0.25));
  const float NEIG = 0.205;
  float rand = 1.4 / (92.0 * uSvg.x);
  vec4 aus = vec4(0.0);

  float rr = length(vec2(q.x, q.y / NEIG));
  float ring = smoothstep(1.26, 1.30, rr) * smoothstep(1.98, 1.94, rr);
  float rillen = 0.45 + 0.55 * rauschen(vec2(rr * 26.0, 3.0)) * (0.6 + 0.4 * rauschen(vec2(rr * 110.0, 8.0)));
  ring *= rillen * (1.0 - 0.88 * smoothstep(0.025, 0.010, abs(rr - 1.70))) * mix(0.45, 1.0, smoothstep(1.28, 1.48, rr));
  vec3 P = vec3(q.x, q.y, -q.y / NEIG * 0.98);
  float b = dot(P, L);
  float imSchatten = b < 0.0 ? smoothstep(1.03, 0.97, length(P - b * L)) : 0.0;
  vec4 ringfarbe = vec4(mix(vec3(0.62, 0.50, 0.36), vec3(0.86, 0.77, 0.62), rillen) * (1.0 - 0.94 * imSchatten), ring * 0.92);

  float r = length(q);
  if (r < 1.0 + rand) {
    vec3 n = vec3(q, sqrt(max(0.0, 1.0 - r * r)));
    float breite = n.y * 0.979 + n.z * NEIG;
    float laenge = atan(n.x, n.z * 0.979 - n.y * NEIG);
    float wirbel = fbm(vec2(laenge * 2.6, breite * 11.0) + 5.0) - 0.5;
    float band = rauschen(vec2(breite * 7.0 + wirbel * 0.75, 2.0));
    float feinband = rauschen(vec2(breite * 27.0 + wirbel * 1.6, 7.0));
    vec3 f = mix(vec3(0.42, 0.24, 0.13), vec3(0.86, 0.68, 0.46), smoothstep(0.2, 0.8, band));
    f = mix(f, vec3(0.93, 0.83, 0.68), 0.35 * feinband);
    float fleck = length(vec2(laenge - 0.55, (breite + 0.26) * 2.4));
    f = mix(f, vec3(0.62, 0.25, 0.13), 0.8 * smoothstep(0.27, 0.17, fleck + 0.12 * wirbel));
    float licht = smoothstep(-0.06, 0.9, dot(n, L));
    // Ringschatten auf der Kugel
    float t = -(n.y * 0.979 + n.z * NEIG) / (L.y * 0.979 + L.z * NEIG);
    float sr = length(n + L * t);
    if (t > 0.0) licht *= 1.0 - 0.6 * smoothstep(1.26, 1.34, sr) * smoothstep(1.98, 1.90, sr);
    f *= licht * (0.55 + 0.45 * n.z) + 0.006;
    aus = vec4(f, smoothstep(1.0 + rand, 1.0 - rand, r));
  }
  if (q.y < 0.0 || r > 1.0) aus = vec4(mix(aus.rgb, ringfarbe.rgb, ringfarbe.a), max(aus.a, ringfarbe.a));
  return aus;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x / uDichte, uGroesse.y - gl_FragCoord.y / uDichte);
  vec2 s = vec2((px.x - uSvg.y) / uSvg.x, 300.0 - (uGroesse.y - px.y) / uSvg.x);
  vec2 X = vec2(s.x - 800.0, 205.0 - s.y) / 300.0;
  float zurSonne = exp(-length((px - uGestirn.xy) / vec2(1.7, 1.0)) / 330.0);
  vec3 dunstfarbe = luft(0.02, zurSonne);

  // Himmel
  vec3 himmel = luft(X.y, zurSonne);
  float sternlicht = (1.0 - 0.86 * uTag) * (1.0 - 0.45 * uDaemmer) * smoothstep(-0.02, 0.5, X.y);
  float wolke = fbm(vec2(s.x * 0.0032, s.y * 0.0125) + fbm(s * 0.004) * 1.4);
  wolke = smoothstep(0.66 - 0.36 * uWolken, 0.90 - 0.30 * uWolken, wolke) * step(0.01, uWolken);
  vec3 col = himmel + sterne(px) * sternlicht;

  vec4 rp = ringplanet(s);
  float imDunst = smoothstep(0.75, -0.05, X.y) * (0.30 + 0.35 * uTag);
  col = mix(col, mix(rp.rgb * mix(vec3(0.80), uLichtfarbe * 0.32 + 0.45, uTag) + himmel * 0.55, dunstfarbe, imDunst), rp.a);

  // Sonne oder Mond
  float gd = length(px - uGestirn.xy) / uGestirn.z;
  if (uTag + uDaemmer > 0.5) {
    vec3 ton = mix(vec3(1.0, 0.90, 0.74), vec3(1.0, 0.52, 0.20), uDaemmer);
    col += ton * (7.0 * smoothstep(1.05, 0.90, gd) + 0.55 * exp(-gd * 0.95) + 0.13 * exp(-gd * 0.24));
  } else if (gd < 1.03) {
    vec2 m = (px - uGestirn.xy) / uGestirn.z * vec2(1.0, -1.0);
    vec3 n = vec3(m, sqrt(max(0.0, 1.0 - dot(m, m))));
    float w = 6.2831853 * uPhase;
    float licht = smoothstep(-0.04, 0.30, dot(n, vec3(sin(w), 0.0, -cos(w))));
    float meere = smoothstep(0.42, 0.62, fbm(m * 1.7 + 6.0));
    float rauh = fbm(m * 9.0 + 2.0);
    vec3 mond = vec3(0.80, 0.77, 0.70) * mix(1.0, 0.45, meere) * (0.55 + 0.85 * rauh);
    col = mix(col, mond * (licht + 0.010), smoothstep(1.02, 0.97, gd));
  } else {
    col += vec3(0.10, 0.12, 0.18) * 0.35 * exp(-(gd - 1.0) * 1.5) * abs(sin(3.14159 * uPhase));
  }
  vec3 wolkenfarbe = mix(vec3(0.020, 0.026, 0.050), vec3(0.36, 0.33, 0.35), uTag) + uDaemmer * vec3(0.42, 0.13, 0.09) * (0.35 + zurSonne);
  col = mix(col, wolkenfarbe, wolke * 0.78);

  // Gelände abtasten
  vec3 ro = vec3(0.0, 2.3, 0.0), rd = normalize(vec3(X, 1.6));
  if (X.y < 0.72) {
    float t = 5.0, treffer = -1.0, vorher = 5.0;
    for (int i = 0; i < 230; i++) {
      vec3 p = ro + rd * t;
      float d = p.y - hoehe(p.xz);
      if (d < 0.0015 * t) { treffer = t; break; }
      vorher = t;
      t += max(0.02 * t, d * 0.42);
      if (t > 430.0) break;
    }
    if (treffer > 0.0) {
      // Trefferpunkt zwischen den letzten beiden Schritten genau eingrenzen
      float a = vorher, b = treffer;
      for (int i = 0; i < 8; i++) {
        float m = 0.5 * (a + b);
        vec3 q = ro + rd * m;
        if (q.y < hoehe(q.xz)) b = m; else a = m;
      }
      treffer = b;
      vec3 p = ro + rd * treffer;
      float e = 0.0022 * treffer;
      float h0 = hoeheFein(p.xz);
      vec3 n = normalize(vec3(h0 - hoeheFein(p.xz + vec2(e, 0.0)), e, h0 - hoeheFein(p.xz + vec2(0.0, e))));
      // Schlagschatten
      float schatten = 1.0, st = 0.02 * treffer + 0.4;
      for (int i = 0; i < 36; i++) {
        vec3 sp = p + vec3(0.0, 0.3, 0.0) + uLicht * st;
        float d = sp.y - hoehe(sp.xz);
        schatten = min(schatten, 0.5 + 9.0 * d / st);
        if (schatten < 0.0 || st > 130.0) break;
        st += clamp(d * 0.7, 0.5, 9.0);
      }
      schatten = smoothstep(0.0, 1.0, clamp(schatten, 0.0, 1.0));

      float korn = fbm(p.xz * 0.7);
      vec3 fels = mix(vec3(0.24, 0.125, 0.075), vec3(0.42, 0.255, 0.165), korn);
      fels = mix(fels, vec3(0.17, 0.115, 0.10), smoothstep(0.80, 0.45, n.y));
      fels *= 0.8 + 0.4 * rauschen(vec2(p.y * 1.3, korn * 3.0));
      fels = mix(fels, vec3(0.72, 0.80, 0.90), uEis * smoothstep(0.55, 0.80, n.y) * smoothstep(0.30, 0.52, korn + p.y * 0.012));

      float direkt = max(0.0, dot(n, uLicht)) * schatten;
      vec3 umgebung = (luft(0.45, 0.4) * 1.1 + luft(0.05, zurSonne) * 0.25) * (0.55 + 0.45 * n.y);
      vec3 boden = fels * (uLichtfarbe * direkt + umgebung * 1.5 + vec3(0.004, 0.005, 0.009));
      // Lichtschein der Station
      float station = length((s - vec2(1310.0, 236.0)) / vec2(110.0, 13.0));
      boden += fels * vec3(1.0, 0.62, 0.28) * 0.65 * exp(-station * station) * (1.0 - uTag) * step(s.y, 262.0) * step(treffer, 60.0);

      float dunst = 1.0 - exp(-max(0.0, treffer - 20.0) * (mix(0.0011, 0.0022, max(uTag, uDaemmer)) + 0.010 * uDunst) * (1.0 + 0.6 * exp(-p.y * 0.12)));
      col = mix(boden, dunstfarbe, dunst);
    } else if (X.y < 0.0) {
      col = dunstfarbe;
    }
  }

  // Bodennebel und Übergang in den Seitenhintergrund
  col = mix(col, dunstfarbe * 1.1, uDunst * 0.55 * smoothstep(120.0, 215.0, s.y) * smoothstep(262.0, 225.0, s.y) * (0.5 + fbm(vec2(s.x * 0.006, s.y * 0.05))));
  col = 1.0 - exp(-col * 1.9);
  col = pow(col, vec3(1.0 / 2.2));
  col = mix(col, uBoden, smoothstep(262.0, 298.0, s.y));
  col += (hash(gl_FragCoord.xy) - 0.5) / 110.0 * (1.0 - smoothstep(280.0, 298.0, s.y));
  gl_FragColor = vec4(col, 1.0);
}`;

  const WOLKEN = { klar: 0, wolkig: 0.35, bedeckt: 0.75, nebel: 0.6, regen: 0.6, schnee: 0.65, gewitter: 0.85 };
  const LICHT = {
    morgen: { tag: 0.2, daemmer: 0.8, farbe: [2.3, 1.05, 0.62] },
    tag: { tag: 1, daemmer: 0, farbe: [2.5, 2.25, 1.9] },
    abend: { tag: 0.1, daemmer: 0.9, farbe: [2.0, 0.78, 0.42] },
    nacht: { tag: 0, daemmer: 0, farbe: [0.20, 0.26, 0.40] },
  };

  let leinwand, gl, orte, laeuft = false, lage = null, zuletzt = "";

  function schatten(typ, quelle) {
    const s = gl.createShader(typ);
    gl.shaderSource(s, quelle);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "Shader-Fehler");
    return s;
  }

  function einrichten() {
    leinwand = document.getElementById("weltall");
    gl = leinwand.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) return false;
    const programm = gl.createProgram();
    gl.attachShader(programm, schatten(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(programm, schatten(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(programm);
    if (!gl.getProgramParameter(programm, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(programm));
    gl.useProgram(programm);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(programm, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    orte = {};
    for (const name of ["uGroesse", "uDichte", "uSvg", "uGestirn", "uPhase", "uTag", "uDaemmer", "uWolken", "uDunst", "uEis", "uLicht", "uLichtfarbe", "uBoden"]) {
      orte[name] = gl.getUniformLocation(programm, name);
    }
    let warten;
    window.addEventListener("resize", () => {
      clearTimeout(warten);
      warten = setTimeout(() => laeuft && bild(), 150);
    });
    return true;
  }

  function normiert(v) {
    const l = Math.hypot(...v);
    return v.map((x) => x / l);
  }

  function bild() {
    if (!lage) return;
    const b = Math.max(1, leinwand.clientWidth), h = Math.max(1, leinwand.clientHeight);
    const dichte = Math.min(1.5, window.devicePixelRatio || 1);
    const schmal = window.innerWidth <= 760;
    const nacht = lage.himmel === "nacht";
    const t = nacht ? lage.nacht : Math.min(1.05, Math.max(-0.05, lage.tag));
    const stand = [b, h, dichte, lage.himmel, lage.wetter, Math.round(t * 60)].join();
    if (stand === zuletzt) return;
    zuletzt = stand;

    const bogen = Math.sin(Math.PI * t);
    const mitte = nacht ? [55 + 33 * t, 52 - 8 * bogen] : [55 + 33 * t, 62 - 14 * bogen];
    const svgBreite = Math.max(b, 1000);
    const links = schmal ? b - svgBreite : (b - svgBreite) / 2;
    const licht = LICHT[lage.himmel];
    const boden = getComputedStyle(document.body).getPropertyValue("--boden").trim();
    const zahl = parseInt(boden.slice(1), 16);

    leinwand.width = Math.round(b * dichte);
    leinwand.height = Math.round(h * dichte);
    gl.viewport(0, 0, leinwand.width, leinwand.height);
    gl.uniform2f(orte.uGroesse, b, h);
    gl.uniform1f(orte.uDichte, dichte);
    gl.uniform2f(orte.uSvg, svgBreite / 1600, links);
    gl.uniform3f(orte.uGestirn, (b * mitte[0]) / 100, (h * mitte[1]) / 100 + (schmal ? 128 : 0), nacht ? 42 : 30);
    gl.uniform1f(orte.uPhase, lage.phase);
    gl.uniform1f(orte.uTag, licht.tag);
    gl.uniform1f(orte.uDaemmer, licht.daemmer);
    gl.uniform1f(orte.uWolken, WOLKEN[lage.wetter] ?? 0.3);
    gl.uniform1f(orte.uDunst, lage.wetter === "nebel" ? 1 : 0);
    gl.uniform1f(orte.uEis, lage.wetter === "schnee" ? 1 : 0);
    gl.uniform3f(orte.uLicht, ...normiert([0.75, 0.30 + 0.35 * (nacht ? 0.5 : bogen), -0.30]));
    gl.uniform3f(orte.uLichtfarbe, ...licht.farbe);
    gl.uniform3f(orte.uBoden, (zahl >> 16) / 255, ((zahl >> 8) & 255) / 255, (zahl & 255) / 255);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  window.SZENEN = window.SZENEN || {};
  window.SZENEN.realistisch = {
    start() {
      try {
        if (!gl && !einrichten()) return false;
      } catch (fehler) {
        console.error(fehler);
        gl = null;
        return false;
      }
      laeuft = true;
      return true;
    },
    stop() {
      laeuft = false;
    },
    zeichnen(neu) {
      lage = neu;
      bild();
    },
    rakete: () => window.abspielen("rakete", "startet"),
    gast: (name) => window.abspielen(name, "unterwegs"),
  };
})();
