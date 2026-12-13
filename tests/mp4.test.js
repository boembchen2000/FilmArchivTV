"use strict";
const test = require("node:test");
const assert = require("node:assert");
const m = require("../app/js/kern/mp4.js");
const { mp4, leserAus, JPEG } = require("./hilfen/mp4bau.js");

test("Hauptvideospur statt Titelbildspur, DAR wie Testfall Verm\u00e4chtnis (512x212 -> 128:53)", () => {
    const buf = mp4({ spuren: [{ handler: "vide", codec: "jpeg", breite: 160, hoehe: 226 }, { handler: "vide", codec: "avc1", breite: 512, hoehe: 212, dauer: 7166900, ts: 1000 }, { handler: "soun", codec: "mp4a" }],
        titel: "Das Verm\u00e4chtnis des geheimen Buches", cover: JPEG });
    const r = m.analysiere(leserAus(buf));
    assert.strictEqual(r.video.codec, "avc1");
    assert.strictEqual(r.video.dar, "128:53");
    assert.ok(Math.abs(r.video.seitenverhaeltnis - 2.415) < 0.01);
    assert.ok(Math.abs(r.video.dauer - 7166.9) < 0.01);
    assert.strictEqual(r.tags.titel, "Das Verm\u00e4chtnis des geheimen Buches");
    assert.deepStrictEqual(Buffer.from(r.cover.bytes), JPEG);
    assert.strictEqual(r.cover.mime, "image/jpeg");
});

test("pasp (nicht quadratische Bildpunkte) wird beachtet; moov am Anfang", () => {
    const buf = mp4({ spuren: [{ handler: "vide", codec: "avc1", breite: 720, hoehe: 576, pasp: [64, 45] }], moovAmEnde: false });
    const r = m.analysiere(leserAus(buf));
    assert.strictEqual(r.video.par, "64:45");
    assert.strictEqual(r.video.dar, "16:9");
    assert.strictEqual(r.cover, null);
});

test("Datei ohne moov meldet Fehler statt Absturz", () => {
    const r = m.analysiere(leserAus(Buffer.from([0, 0, 0, 16, 102, 116, 121, 112, 0, 0, 0, 0, 0, 0, 0, 0])));
    assert.strictEqual(r.fehler, "kein moov");
});
