"use strict";
// Tests zu den Befunden 5–15 der unabhängigen Prüfung P-001 (Browser-Teile 6, 9: tests/ui/vorschau.html#ansicht=selbsttest)
const test = require("node:test"), assert = require("node:assert");
const modell = require("../app/js/ui/modell.js");
const pe = require("../app/js/kern/plattenerkennung.js");
const schutz = require("../app/js/kern/pfadschutz.js");
const speicher = require("../app/js/kern/speicher.js");
const { nutzerdaten, DATEIEN } = require("../app/js/kern/nutzerdaten.js");
const { steuerung } = require("../app/js/player/steuerung.js");
const mockfs = require("./hilfen/mockfs.js");

const cache = { version: 1, platten: {
  S: { id: "S", art: "serien", dateien: [
    { pfad: "Z/Zoo/Staffel 1/Zoo (1 x 1) - A.mp4", ordnung: 0, bytes: 1 },
    { pfad: "V/V Wars/V Wars - Flg. 3.mp4", ordnung: 1, bytes: 1 },
    { pfad: "V/V Wars/V Wars - Flg. 4.mp4", ordnung: 2, bytes: 1 }] },
  F: { id: "F", art: "filme", dateien: [{ pfad: "SciFi/Alpha.mp4", ordnung: 0, geaendert: 1, bytes: 1, cover: "http://boese.example/x.jpg" }] } } };

test("Befund 5: Serienfolgen behalten ihre Platten-ID (sonst gilt die Serienplatte als nicht angeschlossen)", () => {
  const m = modell.baue(cache, []);
  const e = modell.findeEintrag(m, "S|Z/Zoo/Staffel 1/Zoo (1 x 1) - A.mp4");
  assert.strictEqual(e.datei.platte, "S");
  m.serien.forEach((se) => { assert.strictEqual(se.platte, "S"); (se.ohne || []).forEach((d) => assert.strictEqual(d.platte, "S")); });
  assert.strictEqual(m.genres[0].filme[0].platte, "F");
});

test("Befund 15: Serie nur mit Folgen ohne Staffel zeigt ALLE Dateien", () => {
  const m = modell.baue(cache, []);
  const v = m.serien.find((s) => s.name === "V Wars");
  assert.ok(v, "Serie V Wars vorhanden");
  assert.strictEqual(v.ohne.length, 2); assert.strictEqual(v.anzahlFolgen, 2);
  assert.ok(v.ohne.every((d) => d.platte === "S" && d.schluessel.startsWith("S|")));
  assert.strictEqual(m.serien.filter((s) => s.name === "V Wars").length, 1);
});

test("Befund 14: zwei gleichartige Platten bekommen nie dieselbe ID", () => {
  const klasse = { art: "filme", fingerabdruck: "abcd1234", ordner: ["a1", "b1", "c1"] };
  const z = pe.zuordnen([{ label: "x", klasse }, { label: "y", klasse }], []);
  assert.notStrictEqual(z[0].id, z[1].id);
  const bekannt = [{ id: "filme-abcd1234", art: "filme", ordner: ["a1", "b1", "c1"] }];
  const z2 = pe.zuordnen([{ label: "x", klasse }, { label: "y", klasse }], bekannt);
  assert.strictEqual(z2[0].id, "filme-abcd1234"); assert.strictEqual(z2[0].neu, false);
  assert.ok(z2[1].neu && z2[1].id !== "filme-abcd1234", "die zweite Platte übernimmt keine fremden Daten");
});

test("Befund 13: Position 0 nach bestätigtem Lauf entfernt den alten Eintrag; fehlgeschlagener Start lässt ihn", () => {
  const alt = [{ schluessel: "F|a.mp4", position: 500, dauer: 1000, zeit: 1 }];
  const a = modell.merkePosition(alt, "F|a.mp4", 0, 1000, 0, true, 5);
  assert.deepStrictEqual(a.verlauf, []); assert.strictEqual(a.geaendert, true);
  const b = modell.merkePosition(alt, "F|a.mp4", 0, 1000, 0, false, 5);
  assert.strictEqual(b.verlauf, alt); assert.strictEqual(b.geaendert, false);
  const c = modell.merkePosition(alt, "F|a.mp4", 30, 0, 1000, true, 5);
  assert.strictEqual(c.verlauf[0].position, 30); assert.strictEqual(c.verlauf[0].dauer, 1000);
});

test("Optional: Prozentzeichen im Schreibpfad werden abgelehnt; Cover-URIs nur lokal", () => {
  assert.throws(() => schutz.pruefeSchreibziel("wgt-private/%2e%2e/x"), /unzulässige Zeichen/);
  assert.strictEqual(schutz.pruefeSchreibziel("wgt-private/cover/ab12-3f.jpg"), "wgt-private/cover/ab12-3f.jpg");
  assert.strictEqual(modell.lokaleUri("http://x/a.jpg"), null);
  assert.strictEqual(modell.lokaleUri("data:image/png;base64,AA"), null);
  assert.strictEqual(modell.lokaleUri("//host/a.jpg"), null);
  assert.strictEqual(modell.lokaleUri("javascript:alert(1)"), null);
  assert.strictEqual(modell.lokaleUri("file:///opt/usr/apps/x/wgt-private/cover/a.jpg"), "file:///opt/usr/apps/x/wgt-private/cover/a.jpg");
  assert.strictEqual(modell.lokaleUri("file:///wgt-private/cover/1.jpg"), "file:///wgt-private/cover/1.jpg");
  assert.strictEqual(modell.lokaleUri("wgt-private/cover/a.jpg"), "wgt-private/cover/a.jpg");
  const m = modell.baue(cache, [], (p) => p);
  assert.strictEqual(m.genres[0].filme[0].bild, null, "fremde Cover-Adresse wird nicht angezeigt");
});

// ---- Player-Steuerung mit Ersatz-Uhr ----
function aufbau(opt) {
  opt = opt || {};
  const log = []; let t = 0; const timer = [];
  const uhr = { setTimeout: (f, ms) => { timer.push({ f, bis: t + ms, id: timer.length + 1 }); return timer.length; }, clearTimeout: (id) => { const x = timer.find((y) => y.id === id); if (x) x.f = null; } };
  const lauf = (ms) => { const ziel = t + ms; for (;;) { const n = timer.filter((x) => x.f && x.bis <= ziel).sort((a, b) => a.bis - b.bis)[0]; if (!n) break; t = Math.max(t, n.bis); const f = n.f; n.f = null; f(); } t = ziel; };
  let cb, seekOk, seekFehler;
  const backend = {
    oeffne: (uri, r, c) => { log.push("oeffne"); cb = c; },
    spiele: () => log.push("spiele"), pause: () => log.push("pause"), schliesse: () => log.push("schliesse"),
    springe: (s, ok, fehler) => { log.push("springe " + Math.round(s)); seekOk = ok; seekFehler = fehler; if (opt.seek === "ok") ok(); else if (opt.seek === "fehler") fehler("X"); }
  };
  const ende = [];
  const st = steuerung(backend, { jetzt: () => t, uhr, beendet: (p, d, g, gest) => ende.push([Math.round(p), g, gest]) });
  return { st, log, lauf, cb: () => cb, ende, seekOk: () => seekOk, seekFehler: () => seekFehler };
}
const bereit = (a, dauer, pos) => { a.st.starten("file:///a", 0, {}, { abspielbar: true }); a.cb().bereit(dauer); if (pos) a.cb().zeit(pos); };

test("Befund 7: seekTo ohne Rückruf läuft in eine Frist; Fehler-Rückruf gilt nicht als Erfolg", () => {
  const a = aufbau(); bereit(a, 7000, 600);
  a.st.taste("rechts", "down"); a.lauf(50); a.st.taste("rechts", "up"); a.lauf(1000);   // Sprung ausgelöst, Gerät antwortet nie
  assert.ok(a.log.includes("springe 602")); assert.strictEqual(a.st.status().zustand, "spult");
  a.st.taste("links", "down");                                                          // währenddessen gesperrt
  assert.strictEqual(a.st.status().zustand, "spult");
  a.lauf(10500);
  assert.strictEqual(a.st.status().zustand, "spielt", "nach der Frist ist die Bedienung wieder frei");
  assert.strictEqual(Math.round(a.st.status().position), 600, "Position bleibt die zuletzt bestätigte");
  assert.match(a.st.status().hinweis, /Sprung nicht möglich/);
  const b = aufbau({ seek: "fehler" }); bereit(b, 7000, 600);
  b.st.taste("rechts", "down"); b.lauf(50); b.st.taste("rechts", "up"); b.lauf(1000);
  assert.strictEqual(Math.round(b.st.status().position), 600, "Fehler-Rückruf übernimmt das Ziel nicht");
  assert.strictEqual(b.st.status().zustand, "spielt");
  const c = aufbau({ seek: "ok" }); bereit(c, 7000, 600);
  c.st.taste("rechts", "down"); c.lauf(50); c.st.taste("rechts", "up"); c.lauf(1000);
  assert.strictEqual(Math.round(c.st.status().position), 602);
});

test("Befund 7b: Fortsetzen – misslingt der Sprung zur gespeicherten Stelle, startet die Wiedergabe von vorn mit Hinweis", () => {
  const a = aufbau({ seek: "fehler" });
  a.st.starten("file:///a", 1872, {}, { abspielbar: true }); a.cb().bereit(7000);
  assert.strictEqual(a.st.status().zustand, "spielt"); assert.strictEqual(a.st.status().position, 0);
  assert.match(a.st.status().hinweis, /von vorn/);
  const b = aufbau(); b.st.starten("file:///a", 1872, {}, { abspielbar: true }); b.cb().bereit(7000);
  assert.strictEqual(b.st.status().zustand, "laedt"); b.lauf(11000);
  assert.strictEqual(b.st.status().zustand, "spielt", "auch ohne Antwort startet nach der Frist die Wiedergabe");
});

test("Befund 8a: nach einem Wiedergabefehler ruft ein geplanter Sprung AVPlay nicht erneut auf", () => {
  const a = aufbau({ seek: "ok" }); bereit(a, 7000, 600);
  a.st.taste("rechts", "down"); a.lauf(50); a.st.taste("rechts", "up");   // Sprung in 900 ms geplant
  a.cb().fehler("PLAYER_ERROR");
  const n = a.log.length; a.lauf(5000);
  assert.strictEqual(a.st.status().zustand, "fehler"); assert.strictEqual(a.log.length, n, "keine weiteren AVPlay-Aufrufe");
  a.st.taste("ok"); assert.strictEqual(a.ende[0][1], "fehler"); assert.strictEqual(a.ende[0][2], false, "fehlgeschlagener Lauf gilt nicht als gestartet");
});

test("Befund 8b: OK bei noch gehaltener Richtungstaste übernimmt das angezeigte Spulziel", () => {
  const a = aufbau({ seek: "ok" }); bereit(a, 7000, 600);
  for (let i = 0; i < 20; i++) { a.st.taste("rechts", "down"); a.lauf(100); }     // 2 s gehalten
  const ziel = a.st.status().ziel; assert.ok(ziel > 610, "Ziel " + ziel);
  a.st.taste("ok");
  const sprung = a.log.filter((l) => l.startsWith("springe ")).map((l) => +l.slice(8));
  assert.ok(sprung.length === 1 && sprung[0] >= Math.round(ziel) - 1 && sprung[0] > 610, "springt zum Ziel, nicht zurück: " + a.log.join(","));
  assert.strictEqual(a.st.status().zustand, "spielt");
  a.st.taste("rechts", "up"); a.lauf(2000);
  assert.strictEqual(a.log.filter((l) => l.startsWith("springe")).length, 1, "das spätere keyup löst keinen zweiten Sprung aus");
});

test("Befund 13b: bestätigter Lauf wird beim Beenden gemeldet", () => {
  const a = aufbau(); bereit(a, 100, 0); a.st.taste("stopp");
  assert.strictEqual(a.ende[0][2], true);
  const b = aufbau(); b.st.starten("file:///a", 0, {}, { abspielbar: true }); b.st.taste("stopp");
  assert.strictEqual(b.ende[0][2], false, "nie gespielt");
});

// ---- Nutzerdaten ----
const V = (k, pos, zeit) => ({ schluessel: "F|" + k, position: pos, dauer: 100, zeit });
const stand = (e, g) => Buffer.from(JSON.stringify({ version: 1, gespeichert: g, eintraege: e }));

test("Befund 11: Sicherung wird erst nach Erfolg gemeldet; scheitert sie, wird die kaputte Hauptdatei NICHT überschrieben", async () => {
  const f = mockfs([]);
  f.legeDatei(DATEIEN.verlauf, Buffer.from("{kaputt"));
  const orig = f.fs.openFile; f.fs.openFile = (p, m) => { if (m !== "r" && p.indexOf("wgt-private/defekt/") === 0) throw new Error("Platte voll"); return orig(p, m); };
  const fehler = [];
  const nd = nutzerdaten(speicher(f.fs), { jetzt: () => 7, fehler: (t) => fehler.push(t) });
  const d = nd.laden(); assert.deepStrictEqual(d.verlauf, []);
  nd.speichereVerlauf([V("a.mp4", 10, 1)]); await nd.fertig();
  const m = await nd.sicherungen();
  assert.match(m[0], /FEHLGESCHLAGEN/); assert.doesNotMatch(m[0], /gesichert unter/);
  assert.strictEqual(f.dateien.get(DATEIEN.verlauf).bytes.toString(), "{kaputt", "kaputte Datei bleibt erhalten");
  assert.ok(fehler.length > 0, "Fehler wird angezeigt statt verschluckt");
  // Erfolgsfall: erst sichern, dann überschreiben
  const g = mockfs([]); g.legeDatei(DATEIEN.verlauf, Buffer.from("{kaputt"));
  const nd2 = nutzerdaten(speicher(g.fs), { jetzt: () => 8 });
  nd2.laden(); nd2.speichereVerlauf([V("b.mp4", 5, 2)]); await nd2.fertig();
  assert.match((await nd2.sicherungen())[0], /gesichert unter wgt-private\/defekt\/verlauf-8\.txt/);
  assert.strictEqual(g.dateien.get("wgt-private/defekt/verlauf-8.txt").bytes.toString(), "{kaputt");
  assert.strictEqual(nutzerdaten(speicher(g.fs)).laden().verlauf[0].position, 5);
});

test("Befund 11b: nicht lesbare Hauptdatei (Lesefehler) wird nie mit leerem Stand überschrieben", async () => {
  const f = mockfs([]);
  f.legeDatei(DATEIEN.liste, stand([{ schluessel: "F|x.mp4", art: "film", titel: "X", zeit: 1 }], 1));
  const orig = f.fs.openFile; f.fs.openFile = (p, m) => { if (m === "r" && p === DATEIEN.liste) throw new Error("E/A-Fehler"); return orig(p, m); };
  const nd = nutzerdaten(speicher(f.fs));
  const d = nd.laden(); assert.deepStrictEqual(d.liste, []);
  nd.speichereListe([]); await nd.fertig();
  assert.ok(f.dateien.get(DATEIEN.liste).bytes.toString().includes('"titel":"X"'), "Original unverändert");
});

test("Befund 12: eine neuere gültige .neu-Datei gewinnt gegen eine lesbare ältere Hauptdatei", () => {
  const f = mockfs([]);
  f.legeDatei(DATEIEN.verlauf, stand([V("a.mp4", 10, 1)], 100));
  f.legeDatei(DATEIEN.verlauf + ".neu", stand([V("a.mp4", 99, 2)], 200));
  assert.strictEqual(nutzerdaten(speicher(f.fs)).laden().verlauf[0].position, 99);
  const g = mockfs([]);
  g.legeDatei(DATEIEN.verlauf, stand([V("a.mp4", 10, 1)], 300));
  g.legeDatei(DATEIEN.verlauf + ".neu", stand([V("a.mp4", 99, 2)], 200));
  assert.strictEqual(nutzerdaten(speicher(g.fs)).laden().verlauf[0].position, 10, "ältere .neu verliert");
});

test("Befund 12b: fertig() wartet auf alle ausstehenden Schreibvorgänge", async () => {
  const f = mockfs([]);
  const nd = nutzerdaten(speicher(f.fs));
  nd.speichereVerlauf([V("a.mp4", 1, 1)]); nd.speichereListe([{ schluessel: "F|a.mp4", art: "film", titel: "A", zeit: 1 }]);
  await nd.fertig();
  const n = nutzerdaten(speicher(f.fs)).laden();
  assert.strictEqual(n.verlauf.length, 1); assert.strictEqual(n.liste.length, 1);
});
