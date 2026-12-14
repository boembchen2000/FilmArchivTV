"use strict";
// M5-Abnahme (Wiedergabe und Verlauf): Positionssicherung, Wiederherstellung nach hartem Abbruch / Standby, Weiterschauen,
// nächste Folge bei Lücken, kein Autoplay, verständliche Formatfehler. Echte Datei- und Ordnernamen der Platten (tests/ui/testdaten.js).
// Simuliert werden nur AVPlay (Backend) und tizen.filesystem (mockfs, nur wgt-private); der App-Code bleibt unverändert.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const speicher = require("../app/js/kern/speicher.js");
const { nutzerdaten } = require("../app/js/kern/nutzerdaten.js");
const mockfs = require("./hilfen/mockfs.js");
const domHilfe = require("./hilfen/dom.js");

const MODULE = ["kern/serienerkennung.js", "kern/katalog.js", "ui/format.js", "ui/fokus.js", "ui/auffrischen.js", "ui/modell.js", "ui/suche.js", "ui/ansichten.js",
    "player/spulen.js", "player/letterbox.js", "player/formate.js", "player/steuerung.js", "player/playeransicht.js", "ui/app.js"];

/** App mit virtueller Uhr, Sichtbarkeits-Ereignis, Backend-Attrappe und echter Nutzerdaten-Speicherung (mockfs = wgt-private). */
function umgebung(opts) {
    opts = opts || {};
    const m = opts.m || mockfs([]);
    const env = domHilfe.umgebung();
    let jetzt = opts.start || 1797200000000, nr = 0;
    const uhren = [], sichtbar = [], elemente = [], sicherungen = [];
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
    const lade = (f) => vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx, { filename: f });
    lade("tests/ui/testdaten.js");
    MODULE.forEach((f) => lade("app/js/" + f));
    const nd = nutzerdaten(speicher(m.fs));
    const daten = nd.laden();
    const be = { log: [], cb: null,
        oeffne(uri, r, cb) { be.log.push(["oeffne", uri]); be.cb = cb; },
        spiele() { be.log.push(["spiele"]); }, pause() { be.log.push(["pause"]); },
        springe(s, ok, err) { be.log.push(["springe", s]); if (opts.springeFehler) err(); else ok(); },
        schliesse() { be.log.push(["schliesse"]); } };
    const geoeffnet = [];
    const modell = ctx.FATV.modell.baue(ctx.FATV_TESTDATEN.cache, daten.verlauf);
    const ui = ctx.FATV.oberflaeche(env.wurzel, modell, {
        liste: [],
        verlaufGeaendert: (v) => { const k = v[0]; sicherungen.push({ zeit: jetzt, schluessel: k && k.schluessel, position: k && k.position }); nd.speichereVerlauf(JSON.parse(JSON.stringify(v))); },
        playerQuelle: { backend: () => be, uri: (e) => { geoeffnet.push(e); return opts.uriFehler ? Promise.reject(new Error(opts.uriFehler)) : "file:///opt/media/USBDriveA1/" + ctx.FATV.playeransicht.dateiVon(e).pfad; } }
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
    /** spielt sek Sekunden ab (AVPlay meldet jede Sekunde die Zeit) */
    async function spiele(ab, sek) { for (let t = 1; t <= sek; t++) { await lauf(1000); be.cb.zeit(ab + t); } }
    function sichtbarkeit(s) { doc.hidden = !s; sichtbar.slice().forEach((f) => f()); }
    const player = () => elemente.filter((e) => e.klassen.has("player")).pop();
    const zahl = (art) => be.log.filter((x) => x[0] === art).length;
    return { m, ui, ctx, nd, be, lauf, spiele, sichtbarkeit, player, zahl, geoeffnet, sicherungen, A: ctx.FATV.ansichten, jetzt: () => jetzt };
}
const gespeichert = (m) => nutzerdaten(speicher(m.fs)).laden().verlauf;
function film(u, re) { for (const g of u.ui.modell.genres) for (const f of g.filme) if (re.test(f.titel)) return f; throw new Error("Film fehlt: " + re); }
function serie(u, name) { const s = u.ui.modell.serien.find((x) => x.name === name); if (!s) throw new Error("Serie fehlt: " + name); return s; }
function staffel(se, nr) { return se.staffeln.find((s) => s.staffel === nr); }
function folgeE(se, st, nr) { const fo = st.folgen.find((f) => f.folge === nr); return { art: "folge", serie: se, staffel: st, folge: fo, datei: fo.dateien[0] }; }
async function bisEnde(u, eintrag, dauer) {           // Folge vollständig ansehen (AVPlay meldet onstreamcompleted)
    u.ui.abspielen(eintrag, 0); await u.lauf(0); u.be.cb.bereit(dauer); await u.lauf(0);
    await u.spiele(0, 3); u.be.cb.ende(); await u.lauf(0);
}
/** Folgenauswahl öffnen und OK drücken (ohne Navigation = Vorauswahl der App); liefert die gestartete Datei. */
async function vorauswahl(u, se, stIndex) {
    const a = u.A.folgen(u.ui, { serie: se, staffel: stIndex });
    const vor = u.geoeffnet.length;
    a.taste("ok"); await u.lauf(0);
    assert.strictEqual(u.geoeffnet.length, vor + 1, "OK startet genau eine Wiedergabe");
    const e = u.geoeffnet[u.geoeffnet.length - 1];
    u.be.cb.bereit(e.datei.dauer || 2500); await u.lauf(0);
    u.ui.taste("zurueck", "down"); await u.lauf(0);     // Player beenden
    return e;
}

// ---------------------------------------------------------------- Kriterium: höchstens ein Sicherungsintervall Verlust
test("M5-1/3: Zwischenstand alle 30 s in wgt-private; harter Abbruch (was_kill, Strom weg) verliert höchstens ein Intervall; nach Neustart springt 'Fortsetzen ab' an die gesicherte Stelle", async () => {
    const u = umgebung();
    const f = film(u, /^Bright$/);
    u.ui.abspielen({ art: "film", film: f }, 0); await u.lauf(0);
    assert.deepStrictEqual(u.be.log[0], ["oeffne", "file:///opt/media/USBDriveA1/SciFi/Bright.mp4"]);
    u.be.cb.bereit(5400); await u.lauf(0);
    assert.strictEqual(u.zahl("spiele"), 1);
    await u.spiele(0, 125);
    // Abbruch OHNE beenden() (wie was_kill / Netzstecker): nur die Zwischenstände zählen
    const r = await u.nd.fertig();
    assert.strictEqual(r.ok, true);
    const z = u.sicherungen.filter((s) => s.schluessel === f.schluessel);
    assert.ok(z.length >= 4, "mindestens 4 Zwischenstände in 125 s, waren " + z.length);
    for (let i = 1; i < z.length; i++) { const d = z[i].zeit - z[i - 1].zeit; assert.ok(d >= 30000 && d <= 31000, "Intervall " + d + " ms"); }
    const e = gespeichert(u.m).find((v) => v.schluessel === f.schluessel);
    assert.ok(e, "Position in wgt-private/verlauf-v1.json");
    assert.ok(125 - e.position <= 31, "Verlust " + (125 - e.position) + " s > ein Intervall");
    assert.ok([...u.m.dateien.keys()].every((p) => p.startsWith("wgt-private/")), "geschrieben nur in wgt-private");
    // App-Neustart: neue Instanz liest dieselbe Datei, Filmdetails -> 'Fortsetzen ab'
    const u2 = umgebung({ m: u.m });
    const f2 = film(u2, /^Bright$/);
    const d = u2.A.filmdetails(u2.ui, { film: f2 });
    assert.match(d.html, new RegExp("Fortsetzen ab " + u2.ctx.FATV.format.zeit(e.position)));
    d.aktion(0, 0); await u2.lauf(0); u2.be.cb.bereit(5400); await u2.lauf(0);
    assert.deepStrictEqual(u2.be.log.filter((x) => x[0] !== "oeffne").slice(0, 2), [["springe", e.position], ["spiele"]], "erst an die Stelle springen, dann spielen");
});

// ---------------------------------------------------------------- Standby / TV-Aus
test("M5-2: Standby (visibilitychange hidden) beendet sofort, sichert die exakte Stelle ohne Verlust und spielt danach NICHT von selbst weiter", async () => {
    const u = umgebung();
    const f = film(u, /^Bright$/);
    u.ui.abspielen({ art: "film", film: f }, 0); await u.lauf(0); u.be.cb.bereit(5400); await u.lauf(0);
    await u.spiele(0, 47);
    u.sichtbarkeit(false); await u.lauf(0);
    assert.ok(u.zahl("schliesse") >= 1, "AVPlay geschlossen");
    await u.nd.fertig();
    assert.strictEqual(gespeichert(u.m).find((v) => v.schluessel === f.schluessel).position, 47, "kein Verlust beim Standby");
    const vorher = u.zahl("spiele");
    u.sichtbarkeit(true); await u.lauf(60000);
    assert.strictEqual(u.zahl("spiele"), vorher, "kein automatisches Weiterspielen nach dem Aufwachen");
    assert.strictEqual(u.zahl("oeffne"), 1);
});

// ---------------------------------------------------------------- Weiterschauen und nächste Folge
test("M5-4: Weiterschauen zeigt die angefangene Stelle (gesehene Folgen > 95 % nicht); nach einer fertigen Folge wählt die Folgenauswahl die nächste Folge vor", async () => {
    const u = umgebung();
    const f = film(u, /^Bright$/);
    u.ui.abspielen({ art: "film", film: f }, 0); await u.lauf(0); u.be.cb.bereit(5400); await u.lauf(0);
    await u.spiele(0, 40); u.ui.taste("zurueck", "down"); await u.lauf(0);
    const se = serie(u, "Zoo"), st = staffel(se, 1);
    const nums = st.folgen.map((x) => x.folge);
    await u.lauf(1000);
    await bisEnde(u, folgeE(se, st, nums[0]), 2500);
    const v = u.ui.modell.verlauf;
    assert.strictEqual(v[0].schluessel, folgeE(se, st, nums[0]).datei.schluessel);
    assert.ok(v[0].position / v[0].dauer > 0.95, "Folgenende = gesehen");
    const start = u.A.start(u.ui);
    assert.match(start.html, /Weiterschauen · zuletzt gesehen/);
    assert.match(start.html, /Bright/, "Weiterschauen-Hero ist der angefangene Film, nicht die fertige Folge");
    const e = await vorauswahl(u, se, se.staffeln.indexOf(st));
    assert.strictEqual(e.folge.folge, nums[1], "nächste vorhandene Folge vorgewählt");
    assert.ok(!u.be.log.slice(-4).some((x) => x[0] === "springe"), "neue Folge beginnt am Anfang");
    await u.nd.fertig();
    assert.ok(gespeichert(u.m).some((x) => x.schluessel === f.schluessel && x.position === 40), "Film-Position bleibt gespeichert");
});

// ---------------------------------------------------------------- Autoplay
test("M5-5: nach dem Folgenende startet nichts automatisch (kein Autoplay); abgespielt wird nur nach OK", async () => {
    const u = umgebung();
    const se = serie(u, "Zoo"), st = staffel(se, 1);
    await bisEnde(u, folgeE(se, st, st.folgen[0].folge), 2500);
    await u.lauf(120000);
    assert.strictEqual(u.zahl("oeffne"), 1, "keine nächste Folge von selbst");
});

// ---------------------------------------------------------------- Lücken in Folgen (echte Lücken aus dem Plattenbestand)
test("M5-6: Lücken (Arcadia S1: 1,2,7; Blindspot S1: 1,7,10,14) führen nicht zu falschen Sprüngen: nach F2 folgt F7, nach F7 F10; die letzte Folge bleibt die letzte", async () => {
    const u = umgebung();
    const ar = serie(u, "Arcadia"), a1 = staffel(ar, 1);
    assert.deepStrictEqual([...a1.folgen.map((x) => x.folge)], [1, 2, 7]);
    assert.match(u.A.serie(u.ui, { serie: ar }).html, /Vorhanden: Folgen 1, 2, 7/);
    await bisEnde(u, folgeE(ar, a1, 2), 2500);
    assert.strictEqual((await vorauswahl(u, ar, ar.staffeln.indexOf(a1))).folge.folge, 7, "nach F2 die vorhandene F7, keine Phantom-F3");
    await u.lauf(1000);
    await bisEnde(u, folgeE(ar, a1, 7), 2500);
    const e = await vorauswahl(u, ar, ar.staffeln.indexOf(a1));
    assert.strictEqual(e.folge.folge, 7, "letzte Folge: kein Sprung in eine andere Staffel/zum Anfang");
    assert.strictEqual(e.staffel, a1);
    const bs = serie(u, "Blindspot"), b1 = staffel(bs, 1);
    assert.deepStrictEqual([...b1.folgen.map((x) => x.folge)], [1, 7, 10, 14]);
    await u.lauf(1000);
    await bisEnde(u, folgeE(bs, b1, 7), 2500);
    assert.strictEqual((await vorauswahl(u, bs, bs.staffeln.indexOf(b1))).folge.folge, 10);
});

// ---------------------------------------------------------------- Formatfehler verständlich
test("M5-7: AVPlay-Fehler, nicht angeschlossene Platte und unbekanntes Format erscheinen als verständlicher Dialog ohne Fehlercode; die gespeicherte Stelle bleibt", async () => {
    const u = umgebung();
    const f = film(u, /^Bright$/);
    u.ui.abspielen({ art: "film", film: f }, 0); await u.lauf(0); u.be.cb.bereit(5400); await u.lauf(0);
    await u.spiele(0, 40); u.ui.taste("zurueck", "down"); await u.lauf(0);
    // Laufzeitfehler des Players beim Fortsetzen (z. B. beschädigte Datei)
    u.ui.abspielen({ art: "film", film: f }, 40); await u.lauf(0);
    u.be.cb.fehler("PLAYER_ERROR_NOT_SUPPORTED_FORMAT"); await u.lauf(0);
    let p = u.player();
    const html = p.querySelector(".p-fehler").innerHTML;
    assert.match(html, /<h2>Kann nicht abgespielt werden<\/h2>/);
    assert.match(html, /Diese Datei konnte nicht abgespielt werden \(H\.264\)\. Die Datei ist evtl\. beschädigt oder nutzt ein nicht unterstütztes Format\./);
    assert.match(html, /SciFi\/Bright\.mp4/, "Dateipfad wird genannt");
    assert.doesNotMatch(html, /PLAYER_ERROR/, "kein roher Fehlercode");
    u.ui.taste("ok", "down"); await u.lauf(0);
    await u.nd.fertig();
    assert.strictEqual(gespeichert(u.m).find((v) => v.schluessel === f.schluessel).position, 40, "Fehler überschreibt die Stelle nicht");
    // Platte nicht angeschlossen (Meldung aus start.js dateiUri)
    const u2 = umgebung({ uriFehler: "Die Filmplatte ist nicht angeschlossen." });
    u2.ui.abspielen({ art: "film", film: film(u2, /^Bright$/) }, 0); await u2.lauf(0);
    assert.match(u2.player().querySelector(".p-fehler").innerHTML, /Die Filmplatte ist nicht angeschlossen\./);
    assert.strictEqual(u2.zahl("oeffne"), 0);
    // nicht unterstütztes Containerformat / Codec: Dialog ohne Backend-Aufruf (Ergänzung zu player.test.js)
    const fo = u2.ctx.FATV.formate;
    assert.match(fo.pruefe({ pfad: "SciFi/Bright.mkv" }).fehlertext, /Das Dateiformat \.mkv wird nicht unterstützt \(nur MP4\)\./);
    assert.match(fo.pruefe({ pfad: "SciFi/Bright.mp4", video: { codec: "vp09" } }).fehlertext, /Bildformat VP9 wird hier nicht unterstützt/);
});

// ---------------------------------------------------------------- Befund (bekannt, offen): Serienseite nach fertiger Folge
test("M5-Befund B1: Serienseite bietet nach einer fertig gesehenen Folge die nächste Folge an statt 'Fortsetzen' der fertigen", { todo: "offen – Serienseite zeigt 'Fortsetzen' der gesehenen Folge (startet sie von vorn)" }, async () => {
    const u = umgebung();
    const ar = serie(u, "Arcadia"), a1 = staffel(ar, 1);
    await bisEnde(u, folgeE(ar, a1, 2), 2500);
    const html = u.A.serie(u.ui, { serie: ar }).html;
    assert.doesNotMatch(html, /Fortsetzen: S1 · F2/);
});
