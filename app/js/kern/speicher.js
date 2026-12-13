/* FilmArchiv TV – App-Speicher (wgt-private). Einzige Datei mit Schreibaufrufen.
 * Jeder Schreibaufruf läuft vorher durch pfadschutz.pruefeSchreibziel(). */
(function () {
    "use strict";
    var schutz = (typeof module !== "undefined" && module.exports) ? require("./pfadschutz.js") : window.FATV.pfadschutz;

    /** speicher(fs) mit fs = tizen.filesystem (Tizen >= 5.0: openFile, createDirectory, moveFile, pathExists). */
    function speicher(fs) {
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

        /** Atomar: erst <pfad>.neu schreiben, dann über das Ziel verschieben. */
        function schreibeJson(pfad, wert) {
            var neu = schutz.pruefeSchreibziel(pfad + ".neu");
            schutz.pruefeSchreibziel(pfad);
            return schreibeText(neu, JSON.stringify(wert)).then(function () {
                return new Promise(function (ok, err) {
                    fs.moveFile(schutz.pruefeSchreibziel(neu), schutz.pruefeSchreibziel(pfad), true, ok, err);
                });
            });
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

        /** Verschiebt <von> nach <nach> (beide nur in wgt-private; überschreibt atomar). */
        function verschiebe(von, nach) {
            return new Promise(function (ok, err) {
                try { fs.moveFile(schutz.pruefeSchreibziel(von), schutz.pruefeSchreibziel(nach), true, ok, err); } catch (e) { err(e); }
            });
        }

        function leseJson(pfad) {
            var t = leseText(pfad);
            if (t === null) return null;
            try { return JSON.parse(t); } catch (e) { return null; }
        }

        return { schreibeBytes: schreibeBytes, schreibeText: schreibeText, schreibeJson: schreibeJson,
                 leseText: leseText, leseJson: leseJson, existiert: existiert, ordnerAnlegen: ordnerAnlegen, verschiebe: verschiebe };
    }

    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.speicher = speicher; }
    if (typeof module !== "undefined" && module.exports) module.exports = speicher;
}());
