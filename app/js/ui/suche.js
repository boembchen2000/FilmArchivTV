/* FilmArchiv TV – Suche über Filme und Serien, umlauttolerant (ä = ae = a, ß = ss, Akzente egal). Rein, ohne DOM. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;

    /** normalisiere("Das Vermächtnis – Teil 2") -> "das vermachtnis teil 2" */
    function normalisiere(s) {
        s = String(s || "").toLowerCase().replace(/ß/g, "ss").replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u");
        if (s.normalize) s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        s = s.replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u");
        return s.replace(/['’´\x60]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    }

    /** index(modell) -> Einträge { art, titel, norm, ref } */
    function index(m) {
        var e = [];
        m.genres.forEach(function (g) { g.filme.forEach(function (f) { e.push({ art: "film", titel: f.titel, norm: normalisiere(f.titel), ref: f }); }); });
        m.serien.forEach(function (se) { e.push({ art: "serie", titel: se.name, norm: normalisiere(se.name), ref: se }); });
        return e;
    }

    function rang(norm, woerter, ganz) {
        if (norm === ganz) return 0;
        if (norm.indexOf(ganz) === 0) return 1;
        var teile = norm.split(" "), summe = 0;
        for (var i = 0; i < woerter.length; i++) {
            var w = woerter[i], best = 9;
            for (var j = 0; j < teile.length; j++) {
                if (teile[j] === w) best = Math.min(best, 0);
                else if (teile[j].indexOf(w) === 0) best = Math.min(best, 1);
                else if (teile[j].indexOf(w) > 0) best = Math.min(best, 2);
            }
            if (best === 9 && norm.replace(/ /g, "").indexOf(w) >= 0) best = 3; // z. B. "spiderman" findet "spider man"
            if (best === 9) return -1;
            summe += best;
        }
        return 2 + summe;
    }

    /** suche(idx, text, max) -> { filme: [film], serien: [serie], anzahl } */
    function suche(idx, text, max) {
        var ganz = normalisiere(text);
        if (!ganz) return { filme: [], serien: [], anzahl: 0 };
        var woerter = ganz.split(" ");
        var treffer = [];
        idx.forEach(function (e) { var r = rang(e.norm, woerter, ganz); if (r >= 0) treffer.push({ e: e, r: r }); });
        treffer.sort(function (a, b) { return a.r - b.r || a.e.titel.localeCompare(b.e.titel, "de", { sensitivity: "base" }); });
        max = max || 40;
        var filme = [], serien = [];
        treffer.forEach(function (t) { var z = t.e.art === "film" ? filme : serien; if (z.length < max) z.push(t.e.ref); });
        return { filme: filme, serien: serien, anzahl: treffer.length };
    }

    var api = { normalisiere: normalisiere, index: index, suche: suche };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.suche = api; }
    if (knoten) module.exports = api;
}());
