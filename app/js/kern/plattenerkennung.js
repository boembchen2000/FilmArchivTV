/* FilmArchiv TV – Platten über den INHALT erkennen (nicht über Label oder Einhängereihenfolge).
 * Serienplatte: Wurzel besteht überwiegend aus Buchstabenordnern A–Z (plus "NEU").
 * Filmplatte: Wurzel mit Genre-Ordnern (Namen länger als ein Zeichen). */
(function () {
    "use strict";
    var IGNORIERT = /^(?:\$recycle\.bin|system volume information|\..*|found\.\d+|lost\+found)$/i;

    function relevant(namen) { return namen.filter(function (n) { return !IGNORIERT.test(n); }); }

    /** fingerabdruck: stabiler Text-Hash der sortierten Wurzelordner (FNV-1a 32 Bit, hex). */
    function fingerabdruck(namen) {
        var text = relevant(namen).map(function (n) { return n.toLowerCase(); }).sort().join("\n");
        var h = 0x811c9dc5;
        for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
        return ("0000000" + h.toString(16)).slice(-8);
    }

    /** klassifiziere(ordnerNamen) -> { art: "serien"|"filme"|"unbekannt", sicherheit, fingerabdruck, ordner } */
    function klassifiziere(ordnerNamen) {
        var namen = relevant(ordnerNamen || []);
        var buchstaben = namen.filter(function (n) { return /^[A-Za-z#]$/.test(n) || /^neu$/i.test(n); });
        var genres = namen.filter(function (n) { return n.length > 1 && !/^neu$/i.test(n); });
        var art = "unbekannt", sicherheit = 0;
        if (buchstaben.length >= 5 && buchstaben.length / namen.length >= 0.6) { art = "serien"; sicherheit = buchstaben.length / namen.length; }
        else if (genres.length >= 2 && buchstaben.length / Math.max(1, namen.length) < 0.3) { art = "filme"; sicherheit = genres.length / namen.length; }
        return { art: art, sicherheit: Math.round(sicherheit * 100) / 100, fingerabdruck: fingerabdruck(namen), ordner: namen.slice() };
    }

    /** Ähnlichkeit zweier Ordnerlisten (Jaccard), zum Wiedererkennen einer bekannten Platte nach Änderungen. */
    function aehnlichkeit(a, b) {
        var A = relevant(a).map(function (x) { return x.toLowerCase(); }), Bm = relevant(b).map(function (x) { return x.toLowerCase(); });
        var schnitt = A.filter(function (x) { return Bm.indexOf(x) >= 0; }).length;
        var verein = A.length + Bm.length - schnitt;
        return verein ? schnitt / verein : 0;
    }

    /**
     * zuordnen(gefundene, bekannte): gefundene = [{label, klasse}], bekannte = [{id, art, ordner}] aus dem Cache.
     * Liefert [{label, id, art, neu}] – jede bekannte Platte höchstens einmal; Label dient nur als aktueller Zugriffsweg.
     */
    function zuordnen(gefundene, bekannte) {
        var vergeben = {}, belegt = {};
        (bekannte || []).forEach(function (b) { belegt[b.id] = true; });
        return gefundene.map(function (g) {
            var beste = null, wert = 0;
            (bekannte || []).forEach(function (b) {
                if (vergeben[b.id] || b.art !== g.klasse.art) return;
                var w = aehnlichkeit(b.ordner || [], g.klasse.ordner);
                if (w > wert) { wert = w; beste = b; }
            });
            if (beste && wert >= 0.5) { vergeben[beste.id] = true; return { label: g.label, id: beste.id, art: g.klasse.art, neu: false }; }
            // Neue Platte: ID aus dem Inhalt; zwei gleichartige Platten bekommen nie dieselbe ID (keine fremden Katalog-/Verlaufsdaten)
            var basis = g.klasse.art + "-" + g.klasse.fingerabdruck, id = basis, n = 1;
            while (belegt[id]) { n++; id = basis + "-" + n; }
            belegt[id] = true; vergeben[id] = true;
            return { label: g.label, id: id, art: g.klasse.art, neu: true };
        });
    }

    var api = { klassifiziere: klassifiziere, fingerabdruck: fingerabdruck, aehnlichkeit: aehnlichkeit, zuordnen: zuordnen };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.plattenerkennung = api; }
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}());
