/* FilmArchiv TV – rein lesendes Einlesen aller MP4 einer Platte.
 * quelle: { wurzel(): Promise<Ordner>, liste(ordner): Promise<[Eintrag]> } mit Eintrag { name, istOrdner, bytes, geaendert(ms), griff }.
 * Reihenfolge = Reihenfolge, in der die Platte die Einträge liefert ("Plattenreihenfolge"), Tiefensuche. */
(function () {
    "use strict";
    var IGNORIERT = /^(?:\$recycle\.bin|system volume information|\..*)$/i;

    function scanne(quelle, optionen) {
        optionen = optionen || {};
        var abgebrochen = function () { return !!(optionen.abbruch && optionen.abbruch()); };
        var ergebnis = { dateien: [], ordner: 0, fehler: [], abgebrochen: false };
        var nr = 0;
        function lauf(ordner, pfad) {
            if (abgebrochen()) { ergebnis.abgebrochen = true; return Promise.resolve(); }
            return quelle.liste(ordner).then(function (eintraege) {
                var kette = Promise.resolve();
                eintraege.forEach(function (e) {
                    kette = kette.then(function () {
                        if (abgebrochen()) { ergebnis.abgebrochen = true; return; }
                        if (IGNORIERT.test(e.name)) return;
                        var rel = pfad ? pfad + "/" + e.name : e.name;
                        if (e.istOrdner) { ergebnis.ordner++; return lauf(e.griff, rel); }
                        if (/\.mp4$/i.test(e.name)) {
                            ergebnis.dateien.push({ pfad: rel, bytes: e.bytes, geaendert: e.geaendert, ordnung: nr++ });
                            if (optionen.fortschritt && nr % 50 === 0) optionen.fortschritt(nr);
                        }
                    });
                });
                return kette;
            }, function (fehler) { ergebnis.fehler.push(pfad + ": " + String(fehler && fehler.message || fehler)); });
        }
        return quelle.wurzel().then(function (w) { return lauf(w, ""); }).then(function () { return ergebnis; });
    }

    var api = { scanne: scanne };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.scanner = api; }
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}());
