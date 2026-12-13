/* FilmArchiv TV – Anzeigeformate (rein, ohne DOM). */
(function () {
    "use strict";
    function dauer(sek) {
        if (!(sek > 0)) return "";
        var min = Math.round(sek / 60);
        if (min < 60) return min + " Min.";
        return Math.floor(min / 60) + " Std. " + (min % 60) + " Min.";
    }
    function zeit(sek) {
        sek = Math.max(0, Math.floor(sek || 0));
        var h = Math.floor(sek / 3600), m = Math.floor(sek % 3600 / 60), s = sek % 60;
        var zz = function (n) { return (n < 10 ? "0" : "") + n; };
        return h ? h + ":" + zz(m) + ":" + zz(s) : m + ":" + zz(s);
    }
    function restMin(position, gesamt) {
        if (!(gesamt > 0)) return "";
        return "noch " + dauer(Math.max(60, gesamt - position));
    }
    /** Seitenverhältnis-Etikett aus Hauptvideospur (Zahl, Breite/Höhe). */
    function format(video) {
        if (!video || !(video.seitenverhaeltnis > 0)) return "";
        var v = video.seitenverhaeltnis;
        if (v >= 2.2) return v.toFixed(1).replace(".", ",") + ":1";
        if (v >= 1.95) return "2:1";
        if (v >= 1.82) return "1,85:1";
        if (v >= 1.7) return "16:9";
        if (v >= 1.4) return "3:2";
        return "4:3";
    }
    function qualitaet(video) {
        if (!video || !video.hoehe) return "";
        var h = video.hoehe, b = video.breite;
        if (h >= 2000 || b >= 3800) return "4K";
        if (h >= 1000 || b >= 1900) return "HD 1080p";
        if (h >= 700 || b >= 1270) return "HD 720p";
        return "SD";
    }
    function datum(ms) {
        if (!ms) return "";
        var d = new Date(ms), zz = function (n) { return (n < 10 ? "0" : "") + n; };
        return zz(d.getDate()) + "." + zz(d.getMonth() + 1) + "." + d.getFullYear();
    }
    function bytes(n) {
        if (!(n >= 0)) return "";
        if (n >= 1e9) return (n / 1e9).toFixed(1).replace(".", ",") + " GB";
        return Math.round(n / 1e6) + " MB";
    }
    function mehrzahl(n, ein, viele) { return n + " " + (n === 1 ? ein : viele); }
    function html(t) {
        return String(t === undefined || t === null ? "" : t).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }
    /** Stabile Farbe für Kacheln ohne Bild. */
    function farbe(text) {
        var VERL = ["#3a1f5c,#12121a", "#1d3d5c,#0f1218", "#5c2a1f,#140f0f", "#1f4d3d,#0e1411", "#4d1f3a,#140e12", "#4a3b16,#13110c"];
        var h = 0; for (var i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
        return VERL[h % VERL.length];
    }
    /** Anzeigename einer Serie (Ordnername bereinigt). */
    function serienName(n) { return String(n).replace(/_ /g, ": ").replace(/^(.+?)\.(of|der|the)\.(.+)$/i, function (m) { return m.replace(/\./g, " "); }).replace(/\s+/g, " ").trim(); }
    var api = { dauer: dauer, zeit: zeit, restMin: restMin, format: format, qualitaet: qualitaet, datum: datum, bytes: bytes,
                mehrzahl: mehrzahl, html: html, farbe: farbe, serienName: serienName };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.format = api; }
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}());
