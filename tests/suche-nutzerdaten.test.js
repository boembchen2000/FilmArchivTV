"use strict";
const test = require("node:test"), assert = require("node:assert");
const su = require("../app/js/ui/suche.js");
const modell = require("../app/js/ui/modell.js");
const speicher = require("../app/js/kern/speicher.js");
const { nutzerdaten, DATEIEN } = require("../app/js/kern/nutzerdaten.js");
const mockfs = require("./hilfen/mockfs.js");

const cache = { version: 1, platten: {
  F: { id: "F", art: "filme", dateien: ["Abenteuer/Das Vermächtnis des geheimen Buches.mp4", "Abenteuer/Der Medicus.mp4", "SciFi/Ba'al - Das Vermächtnis des Sturmgottes.mp4",
      "Alte Filme/Heinz Erhardt/Der letzte Fußgänger.mp4", "SciFi/Spider Man.mp4", "NEU/Die Heilquelle.mp4"].map((p, i) => ({ pfad: p, ordnung: i, geaendert: i, bytes: 1 })) },
  S: { id: "S", art: "serien", dateien: ["Z/Zoo/Staffel 1/Zoo (1 x 1) - A.mp4", "B/Bandidos/Staffel 1/Bandidos (1 x 1) - X.mp4", "S/Schöne Bescherung/Staffel 1/Schöne Bescherung (1 x 1) - Y.mp4"]
      .map((p, i) => ({ pfad: p, ordnung: i, bytes: 1 })) } } };
const m = modell.baue(cache, []);
const idx = su.index(m);
const titel = (t) => t.filme.map((f) => f.titel).concat(t.serien.map((s) => s.name));

test("Suche: Normalisierung umlauttolerant", () => {
  assert.strictEqual(su.normalisiere("Das Vermächtnis"), su.normalisiere("das vermaechtnis"));
  assert.strictEqual(su.normalisiere("Fußgänger"), su.normalisiere("FUSSGAENGER"));
  assert.strictEqual(su.normalisiere("Ba'al – Teil 2"), "baal teil 2");
  assert.strictEqual(su.normalisiere("Café"), "cafe");
});

test("Suche: findet Filme und Serien mit ä/ae/a, ß/ss, Groß/klein", () => {
  for (const q of ["vermächtnis", "VERMAECHTNIS", "vermachtnis", "Vermä"]) {
    const t = su.suche(idx, q);
    assert.deepStrictEqual(t.filme.map((f) => f.titel).sort(), ["Ba'al - Das Vermächtnis des Sturmgottes", "Das Vermächtnis des geheimen Buches"], q);
  }
  assert.deepStrictEqual(titel(su.suche(idx, "fussganger")), ["Der letzte Fußgänger"]);
  assert.deepStrictEqual(titel(su.suche(idx, "schoene")), ["Schöne Bescherung"]);
  assert.deepStrictEqual(titel(su.suche(idx, "zoo")), ["Zoo"]);
  assert.deepStrictEqual(titel(su.suche(idx, "spiderman")), ["Spider Man"]);
  assert.deepStrictEqual(titel(su.suche(idx, "buches vermacht")), ["Das Vermächtnis des geheimen Buches"], "Wörter in beliebiger Reihenfolge");
  assert.strictEqual(su.suche(idx, "   ").anzahl, 0);
  assert.strictEqual(su.suche(idx, "xyzzy").anzahl, 0);
});

test("Suche: Titelanfang vor Wortanfang vor Teilwort", () => {
  const t = su.suche(idx, "de");
  assert.strictEqual(t.filme[0].titel, "Der letzte Fußgänger");
  assert.ok(t.filme.findIndex((f) => f.titel === "Der Medicus") < t.filme.findIndex((f) => f.titel.indexOf("Ba'al") === 0));
});

const V = (k, pos, zeit) => ({ schluessel: "F|" + k, position: pos, dauer: 100, zeit });

test("Nutzerdaten: speichern und wieder laden, nur in wgt-private, atomar über .neu", async () => {
  const f = mockfs([]);
  const nd = nutzerdaten(speicher(f.fs), { jetzt: () => 1000 });
  assert.deepStrictEqual(nd.laden(), { verlauf: [], liste: [], meldungen: [] });
  nd.speichereVerlauf([V("a.mp4", 10, 5), V("b.mp4", 20, 9)]);
  await nd.speichereListe([{ schluessel: "serie|S|Zoo", art: "serie", titel: "Zoo", zeit: 3 }]);
  await nd.fertig();
  const neu = nutzerdaten(speicher(f.fs)).laden();
  assert.deepStrictEqual(neu.verlauf.map((e) => e.schluessel), ["F|b.mp4", "F|a.mp4"], "neueste zuerst");
  assert.strictEqual(neu.liste[0].titel, "Zoo");
  const schreib = f.log.filter((l) => l.op === "writeData" || l.op === "moveFile" || l.op === "createDirectory" || (l.op === "openFile" && l.modus !== "r"));
  assert.ok(schreib.length > 0);
  for (const l of schreib) { assert.match(l.pfad, /^wgt-private\//); if (l.ziel) assert.match(l.ziel, /^wgt-private\//); }
  assert.ok(f.log.some((l) => l.op === "moveFile" && l.pfad === DATEIEN.verlauf + ".neu" && l.ziel === DATEIEN.verlauf));
});

test("Nutzerdaten: schnell hintereinander gespeichert – der neueste Stand gewinnt", async () => {
  const f = mockfs([]);
  const nd = nutzerdaten(speicher(f.fs));
  for (let i = 1; i <= 5; i++) nd.speichereVerlauf([V("a.mp4", i * 10, i)]);
  await nd.fertig();
  assert.strictEqual(nutzerdaten(speicher(f.fs)).laden().verlauf[0].position, 50);
});

test("Nutzerdaten: kaputte Datei wird gesichert, App startet mit leerem bzw. wiederhergestelltem Stand", async () => {
  const f = mockfs([]);
  f.legeDatei(DATEIEN.verlauf, Buffer.from("{kaputt"));
  const nd = nutzerdaten(speicher(f.fs), { jetzt: () => 42 });
  const d = nd.laden();
  assert.deepStrictEqual(d.verlauf, []);
  assert.strictEqual(d.meldungen.length, 1);
  await nd.sicherungen();
  assert.ok(f.dateien.has("wgt-private/defekt/verlauf-42.txt"));
  // Hauptdatei kaputt, aber .neu (abgebrochener Austausch) ist gültig
  const g = mockfs([]);
  g.legeDatei(DATEIEN.liste, Buffer.from("\u0000\u0000"));
  g.legeDatei(DATEIEN.liste + ".neu", Buffer.from(JSON.stringify({ version: 1, eintraege: [{ schluessel: "F|x.mp4", art: "film", titel: "X", zeit: 1 }] })));
  assert.strictEqual(nutzerdaten(speicher(g.fs)).laden().liste[0].titel, "X");
});

test("Nutzerdaten: ungültige Einträge und Doppelte werden verworfen, Altformat (Array) wird gelesen", () => {
  const f = mockfs([]);
  f.legeDatei(DATEIEN.verlauf, Buffer.from(JSON.stringify([V("a.mp4", 10, 5), V("a.mp4", 99, 1), { schluessel: "ohne-trenner", position: 1, zeit: 1 },
    { schluessel: "F|n.mp4", position: -5, zeit: 1 }, { schluessel: "F|s.mp4", position: "x", zeit: 1 }, null])));
  const d = nutzerdaten(speicher(f.fs)).laden();
  assert.deepStrictEqual(d.verlauf.map((e) => [e.schluessel, e.position]), [["F|a.mp4", 10]]);
  assert.match(d.meldungen[0], /ungültige/);
});
