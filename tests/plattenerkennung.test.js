"use strict";
const test = require("node:test");
const assert = require("node:assert");
const p = require("../app/js/kern/plattenerkennung.js");
const w = require("./fixtures/platten-wurzeln.json");

test("echte Wurzelordner: Filmplatte und Serienplatte am Inhalt erkannt", () => {
    assert.strictEqual(p.klassifiziere(w.filme).art, "filme");
    assert.strictEqual(p.klassifiziere(w.serien).art, "serien");
    assert.strictEqual(p.klassifiziere([]).art, "unbekannt");
    assert.strictEqual(p.klassifiziere(["DCIM", "Bilder"]).art, "filme"); // Hinweis: nur Ordner – Inhaltsprüfung (mp4) folgt beim Scan
});

test("gleiches Label sda2 für beide Platten / vertauschte Reihenfolge ändert die Zuordnung nicht", () => {
    const f = { klasse: p.klassifiziere(w.filme) }, s = { klasse: p.klassifiziere(w.serien) };
    const erst = p.zuordnen([Object.assign({ label: "removable_sda2" }, f), Object.assign({ label: "removable_sdb2" }, s)], []);
    const bekannte = erst.map((z, i) => ({ id: z.id, art: z.art, ordner: [f, s][i].klasse.ordner }));
    const spaeter = p.zuordnen([Object.assign({ label: "removable_sda2" }, s), Object.assign({ label: "removable_sdb2" }, f)], bekannte);
    assert.strictEqual(spaeter.find(z => z.art === "filme").id, erst[0].id);
    assert.strictEqual(spaeter.find(z => z.art === "serien").id, erst[1].id);
    assert.ok(spaeter.every(z => !z.neu));
});

test("Platte mit neuem Genre-Ordner wird wiedererkannt", () => {
    const vorher = p.klassifiziere(w.filme);
    const nachher = p.klassifiziere(w.filme.concat(["Western"]));
    const z = p.zuordnen([{ label: "removable_sdc1", klasse: nachher }], [{ id: "filme-" + vorher.fingerabdruck, art: "filme", ordner: vorher.ordner }]);
    assert.strictEqual(z[0].id, "filme-" + vorher.fingerabdruck);
});
