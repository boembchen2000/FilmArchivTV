/* FilmArchiv TV – Nutzerdaten (Verlauf/Positionen, Meine Liste) dauerhaft und NUR in wgt-private.
 * Schreiben atomar über speicher.schreibeJson (<datei>.neu → moveFile). Kaputte Dateien werden zuerst gesichert (wgt-private/defekt/),
 * erst nach erfolgreicher Sicherung darf überschrieben werden; ist die Sicherung/das Lesen nicht möglich, wird NICHT geschrieben. */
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
    /** Liest und prüft eine Datei: { vorhanden, lesbar, gueltig, eintraege, gespeichert, text } */
    function pruefeText(text) {
        var daten = null;
        try { daten = JSON.parse(text); } catch (e) { return { gueltig: false }; }
        if (daten && daten.version === VERSION && Array.isArray(daten.eintraege)) return { gueltig: true, roh: daten.eintraege, gespeichert: zahl(daten.gespeichert) ? daten.gespeichert : 0 };
        if (Array.isArray(daten)) return { gueltig: true, roh: daten, gespeichert: 0 };
        return { gueltig: false };
    }

    /** nutzerdaten(sp, optionen) – sp: speicher(fs). optionen: { jetzt(), fehler(text) } */
    function nutzerdaten(sp, optionen) {
        optionen = optionen || {};
        var jetzt = optionen.jetzt || Date.now;
        var meldungen = [], ergebnisse = [];
        var kette = Promise.resolve(), wartend = {}, frei = { verlauf: Promise.resolve(true), liste: Promise.resolve(true) };

        function fehlerMelden(text) { meldungen.push(text); if (optionen.fehler) { try { optionen.fehler(text); } catch (e) { /* Anzeige darf nie stören */ } } }
        function lese(pfad) {
            var r = { vorhanden: false, lesbar: true, text: null };
            try { r.vorhanden = sp.existiert(pfad); if (r.vorhanden) r.text = sp.leseText(pfad); } catch (e) { r.lesbar = false; r.fehler = String(e && e.message || e); }
            return r;
        }

        function lies(art) {
            var pfad = DATEIEN[art];
            var haupt = lese(pfad), neu = lese(pfad + ".neu");
            var hp = haupt.vorhanden && haupt.lesbar && haupt.text !== null ? pruefeText(haupt.text) : { gueltig: false };
            var np = neu.vorhanden && neu.lesbar && neu.text !== null ? pruefeText(neu.text) : { gueltig: false };
            var quelle = null;
            if (hp.gueltig && np.gueltig) quelle = np.gespeichert > hp.gespeichert ? np : hp;      // der neuere Stand gewinnt
            else quelle = hp.gueltig ? hp : (np.gueltig ? np : null);
            var liste = quelle ? saeubern(art, quelle.roh) : [];
            if (quelle && liste.length < quelle.roh.length) meldungen.push(art + ": " + (quelle.roh.length - liste.length) + " ungültige Einträge verworfen");

            // Hauptdatei vorhanden, aber nicht lesbar/gültig: erst sichern, dann darf überschrieben werden
            if (haupt.vorhanden && !hp.gueltig) {
                if (!haupt.lesbar || haupt.text === null) {
                    meldungen.push(art + ": Datei nicht lesbar – Speichern gesperrt, damit nichts überschrieben wird");
                    frei[art] = Promise.resolve(false);
                    ergebnisse.push(Promise.resolve(art + ": Datei nicht lesbar, es wird nichts überschrieben."));
                } else {
                    meldungen.push(art + ": Datei beschädigt");
                    var sicherung = "wgt-private/defekt/" + art + "-" + jetzt() + ".txt";
                    var p = Promise.resolve().then(function () { return sp.schreibeText(sicherung, haupt.text); }).then(function () { return true; }, function () { return false; });
                    frei[art] = p;
                    ergebnisse.push(p.then(function (ok) {
                        return ok ? art + ": beschädigte Datei gesichert unter " + sicherung : art + ": Sicherung der beschädigten Datei FEHLGESCHLAGEN – Speichern gesperrt.";
                    }));
                }
            }
            return liste;
        }

        /** Schreibt höchstens einen Auftrag je Datei gleichzeitig; der neueste Stand gewinnt. */
        function speichere(art, eintraege) {
            var stand = { version: VERSION, gespeichert: jetzt(), eintraege: saeubern(art, eintraege) };
            var schonGeplant = Object.prototype.hasOwnProperty.call(wartend, art);
            wartend[art] = stand;
            if (schonGeplant) return kette;
            kette = kette.then(function () { return frei[art]; }).then(function (ok) {
                var s = wartend[art]; delete wartend[art];
                if (!ok) { fehlerMelden(art + ": Speichern übersprungen (Sicherung/Lesen der alten Datei nicht möglich)"); return; }
                return sp.schreibeJson(DATEIEN[art], s);
            }).catch(function (e) { delete wartend[art]; fehlerMelden(art + ": Speichern fehlgeschlagen (" + (e && e.message || e) + ")"); });
            return kette;
        }

        return {
            laden: function () { return { verlauf: lies("verlauf"), liste: lies("liste"), meldungen: meldungen.slice() }; },
            /** Promise<string[]>: Ergebnis der Sicherungen beschädigter Dateien (erst nach tatsächlichem Schreiben) */
            sicherungen: function () { return Promise.all(ergebnisse); },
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
