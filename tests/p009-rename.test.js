"use strict";
// P-009: atomarer Schreibweg über fs.rename statt fs.moveFile (moveFile erwartet auf Tizen >= 5.0 einen ORDNER als Ziel).
const test = require("node:test");
const assert = require("node:assert");
const speicher = require("../app/js/kern/speicher.js");
const katalog = require("../app/js/kern/katalog.js");
const nutzerdaten = require("../app/js/kern/nutzerdaten.js").nutzerdaten;
const { DATEIEN } = require("../app/js/kern/nutzerdaten.js");
const mockfs = require("./hilfen/mockfs.js");
const P = "wgt-private/katalog/index-v1.json";
const stand = (pfad) => ({ version: 1, platten: { A: { id: "A", art: "filme", ordner: "x", dateien: [{ pfad }] } } });

test("Normales Speichern benutzt rename (nie moveFile), schreibt .neu, sichert das alte Ziel als .alt und räumt auf", async () => {
    const m = mockfs([]);
    let moves = 0; m.fs.moveFile = () => { moves++; };
    const sp = speicher(m.fs);
    await sp.schreibeJson(P, stand("a.mp4"));
    await sp.schreibeJson(P, stand("b.mp4"));
    assert.strictEqual(moves, 0);
    assert.strictEqual(sp.diagnose().moveDefekt, false, "kein Ersatzweg");
    assert.deepStrictEqual(katalog.laden(speicher(m.fs)), stand("b.mp4"));
    const ren = m.log.filter((l) => l.op === "rename").map((l) => l.pfad.split("/").pop() + " -> " + l.ziel.split("/").pop());
    assert.deepStrictEqual(ren, ["index-v1.json.neu -> index-v1.json", "index-v1.json -> index-v1.json.alt", "index-v1.json.neu -> index-v1.json"]);
    assert.deepStrictEqual([...m.dateien.keys()].filter((k) => /\.(neu|alt)$/.test(k)), [], "keine .neu/.alt-Reste");
    for (const l of m.log.filter((l) => l.op === "rename" || l.op === "deleteFile" || l.op === "writeData")) assert.match(l.pfad, /^wgt-private\//);
});

test("Beenden zwischen 'Ziel sichern' und 'umbenennen': Katalog liest den gesicherten Vorgänger .alt bzw. den neueren Stand aus .neu", async () => {
    const m = mockfs([]);
    m.legeDatei(P + ".alt", Buffer.from(JSON.stringify(stand("alt.mp4"))));
    assert.deepStrictEqual(katalog.laden(speicher(m.fs)), stand("alt.mp4"));
    m.legeDatei(P + ".neu", Buffer.from(JSON.stringify(stand("neu.mp4"))));
    assert.deepStrictEqual(katalog.laden(speicher(m.fs)), stand("neu.mp4"), ".neu ist neuer als .alt");
    m.legeDatei(P, Buffer.from(JSON.stringify(stand("haupt.mp4"))));
    assert.deepStrictEqual(katalog.laden(speicher(m.fs)), stand("haupt.mp4"), "gültige Hauptdatei gewinnt");
});

test("Nutzerdaten: fehlt die Hauptdatei und liegt .alt (vorheriger Stand), bleiben Verlauf und Liste erhalten", () => {
    const m = mockfs([]);
    const v = JSON.stringify({ version: 1, gespeichert: 5, eintraege: [{ schluessel: "F|a.mp4", position: 42, dauer: 100, zeit: 5 }] });
    m.legeDatei(DATEIEN.verlauf + ".alt", Buffer.from(v));
    const d = nutzerdaten(speicher(m.fs)).laden();
    assert.strictEqual(d.verlauf.length, 1); assert.strictEqual(d.verlauf[0].position, 42);
});

test("rename schlägt beim Umbenennen der .neu fehl: Ziel wird aus .alt zurückgeholt, dann Ersatzweg; Daten vollständig", async () => {
    const m = mockfs([]);
    const sp = speicher(m.fs);
    await sp.schreibeJson(P, stand("alt.mp4"));
    const echt = m.fs.rename;
    m.fs.rename = (p, n, ok, err) => { if (/\.neu$/.test(p)) return err(new Error("rename kaputt")); return echt.call(m.fs, p, n, ok, err); };
    await sp.schreibeJson(P, stand("neu.mp4"));
    assert.strictEqual(sp.diagnose().moveDefekt, true);
    assert.deepStrictEqual(katalog.laden(speicher(m.fs)), stand("neu.mp4"));
    assert.deepStrictEqual([...m.dateien.keys()].filter((k) => /\.alt$/.test(k)), [], ".alt aufgeräumt");
});

test("rename antwortet nie -> nach der Frist Ersatzweg; das echte Tizen-Verhalten von moveFile (Ziel = Ordner) spielt keine Rolle mehr", async () => {
    const m = mockfs([]);
    m.fs.rename = () => {};
    const sp = speicher(m.fs, { moveMs: 30 });
    await sp.schreibeJson(P, stand("a.mp4"));
    assert.strictEqual(sp.diagnose().moveDefekt, true);
    assert.match(sp.diagnose().moveFehler, /ohne Antwort/);
    assert.deepStrictEqual(katalog.laden(speicher(m.fs)), stand("a.mp4"));
    // moveFile mit Dateinamen als Ziel meldet im Mock den TV-Fehler
    await new Promise((ok) => { let kam = false; m.fs.moveFile("x", P, true, () => {}, (e) => { kam = true; assert.match(e.message, /does not point to directory/); ok(); }); if (!kam) ok(); });
});

test("covr-Cover: werden direkt geschrieben (kein Umbenennen nötig); Nutzerdaten nutzen denselben rename-Weg", async () => {
    const m = mockfs([]);
    const nd = nutzerdaten(speicher(m.fs));
    nd.laden();
    nd.speichereVerlauf([{ schluessel: "F|a.mp4", position: 7, dauer: 100, zeit: 1 }]);
    nd.speichereListe([{ schluessel: "F|a.mp4", art: "film", titel: "A", zeit: 2 }]);
    assert.strictEqual((await nd.fertig()).ok, true);
    nd.speichereVerlauf([{ schluessel: "F|a.mp4", position: 9, dauer: 100, zeit: 3 }]);
    assert.strictEqual((await nd.fertig()).ok, true);
    assert.ok(m.log.some((l) => l.op === "rename"));
    assert.strictEqual(m.log.filter((l) => l.op === "moveFile").length, 0);
    const n = nutzerdaten(speicher(m.fs)).laden();
    assert.strictEqual(n.verlauf[0].position, 9); assert.strictEqual(n.liste[0].titel, "A");
    assert.deepStrictEqual([...m.dateien.keys()].filter((k) => /\.(neu|alt)$/.test(k)), []);
});
