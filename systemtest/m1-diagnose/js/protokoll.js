(function () {
    "use strict";

    /** FATV.protokoll(window.localStorage, optionale Uhr in ms). Speicherfehler weiterreichen. */
    function protokoll(localStorage, jetzt) {
        const uhr = jetzt || Date.now;
        const schluessel = "FilmArchivTV.M1.Pruefwert";
        const eintraege = [];

        function melden(stufe, text) {
            eintraege.push({ zeit: uhr(), stufe: String(stufe), text: String(text) });
        }

        function speichern(wert) {
            if (typeof wert !== "string" || !wert.length) {
                throw new TypeError("Leerer oder ungültiger Prüfwert");
            }
            localStorage.setItem(schluessel, wert);
            return vergleichen(wert);
        }

        function lesen() {
            return localStorage.getItem(schluessel);
        }

        function vergleichen(wert) {
            return typeof wert === "string" && wert.length > 0 && lesen() === wert;
        }

        return { melden, eintraege, speichern, lesen, vergleichen };
    }

    if (typeof window !== "undefined") {
        window.FATV = window.FATV || {};
        window.FATV.protokoll = protokoll;
    }
    if (typeof module !== "undefined" && module.exports) module.exports = protokoll;
}());
