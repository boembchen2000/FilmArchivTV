// Erzeugt tests/ui/testdaten.js aus den Fixtures (echte Pfade, nur gelesen) für die Browser-Vorschau.
"use strict";
const fs = require("fs"), path = require("path");
const w = require("../fixtures/platten-wurzeln.json");
const s = require("../fixtures/serien-stichprobe.json");
const A = "../../coord/verlauf/M2/assets/";
const FB = { "Elyas - Mission ohne Gnade": "f01", "Die Unfassbaren 3 - Now You See Me": "f02", "Wicked_ Teil 2": "f03", "Omniscient Reader_ The Prophecy": "f05",
  "Orpheus in der Unterwelt": "f07", "Das Vermächtnis des geheimen Buches": "f17", "Jumper": "f18", "Bright": "f11", "Valerian - Die Stadt der tausend Planeten": "f19", "Der Medicus": "f20",
  "The First King_ Romulus & Remus": "f21", "Arthur & Merlin": "f22", "Timeline": "f23", "Die Insel der besonderen.Kinder": "f24", "Gaelic King – Die Rückkehr des Keltenkönigs": "f25",
  "Ritter aus Leidenschaft": "f26", "Singularity": "f27" };
const SB = { "Als ich als Vampir aufwachte": "s002", "American Gods": "s003", "Bandidos": "s006", "Bank Hacker": "s007", "Below": "s008", "Blindspot": "s009", "Boo, Bitch S1": "s011" };
const VERM = { codec: "avc1", breite: 512, hoehe: 212, par: "1:1", dar: "128:53", seitenverhaeltnis: 512 / 212 };
const HD = { codec: "avc1", breite: 1280, hoehe: 720, par: "1:1", dar: "16:9", seitenverhaeltnis: 16 / 9 };
const filme = w.filmStichprobe.slice().sort((a, b) => a.ctime.localeCompare(b.ctime)).map((f, i) => {
  const name = f.pfad.split("/").pop().replace(/\.mp4$/i, "");
  const verm = name === "Das Vermächtnis des geheimen Buches";
  return { pfad: f.pfad, bytes: verm ? 371232414 : 1e9 + i * 7e6, geaendert: Date.parse(f.ctime), ordnung: i, cover: FB[name] ? A + FB[name] + ".jpg" : null,
           video: verm ? VERM : HD, dauer: verm ? 7166.9 : 5400 + i * 13 };
});
const zooTitel = { 1: ["Der trotzige Blick", "Aufstand der Katzen", "Fledermäuse über Fukushima", "Das Alphatier", "Die Mutterzelle", "Schlechter Deal", "Winterschlaf", "Das Rattenschiff", "Im Visier der Vögel", "Allianz der Tiere", "Angriff der Leoparden", "Das Heilmittel", "Die letzte Hoffnung"],
  2: ["Der Tag der Bestie", "Blutregen", "Attacke der Ameisen", "Grausames Gas", "Die Tripelhelix", "Sex, Lügen und Quallen", "Das Geister-Gen", "Die Eis-Eidechse", "Das Knochenrätsel", "Hölle in Helsinki", "Gorillas im Fahrstuhl", "Die Säbelzahnkatze", "Clementine"], 3: { 2: "Durchbruch", 3: "Geständnisse" } };
const zooDauer = [2413.6, 2411.8, 2581.5, 2499.0, 2467.4, 2581.4, 2575.9, 2432.5, 2527.0, 2580.4, 2549.1, 2559.7, 2525.5];
const serien = []; let n = 0;
for (const st of [1, 2, 3]) for (const [e, t] of Object.entries(Array.isArray(zooTitel[st]) ? Object.fromEntries(zooTitel[st].map((x, i) => [i + 1, x])) : zooTitel[st])) {
  const bild = ["zoo-1x02", "zoo-2x01", "zoo-2x02", "zoo-2x03", "zoo-2x04", "zoo-2x05", "zoo-3x02"].includes("zoo-" + st + "x0" + e) ? A + "zoo-" + st + "x0" + e + ".jpg" : (st === 1 ? A + "zoo-1x02.jpg" : null);
  serien.push({ pfad: "Z/Zoo/Staffel " + st + "/Zoo (" + st + " x " + e + ") - " + t + ".mp4", bytes: 35e7, geaendert: 0, ordnung: n++, cover: bild, video: HD, dauer: st === 2 ? zooDauer[e - 1] : 2500 });
}
for (const [p] of s.faelle) {
  const show = p.split("/")[1];
  const teile = p.split("/");
  serien.push({ pfad: p, bytes: 4e8, geaendert: 0, ordnung: n++, cover: SB[show] && teile.length > 2 ? A + SB[show] + ".jpg" : null, video: HD, dauer: 2600 });
}
const cache = { version: 1, platten: {
  "filme-test": { id: "filme-test", art: "filme", ordner: w.filme, dateien: filme },
  "serien-test": { id: "serien-test", art: "serien", ordner: w.serien, dateien: serien } } };
const jetzt = Date.parse("2026-12-13T19:50:00+01:00");
const verlauf = [
  { schluessel: "serien-test|Z/Zoo/Staffel 2/Zoo (2 x 2) - Blutregen.mp4", position: 1394, dauer: 2411.8, zeit: jetzt },
  { schluessel: "filme-test|Abenteuer/Das Vermächtnis des geheimen Buches.mp4", position: 1872, dauer: 7166.9, zeit: jetzt - 3600e3 },
  { schluessel: "serien-test|Z/Zoo/Staffel 2/Zoo (2 x 1) - Der Tag der Bestie.mp4", position: 2400, dauer: 2413.6, zeit: jetzt - 7200e3 }];
const liste = [
  { schluessel: "filme-test|Abenteuer/Das Vermächtnis des geheimen Buches.mp4", art: "film", titel: "Das Vermächtnis des geheimen Buches", zeit: jetzt - 1000 },
  { schluessel: "serien-test|Zoo", art: "serie", titel: "Zoo", zeit: jetzt - 2000 },
  { schluessel: "filme-test|NEU/Wicked_ Teil 2.mp4", art: "film", titel: "Wicked: Teil 2", zeit: jetzt - 3000 },
  { schluessel: "filme-test|Abenteuer/Der Medicus.mp4", art: "film", titel: "Der Medicus", zeit: jetzt - 4000 },
  { schluessel: "serien-test|American Gods", art: "serie", titel: "American Gods", zeit: jetzt - 5000 },
  { schluessel: "filme-test|SciFi/Bright.mp4", art: "film", titel: "Bright", zeit: jetzt - 6000 },
  { schluessel: "serien-test|Blindspot", art: "serie", titel: "Blindspot", zeit: jetzt - 7000 }].map((e) => e.art === "serie" ? Object.assign(e, { schluessel: "serie|" + e.schluessel }) : e);
fs.writeFileSync(path.join(__dirname, "testdaten.js"), "/* erzeugt von baue-testdaten.js – echte Pfade (Stichprobe), Bilder aus dem Entwurf M2 */\nwindow.FATV_TESTDATEN = " + JSON.stringify({ cache, verlauf, liste }) + ";\n");
console.log("filme", filme.length, "folgen", serien.length);
