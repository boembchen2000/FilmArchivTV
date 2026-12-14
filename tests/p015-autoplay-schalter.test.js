"use strict";
// P-015: Autoplay-Schalter (Befund B2 der M5-Abnahme): Zahnrad in der Leiste, Einstellungen-Overlay, Speichern in wgt-private,
// Autoplay nur nach dem regulären Ende einer Folge (Lücken, letzte Folge, Film, Abbruch, Standby, Formatfehler). Voreinstellung aus.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const speicher = require("../app/js/kern/speicher.js");
const { nutzerdaten, DATEIEN } = require("../app/js/kern/nutzerdaten.js");
const AP = require("../app/js/ui/autoplay.js");
const mockfs = require("./hilfen/mockfs.js");
const domHilfe = require("./hilfen/dom.js");
const lies = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

const MODULE = ["kern/serienerkennung.js", "kern/katalog.js", "ui/format.js", "ui/fokus.js", "ui/auffrischen.js", "ui/modell.js", "ui/suche.js", "ui/ansichten.js",
    "player/spulen.js", "player/letterbox.js", "player/formate.js", "player/steuerung.js", "player/playeransicht.js", "ui/autoplay.js", "ui/app.js"];

/** Wie tests/m5-abnahme.test.js: virtuelle Uhr, Sichtbarkeit, AVPlay-Attrappe, echte Nutzerdaten (mockfs = wgt-private) – plus Einstellungen. */
function umgebung(opts) {
    opts = opts || {};
    const m = opts.m || mockfs([]);
    const env = domHilfe.umgebung();
    let jetzt = 1797200000000, nr = 0;
    const uhren = [], sichtbar = [], elemente = [];
    class Uhr extends Date { constructor(...a) { if (a.length) super(...a); else super(jetzt); } static now() { return jetzt; } }
    const doc = env.document;
    const erzeuge = doc.createElement;
    doc.createElement = (t) => { const e = erzeuge(t); elemente.push(e); return e; };
    doc.addEventListener = (typ, f) => { if (typ === "visibilitychange") sichtbar.push(f); };
    doc.removeEventListener = (typ, f) => { const i = sichtbar.indexOf(f); if (i >= 0) sichtbar.splice(i, 1); };
    doc.documentElement = domHilfe.neuesElement("html", env.reg);
    doc.hidden = false;
    const ctx = { console, Date: Uhr, Promise, JSON, Math, document: doc,
        setTimeout: (f, ms) => { uhren.push({ id: ++nr, f, bis: jetzt + (ms || 0) }); return nr; },
        clearTimeout: (id) => { const u = uhren.find((x) => x.id === id); if (u) u.f = null; },
        setInterval: () => 0, clearInterval() {} };
    ctx.window = ctx; ctx.FATV = {};
    vm.createContext(ctx);
    const lade = (f) => vm.runInContext(lies(f), ctx, { filename: f });
    lade("tests/ui/testdaten.js");
    MODULE.forEach((f) => lade("app/js/" + f));
    const nd = nutzerdaten(speicher(m.fs));
    const daten = nd.laden();
    const einstellungen = nd.ladeEinstellungen();
    const be = { log: [], cb: null,
        oeffne(uri, r, cb) { be.log.push(["oeffne", uri]); be.cb = cb; },
        spiele() { be.log.push(["spiele"]); }, pause() { be.log.push(["pause"]); },
        springe(s, ok) { be.log.push(["springe", s]); ok(); },
        schliesse() { be.log.push(["schliesse"]); } };
    const geoeffnet = [];
    const modell = ctx.FATV.modell.baue(ctx.FATV_TESTDATEN.cache, daten.verlauf);
    const ui = ctx.FATV.oberflaeche(env.wurzel, modell, {
        liste: [], einstellungen,
        verlaufGeaendert: (v) => nd.speichereVerlauf(JSON.parse(JSON.stringify(v))),
        einstellungenGeaendert: (e) => nd.speichereEinstellungen(JSON.parse(JSON.stringify(e))),
        playerQuelle: { backend: () => be, uri: (e) => { geoeffnet.push(e); return "file:///opt/media/USBDriveA1/" + ctx.FATV.playeransicht.dateiVon(e).pfad; } }
    });
    const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
    async function lauf(ms) {
        const ziel = jetzt + ms;
        for (;;) {
            await flush();
            const n = uhren.filter((u) => u.f && u.bis <= ziel).sort((a, b) => a.bis - b.bis || a.id - b.id)[0];
            if (!n) break;
            jetzt = Math.max(jetzt, n.bis); const f = n.f; n.f = null; f();
        }
        jetzt = ziel; await flush();
    }
    async function spiele(ab, sek) { for (let t = 1; t <= sek; t++) { await lauf(1000); be.cb.zeit(ab + t); } }
    function sichtbarkeit(s) { doc.hidden = !s; sichtbar.slice().forEach((f) => f()); }
    const overlay = () => env.reg.ids.einstellungen || null;
    const hinweisEl = () => elemente.filter((e) => e.klassen.has("weiter-hinweis") && !e.entfernt && e.eltern).pop() || null;
    return { m, ui, ctx, nd, be, lauf, spiele, sichtbarkeit, geoeffnet, overlay, hinweisEl, wurzel: env.wurzel };
}
const gespeichert = (m) => nutzerdaten(speicher(m.fs)).laden().verlauf;
function serie(u, name) { const s = u.ui.modell.serien.find((x) => x.name === name); if (!s) throw new Error("Serie fehlt: " + name); return s; }
function staffel(se, nr) { return se.staffeln.find((s) => s.staffel === nr); }
function folgeE(se, st, nr) { const fo = st.folgen.find((f) => f.folge === nr); return { art: "folge", serie: se, staffel: st, folge: fo, datei: fo.dateien[0] }; }
function film(u, re) { for (const g of u.ui.modell.genres) for (const f of g.filme) if (re.test(f.titel)) return f; throw new Error("Film fehlt: " + re); }
async function starte(u, e) { u.ui.abspielen(e, 0); await u.lauf(0); u.be.cb.bereit((e.datei || e.film).dauer || 2500); await u.lauf(0); await u.spiele(0, 3); }
async function bisEnde(u, e) { await starte(u, e); u.be.cb.ende(); await u.lauf(0); }
async function mitAutoplay(an) {
    const m = mockfs([]);
    if (an) { const nd = nutzerdaten(speicher(m.fs)); nd.ladeEinstellungen(); nd.speichereEinstellungen(AP.alsEintraege({ autoplay: true }, 1)); await nd.fertig(); }
    return umgebung({ m });
}
const geoeffnetNr = (u) => u.geoeffnet.map((e) => e.folge ? e.staffel.staffel + "x" + e.folge.folge : e.art);

// ---------------------------------------------------------------- reine Logik
test("P-015 Logik: nächste Folge wie die Vorauswahl – Lücken übersprungen (Arcadia S1: F1→F2, F2→F7), nach der letzten keine; Film/Datei ohne Staffel keine", () => {
    const u = umgebung();
    const ar = serie(u, "Arcadia"), a1 = staffel(ar, 1);
    assert.deepStrictEqual(Array.from(a1.folgen, (f) => f.folge), [1, 2, 7]);
    assert.strictEqual(AP.naechsteFolge(folgeE(ar, a1, 1)).folge.folge, 2);
    const n = AP.naechsteFolge(folgeE(ar, a1, 2));
    assert.strictEqual(n.folge.folge, 7); assert.strictEqual(n.art, "folge"); assert.strictEqual(n.datei, n.folge.dateien[0]); assert.strictEqual(n.staffel, a1);
    assert.strictEqual(AP.hinweis(n), "Nächste Folge: S1 · F7");
    assert.strictEqual(AP.naechsteFolge(folgeE(ar, a1, 7)), null, "nach der letzten Folge nichts");
    assert.strictEqual(AP.naechsteFolge({ art: "film", film: film(u, /^Bright$/) }), null);
    assert.strictEqual(AP.naechsteFolge({ art: "datei", serie: ar, datei: a1.folgen[0].dateien[0] }), null);
    assert.strictEqual(AP.naechsteFolge(null), null);
});

test("P-015 Logik: Autoplay nur bei Schalter an + regulärem Ende + echter Wiedergabe + vorhandener nächster Folge", () => {
    const u = umgebung();
    const ar = serie(u, "Arcadia"), a1 = staffel(ar, 1), f2 = folgeE(ar, a1, 2);
    assert.strictEqual(AP.soll(true, "ende", true, f2), true);
    assert.strictEqual(AP.soll(false, "ende", true, f2), false, "Schalter aus");
    for (const g of ["stopp", "tv-aus", "fehler"]) assert.strictEqual(AP.soll(true, g, true, f2), false, g);
    assert.strictEqual(AP.soll(true, "ende", false, f2), false, "nie wirklich gespielt");
    assert.strictEqual(AP.soll(true, "ende", true, folgeE(ar, a1, 7)), false, "letzte Folge");
    assert.strictEqual(AP.soll(true, "ende", true, { art: "film", film: film(u, /^Bright$/) }), false, "Film");
    assert.strictEqual(AP.soll("ja", "ende", true, f2), false, "nur echtes true");
});

test("P-015 Logik: Einstellungen – Voreinstellung aus; Unbrauchbares bleibt aus; Startstelle wie beim OK in der Folgenauswahl", () => {
    assert.deepStrictEqual(AP.ausEintraegen(undefined), { autoplay: false });
    assert.deepStrictEqual(AP.ausEintraegen([]), { autoplay: false });
    assert.deepStrictEqual(AP.ausEintraegen([{ schluessel: "autoplay", wert: "true", zeit: 1 }, null, { schluessel: "x", wert: true, zeit: 1 }]), { autoplay: false });
    assert.deepStrictEqual(AP.ausEintraegen(AP.alsEintraege({ autoplay: true }, 5)), { autoplay: true });
    assert.deepStrictEqual(AP.alsEintraege({ autoplay: false }, 5), [{ schluessel: "autoplay", wert: false, zeit: 5 }]);
    assert.strictEqual(AP.startPosition([{ schluessel: "a", position: 300, dauer: 1000 }], "a"), 300, "angefangen: an der Stelle");
    assert.strictEqual(AP.startPosition([{ schluessel: "a", position: 990, dauer: 1000 }], "a"), 0, "gesehen: von vorn");
    assert.strictEqual(AP.startPosition([], "a"), 0);
});

// ---------------------------------------------------------------- Speichern und Laden
test("P-015 Speichern: Schalter in wgt-private/einstellungen-v1.json (atomar, nur wgt-private); neue Instanz lädt ihn; laden() unverändert", async () => {
    const m = mockfs([]);
    const nd = nutzerdaten(speicher(m.fs));
    assert.deepStrictEqual(Object.keys(nd.laden()).sort(), ["liste", "meldungen", "verlauf"], "laden() wie bisher");
    assert.deepStrictEqual(nd.ladeEinstellungen(), [], "noch nichts gespeichert");
    nd.speichereEinstellungen(AP.alsEintraege({ autoplay: true }, 7));
    const r = await nd.fertig();
    assert.strictEqual(r.ok, true);
    assert.strictEqual(DATEIEN.einstellungen, "wgt-private/einstellungen-v1.json");
    const roh = JSON.parse(m.dateien.get(DATEIEN.einstellungen).bytes.toString());
    assert.strictEqual(roh.version, 1); assert.deepStrictEqual(roh.eintraege, [{ schluessel: "autoplay", wert: true, zeit: 7 }]);
    assert.ok([...m.dateien.keys()].every((p) => p.startsWith("wgt-private/")), "nur wgt-private");
    assert.deepStrictEqual([...m.dateien.keys()].filter((k) => /\.(neu|alt)$/.test(k)), [], "keine .neu/.alt-Reste");
    const nd2 = nutzerdaten(speicher(m.fs));
    assert.deepStrictEqual(AP.ausEintraegen(nd2.ladeEinstellungen()), { autoplay: true });
});

test("P-015 Speichern: beschädigte Einstellungsdatei -> Voreinstellung aus, Datei wird vor dem Überschreiben gesichert", async () => {
    const m = mockfs([]); m.legeDatei(DATEIEN.einstellungen, Buffer.from("{kaputt"));
    const nd = nutzerdaten(speicher(m.fs), { jetzt: () => 9 });
    assert.deepStrictEqual(AP.ausEintraegen(nd.ladeEinstellungen()), { autoplay: false });
    nd.speichereEinstellungen(AP.alsEintraege({ autoplay: true }, 9)); await nd.fertig();
    assert.strictEqual(m.dateien.get("wgt-private/defekt/einstellungen-9.txt").bytes.toString(), "{kaputt");
    assert.strictEqual(JSON.parse(m.dateien.get(DATEIEN.einstellungen).bytes.toString()).eintraege[0].wert, true);
});

// ---------------------------------------------------------------- Zahnrad und Overlay
test("P-015 Oberfläche: Zahnrad rechts neben „Meine Liste“, per Fernbedienung erreichbar; OK öffnet das Overlay, OK schaltet und speichert, Zurück schließt, Fokus bleibt auf dem Zahnrad", async () => {
    const u = umgebung();
    const html = u.wurzel.innerHTML;
    const iListe = html.indexOf('data-nav="4"'), iRad = html.indexOf('data-nav="5" class="zahnrad"');
    assert.ok(iListe > 0 && iRad > iListe, "Zahnrad nach „Meine Liste“");
    assert.match(html.slice(iListe, iRad), /Meine Liste/);
    assert.match(html, /<svg[^>]*viewBox="0 0 24 24"[\s\S]*fill="currentColor"/);
    assert.strictEqual(u.ui.einstellungen.autoplay, false, "Voreinstellung aus");
    for (let i = 0; i < 8; i++) u.ui.taste("oben", "down");
    for (let i = 0; i < 9; i++) u.ui.taste("rechts", "down");   // ganz rechts = Zahnrad (Navigation endet dort)
    u.ui.taste("ok", "down");
    assert.ok(u.overlay(), "Overlay offen");
    assert.match(u.overlay().innerHTML, /Einstellungen[\s\S]*Autoplay[\s\S]*class="schalter"[\s\S]*Aus/);
    u.ui.taste("unten", "down"); u.ui.taste("links", "down");   // Pfeile verlassen das Overlay nicht
    assert.ok(u.overlay(), "Overlay bleibt offen");
    u.ui.taste("ok", "down");
    assert.strictEqual(u.ui.einstellungen.autoplay, true);
    assert.match(u.overlay().innerHTML, /class="schalter an"[\s\S]*>An</);
    await u.nd.fertig();
    assert.deepStrictEqual(AP.ausEintraegen(nutzerdaten(speicher(u.m.fs)).ladeEinstellungen()), { autoplay: true }, "sofort gespeichert");
    u.ui.taste("zurueck", "down");
    assert.strictEqual(u.overlay(), null, "Zurück schließt");
    u.ui.taste("ok", "down");
    assert.ok(u.overlay(), "Fokus stand noch auf dem Zahnrad: OK öffnet erneut");
    u.ui.taste("ok", "down"); u.ui.taste("zurueck", "down");
    assert.strictEqual(u.ui.einstellungen.autoplay, false);
    await u.nd.fertig();
    // App-Neustart: Zustand wird wiederhergestellt
    const u2 = umgebung({ m: u.m });
    assert.strictEqual(u2.ui.einstellungen.autoplay, false);
    const u3 = await mitAutoplay(true);
    assert.strictEqual(u3.ui.einstellungen.autoplay, true, "gespeichertes An wird beim Start übernommen");
});

// ---------------------------------------------------------------- Autoplay im Player
test("P-015 Autoplay an: nach dem Ende von Arcadia S1 F2 Hinweis „Nächste Folge: S1 · F7“, nach 8 s startet F7 (Lücke übersprungen); F2 ist gesichert und gesehen", async () => {
    const u = await mitAutoplay(true);
    const ar = serie(u, "Arcadia"), a1 = staffel(ar, 1), f2 = folgeE(ar, a1, 2);
    await bisEnde(u, f2);
    assert.strictEqual(u.ui.autoplayHinweis(), "Nächste Folge: S1 · F7");
    assert.ok(u.hinweisEl(), "Hinweis sichtbar"); assert.match(u.hinweisEl().innerHTML, /Startet in 8 s/);
    await u.lauf(3000); assert.match(u.hinweisEl().innerHTML, /Startet in 5 s/);
    assert.deepStrictEqual(geoeffnetNr(u), ["1x2"], "noch nicht gestartet");
    await u.lauf(5000);
    assert.deepStrictEqual(geoeffnetNr(u), ["1x2", "1x7"]);
    assert.strictEqual(u.hinweisEl(), null); assert.strictEqual(u.ui.autoplayHinweis(), null);
    await u.nd.fertig();
    const v = gespeichert(u.m).find((x) => x.schluessel === f2.datei.schluessel);
    assert.ok(v && v.dauer && v.position / v.dauer > 0.95, "F2 gesehen");
});

test("P-015 Autoplay an: OK im Hinweis startet sofort, Zurück bricht ab (danach startet nichts mehr)", async () => {
    const u = await mitAutoplay(true);
    const ar = serie(u, "Arcadia"), a1 = staffel(ar, 1);
    await bisEnde(u, folgeE(ar, a1, 1));
    assert.strictEqual(u.ui.autoplayHinweis(), "Nächste Folge: S1 · F2");
    u.ui.taste("ok", "down"); await u.lauf(0);
    assert.deepStrictEqual(geoeffnetNr(u), ["1x1", "1x2"], "OK startet sofort");
    u.be.cb.bereit(2500); await u.lauf(0); await u.spiele(0, 3); u.be.cb.ende(); await u.lauf(0);
    assert.strictEqual(u.ui.autoplayHinweis(), "Nächste Folge: S1 · F7", "Kette: nach F2 kommt F7");
    u.ui.taste("zurueck", "down"); await u.lauf(60000);
    assert.deepStrictEqual(geoeffnetNr(u), ["1x1", "1x2"], "abgebrochen");
    assert.strictEqual(u.hinweisEl(), null);
});

test("P-015 Autoplay aus (Voreinstellung): nach dem Ende nur Vorauswahl, kein Hinweis, nichts startet", async () => {
    const u = await mitAutoplay(false);
    const ar = serie(u, "Arcadia"), a1 = staffel(ar, 1);
    await bisEnde(u, folgeE(ar, a1, 2));
    assert.strictEqual(u.ui.autoplayHinweis(), null); assert.strictEqual(u.hinweisEl(), null);
    await u.lauf(60000);
    assert.deepStrictEqual(geoeffnetNr(u), ["1x2"]);
});

test("P-015 Autoplay an: letzte Folge (Arcadia S1 F7) und Film -> nichts", async () => {
    const u = await mitAutoplay(true);
    const ar = serie(u, "Arcadia"), a1 = staffel(ar, 1);
    await bisEnde(u, folgeE(ar, a1, 7));
    assert.strictEqual(u.ui.autoplayHinweis(), null);
    await bisEnde(u, { art: "film", film: film(u, /^Bright$/) });
    assert.strictEqual(u.ui.autoplayHinweis(), null);
    await u.lauf(60000);
    assert.deepStrictEqual(geoeffnetNr(u), ["1x7", "film"]);
});

test("P-015 Autoplay an: Abbruch mit Zurück/Stopp im Player -> nichts; Position wie bisher gesichert", async () => {
    const u = await mitAutoplay(true);
    const ar = serie(u, "Arcadia"), a1 = staffel(ar, 1), f1 = folgeE(ar, a1, 1);
    await starte(u, f1); await u.spiele(3, 40);
    u.ui.taste("zurueck", "down"); await u.lauf(60000);
    assert.strictEqual(u.ui.autoplayHinweis(), null);
    assert.deepStrictEqual(geoeffnetNr(u), ["1x1"]);
    await u.nd.fertig();
    assert.strictEqual(gespeichert(u.m).find((x) => x.schluessel === f1.datei.schluessel).position, 43);
    await starte(u, f1); u.ui.taste("stopp", "down"); await u.lauf(60000);
    assert.deepStrictEqual(geoeffnetNr(u), ["1x1", "1x1"]);
});

test("P-015 Autoplay an: Standby/TV-Aus während der Folge -> nichts, auch nach dem Aufwachen; Standby während des Hinweises bricht ab", async () => {
    const u = await mitAutoplay(true);
    const ar = serie(u, "Arcadia"), a1 = staffel(ar, 1);
    await starte(u, folgeE(ar, a1, 1));
    u.sichtbarkeit(false); await u.lauf(0); u.sichtbarkeit(true); await u.lauf(60000);
    assert.strictEqual(u.ui.autoplayHinweis(), null);
    assert.deepStrictEqual(geoeffnetNr(u), ["1x1"]);
    await bisEnde(u, folgeE(ar, a1, 1));
    assert.strictEqual(u.ui.autoplayHinweis(), "Nächste Folge: S1 · F2");
    u.sichtbarkeit(false); await u.lauf(0);
    assert.strictEqual(u.ui.autoplayHinweis(), null, "Standby bricht den Hinweis ab");
    u.sichtbarkeit(true); await u.lauf(60000);
    assert.deepStrictEqual(geoeffnetNr(u), ["1x1", "1x1"], "nach dem Aufwachen startet nichts");
});

test("P-015 Autoplay an: Formatfehler (Wiedergabefehler) -> verständliche Meldung wie bisher, kein Autoplay", async () => {
    const u = await mitAutoplay(true);
    const ar = serie(u, "Arcadia"), a1 = staffel(ar, 1);
    await starte(u, folgeE(ar, a1, 1));
    u.be.cb.fehler(); await u.lauf(0);
    u.ui.taste("ok", "down"); await u.lauf(60000);       // Fehlerdialog mit „Zurück“ schließen
    assert.strictEqual(u.ui.autoplayHinweis(), null);
    assert.deepStrictEqual(geoeffnetNr(u), ["1x1"]);
});

// ---------------------------------------------------------------- Tizen 5.5 / Chromium 69
test("P-015: neue und geänderte Dateien bleiben ES5 (kein let/const/=>/Template-Literale/?./??); autoplay.js vor app.js eingebunden; CSS ohne gap/inset/aspect-ratio", () => {
    for (const f of ["app/js/ui/autoplay.js", "app/js/ui/app.js", "app/js/kern/nutzerdaten.js", "app/js/start.js"]) {
        const s = lies(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""');
        assert.doesNotMatch(s, /\b(?:let|const|class)\s|=>|`|\?\.[a-zA-Z_$[(]|\?\?/, f);
    }
    for (const f of ["app/index.html", "tests/ui/vorschau.html"]) {
        const h = lies(f); const i = h.indexOf("ui/autoplay.js"); assert.ok(i > 0, f); assert.ok(i < h.indexOf("ui/app.js"), f);
    }
    const css = lies("app/css/app.css"), p15 = css.slice(css.indexOf("/* P-015"));
    assert.ok(p15.length > 200);
    assert.doesNotMatch(p15.replace(/\/\*[\s\S]*?\*\//g, ""), /(^|[;{\s])gap\s*:|\binset\s*:|aspect-ratio/);
    assert.match(p15, /\.einst-zeile\.f\{background:#f2b33d;color:#141414;-webkit-text-fill-color:#141414\}/);
    assert.match(css, /\.nav span\.fn,\.nav span\.on\.fn\{color:#141414;-webkit-text-fill-color:#141414;background:#f2b33d/, "Fokus des Zahnrads = Fokus der Leiste");
});
