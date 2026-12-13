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

test("P5-1: exit() kommt direkt nach nd.fertig() – auch wenn das Protokoll-Schreiben noch 200 ms dauert; Protokoll nur einmal angestoßen", async () => {
  const u = startUmgebung(200);           // Protokoll-Schreiben dauert 200 ms
  u.ctx.__ui.beenden();
  await u.lauf(100);
  assert.strictEqual(u.beendet(), null, "vor nd.fertig() nicht beenden");
  u.ctx.__fertig();
  await u.lauf(100);
  assert.ok(u.beendet() !== null && u.beendet() <= 100, "sofort nach nd.fertig(): " + u.beendet());
  await u.lauf(5000);
  assert.strictEqual(u.geschrieben.length, 1, "Protokoll nur einmal geschrieben");
});

test("P5-1c: hängen nd.fertig() und das Protokoll, beendet die 3-s-Notbremse genau einmal", async () => {
  const u = startUmgebung(60000);
  u.ctx.__ui.beenden();
  await u.lauf(2900);
  assert.strictEqual(u.beendet(), null);
  await u.lauf(3000);
  assert.strictEqual(u.beendet(), 3000);
});

test("P5-1b: start.js wartet nicht auf das Protokoll (nur anstoßen) und kennt die 3-s-Frist", () => {
  const s = lies("app/js/start.js");
  assert.match(s, /protokollGestartet/);
  assert.doesNotMatch(s, /protokollPromise/);
  assert.match(s, /\}, 3000\);/);
});
