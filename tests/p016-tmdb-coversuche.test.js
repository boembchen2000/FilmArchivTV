"use strict";
// P-016: stille TMDb-Coversuche (Nutzerentscheidung 14.12.2026). Nur gemocktes XHR – kein echter Netzaufruf in diesen Tests.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const speicher = require("../app/js/kern/speicher.js");
const { nutzerdaten } = require("../app/js/kern/nutzerdaten.js");
const TS = require("../app/js/kern/tmdbsuche.js");
const modell = require("../app/js/ui/modell.js");
const AP = require("../app/js/ui/autoplay.js");
const mockfs = require("./hilfen/mockfs.js");
const domHilfe = require("./hilfen/dom.js");
const lies = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

// Erfundene Testschlüssel (kein echter Zugang)
const V3 = { art: "v3", wert: "0123456789abcdef0123456789abcdef" };
const V4 = { art: "v4", wert: "eyJhbGciOiJIUzI1NiJ9.eyJ0ZXN0IjoxfQ.c2lnbmF0dXI" };

function jpeg(b, h) {
    const kopf = [0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, b >> 8, b & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
    return new Uint8Array(Buffer.concat([Buffer.from(kopf), Buffer.alloc(300, 7), Buffer.from([0xff, 0xd9])]));
}
/** XHR-Attrappe: antwort(url) -> { status, json?, bytes?, fehler?: "netz"|"zeit" }; protokolliert URLs und Kopfzeilen. */
function xhrMock(antwort) {
    const log = [];
    class XHR {
        constructor() { this.kopf = {}; log.push(this); }
        open(m, u) { this.methode = m; this.url = u; }
        setRequestHeader(k, v) { this.kopf[k] = v; }
        abort() { this.abgebrochen = true; if (this.onabort) this.onabort(); }
        send() {
            setImmediate(() => {
                if (this.abgebrochen) return;
                const a = antwort(this.url, this) || { status: 404 };
                if (a.fehler === "netz") return this.onerror();
                if (a.fehler === "zeit") return this.ontimeout();
                this.status = a.status;
                if (a.bytes) this.response = a.bytes.buffer.slice(a.bytes.byteOffset, a.bytes.byteOffset + a.bytes.byteLength);
                this.responseText = a.json !== undefined ? JSON.stringify(a.json) : "";
                this.onload();
            });
        }
    }
    return { XHR, log };
}
const sofort = () => Promise.resolve();
function lauf(opts) {
    const m = opts.m || mockfs([]);
    const sp = speicher(m.fs);
    const anz = [], neu = [];
    const cache = opts.cache || TS.ladeCache(sp);
    const l = TS.suche(Object.assign({ schluessel: V4, sp, cache, warte: sofort, anzeige: (a) => anz.push(a), neu: () => neu.push(1), auffrischenMs: 1 }, opts.o));
    return { l, m, sp, anz, neu, cache };
}
const filmK = (titel, jahr) => ({ art: "film", key: TS.filmKey(titel + (jahr ? " (" + jahr + ")" : "")), titel, jahr: jahr || "" });

// ---------------------------------------------------------------- Auswahl
test("P-016 Auswahl Film: eindeutig (Titel + Jahr) -> Poster w342; mehrdeutig verworfen; anderes Jahr/kein Titel -> kein Treffer", () => {
    const r = [{ id: 11, title: "Arrival", original_title: "Arrival", release_date: "2016-11-10", poster_path: "/a1.jpg" },
               { id: 12, title: "Arrival", original_title: "The Arrival", release_date: "1996-05-31", poster_path: "/a2.jpg" },
               { id: 13, title: "Arrival 2", release_date: "2016-01-01", poster_path: "/a3.jpg" }];
    const t = TS.waehleFilm(r, "Arrival", "2016");
    assert.strictEqual(t.art, "treffer"); assert.strictEqual(t.r.id, 11); assert.strictEqual(t.bild, "w342/a1.jpg");
    assert.strictEqual(TS.waehleFilm(r, "Arrival", "").art, "mehrdeutig", "ohne Jahr zwei exakte Titel");
    assert.strictEqual(TS.waehleFilm(r, "Arrival", "2001").art, "keiner");
    assert.strictEqual(TS.waehleFilm(r, "Ankunft", "2016").art, "keiner");
    assert.strictEqual(TS.waehleFilm([], "Arrival", "").art, "keiner");
    assert.strictEqual(TS.waehleFilm([{ id: 1, title: "Die Pute von Panem", poster_path: "/p.jpg" }], "Die Pute von Panem", "").art, "treffer", "ohne Jahr: genau ein exakter Titel");
    assert.strictEqual(TS.waehleFilm([{ id: 1, title: "X", poster_path: "../x.jpg" }], "X", "").art, "keiner", "unsicherer Bildpfad");
    assert.strictEqual(TS.waehleFilm([{ id: 1, title: "X", poster_path: null }], "X", "").art, "keiner", "ohne Poster");
    assert.deepStrictEqual(TS.filmSuchbegriff("Dune (2021)"), { titel: "Dune", jahr: "2021" });
    assert.strictEqual(TS.normalisiere("Die Tribute von Panem – Catching Fire"), TS.normalisiere("die tribute von panem catching fire"));
});
test("P-016 Auswahl Serie: Serienname eindeutig -> quer (Hintergrund w780, sonst Poster w500); mehrdeutig verworfen", () => {
    assert.strictEqual(TS.waehleSerie([{ id: 5, name: "Arcadia", backdrop_path: "/b.jpg", poster_path: "/p.jpg" }], "Arcadia").bild, "w780/b.jpg");
    assert.strictEqual(TS.waehleSerie([{ id: 5, name: "Zoo", original_name: "Zoo", poster_path: "/p.jpg" }], "Zoo").bild, "w500/p.jpg");
    assert.strictEqual(TS.waehleSerie([{ id: 5, name: "Arcadia", backdrop_path: "/b.jpg" }, { id: 6, name: "Arcadia", backdrop_path: "/c.jpg" }], "Arcadia").art, "mehrdeutig");
    assert.strictEqual(TS.waehleSerie([{ id: 5, name: "Arcadia Bay", backdrop_path: "/b.jpg" }], "Arcadia").art, "keiner");
});
test("P-016 Schlüssel: Vorlage (null) und Unbrauchbares und v3 (stünde in der URL) deaktivieren still; nur v4 wird verwendet", () => {
    assert.strictEqual(require("../app/js/kern/tmdb-schluessel.js"), null, "Vorlage im Repository ohne Schlüssel");
    for (const s of [null, undefined, {}, { art: "v3", wert: "abc" }, { art: "v3", wert: "0123456789ABCDEF0123456789ABCDEF" }, { art: "v9", wert: V3.wert }, V3]) assert.strictEqual(TS.schluesselGueltig(s), false);
    assert.strictEqual(TS.schluesselGueltig(V4), true);
});

// ---------------------------------------------------------------- Kandidaten und Vorrang
test("P-016 Kandidaten: nur gelesene Titel ohne Windows-Cover und ohne covr; vorhandene Cover haben Vorrang; Cache (Treffer/kein Treffer < 30 Tage) wird nicht erneut gesucht", () => {
    const jetzt = 2000000000000, TAG = 86400000;
    const m = { genres: [{ filme: [
        { titel: "Mit Cover", bild: "cover-vorab/filme/x.jpg", video: {} },
        { titel: "Noch nicht gelesen", bild: null },                          // covr unbekannt
        { titel: "Ohne Bild (2016)", bild: null, video: {} },
        { titel: "Schon gefunden", bild: null, video: {} },
        { titel: "Kein Treffer neu", bild: null, video: {} },
        { titel: "Kein Treffer alt", bild: null, video: {} },
        { titel: "Ohne Bild (2016)", bild: null, video: {} }] }],               // doppelt -> einmal
        serien: [
            { name: "Mit Folgenbild", bild: null, staffeln: [{ folgen: [{ dateien: [{ video: {}, bild: null }, { video: {}, bild: "wgt-private/cover/a.jpg" }] }] }] },
            { name: "Ungelesen", bild: null, staffeln: [{ folgen: [{ dateien: [{ bild: null }] }] }] },
            { name: "Arcadia", bild: null, staffeln: [{ folgen: [{ dateien: [{ video: {}, bild: null }] }] }], ohne: [{ video: null, bild: null }] },
            { name: "Hat Bild", bild: "x", staffeln: [] }] };
    const cache = { version: 1, eintraege: {} };
    cache.eintraege[TS.filmKey("Schon gefunden")] = { s: "t", d: "wgt-private/cover/tmdb/f1.jpg", z: jetzt };
    cache.eintraege[TS.filmKey("Kein Treffer neu")] = { s: "k", z: jetzt - 29 * TAG };
    cache.eintraege[TS.filmKey("Kein Treffer alt")] = { s: "k", z: jetzt - 31 * TAG };
    const k = TS.kandidaten(m, cache, jetzt);
    assert.deepStrictEqual(k.map((x) => x.art + ":" + (x.titel || x.name) + (x.jahr ? "/" + x.jahr : "")), ["film:Ohne Bild/2016", "film:Kein Treffer alt", "serie:Arcadia"]);
});
test("P-016 Modell: TMDb-Bild nur ohne eigenes Cover (Windows-Cover/covr gewinnen); Serie ohne Bild erhält das Serienbild; lokaleUri nur wgt-private/cover/tmdb/<Name>", () => {
    const HASH = "a".repeat(64);
    const cache = { platten: { P: { art: "filme", dateien: [
        { pfad: "Drama/Ohne.mp4", bytes: 1, geaendert: 1, video: {} },
        { pfad: "Drama/Mit.mp4", bytes: 1, geaendert: 2, video: {}, vorab: "filme/" + HASH + ".jpg" },
        { pfad: "Drama/Covr.mp4", bytes: 1, geaendert: 3, video: {}, cover: "wgt-private/cover/ab.jpg" }] },
        S: { art: "serien", dateien: [{ pfad: "A/Arcadia/Arcadia S01E01 GERMAN WEB 720p AVC x264-iND.mp4", bytes: 1, geaendert: 1, video: {} }] } } };
    const gefragt = [];
    const tmdbBild = (art, x) => { gefragt.push(art + ":" + (x.titel || x.name)); return art === "film" ? "wgt-private/cover/tmdb/f9.jpg" : "wgt-private/cover/tmdb/s7.jpg"; };
    const mm = modell.baue(cache, [], null, { tmdbBild });
    const f = (t) => mm.genres[0].filme.find((x) => x.titel === t);
    assert.strictEqual(f("Ohne").bild, "wgt-private/cover/tmdb/f9.jpg");
    assert.strictEqual(f("Mit").bild, "cover-vorab/filme/" + HASH + ".jpg", "Windows-Cover hat Vorrang");
    assert.strictEqual(f("Covr").bild, "wgt-private/cover/ab.jpg", "covr hat Vorrang");
    assert.deepStrictEqual(gefragt.filter((x) => x.startsWith("film")), ["film:Ohne"]);
    assert.strictEqual(mm.serien[0].bild, "wgt-private/cover/tmdb/s7.jpg");
    assert.strictEqual(modell.baue(cache, [], null, {}).genres[0].filme.find((x) => x.titel === "Ohne").bild, null, "ohne TMDb wie bisher");
    const L = modell.lokaleUri;
    assert.strictEqual(L("wgt-private/cover/tmdb/f12.jpg"), "wgt-private/cover/tmdb/f12.jpg");
    assert.strictEqual(L("file:///opt/usr/x/wgt-private/cover/tmdb/s3.jpg"), "file:///opt/usr/x/wgt-private/cover/tmdb/s3.jpg");
    assert.strictEqual(L("file:///opt/x/cover/tmdb/s3.jpg", "file:///opt/x/cover"), "file:///opt/x/cover/tmdb/s3.jpg");
    for (const nein of ["wgt-private/cover/tmdb/../a.jpg", "wgt-private/cover/tmdb/a/b.jpg", "wgt-private/cover/tmdb/", "https://image.tmdb.org/t/p/w342/a.jpg", "wgt-private/tmdb/suche-v1.json"])
        assert.strictEqual(L(nein), null, nein);
});

// ---------------------------------------------------------------- Lauf mit gemocktem XHR
test("P-016 Lauf eindeutig: Suche (de-DE, Jahr), Bild w342 nach wgt-private/cover/tmdb/ (atomar über .neu), Cache gespeichert, Symbol an/aus, Ansicht aufgefrischt; Netz nur zu den zwei TMDb-Hosts", async () => {
    const x = xhrMock((u) => u.indexOf("/search/movie") > 0 ? { status: 200, json: { results: [{ id: 42, title: "Arrival", release_date: "2016-11-10", poster_path: "/abc.jpg" }] } }
        : u === "https://image.tmdb.org/t/p/w342/abc.jpg" ? { status: 200, bytes: jpeg(342, 513) } : { status: 404 });
    const { l, m, sp, anz, neu, cache } = lauf({ o: { XHR: x.XHR, kandidaten: [filmK("Arrival", "2016")] } });
    const st = await l.fertig;
    assert.deepStrictEqual([st.treffer, st.gesucht, st.grund], [1, 1, "fertig"]);
    assert.strictEqual(x.log.length, 2);
    assert.match(x.log[0].url, /^https:\/\/api\.themoviedb\.org\/3\/search\/movie\?language=de-DE&include_adult=false&query=Arrival&year=2016$/);
    assert.strictEqual(x.log[0].kopf.Authorization, "Bearer " + V4.wert); assert.strictEqual(x.log[1].kopf.Authorization, undefined, "kein Schlüssel an den Bildserver");
    assert.ok(!/api_key/.test(x.log[1].url), "kein Schlüssel an den Bildserver");
    for (const r of x.log) assert.ok(/^https:\/\/(api\.themoviedb\.org|image\.tmdb\.org)\//.test(r.url), r.url);
    assert.ok(m.dateien.has("wgt-private/cover/tmdb/f42.jpg")); assert.ok(!m.dateien.has("wgt-private/cover/tmdb/f42.jpg.neu"));
    assert.ok(m.log.some((e) => e.op === "writeData" && e.pfad === "wgt-private/cover/tmdb/f42.jpg.neu"), "erst .neu, dann umbenannt");
    for (const e of m.log) if (e.op === "writeData" || e.op === "createDirectory" || e.op === "rename" || e.op === "deleteFile") assert.ok(e.pfad.startsWith("wgt-private/"), "nur wgt-private: " + e.pfad);
    assert.deepStrictEqual(anz, [true, false]); assert.strictEqual(neu.length, 1);
    assert.strictEqual(TS.bildFuer(cache, "film", { titel: "Arrival (2016)" }), "wgt-private/cover/tmdb/f42.jpg");
    const geladen = TS.ladeCache(sp);
    assert.strictEqual(TS.bildFuer(geladen, "film", { titel: "Arrival (2016)" }), "wgt-private/cover/tmdb/f42.jpg", "Cache dauerhaft in wgt-private");
    assert.ok(m.dateien.has(TS.CACHE_PFAD));
});
test("P-016 v4-Token: als Authorization-Kopf, nie in der URL", async () => {
    const x = xhrMock(() => ({ status: 200, json: { results: [] } }));
    const { l } = lauf({ o: { XHR: x.XHR, schluessel: V4, kandidaten: [filmK("Nichts", "")] } });
    await l.fertig;
    assert.strictEqual(x.log[0].kopf.Authorization, "Bearer " + V4.wert);
    assert.ok(x.log[0].url.indexOf(V4.wert) < 0 && !/api_key/.test(x.log[0].url));
});
test("P-016 mehrdeutig und kein Treffer: kein Bild, Ergebnis mit Zeitstempel gemerkt (nächster Lauf sucht nicht erneut); Ersatzgrafik bleibt", async () => {
    const x = xhrMock((u) => u.indexOf("Zoo") > 0 ? { status: 200, json: { results: [{ id: 1, name: "Zoo", backdrop_path: "/a.jpg" }, { id: 2, name: "Zoo", backdrop_path: "/b.jpg" }] } }
        : { status: 200, json: { results: [] } });
    const { l, m, cache } = lauf({ o: { XHR: x.XHR, kandidaten: [{ art: "serie", key: TS.serieKey("Zoo"), name: "Zoo" }, filmK("Unbekannt", "")], jetzt: () => 1234 } });
    const st = await l.fertig;
    assert.deepStrictEqual([st.mehrdeutig, st.kein, st.treffer], [1, 1, 0]);
    assert.strictEqual(x.log.length, 2, "keine Bildanfrage");
    assert.deepStrictEqual(cache.eintraege[TS.serieKey("Zoo")], { s: "k", g: "m", z: 1234 });
    assert.ok(![...m.dateien.keys()].some((p) => p.indexOf("cover/tmdb") >= 0));
    const mm = { genres: [{ filme: [{ titel: "Unbekannt", bild: null, video: {} }] }], serien: [{ name: "Zoo", bild: null, staffeln: [{ folgen: [{ dateien: [{ video: {} }] }] }] }] };
    assert.deepStrictEqual(TS.kandidaten(mm, cache, 1234 + 1000), []);
});
test("P-016 offline (Netzfehler/Zeitlimit): Lauf endet still nach der ersten Anfrage, nichts gemerkt, Symbol wieder aus", async () => {
    for (const fehler of ["netz", "zeit"]) {
        const x = xhrMock(() => ({ fehler }));
        const { l, cache, anz } = lauf({ o: { XHR: x.XHR, kandidaten: [filmK("A", ""), filmK("B", ""), filmK("C", "")] } });
        const st = await l.fertig;
        assert.strictEqual(st.grund, "offline"); assert.strictEqual(x.log.length, 1);
        assert.deepStrictEqual(Object.keys(cache.eintraege), []); assert.deepStrictEqual(anz, [true, false]);
    }
});
test("P-016 Rate-Limit 429, Serverfehler 5xx, ungültiger Schlüssel 401: still abbrechen, übrige Titel nicht anfragen, nichts merken", async () => {
    for (const [status, grund] of [[429, "ratelimit"], [503, "server"], [401, "schluessel"]]) {
        const x = xhrMock(() => ({ status }));
        const { l, cache } = lauf({ o: { XHR: x.XHR, kandidaten: [filmK("A", ""), filmK("B", "")] } });
        const st = await l.fertig;
        assert.strictEqual(st.grund, grund); assert.strictEqual(x.log.length, 1); assert.deepStrictEqual(Object.keys(cache.eintraege), []);
    }
    const x2 = xhrMock((u) => u.indexOf("image.tmdb.org") >= 0 ? { status: 429 } : { status: 200, json: { results: [{ id: 3, title: "A", poster_path: "/a.jpg" }] } });
    const r2 = lauf({ o: { XHR: x2.XHR, kandidaten: [filmK("A", ""), filmK("B", "")] } });
    assert.strictEqual((await r2.l.fertig).grund, "ratelimit", "429 auch beim Bildserver");
    assert.deepStrictEqual(Object.keys(r2.cache.eintraege), []);
});
test("P-016 kaputtes Bild: wird nicht gespeichert, als „kein Treffer“ gemerkt", async () => {
    const x = xhrMock((u) => u.indexOf("image") >= 0 ? { status: 200, bytes: new Uint8Array(50) } : { status: 200, json: { results: [{ id: 3, title: "A", poster_path: "/a.jpg" }] } });
    const { l, m, cache } = lauf({ o: { XHR: x.XHR, kandidaten: [filmK("A", "")] } });
    await l.fertig;
    assert.ok(!m.dateien.has("wgt-private/cover/tmdb/f3.jpg")); assert.strictEqual(cache.eintraege[TS.filmKey("A")].s, "k");
});
test("P-016 fehlender Schlüssel: kein einziger XHR, Lauf endet still", async () => {
    const x = xhrMock(() => ({ status: 200, json: { results: [] } }));
    for (const schluessel of [null, { art: "v3", wert: "" }, V3]) {
        const { l, anz } = lauf({ o: { XHR: x.XHR, schluessel, kandidaten: [filmK("A", "")] } });
        assert.strictEqual((await l.fertig).grund, "kein-schluessel"); assert.deepStrictEqual(anz, []);
    }
    assert.strictEqual(x.log.length, 0);
});
test("P-016 Wiedergabe hat Vorrang: während beschaeftigt() keine Anfrage (Warten in Schritten), danach weiter; abbrechen beendet sofort", async () => {
    let besch = 3; const warten = [];
    const x = xhrMock(() => ({ status: 200, json: { results: [] } }));
    const { l } = lauf({ o: { XHR: x.XHR, kandidaten: [filmK("A", "")], beschaeftigt: () => besch-- > 0, warte: (ms) => { warten.push(ms); assert.strictEqual(x.log.length, 0); return Promise.resolve(); } } });
    await l.fertig;
    assert.deepStrictEqual(warten, [5000, 5000, 5000]); assert.strictEqual(x.log.length, 1);
    const x2 = xhrMock(() => ({ status: 200, json: { results: [] } }));
    const r = lauf({ o: { XHR: x2.XHR, kandidaten: [filmK("A", ""), filmK("B", ""), filmK("C", "")], warte: () => new Promise((ok) => setImmediate(ok)) } });
    setImmediate(() => r.l.abbrechen());
    assert.strictEqual((await r.l.fertig).grund, "abgebrochen"); assert.ok(x2.log.length <= 1);
});
test("P-016 Cache: Treffer ohne Bilddatei wird beim Laden verworfen (später neu gesucht), Unbrauchbares ignoriert", async () => {
    const m = mockfs([]); const sp = speicher(m.fs);
    await sp.schreibeBytes("wgt-private/cover/tmdb/f1.jpg", jpeg(10, 10));
    await sp.schreibeJson(TS.CACHE_PFAD, { version: 1, eintraege: { a: { s: "t", d: "wgt-private/cover/tmdb/f1.jpg", z: 1 }, b: { s: "t", d: "wgt-private/cover/tmdb/f2.jpg", z: 1 },
        c: { s: "t", d: "removable_sda1/x.jpg", z: 1 }, d: { s: "k", z: 5 }, e: "x" } });
    assert.deepStrictEqual(Object.keys(TS.ladeCache(sp).eintraege), ["a", "d"]);
    assert.deepStrictEqual(TS.ladeCache(speicher(mockfs([]).fs)).eintraege, {}, "ohne Datei leer");
});

test("P-016 Codex-Nachprüfung: weitere Ergebnisseiten -> mehrdeutig (Platzhalter); Wiedergabe vor Bildabruf/Update -> warten, danach weiter", async () => {
    const einzel = { results: [{ id: 5, title: "Solo", release_date: "2001-01-01", poster_path: "/s.jpg" }] };
    const x = xhrMock((u) => u.indexOf("/search/") > 0 ? { status: 200, json: Object.assign({ total_pages: 2, total_results: 21 }, einzel) } : { status: 200, bytes: jpeg(342, 513) });
    const a = lauf({ o: { XHR: x.XHR, kandidaten: [filmK("Solo", "2001")] } });
    const st = await a.l.fertig;
    assert.deepStrictEqual([st.treffer, st.mehrdeutig, x.log.length], [0, 1, 1]); assert.strictEqual(a.cache.eintraege[TS.filmKey("Solo (2001)")].g, "m");
    let aufruf = 0; const warten = []; let neuWaehrend = 0, besch = false;
    const x2 = xhrMock((u) => { if (u.indexOf("/search/") > 0) { besch = true; return { status: 200, json: einzel }; } return { status: 200, bytes: jpeg(342, 513) }; });
    const b = lauf({ o: { XHR: x2.XHR, kandidaten: [filmK("Solo", "2001")], beschaeftigt: () => { aufruf++; return besch; },
        warte: (ms) => { warten.push([ms, x2.log.length]); besch = false; return Promise.resolve(); }, neu: () => { if (besch) neuWaehrend++; } } });
    const st2 = await b.l.fertig;
    assert.strictEqual(st2.treffer, 1); assert.deepStrictEqual(warten[0], [5000, 1], "Bildabruf erst nach der Wiedergabe"); assert.strictEqual(neuWaehrend, 0);
    assert.ok(b.m.dateien.has("wgt-private/cover/tmdb/f5.jpg"));
});

test("P-016 Codex-Nachprüfung 2: Wiedergabestart bricht laufende Anfrage ab (xhr.abort) und wiederholt danach; Cache (auch kein Treffer) erst nach der Wiedergabe", async () => {
    let besch = false; const log = [];
    class LangsamXHR { constructor() { this.kopf = {}; log.push(this); } open(m, u) { this.url = u; } setRequestHeader(k, v) { this.kopf[k] = v; }
        abort() { this.abgebrochen = true; if (this.onabort) this.onabort(); }
        send() { setTimeout(() => { if (this.abgebrochen) return; this.status = 200; this.responseText = JSON.stringify({ results: [] }); this.onload(); }, 40); } }
    const m = mockfs([]); const sp = speicher(m.fs); let schreibenWaehrend = 0;
    const orig = sp.schreibeJson; sp.schreibeJson = (p, d) => { if (besch) schreibenWaehrend++; return orig.call(sp, p, d); };
    setTimeout(() => { besch = true; }, 10);
    const l = TS.suche({ schluessel: V4, XHR: LangsamXHR, sp, cache: TS.ladeCache(sp), kandidaten: [filmK("A", "")], wacheMs: 3, beschaeftigt: () => besch,
        warte: () => new Promise((ok) => setTimeout(() => { besch = false; ok(); }, 5)) });
    const st = await l.fertig;
    assert.ok(log[0].abgebrochen, "laufende Anfrage abgebrochen"); assert.strictEqual(log.length, 2, "nach der Wiedergabe wiederholt");
    assert.strictEqual(st.kein, 1); assert.strictEqual(schreibenWaehrend, 0); assert.ok(m.dateien.has(TS.CACHE_PFAD));
    let b2 = false, w2 = 0, s2 = 0; const m2 = mockfs([]); const sp2 = speicher(m2.fs);
    const o2 = sp2.schreibeJson; sp2.schreibeJson = (p, d) => { if (b2) s2++; return o2.call(sp2, p, d); };
    const x = xhrMock(() => { b2 = true; return { status: 200, json: { results: [] } }; });
    const l2 = TS.suche({ schluessel: V4, XHR: x.XHR, sp: sp2, cache: TS.ladeCache(sp2), kandidaten: [filmK("B", "")], beschaeftigt: () => b2, warte: () => { w2++; b2 = false; return Promise.resolve(); } });
    assert.strictEqual((await l2.fertig).kein, 1); assert.ok(w2 >= 1); assert.strictEqual(s2, 0, "kein Cache-Schreiben während der Wiedergabe"); assert.ok(m2.dateien.has(TS.CACHE_PFAD));
});

test("P-016 Codex-Nachprüfung 3: Abbruch während der Wiedergabe schreibt keinen Cache; Cache-Schreibfehler beendet den Lauf nicht", async () => {
    let b = false; const m = mockfs([]); const sp = speicher(m.fs); let schreib = 0; const o = sp.schreibeJson; sp.schreibeJson = (p, d) => { schreib++; return o.call(sp, p, d); };
    let l; const x = xhrMock(() => { b = true; return { status: 200, json: { results: [] } }; });
    l = TS.suche({ schluessel: V4, XHR: x.XHR, sp, cache: TS.ladeCache(sp), kandidaten: [filmK("A", "")], beschaeftigt: () => b, warte: () => { l.abbrechen(); return Promise.resolve(); } });
    await l.fertig; assert.strictEqual(schreib, 0, "abgebrochen waehrend der Wiedergabe: kein Cache-Schreiben");
    const m2 = mockfs([]); const sp2 = speicher(m2.fs); sp2.schreibeJson = () => Promise.reject(new Error("voll"));
    const x2 = xhrMock(() => ({ status: 200, json: { results: [] } }));
    const l2 = TS.suche({ schluessel: V4, XHR: x2.XHR, sp: sp2, cache: TS.ladeCache(sp2), kandidaten: [filmK("A", ""), filmK("B", "")], warte: sofort, speichernNach: 1 });
    const st = await l2.fertig; assert.strictEqual(st.grund, "fertig"); assert.strictEqual(st.kein, 2);
});

// ---------------------------------------------------------------- Oberfläche: Schalter und Symbol
function oberflaeche(einstellungen, opts) {
    opts = opts || {};
    const env = domHilfe.umgebung();
    const ctx = { console, Date, Promise, JSON, Math, document: env.document, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {} };
    ctx.window = ctx; ctx.FATV = {};
    vm.createContext(ctx);
    const lade = (f) => vm.runInContext(lies(f), ctx, { filename: f });
    lade("tests/ui/testdaten.js");
    ["kern/serienerkennung.js", "kern/katalog.js", "ui/format.js", "ui/fokus.js", "ui/auffrischen.js", "ui/modell.js", "ui/suche.js", "ui/ansichten.js", "player/spulen.js", "player/letterbox.js",
        "player/formate.js", "player/steuerung.js", "player/playeransicht.js", "kern/tmdbsuche.js", "ui/autoplay.js", "ui/app.js"].forEach((f) => lade("app/js/" + f));
    const gespeichert = [], geaendert = [];
    const ui = ctx.FATV.oberflaeche(env.wurzel, ctx.FATV.modell.baue(ctx.FATV_TESTDATEN.cache, []), { liste: [], einstellungen,
        einstellungenGeaendert: (e) => gespeichert.push(JSON.parse(JSON.stringify(e))), coverSucheGeaendert: (an) => geaendert.push(an) });
    return { ui, env, gespeichert, geaendert, overlay: () => env.reg.ids.einstellungen || null };
}
test("P-016 Einstellungen: zweite Zeile „Cover automatisch suchen“ (Voreinstellung An) mit TMDb-Quellenhinweis; ▼ + OK schaltet, speichert beide Werte, Autoplay bleibt unverändert", () => {
    const u = oberflaeche([]);
    assert.strictEqual(u.ui.einstellungen.coverSuche, true, "Voreinstellung An"); assert.strictEqual(u.ui.einstellungen.autoplay, false);
    for (let i = 0; i < 8; i++) u.ui.taste("oben", "down");
    for (let i = 0; i < 9; i++) u.ui.taste("rechts", "down");
    u.ui.taste("ok", "down");
    const h = u.overlay().innerHTML;
    assert.match(h, /class="einst-zeile f" id="einst-autoplay"[\s\S]*Autoplay[\s\S]*class="einst-zeile" id="einst-coversuche"[\s\S]*Cover automatisch suchen[\s\S]*class="schalter an"[\s\S]*>An</);
    assert.ok(h.indexOf(TS.QUELLE) > h.indexOf("einst-coversuche"), "Quellenhinweis unter der Zeile");
    assert.strictEqual(TS.QUELLE, "Dieses Produkt verwendet die TMDB-API, ist aber nicht von TMDB unterstützt oder zertifiziert.");
    u.ui.taste("unten", "down");
    assert.match(u.overlay().innerHTML, /class="einst-zeile" id="einst-autoplay"[\s\S]*class="einst-zeile f" id="einst-coversuche"/);
    u.ui.taste("ok", "down");
    assert.strictEqual(u.ui.einstellungen.coverSuche, false); assert.strictEqual(u.ui.einstellungen.autoplay, false, "Autoplay unverändert");
    assert.deepStrictEqual(u.geaendert, [false]);
    const e = u.gespeichert.pop();
    assert.deepStrictEqual(AP.ausEintraegen(e), { autoplay: false }); assert.deepStrictEqual(TS.ausEintraegen(e), { coverSuche: false });
    u.ui.taste("oben", "down"); u.ui.taste("ok", "down");
    assert.strictEqual(u.ui.einstellungen.autoplay, true); assert.strictEqual(u.ui.einstellungen.coverSuche, false, "Autoplay-Umschalten lässt die Coversuche aus");
    assert.deepStrictEqual(TS.ausEintraegen(u.gespeichert.pop()), { coverSuche: false });
    u.ui.taste("zurueck", "down"); assert.strictEqual(u.overlay(), null);
    const u2 = oberflaeche([{ schluessel: "autoplay", wert: true, zeit: 1 }, { schluessel: "coverSuche", wert: false, zeit: 1 }]);
    assert.deepStrictEqual([u2.ui.einstellungen.autoplay, u2.ui.einstellungen.coverSuche], [true, false], "nach Neustart wiederhergestellt");
});
test("P-016 Einstellungen werden in wgt-private/einstellungen-v1.json gespeichert und von P-015 weiter verstanden", async () => {
    const m = mockfs([]); const nd = nutzerdaten(speicher(m.fs)); nd.ladeEinstellungen();
    nd.speichereEinstellungen(AP.alsEintraege({ autoplay: true }, 1).concat(TS.alsEintraege({ coverSuche: false }, 1))); await nd.fertig();
    const e = nutzerdaten(speicher(m.fs)).ladeEinstellungen();
    assert.deepStrictEqual(AP.ausEintraegen(e), { autoplay: true }); assert.deepStrictEqual(TS.ausEintraegen(e), { coverSuche: false });
    assert.ok(m.dateien.has("wgt-private/einstellungen-v1.json"));
});
test("P-016 Symbol: nur während der Suche im Kopf (vor der Plattenanzeige), nicht fokussierbar; Navigation unverändert (6 Einträge)", () => {
    const u = oberflaeche([]);
    assert.ok(u.env.wurzel.innerHTML.indexOf("tmdbsuche") < 0, "anfangs aus");
    u.ui.tmdbSuche(true); u.ui.wurzelAnsicht("start");
    const h = u.env.wurzel.innerHTML;
    const iS = h.indexOf('<div class="status"><span class="tmdb-suche" id="tmdbsuche" aria-hidden="true"></span><span'), iF = h.indexOf("</i>Filme");
    assert.ok(iS > 0 && iF > iS, "direkt links von der Plattenanzeige");
    assert.ok(!/<span class="tmdb-suche"[^>]*data-(nav|f)=/.test(h), "nicht fokussierbar");
    assert.strictEqual((h.match(/data-nav="/g) || []).length, 6);
    u.ui.tmdbSuche(false); u.ui.wurzelAnsicht("start");
    assert.ok(u.env.wurzel.innerHTML.indexOf("tmdbsuche") < 0, "danach wieder aus");
    assert.strictEqual(u.ui.beschaeftigt(), false);
});

// ---------------------------------------------------------------- statische Prüfungen
test("P-016 config.xml: Privileg internet und access origin NUR für die zwei TMDb-Hosts (subdomains=false, kein Platzhalter); übrige Privilegien unverändert", () => {
    const c = lies("app/config.xml");
    assert.deepStrictEqual([...c.matchAll(/privilege name="([^"]+)"/g)].map((x) => x[1]), ["http://tizen.org/privilege/filesystem.read", "http://tizen.org/privilege/filesystem.write",
        "http://tizen.org/privilege/externalstorage", "http://tizen.org/privilege/tv.inputdevice", "http://tizen.org/privilege/internet"]);
    assert.deepStrictEqual([...c.matchAll(/<access\s[^>]*>/g)].map((x) => x[0]), ['<access origin="https://api.themoviedb.org" subdomains="false"/>', '<access origin="https://image.tmdb.org" subdomains="false"/>']);
    assert.ok(!/origin="\*"|subdomains="true"/.test(c));
});
test("P-016 Netz nur in tmdbsuche.js und nur zu den TMDb-Hosts; keine fetch/WebSocket/eval-Aufrufe; ES5 in den neuen/geänderten Dateien; Einbindung vor app.js", () => {
    const dir = path.join(__dirname, "..", "app");
    const alle = []; (function geh(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) { if (n !== "cover-vorab" && n !== "fonts") geh(p); } else if (/\.(js|html|css|json)$/.test(n)) alle.push(p); } })(dir);
    for (const p of alle) {
        const rel = path.relative(dir, p).replace(/\\/g, "/"), t = fs.readFileSync(p, "utf8");
        const urls = t.match(/https?:\/\/[^\s"'<>)]+/g) || [];
        if (rel === "js/kern/tmdbsuche.js") for (const u of urls) assert.ok(/^https:\/\/(api\.themoviedb\.org|image\.tmdb\.org)(\/|$)/.test(u), u);
        else assert.deepStrictEqual(urls, [], rel);
        assert.ok(!/\bfetch\s*\(|WebSocket|sendBeacon|EventSource|\beval\s*\(|new Function/.test(t), rel);
    }
    for (const f of ["js/kern/tmdbsuche.js", "js/kern/tmdb-schluessel.js", "js/ui/app.js", "js/ui/modell.js", "js/start.js"]) {
        const t = fs.readFileSync(path.join(dir, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
        assert.ok(!/\blet\s|\bconst\s|=>|\x60|\?\.|\?\?|\bclass\s|\.\.\.[A-Za-z]/.test(t), "ES5: " + f);
    }
    const idx = lies("app/index.html");
    const i1 = idx.indexOf("js/kern/tmdb-schluessel.js"), i2 = idx.indexOf("js/kern/tmdbsuche.js"), iA = idx.indexOf("js/ui/app.js"), iC = idx.indexOf("js/kern/covervorab.js");
    assert.ok(iC > 0 && i1 > iC && i2 > i1 && iA > i2);
});
test("P-016 CSS: Symbol Bernstein #f2b33d, pulsierend nur über opacity, ohne gap/inset/aspect-ratio", () => {
    const css = lies("app/css/app.css"), i = css.indexOf("/* P-016"); assert.ok(i > 0);
    const p16 = css.slice(i);
    assert.match(p16, /\.tmdb-suche\{[^}]*animation:tmdb-puls/); assert.match(p16, /#f2b33d/);
    assert.match(p16, /@keyframes tmdb-puls\{0%\{opacity:\.3\}50%\{opacity:1\}100%\{opacity:\.3\}\}/);
    assert.ok(!/(^|[;{\s])gap\s*:|\binset\s*:|aspect-ratio/.test(p16));
});
