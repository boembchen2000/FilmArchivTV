/* FilmArchiv TV – Vorab-Cover aus dem eigenen Paketordner (nur lesend). Liefert für Filme/Folgen das vom Windows-FilmArchiv
 * übernommene Titelbild (app/cover-vorab/); der Scan kopiert es einmalig nach wgt-private/cover/ (über speicher.js).
 * Lesen: bevorzugt tizen.filesystem (virtueller Root "wgt-package", Modus "r"), ersatzweise XHR auf eine RELATIVE Paket-URL. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;
    var schutz = knoten ? require("./pfadschutz.js") : window.FATV.pfadschutz;
    var DATEI = /^(?:filme|serien)\/([0-9a-f]{64})\.jpg$/;
    var ZUORDNUNG = "zuordnung-kompakt.json";

    function nfc(s) { s = String(s); return typeof s.normalize === "function" ? s.normalize("NFC") : s; }
    /** Schlüssel "<art>|<relativer Pfad>" (Unicode NFC, "/" als Trenner, Schreibweise wie auf der Platte). */
    function schluessel(art, pfad) { return art + "|" + nfc(pfad); }

    function u16(b, i) { return b[i] * 256 + b[i + 1]; }
    function u32(b, i) { return b[i] * 16777216 + b[i + 1] * 65536 + b[i + 2] * 256 + b[i + 3]; }
    /** Breite/Höhe aus JPEG (SOFn) oder PNG (IHDR); null, wenn nicht lesbar. */
    function bildGroesse(b) {
        if (!b || b.length < 24) return null;
        if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) { var w = u32(b, 16), h = u32(b, 20); return w > 0 && h > 0 ? { breite: w, hoehe: h } : null; }
        if (b[0] !== 0xff || b[1] !== 0xd8) return null;
        var i = 2;
        while (i + 8 < b.length) {
            if (b[i] !== 0xff) { i++; continue; }
            var m = b[i + 1];
            if (m === 0xff) { i++; continue; }
            if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
            var len = u16(b, i + 2);
            if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
                var hh = u16(b, i + 5), ww = u16(b, i + 7);
                return ww > 0 && hh > 0 ? { breite: ww, hoehe: hh } : null;
            }
            if (len < 2) return null;
            i += 2 + len;
        }
        return null;
    }

    /** Ein brauchbares JPEG: SOI am Anfang, EOI am Ende (Leerbytes erlaubt), lesbare Maße (und gleich den erwarteten, falls bekannt). */
    function pruefeJpeg(bytes, erwartet) {
        if (!bytes || bytes.length < 200) return false;
        if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
        var e = bytes.length; while (e > 2 && bytes[e - 1] === 0) e--;
        if (bytes[e - 2] !== 0xff || bytes[e - 1] !== 0xd9) return false;
        var g = bildGroesse(bytes);
        if (!g) return false;
        return !(erwartet && erwartet.breite && (g.breite !== erwartet.breite || g.hoehe !== erwartet.hoehe));
    }

    /** Gültiges Maß: positive Ganzzahl von 1 bis 10000; alles andere (Bruch, Text, zu groß, 0, negativ) gilt als "Maße unbekannt". */
    function gueltigesMass(n) { return typeof n === "number" && isFinite(n) && Math.floor(n) === n && n >= 1 && n <= 10000; }

    function flaeche(g) { var s = Math.min(1, 480 / g.breite, 640 / g.hoehe); return g.breite * g.hoehe * s * s; }

    /**
     * Auswahlregel. treffer: Windows-Cover {breite,hoehe} | null; emb: eingebettetes covr {breite,hoehe} (Maße evtl. null) | null.
     * Rückgabe "vorab" (Windows-Cover) oder "covr" (eingebettet).
     * Filme: Windows-Cover, wenn Hochformat und >= 300 px breit; sonst covr, falls vorhanden und größer bzw. Hochformat; sonst Windows-Cover.
     * Serien: Windows-Cover, sonst covr.
     */
    function waehle(art, treffer, emb) {
        if (!treffer) return "covr";
        if (art !== "filme") return "vorab";
        var hoch = treffer.hoehe > treffer.breite;
        if (hoch && treffer.breite >= 300) return "vorab";
        if (!emb || !emb.breite || !emb.hoehe) return "vorab";
        var embHoch = emb.hoehe > emb.breite;
        if ((embHoch && !hoch) || flaeche(emb) > flaeche(treffer)) return "covr";
        return "vorab";
    }

    /** index(json, leser) – json: zuordnung-kompakt.json (version 2: cover{Schlüssel→Datei}, groesse{Datei→[b,h]}); leser.lies(rel) -> Promise<Uint8Array>. */
    function index(json, leser) {
        var exakt = Object.create(null), klein = Object.create(null), groesse = Object.create(null), anzahl = 0;
        var gr = (json && json.groesse) || {};
        Object.keys(gr).forEach(function (f) {
            var g = gr[f];
            if (DATEI.test(f) && g && g.length === 2 && gueltigesMass(g[0]) && gueltigesMass(g[1])) groesse[f] = { breite: g[0], hoehe: g[1] };
        });
        var cover = (json && json.cover) || {};
        Object.keys(cover).forEach(function (k) {
            var f = cover[k];
            if (typeof f !== "string" || !DATEI.test(f) || !groesse[f]) return;           // unbekannte Datei oder Maße: nie benutzen
            var kn = nfc(k);
            exakt[kn] = f; anzahl++;
            var kk = kn.toLowerCase();
            klein[kk] = (kk in klein && klein[kk] !== f) ? null : f;                    // mehrdeutig -> kein Ersatztreffer
        });
        function suche(art, pfad) {
            var k = schluessel(art, pfad), f = exakt[k];
            if (!f) f = klein[k.toLowerCase()];
            if (!f) return null;
            return { datei: f, name: DATEI.exec(f)[1], breite: groesse[f].breite, hoehe: groesse[f].hoehe };
        }
        function lade(treffer) { return leser.lies(treffer.datei); }
        return { suche: suche, lade: lade, waehle: waehle, anzahl: anzahl };
    }

    var ZEIT_DATEI_MS = 5000, ZEIT_ZUORDNUNG_MS = 10000;

    /** Erfüllt p innerhalb von ms nicht, wird abgelehnt (unabhängiger Timer). */
    function mitZeitlimit(p, ms, text) {
        return new Promise(function (ok, err) {
            var fertig = false;
            var t = setTimeout(function () { if (!fertig) { fertig = true; err(new Error(text)); } }, ms);
            p.then(function (v) { if (!fertig) { fertig = true; clearTimeout(t); ok(v); } }, function (e) { if (!fertig) { fertig = true; clearTimeout(t); err(e); } });
        });
    }

    /**
     * paketleser(fs, XHR, zeiten) – liest nur unter wgt-package/cover-vorab/ (Pfadschutz), nie schreibend. modus = zuletzt erfolgreicher Weg.
     * Jeder Lesevorgang hat ein Zeitlimit: zeiten.dateiMs (Standard 5000) je Cover, zeiten.zuordnungMs (Standard 10000) für die Zuordnung.
     * Bleibt eine Antwort aus, wird abgelehnt; der Aufrufer fällt dann auf das eingebettete covr zurück bzw. arbeitet ohne Vorab-Cover.
     */
    function paketleser(fs, XHR, zeiten) {
        zeiten = zeiten || {};
        var zeitDatei = zeiten.dateiMs > 0 ? zeiten.dateiMs : ZEIT_DATEI_MS;
        var zeitZuordnung = zeiten.zuordnungMs > 0 ? zeiten.zuordnungMs : ZEIT_ZUORDNUNG_MS;
        var leser = { modus: null };
        function ueberFs(rel) {
            var h = fs.openFile(schutz.pruefePaketLeseziel("wgt-package/cover-vorab/" + rel), schutz.pruefeLesemodus("r"));
            try {
                var b = h.readData();
                b = b instanceof Uint8Array ? b : new Uint8Array(b);
                if (!b.length) throw new Error("leer");
                return b;
            } finally { h.close(); }
        }
        function ueberXhr(rel, ms) {
            schutz.pruefePaketLeseziel("wgt-package/cover-vorab/" + rel);
            return new Promise(function (ok, err) {
                if (!XHR) return err(new Error("kein XHR"));
                var fertig = false, x = null, timer = null;
                function ende(fn, wert) {
                    if (fertig) return;
                    fertig = true;
                    if (timer !== null) clearTimeout(timer);
                    fn(wert);
                }
                function abbrich(grund) {
                    if (fertig) return;
                    ende(err, new Error(grund));   // zuerst ablehnen: ein synchrones onabort aus abort() soll den Grund nicht überschreiben
                    try { if (x && typeof x.abort === "function") x.abort(); } catch (e) { /* schon beendet */ }
                }
                try {
                    x = new XHR();
                    x.open("GET", "cover-vorab/" + rel, true);
                    x.responseType = "arraybuffer";
                    try { x.timeout = ms; } catch (e) { /* ohne timeout-Eigenschaft sichert der eigene Timer ab */ }
                    x.onload = function () { (x.status === 200 || x.status === 0) && x.response && x.response.byteLength ? ende(ok, new Uint8Array(x.response)) : ende(err, new Error("XHR " + x.status)); };
                    x.onerror = function () { ende(err, new Error("XHR-Fehler")); };
                    x.ontimeout = function () { abbrich("XHR-Zeitüberschreitung"); };
                    x.onabort = function () { ende(err, new Error("XHR abgebrochen")); };
                    timer = setTimeout(function () { abbrich("Zeitüberschreitung beim Lesen von " + rel); }, ms);   // unabhängig von den XHR-Ereignissen
                    x.send();
                } catch (e) { ende(err, e); }
            });
        }
        leser.lies = function (rel) {
            var ms = rel === ZUORDNUNG ? zeitZuordnung : zeitDatei;
            // tizen.filesystem ist hier synchron; das Zeitlimit greift trotzdem, falls ein Aufruf später einmal asynchron wird oder hängt.
            return mitZeitlimit(Promise.resolve().then(function () { var b = ueberFs(rel); leser.modus = "filesystem"; return b; }), ms, "Zeitüberschreitung beim Lesen von " + rel)
                .catch(function () { return ueberXhr(rel, ms).then(function (b) { leser.modus = "xhr"; return b; }); });
        };
        return leser;
    }

    /** laden(leser) -> Promise<index | null>; null, wenn die Zuordnung fehlt oder unbrauchbar ist (dann gilt überall das eingebettete covr). */
    function laden(leser) {
        return leser.lies(ZUORDNUNG).then(function (b) {
            var j = JSON.parse(new TextDecoder("utf-8").decode(b));
            return j && j.version === 2 && j.cover ? index(j, leser) : null;
        }).catch(function () { return null; });
    }

    var api = { schluessel: schluessel, bildGroesse: bildGroesse, pruefeJpeg: pruefeJpeg, waehle: waehle, index: index, paketleser: paketleser, laden: laden };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.covervorab = api; }
    if (knoten) module.exports = api;
}());
