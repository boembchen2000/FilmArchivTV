"use strict";
// Tests zu den Befunden der Delta-Prüfung P-004
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const modell = require("../app/js/ui/modell.js");
const lies = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

test("P4-1: der Dateititel im Fortsetzen-Knopf der Serienansicht wird maskiert; alle innerHTML-Stellen prüfen", () => {
  const a = lies("app/js/ui/ansichten.js");
  assert.match(a, /h\(dateiText\(letzte\.e\.datei\)\)/, "dateiText wird mit h() maskiert");
  assert.doesNotMatch(a, /[^h(]dateiText\(letzte\.e\.datei\)\)/, "kein unmaskiertes dateiText im Knopf");
  // Jede Stelle, an der dynamischer Text in HTML eingefügt wird, nutzt h()/fm.html() oder ist eine Zahl/Konstante:
  for (const datei of ["app/js/ui/ansichten.js", "app/js/ui/app.js", "app/js/player/playeransicht.js"]) {
    const q = lies(datei);
    for (const zeile of q.split("\n")) {
      if (!/innerHTML|\.html =|html: |'\s*\+\s*/.test(zeile)) continue;
      // roh eingefügte Variablen, die Text aus Dateien/Titeln enthalten könnten
      const roh = zeile.match(/\+\s*(?!h\(|fm\.html\()((?:e|x|d|f|se|k|st|fo|rh|w|t|p|neu|letzte|eintrag|folge)\.(?:titel|name|genre|pfad|unter|info|text|datei|serie|folge|staffel)[\w.]*)/g) || [];
      const schlimm = roh.filter((r) => !/h\([^)]*$/.test(zeile.slice(0, zeile.indexOf(r))) && !/\.(staffel|folge|nr|laenge|length)\b/.test(r) && !/k\.t\b/.test(r));
      assert.deepStrictEqual(schlimm, [], datei + ": unmaskiert: " + zeile.trim().slice(0, 160));
    }
  }
});

test("P4-2: lokaleUri lässt nur Cover unter wgt-private/cover zu", () => {
  const L = modell.lokaleUri;
  assert.strictEqual(L("wgt-private/cover/ab12.jpg"), "wgt-private/cover/ab12.jpg");
  assert.strictEqual(L("file:///opt/usr/apps/FaTvMain01/wgt-private/cover/ab12.jpg"), "file:///opt/usr/apps/FaTvMain01/wgt-private/cover/ab12.jpg");
  for (const schlecht of [
    "a/%2e%2e/b", "wgt-private/cover/%2e%2e/x.jpg", "file:///wgt-private/cover/%2e%2e%2fx.jpg",
    "file:////host/wgt-private/cover/a.jpg", "file:////wgt-private/cover/a.jpg",
    "file:///a:b/wgt-private/cover/a.jpg", "file:///c:/x/wgt-private/cover/a.jpg", "c:/x.jpg",
    "file:///etc/passwd", "file:///opt/a.jpg", "cover/a.jpg", "wgt-private/cover/", "wgt-private/cover/../x.jpg",
    "file:///x//wgt-private/cover/a.jpg", "wgt-private/cover/a b.jpg", " wgt-private/cover/a.jpg", "wgt-private/cover/a.jpg ",
    "wgt-private/cover/a.jpg?x", "wgt-private/cover/a.jpg#x", "http://wgt-private/cover/a.jpg", "file://host/wgt-private/cover/a.jpg",
    "wgt-private/cover/a\u0000.jpg", "wgt-private/cover/a\\b.jpg", "wgt-private/andere/a.jpg"]) {
    assert.strictEqual(L(schlecht), null, "abgelehnt: " + JSON.stringify(schlecht));
  }
});

test("P4-3: start.js schreibt das Abschlussprotokoll höchstens einmal und der Kommentar ist aktuell", () => {
  const s = lies("app/js/start.js");
  assert.match(s, /protokolliert/);
  assert.match(s, /if \(protokolliert\) return Promise\.resolve\(\);/);
  assert.doesNotMatch(s, /ohne darauf zu warten/);
});
