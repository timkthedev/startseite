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

// Neustart einer CSS-Animation, auch von den Szenen benutzt
function abspielen(id, klasse) {
  const element = $(id);
  element.classList.remove(klasse);
  element.getBoundingClientRect();
  element.classList.add(klasse);
}

// ---------- Szene: Cartoon, realistisch oder Pixel-Art (Ordner "stile") ----------
let stil = "cartoon";
let wetterArt = "klar";

function szeneZeichnen(datum) {
  const min = minuten(datum);
  const tagLaenge = sonne.unter - sonne.auf;
  // Mondphase: 0 = Neumond, 0.5 = Vollmond
  const mondtage = (datum.getTime() / 86400000 - 10962.76) % 29.530588;
  const lage = {
    himmel: himmel(min),
    wetter: wetterArt,
    tag: (min - sonne.auf) / tagLaenge, // 0 = Sonnenaufgang, 1 = Sonnenuntergang
    nacht: Math.min(1, ((min - sonne.unter + 1440) % 1440) / (1440 - tagLaenge)),
    phase: mondtage / 29.530588,
  };
  document.body.dataset.himmel = lage.himmel;
  document.body.dataset.wetter = lage.wetter;
  SZENEN[stil].zeichnen(lage);
}

function stilWaehlen(neu) {
  if (!SZENEN[neu]) neu = "cartoon";
  SZENEN[stil].stop();
  document.body.dataset.stil = neu;
  $("stil-meldung").textContent = "";
  if (!SZENEN[neu].start()) {
    neu = "cartoon";
    document.body.dataset.stil = neu;
    SZENEN[neu].start();
    $("stil-meldung").textContent = "Dieser Stil braucht WebGL, das hier nicht verfügbar ist.";
  }
  stil = neu;
  document.querySelectorAll("[data-stil-wahl]").forEach((knopf) => {
    knopf.setAttribute("aria-pressed", String(knopf.dataset.stilWahl === stil));
  });
}

document.querySelectorAll("[data-stil-wahl]").forEach((knopf) => {
  knopf.addEventListener("click", () => {
    stilWaehlen(knopf.dataset.stilWahl);
    speichern("stilwahl", stil);
    szeneZeichnen(new Date());
    SZENEN[stil].rakete();
  });
});

// Alle 40 bis 100 Sekunden schaut ein UFO oder ein Meteorit vorbei.
let naechsterGast = "ufo";
function gastSchicken() {
  SZENEN[stil].gast(naechsterGast);
  naechsterGast = Math.random() < 0.5 ? "ufo" : "meteorit";
  setTimeout(gastSchicken, (40 + Math.random() * 60) * 1000);
}
function uhrStellen() {
  const jetzt = new Date();
  const min = minuten(jetzt);
  if (min === letzteMinute) return;
  // Die Rakete startet beim Öffnen der Seite und zu jeder Viertelstunde.
  if (letzteMinute === -1 || min % 15 === 0) SZENEN[stil].rakete();
  letzteMinute = min;

  $("gruss").textContent = gruss(jetzt.getHours());
  $("uhr").textContent = jetzt.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  $("datum").textContent = jetzt.toLocaleDateString("de-DE", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
  szeneZeichnen(jetzt);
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
    wetterArt = art;
    const zeit = (text) => Number(text.slice(11, 13)) * 60 + Number(text.slice(14, 16));
    const auf = zeit(daten.daily.sunrise[0]);
    const unter = zeit(daten.daily.sunset[0]);
    if (unter > auf) {
      sonne = { auf, unter };
      speichern("sonne", sonne);
    }
    szeneZeichnen(new Date());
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
// index.html?stil=pixel öffnet einen Stil direkt, ohne die gespeicherte Auswahl zu ändern
stilWaehlen(new URLSearchParams(location.search).get("stil") || laden("stilwahl", "pixel"));
uhrStellen();
setInterval(uhrStellen, 1000);
setTimeout(gastSchicken, 15000);
todosZeigen();
linksZeigen();
wetterZeigen();
setInterval(wetterZeigen, 15 * 60 * 1000);
