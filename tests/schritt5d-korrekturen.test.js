"use strict";
// Tests zu den zwei Restbefunden aus P-005
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const vm = require("node:vm");
const modell = require("../app/js/ui/modell.js");
const lies = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

test("P5-2: lokaleUri lehnt jede Zeichenfolge '..' ab, auch innerhalb eines Namens", () => {
  const L = modell.lokaleUri;
  assert.strictEqual(L("wgt-private/cover/a..b.jpg"), null);
  assert.strictEqual(L("file:///opt/usr/apps/x/wgt-private/cover/a..b.jpg"), null);
  assert.strictEqual(L("file:///opt/../usr/wgt-private/cover/a.jpg"), null);
  assert.strictEqual(L("wgt-private/cover/..jpg"), null);
  assert.strictEqual(L("wgt-private/cover/ab12.jpg"), "wgt-private/cover/ab12.jpg");
  assert.strictEqual(L("file:///opt/usr/apps/x/wgt-private/cover/ab12.jpg"), "file:///opt/usr/apps/x/wgt-private/cover/ab12.jpg");
});

// start.js im Sandkasten ausführen und das Beenden auslösen
function startUmgebung(schreibDauer) {
  const uhren = [], geschrieben = [];
  let beendetUm = null, zeit = 0;
  const ctx = {
    console: { log() {} }, Date, Promise, JSON,
    setTimeout: (f, ms) => { uhren.push({ f, bis: zeit + ms }); return uhren.length; },
    document: { getElementById: () => ({ textContent: "" }) },
    tizen: { application: { getCurrentApplication: () => ({ exit: () => { beendetUm = zeit; } }) }, filesystem: { toURI: (p) => "file:///opt/" + p } }
  };
  ctx.window = ctx;
  const nd = { laden: () => ({ verlauf: [], liste: [], meldungen: [] }), speichereVerlauf() {}, speichereListe() {}, sicherungen: () => Promise.resolve([]), fertig: () => fertigPromise };
  let fertigAusloesen; const fertigPromise = new Promise((ok) => { fertigAusloesen = ok; });
  ctx.__fertig = () => fertigAusloesen({ ok: true, meldungen: [] });
  ctx.FATV = {
    speicher: () => ({ schreibeText: (p, t) => new Promise((ok) => { geschrieben.push(p); uhren.push({ f: ok, bis: zeit + schreibDauer }); }) }),
    tizenquelle: () => ({}),
    nutzerdaten: { nutzerdaten: () => nd },
    katalog: { laden: () => ({}) },
    modell: { baue: () => ({}) },
    einlesen: { einlesen: () => new Promise(() => {}) },
    covervorab: { laden: () => Promise.resolve(null), paketleser: () => ({}) },
    bilder: {}, oberflaeche: (w, m, opt) => { const o = { einlesestatus() {}, meldung() {}, neuesModell() {}, modell: { verlauf: [] }, beenden: opt.beenden }; ctx.__ui = o; return o; }
  };
  vm.createContext(ctx);
  vm.runInContext(lies("app/js/start.js"), ctx);
  const lauf = async (bis) => { for (;;) { await Promise.resolve(); await Promise.resolve(); const n = uhren.filter((u) => u.f && u.bis <= bis).sort((a, b) => a.bis - b.bis)[0]; if (!n) break; zeit = Math.max(zeit, n.bis); const f = n.f; n.f = null; f(); } zeit = bis; for (let i = 0; i < 5; i++) await Promise.resolve(); };
  return { ctx, lauf, geschrieben, beendet: () => beendetUm };
}

test("P5-1: ein zweiter Abschlusszweig wartet auf das erste Protokoll-Schreiben; Gesamtwartezeit höchstens 3,5 s", async () => {
  const u = startUmgebung(200);           // Protokoll-Schreiben dauert 200 ms
  u.ctx.__ui.beenden();
  await u.lauf(2990);
  u.ctx.__fertig();                      // Abschlusszweig A: Protokoll beginnt bei ~2990 ms
  await u.lauf(3000);                    // Abschlusszweig B: 3-s-Frist
  await u.lauf(3100);
  assert.strictEqual(u.beendet(), null, "vor Abschluss des Protokoll-Schreibens wird nicht beendet");
  await u.lauf(3250);
  assert.ok(u.beendet() !== null && u.beendet() <= 3500, "nach dem Schreiben wird beendet: " + u.beendet());
  assert.strictEqual(u.geschrieben.length, 1, "Protokoll nur einmal geschrieben");
});

test("P5-1c: hängt das Protokoll-Schreiben, beendet die 0,5-s-Frist spätestens nach 3,5 s", async () => {
  const u = startUmgebung(60000);
  u.ctx.__ui.beenden();
  await u.lauf(3000);
  await u.lauf(3400);
  assert.strictEqual(u.beendet(), null);
  await u.lauf(3500);
  assert.strictEqual(u.beendet(), 3500);
});

test("P5-1b: das erste Protokoll-Promise wird gespeichert und bei weiteren Aufrufen zurückgegeben", () => {
  const s = lies("app/js/start.js");
  assert.match(s, /if \(protokollPromise\) return protokollPromise;/);
  assert.match(s, /höchstens 3,5 s/);
  assert.doesNotMatch(s, /protokolliert/);
});
