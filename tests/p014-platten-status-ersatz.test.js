"use strict";
// P-014: Statuszeile nach dem Einlesen ausblenden, Platten ab-/anstecken (Storage-Listener), unvollständiges Einlesen nicht speichern,
// Ersatzgrafik für Titel ohne Titelbild.
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const speicher = require("../app/js/kern/speicher.js");
const tizenquelle = require("../app/js/kern/tizenquelle.js");
const { einlesen } = require("../app/js/kern/einlesen.js");
const katalog = require("../app/js/kern/katalog.js");
const modell = require("../app/js/ui/modell.js");
const mockfs = require("./hilfen/mockfs.js");
const { mp4, JPEG } = require("./hilfen/mp4bau.js");
const lies = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

// ---------------------------------------------------------------- start.js im Sandkasten (Statuszeile, Storage-Listener)
function startUmgebung() {
  const uhren = [], laeufe = [], status = [];
  let zeit = 0, listener = null;
  const ctx = {
    console: { log() {} }, Date, Promise, JSON,
    setTimeout: (f, ms) => { uhren.push({ f, bis: zeit + (ms || 0) }); return uhren.length; },
    clearTimeout: (id) => { if (uhren[id - 1]) uhren[id - 1].f = null; },
    document: { getElementById: () => ({ textContent: "" }) },
    tizen: { application: { getCurrentApplication: () => ({ exit() {} }) },
             filesystem: { toURI: (p) => "file:///opt/" + p, addStorageStateChangeListener: (ok) => { listener = ok; return 1; } } }
  };
  ctx.window = ctx;
  const nd = { laden: () => ({ verlauf: [], liste: [], meldungen: [] }), speichereVerlauf() {}, speichereListe() {}, sicherungen: () => Promise.resolve([]), fertig: () => Promise.resolve({ ok: true }) };
  ctx.FATV = {
    speicher: () => ({}), tizenquelle: () => ({}), nutzerdaten: { nutzerdaten: () => nd },
    katalog: { laden: () => ({ platten: {} }) }, modell: { baue: () => ({}) },
    einlesen: { einlesen: (tq, sp, opt) => { const l = { opt, fertig: null, fehler: null }; l.p = new Promise((ok, err) => { l.fertig = ok; l.fehler = err; }); laeufe.push(l); return l.p; } },
    covervorab: { laden: () => Promise.resolve(null), paketleser: () => ({}) },
    bilder: {}, oberflaeche: () => ({ einlesestatus: (t) => status.push(t), meldung() {}, neuesModell() {}, modell: { verlauf: [] } })
  };
  vm.createContext(ctx);
  vm.runInContext(lies("app/js/start.js"), ctx);
  const lauf = async (bis) => {
    for (;;) {
      for (let i = 0; i < 5; i++) await Promise.resolve();
      const n = uhren.filter((u) => u.f && u.bis <= bis).sort((a, b) => a.bis - b.bis)[0];
      if (!n) break;
      zeit = Math.max(zeit, n.bis); const f = n.f; n.f = null; f();
    }
    zeit = bis; for (let i = 0; i < 10; i++) await Promise.resolve();
  };
  return { ctx, laeufe, status, lauf, listener: () => listener, letzter: () => status[status.length - 1] };
}

test("Statuszeile: nach erfolgreichem Einlesen geleert, auch wenn sie 'wiederverwendet X (gespeichert Y)' enthielt", async () => {
  const u = startUmgebung();
  assert.strictEqual(u.laeufe.length, 1);
  u.laeufe[0].opt.fortschritt("Titelbilder 454 / 619 · Videodaten 619 / 619 · Windows-Cover 429 (Paket) · wiederverwendet 3519 (gespeichert 3519)");
  assert.match(u.letzter(), /wiederverwendet 3519/, "während des Einlesens sichtbar");
  u.laeufe[0].fertig({ platten: [] });
  await u.lauf(10);
  assert.strictEqual(u.letzter(), "", "nach dem Einlesen ausgeblendet");
});

test("Statuszeile: echte Fehler, Ersatzweg und unvollständig gelesene Platten bleiben nach dem Einlesen stehen", async () => {
  for (const t of ["Titelbilder 1 / 2 · Speichern per Ersatzweg (x)", "Titelbilder 1 / 2 · Index nicht gespeichert: voll", "Titelbilder 1 / 2 · Filmplatte unvollständig gelesen – bisheriger Stand bleibt (Lesefehler: 1 Ordner nicht lesbar)",
                   "Titelbilder 1 / 2 · Platte nicht lesbar (Invalid path)", "Titelbilder 1 / 2 · Filmplatte nicht mehr erreichbar – Lesen abgebrochen"]) {
    const u = startUmgebung();
    u.laeufe[0].opt.fortschritt(t);
    u.laeufe[0].fertig({ platten: [] });
    await u.lauf(10);
    assert.strictEqual(u.letzter(), t, t);
  }
  const u = startUmgebung();
  u.laeufe[0].fehler(new Error("Invalid path"));
  await u.lauf(10);
  assert.strictEqual(u.letzter(), "Einlesen fehlgeschlagen: Invalid path");
});

test("Storage-Listener: angemeldet; Abziehen bricht das laufende Einlesen ab und zeigt 'Platte entfernt'; Anstecken liest nach Ende des alten Laufs neu ein", async () => {
  const u = startUmgebung();
  assert.strictEqual(typeof u.listener(), "function", "addStorageStateChangeListener angemeldet");
  const erster = u.laeufe[0];
  erster.opt.zuordnung([{ label: "removable_sda1", id: "filme-1", art: "filme" }, { label: "removable_sdb1", id: "serien-1", art: "serien" }]);
  assert.strictEqual(erster.opt.abbruch(), false);
  u.listener()({ label: "removable_sda1", type: "EXTERNAL", state: "REMOVED" });
  assert.strictEqual(erster.opt.abbruch(), true, "laufendes Einlesen wird abgebrochen");
  assert.strictEqual(u.letzter(), "Platte entfernt");
  erster.opt.fortschritt("Titelbilder 5 / 9");                // Meldungen des abgebrochenen Laufs werden ignoriert
  assert.strictEqual(u.letzter(), "Platte entfernt");
  await u.lauf(5000);
  assert.strictEqual(u.laeufe.length, 1, "kein zweiter Lauf, solange der alte nicht beendet ist");
  erster.fertig({ platten: [] });
  await u.lauf(6000);
  assert.strictEqual(u.laeufe.length, 2, "übrige Platte wird nach dem Ende des alten Laufs fertig eingelesen");
  u.laeufe[1].opt.fortschritt("Lese Serienplatte …");
  assert.strictEqual(u.letzter(), "Platte entfernt · Lese Serienplatte …", "Hinweis bleibt dezent vorangestellt");
  u.laeufe[1].fertig({ platten: [] });
  await u.lauf(7000);
  assert.strictEqual(u.letzter(), "Platte entfernt", "nach dem Einlesen bleibt nur der Hinweis");
  // Platte wieder anstecken: Hinweis weg, neu einlesen (System meldet zweimal kurz hintereinander -> nur ein Lauf)
  u.listener()({ label: "removable_sdc1", type: "EXTERNAL", state: "MOUNTED" });
  await u.lauf(7500);
  u.listener()({ label: "removable_sdc1", type: "EXTERNAL", state: "MOUNTED" });
  assert.match(u.letzter(), /^Platte angeschlossen/);
  await u.lauf(9000);
  assert.strictEqual(u.laeufe.length, 2, "erst nach 2 s Ruhe");
  await u.lauf(10000);
  assert.strictEqual(u.laeufe.length, 3, "genau ein neuer Lauf");
  u.laeufe[2].opt.fortschritt("Titelbilder 9 / 9 · wiederverwendet 9 (gespeichert 9)");
  u.laeufe[2].fertig({ platten: [] });
  await u.lauf(11000);
  assert.strictEqual(u.letzter(), "");
  // interne Speicher (type INTERNAL) werden ignoriert
  u.listener()({ label: "intern", type: "INTERNAL", state: "REMOVED" });
  assert.strictEqual(u.letzter(), "");
});

test("Storage-Listener: Anstecken während eines laufenden Einlesens startet nie zwei Läufe gleichzeitig", async () => {
  const u = startUmgebung();
  u.listener()({ label: "removable_sdb1", type: "EXTERNAL", state: "MOUNTED" });
  assert.strictEqual(u.laeufe[0].opt.abbruch(), true, "alter Lauf wird beendet");
  await u.lauf(3000);
  assert.strictEqual(u.laeufe.length, 1);
  u.laeufe[0].fehler(new Error("abgebrochen"));                // auch ein mit Fehler endender alter Lauf gibt den Neustart frei
  await u.lauf(3100);
  assert.strictEqual(u.laeufe.length, 2);
  assert.notStrictEqual(u.letzter(), "Einlesen fehlgeschlagen: abgebrochen", "Fehler des alten Laufs wird nicht angezeigt");
});

test("start.js/app.js: ohne addStorageStateChangeListener startet die App wie bisher; Statuszeile übersteht einen Neuaufbau", () => {
  const s = lies("app/js/start.js");
  assert.match(s, /typeof tizen\.filesystem\.addStorageStateChangeListener === "function"/);
  assert.doesNotMatch(s, /\|wiederverwendet/);
  const a = lies("app/js/ui/app.js");
  assert.match(a, /if \(statusText\) \{ var es = document\.getElementById\("einlesestatus"\); if \(es\) es\.textContent = statusText; \}/);
});

// ---------------------------------------------------------------- einlesen.js: unvollständiges Einlesen nicht speichern
const FILM = mp4({ spuren: [{ handler: "vide", codec: "avc1", breite: 512, hoehe: 212 }], cover: JPEG });
function filmplatte(m, label, anzahl) {
  for (const g of ["Abenteuer", "Action", "Drama"]) m.legeOrdner(label + "/" + g);
  for (let i = 0; i < anzahl; i++) m.legeDatei(label + "/" + ["Abenteuer", "Action", "Drama"][i % 3] + "/Film " + i + ".mp4", FILM, 100 + i);
}
function serienplatte(m, label) {
  for (const l of "ABCDEFGHZ") m.legeOrdner(label + "/" + l);
  m.legeDatei(label + "/Z/Zoo/Staffel 2/Zoo (2 x 2) - Blutregen.mp4", FILM, 5);
}
const anzahlIm = (sp) => { const c = katalog.laden(sp); return c ? Object.keys(c.platten).map((k) => c.platten[k].art + ":" + c.platten[k].dateien.length).sort().join(",") : ""; };

test("Einlesen: Lesefehler in einem Ordner -> bisheriger Platteneintrag bleibt (nichts gespeichert), Hinweis 'unvollständig gelesen' in der Statuszeile", async () => {
  const m = mockfs(["removable_sda1"]); filmplatte(m, "removable_sda1", 30);
  const sp = speicher(m.fs);
  await einlesen(tizenquelle(m.fs), sp, {});
  assert.strictEqual(anzahlIm(sp), "filme:30");
  const vorher = JSON.stringify(katalog.laden(sp).platten);
  const orig = m.fs.resolve;
  // Ordner "Drama" ist nicht mehr auflistbar
  const listeOrig = m.fs.resolve;
  m.fs.resolve = (p, ok, err, modus) => listeOrig(p, (k) => { const lf = k.listFiles; k.listFiles = (o, e) => lf((l) => o(l.map((x) => { if (x.name === "Drama") x.listFiles = (o2, e2) => e2(new Error("IOError")); return x; })), e); ok(k); }, err, modus);
  const texte = [], staende = [];
  const e = await einlesen(tizenquelle(m.fs), sp, { fortschritt: (t) => texte.push(t), zwischenspeicher: true, zwischenstand: (c) => staende.push(c) });
  m.fs.resolve = orig;
  assert.strictEqual(JSON.stringify(katalog.laden(sp).platten), vorher, "Index unverändert");
  assert.strictEqual(staende.length, 0, "kein Teilstand an die Anzeige gemeldet");
  assert.ok(e.platten[0].behalten);
  assert.match(texte[texte.length - 1], /Filmplatte unvollständig gelesen – bisheriger Stand bleibt \(Lesefehler: 1 Ordner nicht lesbar\)/);
});

test("Einlesen: Dateizahl stark unter dem alten Stand (unter 80 %) -> alter Eintrag bleibt; kleine Änderung (29 von 30) wird gespeichert", async () => {
  const m = mockfs(["removable_sda1"]); filmplatte(m, "removable_sda1", 30);
  const sp = speicher(m.fs);
  await einlesen(tizenquelle(m.fs), sp, {});
  for (let i = 0; i < 10; i++) m.dateien.delete("removable_sda1/" + ["Abenteuer", "Action", "Drama"][i % 3] + "/Film " + i + ".mp4");
  // Ordnerliste des Mocks kennt die gelöschten Dateien noch: aus der Reihenfolge entfernen über einen frischen Aufbau
  const m2 = mockfs(["removable_sda1"]); for (const [p, d] of m.dateien) { if (p.indexOf("removable_sda1/") === 0) m2.legeDatei(p, d.bytes, d.geaendert); else m2.legeDatei(p, d.bytes); }
  const sp2 = speicher(m2.fs);
  assert.strictEqual(anzahlIm(sp2), "filme:30");
  const e = await einlesen(tizenquelle(m2.fs), sp2, {});
  assert.strictEqual(anzahlIm(sp2), "filme:30", "20 statt 30 Dateien: nicht gespeichert");
  assert.match(e.platten[0].grund, /nur 20 statt 30 Dateien/);
  // 29 von 30: normal gespeichert
  const m3 = mockfs(["removable_sda1"]); filmplatte(m3, "removable_sda1", 30);
  const sp3 = speicher(m3.fs);
  await einlesen(tizenquelle(m3.fs), sp3, {});
  const m4 = mockfs(["removable_sda1"]); for (const [p, d] of m3.dateien) { if (/Film 0\.mp4$/.test(p)) continue; if (p.indexOf("removable_sda1/") === 0) m4.legeDatei(p, d.bytes, d.geaendert); else m4.legeDatei(p, d.bytes); }
  await einlesen(tizenquelle(m4.fs), speicher(m4.fs), {});
  assert.strictEqual(anzahlIm(speicher(m4.fs)), "filme:29");
});

test("Einlesen: Abbruch während der Dateisuche speichert nichts und meldet keinen Teilstand", async () => {
  const m = mockfs(["removable_sda1"]); filmplatte(m, "removable_sda1", 30);
  const sp = speicher(m.fs);
  await einlesen(tizenquelle(m.fs), sp, {});
  const vorher = JSON.stringify(katalog.laden(sp).platten);
  let listen = 0; const lr = m.fs.resolve;
  m.fs.resolve = (p, ok, err, modus) => lr(p, (k) => { const lf = k.listFiles; k.listFiles = (o, e) => { listen++; lf(o, e); }; ok(k); }, err, modus);
  const staende = [];
  await einlesen(tizenquelle(m.fs), sp, { abbruch: () => listen >= 1, zwischenspeicher: true, zwischenstand: (c) => staende.push(c) });
  assert.strictEqual(JSON.stringify(katalog.laden(sp).platten), vorher);
  assert.strictEqual(staende.length, 0);
});

test("Einlesen: nicht lesbare Platte (resolve 'Invalid path') bricht das Einlesen nicht ab – die andere Platte wird gelesen", async () => {
  const m = mockfs(["removable_sda1", "removable_sdb1"]); filmplatte(m, "removable_sda1", 3); serienplatte(m, "removable_sdb1");
  const sp = speicher(m.fs);
  const r = m.fs.resolve;
  m.fs.resolve = (p, ok, err, modus) => (p === "removable_sda1" ? err(new Error("Invalid path")) : r(p, ok, err, modus));
  const texte = [];
  const e = await einlesen(tizenquelle(m.fs), sp, { fortschritt: (t) => texte.push(t) });
  assert.strictEqual(anzahlIm(sp), "serien:1");
  assert.strictEqual(e.platten.length, 1);
  assert.match(texte[texte.length - 1], /Platte nicht lesbar \(Invalid path\)/);
});

test("Einlesen: Wurzel einer bekannten Platte beim Scan nicht erreichbar -> alter Eintrag bleibt, die nächste Platte wird trotzdem gelesen", async () => {
  const m = mockfs(["removable_sda1", "removable_sdb1"]); filmplatte(m, "removable_sda1", 25); serienplatte(m, "removable_sdb1");
  const sp = speicher(m.fs);
  await einlesen(tizenquelle(m.fs), sp, {});
  assert.strictEqual(anzahlIm(sp), "filme:25,serien:1");
  // Erkennung gelingt noch, beim Scan ist die Filmplatte weg
  const r = m.fs.resolve; let n = 0;
  m.fs.resolve = (p, ok, err, modus) => { if (p === "removable_sda1" && ++n > 1) return err(new Error("Invalid path")); r(p, ok, err, modus); };
  const e = await einlesen(tizenquelle(m.fs), sp, {});
  assert.strictEqual(anzahlIm(sp), "filme:25,serien:1");
  assert.ok(e.platten.find((x) => x.art === "filme").behalten);
});

test("Einlesen: openFile wirft auf einer abgezogenen Platte synchron -> kein Abbruch des ganzen Einlesens; nach 10 Fehlern in Folge endet die MP4-Phase dieser Platte", async () => {
  const m = mockfs(["removable_sda1", "removable_sdb1"]); filmplatte(m, "removable_sda1", 30); serienplatte(m, "removable_sdb1");
  const sp = speicher(m.fs);
  const o = m.fs.openFile; let versuche = 0;
  m.fs.openFile = (p, modus) => { if (/^removable_sda1\//.test(p)) { versuche++; throw new Error("Invalid path"); } return o(p, modus); };
  const texte = [];
  const e = await einlesen(tizenquelle(m.fs), sp, { fortschritt: (t) => texte.push(t) });
  assert.strictEqual(versuche, 10, "nach 10 Fehlern in Folge keine weiteren Leseversuche");
  assert.strictEqual(e.platten.length, 2, "Serienplatte trotzdem gelesen");
  assert.ok(texte.some((t) => /Filmplatte nicht mehr erreichbar – Lesen abgebrochen/.test(t)));
  const c = katalog.laden(sp);
  const filme = Object.keys(c.platten).map((k) => c.platten[k]).find((p) => p.art === "filme");
  assert.strictEqual(filme.dateien.length, 30, "Dateiliste vollständig gesichert");
  assert.strictEqual(filme.dateien.filter((d) => d.video !== undefined).length, 0, "nicht gelesene Dateien folgen beim nächsten Lauf");
});

// ---------------------------------------------------------------- Ersatzgrafik
function startSeite(cache) {
  const ctx = { window: {}, console };
  ctx.window.FATV = {};
  vm.createContext(ctx);
  for (const f of ["ui/format.js", "kern/katalog.js", "kern/serienerkennung.js", "ui/suche.js", "ui/modell.js", "ui/ansichten.js"]) {
    try { vm.runInContext(lies("app/js/" + f), ctx); } catch (e) { /* wie tv-leerzustand.test.js */ }
  }
  const m = modell.baue(cache, []);
  return ctx.window.FATV.ansichten.start({ modell: m, meineListe: [], inListe: () => false }).html;
}

test("Ersatzgrafik: Film ohne Titelbild -> Poster mit .ph.ersatz (Symbol, Titel, Genre), Film mit Titelbild -> img; Serie ohne Bild -> Kachel mit Ersatzgrafik", () => {
  const hex = "a".repeat(64);
  const html = startSeite({ platten: {
    "filme-1": { art: "filme", dateien: [
      { pfad: "Komödie/Die Pute von Panem_ The starving games.mp4", bytes: 1, geaendert: 900, ordnung: 0 },
      { pfad: "Drama/Mit <Bild>.mp4", bytes: 1, geaendert: 800, ordnung: 1, vorab: "filme/" + hex + ".jpg" }] },
    "serien-1": { art: "serien", dateien: [{ pfad: "Z/Zoo/Staffel 1/Zoo S01E01.mp4", bytes: 1, geaendert: 1, ordnung: 0 }] } } });
  assert.match(html, /<div class="poster" data-f="1-0"><div class="ph ersatz"><div class="ersatz-symbol"><\/div><div class="t">Die Pute von Panem: The starving games<\/div><div class="m">Komödie<\/div><\/div><\/div>/);
  assert.match(html, /<div class="poster" data-f="1-1"><img data-src="cover-vorab\/filme\/a{64}\.jpg"/);
  assert.match(html, /<div class="tile" data-f="2-0"[^>]*><div class="ph ersatz"><div class="ersatz-symbol"><\/div><div class="t">Zoo<\/div>/);
  assert.doesNotMatch(html, /class="ph" style="background:linear-gradient/, "alter Farbverlauf-Platzhalter in Poster/Kachel entfernt");
});

test("Ersatzgrafik CSS: dunkle Fläche, Bernstein #f2b33d, weißer Titel mit Zeilenbegrenzung; Poster und Kachel unverändert dimensioniert, Fokusregel unverändert", () => {
  const css = lies("app/css/app.css");
  assert.match(css, /\.ph\.ersatz\{background:linear-gradient\(165deg,#26262e 0%,#18181d 55%,#101013 100%\)\}/);
  assert.match(css, /\.ph\.ersatz:before\{[^}]*background:#f2b33d\}/);
  assert.match(css, /\.ersatz-symbol\{[^}]*border:3px solid rgba\(242,179,61,\.8\)/);
  assert.match(css, /\.ph\.ersatz \.t\{color:#fff;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden\}/);
  assert.match(css, /\.tile \.ph\.ersatz \.t\{-webkit-line-clamp:2\}/);
  assert.match(css, /\.poster\{flex:0 0 auto;width:210px;height:315px;/);
  assert.match(css, /\.f\.poster,\.f\.tile\{transform:scale\(1\.08\);box-shadow:0 0 0 4px #0b0b0e,0 0 0 9px #fff,0 18px 50px rgba\(0,0,0,\.75\);z-index:5\}/);
});

test("P-014: geänderte Dateien bleiben ES5 (keine let/const/Pfeile/Template-Literale)", () => {
  for (const f of ["app/js/start.js", "app/js/kern/einlesen.js", "app/js/ui/ansichten.js", "app/js/ui/app.js"]) {
    const q = lies(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""');
    assert.doesNotMatch(q, /\b(?:let|const|class)\s|=>|`/, f);
  }
});
