"use strict";
const test = require("node:test");
const assert = require("node:assert");
const s = require("../app/js/kern/serienerkennung.js");
const fixture = require("./fixtures/serien-stichprobe.json");

test("Stichprobe echter Dateinamen der SerienSSD gleich wie Windows-FilmArchiv", () => {
    const abw = [];
    for (const [pfad, serie, staffel, folge, konflikt] of fixture.faelle) {
        const r = s.erkenne(pfad);
        if (r.serie !== serie || r.staffel !== staffel || r.folge !== folge || r.konflikt !== konflikt) abw.push([pfad, r]);
    }
    assert.deepStrictEqual(abw, [], abw.length + " Abweichungen");
    assert.ok(fixture.faelle.length > 400);
});

test("typische Muster", () => {
    const f = (p) => { const r = s.erkenne(p); return [r.serie, r.staffel, r.folge, r.titel]; };
    assert.deepStrictEqual(f("Z/Zoo/Staffel 2/Zoo (2 x 2) - Blutregen.mp4"), ["Zoo", 2, 2, "Blutregen"]);
    assert.deepStrictEqual(f("W/Westworld/Staffel 1/Westworld.S01E06.mp4"), ["Westworld", 1, 6, ""]);
    assert.deepStrictEqual(f("A/American Gods/Staffel 1/American Gods Staffel 1, F. 8  Komm zu Jesus.mp4"), ["American Gods", 1, 8, "Komm zu Jesus"]);
    assert.deepStrictEqual(f("A/Absentia/Absentia S1/Absentia S01E01 Emily.mp4"), ["Absentia", 1, 1, "Emily"]);
    assert.deepStrictEqual(f("R/Resident Alien/Resident Alien S1/Resident Alien-1-9.mp4").slice(0, 3), ["Resident Alien", 1, 9]);
    assert.deepStrictEqual(f("C/Citadel/S2/Citadel _1.mp4").slice(0, 3), ["Citadel", 2, 1]);
    assert.deepStrictEqual(f("K/Kleo/Kleo 1/Kleo S1 F1.mp4").slice(0, 3), ["Kleo", 1, 1]);
    assert.deepStrictEqual(f("H/Haus des Geldes/Teil 5/Haus des Geldes (5 x 1) - Haus des Geldes - Teil 5_ Flg. 1 Das Ende des Weges.mp4").slice(0, 3), ["Haus des Geldes", 5, 1]);
    assert.deepStrictEqual(f("A/Arcadia/Arcadia S01E01 GERMAN WEB 720p AVC x264-iND.mp4"), ["Arcadia", 1, 1, ""]);
    assert.deepStrictEqual(f("T/The Lost Symbol/Dan Brown's The Lost Symbol S1 F1 Staffel 1 \u2022 Wie oben, so unten.mp4").slice(0, 3), ["The Lost Symbol", 1, 1]);
    assert.strictEqual(s.erkenne("C/Continuum/Staffel 1/Continuum Staffel 1, F. 9  Revolution!(1x9.mp4").titel, "Revolution!");
    assert.strictEqual(s.erkenne("S/Sense 8/Sense8 Staffel 1/Sense8 S1E1.mp4").staffel, 1);
});

test("Umlaute bleiben erhalten, unklare Fälle landen mit Grund", () => {
    const r = s.erkenne("T/Tote M\u00e4dchen l\u00fcgen nicht/Staffel 1/Tote M\u00e4dchen l\u00fcgen nicht S01E03 Gr\u00fc\u00dfe.mp4");
    assert.strictEqual(r.serie, "Tote M\u00e4dchen l\u00fcgen nicht"); assert.strictEqual(r.titel, "Gr\u00fc\u00dfe");
    const v = s.erkenne("V/V Wars/V Wars - Flg. 3 Weil ich beim Tod nicht halten konnt.mp4");
    assert.strictEqual(v.staffel, null); assert.match(v.grund, /Staffel/);
    const w = s.erkenne("X/Serie/S1/Serie S01E02 und S01E03.mp4");
    assert.strictEqual(w.konflikt, true);
});
