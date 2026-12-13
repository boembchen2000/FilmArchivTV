/* FilmArchiv TV – Bildfläche seitenrichtig einpassen (Letterbox/Pillarbox), nie strecken. Rein, ohne DOM. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;

    /** rechteck(seitenverhaeltnis, breite, hoehe) -> { x, y, b, h, art } ; ohne gültiges Verhältnis: ganzer Schirm, art "geraet" (AVPlay LETTER_BOX). */
    function rechteck(sv, breite, hoehe) {
        breite = breite || 1920; hoehe = hoehe || 1080;
        if (!(sv > 0.2 && sv < 10)) return { x: 0, y: 0, b: breite, h: hoehe, art: "geraet" };
        var schirm = breite / hoehe, b, h;
        if (Math.abs(sv - schirm) < 0.01) { b = breite; h = hoehe; }
        else if (sv > schirm) { b = breite; h = Math.round(breite / sv / 2) * 2; }
        else { h = hoehe; b = Math.round(hoehe * sv / 2) * 2; }
        return { x: (breite - b) / 2, y: (hoehe - h) / 2, b: b, h: h, art: sv > schirm + 0.01 ? "letterbox" : (sv < schirm - 0.01 ? "pillarbox" : "voll") };
    }
    var api = { rechteck: rechteck };

    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.letterbox = api; }
    if (knoten) module.exports = api;
}());
