"use strict";
// Tests zur Delta-Prüfung P-002 (Korrekturen an 420e907)
const test = require("node:test"), assert = require("node:assert");
const modell = require("../app/js/ui/modell.js");
const speicher = require("../app/js/kern/speicher.js");
const { nutzerdaten, DATEIEN } = require("../app/js/kern/nutzerdaten.js");
const { steuerung } = require("../app/js/player/steuerung.js");
const mockfs = require("./hilfen/mockfs.js");

function aufbau(opt) {
  opt = opt || {};
  const log = []; let t = 0; const timer = [];
  const uhr = { setTimeout: (f, ms) => { timer.push({ f, bis: t + ms, id: timer.length + 1 }); return timer.length; }, clearTimeout: (id) => { const x = timer.find((y) => y.id === id); if (x) x.f = null; } };
  const lauf = (ms) => { const ziel = t + ms; for (;;) { const n = timer.filter((x) => x.f && x.bis <= ziel).sort((a, b) => a.bis - b.bis)[0]; if (!n) break; t = Math.max(t, n.bis); const f = n.f; n.f = null; f(); } t = ziel; };
  let cb, seekOk;
  const backend = {
    oeffne: (uri, r, c) => { log.push("oeffne"); cb = c; },
    spiele: () => log.push("spiele"), pause: () => log.push("pause"), schliesse: () => log.push("schliesse"),
    springe: (s, ok, fehler) => { log.push("springe " + Math.round(s)); seekOk = ok; if (opt.seek === "ok") ok(); else if (opt.seek === "fehler") fehler("X"); }
  };
  const ende = [];
  const st = steuerung(backend, { jetzt: () => t, uhr, beendet: (p, d, g, gest) => ende.push([Math.round(p), g, gest]) });
  return { st, log, lauf, cb: () => cb, ende, seekOk: () => seekOk };
}
const bereit = (a, dauer, pos) => { a.st.starten("file:///a", 0, {}, { abspielbar: true }); a.cb().bereit(dauer); if (pos) a.cb().zeit(pos); };
const V = (k, pos, zeit) => ({ schluessel: "F|" + k, position: pos, dauer: 100, zeit });
const stand = (e, g) => Buffer.from(JSON.stringify({ version: 1, gespeichert: g, eintraege: e }));
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

test("P2-1/7: spätes ende()/fehler()/Sprung-Rückruf nach fehler() wird ignoriert, Position bleibt", () => {
  const a = aufbau(); bereit(a, 7000, 600);
  a.cb().fehler("PLAYER_ERROR");
  const n = a.log.length;
  a.cb().ende(); a.cb().zeit(7000); a.cb().puffert(true); a.cb().fehler("noch einer");
  assert.strictEqual(a.st.status().zustand, "fehler", "Fehlerdialog bleibt stehen");
  assert.strictEqual(a.ende.length, 0, "kein beendet() durch das späte ende()");
  assert.strictEqual(Math.round(a.st.status().position), 600, "Position unverändert");
  assert.strictEqual(a.log.length, n);
  a.st.taste("ok"); assert.deepStrictEqual(a.ende[0].slice(0, 2), [600, "fehler"]);
});

test("P2-1: Rückrufe eines alten Laufs (Generationszähler) wirken nicht auf einen neuen Lauf", () => {
  const a = aufbau();
  a.st.starten("file:///a", 0, {}, { abspielbar: true }); const alt = a.cb();
  a.st.starten("file:///b", 0, {}, { abspielbar: true });
  alt.bereit(100); alt.ende(); alt.fehler("x");
  assert.strictEqual(a.st.status().zustand, "laedt", "alter Lauf ändert nichts");
  assert.strictEqual(a.ende.length, 0);
});

test("P2-1: ein später Sprung-Rückruf nach fehler() ändert nichts", () => {
  const a = aufbau(); bereit(a, 7000, 600);
  a.st.taste("rechts", "down"); a.lauf(50); a.st.taste("rechts", "up"); a.lauf(1000);   // Sprung läuft
  a.cb().fehler("E"); const n = a.log.length;
  a.seekOk()(); a.lauf(20000);
  assert.strictEqual(a.st.status().zustand, "fehler"); assert.strictEqual(a.log.length, n);
});

test("P2-8: misslingt der Fortsetzungssprung, bleibt die alte Position erhalten", () => {
  const a = aufbau({ seek: "fehler" });
  a.st.starten("file:///a", 1872, {}, { abspielbar: true }); a.cb().bereit(7000);
  assert.strictEqual(a.st.status().position, 0); a.cb().zeit(2);
  a.st.taste("stopp");
  assert.deepStrictEqual(a.ende[0], [1872, "stopp", false], "alte Stelle, nicht als bestätigter Lauf");
  const alt = [{ schluessel: "F|a.mp4", position: 1872, dauer: 7000, zeit: 1 }];
  const r = modell.merkePosition(alt, "F|a.mp4", a.ende[0][0], 7000, 0, a.ende[0][2], 9);
  assert.strictEqual(r.geaendert, false); assert.strictEqual(r.verlauf[0].position, 1872);
  // sofort beenden (Position 0) darf den Eintrag ebenfalls nicht löschen
  const b = aufbau({ seek: "fehler" });
  b.st.starten("file:///a", 1872, {}, { abspielbar: true }); b.cb().bereit(7000); b.st.sichtbarkeit(false);
  assert.strictEqual(b.ende[0][0], 1872); assert.strictEqual(b.ende[0][2], false);
  // echter Fortschritt (>= 10 s von vorn) gilt dagegen als neue Position
  const c = aufbau({ seek: "fehler" });
  c.st.starten("file:///a", 1872, {}, { abspielbar: true }); c.cb().bereit(7000); c.cb().zeit(25); c.st.taste("stopp");
  assert.deepStrictEqual(c.ende[0], [25, "stopp", true]);
  // Rückfall durch Frist (kein Rückruf)
  const d = aufbau(); d.st.starten("file:///a", 1872, {}, { abspielbar: true }); d.cb().bereit(7000); d.lauf(11000); d.st.taste("stopp");
  assert.deepStrictEqual(d.ende[0], [1872, "stopp", false]);
});

test("P2-4: lokaleUri trimmt, lehnt Steuer-/Leerzeichen-Tricks und alles nicht eindeutig Lokale ab", () => {
  const L = modell.lokaleUri;
  assert.strictEqual(L(" https://example.invalid/bild"), null);
  assert.strictEqual(L("\thttp://x/a"), null);
  assert.strictEqual(L("ht\ttps://x/a"), null);
  assert.strictEqual(L("ht\ntps://x/a"), null);
  assert.strictEqual(L("java\u0000script:alert(1)"), null);
  assert.strictEqual(L("\u00a0https://x/a"), null);
  assert.strictEqual(L("\u2028http://x/a"), null);
  assert.strictEqual(L(" //host/a"), null);
  assert.strictEqual(L("/\\host/a"), null);
  assert.strictEqual(L("HTTPS://x/a"), null);
  assert.strictEqual(L("blob:abc"), null); assert.strictEqual(L("ftp://x"), null); assert.strictEqual(L("file://host/x"), null);
  assert.strictEqual(L(""), null); assert.strictEqual(L("   "), null); assert.strictEqual(L(null), null); assert.strictEqual(L(5), null);
  assert.strictEqual(L(" file:///opt/a/b.jpg "), "file:///opt/a/b.jpg", "Ränder werden entfernt, lokales bleibt");
  assert.strictEqual(L("file:///opt/a b/c.jpg"), "file:///opt/a b/c.jpg");
  assert.strictEqual(L("wgt-private/cover/a.jpg"), "wgt-private/cover/a.jpg");
});

test("P2-9: findeEintrag findet auch Dateien aus serie.ohne", () => {
  const cache = { version: 1, platten: { S: { id: "S", art: "serien", dateien: [
    { pfad: "V/V Wars/V Wars - Flg. 3.mp4", ordnung: 1, bytes: 1 }, { pfad: "Z/Zoo/Staffel 1/Zoo (1 x 1) - A.mp4", ordnung: 0, bytes: 1 },
    { pfad: "Z/Zoo/Zoo - Extra.mp4", ordnung: 2, bytes: 1 }] } } };
  const m = modell.baue(cache, []);
  const e = modell.findeEintrag(m, "S|V/V Wars/V Wars - Flg. 3.mp4");
  assert.ok(e && e.art === "datei" && e.serie.name === "V Wars" && e.datei.platte === "S");
  const z = modell.findeEintrag(m, "S|Z/Zoo/Zoo - Extra.mp4");
  assert.ok(z && z.art === "datei" && z.serie.name === "Zoo", "auch bei Serie mit Staffeln");
  assert.strictEqual(modell.findeEintrag(m, "S|nix"), null);
});

test("P2-2: wirft existiert() (unklarer Zustand), greift die Sperre und nichts wird überschrieben", async () => {
  const f = mockfs([]);
  f.legeDatei(DATEIEN.liste, stand([{ schluessel: "F|x.mp4", art: "film", titel: "X", zeit: 1 }], 1));
  const orig = f.fs.pathExists; f.fs.pathExists = (p) => { if (p === DATEIEN.liste) throw new Error("E/A"); return orig(p); };
  const nd = nutzerdaten(speicher(f.fs));
  nd.laden(); nd.speichereListe([]); const r = await nd.fertig();
  assert.ok(f.dateien.get(DATEIEN.liste).bytes.toString().includes('"titel":"X"'));
  assert.strictEqual(r.ok, false);
  assert.strictEqual(f.log.filter((l) => l.op === "writeData").length, 0, "kein einziger Schreibzugriff");
  // auch eine nicht prüfbare .neu sperrt
  const g = mockfs([]); g.legeDatei(DATEIEN.verlauf, stand([V("a.mp4", 5, 1)], 1));
  const o2 = g.fs.pathExists; g.fs.pathExists = (p) => { if (p === DATEIEN.verlauf + ".neu") throw new Error("E/A"); return o2(p); };
  const nd2 = nutzerdaten(speicher(g.fs)); nd2.laden(); nd2.speichereVerlauf([]); await nd2.fertig();
  assert.strictEqual(g.log.filter((l) => l.op === "writeData").length, 0);
});

test("P2-3: fertig() wartet auf die Sicherung der beschädigten Datei und meldet das Ergebnis", async () => {
  const f = mockfs([]); f.legeDatei(DATEIEN.verlauf, Buffer.from("{kaputt"));
  const sp = speicher(f.fs); const echt = sp.schreibeText; let fertigGeschrieben = false;
  sp.schreibeText = (p, t) => p.indexOf("defekt/") >= 0 ? warte(40).then(() => { fertigGeschrieben = true; return echt(p, t); }) : echt(p, t);
  const nd = nutzerdaten(sp, { jetzt: () => 3 });
  nd.laden();                                  // KEIN speichere: fertig() muss die Sicherung trotzdem abwarten
  const r = await nd.fertig();
  assert.strictEqual(fertigGeschrieben, true); assert.strictEqual(r.ok, true);
  assert.ok(f.dateien.has("wgt-private/defekt/verlauf-3.txt"));
  // scheitert die Sicherung: ok === false
  const g = mockfs([]); g.legeDatei(DATEIEN.verlauf, Buffer.from("{kaputt"));
  const sp2 = speicher(g.fs); sp2.schreibeText = () => warte(10).then(() => { throw new Error("voll"); });
  const nd2 = nutzerdaten(sp2); nd2.laden(); nd2.speichereVerlauf([V("a.mp4", 1, 1)]);
  const r2 = await nd2.fertig();
  assert.strictEqual(r2.ok, false); assert.strictEqual(g.dateien.get(DATEIEN.verlauf).bytes.toString(), "{kaputt");
});

test("P2-5: schlägt Schreibauftrag A fehl, wird der neuere Stand B trotzdem geschrieben", async () => {
  const f = mockfs([]);
  const sp = speicher(f.fs); const echt = sp.schreibeJson; let n = 0;
  sp.schreibeJson = (p, w) => { n++; if (n === 1) return warte(30).then(() => { throw new Error("A scheitert"); }); return echt(p, w); };
  const fehler = [];
  const nd = nutzerdaten(sp, { fehler: (t) => fehler.push(t) });
  nd.speichereVerlauf([V("a.mp4", 1, 1)]);
  await warte(10);                              // A läuft jetzt
  nd.speichereVerlauf([V("b.mp4", 2, 2)]);      // B wird eingereiht
  const r = await nd.fertig();
  assert.strictEqual(n, 2, "B wurde geschrieben");
  const d = nutzerdaten(speicher(f.fs)).laden().verlauf;
  assert.strictEqual(d.length, 1); assert.strictEqual(d[0].schluessel, "F|b.mp4");
  assert.ok(fehler.length === 1 && /A scheitert/.test(fehler[0])); assert.strictEqual(r.ok, false);
});

test("P2-6: eine gültige .neu wird erst in die Hauptdatei überführt und nie direkt als Schreibziel verwendet", async () => {
  const f = mockfs([]);
  f.legeDatei(DATEIEN.verlauf, stand([V("a.mp4", 10, 1)], 100));
  f.legeDatei(DATEIEN.verlauf + ".neu", stand([V("a.mp4", 99, 2)], 200));
  const nd = nutzerdaten(speicher(f.fs));
  assert.strictEqual(nd.laden().verlauf[0].position, 99);
  nd.speichereVerlauf([V("a.mp4", 120, 3)]); const r = await nd.fertig();
  assert.strictEqual(r.ok, true);
  const ops = f.log.filter((l) => l.op === "moveFile" || l.op === "writeData");
  assert.strictEqual(ops[0].op, "moveFile"); assert.strictEqual(ops[0].pfad, DATEIEN.verlauf + ".neu"); assert.strictEqual(ops[0].ziel, DATEIEN.verlauf);
  assert.ok(ops.slice(1).every((o, i, a) => true) && ops[1].op === "writeData");
  assert.strictEqual(nutzerdaten(speicher(f.fs)).laden().verlauf[0].position, 120);
  // .neu einziger gültiger Stand (Hauptdatei fehlt) -> ebenfalls überführt
  const g = mockfs([]); g.legeDatei(DATEIEN.liste + ".neu", stand([{ schluessel: "F|x.mp4", art: "film", titel: "X", zeit: 1 }], 5));
  const nd2 = nutzerdaten(speicher(g.fs)); assert.strictEqual(nd2.laden().liste.length, 1); await nd2.fertig();
  assert.ok(g.dateien.has(DATEIEN.liste) && !g.dateien.has(DATEIEN.liste + ".neu"));
  // scheitert die Überführung: keine Schreibzugriffe, Hinweis, Daten bleiben
  const h = mockfs([]); h.legeDatei(DATEIEN.verlauf + ".neu", stand([V("a.mp4", 7, 1)], 5));
  h.fs.moveFile = (a, b, o, ok, err) => err(new Error("kein Platz"));
  const nd3 = nutzerdaten(speicher(h.fs)); nd3.laden(); nd3.speichereVerlauf([]); const r3 = await nd3.fertig();
  assert.strictEqual(r3.ok, false); assert.strictEqual(h.log.filter((l) => l.op === "writeData").length, 0);
  assert.ok(h.dateien.has(DATEIEN.verlauf + ".neu"));
});

test("P2-6b: beschädigte Hauptdatei + gültige .neu: erst Sicherung, dann Überführung", async () => {
  const f = mockfs([]);
  f.legeDatei(DATEIEN.verlauf, Buffer.from("{kaputt")); f.legeDatei(DATEIEN.verlauf + ".neu", stand([V("a.mp4", 42, 2)], 9));
  const nd = nutzerdaten(speicher(f.fs), { jetzt: () => 5 });
  assert.strictEqual(nd.laden().verlauf[0].position, 42); await nd.fertig();
  assert.strictEqual(f.dateien.get("wgt-private/defekt/verlauf-5.txt").bytes.toString(), "{kaputt");
  assert.strictEqual(nutzerdaten(speicher(f.fs)).laden().verlauf[0].position, 42);
});
