/* FilmArchiv TV – Cover einmalig aus der MP4 lesen (nur lesend) und in wgt-private/cover/ zwischenspeichern. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;
    var mp4 = knoten ? require("./mp4.js") : window.FATV.mp4;
    var vorabModul = knoten ? require("./covervorab.js") : window.FATV.covervorab;

    function fnv(bytes) {
        var h1 = 0x811c9dc5, h2 = 0x01000193 ^ bytes.length;
        for (var i = 0; i < bytes.length; i++) { h1 ^= bytes[i]; h1 = Math.imul(h1, 0x01000193) >>> 0; h2 = Math.imul(h2 ^ bytes[i], 0x5bd1e995) >>> 0; }
        return ("0000000" + h1.toString(16)).slice(-8) + ("0000000" + h2.toString(16)).slice(-8) + "-" + bytes.length.toString(16);
    }

    /** Kopiert ein Vorab-Cover (Paketordner, nur lesend) einmalig nach wgt-private/cover/<sha256>.jpg; Promise<Name>. */
    function vorabUebernehmen(treffer, vorab, sp) {
        return Promise.resolve().then(function () {
            var name = "wgt-private/cover/" + treffer.name + ".jpg";
            if (sp.existiert(name)) return name;                               // gleiches Bild schon kopiert (z. B. mehrere Folgen einer Serie)
            return vorab.lade(treffer).then(function (bytes) {
                if (!vorabModul.pruefeJpeg(bytes, treffer)) throw new Error("Vorab-Cover beschädigt: " + treffer.datei);
                return sp.schreibeBytes(name + ".neu", bytes).then(function () { return sp.verschiebe(name + ".neu", name); }).then(function () { return name; });
            });
        });
    }

    /**
     * extrahiere(datei, oeffneLeser, sp, optionen) – datei: Katalogeintrag (wird ergänzt um cover, video, tags, dauer).
     * oeffneLeser(datei) -> { groesse, lies, schliessen } im Modus "r". optionen.verkleinern(bytes, mime) -> Promise<{bytes,mime}> (Canvas, Schritt 2).
     * optionen.vorab (covervorab.index) + optionen.art ("filme"|"serien"): Windows-Cover nach Auswahlregel statt covr; jeder Fehler -> covr.
     */
    function extrahiere(datei, oeffneLeser, sp, optionen) {
        optionen = optionen || {};
        var leser = oeffneLeser(datei);
        var erg;
        try { erg = mp4.analysiere(leser, { cover: true }); } finally { if (leser.schliessen) leser.schliessen(); }
        datei.video = erg.video; datei.audio = erg.audio; datei.dauer = erg.dauer; datei.tags = erg.tags;
        function ausCovr() {
            if (!erg.cover) { datei.cover = null; return Promise.resolve(datei); }
            var zwischen = optionen.verkleinern ? optionen.verkleinern(erg.cover.bytes, erg.cover.mime) : Promise.resolve(erg.cover);
            return zwischen.then(function (c) {
                var name = "wgt-private/cover/" + fnv(c.bytes) + (c.mime === "image/png" ? ".png" : ".jpg");
                datei.cover = name;
                if (sp.existiert(name)) return datei;
                return sp.schreibeBytes(name, c.bytes).then(function () { return datei; });
            });
        }
        // Vorab-Cover (Windows-FilmArchiv): nur die Cover-QUELLE wird ersetzt; MP4-Daten (video/audio/dauer/tags) stammen weiter aus der Datei.
        var vorab = optionen.vorab, treffer = null, emb = null;
        try {
            treffer = (vorab && optionen.art && datei.pfad) ? vorab.suche(optionen.art, datei.pfad) : null;
            if (treffer && erg.cover) emb = vorabModul.bildGroesse(erg.cover.bytes) || {};
            if (treffer && vorab.waehle(optionen.art, treffer, emb) !== "vorab") treffer = null;
        } catch (e) { treffer = null; }
        if (!treffer) return ausCovr();
        var stat = optionen.stat;
        return vorabUebernehmen(treffer, vorab, sp).then(function (name) { datei.cover = name; return datei; },
            function (e) { if (stat) { stat.fehler++; stat.letzter = String(e && e.message || e); } return ausCovr(); });
    }

    var api = { extrahiere: extrahiere, vorabUebernehmen: vorabUebernehmen, kennung: fnv };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.coverextraktor = api; }
    if (knoten) module.exports = api;
}());
