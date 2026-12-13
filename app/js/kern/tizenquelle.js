/* FilmArchiv TV – Anbindung an tizen.filesystem (USB nur Modus "r"). Auf dem TV geprüft im Systemtest M1:
 * listStorages, resolve(label, ..., "r"), listFiles, openFile(pfad, "r"), readData. */
(function () {
    "use strict";
    var schutz = (typeof module !== "undefined" && module.exports) ? require("./pfadschutz.js") : window.FATV.pfadschutz;

    function tizenquelle(fs) {
        function platten() {
            return new Promise(function (ok, err) { fs.listStorages(ok, err); }).then(function (alle) {
                return alle.filter(function (s) { return s.type === "EXTERNAL" && s.state === "MOUNTED"; }).map(function (s) { return s.label; });
            });
        }
        function quelle(label) {
            return {
                wurzel: function () { return new Promise(function (ok, err) { fs.resolve(label, ok, err, schutz.pruefeLesemodus("r")); }); },
                liste: function (ordner) {
                    return new Promise(function (ok, err) { ordner.listFiles(ok, err); }).then(function (l) {
                        return l.map(function (f) {
                            return { name: f.name, istOrdner: f.isDirectory, bytes: f.fileSize, griff: f,
                                     geaendert: f.modified ? f.modified.getTime() : null };
                        });
                    });
                }
            };
        }
        function wurzelOrdner(label) {
            var q = quelle(label);
            return q.wurzel().then(q.liste).then(function (l) { return l.filter(function (e) { return e.istOrdner; }).map(function (e) { return e.name; }); });
        }
        /** Leser für MP4-Analyse; pfad = virtueller Pfad "removable_sdX/..." */
        function oeffneLeser(pfad, groesse) {
            var h = fs.openFile(pfad, schutz.pruefeLesemodus("r"));
            return {
                groesse: groesse,
                lies: function (offset, laenge) { h.seek(offset); return h.readData(Math.min(laenge, Math.max(0, groesse - offset))); },
                schliessen: function () { h.close(); }
            };
        }
        return { platten: platten, quelle: quelle, wurzelOrdner: wurzelOrdner, oeffneLeser: oeffneLeser };
    }

    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.tizenquelle = tizenquelle; }
    if (typeof module !== "undefined" && module.exports) module.exports = tizenquelle;
}());
