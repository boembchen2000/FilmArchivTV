"use strict";
const test = require("node:test"), assert = require("node:assert");
const fm = require("../app/js/ui/format.js");
const fokus = require("../app/js/ui/fokus.js");
const modell = require("../app/js/ui/modell.js");

test("format: Dauer, Zeit, Seitenverhältnis, Qualität, Escape", () => {
  assert.strictEqual(fm.dauer(7166.9), "1 Std. 59 Min.");
  assert.strictEqual(fm.zeit(1394), "23:14");
  assert.strictEqual(fm.zeit(7166.9), "1:59:26");
  assert.match(fm.format({ seitenverhaeltnis: 512 / 212 }), /2,4:1/);
  assert.match(fm.format({ seitenverhaeltnis: 16 / 9 }), /16:9/);
  assert.strictEqual(fm.qualitaet({ breite: 3840, hoehe: 2160 }), "4K");
  assert.match(fm.qualitaet({ breite: 512, hoehe: 212 }), /^SD/);
  assert.strictEqual(fm.html('<a href="x">&</a>'), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  assert.strictEqual(fm.farbe("Zoo"), fm.farbe("Zoo"));
});

test("fokus: Zeilenmodus merkt Spalte, Navigation oben", () => {
  const z = fokus.neu(5, 0); z.z = 0; z.s = 0;
  const l = [3, 8, 8];
  fokus.bewege(z, l, "unten", "zeilen"); assert.deepStrictEqual([z.z, z.s], [1, 0]);
  fokus.bewege(z, l, "rechts", "zeilen"); fokus.bewege(z, l, "rechts", "zeilen"); assert.strictEqual(z.s, 2);
  fokus.bewege(z, l, "unten", "zeilen"); fokus.bewege(z, l, "oben", "zeilen"); assert.deepStrictEqual([z.z, z.s], [1, 2]);
  fokus.bewege(z, l, "oben", "zeilen"); fokus.bewege(z, l, "oben", "zeilen"); assert.strictEqual(z.z, -1);
  fokus.bewege(z, l, "rechts", "zeilen"); assert.strictEqual(z.nav, 1);
  for (let i = 0; i < 10; i++) fokus.bewege(z, l, "rechts", "zeilen");
  assert.strictEqual(z.nav, 4);
  assert.strictEqual(fokus.TASTEN[10009], "zurueck"); assert.strictEqual(fokus.TASTEN[13], "ok");
});

test("fokus: Raster behält Spalte und begrenzt am Ende", () => {
  const z = fokus.neu(5, 2); z.z = 0; z.s = 3;
  const l = [4, 4, 2];
  fokus.bewege(z, l, "unten", "raster"); assert.deepStrictEqual([z.z, z.s], [1, 3]);
  fokus.bewege(z, l, "unten", "raster"); assert.deepStrictEqual([z.z, z.s], [2, 1]);
});

const cache = { version: 1, platten: {
  F: { id: "F", art: "filme", dateien: [
    { pfad: "SciFi/Zeta.mp4", ordnung: 0, geaendert: 1, bytes: 1, video: { breite: 1920, hoehe: 1080, seitenverhaeltnis: 1.78 }, dauer: 100 },
    { pfad: "SciFi/Alpha.mp4", ordnung: 1, geaendert: 3, bytes: 1, dauer: 100 },
    { pfad: "Abenteuer/Größenwahn.mp4", ordnung: 2, geaendert: 2, bytes: 1, cover: "wgt-private/cover/1.jpg", dauer: 100 }] },
  S: { id: "S", art: "serien", dateien: [
    { pfad: "Z/Zoo/Staffel 1/Zoo (1 x 2) - B.mp4", ordnung: 0, bytes: 1, dauer: 10 },
    { pfad: "Z/Zoo/Staffel 1/Zoo (1 x 1) - A.mp4", ordnung: 1, bytes: 1, dauer: 10 },
    { pfad: "A/Arcadia/Staffel 1/Arcadia (1 x 1) - X.mp4", ordnung: 2, bytes: 1, dauer: 10 }] } } };

test("modell: Genres alphabetisch, Filme in Plattenreihenfolge, Serien A–Z, Umlaute", () => {
  const m = modell.baue(cache, [], (p) => "file:///" + p);
  assert.deepStrictEqual(m.genres.map((g) => g.genre), ["Abenteuer", "SciFi"]);
  assert.deepStrictEqual(m.genres[1].filme.map((f) => f.titel), ["Zeta", "Alpha"]);
  assert.strictEqual(m.genres[0].filme[0].titel, "Größenwahn");
  assert.strictEqual(m.genres[0].filme[0].bild, "file:///wgt-private/cover/1.jpg");
  assert.deepStrictEqual(m.serien.map((s) => s.name), ["Arcadia", "Zoo"]);
  assert.deepStrictEqual(m.zuletzt.map((f) => f.titel)[0], "Alpha");
  assert.strictEqual(m.anzahlFilme, 3);
});

test("modell: Verlaufseinträge werden über den Schlüssel gefunden", () => {
  const m = modell.baue(cache, [{ schluessel: "S|Z/Zoo/Staffel 1/Zoo (1 x 2) - B.mp4", position: 5, dauer: 10 }]);
  const e = modell.findeEintrag(m, "S|Z/Zoo/Staffel 1/Zoo (1 x 2) - B.mp4");
  assert.strictEqual(e.art, "folge"); assert.strictEqual(e.serie.name, "Zoo"); assert.strictEqual(e.folge.folge, 2);
  assert.strictEqual(modell.findeEintrag(m, "F|SciFi/Alpha.mp4").art, "film");
  assert.strictEqual(modell.findeEintrag(m, "X|fehlt.mp4"), null);
});
