"use strict";
const test = require("node:test"), assert = require("node:assert");
const sp = require("../app/js/player/spulen.js");
const lb = require("../app/js/player/letterbox.js");
const fo = require("../app/js/player/formate.js");
const { steuerung } = require("../app/js/player/steuerung.js");

test("Spulen: Antippen = kleiner Schritt 1–3 s, Halten wird stufenweise schneller", () => {
  assert.ok(sp.strecke(0) >= 1 && sp.strecke(0) <= 3);
  assert.ok(sp.strecke(400) <= 3, "bis 0,4 s Halten bleibt es ein kleiner Schritt");
  let vorher = 0, tempoVorher = 0;
  for (let t = 0; t <= 12000; t += 500) {
    const s = sp.strecke(t); assert.ok(s >= vorher); vorher = s;
    const tempo = sp.strecke(t + 100) - sp.strecke(t); assert.ok(tempo >= tempoVorher - 1e-9, "Tempo nimmt nie ab"); tempoVorher = tempo;
  }
  assert.ok(sp.strecke(10000) > 600, "langes Halten spult viele Minuten");
  assert.strictEqual(sp.stufe(200), null); assert.strictEqual(sp.stufe(6000), "×" + Math.round(sp.tempo(6000))); assert.strictEqual(sp.stufe(3000), "×" + Math.round(sp.tempo(3000)));
});

test("Spuler: mehrfaches Antippen summiert, Grenzen 0 und Ende", () => {
  const s = sp.spuler();
  s.druecken(1, 100, 1000, 0); s.loslassen(50);
  s.druecken(1, 100, 1000, 300); s.loslassen(350);
  assert.strictEqual(s.ziel(400), 100 + 2 * sp.SCHRITT);
  s.beenden();
  s.druecken(-1, 1, 1000, 0); assert.strictEqual(s.ziel(10), 0);
  s.beenden();
  s.druecken(1, 990, 1000, 0); assert.strictEqual(s.ziel(20000), 999);
});

test("Letterbox: Seitenverhältnis der Hauptspur, nie strecken", () => {
  const v = lb.rechteck(512 / 212, 1920, 1080); // Das Vermächtnis des geheimen Buches
  assert.deepStrictEqual([v.x, v.b, v.art], [0, 1920, "letterbox"]);
  assert.ok(Math.abs(v.b / v.h - 512 / 212) < 0.01); assert.strictEqual(v.y, (1080 - v.h) / 2);
  const p = lb.rechteck(4 / 3); assert.deepStrictEqual([p.b, p.h, p.x, p.art], [1440, 1080, 240, "pillarbox"]);
  assert.strictEqual(lb.rechteck(16 / 9).art, "voll");
  assert.strictEqual(lb.rechteck(720 / 404).art, "voll");
  assert.strictEqual(lb.rechteck(undefined).art, "geraet");
});

test("Formate: verständliche Meldungen für AV1, MPEG-4 Part 2, AC-3, AVI", () => {
  assert.strictEqual(fo.pruefe({ pfad: "SciFi/x.avi" }).abspielbar, false);
  assert.match(fo.pruefe({ pfad: "SciFi/x.avi" }).fehlertext, /AVI/);
  assert.match(fo.pruefe({ pfad: "a.mp4", video: { codec: "av01" } }).fehlertext, /AV1/);
  assert.match(fo.pruefe({ pfad: "a.mp4", video: { codec: "mp4v" } }).fehlertext, /MPEG-4 Part 2/);
  const ac3 = fo.pruefe({ pfad: "a.mp4", video: { codec: "avc1" }, audio: ["ac-3"] });
  assert.match(ac3.fehlertext, /AC-3/); assert.match(ac3.hinweis, /AC-3/); assert.strictEqual(ac3.abspielbar, true);
  const ok = fo.pruefe({ pfad: "a.mp4", video: { codec: "avc1" }, audio: ["mp4a"] });
  assert.strictEqual(ok.hinweis, null);
});

function aufbau(optionen) {
  const log = []; let t = 0; const timer = [];
  const uhr = { setTimeout: (f, ms) => { timer.push({ f, bis: t + ms, id: timer.length + 1 }); return timer.length; }, clearTimeout: (id) => { const x = timer.find((y) => y.id === id); if (x) x.f = null; } };
  const lauf = (ms) => { t += ms; timer.filter((x) => x.f && x.bis <= t).forEach((x) => { const f = x.f; x.f = null; f(); }); };
  let cb;
  const backend = {
    oeffne: (uri, r, c) => { log.push("oeffne " + uri); cb = c; },
    spiele: () => log.push("spiele"), pause: () => log.push("pause"),
    springe: (s, ok) => { log.push("springe " + Math.round(s)); ok(); }, schliesse: () => log.push("schliesse")
  };
  const ende = [];
  const st = steuerung(backend, Object.assign({ jetzt: () => t, uhr, beendet: (p, d, g) => ende.push([Math.round(p), g]) }, optionen));
  return { st, log, lauf, cb: () => cb, ende, zeit: () => t };
}

test("Player: kein Autostart ohne starten(), Fortsetzen springt erst an die Stelle und spielt dann", () => {
  const a = aufbau();
  assert.strictEqual(a.log.length, 0);
  a.st.starten("file:///opt/media/USBDriveA1/x.mp4", 1872, { x: 0, y: 0, b: 1920, h: 794 }, { abspielbar: true });
  assert.deepStrictEqual(a.log, ["oeffne file:///opt/media/USBDriveA1/x.mp4"]);
  a.cb().bereit(7166.9);
  assert.deepStrictEqual(a.log.slice(1), ["springe 1872", "spiele"]);
  assert.strictEqual(a.st.status().zustand, "spielt");
});

test("Player: OK = Pause/Weiter, Medientasten Play/Pause/PlayPause", () => {
  const a = aufbau(); a.st.starten("file:///a", 0, {}, { abspielbar: true }); a.cb().bereit(100);
  a.st.taste("ok"); assert.strictEqual(a.st.status().zustand, "pausiert");
  a.st.taste("playpause"); assert.strictEqual(a.st.status().zustand, "spielt");
  a.st.taste("pause"); assert.strictEqual(a.st.status().zustand, "pausiert");
  a.st.taste("play"); assert.strictEqual(a.st.status().zustand, "spielt");
});

test("Player: Antippen rechts springt nach kurzer Pause 2 s weiter, Halten schneller, Zeitanzeige zeigt Ziel", () => {
  const a = aufbau(); a.st.starten("file:///a", 0, {}, { abspielbar: true }); a.cb().bereit(7000); a.cb().zeit(600);
  a.st.taste("rechts", "down"); a.lauf(50); a.st.taste("rechts", "up");
  assert.strictEqual(a.st.status().zustand, "spult");
  assert.strictEqual(Math.round(a.st.status().ziel), 602);
  a.lauf(1000);
  assert.ok(a.log.includes("springe 602")); assert.strictEqual(a.st.status().zustand, "spielt");
  // Halten 4 s mit Tastenwiederholung
  for (let i = 0; i < 40; i++) { a.st.taste("rechts", "down"); a.lauf(100); }
  const z = a.st.status().ziel; assert.ok(z > 602 + 60, "nach 4 s Halten mehr als eine Minute: " + z);
  assert.ok(a.st.status().stufe);
  a.st.taste("rechts", "up"); a.lauf(1000);
  assert.strictEqual(a.st.status().zustand, "spielt");
});

test("Player: Vorlauf-/Rücklauf-Taste erhöht die Stufe, OK legt fest", () => {
  const a = aufbau(); a.st.starten("file:///a", 0, {}, { abspielbar: true }); a.cb().bereit(7000); a.cb().zeit(1000);
  a.st.taste("vorlauf"); a.lauf(1000); a.st.tick(a.zeit());
  const z1 = a.st.status().ziel; a.st.taste("vorlauf"); a.lauf(1000); a.st.tick(a.zeit());
  assert.ok(a.st.status().ziel - z1 > z1 - 1000);
  a.st.taste("ok"); assert.strictEqual(a.st.status().zustand, "spielt");
  a.st.taste("ruecklauf"); a.lauf(500); a.st.tick(a.zeit()); assert.ok(a.st.status().ziel < a.st.status().position);
});

test("Player: Stopp/Zurück beendet mit Position; TV-Aus beendet ohne spätere Wiederaufnahme", () => {
  const a = aufbau(); a.st.starten("file:///a", 0, {}, { abspielbar: true }); a.cb().bereit(100); a.cb().zeit(42);
  a.st.sichtbarkeit(false);
  assert.deepStrictEqual(a.ende, [[42, "tv-aus"]]);
  assert.ok(a.log.includes("schliesse"));
  const n = a.log.length; a.st.sichtbarkeit(true); a.st.taste("play"); a.cb().bereit(100);
  assert.strictEqual(a.log.length, n, "nach dem Wiedereinschalten passiert nichts von selbst");
  const b = aufbau(); b.st.starten("file:///a", 0, {}, { abspielbar: true }); b.cb().bereit(100); b.cb().zeit(10); b.st.taste("stopp");
  assert.deepStrictEqual(b.ende, [[10, "stopp"]]);
});

test("Player: nicht abspielbare Datei zeigt Meldung statt Absturz; AVPlay-Fehler nutzt Formattext", () => {
  const a = aufbau(); a.st.starten(null, 0, {}, fo.pruefe({ pfad: "x.avi" }));
  assert.strictEqual(a.st.status().zustand, "fehler"); assert.match(a.st.status().fehler, /AVI/);
  assert.strictEqual(a.log.length, 0);
  a.st.taste("ok"); assert.deepStrictEqual(a.ende.map((e) => e[1]), ["fehler"]);
  const b = aufbau(); b.st.starten("file:///a", 0, {}, fo.pruefe({ pfad: "a.mp4", video: { codec: "av01" } }));
  b.cb().fehler("PLAYER_ERROR_NOT_SUPPORTED_FILE");
  assert.strictEqual(b.st.status().zustand, "fehler"); assert.match(b.st.status().fehler, /AV1/);
});
