"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const cv = require("../app/js/kern/covervorab.js");
const schutz = require("../app/js/kern/pfadschutz.js");
const speicher = require("../app/js/kern/speicher.js");
const tizenquelle = require("../app/js/kern/tizenquelle.js");
const { einlesen } = require("../app/js/kern/einlesen.js");
const mockfs = require("./hilfen/mockfs.js");
const { mp4 } = require("./hilfen/mp4bau.js");

function jpeg(b, h, fuell) {
    const kopf = [0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, b >> 8, b & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
    return Buffer.concat([Buffer.from(kopf), Buffer.alloc(300, fuell || 7), Buffer.from([0xff, 0xd9])]);
}
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
const PAKET = "wgt-package/cover-vorab/";

/** Baut eine Mini-Zuordnung (Version 2) und legt die Dateien im Ersatz-Dateisystem unter wgt-package ab. */
function paket(m, eintraege) {
    const json = { version: 2, schluesselschema: "x", cover: {}, groesse: {} };
    for (const e of eintraege) {
        const bytes = e.bytes || jpeg(e.b, e.h, e.fuell);
        const art = e.schluessel.split("|")[0];
        const datei = art + "/" + hash(bytes) + ".jpg";
        json.cover[e.schluessel] = datei; json.groesse[datei] = [e.b, e.h];
        if (!e.fehlt) m.legeDatei(PAKET + datei, e.kaputt ? bytes.subarray(0, 150) : bytes);
        e.name = hash(bytes); e.bytesOK = bytes;
    }
    m.legeDatei(PAKET + "zuordnung-kompakt.json", Buffer.from(JSON.stringify(json)));
    return json;
}
const film = (embed) => mp4({ spuren: [{ handler: "vide", codec: "avc1", breite: 1280, hoehe: 720 }], cover: embed || jpeg(100, 150, 3) });
function legeFilme(m, namen, embed) {
    for (const o of ["Abenteuer", "Action", "Drama", "Horror"]) m.legeOrdner("removable_sda2/" + o); namen.forEach((n) => m.legeDatei("removable_sda2/" + n, film(embed), 1)); }

test("Schl\u00fcsselbildung: NFC, '|' und Ersatztreffer ohne Gro\u00df-/Kleinschreibung", () => {
    const nfd = "Ma\u0308rchen/Hexe.mp4";
    assert.strictEqual(cv.schluessel("filme", nfd), "filme|M\u00e4rchen/Hexe.mp4");
    const j = { version: 2, cover: {}, groesse: {} };
    const a = "filme/" + "a".repeat(64) + ".jpg", b = "serien/" + "b".repeat(64) + ".jpg", c = "serien/" + "c".repeat(64) + ".jpg";
    j.cover["filme|M\u00e4rchen/Hexe.mp4"] = a; j.cover["serien|A/Show/Folge.mp4"] = b; j.cover["serien|X/y.mp4"] = b; j.cover["serien|X/Y.mp4"] = c;
    j.groesse[a] = [400, 600]; j.groesse[b] = [400, 225]; j.groesse[c] = [400, 225];
    const ix = cv.index(j, null);
    assert.strictEqual(ix.suche("filme", nfd).datei, a, "NFD-Pfad vom Dateisystem findet NFC-Schl\u00fcssel");
    assert.strictEqual(ix.suche("filme", "M\u00c4RCHEN/hexe.MP4").datei, a, "ohne Gro\u00df-/Kleinschreibung");
    assert.strictEqual(ix.suche("serien", "a/show/folge.mp4").datei, b);
    assert.strictEqual(ix.suche("serien", "X/y.mp4").datei, b, "exakter Treffer geht vor");
    assert.strictEqual(ix.suche("serien", "x/Y.mp4"), null, "mehrdeutiger Ersatztreffer wird nicht genommen");
    assert.strictEqual(ix.suche("filme", "Serien/A/Show/Folge.mp4"), null);
    assert.strictEqual(ix.suche("filme", "A/Show/Folge.mp4"), null, "Art ist Teil des Schl\u00fcssels");
    assert.deepStrictEqual([ix.suche("filme", nfd).breite, ix.suche("filme", nfd).hoehe], [400, 600]);
    // ung\u00fcltige Eintr\u00e4ge (Dateiname nicht sha256-JPEG, Ma\u00dfe fehlen) werden ignoriert
    const ix2 = cv.index({ version: 2, cover: { "filme|a.mp4": "../x.jpg", "filme|b.mp4": a }, groesse: { [a]: [0, 5] } }, null);
    assert.strictEqual(ix2.anzahl, 0);
});

test("Auswahlregel Filme/Serien", () => {
    const w = cv.waehle;
    // Filme: Windows-Cover Hochformat >= 300 breit gewinnt immer
    assert.strictEqual(w("filme", { breite: 300, hoehe: 450 }, { breite: 1000, hoehe: 1500 }), "vorab");
    assert.strictEqual(w("filme", { breite: 400, hoehe: 600 }, null), "vorab");
    // schmal (160 px): covr, wenn gr\u00f6\u00dfer
    assert.strictEqual(w("filme", { breite: 160, hoehe: 226 }, { breite: 400, hoehe: 600 }), "covr");
    assert.strictEqual(w("filme", { breite: 160, hoehe: 226 }, { breite: 100, hoehe: 150 }), "vorab");
    assert.strictEqual(w("filme", { breite: 160, hoehe: 226 }, null), "vorab");
    assert.strictEqual(w("filme", { breite: 299, hoehe: 400 }, { breite: 299, hoehe: 400 }), "vorab", "gleich gro\u00df -> Windows");
    // Querformat-Windows-Cover: eingebettetes Hochformat gewinnt, auch wenn kleiner
    assert.strictEqual(w("filme", { breite: 400, hoehe: 225 }, { breite: 100, hoehe: 150 }), "covr");
    assert.strictEqual(w("filme", { breite: 400, hoehe: 225 }, { breite: 200, hoehe: 100 }), "vorab", "beide quer, covr kleiner");
    assert.strictEqual(w("filme", { breite: 200, hoehe: 100 }, { breite: 400, hoehe: 225 }), "covr", "beide quer, covr gr\u00f6\u00dfer");
    // Ma\u00dfe des covr unbekannt -> Windows-Cover
    assert.strictEqual(w("filme", { breite: 160, hoehe: 226 }, {}), "vorab");
    // gro\u00dfe Bilder werden vor dem Vergleich auf 480x640 begrenzt
    assert.strictEqual(w("filme", { breite: 240, hoehe: 320 }, { breite: 2000, hoehe: 3000 }), "covr");
    // Serien: Windows-Cover, sonst covr
    assert.strictEqual(w("serien", { breite: 400, hoehe: 225 }, { breite: 1920, hoehe: 1080 }), "vorab");
    assert.strictEqual(w("serien", { breite: 160, hoehe: 90 }, { breite: 100, hoehe: 150 }), "vorab");
    assert.strictEqual(w("serien", null, { breite: 100, hoehe: 150 }), "covr");
    assert.strictEqual(w("filme", null, { breite: 100, hoehe: 150 }), "covr");
});

test("Bildma\u00dfe und JPEG-Pr\u00fcfung", () => {
    assert.deepStrictEqual(cv.bildGroesse(jpeg(320, 480)), { breite: 320, hoehe: 480 });
    assert.strictEqual(cv.bildGroesse(Buffer.from("kein bild kein bild kein bild")), null);
    assert.ok(cv.pruefeJpeg(jpeg(10, 20), { breite: 10, hoehe: 20 }));
    assert.ok(!cv.pruefeJpeg(jpeg(10, 20), { breite: 11, hoehe: 20 }), "falsche Ma\u00dfe");
    assert.ok(!cv.pruefeJpeg(jpeg(10, 20).subarray(0, 150), null), "abgeschnitten");
    assert.ok(!cv.pruefeJpeg(Buffer.alloc(400), null));
    assert.ok(!cv.pruefeJpeg(null, null));
});

test("Paket-Lesepfad: nur cover-vorab, nur Lesen; Schreibziel bleibt gesperrt", () => {
    const ok = PAKET + "filme/" + "a".repeat(64) + ".jpg";
    assert.strictEqual(schutz.pruefePaketLeseziel(ok), ok);
    assert.strictEqual(schutz.pruefePaketLeseziel(PAKET + "zuordnung-kompakt.json"), PAKET + "zuordnung-kompakt.json");
    for (const nein of ["wgt-package/index.html", PAKET + "../index.html", PAKET + "filme/../x.jpg", PAKET + "filme/x.jpg", "removable_sda2/x.jpg", "wgt-private/cover/x.jpg",
        PAKET + "filme/" + "A".repeat(64) + ".jpg", PAKET + "filme/" + "a".repeat(64) + ".jpg.neu", "", null]) assert.throws(() => schutz.pruefePaketLeseziel(nein), /Schreibschutz/, String(nein));
    assert.throws(() => schutz.pruefeSchreibziel(ok), /Schreibschutz/);
    assert.throws(() => speicher(mockfs([]).fs).schreibeBytes(ok, new Uint8Array(1)), /Schreibschutz/);
});

test("Scan mit Vorab-Covern: Windows-Cover wird einmalig nach wgt-private kopiert, MP4-Daten bleiben aus der Datei", async () => {
    const m = mockfs(["removable_sda2"]);
    const embed = jpeg(100, 150, 3);
    const e = [
        { schluessel: "filme|Abenteuer/Jumper.mp4", b: 400, h: 600, fuell: 11 },
        { schluessel: "filme|Abenteuer/Atlas.mp4", b: 400, h: 600, fuell: 11 },          // gleiches Bild wie Jumper -> nur einmal kopiert
    ];
    paket(m, e);
    legeFilme(m, ["Abenteuer/Jumper.mp4", "Abenteuer/Atlas.mp4", "Abenteuer/Ohne Treffer.mp4"], embed);
    const vorab = await cv.laden(cv.paketleser(m.fs, null));
    assert.ok(vorab && vorab.anzahl === 2);
    const erg = await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab });
    const d = Object.values(erg.cache.platten)[0].dateien;
    const j = d.find((x) => /Jumper/.test(x.pfad)), a = d.find((x) => /Atlas/.test(x.pfad)), o = d.find((x) => /Ohne/.test(x.pfad));
    assert.strictEqual(j.cover, "wgt-private/cover/" + e[0].name + ".jpg");
    assert.strictEqual(a.cover, j.cover);
    assert.ok(m.dateien.get(j.cover).bytes.equals(e[0].bytesOK), "Bytes unver\u00e4ndert");
    assert.match(o.cover, /^wgt-private\/cover\/[0-9a-f]{16}-[0-9a-f]+\.jpg$/, "kein Treffer -> eingebettetes covr");
    assert.ok(m.dateien.get(o.cover).bytes.equals(embed));
    for (const x of [j, a, o]) { assert.strictEqual(x.video.breite, 1280); assert.ok(x.audio === undefined || x.audio === null || typeof x.audio === "object"); assert.ok(x.dauer !== undefined); }
    // MP4 wurde f\u00fcr alle drei gelesen
    for (const n of ["Jumper", "Atlas", "Ohne Treffer"]) assert.ok(m.log.some((x) => x.op === "openFile" && x.modus === "r" && x.pfad === "removable_sda2/Abenteuer/" + n + ".mp4"), n);
    // Schreibzugriffe nur in wgt-private; Paketordner nur lesend ge\u00f6ffnet; genau eine Kopie je Bild
    const schreib = m.log.filter((x) => x.op !== "listFiles" && x.op !== "resolve" && !(x.op === "openFile" && x.modus === "r"));
    assert.ok(schreib.length > 0);
    for (const x of schreib) { assert.match(x.pfad, /^wgt-private\//, JSON.stringify(x)); if (x.ziel) assert.match(x.ziel, /^wgt-private\//); }
    for (const x of m.log.filter((x) => /^wgt-package\//.test(x.pfad))) assert.deepStrictEqual([x.op, x.modus], ["openFile", "r"]);
    assert.strictEqual(m.log.filter((x) => x.op === "openFile" && x.pfad === PAKET + e[0].schluessel.replace(/.*\|.*/, "filme/" + e[0].name + ".jpg")).length, 1, "Paketdatei nur einmal gelesen");
    assert.strictEqual([...m.dateien.keys()].filter((k) => k.endsWith(".neu")).length, 0);
});

test("Film-Regel im Scan: schmales Windows-Cover verliert gegen gr\u00f6\u00dferes covr, Serie nimmt immer Windows", async () => {
    const m = mockfs(["removable_sda2", "removable_sdb2"]);
    const gross = jpeg(400, 600, 5);
    const e = [
        { schluessel: "filme|Drama/Schmal.mp4", b: 160, h: 226, fuell: 1 },
        { schluessel: "filme|Drama/Breit.mp4", b: 320, h: 480, fuell: 2 },
        { schluessel: "serien|Z/Zoo/Staffel 2/Zoo (2 x 2) - Blutregen.mp4", b: 400, h: 225, fuell: 3 },
    ];
    paket(m, e);
    legeFilme(m, ["Drama/Schmal.mp4", "Drama/Breit.mp4"], gross);
    for (const l of "ABCDEFGHZ") m.legeOrdner("removable_sdb2/" + l);
    m.legeDatei("removable_sdb2/Z/Zoo/Staffel 2/Zoo (2 x 2) - Blutregen.mp4", mp4({ spuren: [{ handler: "vide", codec: "avc1", breite: 1280, hoehe: 720 }], cover: gross }), 5);
    const vorab = await cv.laden(cv.paketleser(m.fs, null));
    const erg = await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab });
    const alle = [].concat(...Object.values(erg.cache.platten).map((p) => p.dateien));
    const sch = alle.find((x) => /Schmal/.test(x.pfad)), br = alle.find((x) => /Breit/.test(x.pfad)), fo = alle.find((x) => /Zoo/.test(x.pfad));
    assert.ok(m.dateien.get(sch.cover).bytes.equals(gross), "gr\u00f6\u00dferes covr");
    assert.strictEqual(br.cover, "wgt-private/cover/" + e[1].name + ".jpg");
    assert.strictEqual(fo.cover, "wgt-private/cover/" + e[2].name + ".jpg");
});

test("Fehlerf\u00e4lle: beschädigte, fehlende, falsch vermessene Vorab-Datei und fehlende Zuordnung -> covr, Scan l\u00e4uft weiter", async () => {
    const m = mockfs(["removable_sda2"]);
    const embed = jpeg(100, 150, 3);
    const e = [
        { schluessel: "filme|Abenteuer/Kaputt.mp4", b: 400, h: 600, fuell: 21, kaputt: true },
        { schluessel: "filme|Abenteuer/Fehlt.mp4", b: 400, h: 600, fuell: 22, fehlt: true },
        { schluessel: "filme|Abenteuer/Masse.mp4", b: 500, h: 700, bytes: jpeg(400, 600, 23) },    // Zuordnung nennt andere Ma\u00dfe als die Datei
        { schluessel: "filme|Abenteuer/Gut.mp4", b: 400, h: 600, fuell: 24 },
    ];
    paket(m, e);
    legeFilme(m, ["Abenteuer/Kaputt.mp4", "Abenteuer/Fehlt.mp4", "Abenteuer/Masse.mp4", "Abenteuer/Gut.mp4"], embed);
    const vorab = await cv.laden(cv.paketleser(m.fs, null));
    const erg = await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab });
    const d = Object.values(erg.cache.platten)[0].dateien;
    for (const n of ["Kaputt", "Fehlt", "Masse"]) {
        const x = d.find((y) => y.pfad.includes(n));
        assert.ok(!x.fehler, n + ": " + x.fehler);
        assert.ok(m.dateien.get(x.cover).bytes.equals(embed), n + " -> covr");
    }
    assert.strictEqual(d.find((y) => /Gut/.test(y.pfad)).cover, "wgt-private/cover/" + e[3].name + ".jpg");
    assert.ok(![...m.dateien.keys()].some((k) => k === "wgt-private/cover/" + e[0].name + ".jpg"), "kaputte Datei nie kopiert");
    // Zuordnung fehlt / kaputt / Version falsch
    const leer = mockfs([]);
    assert.strictEqual(await cv.laden(cv.paketleser(leer.fs, null)), null);
    leer.legeDatei(PAKET + "zuordnung-kompakt.json", Buffer.from("{kaputt"));
    assert.strictEqual(await cv.laden(cv.paketleser(leer.fs, null)), null);
    leer.legeDatei(PAKET + "zuordnung-kompakt.json", Buffer.from('{"version":1,"cover":{}}'));
    assert.strictEqual(await cv.laden(cv.paketleser(leer.fs, null)), null);
    // einlesen mit abgelehntem bzw. fehlendem vorab -> alles covr
    for (const v of [Promise.reject(new Error("x")), null, undefined]) {
        const m2 = mockfs(["removable_sda2"]); legeFilme(m2, ["Abenteuer/A.mp4"], embed);
        const r = await einlesen(tizenquelle(m2.fs), speicher(m2.fs), { vorab: v });
        assert.match(Object.values(r.cache.platten)[0].dateien[0].cover, /^wgt-private\/cover\/[0-9a-f]{16}-/);
    }
});

test("Lesen: filesystem zuerst, ersatzweise XHR auf relative Paket-URL", async () => {
    const m = mockfs([]);
    paket(m, [{ schluessel: "filme|a.mp4", b: 10, h: 20, fuell: 9 }]);
    const l1 = cv.paketleser(m.fs, null);
    await l1.lies("zuordnung-kompakt.json");
    assert.strictEqual(l1.modus, "filesystem");
    // filesystem unbrauchbar (z. B. wgt-package nicht \u00f6ffenbar) -> XHR
    const urls = [];
    class XHR {
        open(meth, url) { urls.push([meth, url]); this.url = url; }
        send() { setTimeout(() => { this.status = 200; this.response = Buffer.from("{}"); this.response = new Uint8Array([123, 125]).buffer; this.onload(); }, 0); }
    }
    const kaputtFs = { openFile() { throw new Error("NotFound"); } };
    const l2 = cv.paketleser(kaputtFs, XHR);
    const b = await l2.lies("zuordnung-kompakt.json");
    assert.strictEqual(l2.modus, "xhr");
    assert.strictEqual(b.length, 2);
    assert.deepStrictEqual(urls, [["GET", "cover-vorab/zuordnung-kompakt.json"]]);
    await assert.rejects(l2.lies("../index.html"), /Schreibschutz/);
    await assert.rejects(cv.paketleser(kaputtFs, null).lies("zuordnung-kompakt.json"));
});

test("Echte Vorab-Daten im Paket: Zuordnung konsistent, Dateien vorhanden und g\u00fcltig", (t) => {
    const dir = path.join(__dirname, "..", "app", "cover-vorab");
    if (!fs.existsSync(path.join(dir, "zuordnung-kompakt.json"))) return t.skip("keine Vorab-Cover im Arbeitsverzeichnis");
    const j = JSON.parse(fs.readFileSync(path.join(dir, "zuordnung-kompakt.json"), "utf8"));
    assert.strictEqual(j.version, 2);
    const ix = cv.index(j, null);
    assert.strictEqual(ix.anzahl, Object.keys(j.cover).length, "alle Eintr\u00e4ge g\u00fcltig");
    const dateien = new Set(Object.values(j.cover));
    for (const f of dateien) {
        const b = fs.readFileSync(path.join(dir, f));
        assert.match(f, /^(filme|serien)\/[0-9a-f]{64}\.jpg$/);
        const g = { breite: j.groesse[f][0], hoehe: j.groesse[f][1] };
        assert.ok(cv.pruefeJpeg(b, g), f);
        assert.ok(g.breite <= 480 && g.hoehe <= 640);
    }
    for (const sub of ["filme", "serien"]) for (const n of fs.readdirSync(path.join(dir, sub))) assert.ok(dateien.has(sub + "/" + n), "nicht referenziert: " + sub + "/" + n);
    for (const k of Object.keys(j.cover)) { assert.strictEqual(k, k.normalize("NFC")); assert.match(k, /^(filme|serien)\|[^\\]+$/); }
});
