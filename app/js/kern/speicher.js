/* FilmArchiv TV – App-Speicher (wgt-private). Einzige Datei mit Schreibaufrufen.
 * Jeder Schreibaufruf läuft vorher durch pfadschutz.pruefeSchreibziel(). */
(function () {
    "use strict";
    var schutz = (typeof module !== "undefined" && module.exports) ? require("./pfadschutz.js") : window.FATV.pfadschutz;

    /** speicher(fs) mit fs = tizen.filesystem (Tizen >= 5.0: openFile, createDirectory, moveFile, pathExists). */
    function speicher(fs, opt) {
        opt = opt || {};
        var moveMs = opt.moveMs > 0 ? opt.moveMs : 3000;
        var move = { defekt: false, fehler: "" };     // moveFile auf dem Gerät unbrauchbar (Fehler oder keine Antwort) -> Ersatzweg
        function ordnerAnlegen(pfad) {
            schutz.pruefeSchreibziel(pfad);
            return new Promise(function (ok, err) {
                if (fs.pathExists && fs.pathExists(pfad)) return ok();
                fs.createDirectory(pfad, true, function () { ok(); }, err);
            });
        }

        function ordnerVon(pfad) { return pfad.slice(0, pfad.lastIndexOf("/")); }

        function schreibeBytes(pfad, bytes) {
            schutz.pruefeSchreibziel(pfad);
            var ordner = ordnerVon(pfad);
            var vorher = ordner === schutz.WURZEL ? Promise.resolve() : ordnerAnlegen(ordner);
            return vorher.then(function () {
                var h = fs.openFile(schutz.pruefeSchreibziel(pfad), "w");
                try { h.writeData(bytes); } finally { h.close(); }
            });
        }

        function schreibeText(pfad, text) {
            return schreibeBytes(pfad, new TextEncoder().encode(text));
        }

        /** Atomar: erst <pfad>.neu schreiben, dann über das Ziel verschieben (Ersatzweg siehe verschiebe). */
        function schreibeJson(pfad, wert) {
            var neu = schutz.pruefeSchreibziel(pfad + ".neu");
            schutz.pruefeSchreibziel(pfad);
            return schreibeText(neu, JSON.stringify(wert)).then(function () { return verschiebe(neu, pfad); });
        }

        function leseBytes(pfad) {
            schutz.pruefeSchreibziel(pfad);
            var h = fs.openFile(pfad, "r");
            try { var b = h.readData(); return b instanceof Uint8Array ? b : new Uint8Array(b); } finally { h.close(); }
        }

        function existiert(pfad) {
            schutz.pruefeSchreibziel(pfad); // nur innerhalb wgt-private lesen
            if (typeof fs.pathExists !== "function") throw new Error("pathExists nicht verfügbar – Zustand unklar");   // nie "fehlt" melden, wenn nicht prüfbar
            return !!fs.pathExists(pfad);
        }

        function leseText(pfad) {
            schutz.pruefeSchreibziel(pfad);
            if (!existiert(pfad)) return null;
            var h = fs.openFile(pfad, "r");
            try { return new TextDecoder("utf-8").decode(h.readData()); } finally { h.close(); }
        }

        /**
         * Verschiebt <von> nach <nach> (beide nur in wgt-private; überschreibt). Bevorzugt moveFile (atomar). Schlägt moveFile fehl oder
         * antwortet es nicht innerhalb von moveMs, wird der Inhalt gelesen und direkt in das Ziel geschrieben (Ersatzweg); <von> wird danach
         * bestmöglich gelöscht. Nach dem ersten Fehler wird moveFile nicht mehr versucht.
         */
        function verschiebe(von, nach) {
            return new Promise(function (ok, err) {
                try { schutz.pruefeSchreibziel(von); schutz.pruefeSchreibziel(nach); } catch (e) { return err(e); }
                function ersatz(grund) {
                    move.defekt = true; move.fehler = String(grund && grund.message || grund || "unbekannt").slice(0, 80);
                    Promise.resolve().then(function () {
                        var inhalt = leseBytes(von);
                        return schreibeBytes(nach, inhalt).then(function () {
                            var c = leseBytes(nach);        // Prüflesen: keine halbe Datei – sonst Fehler, <von> (vollständig) bleibt als Rückfall erhalten
                            if (c.length !== inhalt.length) throw new Error("Prüflesen: Größe weicht ab (" + c.length + " statt " + inhalt.length + ")");
                        });
                    }).then(function () {
                        try { fs.deleteFile(von, function () { /* Aufräumen ist optional */ }, function () { /* Aufräumen ist optional */ }); } catch (e) { /* dito */ }
                        ok();
                    }, err);
                }
                if (move.defekt) return ersatz(move.fehler);
                var fertig = false;
                var timer = setTimeout(function () { if (!fertig) { fertig = true; ersatz("moveFile ohne Antwort"); } }, moveMs);
                try {
                    fs.moveFile(von, nach, true, function () { if (!fertig) { fertig = true; clearTimeout(timer); ok(); } },
                                function (e) { if (!fertig) { fertig = true; clearTimeout(timer); ersatz(e); } });
                } catch (e) { if (!fertig) { fertig = true; clearTimeout(timer); ersatz(e); } }
            });
        }

        function leseJson(pfad) {
            var t = leseText(pfad);
            if (t === null) return null;
            try { return JSON.parse(t); } catch (e) { return null; }
        }

        return { diagnose: function () { return { moveDefekt: move.defekt, moveFehler: move.fehler }; },
                 leseBytes: leseBytes, schreibeBytes: schreibeBytes, schreibeText: schreibeText, schreibeJson: schreibeJson,
                 leseText: leseText, leseJson: leseJson, existiert: existiert, ordnerAnlegen: ordnerAnlegen, verschiebe: verschiebe };
    }

    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.speicher = speicher; }
    if (typeof module !== "undefined" && module.exports) module.exports = speicher;
}());
