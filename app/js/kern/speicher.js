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

        function nameVon(pfad) { return pfad.slice(pfad.lastIndexOf("/") + 1); }
        function mitFrist(fn, text) {
            return new Promise(function (ok, err) {
                var fertig = false;
                var timer = setTimeout(function () { if (!fertig) { fertig = true; err(new Error(text + " ohne Antwort")); } }, moveMs);
                try { fn(function () { if (!fertig) { fertig = true; clearTimeout(timer); ok(); } }, function (e) { if (!fertig) { fertig = true; clearTimeout(timer); err(e || new Error(text + " fehlgeschlagen")); }; }); }
                catch (e) { if (!fertig) { fertig = true; clearTimeout(timer); err(e); } }
            });
        }
        function umbenennen(pfad, neuerName) { return mitFrist(function (ok, err) { fs.rename(pfad, neuerName, ok, err); }, "rename"); }
        function loeschen(pfad) {
            return new Promise(function (ok) {
                try { fs.deleteFile(pfad, function () { ok(); }, function () { ok(); }); } catch (e) { ok(); }     // Aufräumen ist optional
            });
        }

        /**
         * Verschiebt <von> (z. B. <ziel>.neu) nach <nach> (beide nur in wgt-private). Normaler Weg: fs.rename (Tizen >= 5.0). Achtung: fs.moveFile erwartet als Ziel einen
         * ORDNER ("destinationPath: A destination directory path to move the file to") und scheitert mit einem Dateinamen als Ziel – deshalb wird es nicht verwendet.
         * rename überschreibt laut Doku nicht ("IOError, if a file … with conflicting name already exists"), daher: vorhandenes Ziel vorher als <nach>.alt sichern,
         * dann <von> auf den Zielnamen umbenennen, dann .alt löschen. Schlägt rename fehl oder antwortet es nicht, folgt der Ersatzweg (Inhalt lesen und direkt ins Ziel
         * schreiben, mit Prüflesen); <von> wird danach bestmöglich gelöscht. Nach dem ersten Fehler wird rename nicht mehr versucht.
         */
        function verschiebe(von, nach) {
            return new Promise(function (ok, err) {
                try { schutz.pruefeSchreibziel(von); schutz.pruefeSchreibziel(nach); schutz.pruefeSchreibziel(nach + ".alt"); } catch (e) { return err(e); }
                var alt = nach + ".alt", name = nameVon(nach);
                function ersatz(grund) {
                    move.defekt = true; move.fehler = String(grund && grund.message || grund || "unbekannt").slice(0, 80);
                    Promise.resolve().then(function () {
                        var inhalt = leseBytes(von);
                        return schreibeBytes(nach, inhalt).then(function () {
                            var c = leseBytes(nach);        // Prüflesen: keine halbe Datei – sonst Fehler, <von> (vollständig) bleibt als Rückfall erhalten
                            if (c.length !== inhalt.length) throw new Error("Prüflesen: Größe weicht ab (" + c.length + " statt " + inhalt.length + ")");
                        });
                    }).then(function () { return loeschen(von); }).then(ok, err);
                }
                if (move.defekt || typeof fs.rename !== "function") return ersatz(typeof fs.rename !== "function" ? "rename nicht verfügbar" : move.fehler);
                var zielDa = false;
                Promise.resolve().then(function () {
                    zielDa = existiert(nach);
                    if (!existiert(alt)) return;
                    return loeschen(alt);
                }).then(function () {
                    return zielDa ? umbenennen(nach, name + ".alt") : undefined;
                }).then(function () {
                    return umbenennen(von, name);
                }).then(function () {
                    return zielDa ? loeschen(alt) : undefined;
                }).then(ok, function (e) {
                    // misslungen: liegt das Ziel nicht mehr da, die Sicherung zurückholen, dann Ersatzweg
                    Promise.resolve().then(function () {
                        if (!existiert(nach) && existiert(alt)) return umbenennen(alt, name);
                    }).then(function () { ersatz(e); }, function () { ersatz(e); });
                });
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
