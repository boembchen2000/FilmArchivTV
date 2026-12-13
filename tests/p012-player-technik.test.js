"use strict";
// P-012: Abspielzeit neben dem Abspielkopf, Technik-Knopf entfernt, schnelleres Vorspulen (Notbremse 2 s, keyup verlässlich, ×20-Start, Sprung nach 500 ms).
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const domHilfe = require("./hilfen/dom.js");
const sp = require("../app/js/player/spulen.js");
const { steuerung, NOTBREMSE, FESTLEGEN } = require("../app/js/player/steuerung.js");
const lies = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

// ---------------------------------------------------------------- Spulen
function aufbau() {
  const log = []; let t = 0; const timer = [];
  const uhr = { setTimeout: (f, ms) => { timer.push({ f, bis: t + ms, id: timer.length + 1 }); return timer.length; }, clearTimeout: (id) => { const x = timer.find((y) => y.id === id); if (x) x.f = null; } };
  const lauf = (ms) => { const ziel = t + ms; for (;;) { const n = timer.filter((x) => x.f && x.bis <= ziel).sort((a, b) => a.bis - b.bis)[0]; if (!n) break; t = Math.max(t, n.bis); const f = n.f; n.f = null; f(); } t = ziel; };
  let cb;
  const backend = { oeffne: (u, r, c) => { cb = c; }, spiele: () => log.push("spiele"), pause: () => log.push("pause"), schliesse: () => log.push("schliesse"),
    springe: (s, ok) => { log.push("springe " + Math.round(s)); ok(); } };
  const st = steuerung(backend, { jetzt: () => t, uhr });
  lauf(1000);   // Uhr nicht bei 0 starten (echte Zeitstempel sind nie 0)
  st.starten("file:///a", 0, {}, { abspielbar: true }); cb.bereit(7200); cb.zeit(600);
  const tickBis = (ms) => { const ende = t + ms; while (t < ende) { lauf(100); st.tick(t); } };
  return { st, log, lauf, tickBis, zeit: () => t, spruenge: () => log.filter((l) => l.startsWith("springe")) };
}

test("Spulstrecken: nach 1 s ca. 14 s, nach 2 s ca. 70 s, nach 4 s ca. 8 min, nach 6 s ca. 25 min; Antippen bleibt 2 s", () => {
  assert.strictEqual(sp.SCHRITT, 2); assert.strictEqual(sp.strecke(0), 2); assert.strictEqual(sp.strecke(300), 2);
  const s1 = sp.strecke(1000), s2 = sp.strecke(2000), s4 = sp.strecke(4000), s6 = sp.strecke(6000);
  assert.ok(s1 >= 6 && s1 <= 20, "1 s: " + s1);
  assert.ok(s2 >= 60 && s2 <= 80, "2 s: " + s2);
  assert.ok(s4 >= 7 * 60 && s4 <= 9 * 60, "4 s: " + s4);
  assert.ok(s6 >= 23 * 60 && s6 <= 27 * 60, "6 s: " + s6);
  // P-013: keine Stufen mehr, stufenlose Kurve (siehe p013-spulkurve-zeitlabel.test.js)
});

test("Halten mit Tastenwiederholung 2 s: Ziel ca. 70 s weiter, ein einziger seekTo 500 ms nach dem Loslassen", () => {
  const a = aufbau();
  for (let i = 0; i < 20; i++) { a.st.taste("rechts", "down"); a.lauf(100); a.st.tick(a.zeit()); }
  a.st.taste("rechts", "up");
  const z = a.st.status().ziel; assert.ok(Math.abs(z - (600 + sp.strecke(2000))) < 1, "Ziel " + z);
  a.lauf(499); assert.strictEqual(a.spruenge().length, 0, "noch kein Sprung nach 499 ms");
  a.lauf(1); assert.deepStrictEqual(a.spruenge(), ["springe " + Math.round(z)]);
  a.lauf(3000); assert.strictEqual(a.spruenge().length, 1);
  assert.strictEqual(FESTLEGEN, 500);
});

test("Antippen: 2 s weiter, Sprung nach 500 ms (vorher 900 ms)", () => {
  const a = aufbau();
  a.st.taste("rechts", "down"); a.lauf(50); a.st.taste("rechts", "up");
  assert.strictEqual(Math.round(a.st.status().ziel), 602);
  a.lauf(499); assert.strictEqual(a.spruenge().length, 0);
  a.lauf(1); assert.deepStrictEqual(a.spruenge(), ["springe 602"]);
  assert.strictEqual(a.st.status().zustand, "spielt");
});

test("Halten ohne Wiederholungen, keyup nach 3 s: nach einem ersten keyup gibt es keine Zeitgrenze mehr; ein seekTo", () => {
  const a = aufbau();
  a.st.taste("rechts", "down"); a.lauf(50); a.st.taste("rechts", "up"); a.lauf(600);   // erstes keyup -> verlässlich
  assert.deepStrictEqual(a.spruenge(), ["springe 602"]); a.log.length = 0;
  a.st.taste("rechts", "down");                       // gehalten, das Gerät schickt KEINE Wiederholungen
  a.tickBis(2500);
  assert.ok(a.st.status().ziel > 602 + 60, "nach 2,5 s läuft das Spulen weiter (keine Notbremse): " + a.st.status().ziel);
  a.tickBis(500); a.st.taste("rechts", "up");
  const z = a.st.status().ziel; assert.ok(Math.abs(z - (602 + sp.strecke(3000))) < 1, "Ziel nach 3 s: " + z);
  a.lauf(500); assert.deepStrictEqual(a.spruenge(), ["springe " + Math.round(z)]);
  a.lauf(3000); assert.strictEqual(a.spruenge().length, 1, "nur ein seekTo");
});

test("Notbremse ohne jedes keyup: nach 2 s ohne Wiederholung gilt die Taste als losgelassen, dann ein einziger seekTo", () => {
  const a = aufbau();
  assert.strictEqual(NOTBREMSE, 2000);
  a.st.taste("rechts", "down");
  a.tickBis(2000); assert.strictEqual(a.st.status().stufe !== null, true, "bis 2 s noch gehalten");
  a.tickBis(100);                                    // > 2 s: losgelassen zum Zeitpunkt der letzten Taste
  assert.strictEqual(Math.round(a.st.status().ziel), 602); assert.strictEqual(a.st.status().stufe, null);
  a.tickBis(400); assert.strictEqual(a.spruenge().length, 0);
  a.tickBis(200); assert.deepStrictEqual(a.spruenge(), ["springe 602"]);
  a.tickBis(3000); assert.strictEqual(a.spruenge().length, 1);
});

test("Vorlauf-Taste (417) startet mit ×20, weiterer Druck ×60; Rücklauf (412) mit ×20; ein seekTo bei OK", () => {
  const ctx = { window: {} }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(lies("app/js/ui/fokus.js"), ctx);
  const T = ctx.FATV.fokus.TASTEN; assert.strictEqual(T[417], "vorlauf"); assert.strictEqual(T[412], "ruecklauf");
  const a = aufbau();
  a.st.taste(T[417], "down"); a.lauf(1000); a.st.tick(a.zeit());
  // P-013: Start ×20, danach beschleunigt die Kurve weiter (deshalb mehr als 20 s in der ersten Sekunde)
  const z1 = a.st.status().ziel; assert.ok(z1 > 620 && z1 < 670, "nach 1 s: " + z1); assert.match(a.st.status().stufe, /^▸▸ ×\d+$/);
  a.st.taste(T[417], "down"); a.lauf(1000); a.st.tick(a.zeit());
  const z2 = a.st.status().ziel; assert.ok(z2 - z1 > z1 - 600 + 30, "zweiter Druck deutlich schneller: " + (z2 - z1));
  a.st.taste("ok"); assert.deepStrictEqual(a.spruenge(), ["springe " + Math.round(z2)]);
  const b = aufbau(); b.st.taste(T[412], "down"); b.lauf(1000); b.st.tick(b.zeit());
  assert.ok(Math.abs((600 - b.st.status().ziel) - (z1 - 600)) < 0.01, "Rücklauf spiegelbildlich"); assert.match(b.st.status().stufe, /^◂◂ ×\d+$/);
});

// ---------------------------------------------------------------- Abspielzeit neben dem Kopf
function playerModul() {
  const ctx = { window: {} }; ctx.window = ctx; ctx.FATV = { format: {} }; vm.createContext(ctx);
  vm.runInContext(lies("app/js/player/playeransicht.js"), ctx); return ctx.FATV.playeransicht;
}
test("Abspielzeit: rechts neben dem Kopf, verdeckt ihn nicht und wandert mit (auch mit dem Spulziel)", () => {
  const pa = playerModul(), B = 1728, W = 120;
  let vorher = -1;
  for (const anteil of [0, 0.1, 0.25, 0.5, 0.8, 0.9]) {
    const p = pa.zeitPlatz(anteil, B, W), kopf = anteil * B;
    assert.strictEqual(p.seite, "rechts", "Anteil " + anteil);
    assert.strictEqual(p.left, Math.round(kopf + pa.KOPF_ABSTAND));
    assert.ok(p.left >= kopf + 14 + 6, "beginnt rechts neben Punkt und Ring");
    assert.ok(p.left + W <= B, "bleibt im Balken");
    assert.ok(p.left > vorher, "wandert mit"); vorher = p.left;
  }
});
test("Abspielzeit am rechten Rand: links neben dem Kopf, nie aus Balken/Bild", () => {
  const pa = playerModul(), B = 1728, W = 120;
  for (const anteil of [0.95, 0.99, 1, 1.2]) {
    const p = pa.zeitPlatz(anteil, B, W), kopf = Math.min(1, anteil) * B;
    assert.strictEqual(p.seite, "links", "Anteil " + anteil);
    assert.ok(p.left + W <= kopf - 14 - 6, "endet links vor Punkt und Ring"); assert.ok(p.left >= 0 && p.left + W <= B);
  }
  assert.strictEqual(pa.zeitPlatz(0, 0, 0).left, pa.KOPF_ABSTAND, "ohne Messwerte sinnvolle Ersatzmaße");
  assert.strictEqual(pa.zeitPlatz(-1, B, W).left, pa.KOPF_ABSTAND);
});
test("Abspielzeit: .p-pos sitzt im Balken, position:absolute, left in px aus zeitPlatz; Dauer bleibt rechts; ES5", () => {
  const q = lies("app/js/player/playeransicht.js"), css = lies("app/css/app.css");
  assert.match(q, /<b class="p-punkt"><\/b><span class="p-pos">0:00<\/span><\/div>/);
  assert.match(q, /<div class="p-zeiten"><span class="p-dauer"><\/span><\/div>/);
  assert.match(q, /zeitPlatz\(anteil, balken\.offsetWidth/); assert.match(q, /pos\.style\.left = platz\.left \+ "px"/);
  assert.match(css, /\.p-pos \{ position: absolute;[^}]*top: 50%;/);
  assert.match(css, /\.p-zeiten \{ display: flex; justify-content: flex-end;/);
  const s = q.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(s, /\b(?:let|const)\s|=>|`/);
  for (const f of ["app/js/player/spulen.js", "app/js/player/steuerung.js"]) assert.doesNotMatch(lies(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, ""), /\b(?:let|const)\s|=>|`/, f);
});

// ---------------------------------------------------------------- Technik-Knopf entfernt
function appUmgebung() {
  const env = domHilfe.umgebung();
  const ctx = { console, Date, Promise, JSON, document: env.document, setTimeout: env.timer.setTimeout, setInterval: env.timer.setInterval, clearTimeout: env.timer.clearTimeout };
  ctx.window = ctx; ctx.FATV = {}; vm.createContext(ctx);
  const lade = (f) => vm.runInContext(lies(f), ctx, { filename: f });
  lade("tests/ui/testdaten.js");
  for (const f of ["kern/serienerkennung.js", "kern/katalog.js", "ui/format.js", "ui/fokus.js", "ui/auffrischen.js", "ui/modell.js", "ui/suche.js", "ui/ansichten.js",
    "player/spulen.js", "player/letterbox.js", "player/formate.js", "player/steuerung.js", "player/playeransicht.js", "ui/app.js"]) lade("app/js/" + f);
  const ui = ctx.FATV.oberflaeche(env.wurzel, ctx.FATV.modell.baue(JSON.parse(JSON.stringify(ctx.FATV_TESTDATEN.cache)), ctx.FATV_TESTDATEN.verlauf), { liste: [] });
  ui.wurzelAnsicht("filme");
  return { ui, w: env.wurzel };
}
test("Filmdetails: kein Technik-Knopf und keine Technik-Zeile mehr; Quelltext ohne Technik-Handler", () => {
  const src = lies("app/js/ui/ansichten.js");
  assert.doesNotMatch(src, /Technik|id="technik"|getElementById\("technik"\)/);
  const a = appUmgebung();
  for (const film of a.ui.modell.genres[0].filme.slice(0, 3)) {
    a.ui.oeffne("filmdetails", { film });
    assert.doesNotMatch(a.w.innerHTML, /Technik|id="technik"|ⓘ/);
    a.ui.taste("zurueck", "down");
  }
});
test("Filmdetails: Knöpfe lückenlos 0-0 … 0-(n-1), Fokus läuft rechts bis zum letzten (Merkliste) und zurück", () => {
  const a = appUmgebung();
  const film = a.ui.modell.genres[0].filme[0];
  a.ui.oeffne("filmdetails", { film });
  const ids = (a.w.innerHTML.match(/class="btn" data-f="0-\d+"/g) || []).map((x) => +x.match(/0-(\d+)/)[1]);
  assert.ok(ids.length >= 2 && ids.length <= 3, "Abspielen/Fortsetzen(+Von vorn) und Merkliste: " + ids);
  assert.deepStrictEqual(ids, ids.map((_, i) => i), "lückenlos");
  const fokus = (s) => a.w.querySelector('[data-f="0-' + s + '"]').classList.contains("f");
  assert.ok(fokus(0), "Start auf dem ersten Knopf");
  for (let i = 0; i < ids.length + 2; i++) a.ui.taste("rechts", "down");
  assert.ok(fokus(ids.length - 1), "letzter Knopf erreichbar, kein Fokus ins Leere");
  assert.ok(!fokus(ids.length));
  assert.match(a.w.innerHTML.match(/<div class="btn" data-f="0-\d+">((?:(?!<div class="btn").)*)<\/div>(?![\s\S]*class="btn" data-f="0-)/)[1], /Liste|Merk/i, "letzter Knopf ist der Listen-Knopf");
  for (let i = 0; i < ids.length + 2; i++) a.ui.taste("links", "down");
  assert.ok(fokus(0));
});
