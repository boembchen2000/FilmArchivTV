"use strict";
// P-013: stufenlose Spulkurve statt harter Stufen, Zeichnen pro Bild beim Spulen, Zeitlabel rechts neben dem Kopf ohne Spul-Blase (gelber Rand).
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const sp = require("../app/js/player/spulen.js");
const { steuerung } = require("../app/js/player/steuerung.js");
const lies = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

test("Kurve: stetig, monoton, Tempo steigt stetig (keine Sprünge an Stufengrenzen), Antippen bis 0,4 s = 2 s", () => {
  assert.strictEqual(sp.STUFEN, undefined, "Stufen entfernt");
  assert.strictEqual(sp.strecke(0), 2); assert.strictEqual(sp.strecke(400), 2);
  let vorher = sp.strecke(0), vVorher = 0;
  for (let t = 0; t <= 10000; t += 5) {
    const s = sp.strecke(t); assert.ok(s >= vorher - 1e-12, "monoton bei " + t); assert.ok(s - vorher <= sp.tempo(t) * 0.005 * 1.05 + 0.01, "stetig bei " + t + ": +" + (s - vorher)); vorher = s;
    const v = sp.tempo(t); assert.ok(v >= vVorher - 1e-9, "Tempo nimmt nie ab"); assert.ok(v - vVorher < 3, "Tempo ohne Sprung bei " + t + ": " + (v - vVorher)); vVorher = v;
  }
  // Stetigkeit an der früheren Stufengrenze 2,5 s / 4 s: Tempo links und rechts fast gleich
  for (const g of [1200, 2500, 4000, 6000]) assert.ok(Math.abs(sp.tempo(g + 1) - sp.tempo(g - 1)) < 1.5, "Grenze " + g);
});

test("Kurve: Strecken nach 1/2/3/4/6 s in Toleranz (2 s ≈ 70 s, 4 s ≈ 8 min, 6 s ≈ 25 min)", () => {
  const nah = (ist, soll, tol, was) => assert.ok(Math.abs(ist - soll) <= tol, was + ": " + ist.toFixed(1) + " statt ~" + soll);
  nah(sp.strecke(1000), 8, 2, "1 s"); nah(sp.strecke(2000), 70, 3, "2 s"); nah(sp.strecke(3000), 227, 12, "3 s");
  nah(sp.strecke(4000), 480, 48, "4 s"); nah(sp.strecke(6000), 1500, 60, "6 s");
});

test("Anzeige: zwischen zwei Bildern (16,7 ms) ändert sich das Ziel nur wenig; bei 100 ms wären es deutlich mehr", () => {
  for (let t = 400; t < 6000; t += 16.7) {
    const d = sp.strecke(t + 16.7) - sp.strecke(t);
    assert.ok(d <= sp.tempo(t + 16.7) * 0.0167 * 1.02 + 1e-9, "pro Bild höchstens Tempo × Bilddauer bei " + t);
  }
  const d100 = sp.strecke(6000) - sp.strecke(5900), d16 = sp.strecke(6000) - sp.strecke(5983.3);
  assert.ok(d100 / d16 > 5, "100-ms-Takt springt rund 6-mal so weit wie ein Bild");
});

function aufbau() {
  const log = []; let t = 1000; const timer = [];
  const uhr = { setTimeout: (f, ms) => { timer.push({ f, bis: t + ms, id: timer.length + 1 }); return timer.length; }, clearTimeout: (id) => { const x = timer.find((y) => y.id === id); if (x) x.f = null; } };
  const lauf = (ms) => { const ziel = t + ms; for (;;) { const n = timer.filter((x) => x.f && x.bis <= ziel).sort((a, b) => a.bis - b.bis)[0]; if (!n) break; t = Math.max(t, n.bis); const f = n.f; n.f = null; f(); } t = ziel; };
  let cb;
  const backend = { oeffne: (u, r, c) => { cb = c; }, spiele: () => {}, pause: () => {}, schliesse: () => {}, springe: (s, ok) => { log.push("springe " + Math.round(s)); ok(); } };
  const st = steuerung(backend, { jetzt: () => t, uhr });
  st.starten("file:///a", 0, {}, { abspielbar: true }); cb.bereit(7200); cb.zeit(600);
  return { st, log, lauf, zeit: () => t, spruenge: () => log.filter((l) => l.startsWith("springe")) };
}

test("Halten 6 s mit Wiederholungen: Ziel folgt der Kurve, Tempo-Anzeige wächst laufend; Loslassen -> ein seekTo nach 500 ms", () => {
  const a = aufbau(); let letzteStufe = 0; const stufen = new Set();
  for (let i = 0; i < 60; i++) {
    a.st.taste("rechts", "down"); a.lauf(100); a.st.tick(a.zeit());
    const s = a.st.status(); assert.ok(Math.abs(s.ziel - (600 + sp.strecke((i + 1) * 100))) < 1e-6);
    if (s.stufe) { const n = +s.stufe.replace(/\D/g, ""); assert.ok(n >= letzteStufe); letzteStufe = n; stufen.add(n); }
  }
  assert.ok(stufen.size > 20, "Tempo-Anzeige läuft stufenlos hoch, nicht in 5 Stufen: " + stufen.size);
  assert.ok(Math.abs(a.st.status().ziel - 2100) < 2, "nach 6 s: " + a.st.status().ziel);
  a.st.taste("rechts", "up"); a.lauf(499); assert.strictEqual(a.spruenge().length, 0);
  a.lauf(1); assert.strictEqual(a.spruenge().length, 1); a.lauf(3000); assert.strictEqual(a.spruenge().length, 1);
});

test("Vorlauf 417: Start ×20, beschleunigt dann entlang der Kurve; weiterer Druck startet mit ×60 und beschleunigt weiter", () => {
  const a = aufbau();
  a.st.taste("vorlauf", "down"); a.st.tick(a.zeit());
  assert.strictEqual(a.st.status().stufe, "▸▸ ×20");
  a.lauf(1000); a.st.tick(a.zeit()); const z1 = a.st.status().ziel;
  assert.ok(+a.st.status().stufe.replace(/\D/g, "") > 20, "nach 1 s schneller als ×20: " + a.st.status().stufe);
  a.lauf(1000); a.st.tick(a.zeit()); const z2 = a.st.status().ziel;
  assert.ok(z2 - z1 > z1 - 600, "zweite Sekunde weiter als die erste");
  a.st.taste("vorlauf", "down"); a.st.tick(a.zeit());
  assert.strictEqual(a.st.status().stufe, "▸▸ ×60"); assert.ok(Math.abs(a.st.status().ziel - z2) < 1e-6, "kein Sprung beim weiteren Druck");
  a.lauf(1000); a.st.tick(a.zeit()); assert.ok(+a.st.status().stufe.replace(/\D/g, "") > 60);
});

test("Player-Ansicht: beim Spulen Zeichnen pro Bild (requestAnimationFrame), sonst 100 ms", () => {
  const q = lies("app/js/player/playeransicht.js");
  assert.match(q, /window\.requestAnimationFrame/); assert.match(q, /if \(raf && s\.zustand === "spult"\) raf\(takt\); else uhr = setTimeout\(takt, s\.zustand === "spult" \? 16 : 100\);/);
  assert.doesNotMatch(q, /setInterval/);
});

test("Zeitlabel im Spulmodus: keine Spul-Blase (.p-blase, gelber Rand) mehr, nur .p-pos neben dem Kopf", () => {
  const q = lies("app/js/player/playeransicht.js");
  assert.doesNotMatch(q, /p-blase/);
  assert.match(q, /<b class="p-punkt"><\/b><span class="p-pos">0:00<\/span>/);
});

test("Zeitlabel: kein Rand, liegt über dem Kopf (z-index), Kopf darunter", () => {
  const css = lies("app/css/app.css");
  const pos = css.match(/\.p-pos \{([^}]*)\}/)[1], punkt = css.match(/\.p-punkt \{([^}]*)\}/)[1];
  assert.match(pos, /border: 0;/); assert.deepStrictEqual(pos.replace(/border-radius:[^;]*;/, "").match(/border[^;]*;|outline[^;]*;/g), ["border: 0;"], "nur border: 0, kein sichtbarer Rand");
  assert.match(pos, /z-index: 2;/); assert.match(punkt, /z-index: 1;/);
  assert.doesNotMatch(css, /\.p-pos[^{]*\{[^}]*(#F2B33D|#f2b33d)/i, "keine Bernstein-/gelbe Farbe am Zeitlabel");
  assert.doesNotMatch(css, /\.spul[^{]*\.p-pos|\.p-pos\.spul/, "kein eigener Spul-Stil für das Label");
});

function playerModul() {
  const ctx = { window: {} }; ctx.window = ctx; ctx.FATV = { format: {} }; vm.createContext(ctx);
  vm.runInContext(lies("app/js/player/playeransicht.js"), ctx); return ctx.FATV.playeransicht;
}
test("Zeitlabel rechts neben dem Kopf ohne Überlappung (inkl. Ring), am Leistenende links ohne Überlappung, auch im Spulmodus gleich", () => {
  const pa = playerModul(), B = 1728, RING = 14 + 6;
  for (const W of [90, 120, 150]) for (let anteil = 0; anteil <= 1.0001; anteil += 0.01) {
    const p = pa.zeitPlatz(anteil, B, W), kopf = Math.min(1, anteil) * B;
    if (p.seite === "rechts") assert.ok(p.left >= kopf + RING, "rechts: Label beginnt hinter dem Ring bei " + anteil);
    else { assert.ok(p.left + W <= kopf - RING + 0.5, "links: Label endet vor dem Ring bei " + anteil); }
    assert.ok(p.left >= 0 && p.left + W <= B + 0.5, "im Balken bei " + anteil);
  }
  assert.strictEqual(pa.zeitPlatz(0.3, B, 120).seite, "rechts"); assert.strictEqual(pa.zeitPlatz(0.98, B, 120).seite, "links");
});
