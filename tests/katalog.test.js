"use strict";
const test = require("node:test");
const assert = require("node:assert");
const k = require("../app/js/kern/katalog.js");
const w = require("./fixtures/platten-wurzeln.json");

test("Filme: Genres alphabetisch, innerhalb Plattenreihenfolge (nicht alphabetisch)", () => {
    // Plattenreihenfolge simuliert: nach Anlagedatum (so liefert FAT/exFAT neue Einträge typischerweise hinten)
    const liste = w.filmStichprobe.slice().sort((a, b) => a.ctime.localeCompare(b.ctime))
        .map((f, i) => ({ pfad: f.pfad, bytes: 1, geaendert: Date.parse(f.ctime), ordnung: i }));
    const g = k.baueFilme(liste);
    assert.deepStrictEqual(g.map(x => x.genre), ["Abenteuer", "Alte Filme", "NEU", "SciFi"]);
    const ab = g[0].filme.map(f => f.ordnung);
    assert.deepStrictEqual(ab, ab.slice().sort((a, b) => a - b));
    const titel = g[0].filme.map(f => f.titel);
    assert.notDeepStrictEqual(titel, titel.slice().sort((a, b) => a.localeCompare(b, "de")));
    assert.ok(titel.includes("Das Verm\u00e4chtnis des geheimen Buches"));
    const neu = k.zuletztHinzugefuegt(g, 4).map(f => f.titel);
    assert.deepStrictEqual(neu, ["Elyas - Mission ohne Gnade", "Die Unfassbaren 3 - Now You See Me", "Die Pute von Panem The starving games", "Wicked: Teil 2"]);
});

test("Serien: A\u2013Z, Staffel/Folge sortiert, doppelte Folgen bleiben", () => {
    const d = ["Z/Zoo/Staffel 2/Zoo (2 x 2) - Blutregen.mp4", "Z/Zoo/Staffel 1/Zoo (1 x 1) - Der trotzige Blick.mp4",
        "A/Absentia/Absentia S1/Absentia S01E01 Emily.mp4", "NEU/Below/Below S1/Below S01E01.mp4",
        "Z/Zoo/Staffel 2/Zoo (2 x 2) - Blutregen_2.mp4", "V/V Wars/V Wars - Flg. 3 Weil ich.mp4"].map((p, i) => ({ pfad: p, bytes: 1, geaendert: 0, ordnung: i }));
    const s = k.baueSerien(d);
    assert.deepStrictEqual(s.serien.map(x => x.name), ["Absentia", "Below", "Zoo"]);
    const zoo = s.serien[2];
    assert.deepStrictEqual(zoo.staffeln.map(x => x.staffel), [1, 2]);
    assert.strictEqual(zoo.staffeln[1].folgen[0].dateien.length, 2);
    assert.strictEqual(s.nichtZugeordnet.length, 1);
});

test("Wiederverwendung nur bei gleicher Größe und gleichem Datum", () => {
    const alt = { dateien: [{ pfad: "a.mp4", bytes: 5, geaendert: 9, cover: "wgt-private/cover/x.jpg", video: { breite: 1 } }, { pfad: "b.mp4", bytes: 5, geaendert: 9, cover: "c" }] };
    const neu = [{ pfad: "a.mp4", bytes: 5, geaendert: 9 }, { pfad: "b.mp4", bytes: 6, geaendert: 9 }];
    assert.strictEqual(k.wiederverwenden(neu, alt), 1);
    assert.strictEqual(neu[0].cover, "wgt-private/cover/x.jpg");
    assert.strictEqual(neu[1].cover, undefined);
});
