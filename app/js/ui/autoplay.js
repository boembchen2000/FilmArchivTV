/* FilmArchiv TV – Autoplay (P-015): nächste Folge nach dem regulären Ende einer Folge. Rein, ohne DOM.
 * Voreinstellung AUS: ohne Zutun des Benutzers bleibt es bei der bisherigen Vorauswahl ohne automatischen Start.
 * Die nächste Folge ist dieselbe wie bei der Vorauswahl der Folgenauswahl (ansichten.js): der nächste vorhandene Eintrag
 * derselben Staffel – Lücken werden übersprungen (z. B. F2 -> F7), nach der letzten Folge gibt es keine. */
(function () {
    "use strict";
    var VORLAUF_SEK = 8;         // so lange steht der Hinweis „Nächste Folge …“, bevor sie startet (Zurück bricht ab)
    var STANDARD = { autoplay: false };

    /** Nächste vorhandene Folge derselben Staffel als Wiedergabe-Eintrag, sonst null (Film, Datei ohne Staffel, letzte Folge). */
    function naechsteFolge(e) {
        if (!e || e.art !== "folge" || !e.staffel || !e.staffel.folgen || !e.datei) return null;
        var fl = e.staffel.folgen;
        for (var i = 0; i < fl.length; i++) {
            var f = fl[i], d0 = f && f.dateien && f.dateien[0];
            if (f === e.folge || (d0 && d0.schluessel === e.datei.schluessel)) {
                var n = fl[i + 1];
                return n && n.dateien && n.dateien[0] ? { art: "folge", serie: e.serie, staffel: e.staffel, folge: n, datei: n.dateien[0] } : null;
            }
        }
        return null;
    }
    /** Autoplay nur: Schalter an, reguläres Ende (nicht Zurück/Stopp, TV-Aus/Standby, Formatfehler), Wiedergabe lief wirklich, es gibt eine nächste Folge. */
    function soll(an, grund, gestartet, e) { return an === true && grund === "ende" && !!gestartet && !!naechsteFolge(e); }
    /** Startstelle wie beim OK in der Folgenauswahl: angefangene Folge an der gespeicherten Stelle, gesehene (> 95 %) oder neue von vorn. */
    function startPosition(verlauf, schluessel) {
        for (var i = 0; i < (verlauf || []).length; i++) {
            var v = verlauf[i];
            if (v.schluessel === schluessel) return v.dauer && v.position / v.dauer < 0.95 ? v.position : 0;
        }
        return 0;
    }
    function hinweis(n) { return "Nächste Folge: S" + n.staffel.staffel + " · F" + n.folge.folge; }

    /** Einstellungen aus den gespeicherten Einträgen [{ schluessel, wert, zeit }] (wgt-private/einstellungen-v1.json); Unbrauchbares -> Voreinstellung. */
    function ausEintraegen(eintraege) {
        var e = { autoplay: STANDARD.autoplay };
        (eintraege || []).forEach(function (x) { if (x && x.schluessel === "autoplay" && typeof x.wert === "boolean") e.autoplay = x.wert; });
        return e;
    }
    function alsEintraege(einst, zeit) { return [{ schluessel: "autoplay", wert: !!(einst && einst.autoplay), zeit: zeit }]; }

    var api = { naechsteFolge: naechsteFolge, soll: soll, startPosition: startPosition, hinweis: hinweis, ausEintraegen: ausEintraegen, alsEintraege: alsEintraege,
        VORLAUF_SEK: VORLAUF_SEK, STANDARD: STANDARD };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.autoplay = api; }
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}());
