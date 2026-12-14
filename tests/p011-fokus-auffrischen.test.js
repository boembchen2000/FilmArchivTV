"use strict";
// P-011: Genre-Knöpfe sichtbar fokussiert, Infozeile leer bei Genre-Fokus, Auffrischen ohne Neuaufbau (Fokus/Scrollposition bleiben),
// kürzere Scroll-Übergänge, Diagnoseanzeige entfernt.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const domHilfe = require("./hilfen/dom.js");
const auff = require("../app/js/ui/auffrischen.js");
const lies = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

// ---------------------------------------------------------------- Quelltext und CSS
test("CSS: Genre-Knopf im Fokus (.chip.f) bernstein #f2b33d mit dunkler Schrift #141414, auch per text-fill; fokusFarbe setzt es zusätzlich inline", () => {
    const css = lies("app/css/app.css");
    assert.match(css, /\.chip\.f\{background:#f2b33d;color:#141414;-webkit-text-fill-color:#141414;border-color:#f2b33d\}/);
    assert.match(lies("app/js/ui/app.js"), /else if \(k\.contains\("chip"\)\) faerbe\(el, "#f2b33d", "#141414"\);/);
});

test("CSS: Scroll-Übergänge von .zeilen und .reihe nur noch .08s (vorher .18s)", () => {
    const css = lies("app/css/app.css");
    assert.match(css, /\.zeilen\{[^}]*transition:transform \.08s ease-out\}/);
    assert.match(css, /\.reihe\{[^}]*transition:transform \.08s ease-out/);
    assert.doesNotMatch(css, /\.(?:zeilen|reihe)\{[^}]*\.18s/);
});

test("Diagnoseanzeige (fokusDiag/fokusdiag/diagInfo) ist vollständig entfernt; Statuszeile bleibt", () => {
    for (const f of ["app/js/ui/app.js", "app/js/start.js", "app/css/app.css", "app/js/ui/ansichten.js", "app/index.html"]) assert.doesNotMatch(lies(f), /fokusdiag|fokusDiag|diagInfo|Diagnose \(vorübergehend\)/i, f);
    assert.match(lies("app/js/ui/app.js"), /id="einlesestatus"/);
    // P-014: "wiederverwendet" steht weiter während des Einlesens in der Statuszeile (einlesen.js), hält sie nach dem Ende aber nicht mehr fest (start.js)
    assert.match(lies("app/js/kern/einlesen.js"), /wiederverwendet/);
    assert.doesNotMatch(lies("app/js/start.js"), /BLEIBT = \/[^\n]*wiederverwendet/);
});

test("Neues Modul auffrischen.js ist in index.html und der Vorschau vor app.js eingebunden; ES5 (keine let/const/Pfeile/Template-Literale)", () => {
    for (const f of ["app/index.html", "tests/ui/vorschau.html"]) {
        const h = lies(f); const i = h.indexOf("ui/auffrischen.js"); assert.ok(i > 0, f); assert.ok(i < h.indexOf("ui/app.js"), f);
    }
    for (const f of ["app/js/ui/auffrischen.js", "app/js/ui/app.js", "app/js/ui/ansichten.js"]) {
        const s = lies(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
        assert.doesNotMatch(s, /\b(?:let|const)\s|=>|`/, f);
    }
});

// ---------------------------------------------------------------- reine Planung
const P = (id, inner) => '<div class="poster" data-f="' + id + '">' + inner + "</div>";
const T = (id, inner) => '<div class="tile" data-zeile="0" data-f="' + id + '" style="width:384px;height:216px">' + inner + "</div>";
const rahmen = (kacheln, titel) => '<div class="rowlabel">' + (titel || "Abenteuer") + '</div><div class="reihe" data-reihe="1">' + kacheln + "</div>";
const PH = '<div class="ph" style="background:red"><div class="t">A</div><div class="m">x</div></div>';

test("plane: gleiches HTML -> gleich; nur neues Titelbild (Platzhalter -> Bild) -> teile/innen; nur andere Bildquelle -> teile/bild (entschärft)", () => {
    const alt = rahmen(P("1-0", PH) + P("1-1", PH));
    assert.deepStrictEqual(auff.plane(alt, alt), { art: "gleich", teile: [], hero: null });
    const bild = '<img data-src="wgt-private/cover/a.jpg" alt="">';
    const p1 = auff.plane(alt, rahmen(P("1-0", PH) + P("1-1", bild)));
    assert.strictEqual(p1.art, "teile"); assert.deepStrictEqual(p1.teile, [{ key: "1-1", art: "innen", html: bild }]);
    const p2 = auff.plane(rahmen(P("1-0", bild)), rahmen(P("1-0", '<img data-src="cover-vorab/filme/b&amp;c.jpg" alt="">')));
    assert.deepStrictEqual(p2.teile, [{ key: "1-0", art: "bild", src: "cover-vorab/filme/b&c.jpg" }]);
});

test("plane: verschachtelte Kachel (Beschriftung, Fortschrittsbalken) wird korrekt abgegrenzt; nur der Balken anders -> innen dieser Kachel", () => {
    const inner = (w) => '<img data-src="a.jpg" alt=""><div class="cap">T<small>u</small></div><div class="prog"><i style="width:' + w + '%"></i></div>';
    const alt = rahmen(T("0-0", inner(3)) + T("0-1", inner(5)));
    const p = auff.plane(alt, rahmen(T("0-0", inner(3)) + T("0-1", inner(9))));
    assert.strictEqual(p.art, "teile"); assert.strictEqual(p.teile.length, 1);
    assert.strictEqual(p.teile[0].key, "0-1"); assert.strictEqual(p.teile[0].art, "innen"); assert.match(p.teile[0].html, /width:9%/);
});

test("plane: neue/entfallene Kachel, anderer Text im Gerüst, anderer Kachelrahmen, doppelte Schlüssel, unausgeglichene div -> neu", () => {
    const alt = rahmen(P("1-0", PH) + P("1-1", PH));
    assert.strictEqual(auff.plane(alt, rahmen(P("1-0", PH) + P("1-1", PH) + P("1-2", PH))).art, "neu");
    assert.strictEqual(auff.plane(alt, rahmen(P("1-0", PH))).art, "neu");
    assert.strictEqual(auff.plane(alt, rahmen(P("1-0", PH) + P("1-1", PH), "Action")).art, "neu");
    assert.strictEqual(auff.plane(rahmen(T("0-0", PH)), rahmen('<div class="tile" data-zeile="0" data-f="0-0" style="width:500px;height:216px">' + PH + "</div>")).art, "neu");
    assert.strictEqual(auff.plane(alt, rahmen(P("1-0", PH) + P("1-0", PH))).art, "neu");
    assert.strictEqual(auff.plane(alt, '<div class="poster" data-f="1-0"><div>').art, "neu");
});

test("plane: Titelbild der Startseite (hero-bild) nur andere Quelle -> hero; Bild neu hinzugekommen -> neu", () => {
    const rest = (h) => (h ? '<img class="hero-bild" data-src="' + h + '" alt="">' : "") + '<div id="hero">Titel</div>';
    const p = auff.plane(rest("a.jpg") + rahmen(P("1-0", PH)), rest("b.jpg") + rahmen(P("1-0", PH)));
    assert.strictEqual(p.art, "teile"); assert.strictEqual(p.hero, "b.jpg"); assert.deepStrictEqual(p.teile, []);
    assert.strictEqual(auff.plane(rest(null) + rahmen(P("1-0", PH)), rest("b.jpg") + rahmen(P("1-0", PH))).art, "neu");
});

// ---------------------------------------------------------------- Oberfläche mit Attrappen-DOM
function appUmgebung(extra) {
    const env = domHilfe.umgebung();
    const ctx = { console, Date, Promise, JSON, document: env.document, setTimeout: env.timer.setTimeout, setInterval: env.timer.setInterval, clearTimeout: env.timer.clearTimeout };
    ctx.window = ctx; ctx.FATV = {};
    vm.createContext(ctx);
    const lade = (f) => vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx, { filename: f });
    lade("tests/ui/testdaten.js");
    for (const f of ["kern/serienerkennung.js", "kern/katalog.js", "ui/format.js", "ui/fokus.js", "ui/auffrischen.js", "ui/modell.js", "ui/suche.js", "ui/ansichten.js",
        "player/spulen.js", "player/letterbox.js", "player/formate.js", "player/steuerung.js", "player/playeransicht.js", "ui/app.js"]) lade("app/js/" + f);
    const d = Object.getOwnPropertyDescriptor(env.wurzel, "innerHTML"); const zaehler = { n: 0 };
    Object.defineProperty(env.wurzel, "innerHTML", { get: d.get, set(v) { zaehler.n++; d.set.call(this, v); }, configurable: true });
    const cache = JSON.parse(JSON.stringify(ctx.FATV_TESTDATEN.cache));
    const baue = (c) => ctx.FATV.modell.baue(c, ctx.FATV_TESTDATEN.verlauf);
    const ui = ctx.FATV.oberflaeche(env.wurzel, baue(cache), Object.assign({ liste: [] }, extra || {}));
    ui.wurzelAnsicht("filme"); zaehler.n = 0;
    return { ui, env, ctx, cache, baue, zaehler, w: env.wurzel };
}
const klon = (o) => JSON.parse(JSON.stringify(o));
const abenteuer = (c) => c.platten["filme-test"].dateien.filter((x) => /^Abenteuer\//.test(x.pfad));

test("Infozeile (.fokusinfo) wird leer, sobald der Fokus in der Genre-Leiste ist", () => {
    const a = appUmgebung();
    const info = domHilfe.neuesElement("div", a.env.reg);
    const orig = a.env.document.getElementById, origAlle = a.env.document.querySelectorAll;
    a.env.document.getElementById = (id) => (id === "info1" ? info : orig.call(a.env.document, id));
    a.env.document.querySelectorAll = (sel) => (sel === ".fokusinfo" ? [info] : origAlle.call(a.env.document, sel));
    a.ui.setzeFokus(1, 0);
    assert.match(info.innerHTML, /<b>.+<\/b>/, "bei einem Film steht die Infozeile da");
    a.ui.setzeFokus(0, 0);
    assert.strictEqual(info.innerHTML, "", "Genre-Leiste: Infozeile leer");
    assert.ok(a.w.querySelector('[data-f="0-0"]').classList.contains("f"), "Genre-Knopf trägt die Fokusklasse f");
});

test("Genre-Leiste scrollt nach den gemessenen Maßen der (unterschiedlich breiten) Knöpfe", () => {
    const a = appUmgebung();
    const reihe = { style: {}, getBoundingClientRect: () => ({ left: 96, width: 3000 }) };
    let chipLinks = 96 + 2500;
    const chip = { getBoundingClientRect: () => ({ left: chipLinks, width: 200 }) };
    const orig = a.env.document.querySelector;
    a.env.document.querySelector = (sel) => (sel === '[data-reihe="0"]' ? reihe : /^\[data-f="0-/.test(sel) ? chip : orig.call(a.env.document, sel));
    a.ui.setzeFokus(0, 15);
    assert.strictEqual(reihe.style.transform, "translateX(-" + (2500 + 200 - 1728) + "px)", "Knopf rechts außerhalb -> so weit, dass er am rechten Rand sichtbar ist");
    chipLinks = 96 + 100;
    a.ui.setzeFokus(0, 1);
    assert.strictEqual(reihe.style.transform, "translateX(-100px)", "Knopf links außerhalb -> an den linken Rand");
});

test("Auffrischen mit gleichem Aufbau: kein Neuaufbau, Modell getauscht, Fokus bleibt, kein Timer", () => {
    const a = appUmgebung();
    a.ui.setzeFokus(1, 1);
    const m2 = a.baue(klon(a.cache));
    a.ui.neuesModell(m2, true);
    assert.strictEqual(a.zaehler.n, 0); assert.strictEqual(a.ui.modell, m2);
    assert.ok(a.w.querySelector('[data-f="1-1"]').classList.contains("f"));
    assert.strictEqual(a.env.timer.anzahl(), 0);
});

test("Auffrischen: neues Titelbild wird nur in die vorhandene Kachel eingetragen (kein Neuaufbau, Fokus bleibt); später andere Quelle -> nur src", () => {
    const a = appUmgebung();
    const alt = a.ui.modell;
    const c1 = klon(a.cache); const f = abenteuer(c1)[0]; delete f.vorab; f.cover = "wgt-private/cover/neu1.jpg";
    const m1 = a.baue(c1);
    const s = m1.genres[0].filme.findIndex((x) => x.pfad === f.pfad);
    assert.ok(s >= 0 && m1.genres[0].filme[s].bild === "wgt-private/cover/neu1.jpg");
    a.ui.setzeFokus(1, 2);
    a.ui.neuesModell(m1, true);
    assert.strictEqual(a.zaehler.n, 0, "kein Neuaufbau"); assert.strictEqual(a.ui.modell, m1); assert.notStrictEqual(a.ui.modell, alt);
    const kachel = a.w.querySelector('[data-f="1-' + s + '"]');
    assert.match(kachel.innerHTML, /<img data-src="wgt-private\/cover\/neu1\.jpg"/);
    assert.ok(a.w.querySelector('[data-f="1-2"]').classList.contains("f"), "Fokus bleibt");
    assert.strictEqual(a.env.timer.anzahl(), 0);
    // nur die Quelle ändert sich
    const c2 = klon(c1); abenteuer(c2).find((x) => x.pfad === f.pfad).cover = "wgt-private/cover/neu2.jpg";
    a.ui.neuesModell(a.baue(c2), true);
    assert.strictEqual(a.zaehler.n, 0);
    assert.strictEqual(a.w.querySelector('[data-f="1-' + s + '"]').querySelector("img").src, "wgt-private/cover/neu2.jpg");
    // Aktionen zeigen auf das neue Modell: OK öffnet die Details des Films aus dem neuen Modell
    a.ui.setzeFokus(1, s); a.ui.taste("ok", "down");
    assert.ok(a.zaehler.n >= 1, "OK öffnet die Details (Neuzeichnen der Unterseite)");
});

test("Auffrischen bei geändertem Aufbau (neuer Titel): Neuaufbau wird aufgeschoben, bis ca. 2,5 s keine Taste gedrückt wurde; Fokus und Reihenverschiebung bleiben", () => {
    let uhr = 1000000, aufrufe = 0;
    const a = appUmgebung({ jetzt: () => { aufrufe++; return (uhr += 1000); } });
    const alt = a.ui.modell;
    const docCache = {}, docOrig = a.env.document.querySelector;   // die Attrappe liefert sonst bei jedem Aufruf ein neues Element
    a.env.document.querySelector = (sel) => docCache[sel] || (docCache[sel] = docOrig.call(a.env.document, sel));
    a.ui.setzeFokus(1, 8);
    assert.strictEqual(docCache['[data-reihe="1"]'].style.transform, "translateX(-354px)");
    a.ui.taste("links", "down");                                  // Fokus 1-7, letzte Taste jetzt
    const c = klon(a.cache);
    c.platten["filme-test"].dateien.push({ pfad: "Abenteuer/Zusatz Film.mp4", bytes: 1, geaendert: 1700000000000, ordnung: 9999, video: { codec: "avc1", breite: 1280, hoehe: 720, par: "1:1", dar: "16:9", seitenverhaeltnis: 1.78 }, dauer: 5400 });
    const m3 = a.baue(c);
    a.ui.neuesModell(m3, true);
    assert.strictEqual(a.zaehler.n, 0, "sofort kein Neuaufbau"); assert.strictEqual(a.ui.modell, alt, "Modell noch das alte (Ansicht und Modell bleiben zusammen)");
    assert.strictEqual(a.env.timer.anzahl(), 1, "genau ein Prüf-Timer");
    const vorher = aufrufe;
    a.env.timer.lauf();
    assert.strictEqual(a.zaehler.n, 1, "nach Ruhe genau ein Neuaufbau"); assert.strictEqual(a.ui.modell, m3);
    assert.ok(aufrufe - vorher >= 3, "es wurde mehrfach geprüft und gewartet (Uhr: " + (aufrufe - vorher) + " Prüfungen)");
    assert.ok(a.w.querySelector('[data-f="1-7"]').classList.contains("f"), "Fokus bleibt auf 1-7");
    assert.strictEqual(a.w.querySelector('[data-reihe="1"]').style.transform, "translateX(-354px)", "Verschiebung der Reihe übernommen (nicht neu berechnet)");
    assert.strictEqual(a.env.timer.anzahl(), 0);
    assert.ok(/Abenteuer.*12 Filme/.test(a.w.innerHTML.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")) || /12 Filme/.test(a.w.innerHTML), "neuer Titel ist sichtbar");
});

test("Auffrischen in einer Unterseite: nur das Modell wird getauscht (kein Neuzeichnen, kein Timer); Zurück zeigt dann das neue Modell", () => {
    const a = appUmgebung();
    a.ui.oeffne("filmdetails", { film: a.ui.modell.genres[0].filme[0] });
    a.zaehler.n = 0;
    const c = klon(a.cache);
    c.platten["filme-test"].dateien.push({ pfad: "Abenteuer/Zusatz Film.mp4", bytes: 1, geaendert: 1700000000000, ordnung: 9999, video: { codec: "avc1", breite: 1280, hoehe: 720, par: "1:1", dar: "16:9", seitenverhaeltnis: 1.78 }, dauer: 5400 });
    const m = a.baue(c);
    a.ui.neuesModell(m, true);
    assert.strictEqual(a.zaehler.n, 0); assert.strictEqual(a.ui.modell, m); assert.strictEqual(a.env.timer.anzahl(), 0);
    a.ui.taste("zurueck", "down");
    assert.ok(/12 Filme/.test(a.w.innerHTML), "Filmübersicht zeigt den neuen Titel");
});
