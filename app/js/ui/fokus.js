/* FilmArchiv TV – Fokuslogik (rein, ohne DOM).
 * pos = { z, s }; z = -1 ist die Navigationsleiste. laengen = Elemente je Zeile. modus "zeilen" (Spalte je Zeile merken) oder "raster". */
(function () {
    "use strict";
    function neu(navLaenge, navAktiv) { return { z: 0, s: 0, nav: navAktiv || 0, navLaenge: navLaenge, merk: {} }; }

    function bewege(zustand, laengen, richtung, modus) {
        var z = zustand.z, s = zustand.s;
        if (z === -1) {
            if (richtung === "links") zustand.nav = Math.max(0, zustand.nav - 1);
            else if (richtung === "rechts") zustand.nav = Math.min(zustand.navLaenge - 1, zustand.nav + 1);
            else if (richtung === "unten" && laengen.length && laengen[0] > 0) { zustand.z = 0; zustand.s = Math.min(zustand.merk[0] || 0, laengen[0] - 1); }
            return zustand;
        }
        if (richtung === "links") { if (s > 0) zustand.s = s - 1; }
        else if (richtung === "rechts") { if (s < laengen[z] - 1) zustand.s = s + 1; }
        else if (richtung === "oben" || richtung === "unten") {
            var ziel = z + (richtung === "oben" ? -1 : 1);
            while (ziel >= 0 && ziel < laengen.length && !laengen[ziel]) ziel += richtung === "oben" ? -1 : 1;
            if (ziel < 0) { zustand.merk[z] = s; zustand.z = -1; return zustand; }
            if (ziel >= laengen.length) return zustand;
            zustand.merk[z] = s;
            zustand.z = ziel;
            zustand.s = modus === "raster" ? Math.min(s, laengen[ziel] - 1) : Math.min(zustand.merk[ziel] || 0, laengen[ziel] - 1);
        }
        return zustand;
    }

    /** Verschiebung einer Kachelreihe, damit die fokussierte Kachel sichtbar ist (Netflix: so wenig wie möglich). */
    function versatz(alt, index, breite, abstand, sichtbar) {
        var links = index * (breite + abstand), rechts = links + breite;
        if (links - alt < 0) return links;
        if (rechts - alt > sichtbar) return rechts - sichtbar;
        return alt;
    }

    var TASTEN = { 37: "links", 38: "oben", 39: "rechts", 40: "unten", 13: "ok", 10009: "zurueck", 27: "zurueck", 8: "zurueck" , 10252: "playpause", 415: "play", 19: "pause", 413: "stopp", 412: "ruecklauf", 417: "vorlauf"};
    var api = { neu: neu, bewege: bewege, versatz: versatz, TASTEN: TASTEN };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.fokus = api; }
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}());
