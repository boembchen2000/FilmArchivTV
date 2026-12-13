"use strict";
// Korrekturen nach dem TV-Test von 3b3404d: Ersatzweg für moveFile, Vorab-Cover vor der MP4-Schleife, Zwischensicherung/Zähler,
// Beenden-Dialog (Zurück im nächsten Timer-Durchlauf), Beenden ohne Warten auf das Protokoll.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const cv = require("../app/js/kern/covervorab.js");
const speicher = require("../app/js/kern/speicher.js");
const tizenquelle = require("../app/js/kern/tizenquelle.js");
const katalog = require("../app/js/kern/katalog.js");
const nutzerdaten = require("../app/js/kern/nutzerdaten.js").nutzerdaten;
const { DATEIEN } = require("../app/js/kern/nutzerdaten.js");
const { einlesen } = require("../app/js/kern/einlesen.js");
const mockfs = require("./hilfen/mockfs.js");
const { mp4 } = require("./hilfen/mp4bau.js");
const domHilfe = require("./hilfen/dom.js");
const lies = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));

function jpeg(b, h, fuell) {
    const kopf = [0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, b >> 8, b & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
    return Buffer.concat([Buffer.from(kopf), Buffer.alloc(300, fuell || 7), Buffer.from([0xff, 0xd9])]);
}
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
const PAKET = "wgt-package/cover-vorab/";
const GENRES = ["Abenteuer", "Action", "Drama", "Horror"];

function paket(m, eintraege) {
    const json = { version: 2, cover: {}, groesse: {} };
    for (const e of eintraege) {
        const bytes = jpeg(e.b, e.h, e.fuell);
        const datei = e.schluessel.split("|")[0] + "/" + hash(bytes) + ".jpg";
        json.cover[e.schluessel] = datei; json.groesse[datei] = [e.b, e.h];
        m.legeDatei(PAKET + datei, bytes);
        e.name = hash(bytes); e.bytesOK = bytes;
    }
    m.legeDatei(PAKET + "zuordnung-kompakt.json", Buffer.from(JSON.stringify(json)));
}
function filmplatte(m, namen, embed) {
    for (const o of GENRES) m.legeOrdner("removable_sda2/" + o);
    namen.forEach((n, i) => m.legeDatei("removable_sda2/" + n, mp4({ spuren: [{ handler: "vide", codec: "avc1", breite: 1280, hoehe: 720 }], cover: embed || jpeg(100, 150, 3) }), i + 1));
}
const DATEI_NAMEN = Array.from({ length: 6 }, (_, i) => "Abenteuer/Film " + (i + 1) + ".mp4");

// ---------------------------------------------------------------- speicher: Ersatzweg für moveFile
test("moveFile schlägt fehl -> Index wird per Ersatzweg gespeichert (lesen + direkt schreiben), danach kein moveFile mehr", async () => {
    const m = mockfs([]);
    let versuche = 0;
    m.fs.rename = (a, n, ok, err) => { versuche++; err(new Error("rename nicht unterstützt")); };
    const sp = speicher(m.fs);
    await sp.schreibeJson("wgt-private/katalog/index-v1.json", { a: 1 });
    assert.deepStrictEqual(JSON.parse(m.dateien.get("wgt-private/katalog/index-v1.json").bytes.toString()), { a: 1 });
    assert.strictEqual(sp.diagnose().moveDefekt, true);
    assert.match(sp.diagnose().moveFehler, /nicht unterstützt/);
    await sp.schreibeJson("wgt-private/katalog/index-v1.json", { a: 2 });
    assert.strictEqual(versuche, 1, "nach dem ersten Fehler wird moveFile nicht mehr versucht");
    assert.strictEqual(JSON.parse(m.dateien.get("wgt-private/katalog/index-v1.json").bytes.toString()).a, 2);
    // alle Schreibzugriffe nur in wgt-private
    for (const x of m.log.filter((x) => x.op === "writeData" || x.op === "moveFile")) assert.match(x.pfad, /^wgt-private\//);
});

test("moveFile antwortet nie -> nach der Frist Ersatzweg; antwortet es spät, geschieht nichts mehr", async () => {
    const m = mockfs([]);
    let spaet = null;
    m.fs.rename = (a, n, ok) => { spaet = ok; };
    const sp = speicher(m.fs, { moveMs: 40 });
    const t0 = Date.now();
    await sp.schreibeJson("wgt-private/x.json", { z: 5 });
    assert.ok(Date.now() - t0 < 1000);
    assert.strictEqual(JSON.parse(m.dateien.get("wgt-private/x.json").bytes.toString()).z, 5);
    spaet();   // späte Antwort: darf nichts ändern
    assert.strictEqual(JSON.parse(m.dateien.get("wgt-private/x.json").bytes.toString()).z, 5);
});

test("Katalog: ist die Hauptdatei beschädigt (Beenden mitten im Schreiben), gilt die vollständige .neu", () => {
    const m = mockfs([]);
    const sp = speicher(m.fs);
    const stand = { version: 1, platten: { F: { id: "F", art: "filme", dateien: [{ pfad: "A/x.mp4" }] } } };
    m.legeDatei(katalog.CACHE_PFAD, Buffer.from('{"version":1,"platten":{"F":{"id":"F","da'));
    m.legeDatei(katalog.CACHE_PFAD + ".neu", Buffer.from(JSON.stringify(stand)));
    assert.deepStrictEqual(katalog.laden(sp), stand);
    const m2 = mockfs([]); m2.legeDatei(katalog.CACHE_PFAD, Buffer.from("{kaputt"));
    assert.strictEqual(katalog.laden(speicher(m2.fs)), null);
    const m3 = mockfs([]); m3.legeDatei(katalog.CACHE_PFAD, Buffer.from(JSON.stringify(stand)));
    assert.deepStrictEqual(katalog.laden(speicher(m3.fs)), stand);
});

// ---------------------------------------------------------------- Einlesen
test("Zwischenstand kommt im Speicher an, auch wenn das Schreiben des Index scheitert; Warnung steht in der Anzeige", async () => {
    const m = mockfs(["removable_sda2"]);
    filmplatte(m, DATEI_NAMEN);
    const echt = m.fs.openFile;
    m.fs.openFile = (p, modus) => { if (modus === "w" && /katalog/.test(p)) throw new Error("kein Zugriff"); return echt.call(m.fs, p, modus); };
    const staende = [], texte = [];
    const erg = await einlesen(tizenquelle(m.fs), speicher(m.fs), { zwischenspeicher: true, fortschritt: (t) => texte.push(t),
        zwischenstand: (c, art) => staende.push({ art, platten: Object.keys(c.platten).length, dateien: Object.values(c.platten)[0].dateien.length }) });
    assert.ok(staende.length >= 2);
    assert.deepStrictEqual(staende[0], { art: "sichtbar", platten: 1, dateien: 6 }, "Titel sind schon vor dem Cover-Schritt im Stand");
    assert.ok(texte.some((t) => /Index nicht gespeichert: kein Zugriff/.test(t)), texte.join(" | "));
    assert.ok(Object.values(erg.cache.platten)[0].dateien.length === 6);
});

test("Vorab-Cover vor der MP4-Schleife: Verweise sofort da (ohne Lesen/Kopieren), Videodaten folgen; Zähler aus Index", async () => {
    const m = mockfs(["removable_sda2"]);
    const embed = jpeg(100, 150, 3);
    const e = DATEI_NAMEN.map((n, i) => ({ schluessel: "filme|" + n, b: 400, h: 600, fuell: 20 + i }));
    paket(m, e);
    filmplatte(m, DATEI_NAMEN, embed);
    const vorab = await cv.laden(cv.paketleser(m.fs, null));
    const texte = [], momente = [];
    let mp4Geoeffnet = 0;
    const echt = m.fs.openFile;
    m.fs.openFile = (p, modus) => { if (/^removable_/.test(p)) mp4Geoeffnet++; return echt.call(m.fs, p, modus); };
    const erg = await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab, zwischenspeicher: true, fortschritt: (t) => texte.push(t),
        zwischenstand: (c, art) => { const d = Object.values(c.platten)[0].dateien; momente.push({ art, bild: d.filter((x) => x.vorab || x.cover).length, video: d.filter((x) => x.video !== undefined).length, mp4: mp4Geoeffnet }); } });
    const nachPhaseA = momente.find((x) => x.bild === 6);
    assert.ok(nachPhaseA, JSON.stringify(momente));
    assert.strictEqual(nachPhaseA.mp4, 0, "Windows-Cover sind da, bevor eine MP4 gelesen wurde");
    assert.strictEqual(nachPhaseA.video, 0);
    const d = Object.values(erg.cache.platten)[0].dateien;
    assert.ok(d.every((x) => x.video !== undefined), "MP4 wurden trotzdem alle gelesen");
    assert.strictEqual(mp4Geoeffnet, 6);
    d.forEach((x, i) => { assert.strictEqual(x.vorab, "filme/" + e[i].name + ".jpg"); assert.ok(!x.cover); });
    assert.deepStrictEqual([...m.dateien.keys()].filter((k) => /^wgt-private\/cover\//.test(k)), [], "keine Kopien der Windows-Cover");
    assert.strictEqual(m.log.filter((x) => /^wgt-package\/.*\.jpg$/.test(x.pfad)).length, 0, "Bilder des Pakets werden nicht gelesen");
    assert.ok(texte.some((t) => /^Titelbilder 6 \/ 6 · Videodaten 0 \/ 6 · Windows-Cover 6 \(Paket\)/.test(t)), texte.join(" | "));
    assert.match(texte[texte.length - 1], /Videodaten 6 \/ 6/);
    // gespeicherter Index enthält die Verweise
    assert.strictEqual(Object.values(katalog.laden(speicher(m.fs)).platten)[0].dateien[0].vorab, "filme/" + e[0].name + ".jpg");
});

test("Beenden mitten in der MP4-Schleife: Zwischensicherung bewahrt Fortschritt; beim nächsten Start beginnen die Zähler nicht bei 0", async () => {
    const m = mockfs(["removable_sda2"]);
    const embed = jpeg(100, 150, 3);
    const e = DATEI_NAMEN.map((n, i) => ({ schluessel: "filme|" + n, b: 400, h: 600, fuell: 40 + i }));
    paket(m, e);
    filmplatte(m, DATEI_NAMEN, embed);
    const vorab = await cv.laden(cv.paketleser(m.fs, null));
    let gelesen = 0; const echt = m.fs.openFile;
    m.fs.openFile = (p, modus) => { if (/^removable_/.test(p) && modus === "r") gelesen++; return echt.call(m.fs, p, modus); };
    let aus = false;
    await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab, zwischenspeicher: true, sicherungAlle: 2, sicherungMs: 0, abbruch: () => { if (gelesen >= 3) aus = true; return aus; } });
    const d1 = Object.values(katalog.laden(speicher(m.fs)).platten)[0].dateien;
    assert.ok(d1.filter((x) => x.video !== undefined).length >= 2, "gelesene Dateien stehen im Index: " + d1.filter((x) => x.video !== undefined).length);
    assert.strictEqual(d1.filter((x) => x.vorab).length, 6, "alle Windows-Cover stehen im Index");
    const texte = []; gelesen = 0;
    await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab: cv.laden(cv.paketleser(m.fs, null)), fortschritt: (t) => texte.push(t) });
    assert.ok(gelesen <= 6 - d1.filter((x) => x.video !== undefined).length, "gelesen nach Neustart: " + gelesen);
    assert.match(texte.find((t) => /^Titelbilder/.test(t)), /^Titelbilder 6 \/ 6 · Videodaten [2-5] \/ 6/);
});

test("moveFile unbrauchbar: Einlesen speichert trotzdem den Index; Anzeige nennt Ersatzweg und Fehlertext", async () => {
    const m = mockfs(["removable_sda2"]);
    const e = DATEI_NAMEN.map((n, i) => ({ schluessel: "filme|" + n, b: 400, h: 600, fuell: 60 + i }));
    paket(m, e); filmplatte(m, DATEI_NAMEN);
    m.fs.rename = (a, n, ok, err) => err(new Error("InvalidValuesError"));
    const texte = [];
    const vorab = await cv.laden(cv.paketleser(m.fs, null));
    const erg = await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab, zwischenspeicher: true, fortschritt: (t) => texte.push(t) });
    const d = Object.values(katalog.laden(speicher(m.fs)).platten)[0].dateien;
    assert.strictEqual(d.length, 6);
    d.forEach((x, i) => assert.strictEqual(x.vorab, "filme/" + e[i].name + ".jpg"));
    assert.ok(texte.some((t) => /Speichern per Ersatzweg \(InvalidValuesError\)/.test(t)), texte.join(" | "));
    assert.ok(erg.platten[0].anzahl === 6);
    assert.deepStrictEqual([...m.dateien.keys()].filter((k) => /\.neu$/.test(k) && !/index/.test(k)), []);
});

test("Ersatzweg: scheitert das Schreiben ins Ziel (halbe Datei), bleibt die vollständige .neu und der Katalog liest sie; Prüflesen erkennt Abweichungen", async () => {
    const m = mockfs([]);
    const sp = speicher(m.fs);
    m.fs.rename = (a, n, ok, err) => err(new Error("nope"));
    const alt = { version: 1, platten: { A: { id: "A", art: "filme", ordner: "x", dateien: [{ pfad: "alt.mp4" }] } } };
    await sp.schreibeJson(katalog.CACHE_PFAD, alt);
    const neu = { version: 1, platten: { A: { id: "A", art: "filme", ordner: "x", dateien: [{ pfad: "neu.mp4" }, { pfad: "neu2.mp4" }] } } };
    // Ziel wird nur zur Hälfte geschrieben und dann bricht der Schreibvorgang ab
    const echt = m.fs.openFile;
    m.fs.openFile = (p, modus) => {
        const h = echt.call(m.fs, p, modus);
        if (modus === "w" && p === katalog.CACHE_PFAD) { const wd = h.writeData.bind(h); h.writeData = (b) => { wd(b.slice(0, Math.floor(b.length / 2))); throw new Error("Strom weg"); }; }
        return h;
    };
    await assert.rejects(sp.schreibeJson(katalog.CACHE_PFAD, neu), /Strom weg/);
    assert.ok(m.dateien.has(katalog.CACHE_PFAD + ".neu"), "vollständige .neu bleibt erhalten");
    assert.deepStrictEqual(katalog.laden(speicher(m.fs)), neu, "Hauptdatei halb -> .neu gilt");
    // stilles Verkürzen wird erkannt (Prüflesen)
    const m2 = mockfs([]); m2.fs.rename = (a, n, ok, err) => err(new Error("nope"));
    const e2 = m2.fs.openFile;
    m2.fs.openFile = (p, modus) => { const h = e2.call(m2.fs, p, modus); if (modus === "w" && p === "wgt-private/x.json") { const wd = h.writeData.bind(h); h.writeData = (b) => wd(b.slice(0, b.length - 3)); } return h; };
    await assert.rejects(speicher(m2.fs).schreibeJson("wgt-private/x.json", { a: "langer Text" }), /Prüflesen/);
});

test("Vorab-Lesen: kaputte Wege werden nach drei Fehlern nicht mehr versucht; resolve-Weg über toURI; alles gesperrt -> sofort abgelehnt", async () => {
    const urls = [];
    class XHR { open(m, u) { this.u = u; urls.push(u); } send() { setTimeout(() => { if (/^file:\/\/\/opt\/usr\/home\/owner\/apps_rw\/X\/res\/wgt\/cover-vorab\//.test(this.u)) { this.status = 0; this.response = new Uint8Array([1, 2, 3]).buffer; this.onload(); } else this.onerror(); }, 0); } abort() {} }
    const fsEcht = {
        openFile() { throw new Error("NotFound"); },
        resolve(p, ok, err, modus) { assert.strictEqual(modus, "r"); ok({ toURI: () => "file:///opt/usr/home/owner/apps_rw/X/res/wgt/" + p.replace("wgt-package/", "") }); }
    };
    const l = cv.paketleser(fsEcht, XHR, { dateiMs: 100 });
    const b = await l.lies("zuordnung-kompakt.json");
    assert.deepStrictEqual([...b], [1, 2, 3]);
    assert.strictEqual(l.modus, "resolve");
    assert.deepStrictEqual(urls, ["cover-vorab/zuordnung-kompakt.json", "file:///opt/usr/home/owner/apps_rw/X/res/wgt/cover-vorab/zuordnung-kompakt.json"]);
    // nur Wege, die nie funktioniert haben, werden gesperrt: nach 3 Fehlschlägen ist alles gesperrt
    const nichts = cv.paketleser({ openFile() { throw new Error("nein"); } }, null, { dateiMs: 30 });
    for (let i = 0; i < 3; i++) await assert.rejects(nichts.lies("filme/" + "a".repeat(64) + ".jpg"));
    const t0 = Date.now();
    await assert.rejects(nichts.lies("filme/" + "a".repeat(64) + ".jpg"), /nicht möglich/);
    assert.ok(Date.now() - t0 < 20);
    assert.match(nichts.fehler, /filesystem: nein/);
    // resolve liefert eine fremde URI -> abgelehnt
    const fremd = cv.paketleser({ openFile() { throw new Error("x"); }, resolve(p, ok) { ok({ toURI: () => "http://evil.example/cover-vorab/zuordnung-kompakt.json" }); } }, XHR, { dateiMs: 30 });
    await assert.rejects(fremd.lies("zuordnung-kompakt.json"), /unerwartete URI/);
});

// ---------------------------------------------------------------- Verlauf/Liste überleben ein Beenden direkt nach dem Speichern
test("Verlauf und Liste sind nach nd.fertig() gespeichert (auch mit unbrauchbarem moveFile) und beim nächsten Start vorhanden", async () => {
    for (const moveKaputt of [false, true]) {
        const m = mockfs([]);
        if (moveKaputt) m.fs.rename = (a, n, ok, err) => err(new Error("nope"));
        const nd = nutzerdaten(speicher(m.fs));
        nd.laden();
        nd.speichereVerlauf([{ schluessel: "F|Abenteuer/x.mp4", position: 321, dauer: 5000, zeit: 10 }]);
        nd.speichereListe([{ schluessel: "F|Abenteuer/x.mp4", art: "film", titel: "X", zeit: 11 }]);
        const r = await nd.fertig();       // genau das wartet beenden() ab, bevor exit() kommt
        assert.strictEqual(r.ok, true, "moveKaputt=" + moveKaputt);
        const neu = nutzerdaten(speicher(m.fs)).laden();
        assert.strictEqual(neu.verlauf[0].position, 321);
        assert.strictEqual(neu.liste[0].titel, "X");
    }
});

// ---------------------------------------------------------------- start.js: Beenden
function startUmgebung(opts) {
    opts = opts || {};
    const uhren = []; let zeit = 0, beendet = 0, geschrieben = 0;
    const ctx = {
        console: { log() {} }, Date, Promise, JSON,
        setTimeout: (f, ms) => { uhren.push({ f, bis: zeit + ms }); return uhren.length; },
        document: { getElementById: () => ({ textContent: "" }) },
        tizen: { application: { getCurrentApplication: () => ({ exit: () => { beendet++; } }) }, filesystem: { toURI: (p) => "file:///opt/" + p } }
    };
    ctx.window = ctx;
    let fertigAusloesen; const fertigPromise = new Promise((ok) => { fertigAusloesen = ok; });
    const nd = { laden: () => ({ verlauf: [], liste: [], meldungen: [] }), speichereVerlauf() {}, speichereListe() {}, sicherungen: () => Promise.resolve([]), fertig: () => opts.haengt ? new Promise(() => {}) : fertigPromise };
    ctx.__fertig = (r) => fertigAusloesen(r || { ok: true, meldungen: [] });
    ctx.FATV = {
        speicher: () => ({ schreibeText: () => { geschrieben++; return new Promise(() => {}); } }),   // das Protokoll-Schreiben hängt für immer
        tizenquelle: () => ({}), nutzerdaten: { nutzerdaten: () => nd }, katalog: { laden: () => ({}) }, modell: { baue: () => ({}) },
        einlesen: { einlesen: () => new Promise(() => {}) }, covervorab: { laden: () => Promise.resolve(null), paketleser: () => ({}) },
        bilder: {}, oberflaeche: (w, m, opt) => { const o = { einlesestatus() {}, meldung() {}, neuesModell() {}, modell: { verlauf: [] }, beenden: opt.beenden }; ctx.__ui = o; return o; }
    };
    vm.createContext(ctx);
    vm.runInContext(lies("app/js/start.js"), ctx);
    const lauf = async (bis) => { for (;;) { await Promise.resolve(); await Promise.resolve(); const n = uhren.filter((u) => u.f && u.bis <= bis).sort((a, b) => a.bis - b.bis)[0]; if (!n) break; zeit = Math.max(zeit, n.bis); const f = n.f; n.f = null; f(); } zeit = bis; for (let i = 0; i < 6; i++) await Promise.resolve(); };
    return { ctx, lauf, exits: () => beendet, protokolle: () => geschrieben };
}

test("Beenden: exit() genau einmal direkt nach nd.fertig(), ohne auf das Protokoll zu warten", async () => {
    const u = startUmgebung();
    u.ctx.__ui.beenden();
    await u.lauf(10);
    assert.strictEqual(u.exits(), 0, "vor nd.fertig() nicht beenden");
    u.ctx.__fertig();
    await u.lauf(10);
    assert.strictEqual(u.exits(), 1, "sofort nach nd.fertig(), obwohl das Protokoll-Schreiben nie fertig wird");
    assert.strictEqual(u.protokolle(), 1, "Protokoll nur angestoßen, einmal");
    await u.lauf(5000);                    // Notbremse feuert danach nicht mehr
    assert.strictEqual(u.exits(), 1);
    assert.strictEqual(u.protokolle(), 1);
});

test("Beenden: hängt nd.fertig(), beendet die Notbremse nach 3 s – genau einmal; zweites beenden() ändert nichts", async () => {
    const u = startUmgebung({ haengt: true });
    u.ctx.__ui.beenden();
    await u.lauf(2900);
    assert.strictEqual(u.exits(), 0);
    await u.lauf(3000);
    assert.strictEqual(u.exits(), 1);
    u.ctx.__ui.beenden(); await u.lauf(7000);
    assert.ok(u.exits() >= 1 && u.exits() <= 2);
    const s = lies("app/js/start.js");
    assert.match(s, /protokollGestartet/);
    assert.doesNotMatch(s, /protokollPromise/);
});

// ---------------------------------------------------------------- app.js: Zurück
function appUmgebung(extra) {
    const env = domHilfe.umgebung();
    const ctx = { console, Date, Promise, JSON, document: env.document, setTimeout: env.timer.setTimeout, setInterval: env.timer.setInterval, clearTimeout: env.timer.clearTimeout, FATV_ENV: env };
    ctx.window = ctx; ctx.FATV = {};
    vm.createContext(ctx);
    const lade = (f) => vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx, { filename: f });
    lade("tests/ui/testdaten.js");
    for (const f of ["kern/serienerkennung.js", "kern/katalog.js", "ui/format.js", "ui/fokus.js", "ui/auffrischen.js", "ui/modell.js", "ui/suche.js", "ui/ansichten.js",
        "player/spulen.js", "player/letterbox.js", "player/formate.js", "player/steuerung.js", "player/playeransicht.js", "ui/app.js"]) lade("app/js/" + f);
    let beendet = 0;
    const m = ctx.FATV.modell.baue(ctx.FATV_TESTDATEN.cache, ctx.FATV_TESTDATEN.verlauf);
    const ui = ctx.FATV.oberflaeche(env.wurzel, m, Object.assign({ liste: [], beenden: () => { beendet++; } }, extra || {}));
    return { ui, env, ctx, beendet: () => beendet, dialog: () => env.reg.ids.dialog || null };
}

test("Zurück auf der Startseite: Dialog erscheint im nächsten Timer-Durchlauf, Fokus auf 'Abbrechen'; OK schließt ohne Beenden", () => {
    const a = appUmgebung();
    assert.strictEqual(a.ui.taste("zurueck", "down"), true, "Taste wird sofort quittiert");
    assert.strictEqual(a.dialog(), null, "noch kein Dialog vor dem Timer");
    assert.strictEqual(a.env.timer.anzahl(), 1);
    a.ui.taste("zurueck", "down");         // zweites Zurück vor dem Timer: kein zweiter Dialog
    assert.strictEqual(a.env.timer.anzahl(), 1);
    a.env.timer.lauf();
    const d = a.dialog();
    assert.ok(d, "Dialog da");
    assert.match(d.innerHTML, /FilmArchiv TV beenden\?/);
    assert.match(d.innerHTML, /<div class="btn f" data-d="0">Abbrechen<\/div><div class="btn" data-d="1">Beenden<\/div>/, "Fokus (Klasse f) auf Abbrechen");
    a.ui.taste("ok", "down");
    assert.strictEqual(a.dialog(), null);
    assert.strictEqual(a.beendet(), 0, "Abbrechen beendet nicht");
    // erneut: rechts + OK -> Beenden genau einmal
    a.ui.taste("zurueck", "down"); a.env.timer.lauf();
    assert.ok(a.dialog());
    a.ui.taste("rechts", "down"); a.ui.taste("ok", "down");
    assert.strictEqual(a.beendet(), 1);
    assert.strictEqual(a.dialog(), null);
});

test("Zurück auf Unterseiten geht sofort zurück (kein Timer, kein Dialog); von einer Wurzelansicht zur Startseite", () => {
    const a = appUmgebung();
    const start = a.env.wurzel.innerHTML;
    a.ui.wurzelAnsicht("filme");
    const filme = a.env.wurzel.innerHTML;
    assert.notStrictEqual(filme, start);
    const film = a.ui.modell.genres[0].filme[0];
    a.ui.oeffne("filmdetails", { film });
    assert.notStrictEqual(a.env.wurzel.innerHTML, filme);
    assert.strictEqual(a.ui.taste("zurueck", "down"), true);
    assert.strictEqual(a.env.timer.anzahl(), 0, "kein Timer auf Unterseiten");
    assert.strictEqual(a.env.wurzel.innerHTML, filme, "zurück zur Filmübersicht");
    a.ui.taste("zurueck", "down");
    assert.strictEqual(a.env.wurzel.innerHTML, start, "Wurzelansicht -> Startseite");
    assert.strictEqual(a.env.timer.anzahl(), 0);
    assert.strictEqual(a.dialog(), null);
});

// ---------------------------------------------------------------- CSS und Quelltext
test("Fokusfarben: Navigation bernstein/dunkel und Dialog-Knopf dunkel auf weiß, Textfarbe zusätzlich über text-fill", () => {
    const css = lies("app/css/app.css");
    assert.match(css, /\.nav span\.fn,\.nav span\.on\.fn\{color:#141414;-webkit-text-fill-color:#141414;background:#f2b33d/);
    assert.match(css, /\.btn\.f\{background:#fff;color:#0b0b0e;-webkit-text-fill-color:#0b0b0e;/);
});

test("Quelltext: Platten-Schleife gibt per setTimeout(0) an den Browser ab; Zurück auf der Startseite per Timer", () => {
    assert.match(lies("app/js/kern/einlesen.js"), /function abgeben\(\) \{ return new Promise\(function \(ok\) \{ setTimeout\(ok, 0\); \}\); \}/);
    assert.match(lies("app/js/kern/einlesen.js"), /return abgeben\(\);/);
    assert.match(lies("app/js/ui/app.js"), /setTimeout\(function \(\) \{ zurueckGeplant = false;/);
});

// ---------------------------------------------------------------- Bildquellen
const modell = require("../app/js/ui/modell.js");
const HASH = "a".repeat(64);
test("lokaleUri: Paket-Cover (relative URL) und Geräte-URI des Cover-Ordners erlaubt, alles andere nicht", () => {
    const L = modell.lokaleUri;
    assert.strictEqual(L("cover-vorab/filme/" + HASH + ".jpg"), "cover-vorab/filme/" + HASH + ".jpg");
    assert.strictEqual(L("cover-vorab/serien/" + HASH + ".jpg"), "cover-vorab/serien/" + HASH + ".jpg");
    for (const schlecht of ["cover-vorab/filme/" + "A".repeat(64) + ".jpg", "cover-vorab/filme/" + "a".repeat(63) + ".jpg", "cover-vorab/x/" + HASH + ".jpg", "cover-vorab/../" + HASH + ".jpg",
        "cover-vorab/filme/" + HASH + ".jpg?x", "/cover-vorab/filme/" + HASH + ".jpg", "http://x/cover-vorab/filme/" + HASH + ".jpg", "cover-vorab/filme/" + HASH + ".png"]) assert.strictEqual(L(schlecht), null, schlecht);
    const basis = "file:///opt/usr/home/owner/apps_rw/FaTvMain01/data/cover";
    assert.strictEqual(L(basis + "/ab12.jpg", basis), basis + "/ab12.jpg");
    assert.strictEqual(L(basis + "/ab12.jpg"), null, "ohne Basis weiter abgelehnt");
    assert.strictEqual(L(basis + "/../x.jpg", basis), null);
    assert.strictEqual(L(basis + "/a/b.jpg", basis), null);
    assert.strictEqual(L("file:///etc/passwd", basis), null);
    assert.strictEqual(L("http://x/ab.jpg", "http://x"), null, "Basis muss file:/// sein");
});

test("Modell: bild = Paket-Verweis vor Kopie; Geräte-URI über coverBasis", () => {
    const cache = { version: 1, platten: { P: { id: "P", art: "filme", ordner: "x", dateien: [
        { pfad: "Drama/A.mp4", bytes: 1, geaendert: 1, video: { breite: 1280 }, vorab: "filme/" + HASH + ".jpg", cover: "wgt-private/cover/zz.jpg" },
        { pfad: "Drama/B.mp4", bytes: 1, geaendert: 1, video: { breite: 1280 }, cover: "wgt-private/cover/ab12.jpg" },
        { pfad: "Drama/C.mp4", bytes: 1, geaendert: 1, video: { breite: 1280 } }] } } };
    const basis = "file:///opt/usr/home/owner/apps_rw/FaTvMain01/data/cover";
    const m = modell.baue(cache, [], (p) => p.replace("wgt-private/cover", basis), { coverBasis: basis });
    const f = {}; m.genres.forEach((g) => g.filme.forEach((x) => { f[x.pfad] = x.bild; }));
    assert.strictEqual(f["Drama/A.mp4"], "cover-vorab/filme/" + HASH + ".jpg");
    assert.strictEqual(f["Drama/B.mp4"], basis + "/ab12.jpg");
    assert.strictEqual(f["Drama/C.mp4"], null);
    const ohne = modell.baue(cache, [], (p) => p.replace("wgt-private/cover", basis));
    assert.strictEqual(ohne.genres[0].filme.find((x) => /B\.mp4/.test(x.pfad)).bild, null, "ohne coverBasis (alter Weg) wird die Geräte-URI verworfen – das war die Ursache der leeren Kacheln");
});

test("Altbestand: früher kopiertes Windows-Cover wird zu einem Paket-Verweis, covr-Cover bleiben", async () => {
    const m = mockfs(["removable_sda2"]);
    const e = DATEI_NAMEN.slice(0, 2).map((n, i) => ({ schluessel: "filme|" + n, b: 400, h: 600, fuell: 80 + i }));
    paket(m, e); filmplatte(m, DATEI_NAMEN.slice(0, 2));
    const vorab = await cv.laden(cv.paketleser(m.fs, null));
    await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab });
    const sp = speicher(m.fs);
    const c = katalog.laden(sp); const d = Object.values(c.platten)[0].dateien;
    d[0].cover = "wgt-private/cover/" + e[0].name + ".jpg"; delete d[0].vorab;         // Stand von 3b3404d/2ac8750
    d[1].cover = "wgt-private/cover/0123456789abcdef-1.jpg"; delete d[1].vorab;       // fremdes (covr-)Cover bleibt
    await sp.schreibeJson(katalog.CACHE_PFAD, c);
    const erg = await einlesen(tizenquelle(m.fs), speicher(m.fs), { vorab: cv.laden(cv.paketleser(m.fs, null)) });
    const n = Object.values(erg.cache.platten)[0].dateien;
    assert.strictEqual(n[0].vorab, "filme/" + e[0].name + ".jpg"); assert.ok(!n[0].cover);
    assert.ok(!n[1].vorab && n[1].cover === "wgt-private/cover/0123456789abcdef-1.jpg");
});

// ---------------------------------------------------------------- app.js: Auffrischen, Bild-Ersatz, Fokusfarben
test("neuesModell(…, true): Ansicht und Fokus bleiben; in Unterseiten wird nur das Modell getauscht", () => {
    const a = appUmgebung();
    const w = a.env.wurzel;
    a.ui.setzeFokus(1, 1);
    assert.ok(w.querySelector('[data-f="1-1"]').classList.contains("f"));
    const html0 = w.innerHTML;
    const m2 = a.ctx.FATV.modell.baue(a.ctx.FATV_TESTDATEN.cache, a.ctx.FATV_TESTDATEN.verlauf);
    a.ui.neuesModell(m2, true);
    assert.strictEqual(a.ui.modell, m2);
    assert.ok(w.querySelector('[data-f="1-1"]').classList.contains("f"), "Fokus 1-1 nach dem Neuzeichnen");
    assert.strictEqual(w.innerHTML, html0, "gleicher Aufbau: kein Neuaufbau der Ansicht (seit P-011; Fokus und Reihen bleiben unberührt)");
    // Unterseite: kein Neuzeichnen
    const film = a.ui.modell.genres[0].filme[0];
    a.ui.oeffne("filmdetails", { film });
    const html = w.innerHTML;
    const m3 = a.ctx.FATV.modell.baue(a.ctx.FATV_TESTDATEN.cache, a.ctx.FATV_TESTDATEN.verlauf);
    a.ui.neuesModell(m3, true);
    assert.strictEqual(a.ui.modell, m3); assert.strictEqual(w.innerHTML, html);
    // ohne "behalten": wie bisher zurück zur Hauptansicht
    a.ui.neuesModell(a.ctx.FATV.modell.baue(a.ctx.FATV_TESTDATEN.cache, a.ctx.FATV_TESTDATEN.verlauf));
    assert.notStrictEqual(w.innerHTML, html);
});

test("Bild lädt nicht -> bildErsatz wird einmal gefragt und liefert die Quelle; Bild mit Quelle wird nie doppelt ersetzt", async () => {
    const fragen = [];
    const a = appUmgebung({ bildErsatz: (src) => { fragen.push(src); return Promise.resolve("blob:ersatz"); } });
    const img = { src: "", attr: { "data-src": "cover-vorab/filme/" + HASH + ".jpg" }, parentNode: {}, getAttribute(n) { return this.attr[n]; }, removeAttribute(n) { delete this.attr[n]; } };
    const echt = a.env.wurzel.querySelectorAll;
    a.env.wurzel.querySelectorAll = (sel) => /img\[data-src\]/.test(sel) ? [img] : echt.call(a.env.wurzel, sel);
    a.ui.bilderLaden();
    assert.strictEqual(img.src, "cover-vorab/filme/" + HASH + ".jpg");
    img.onerror(); await warte(5);
    assert.strictEqual(img.src, "blob:ersatz");
    assert.deepStrictEqual(fragen, ["cover-vorab/filme/" + HASH + ".jpg"]);
    assert.strictEqual(img.onerror, null, "nur ein Versuch");
});

test("Fokusfarben werden zusätzlich als Inline-Stil mit !important gesetzt und beim Verlassen entfernt", () => {
    const a = appUmgebung();
    const w = a.env.wurzel, echt = w.querySelector, rec = {};
    w.querySelector = function (sel) {
        const e = echt.call(w, sel);
        if (/data-f="0-0"/.test(sel) && !e.klassen.has("btn")) { e.classList.add("btn"); e.style.setProperty = (k, v, p) => { rec[k] = v + (p ? " " + p : ""); }; e.style.removeProperty = (k) => { delete rec[k]; }; }
        return e;
    };
    a.ui.setzeFokus(0, 0);
    assert.strictEqual(rec["color"], "#0b0b0e important");
    assert.strictEqual(rec["-webkit-text-fill-color"], "#0b0b0e important");
    assert.strictEqual(rec["background-color"], "#ffffff important");
});
