"use strict";
// Cartoon: die Szene steckt als SVG in index.html, hier werden nur Himmelskörper und Animationen gesteuert.
(() => {
  const $ = (id) => document.getElementById(id);

  function platzieren(id, x, y) {
    $(id).style.setProperty("--x", x + "%");
    $(id).style.setProperty("--y", y + "%");
  }

  function mondZeichnen(phase) {
    const breite = 40 * Math.abs(Math.cos(2 * Math.PI * phase));
    const sichel = phase < 0.25 || phase > 0.75;
    $("mond-licht").setAttribute("d", `M0-40A40 40 0 0 1 0 40A${breite} 40 0 0 ${sichel ? 0 : 1} 0-40z`);
    $("mond-licht").setAttribute("transform", phase > 0.5 ? "scale(-1 1)" : "");
  }

  function sterneStreuen() {
    for (let i = 0; i < 130; i++) {
      const stern = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      stern.setAttribute("cx", Math.random() * 100 + "%");
      stern.setAttribute("cy", Math.random() * 100 + "%");
      stern.setAttribute("r", (0.7 + Math.random() * 1.2).toFixed(1));
      if (i % 4 === 0) {
        stern.classList.add("funkelt");
        stern.style.animationDelay = -Math.random() * 8 + "s";
      }
      $("sterne").append(stern);
    }
  }

  window.SZENEN = window.SZENEN || {};
  window.SZENEN.cartoon = {
    start() {
      if (!$("sterne").childElementCount) sterneStreuen();
      return true;
    },
    stop() {},
    zeichnen({ tag, nacht, phase }) {
      const t = Math.min(1.05, Math.max(-0.05, tag));
      platzieren("sonne", 55 + 33 * t, 62 - 14 * Math.sin(Math.PI * t));
      platzieren("mond", 55 + 33 * nacht, 52 - 8 * Math.sin(Math.PI * nacht));
      mondZeichnen(phase);
    },
    rakete: () => window.abspielen("rakete", "startet"),
    gast: (name) => window.abspielen(name, "unterwegs"),
  };
})();
