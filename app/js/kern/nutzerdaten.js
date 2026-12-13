/* FilmArchiv TV – Nutzerdaten (Verlauf/Positionen, Meine Liste) dauerhaft und NUR in wgt-private.
 * Schreiben atomar über speicher.schreibeJson (<datei>.neu → moveFile). Kaputte Dateien werden gesichert (wgt-private/defekt/) und ersetzt. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;
    var DATEIEN = { verlauf: "wgt-private/verlauf-v1.json", liste: "wgt-private/liste-v1.json" };
    var MAX = { verlauf: 400, liste: 1000 };
    var VERSION = 1;

    function zahl(x) { return typeof x === "number" && isFinite(x) && x >= 0; }
    var PRUEFE = {
        verlauf: function (e) { return e && typeof e.schluessel === "string" && e.schluessel.indexOf("|") > 0 && zahl(e.position) && (e.dauer === undefined || zahl(e.dauer)) && zahl(e.zeit); },
        liste: function (e) { return e && typeof e.schluessel === "string" && (e.art === "film" || e.art === "serie") && typeof e.titel === "string" && zahl(e.zeit); }
    };
    function saeubern(art, eintraege) {
        var gesehen = {};
        return eintraege.filter(function (e) {
            if (!PRUEFE[art](e) || gesehen[e.schluessel]) return false;
            gesehen[e.schluessel] = true; return true;
        }).sort(function (a, b) { return b.zeit - a.zeit; }).slice(0, MAX[art]).map(function (e) {
            return art === "verlauf" ? { schluessel: e.schluessel, position: e.position, dauer: e.dauer || 0, zeit: e.zeit }
                                     : { schluessel: e.schluessel, art: e.art, titel: e.titel, zeit: e.zeit };
        });
    }

    /** nutzerdaten(sp, optionen) – sp: speicher(fs). optionen.jetzt() für Tests. */
    function nutzerdaten(sp, optionen) {
        var jetzt = (optionen && optionen.jetzt) || Date.now;
        var meldungen = [];
        var kette = Promise.resolve(), wartend = {};

        function lies(art) {
            var pfad = DATEIEN[art], text = null, quelle = pfad;
            try { text = sp.leseText(pfad); } catch (e) { meldungen.push(art + ": nicht lesbar (" + (e && e.message || e) + ")"); }
            if (text === null) { try { text = sp.leseText(pfad + ".neu"); quelle = pfad + ".neu"; } catch (e) { text = null; } } // abgebrochener Austausch
            if (text === null) return [];
            var daten = null;
            try { daten = JSON.parse(text); } catch (e) { daten = null; }
            var liste = daten && daten.version === VERSION && Array.isArray(daten.eintraege) ? daten.eintraege : (Array.isArray(daten) ? daten : null);
            if (!liste) {
                meldungen.push(art + ": Datei beschädigt, Sicherung angelegt");
                var sicherung = "wgt-private/defekt/" + art + "-" + jetzt() + ".txt";
                kette = kette.then(function () { return sp.schreibeText(sicherung, text); }).catch(function () {});
                // Wiederherstellung aus .neu, falls die Hauptdatei kaputt ist
                if (quelle === pfad) { try { var t2 = sp.leseText(pfad + ".neu"); var d2 = t2 && JSON.parse(t2); if (d2 && Array.isArray(d2.eintraege)) return saeubern(art, d2.eintraege); } catch (e) { /* auch kaputt */ } }
                return [];
            }
            var sauber = saeubern(art, liste);
            if (sauber.length < liste.length) meldungen.push(art + ": " + (liste.length - sauber.length) + " ungültige Einträge verworfen");
            return sauber;
        }

        /** Schreibt höchstens einen Auftrag je Datei gleichzeitig; der neueste Stand gewinnt. */
        function speichere(art, eintraege) {
            var stand = { version: VERSION, gespeichert: jetzt(), eintraege: saeubern(art, eintraege) };
            var schonGeplant = wartend.hasOwnProperty(art);
            wartend[art] = stand;
            if (schonGeplant) return kette;
            kette = kette.then(function () {
                var s = wartend[art]; delete wartend[art];
                return sp.schreibeJson(DATEIEN[art], s);
            }).catch(function (e) { meldungen.push(art + ": Speichern fehlgeschlagen (" + (e && e.message || e) + ")"); });
            return kette;
        }

        return {
            laden: function () { return { verlauf: lies("verlauf"), liste: lies("liste"), meldungen: meldungen.slice() }; },
            speichereVerlauf: function (v) { return speichere("verlauf", v); },
            speichereListe: function (l) { return speichere("liste", l); },
            fertig: function () { return kette; },
            meldungen: function () { return meldungen.slice(); }
        };
    }

    var api = { nutzerdaten: nutzerdaten, DATEIEN: DATEIEN, saeubern: saeubern };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.nutzerdaten = api; }
    if (knoten) module.exports = api;
}());
