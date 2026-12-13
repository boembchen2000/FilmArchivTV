"use strict";
// Erst-Scan bei leerem wgt-private: Titel müssen schon VOR dem Cover-Schritt im Index stehen; Startseite darf dann nicht "Keine Platte gefunden" zeigen.
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const speicher = require("../app/js/kern/speicher.js");
const tizenquelle = require("../app/js/kern/tizenquelle.js");
const { einlesen } = require("../app/js/kern/einlesen.js");
const katalog = require("../app/js/kern/katalog.js");
const modell = require("../app/js/ui/modell.js");
const mockfs = require("./hilfen/mockfs.js");
const { mp4, JPEG } = require("./hilfen/mp4bau.js");

function aufbau() {
  const m = mockfs(["removable_sda2", "removable_sdb2"]);
  const film = mp4({ spuren: [{ handler: "vide", codec: "avc1", breite: 512, hoehe: 212 }], cover: JPEG });
  const folge = mp4({ spuren: [{ handler: "vide", codec: "avc1", breite: 1280, hoehe: 720 }], cover: Buffer.concat([JPEG, Buffer.from([9])]) });
  for (const g of ["Abenteuer", "Action", "Drama"]) m.legeOrdner("removable_sda2/" + g);
  m.legeDatei("removable_sda2/Abenteuer/Jumper.mp4", film, 3);
  m.legeDatei("removable_sda2/Action/Atlas.mp4", film, 1);
  m.legeDatei("removable_sda2/Drama/Dreizehn.mp4", film, 1);
  for (const l of "ABCDEFGHZ") m.legeOrdner("removable_sdb2/" + l);
  m.legeDatei("removable_sdb2/Z/Zoo/Staffel 2/Zoo (2 x 2) - Blutregen.mp4", folge, 5);
  return m;
}

test("Erst-Scan: Zwischenstand des Index wird vor den Covern gespeichert und gemeldet", async () => {
  const m = aufbau();
  const sp = speicher(m.fs);
  assert.strictEqual(katalog.laden(sp), null, "wgt-private ist leer");
  const staende = [];
  let coverBeimErstenStand = null;
  const e = await einlesen(tizenquelle(m.fs), sp, {
    zwischenspeicher: true,
    zwischenstand: () => {
      const c = katalog.laden(sp);
      staende.push(c ? Object.keys(c.platten).length : 0);
      if (coverBeimErstenStand === null) coverBeimErstenStand = m.log.filter((x) => x.op === "writeData" && /^wgt-private\/cover\//.test(x.pfad)).length;
    }
  });
  assert.ok(staende.length >= 2, "mindestens ein Zwischenstand je Platte: " + staende.join(","));
  assert.strictEqual(staende[0], 1, "erste Platte steht schon im Index, bevor die zweite gelesen ist");
  assert.strictEqual(coverBeimErstenStand, 0, "Zwischenstand kommt vor dem Schreiben der Cover");
  const mo = modell.baue(katalog.laden(sp), []);
  assert.ok(mo.platten.filme && mo.platten.serien);
  assert.strictEqual(e.platten.length, 2);
});

test("Ohne zwischenspeicher wird der Index nicht vor den Covern geschrieben", async () => {
  const m = aufbau();
  let vorher = 0;
  const orig = m.fs.openFile;
  await einlesen(tizenquelle(m.fs), speicher(m.fs), {});
  const schreib = m.log.filter((x) => x.op === "writeData").map((x) => x.pfad);
  const idx = schreib.findIndex((p) => /katalog/.test(p)), cov = schreib.findIndex((p) => /cover/.test(p));
  assert.ok(idx > cov && cov >= 0, "Index erst nach Covern: " + schreib.join(","));
});

// Startseite: Leerzustand hängt vom Scan-Zustand ab
function startHtml(modellZusatz) {
  const ctx = { window: {}, console };
  ctx.window.FATV = {};
  vm.createContext(ctx);
  for (const f of ["ui/format.js", "kern/katalog.js", "kern/serienerkennung.js", "ui/suche.js", "ui/modell.js", "ui/ansichten.js"]) {
    try { vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "app", "js", f), "utf8"), ctx); } catch (e) { /* manche Module brauchen window-Eigenschaften; unten geprüft */ }
  }
  const A = ctx.window.FATV.ansichten;
  const m = Object.assign(modell.baue({ platten: {} }, []), modellZusatz);
  return A.start({ modell: m, meineListe: [], inListe: () => false }).html;
}

test("Startseite: 'Keine Platte gefunden' nur, wenn wirklich keine Platte erkannt ist", () => {
  const laufend = startHtml({ scanLaeuft: true, erkannt: { filme: true, serien: true } });
  assert.match(laufend, /eingelesen/); assert.doesNotMatch(laufend, /Keine Platte gefunden/);
  const erkannt = startHtml({ scanLaeuft: false, erkannt: { filme: true, serien: false } });
  assert.doesNotMatch(erkannt, /Keine Platte gefunden/);
  const keine = startHtml({ scanLaeuft: false, erkannt: { filme: false, serien: false } });
  assert.match(keine, /Keine Platte gefunden/);
  const ohneAngaben = startHtml({});
  assert.match(ohneAngaben, /Keine Platte gefunden/, "Vorschau ohne Scan-Angaben bleibt wie bisher");
});

test("Navigation: fokussierter Eintrag hat dunklen Text auf Bernstein, auch als aktuelle Seite", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "app", "css", "app.css"), "utf8");
  assert.match(css, /\.nav span\.fn,\.nav span\.on\.fn\{color:#141414;-webkit-text-fill-color:#141414;background:#f2b33d/);
});
