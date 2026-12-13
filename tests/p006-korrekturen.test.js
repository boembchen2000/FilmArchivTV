"use strict";
// Korrekturen zu P-006: Zeitlimit für das Lesen der Vorab-Cover, Zuordnung blockiert die Plattenerkennung nicht, Leerzustand vor der Erkennung,
// abgesicherter zwischenstand-Callback, Maße nur als positive Ganzzahlen 1..10000.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const cv = require("../app/js/kern/covervorab.js");
const speicher = require("../app/js/kern/speicher.js");
const tizenquelle = require("../app/js/kern/tizenquelle.js");
const { einlesen } = require("../app/js/kern/einlesen.js");
const modell = require("../app/js/ui/modell.js");
const mockfs = require("./hilfen/mockfs.js");
const { mp4 } = require("./hilfen/mp4bau.js");

function jpeg(b, h, fuell) {
    const kopf = [0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, b >> 8, b & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
    return Buffer.concat([Buffer.from(kopf), Buffer.alloc(300, fuell || 7), Buffer.from([0xff, 0xd9])]);
}
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
const PAKET = "wgt-package/cover-vorab/";
const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));

function paket(m, eintraege) {
    const json = { version: 2, cover: {}, groesse: {} };
    for (const e of eintraege) {
        const bytes = jpeg(e.b, e.h, e.fuell);
        const art = e.schluessel.split("|")[0];
        const datei = art + "/" + hash(bytes) + ".jpg";
        json.cover[e.schluessel] = datei; json.groesse[datei] = e.masse || [e.b, e.h];
        m.legeDatei(PAKET + datei, bytes);
        e.name = hash(bytes); e.bytesOK = bytes;
    }
    m.legeDatei(PAKET + "zuordnung-kompakt.json", Buffer.from(JSON.stringify(json)));
    return json;
}
function legeFilme(m, namen, embed) {
    for (const o of ["Abenteuer", "Action", "Drama", "Horror"]) m.legeOrdner("removable_sda2/" + o);
    namen.forEach((n) => m.legeDatei("removable_sda2/" + n, mp4({ spuren: [{ handler: "vide", codec: "avc1", breite: 1280, hoehe: 720 }], cover: embed }), 1));
}

// XHR-Ersatz, der nie antwortet (weder onload noch onerror), außer wenn abort() kommt
function haengendesXHR(protokoll) {
    return class {
        open(m, u) { protokoll.urls.push(u); }
        send() { protokoll.gesendet++; }
        abort() { protokoll.abbrueche++; if (this.onabort) this.onabort(); }
    };
}

test("P-006: XHR ohne Antwort läuft ins Zeitlimit (abort + Ablehnung), Datei 5 s / Zuordnung 10 s einstellbar", async () => {
    const p = { urls: [], gesendet: 0, abbrueche: 0 };
    const kaputtFs = { openFile() { throw new Error("NotFound"); } };
    const l = cv.paketleser(kaputtFs, haengendesXHR(p), { dateiMs: 60, zuordnungMs: 120 });
    const t0 = Date.now();
    await assert.rejects(l.lies("filme/" + "a".repeat(64) + ".jpg"), /Zeitüberschreitung|abgebrochen/);
    const t1 = Date.now();
    await assert.rejects(l.lies("zuordnung-kompakt.json"), /Zeitüberschreitung/);
    const t2 = Date.now();
    assert.ok(t1 - t0 < 110, "Datei-Zeitlimit kürzer: " + (t1 - t0));
    assert.ok(t2 - t1 >= 100 && t2 - t1 < 400, "Zuordnungs-Zeitlimit länger: " + (t2 - t1));
    assert.strictEqual(p.abbrueche, 2, "jeder hängende Request wird abgebrochen");
    // Standardwerte
    const src = fs.readFileSync(path.join(__dirname, "..", "app", "js", "kern", "covervorab.js"), "utf8");
    assert.match(src, /ZEIT_DATEI_MS = 5000, ZEIT_ZUORDNUNG_MS = 10000/);
});

test("P-006: ontimeout und onabort des XHR lehnen ab; spätere Ereignisse ändern nichts mehr", async () => {
    const kaputtFs = { openFile() { throw new Error("NotFound"); } };
    let inst = null;
    class X {
        open() {}
        send() { inst = this; }
        abort() { this.abgebrochen = true; }
    }
    const l = cv.paketleser(kaputtFs, X, { dateiMs: 5000 });
    const p1 = l.lies("filme/" + "a".repeat(64) + ".jpg");
    await warte(5);
    assert.strictEqual(inst.timeout, 5000, "XHR.timeout gesetzt");
    inst.ontimeout();
    await assert.rejects(p1, /Zeitüberschreitung/);
    assert.ok(inst.abgebrochen);
    const p2 = l.lies("filme/" + "a".repeat(64) + ".jpg");
    await warte(5);
    inst.onabort();
    await assert.rejects(p2, /abgebrochen/);
    // nach Ablehnung kommt onload: darf nicht mehr wirken
    inst.onload();
});

test("P-006: hängender XHR beim Scan -> eingebettetes covr, Scan endet", async () => {
    const m = mockfs(["removable_sda2"]);
    const embed = jpeg(100, 150, 3);
    const e = [{ schluessel: "filme|Abenteuer/Jumper.mp4", b: 400, h: 600, fuell: 11 }];
    paket(m, e);
    legeFilme(m, ["Abenteuer/Jumper.mp4"], embed);
    // filesystem liefert die Zuordnung, aber nicht die Cover-Datei -> XHR für die Datei, der hängt
    const echt = m.fs.openFile;
    m.fs.openFile = function (p, modus) { if (/cover-vorab\/filme\//.test(p)) throw new Error("nicht lesbar"); return echt.call(m.fs, p, modus); };
    const prot = { urls: [], gesendet: 0, abbrueche: 0 };
    const vorab = await cv.laden(cv.paketleser(m.fs, haengendesXHR(prot), { dateiMs: 50 }));
    assert.ok(vorab);
    const t0 = Date.now();
    const erg = await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab });
    assert.ok(Date.now() - t0 < 3000);
    const d = Object.values(erg.cache.platten)[0].dateien[0];
    assert.ok(m.dateien.get(d.cover).bytes.equals(embed), "covr nach Zeitlimit");
    assert.ok(prot.abbrueche >= 1 && prot.abbrueche <= 2, "abgebrochene XHR: " + prot.abbrueche);   // Cover-Phase und MP4-Phase versuchen es je einmal
});

test("P-006: Zuordnung hängt -> Plattenerkennung läuft trotzdem, Cover-Schritt wartet höchstens das Zeitlimit, dann covr", async () => {
    const m = mockfs(["removable_sda2"]);
    const embed = jpeg(100, 150, 3);
    legeFilme(m, ["Abenteuer/Jumper.mp4"], embed);
    let erkanntUm = null;
    const t0 = Date.now();
    const nie = new Promise(() => {});
    const erg = await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab: nie, vorabZeitlimitMs: 150, zuordnung: () => { erkanntUm = Date.now() - t0; } });
    assert.ok(erkanntUm !== null && erkanntUm < 100, "Erkennung nicht durch die Zuordnung verzögert: " + erkanntUm);
    assert.ok(Date.now() - t0 < 3000, "Einlesen endet trotz hängender Zuordnung");
    const d = Object.values(erg.cache.platten)[0].dateien[0];
    assert.ok(m.dateien.get(d.cover).bytes.equals(embed));
});

test("P-006: Zuordnung kommt rechtzeitig -> Windows-Cover wird verwendet; nach Zeitlimit eintreffende Zuordnung wird ignoriert", async () => {
    const m = mockfs(["removable_sda2"]);
    const embed = jpeg(100, 150, 3);
    const e = [{ schluessel: "filme|Abenteuer/Jumper.mp4", b: 400, h: 600, fuell: 11 }];
    paket(m, e);
    legeFilme(m, ["Abenteuer/Jumper.mp4"], embed);
    const vorab = cv.laden(cv.paketleser(m.fs, null));
    const erg = await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab, vorabZeitlimitMs: 5000 });
    assert.strictEqual(Object.values(erg.cache.platten)[0].dateien[0].cover, "wgt-private/cover/" + e[0].name + ".jpg");

    const m2 = mockfs(["removable_sda2"]);
    paket(m2, [{ schluessel: "filme|Abenteuer/Jumper.mp4", b: 400, h: 600, fuell: 11 }]);
    legeFilme(m2, ["Abenteuer/Jumper.mp4"], embed);
    const spaet = cv.laden(cv.paketleser(m2.fs, null)).then((v) => warte(200).then(() => v));
    const erg2 = await einlesen(tizenquelle(m2.fs), speicher(m2.fs), { vorab: spaet, vorabZeitlimitMs: 30 });
    assert.ok(m2.dateien.get(Object.values(erg2.cache.platten)[0].dateien[0].cover).bytes.equals(embed));
});

test("P-006: Ausnahme im ersten zwischenstand-Callback stört das Einlesen nicht", async () => {
    const m = mockfs(["removable_sda2"]);
    legeFilme(m, ["Abenteuer/Jumper.mp4"], jpeg(100, 150, 3));
    let n = 0;
    const erg = await einlesen(tizenquelle(m.fs), speicher(m.fs), { zwischenspeicher: true, zwischenstand: () => { n++; throw new Error("Anzeige kaputt"); } });
    assert.ok(n >= 2);
    assert.strictEqual(erg.platten.length, 1);
    assert.ok(Object.values(erg.cache.platten)[0].dateien[0].cover);
});

test("P-006: Maße nur als positive Ganzzahlen von 1 bis 10000", () => {
    const a = "filme/" + "a".repeat(64) + ".jpg";
    const faelle = [[[400, 600], true], [[1, 1], true], [[10000, 10000], true], [[400.5, 600], false], [[400, 600.25], false], [[10001, 600], false],
        [[400, 20000], false], [[0, 600], false], [[-400, 600], false], [["400", 600], false], [[null, 600], false], [[NaN, 5], false], [[Infinity, 5], false]];
    for (const [masse, ok] of faelle) {
        const ix = cv.index({ version: 2, cover: { "filme|a.mp4": a }, groesse: { [a]: masse } }, null);
        assert.strictEqual(ix.anzahl, ok ? 1 : 0, JSON.stringify(masse));
    }
    // Bruch darf nicht durch |0 zu einem anderen Wert werden
    const ix = cv.index({ version: 2, cover: { "filme|a.mp4": a }, groesse: { [a]: [0.5, 600] } }, null);
    assert.strictEqual(ix.suche("filme", "a.mp4"), null);
});

function startHtml(zusatz) {
    const ctx = { window: {}, console };
    ctx.window.FATV = {};
    vm.createContext(ctx);
    for (const f of ["ui/format.js", "kern/katalog.js", "kern/serienerkennung.js", "ui/suche.js", "ui/modell.js", "ui/ansichten.js"]) {
        try { vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "app", "js", f), "utf8"), ctx); } catch (e) { /* siehe tv-leerzustand.test.js */ }
    }
    const m = Object.assign(modell.baue({ platten: {} }, []), zusatz);
    return ctx.window.FATV.ansichten.start({ modell: m, meineListe: [], inListe: () => false }).html;
}

test("P-006: Startseite sagt vor der Erkennung 'Platten werden gesucht …', danach 'Platten werden eingelesen …'", () => {
    const vorher = startHtml({ scanLaeuft: true, erkannt: { filme: false, serien: false } });
    assert.match(vorher, /Platten werden gesucht/);
    assert.doesNotMatch(vorher, /eingelesen|wurden erkannt|Keine Platte gefunden/);
    const nachher = startHtml({ scanLaeuft: true, erkannt: { filme: true, serien: false } });
    assert.match(nachher, /Platten werden eingelesen/);
    assert.match(nachher, /wurden erkannt/);
    assert.doesNotMatch(nachher, /gesucht|Keine Platte gefunden/);
    const fertig = startHtml({ scanLaeuft: false, erkannt: { filme: true, serien: false } });
    assert.match(fertig, /keine Titel gefunden/);
    assert.match(startHtml({ scanLaeuft: false, erkannt: { filme: false, serien: false } }), /Keine Platte gefunden/);
});
