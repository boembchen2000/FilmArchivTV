/* FilmArchiv TV – Formate prüfen und verständlich melden. Begründung: Am TV geprüft ist nur H.264/AAC (M1).
 * Unbestätigte Formate werden versucht; schlägt AVPlay fehl, erscheint die passende Erklärung statt eines Fehlercodes. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;

    var VIDEO = { avc1: "H.264", avc3: "H.264", hvc1: "HEVC", hev1: "HEVC", av01: "AV1", mp4v: "MPEG-4 Part 2 (DivX/Xvid)", vp09: "VP9" };
    var UNSICHER_VIDEO = { av01: 1, mp4v: 1, vp09: 1 };
    var UNSICHER_TON = { "ac-3": "AC-3 (Dolby Digital)", "ec-3": "E-AC-3 (Dolby Digital Plus)", dtsc: "DTS", "dts ": "DTS" };

    /** pruefe(datei) -> { abspielbar, videoName, hinweis, fehlertext } */
    function pruefe(datei) {
        var pfad = (datei && datei.pfad) || "";
        var endung = (pfad.match(/\.([a-z0-9]+)$/i) || [])[1];
        endung = endung ? endung.toLowerCase() : "";
        if (endung && endung !== "mp4" && endung !== "m4v") {
            var t = endung === "avi" ? "AVI-Dateien kann FilmArchiv TV nicht abspielen. Bitte die Datei am PC in MP4 umwandeln."
                                     : "Das Dateiformat ." + endung + " wird nicht unterstützt (nur MP4).";
            return { abspielbar: false, hinweis: null, fehlertext: t };
        }
        var v = datei && datei.video, codec = v && v.codec, ton = (datei && datei.audio) || [];
        var gruende = [];
        if (codec && UNSICHER_VIDEO[codec]) gruende.push("Bildformat " + VIDEO[codec]);
        ton.forEach(function (a) { if (UNSICHER_TON[a]) gruende.push("Tonformat " + UNSICHER_TON[a]); });
        var name = codec ? (VIDEO[codec] || codec) : "unbekannt";
        var fehlertext = gruende.length
            ? "Diese Datei kann der Fernseher nicht abspielen: " + gruende.join(" und ") + " wird hier nicht unterstützt. Bitte am PC in H.264/AAC umwandeln."
            : "Diese Datei konnte nicht abgespielt werden" + (codec ? " (" + name + ")" : "") + ". Die Datei ist evtl. beschädigt oder nutzt ein nicht unterstütztes Format.";
        var hinweis = null;
        if (ton.some(function (a) { return UNSICHER_TON[a]; }) && !(codec && UNSICHER_VIDEO[codec]))
            hinweis = "Tonformat " + ton.filter(function (a) { return UNSICHER_TON[a]; }).map(function (a) { return UNSICHER_TON[a]; })[0] + " – falls kein Ton zu hören ist, unterstützt der Fernseher es in Apps nicht.";
        return { abspielbar: true, videoName: name, hinweis: hinweis, fehlertext: fehlertext };
    }
    var api = { pruefe: pruefe };

    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.formate = api; }
    if (knoten) module.exports = api;
}());
