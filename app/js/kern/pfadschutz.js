/* FilmArchiv TV – Schreibschutz.
 * EINZIGE erlaubte Schreibwurzel ist der app-eigene Speicher "wgt-private".
 * USB-Platten (removable_*) und alle anderen Wurzeln sind für Schreibzugriffe gesperrt. */
(function () {
    "use strict";
    var WURZEL = "wgt-private";

    function SchreibschutzFehler(meldung) {
        var e = new Error("Schreibschutz: " + meldung);
        e.name = "SchreibschutzFehler";
        return e;
    }

    /** Prüft ein Schreibziel und gibt es unverändert zurück oder wirft. */
    function pruefeSchreibziel(pfad) {
        if (typeof pfad !== "string" || !pfad) throw SchreibschutzFehler("leeres Ziel");
        if (pfad.indexOf("\\") >= 0 || pfad.indexOf(":") >= 0 || pfad.indexOf("%") >= 0 || pfad.indexOf("\0") >= 0) throw SchreibschutzFehler("unzulässige Zeichen in " + pfad);
        var teile = pfad.split("/");
        if (teile[0] !== WURZEL) throw SchreibschutzFehler("Ziel außerhalb von wgt-private: " + pfad);
        for (var i = 1; i < teile.length; i++) {
            if (teile[i] === "" || teile[i] === "." || teile[i] === "..") throw SchreibschutzFehler("unzulässiger Pfadteil in " + pfad);
        }
        if (teile.length < 2) throw SchreibschutzFehler("Wurzel selbst ist kein Dateiziel");
        return pfad;
    }

    /** Lesepfade: nur Modus "r" erlaubt; jede andere Öffnungsart auf USB wird abgewiesen. */
    function pruefeLesemodus(modus) {
        if (modus !== "r") throw SchreibschutzFehler("nur Lesemodus r erlaubt, angefordert: " + modus);
        return modus;
    }

    /** Lesepfade im eigenen Paketordner: nur wgt-package/cover-vorab/(filme|serien)/<sha256>.jpg bzw. die Zuordnung (nur Lesen, nie ein Schreibziel). */
    function pruefePaketLeseziel(pfad) {
        if (typeof pfad !== "string" || !/^wgt-package\/cover-vorab\/(?:(?:filme|serien)\/[0-9a-f]{64}\.jpg|zuordnung-kompakt\.json)$/.test(pfad)) throw SchreibschutzFehler("unzulässiger Paket-Lesepfad: " + pfad);
        return pfad;
    }

    var api = { WURZEL: WURZEL, pruefeSchreibziel: pruefeSchreibziel, pruefeLesemodus: pruefeLesemodus, pruefePaketLeseziel: pruefePaketLeseziel };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.pfadschutz = api; }
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}());
