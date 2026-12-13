/* FilmArchiv TV – Serienerkennung (Portierung von series.recognize() des Windows-FilmArchivs).
 * Reine Funktion ohne Dateizugriff. Ohne Lookbehind und ohne Unicode-Flag (Tizen 5.5 nicht bestätigt):
 * "davor kein Buchstabe/keine Ziffer" wird über eine vorangestellte Gruppe (^|Trenner) nachgebildet. */
(function () {
    "use strict";

    var BUCHST = "A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF";
    var VOR = "(?:^|[^" + BUCHST + "])";            // entspricht (?<![^\W_]) aus Python
    var NACH_ZIFFER = "(?!\\d)";
    var SE = [
        new RegExp(VOR + "s(?:taffel)?\\s*(\\d{1,2})[\\s_.,-]*(?:e(?:p(?:isode)?)?|f(?:olge|lg)?\\.?)\\s*(\\d{1,3})" + NACH_ZIFFER, "gi"),
        new RegExp(VOR + "(\\d{1,2})\\s*x\\s*(\\d{1,3})" + NACH_ZIFFER, "gi"),
        new RegExp(VOR + "(?:st\\.|teil)\\s*(\\d{1,2})[\\s_,.-]+(?:f(?:lg|olge)?\\.?)\\s*(\\d{1,3})" + NACH_ZIFFER, "gi")
    ];
    var EP = new RegExp(VOR + "(?:folge|flg\\.?|ep(?:isode)?\\.?)\\s*(\\d{1,3})" + NACH_ZIFFER, "gi");
    var SEASON = /(?:^|[\s._-])(?:s(?:taffel)?|teil)\s*(\d{1,2})$/i;
    var TECH = new RegExp(VOR + "(?:720p|1080p|2160p|480p|4k|uhd|web(?:[.-]?dl|rip)?|bluray|hdtv|[hx]26[45]|hevc|aac|ac3|dts|german[._ ](?=web|720p|1080p)|mkv)(?![" + BUCHST + "])", "i");
    var UNBEKANNT = ["neuer ordner", "new folder", "unbekannt"];
    var KEINE_FOLGE = [264, 265, 480, 576, 720];
    var RAND = /^[\s\-,_.()\u2022]+|[\s\-,_.()\u2022]+$/g;
    var FUEHREND = /^[^0-9A-Za-z\u00C0-\u024F\u1E00-\u1EFF]+/;

    function escape(text) { return text.replace(/[.*+?^$\{\}()|[\]\\]/g, "\\$&"); }
    function klein(text) { return String(text || "").toLowerCase(); }

    function alleTreffer(re, text, beiTreffer) {
        re.lastIndex = 0;
        var m;
        while ((m = re.exec(text)) !== null) {
            var start = m.index + (m[0].length - m[0].replace(FUEHREND, "").length);
            beiTreffer(m, start, m.index + m[0].length);
            // Trenner am Ende darf Anfang des nächsten Treffers sein
            re.lastIndex = Math.max(m.index + 1, m.index + m[0].length - 1);
        }
    }

    function ordnerStaffel(name, serie) {
        var m = SEASON.exec(name);
        if (m) return parseInt(m[1], 10);
        if (serie) {
            var r = new RegExp("^" + escape(serie) + "[ _-]+(\\d{1,2})$", "i").exec(name);
            if (r) return parseInt(r[1], 10);
        }
        return null;
    }

    function istUnbrauchbarerTitel(titel, serie) {
        var t = klein(titel).trim();
        if (!t) return true;
        if (t === klein(serie).trim()) return true;
        if (t === "netflix" || t === "netflix video" || t === "german") return true;
        if (/^\d+$/.test(t)) return true;
        var probe = " " + t + " ";
        for (var i = 0; i < SE.length; i++) { SE[i].lastIndex = 0; var m = SE[i].exec(probe); if (m && m[0].trim().length >= t.length - 1) return true; }
        EP.lastIndex = 0;
        var e = EP.exec(probe);
        if (e && e[0].trim().length >= t.length - 1) return true;
        return false;
    }

    function bereinigeTitel(text) {
        var t = String(text || "").replace(/_\d$/, "");
        var m = TECH.exec(t);
        if (m) t = t.slice(0, m.index + (m[0].length - m[0].replace(FUEHREND, "").length));
        t = t.replace(/_/g, " ").replace(/\s+/g, " ");
        return t.replace(RAND, "").trim();
    }

    /**
     * erkenne(relativ, tags?) -> { serie, staffel, folge, titel, konflikt, grund }
     * relativ: Pfad ab Plattenwurzel, Trenner "/" oder "\"; tags optional { titel, serie, staffel, folge } aus MP4.
     */
    function erkenne(relativ, tags) {
        tags = tags || {};
        var teile = String(relativ).split(/[\\/]+/).filter(function (x) { return x !== ""; });
        var datei = teile.pop() || "";
        var stamm = datei.replace(/\.[^.]+$/, "");
        var serie = "";
        var staffeln = [];
        var folgen = [];
        function plusStaffel(n) { if (n !== null && !isNaN(n) && n >= 0 && n <= 99 && staffeln.indexOf(n) < 0) staffeln.push(n); }
        function plusFolge(n) { if (n !== null && !isNaN(n) && n >= 1 && n <= 999 && folgen.indexOf(n) < 0) folgen.push(n); }

        if (teile.length >= 2 && (/^[A-Za-z#]$/.test(teile[0]) || klein(teile[0]) === "neu")) serie = teile[1];
        if (serie && (UNBEKANNT.indexOf(klein(serie).trim()) >= 0 || /^(?:s(?:taffel)?|teil)\s*\d{1,2}$/i.test(serie.trim()))) serie = "";
        if (serie) {
            var eigen = SEASON.exec(serie);
            if (eigen) {
                plusStaffel(parseInt(eigen[1], 10));
                serie = serie.slice(0, eigen.index).replace(/[\s._-]+$/, "");
            }
        }
        for (var i = 2; i < teile.length; i++) plusStaffel(ordnerStaffel(teile[i], serie));
        if (!serie && tags.serie) serie = String(tags.serie).trim();

        var marken = [];
        SE.forEach(function (re) {
            alleTreffer(re, stamm, function (m, s, e) { plusStaffel(parseInt(m[1], 10)); plusFolge(parseInt(m[2], 10)); marken.push([s, e]); });
        });
        if (serie) {
            var sd = new RegExp("^" + escape(serie) + "\\s*-\\s*(\\d{1,2})\\s*-\\s*(\\d{1,3})(?!\\d)", "i").exec(stamm);
            if (sd) { plusStaffel(parseInt(sd[1], 10)); plusFolge(parseInt(sd[2], 10)); marken.push([0, sd[0].length]); }
        }
        alleTreffer(EP, stamm, function (m, s, e) { plusFolge(parseInt(m[1], 10)); marken.push([s, e]); });
        if (!folgen.length && serie) {
            var us = new RegExp("^" + escape(serie) + "\\s*_\\s*(\\d{1,3})$", "i").exec(stamm);
            if (us && KEINE_FOLGE.indexOf(parseInt(us[1], 10)) < 0) { plusFolge(parseInt(us[1], 10)); marken.push([0, stamm.length]); }
        }
        if (tags.staffel !== undefined && tags.staffel !== null && tags.staffel !== "") plusStaffel(parseInt(tags.staffel, 10));
        if (tags.folge !== undefined && tags.folge !== null && tags.folge !== "") plusFolge(parseInt(tags.folge, 10));

        var ergebnis = { serie: serie, staffel: null, folge: null, titel: "", konflikt: false, grund: "" };
        var zahl = function (a, b) { return a - b; };
        if (staffeln.length > 1 || folgen.length > 1) {
            ergebnis.konflikt = true;
            ergebnis.grund = "Widerspruch: Staffelangaben [" + staffeln.sort(zahl).join(", ") + "], Folgenangaben [" + folgen.sort(zahl).join(", ") + "]";
        } else {
            if (staffeln.length === 1) ergebnis.staffel = staffeln[0];
            if (folgen.length === 1) ergebnis.folge = folgen[0];
            var fehlt = [];
            if (!serie) fehlt.push("Serie");
            if (ergebnis.staffel === null) fehlt.push("Staffel");
            if (ergebnis.folge === null) fehlt.push("Episode");
            if (fehlt.length) ergebnis.grund = "Unbekannt: " + fehlt.join(", ");
        }

        var titel = "";
        if (tags.titel && !istUnbrauchbarerTitel(tags.titel, serie)) titel = bereinigeTitel(tags.titel);
        if (!titel) {
            marken.sort(function (a, b) { return a[1] - b[1]; });
            var rest = "";
            if (marken.length) {
                var letzte = marken[marken.length - 1];
                rest = bereinigeTitel(stamm.slice(letzte[1]));
                if (istUnbrauchbarerTitel(rest, serie) && marken.length > 1) {
                    var davor = marken[marken.length - 2];
                    if (davor[1] <= letzte[0]) rest = bereinigeTitel(stamm.slice(davor[1], letzte[0]));
                }
            }
            if (!istUnbrauchbarerTitel(rest, serie)) titel = rest;
        }
        ergebnis.titel = titel;
        return ergebnis;
    }

    var api = { erkenne: erkenne, ordnerStaffel: ordnerStaffel, bereinigeTitel: bereinigeTitel, VERSION: 1 };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.serienerkennung = api; }
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}());
