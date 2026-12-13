"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const schutz = require("../app/js/kern/pfadschutz.js");
const speicher = require("../app/js/kern/speicher.js");
const tizenquelle = require("../app/js/kern/tizenquelle.js");
const { einlesen } = require("../app/js/kern/einlesen.js");
const mockfs = require("./hilfen/mockfs.js");
const { mp4, JPEG } = require("./hilfen/mp4bau.js");

test("Schreibziele: nur wgt-private", () => {
    for (const ok of ["wgt-private/katalog/index-v1.json", "wgt-private/cover/ab.jpg"]) assert.strictEqual(schutz.pruefeSchreibziel(ok), ok);
    for (const nein of ["removable_sda2/x.mp4", "removable_sda2", "wgt-private", "wgt-private/../removable_sda2/x", "wgt-private//x",
        "wgt-private/./x", "/opt/usr/x", "documents/x", "wgt-package/x", "C:/x", "wgt-private\\x", "", null, "wgt-privat/x", "wgt-private-x/y"]) {
        assert.throws(() => schutz.pruefeSchreibziel(nein), /Schreibschutz/, String(nein));
    }
    assert.throws(() => schutz.pruefeLesemodus("rw"), /Schreibschutz/);
    assert.throws(() => schutz.pruefeLesemodus("w"), /Schreibschutz/);
});

test("Speicher verweigert Schreiben auf USB, bevor das Dateisystem berührt wird", async () => {
    const m = mockfs(["removable_sda2"]);
    const sp = speicher(m.fs);
    await assert.rejects(async () => sp.schreibeBytes("removable_sda2/Abenteuer/x.jpg", new Uint8Array(1)), /Schreibschutz/);
    await assert.rejects(async () => sp.schreibeJson("removable_sda2/index.json", {}), /Schreibschutz/);
    assert.deepStrictEqual(m.log, []);
});

test("Statischer Beleg: Schreib-APIs nur in speicher.js, USB-\u00d6ffnungen nur mit Modus r", () => {
    const dir = path.join(__dirname, "..", "app", "js");
    const dateien = [];
    (function lauf(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? lauf(path.join(d, e.name)) : /\.js$/.test(e.name) && dateien.push(path.join(d, e.name)); })(dir);
    const SCHREIB = /\b(writeData|writeString|writeBlob|createDirectory|moveFile|moveTo|copyFile|copyTo|copyDirectory|deleteFile|deleteDirectory|rename|createFile|openStream)\b/;
    for (const f of dateien) {
        const text = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
        const name = path.basename(f);
        if (name !== "speicher.js") assert.ok(!SCHREIB.test(text), name + " enth\u00e4lt eine Schreib-API");
        for (const m of text.matchAll(/openFile\([^;]*;/g)) {
            if (name === "speicher.js") assert.ok(/pruefeSchreibziel\(|, "r"\)/.test(m[0]), "speicher.js: " + m[0]);
            else assert.ok(m[0].includes('pruefeLesemodus("r")'), name + ": openFile ohne Lesemodus-Pr\u00fcfung: " + m[0]);
        }
    }
    assert.ok(dateien.length >= 10);
});

test("Ende-zu-Ende mit Ersatz-Dateisystem: zwei Platten, alle Schreibzugriffe nur in wgt-private", async () => {
    const m = mockfs(["removable_sda2", "removable_sdb2"]);
    const film = mp4({ spuren: [{ handler: "vide", codec: "jpeg", breite: 160, hoehe: 226 }, { handler: "vide", codec: "avc1", breite: 512, hoehe: 212 }], cover: JPEG });
    const folge = mp4({ spuren: [{ handler: "vide", codec: "avc1", breite: 1280, hoehe: 720 }], cover: Buffer.concat([JPEG, Buffer.from([9])]) });
    m.legeDatei("removable_sda2/Abenteuer/Das Verm\u00e4chtnis des geheimen Buches.mp4", film, 2);
    m.legeDatei("removable_sda2/Abenteuer/Jumper.mp4", film, 3);
    m.legeDatei("removable_sda2/Action/Atlas.mp4", film, 1);
    m.legeDatei("removable_sda2/Drama/Dreizehn.mp4", film, 1);
    for (const l of "ABCDEFGHZ") m.legeOrdner("removable_sdb2/" + l);
    m.legeDatei("removable_sdb2/Z/Zoo/Staffel 2/Zoo (2 x 2) - Blutregen.mp4", folge, 5);
    const e = await einlesen(tizenquelle(m.fs), speicher(m.fs));
    assert.deepStrictEqual(e.platten.map(p => [p.label, p.art, p.anzahl]), [["removable_sda2", "filme", 4], ["removable_sdb2", "serien", 1]]);
    const schreib = m.log.filter(x => x.op !== "listFiles" && x.op !== "resolve" && !(x.op === "openFile" && x.modus === "r"));
    assert.ok(schreib.length > 0);
    for (const x of schreib) { assert.match(x.pfad, /^wgt-private\//, JSON.stringify(x)); if (x.ziel) assert.match(x.ziel, /^wgt-private\//); }
    for (const x of m.log.filter(x => /^removable_/.test(x.pfad))) assert.ok(x.op === "listFiles" || x.modus === "r", JSON.stringify(x));
    const filme = Object.values(e.cache.platten).find(p => p.art === "filme").dateien;
    const v = filme.find(d => /Verm/.test(d.pfad));
    assert.strictEqual(v.video.dar, "128:53");
    assert.match(v.cover, /^wgt-private\/cover\/[0-9a-f]{16}-[0-9a-f]+\.jpg$/);
    assert.ok(m.dateien.has(v.cover));
    assert.strictEqual(filme.filter(d => d.cover === v.cover).length, 4, "gleiches Cover nur einmal gespeichert");
    // zweiter Lauf: alles wiederverwendet, keine USB-Datei erneut ge\u00f6ffnet
    const vorher = m.log.length;
    await einlesen(tizenquelle(m.fs), speicher(m.fs));
    assert.strictEqual(m.log.slice(vorher).filter(x => x.op === "openFile" && /^removable_/.test(x.pfad)).length, 0);
});
