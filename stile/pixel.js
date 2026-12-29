"use strict";
// Pixel-Art: gezeichnet auf eine kleine Leinwand, die ohne Weichzeichnen vergrößert wird.
(() => {
  const $ = (id) => document.getElementById(id);
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)");

  // Himmel oben/mitte/unten, Berge fern/Kante/nah, Boden hell/dunkel, Nebelfleck
  const PALETTEN = {
    morgen: { himmel: ["#2b1f52", "#6b3a75", "#d9705f"], fern: "#6a3b6e", kante: "#a85a78", nah: "#472a5a", boden: "#33204a", tief: "#211536", nebel: "#8a4a7c" },
    tag: { himmel: ["#12305c", "#1f5588", "#3f86a8"], fern: "#b5623f", kante: "#e39a5c", nah: "#8a4534", boden: "#663236", tief: "#35203b", nebel: "#3a74a0" },
    abend: { himmel: ["#1f1742", "#5a2d68", "#c2504f"], fern: "#573062", kante: "#8f476f", nah: "#3a2350", boden: "#291a40", tief: "#1a112e", nebel: "#74386f" },
    nacht: { himmel: ["#070a1c", "#0d1330", "#1a2350"], fern: "#262a5a", kante: "#434785", nah: "#1b1e45", boden: "#141634", tief: "#0c0d22", nebel: "#2b2560" },
  };
  const FARBEN = {
    w: "#f4ecd6", s: "#b9b4b0", r: "#d1452f", R: "#8f2a22", b: "#58b7d4", m: "#9aa0b5", d: "#5a6078",
    g: "#9fdcd8", a: "#7cc46a", l: "#ffcf6b", o: "#ff8a3c", k: "#1b1e35", y: "#eab53a",
  };
  const BILDER = {
    rakete: [
      "     r     ", "    rrr    ", "    rrR    ", "   rrrrR   ", "   wwwws   ", "   wwwws   ", "   wbbws   ", "   wbbws   ",
      "   wwwws   ", "   wwwws   ", "   rrrrR   ", "   wwwws   ", "  rwwwwsR  ", " rrwwwwsRR ", " rrwwwwsRR ", " r  ddd  R ",
    ],
    ufo: [
      "      ggggg      ", "     ggaaagg     ", "     gakakag     ", "   mmmmmmmmmmm   ", " mmmmmmmmmmmmmmm ",
      "mlmmlmmmlmmmlmmlm", " ddddddddddddddd ", "    ddddddddd    ",
    ],
    astronaut1: ["  www   ", " wwkkk  ", " wwkkk  ", "  www   ", " wwwww  ", "wwwwrww ", "w wwww w", "  wwww  ", "  w  w  ", " ww  ww "],
    astronaut2: ["  www  w", " wwkkk w", " wwkkkw ", "  wwww  ", " wwwww  ", "wwwwrw  ", "w wwww  ", "  wwww  ", "  w  w  ", " ww  ww "],
    fahne: ["mrrrrr", "mrrrrr", "mrrrr ", "m     ", "m     ", "m     ", "m     ", "m     ", "m     ", "m     "],
    rover: ["       m m   ", "       mmb   ", "        m    ", " yyyyyyyyyy  ", "wwwwwwwwwwwww", "ddddddddddddd", " kk   kk  kk ", " kk   kk  kk "],
    satellit: ["bbb   bbb", "bbb m bbb", "bbbmwmbbb", "bbb m bbb", "bbb   bbb"],
    stein: ["  dddd  ", " dmmddd ", "dmmkdddd", "dmddddkd", "dddkdddd", " dddddd ", "  dddd  "],
  };
  const ZIFFERN = {
    0: "01110110011100111001110011100101110", 1: "00100011000010000100001000010001110", 2: "01110100010000100110010001000011111",
    3: "11110000010000101110000010000111110", 4: "00010001100101010010111110001000010", 5: "11111100001111000001000011000101110",
    6: "01110100001000011110100011000101110", 7: "11111000010001000100010000100001000", 8: "01110100011000101110100011000101110",
    9: "01110100011000101111000010000101110",
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const raster = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

  let c, ctx, W = 0, H = 0, himmelBild, landBild, schluessel = "", sterne = [], flocken = [];
  let anfrage = 0, laeuft = false, letztes = 0, lage = null, startzeit = -1e9, gast = null;

  function zufall(saat) {
    return () => {
      saat = (saat * 1664525 + 1013904223) >>> 0;
      return saat / 4294967296;
    };
  }

  function flaeche(b, h) {
    const f = document.createElement("canvas");
    f.width = b;
    f.height = h;
    return [f, f.getContext("2d")];
  }

  function sprite(g, name, x, y) {
    BILDER[name].forEach((zeile, j) => {
      for (let i = 0; i < zeile.length; i++) {
        if (zeile[i] === " ") continue;
        g.fillStyle = FARBEN[zeile[i]];
        g.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
      }
    });
  }

  // Kugel mit gerasterten Schatten und Streifen
  function kugel(g, mx, my, r, toene, streifen = 0) {
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        if (x * x + y * y > r * r + r * 0.6) continue;
        const z = Math.sqrt(Math.max(0, r * r - x * x - y * y));
        let hell = (x * 0.55 - y * 0.6 + z * 0.58) / r;
        if (streifen && Math.sin((y - x * 0.25) * streifen) > 0.35) hell -= 0.28;
        const stufe = Math.min(toene.length - 1, Math.max(0, Math.floor((hell + 0.25) * toene.length + raster(x + 64, y + 64) - 0.5)));
        g.fillStyle = toene[stufe];
        g.fillRect(mx + x, my + y, 1, 1);
      }
    }
  }

  function ringHaelfte(g, mx, my, a, b, vorn) {
    for (let y = -a; y <= a; y++) {
      for (let x = -a - 2; x <= a + 2; x++) {
        const u = x * 0.966 - y * 0.259;
        const v = x * 0.259 + y * 0.966;
        const e = (u * u) / (a * a) + (v * v) / (b * b);
        if (v > 0 !== vorn || e > 1 || e < 0.62) continue;
        g.fillStyle = e > 0.86 ? "#c79a62" : "#f0d6a4";
        g.fillRect(mx + x, my + y, 1, 1);
      }
    }
  }

  function bergkette(g, basis, hub, saat, farbe, kante) {
    const z = zufall(saat);
    const schritt = 26;
    const punkte = Array.from({ length: Math.ceil(W / schritt) + 3 }, (_, i) => (i % 2 ? 0.45 + z() * 0.55 : z() * 0.4));
    for (let x = 0; x < W; x++) {
      const i = Math.floor(x / schritt);
      const t = (x % schritt) / schritt;
      const h = Math.round((punkte[i] * (1 - t) + punkte[i + 1] * t) * hub);
      g.fillStyle = farbe;
      g.fillRect(x, basis - h, 1, H - basis + h);
      // Lichtkante auf der sonnigen Seite
      if (kante && punkte[i + 1] < punkte[i]) {
        const tiefe = Math.round((1 - t) * h * 0.45);
        g.fillStyle = kante;
        for (let k = 0; k < tiefe; k++) if (k < 2 || raster(x, k) > k / tiefe) g.fillRect(x, basis - h + k, 1, 1);
      }
    }
  }

  function kuppel(g, x, y, r) {
    for (let j = 0; j <= r; j++) {
      const b = Math.round(Math.sqrt(r * r - j * j));
      g.fillStyle = FARBEN.w;
      g.fillRect(x - b, y - j, 2 * b, 1);
      g.fillStyle = FARBEN.s;
      g.fillRect(x - b, y - j, Math.ceil(b * 0.5), 1);
    }
    g.fillStyle = FARBEN.r;
    g.fillRect(x - r, y - 1, 2 * r, 2);
  }

  const schmal = () => W < 190;
  const orte = () => (schmal()
    ? { boden: H - 20, astronaut: W * 0.1, rakete: W * 0.38, station: W * 0.66, planet: W * 0.18 }
    : { boden: H - 24, astronaut: W * 0.61, rakete: W * 0.71, station: W * 0.82, planet: W * 0.27 });

  function hintergrund() {
    const neu = `${W}x${H}${lage.himmel}${lage.wetter}`;
    if (neu === schluessel) return;
    schluessel = neu;
    const p = PALETTEN[lage.himmel];
    let g;

    [himmelBild, g] = flaeche(W, H);
    const horizont = H - 34;
    for (let y = 0; y < H; y++) {
      const t = Math.min(1.999, (Math.max(0, y) / horizont) ** 1.5 * 2);
      for (let x = 0; x < W; x++) {
        g.fillStyle = p.himmel[Math.floor(t) + (t % 1 > raster(x, y) ? 1 : 0)];
        g.fillRect(x, y, 1, 1);
      }
    }
    const flecken = { klar: 0, wolkig: 3, bedeckt: 7, nebel: 9, regen: 6, schnee: 5, gewitter: 8 }[lage.wetter] ?? 0;
    const z = zufall(77);
    g.fillStyle = p.nebel;
    for (let i = 0; i < flecken; i++) {
      const mx = z() * W, my = H * (0.12 + z() * 0.45), a = 22 + z() * 26, b = 4 + z() * 5;
      for (let y = -b; y <= b; y++) {
        for (let x = -a; x <= a; x++) {
          const e = (x * x) / (a * a) + (y * y) / (b * b);
          if (e < 1 && 1 - e > raster(Math.round(mx + x), Math.round(my + y))) g.fillRect(Math.round(mx + x), Math.round(my + y), 1, 1);
        }
      }
    }

    [landBild, g] = flaeche(W, H);
    const o = orte();
    const r = schmal() ? 15 : 24;
    const px = Math.round(o.planet), py = o.boden - r - 4;
    ringHaelfte(g, px, py, r * 1.85, r * 0.42, false);
    kugel(g, px, py, r, ["#6e3a34", "#a35a3c", "#cf8449", "#e8ae66"], 0.42);
    ringHaelfte(g, px, py, r * 1.85, r * 0.42, true);
    bergkette(g, o.boden - 4, schmal() ? 22 : 38, 5, p.fern, p.kante);
    bergkette(g, o.boden + 2, 12, 9, p.nah, null);
    g.fillStyle = p.boden;
    g.fillRect(0, o.boden, W, H);
    const k = zufall(31);
    for (let i = 0; i < W / 9; i++) {
      const x = Math.round(k() * W), y = o.boden + 3 + Math.round(k() * 14), b = 3 + Math.round(k() * 12);
      g.fillStyle = p.tief;
      g.fillRect(x, y, b, 2);
      g.fillStyle = p.nah;
      g.fillRect(x + 1, y + 2, b - 1, 1);
    }
    for (let y = o.boden + 8; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if ((y - o.boden - 8) / (H - o.boden - 9) >= raster(x, y)) {
          g.fillStyle = p.tief;
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    // Station: zwei Kuppeln mit Verbindungsgang und Antenne, davor die Startrampe
    const sx = Math.round(o.station), sy = o.boden + 1;
    g.fillStyle = FARBEN.m;
    g.fillRect(sx, sy - 4, 26, 3);
    kuppel(g, sx, sy, 11);
    kuppel(g, sx + 24, sy, 7);
    g.fillStyle = FARBEN.m;
    g.fillRect(sx + 35, sy - 17, 1, 18);
    g.fillRect(sx + 32, sy - 17, 7, 1);
    g.fillRect(Math.round(o.rakete) - 2, sy, 15, 2);
    sprite(g, "fahne", o.astronaut + 10, sy - 9);
  }

  function groesse() {
    const s = c.clientWidth < 700 ? 3 : 4;
    const b = Math.max(1, Math.ceil(c.clientWidth / s)), h = Math.max(1, Math.ceil(c.clientHeight / s));
    if (b === W && h === H) return;
    W = c.width = b;
    H = c.height = h;
    schluessel = "";
    const z = zufall(12);
    sterne = Array.from({ length: Math.round((W * H) / 330) }, () => ({ x: Math.floor(z() * W), y: Math.floor(z() * H * 0.8), t: z() * 6.3, gross: z() > 0.93 }));
    flocken = Array.from({ length: 70 }, () => ({ x: z() * W, y: z() * H, v: 0.6 + z() * 0.8 }));
  }

  function mond(x, y, r) {
    const grenze = Math.cos(2 * Math.PI * lage.phase);
    for (let j = -r; j <= r; j++) {
      const breite = Math.sqrt(r * r - j * j);
      for (let i = -Math.round(breite); i <= breite; i++) {
        const hell = lage.phase < 0.5 ? i > grenze * breite : i < -grenze * breite;
        const krater = (i + 4) ** 2 + (j - 2) ** 2 < 6 || (i - 3) ** 2 + (j + 4) ** 2 < 4 || (i + 1) ** 2 + (j + 5) ** 2 < 2;
        ctx.fillStyle = hell ? (krater ? "#cfc3a0" : "#f5edd0") : "#232b52";
        ctx.fillRect(x + i, y + j, 1, 1);
      }
    }
  }

  function wetterMalen(s) {
    const art = lage.wetter;
    if (art === "regen" || art === "gewitter") {
      const tempo = art === "gewitter" ? 90 : 55;
      flocken.slice(0, 22).forEach((f) => {
        const weg = f.v * s * tempo;
        const x = (((f.x - weg) % W) + W) % W, y = (f.y + weg) % (H - 24);
        [FARBEN.w, FARBEN.l, FARBEN.o, FARBEN.r].forEach((farbe, i) => {
          ctx.fillStyle = farbe;
          ctx.fillRect(Math.round(x) + i, Math.round(y) - i, 1, 1);
        });
      });
    } else if (art === "schnee") {
      ctx.fillStyle = "#dff4ff";
      flocken.forEach((f, i) => {
        const x = Math.round((f.x + Math.sin(s + i) * 4 + W) % W), y = Math.round((f.y + f.v * s * 9) % H);
        ctx.fillRect(x, y, i % 5 ? 1 : 2, i % 5 ? 1 : 2);
      });
    }
  }

  function bild(zeit) {
    if (!lage) return;
    groesse();
    hintergrund();
    const s = ruhig.matches ? 0 : zeit / 1000;
    const o = orte();
    const sy = o.boden + 1;
    ctx.drawImage(himmelBild, 0, 0);

    const dichte = { tag: 0.35, morgen: 0.6, abend: 0.75, nacht: 1 }[lage.himmel];
    sterne.slice(0, Math.round(sterne.length * dichte)).forEach((st) => {
      const an = Math.sin(s * 1.5 + st.t) > -0.75;
      ctx.fillStyle = an ? FARBEN.w : "#6b7098";
      ctx.fillRect(st.x, st.y, 1, 1);
      if (st.gross && an) {
        ctx.fillStyle = "#8f95c4";
        ctx.fillRect(st.x - 1, st.y, 3, 1);
        ctx.fillRect(st.x, st.y - 1, 1, 3);
        ctx.fillStyle = FARBEN.w;
        ctx.fillRect(st.x, st.y, 1, 1);
      }
    });

    const tiefe = schmal() ? 0.72 : 0.5;
    if (lage.himmel === "nacht") {
      mond(Math.round(W * (0.54 + 0.32 * lage.nacht)), Math.round(H * (tiefe - 0.08 * Math.sin(Math.PI * lage.nacht))), schmal() ? 8 : 11);
    } else {
      const t = Math.min(1, Math.max(0, lage.tag));
      const x = Math.round(W * (0.54 + 0.32 * t)), y = Math.round(H * (tiefe + 0.12 - 0.14 * Math.sin(Math.PI * t)));
      const puls = Math.round(Math.sin(s * 1.2));
      ctx.fillStyle = lage.himmel === "tag" ? "#fff1b8" : "#ffb35c";
      for (let j = -18; j <= 18; j++) {
        for (let i = -18; i <= 18; i++) {
          const d = Math.hypot(i, j);
          if (d < 9 || (d < 16 + puls && (16 + puls - d) / 11 > raster(x + i, y + j))) ctx.fillRect(x + i, y + j, 1, 1);
        }
      }
    }

    // Satellit zieht alle 70 Sekunden vorbei
    const sat = (s % 70) / 22;
    if (!ruhig.matches && sat < 1) sprite(ctx, "satellit", W + 10 - sat * (W + 30), H * 0.42 - Math.sin(sat * 3.1) * 8);

    const g = gast ? (zeit - gast.seit) / 1000 : 99;
    if (gast?.name === "meteorit" && g < 3.2) {
      const x = W * 0.3 + g * W * 0.2, y = -10 + g * H * 0.28;
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = i < 7 ? FARBEN.l : i < 15 ? FARBEN.o : FARBEN.r;
        const dick = Math.max(1, Math.round(6 - i / 5));
        if (i < 14 || (i + Math.floor(s * 12)) % 3) ctx.fillRect(Math.round(x - i * 1.4), Math.round(y - i * 0.9) + 1, dick, dick);
      }
      sprite(ctx, "stein", x, y);
    }

    ctx.drawImage(landBild, 0, 0);

    // Fenster und Antennenlicht
    const sx = Math.round(o.station);
    ctx.fillStyle = FARBEN.l;
    [[-6, -5], [-1, -5], [4, -5], [22, -4]].forEach(([dx, dy]) => ctx.fillRect(sx + dx, sy + dy, 3, 2));
    if (Math.floor(s * 1.2) % 2 === 0) {
      ctx.fillStyle = "#ff6a4d";
      ctx.fillRect(sx + 35, sy - 19, 1, 2);
    }

    // Rover pendelt hinter der Rakete, der Astronaut winkt ab und zu
    const spanne = schmal() ? W * 0.3 : W * 0.22;
    const start = schmal() ? W * 0.3 : W * 0.36;
    const hin = (s / 40) % 2;
    sprite(ctx, "rover", start + (hin < 1 ? hin : 2 - hin) * spanne, sy + 5);
    const winkt = s % 12 < 3 && Math.floor(s * 4) % 2 === 0;
    sprite(ctx, winkt ? "astronaut2" : "astronaut1", o.astronaut, sy - 9);

    // Rakete: zünden, abheben, später steht wieder eine auf der Rampe
    const r = (zeit - startzeit) / 1000;
    const flug = r < 1.8 ? 0 : (r - 1.8) ** 2 * 7;
    const rx = Math.round(o.rakete), ry = sy - 16 - Math.round(flug);
    const unterwegs = r >= 0 && r < 12;
    if (unterwegs && ry > -40) {
      const l = 5 + (Math.floor(s * 14) % 3) * 2;
      for (let i = 0; i < l; i++) {
        ctx.fillStyle = i < l * 0.4 ? FARBEN.w : i < l * 0.7 ? FARBEN.l : FARBEN.o;
        const b = Math.max(1, 5 - Math.round((i / l) * 4));
        ctx.fillRect(rx + 5 - (b >> 1), ry + 16 + i, b, 1);
      }
      if (flug < 40) {
        ctx.fillStyle = FARBEN.s;
        for (let i = 0; i < 14; i++) if ((i * 7 + Math.floor(s * 10)) % 3) ctx.fillRect(rx + 5 + Math.round((i - 7) * (1 + Math.min(r, 3))), sy - (i * 5) % 4, 2, 2);
      }
    }
    if (!unterwegs || ry > -20) sprite(ctx, "rakete", rx, ry);

    // UFO schwebt durchs Bild und leuchtet unterwegs kurz den Boden ab
    if (gast?.name === "ufo" && g < 15) {
      const halt = g < 6 ? g / 6 : g < 9 ? 1 : 1 + (g - 9) / 6;
      const ux = Math.round(-20 + halt * W * 0.55), uy = Math.round(H * 0.46 + Math.sin(g * 2) * 3);
      if (g > 6.4 && g < 8.7) {
        ctx.fillStyle = FARBEN.g;
        for (let y = uy + 8; y < sy + 6; y++) {
          const b = 3 + Math.round((y - uy) * 0.16);
          for (let x = -b; x <= b; x++) if (raster(ux + x, y + Math.floor(s * 10)) < 0.4) ctx.fillRect(ux + 8 + x, y, 1, 1);
        }
      }
      sprite(ctx, "ufo", ux, uy);
    }
    wetterMalen(s);
  }

  function schleife(zeit) {
    if (!laeuft) return;
    anfrage = requestAnimationFrame(schleife);
    if (zeit - letztes < 60) return;
    letztes = zeit;
    bild(zeit);
  }

  // Uhr aus Pixelziffern, der Text selbst bleibt für Vorleseprogramme erhalten
  function uhrMalen() {
    const text = $("uhr").textContent;
    const u = $("pixeluhr");
    const g = u.getContext("2d");
    g.clearRect(0, 0, 27, 8);
    let x = 0;
    for (const z of text) {
      const muster = ZIFFERN[z];
      for (const [versatz, farbe] of [[1, "#070a1c"], [0, FARBEN.w]]) {
        g.fillStyle = farbe;
        if (z === ":") {
          g.fillRect(x, 2 + versatz, 1, 1);
          g.fillRect(x, 4 + versatz, 1, 1);
        } else if (muster) {
          for (let i = 0; i < 35; i++) if (muster[i] === "1") g.fillRect(x + (i % 5), Math.floor(i / 5) + versatz, 1, 1);
        }
      }
      x += z === ":" ? 2 : 6;
    }
  }

  function planetenMalen() {
    const arten = [
      [13, ["#6e1f1c", "#a83426", "#d1553a", "#ee8a5c"], 0.7], [9, ["#8a5a1c", "#c48a2b", "#eab53a", "#ffe08a"], 0.9],
      [11, ["#0f4a4c", "#1f7a76", "#35a39a", "#8fdcc4"], 0.6], [14, ["#1c3566", "#2f5f9e", "#4f86cf", "#9cc4f0"], 0.5],
    ];
    arten.forEach(([r, toene, streifen], i) => {
      const [f, g] = flaeche(40, 32);
      if (i === 1) ringHaelfte(g, 20, 16, 17, 5, false);
      kugel(g, 20, 16, r, toene, streifen);
      if (i === 1) ringHaelfte(g, 20, 16, 17, 5, true);
      document.body.style.setProperty(`--pixelplanet-${i + 1}`, `url(${f.toDataURL()})`);
    });
  }

  window.SZENEN = window.SZENEN || {};
  window.SZENEN.pixel = {
    start() {
      if (!ctx) {
        c = $("pixelwelt");
        ctx = c.getContext("2d");
        planetenMalen();
        window.addEventListener("resize", () => laeuft && bild(performance.now()));
      }
      laeuft = true;
      if (!ruhig.matches) anfrage = requestAnimationFrame(schleife);
      return true;
    },
    stop() {
      laeuft = false;
      cancelAnimationFrame(anfrage);
    },
    zeichnen(neu) {
      lage = neu;
      uhrMalen();
      bild(performance.now());
    },
    rakete() {
      if (!ruhig.matches) startzeit = performance.now();
    },
    gast(name) {
      if (!ruhig.matches) gast = { name, seit: performance.now() };
    },
  };
})();
