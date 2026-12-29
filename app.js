"use strict";

const $ = (id) => document.getElementById(id);

// ---------- Speicher: alles bleibt in diesem Browser ----------
function laden(name, ersatz) {
  try {
    return JSON.parse(localStorage.getItem("startseite." + name)) ?? ersatz;
  } catch {
    return ersatz;
  }
}

function speichern(name, wert) {
  localStorage.setItem("startseite." + name, JSON.stringify(wert));
}

function entfernenKnopf(beschriftung, aktion) {
  const knopf = document.createElement("button");
  knopf.type = "button";
  knopf.className = "entfernen";
  knopf.textContent = "×";
  knopf.setAttribute("aria-label", beschriftung);
  knopf.addEventListener("click", aktion);
  return knopf;
}

// ---------- Uhr, Datum, Himmel ----------
const minuten = (datum) => datum.getHours() * 60 + datum.getMinutes();

// Sonnenauf- und -untergang in Minuten seit Mitternacht, das Wetter liefert die echten Werte.
let sonne = laden("sonne", { auf: 7 * 60, unter: 19 * 60 });
let letzteMinute = -1;

function gruss(stunde) {
  if (stunde >= 5 && stunde < 11) return "Guten Morgen";
  if (stunde >= 11 && stunde < 18) return "Guten Tag";
  if (stunde >= 18 && stunde < 23) return "Guten Abend";
  return "Gute Nacht";
}

function himmel(min) {
  if (min >= sonne.auf - 45 && min < sonne.auf + 90) return "morgen";
  if (min >= sonne.auf + 90 && min < sonne.unter - 75) return "tag";
  if (min >= sonne.unter - 75 && min < sonne.unter + 60) return "abend";
  return "nacht";
}

function platzieren(id, x, y) {
  $(id).style.setProperty("--x", x + "%");
  $(id).style.setProperty("--y", y + "%");
}

// Beleuchteter Teil des Mondes, 0 = Neumond, 0.5 = Vollmond
function mondZeichnen(datum) {
  const tage = datum.getTime() / 86400000 - 10962.76;
  const phase = (((tage % 29.530588) + 29.530588) % 29.530588) / 29.530588;
  const breite = 40 * Math.abs(Math.cos(2 * Math.PI * phase));
  const sichel = phase < 0.25 || phase > 0.75;
  $("mond-licht").setAttribute("d", `M0-40A40 40 0 0 1 0 40A${breite} 40 0 0 ${sichel ? 0 : 1} 0-40z`);
  $("mond-licht").setAttribute("transform", phase > 0.5 ? "scale(-1 1)" : "");
}

function landschaftZeichnen(datum) {
  const min = minuten(datum);
  document.body.dataset.himmel = himmel(min);

  const tag = (min - sonne.auf) / (sonne.unter - sonne.auf);
  platzieren("sonne", 55 + 33 * Math.min(1.05, Math.max(-0.05, tag)), 62 - 14 * Math.sin(Math.PI * Math.min(1.1, Math.max(-0.1, tag))));

  const nachtLaenge = 1440 - (sonne.unter - sonne.auf);
  const nacht = ((min - sonne.unter + 1440) % 1440) / nachtLaenge;
  platzieren("mond", 55 + 33 * Math.min(1, nacht), 52 - 8 * Math.sin(Math.PI * Math.min(1, nacht)));
  mondZeichnen(datum);
}

function abspielen(id, klasse) {
  const element = $(id);
  element.classList.remove(klasse);
  element.getBoundingClientRect(); // Animation neu starten
  element.classList.add(klasse);
}

// Alle 40 bis 100 Sekunden schaut ein UFO oder ein Meteorit vorbei.
let naechsterGast = "ufo";
function gastSchicken() {
  abspielen(naechsterGast, "unterwegs");
  naechsterGast = Math.random() < 0.5 ? "ufo" : "meteorit";
  setTimeout(gastSchicken, (40 + Math.random() * 60) * 1000);
}
function sterneStreuen() {
  const ns = "http://www.w3.org/2000/svg";
  for (let i = 0; i < 130; i++) {
    const stern = document.createElementNS(ns, "circle");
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

function uhrStellen() {
  const jetzt = new Date();
  const min = minuten(jetzt);
  if (min === letzteMinute) return;
  // Die Rakete startet beim Öffnen der Seite und zu jeder Viertelstunde.
  if (letzteMinute === -1 || min % 15 === 0) abspielen("rakete", "startet");
  letzteMinute = min;

  $("gruss").textContent = gruss(jetzt.getHours());
  $("uhr").textContent = jetzt.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  $("datum").textContent = jetzt.toLocaleDateString("de-DE", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
  landschaftZeichnen(jetzt);
}
// ---------- Wetter (Open-Meteo, ohne Anmeldung) ----------
const WETTER = [
  [[0], "klar", "Klar"],
  [[1, 2], "wolkig", "Leicht bewölkt"],
  [[3], "bedeckt", "Bedeckt"],
  [[45, 48], "nebel", "Nebel"],
  [[51, 53, 55, 56, 57], "regen", "Nieselregen"],
  [[61, 63, 65, 66, 67], "regen", "Regen"],
  [[71, 73, 75, 77], "schnee", "Schnee"],
  [[80, 81, 82], "regen", "Regenschauer"],
  [[85, 86], "schnee", "Schneeschauer"],
  [[95, 96, 99], "gewitter", "Gewitter"],
];
async function holen(adresse, parameter) {
  const antwort = await fetch(adresse + "?" + new URLSearchParams(parameter));
  if (!antwort.ok) throw new Error("HTTP " + antwort.status);
  return antwort.json();
}

function ortFormZeigen(sichtbar) {
  $("ort-form").hidden = !sichtbar;
  $("ort-aendern").hidden = sichtbar;
}

async function wetterZeigen() {
  const ort = laden("ort", null);
  if (!ort) {
    $("wetter-meldung").textContent = "Für welchen Ort möchtest du das Wetter sehen?";
    ortFormZeigen(true);
    return;
  }
  try {
    const daten = await holen("https://api.open-meteo.com/v1/forecast", {
      latitude: ort.lat,
      longitude: ort.lon,
      current: "temperature_2m,weather_code",
      daily: "temperature_2m_max,temperature_2m_min,sunrise,sunset",
      timezone: "auto",
      forecast_days: 1,
    });
    const code = daten.current.weather_code;
    const [, art, text] = WETTER.find(([codes]) => codes.includes(code)) ?? [null, "klar", "Wetter"];
    document.body.dataset.wetter = art;
    const zeit = (text) => Number(text.slice(11, 13)) * 60 + Number(text.slice(14, 16));
    const auf = zeit(daten.daily.sunrise[0]);
    const unter = zeit(daten.daily.sunset[0]);
    if (unter > auf) {
      sonne = { auf, unter };
      speichern("sonne", sonne);
      landschaftZeichnen(new Date());
    }
    $("wetter-temp").textContent = Math.round(daten.current.temperature_2m) + " °C";
    $("wetter-text").textContent = `${text} in ${ort.name}`;
    $("wetter-spanne").textContent =
      `Heute ${Math.round(daten.daily.temperature_2m_min[0])} bis ${Math.round(daten.daily.temperature_2m_max[0])} °C`;
    $("wetter-anzeige").hidden = false;
    $("wetter-meldung").textContent = "";
  } catch {
    $("wetter-meldung").textContent = "Das Wetter lässt sich gerade nicht laden. In 15 Minuten kommt der nächste Versuch.";
  }
  ortFormZeigen(false);
}

$("ort-aendern").addEventListener("click", () => {
  ortFormZeigen(true);
  $("ort-feld").focus();
});

$("ort-form").addEventListener("submit", async (ereignis) => {
  ereignis.preventDefault();
  const suche = $("ort-feld").value.trim();
  if (!suche) return;
  $("wetter-meldung").textContent = "Suche den Ort …";
  try {
    const daten = await holen("https://geocoding-api.open-meteo.com/v1/search", {
      name: suche, count: 1, language: "de",
    });
    const treffer = daten.results?.[0];
    if (!treffer) {
      $("wetter-meldung").textContent = `„${suche}“ wurde nicht gefunden. Prüf bitte die Schreibweise.`;
      return;
    }
    speichern("ort", { name: treffer.name, lat: treffer.latitude, lon: treffer.longitude });
    $("ort-feld").value = "";
    await wetterZeigen();
  } catch {
    $("wetter-meldung").textContent = "Die Ortssuche ist gerade nicht erreichbar. Versuch es gleich noch einmal.";
  }
});

// ---------- To-dos ----------
let todos = laden("todos", []);

function todosZeigen() {
  $("todo-liste").replaceChildren(...todos.map((todo) => {
    const zeile = document.createElement("li");
    zeile.classList.toggle("erledigt", todo.fertig);

    const haken = document.createElement("input");
    haken.type = "checkbox";
    haken.checked = todo.fertig;
    haken.addEventListener("change", () => {
      todo.fertig = haken.checked;
      zeile.classList.toggle("erledigt", todo.fertig);
      speichern("todos", todos);
    });

    const text = document.createElement("span");
    text.textContent = todo.text;
    const label = document.createElement("label");
    label.append(haken, text);

    zeile.append(label, entfernenKnopf(`„${todo.text}“ löschen`, () => {
      todos = todos.filter((anderes) => anderes !== todo);
      speichern("todos", todos);
      todosZeigen();
    }));
    return zeile;
  }));
  $("todo-leer").hidden = todos.length > 0;
}

$("todo-form").addEventListener("submit", (ereignis) => {
  ereignis.preventDefault();
  const text = $("todo-feld").value.trim();
  if (!text) return;
  todos.push({ text, fertig: false });
  speichern("todos", todos);
  $("todo-feld").value = "";
  todosZeigen();
});

// ---------- Lieblingsseiten ----------
let links = laden("links", [
  { name: "Claude", adresse: "https://claude.ai/" },
  { name: "GitHub", adresse: "https://github.com/" },
  { name: "Gmail", adresse: "https://mail.google.com/" },
  { name: "YouTube", adresse: "https://www.youtube.com/" },
]);
let bearbeiten = false;

function linksZeigen() {
  $("links-liste").replaceChildren(...links.map((eintrag) => {
    const kachel = document.createElement("li");
    const link = document.createElement("a");
    link.href = eintrag.adresse;
    const planet = document.createElement("span");
    planet.className = "planet";
    link.append(planet, eintrag.name);
    kachel.append(link);
    if (bearbeiten) {
      kachel.append(entfernenKnopf(`${eintrag.name} entfernen`, () => {
        links = links.filter((anderer) => anderer !== eintrag);
        speichern("links", links);
        linksZeigen();
      }));
    }
    return kachel;
  }));
  $("link-form").hidden = !bearbeiten;
  $("links-bearbeiten").textContent = bearbeiten ? "Fertig" : "Ziele ändern";
  $("links-bearbeiten").setAttribute("aria-expanded", String(bearbeiten));
}

// Nur echte Webadressen zulassen, "https://" wird bei Bedarf ergänzt.
function adressePruefen(eingabe) {
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(eingabe) ? eingabe : "https://" + eingabe);
    return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".") ? url.href : null;
  } catch {
    return null;
  }
}

$("links-bearbeiten").addEventListener("click", () => {
  bearbeiten = !bearbeiten;
  $("link-fehler").textContent = "";
  linksZeigen();
});

$("link-form").addEventListener("submit", (ereignis) => {
  ereignis.preventDefault();
  const name = $("link-name").value.trim();
  const adresse = adressePruefen($("link-adresse").value.trim());
  if (!name || !adresse) {
    $("link-fehler").textContent = "Bitte gib einen Namen und eine Adresse wie wikipedia.org ein.";
    return;
  }
  links.push({ name, adresse });
  speichern("links", links);
  ereignis.target.reset();
  $("link-fehler").textContent = "";
  linksZeigen();
});

// ---------- Start ----------
sterneStreuen();
uhrStellen();
setInterval(uhrStellen, 1000);
setTimeout(gastSchicken, 15000);
todosZeigen();
linksZeigen();
wetterZeigen();
setInterval(wetterZeigen, 15 * 60 * 1000);
