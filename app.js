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
function tageszeit(stunde) {
  if (stunde >= 5 && stunde < 9) return ["morgen", "Guten Morgen"];
  if (stunde >= 9 && stunde < 18) return ["tag", "Guten Tag"];
  if (stunde >= 18 && stunde < 22) return ["abend", "Guten Abend"];
  return ["nacht", "Gute Nacht"];
}

function uhrStellen() {
  const jetzt = new Date();
  const [himmel, gruss] = tageszeit(jetzt.getHours());
  document.body.dataset.himmel = himmel;
  $("gruss").textContent = gruss;
  $("uhr").textContent = jetzt.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  $("datum").textContent = jetzt.toLocaleDateString("de-DE", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

// ---------- Wetter (Open-Meteo, ohne Anmeldung) ----------
const WETTER = [
  [[0], "☀️", "Klar"],
  [[1, 2], "🌤️", "Leicht bewölkt"],
  [[3], "☁️", "Bedeckt"],
  [[45, 48], "🌫️", "Nebel"],
  [[51, 53, 55, 56, 57], "🌦️", "Nieselregen"],
  [[61, 63, 65, 66, 67], "🌧️", "Regen"],
  [[71, 73, 75, 77], "🌨️", "Schnee"],
  [[80, 81, 82], "🌦️", "Regenschauer"],
  [[85, 86], "🌨️", "Schneeschauer"],
  [[95, 96, 99], "⛈️", "Gewitter"],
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
      current: "temperature_2m,weather_code,is_day",
      daily: "temperature_2m_max,temperature_2m_min",
      timezone: "auto",
      forecast_days: 1,
    });
    const code = daten.current.weather_code;
    const [, symbol, text] = WETTER.find(([codes]) => codes.includes(code)) ?? [null, "", "Wetter"];
    $("wetter-symbol").textContent = !daten.current.is_day && code <= 2 ? "🌙" : symbol;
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
    link.textContent = eintrag.name;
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
  $("links-bearbeiten").textContent = bearbeiten ? "Fertig" : "Bearbeiten";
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
uhrStellen();
setInterval(uhrStellen, 1000);
todosZeigen();
linksZeigen();
wetterZeigen();
setInterval(wetterZeigen, 15 * 60 * 1000);
