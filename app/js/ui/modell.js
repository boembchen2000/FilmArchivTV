/* FilmArchiv TV – Anzeigemodell aus dem Index-Cache (rein, ohne DOM). */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;
    var katalog = knoten ? require("../kern/katalog.js") : window.FATV.katalog;

    /** Bilder nur von lokaler Herkunft: file:///, relative Pfade; alles andere (http:, data:, javascript:, //host) wird verworfen. */
    var VORAB_RE = /^cover-vorab\/(?:filme|serien)\/[0-9a-f]{64}\.jpg$/;
    var BASIS_RE = /^file:\/\/\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+$/;

    /**
     * lokaleUri(u, coverBasis): erlaubt sind (1) Vorab-Cover im App-Paket als RELATIVE URL "cover-vorab/<filme|serien>/<64 Hex>.jpg",
     * (2) "wgt-private/cover/<Name>", (3) file:///…/wgt-private/cover/<Name>, (4) <coverBasis>/<Name>, wobei coverBasis die vom Gerät gelieferte
     * file:///-URI des Ordners wgt-private/cover ist (die echte Gerätedatei heißt nicht "wgt-private").
     */
    function lokaleUri(u, coverBasis) {
        if (typeof u === "string" && VORAB_RE.test(u)) return u;
        // Strenge Whitelist: Cover liegen nur unter wgt-private/cover/. Erlaubt sind ausschließlich
        //   "wgt-private/cover/<Name>"  oder  "file:///[sichere Pfadsegmente/]wgt-private/cover/<Name>"
        // Kein "%", kein ":", kein "//", kein "..", kein Leerraum, keine Steuer-/Sonderzeichen.
        if (typeof u !== "string" || !u || u.length > 512) return null;
        if (/[^A-Za-z0-9._\/:-]/.test(u)) return null;                    // schließt %, Leerraum, Steuerzeichen, Umlaute usw. aus; ":" nur als Teil von "file:///"
        if ((u.match(/:/g) || []).length > (u.indexOf("file:///") === 0 ? 1 : 0)) return null;   // keine weiteren Doppelpunkte
        var rest = u.indexOf("file:///") === 0 ? u.slice(8) : u;              // "file:///" selbst enthält "//"; danach ist "//" verboten
        if (rest.indexOf("//") >= 0 || rest.indexOf("..") >= 0) return null;   // jede Zeichenfolge ".." wird abgelehnt
        if (typeof coverBasis === "string" && BASIS_RE.test(coverBasis) && coverBasis.indexOf("..") < 0 && u.indexOf(coverBasis + "/") === 0 &&
            /^[A-Za-z0-9._-]+$/.test(u.slice(coverBasis.length + 1))) return u;
        if (/^wgt-private\/cover\/[A-Za-z0-9._-]+$/.test(u)) return u;
        if (/^file:\/\/\/(?:[A-Za-z0-9._-]+\/)*wgt-private\/cover\/[A-Za-z0-9._-]+$/.test(u)) return u;
        // P-016: TMDb-Cover liegen im Unterordner wgt-private/cover/tmdb/ (gleiche strenge Regeln, genau eine Ebene)
        if (typeof coverBasis === "string" && BASIS_RE.test(coverBasis) && coverBasis.indexOf("..") < 0 && u.indexOf(coverBasis + "/tmdb/") === 0 &&
            /^[A-Za-z0-9._-]+$/.test(u.slice(coverBasis.length + 6))) return u;
        if (/^wgt-private\/cover\/tmdb\/[A-Za-z0-9._-]+$/.test(u)) return u;
        if (/^file:\/\/\/(?:[A-Za-z0-9._-]+\/)*wgt-private\/cover\/tmdb\/[A-Za-z0-9._-]+$/.test(u)) return u;
        return null;
    }

    /** baue(cache, verlauf, bildUri) -> { genres, zuletzt, serien, platten, verlauf } */
    function baue(cache, verlauf, bildUri, optionen) {
        var uri0 = bildUri || function (p) { return p; };
        var basis = optionen && optionen.coverBasis;
        // P-016: Cover aus der TMDb-Suche nur für Titel ohne eigenes Bild (Windows-Cover und covr haben immer Vorrang)
        var zusatz = optionen && typeof optionen.tmdbBild === "function" ? optionen.tmdbBild : null;
        var zusatzBild = function (art, x) { var z = zusatz ? zusatz(art, x) : null; return z ? uri(z) : null; };
        var uri = function (p) { return lokaleUri(uri0(p), basis); };
        var m = { genres: [], zuletzt: [], serien: [], nichtZugeordnet: [], platten: { filme: false, serien: false }, verlauf: [], anzahlFilme: 0, anzahlFolgen: 0 };
        var platten = (cache && cache.platten) || {};
        Object.keys(platten).forEach(function (id) {
            var p = platten[id];
            var dateien = p.dateien.map(function (d) {
                return Object.assign({}, d, { platte: id, schluessel: id + "|" + d.pfad, bild: (d.vorab && lokaleUri("cover-vorab/" + d.vorab)) || (d.cover ? uri(d.cover) : null) });
            });
            if (p.art === "filme") {
                m.platten.filme = true;
                m.genres = m.genres.concat(katalog.baueFilme(dateien).map(function (g) {
                    g.filme.forEach(function (f, i) { var d = dateien.find(function (x) { return x.pfad === f.pfad; }); Object.assign(f, { platte: id, schluessel: d.schluessel, bild: d.bild, video: d.video, audio: d.audio, dauer: d.dauer }); if (!f.bild && zusatz) f.bild = zusatzBild("film", f); });
                    return g;
                }));
                m.anzahlFilme += dateien.length;
            } else if (p.art === "serien") {
                m.platten.serien = true;
                var index = {};
                dateien.forEach(function (d) { index[d.pfad] = d; });
                var s = katalog.baueSerien(dateien);
                s.serien.forEach(function (serie) {
                    serie.platte = id;
                    var anz = 0;
                    serie.staffeln.forEach(function (st) {
                        st.folgen.forEach(function (f) {
                            anz++;
                            f.dateien = f.dateien.map(function (x) { var d = index[x.pfad]; return Object.assign({}, x, { platte: id, schluessel: d.schluessel, bild: d.bild, video: d.video, audio: d.audio, dauer: d.dauer }); });
                            if (!st.bild) st.bild = f.dateien[0].bild;
                            if (!serie.bild && st.staffel >= 1) serie.bild = f.dateien[0].bild;
                        });
                    });
                    serie.ohne = s.nichtZugeordnet.filter(function (x) { return x.serie && x.serie.toLowerCase() === serie.name.toLowerCase(); })
                        .map(function (x) { var d = index[x.pfad]; return Object.assign({}, x, { platte: id, schluessel: d.schluessel, bild: d.bild, video: d.video, audio: d.audio, dauer: d.dauer }); });
                    serie.anzahlFolgen = anz + serie.ohne.length;
                    serie.video = (serie.staffeln[0] && serie.staffeln[0].folgen[0].dateien[0].video) || null;
                    m.anzahlFolgen += serie.anzahlFolgen;
                });
                // Serien nur mit Folgen ohne Staffel (z. B. "V Wars - Flg. 3") trotzdem zeigen
                s.nichtZugeordnet.forEach(function (x) {
                    if (!x.serie) { m.nichtZugeordnet.push(x); return; }
                    // Serie mit Staffeln: ihre Dateien ohne Staffel stehen schon in serie.ohne
                    if (s.serien.some(function (se) { return !se.nurOhne && se.name.toLowerCase() === x.serie.toLowerCase(); })) return;
                    var neu = s.serien.find(function (se) { return se.nurOhne && se.name.toLowerCase() === x.serie.toLowerCase(); });
                    var d = index[x.pfad];
                    var e = Object.assign({}, x, { platte: id, schluessel: d.schluessel, bild: d.bild, video: d.video, audio: d.audio, dauer: d.dauer });
                    if (!neu) { neu = { name: x.serie, staffeln: [], ohne: [], nurOhne: true, platte: id, bild: e.bild, anzahlFolgen: 0 }; s.serien.push(neu); }
                    neu.ohne.push(e); neu.anzahlFolgen++; m.anzahlFolgen++;
                });
                if (zusatz) s.serien.forEach(function (se) { if (!se.bild) se.bild = zusatzBild("serie", se); });
                m.serien = m.serien.concat(s.serien);
            }
        });
        m.serien.sort(function (a, b) { return a.name.localeCompare(b.name, "de", { sensitivity: "base", numeric: true }); });
        m.genres.sort(function (a, b) { return a.genre.localeCompare(b.genre, "de", { sensitivity: "base" }); });
        m.zuletzt = katalog.zuletztHinzugefuegt(m.genres, 20);
        m.verlauf = (verlauf || []).slice().sort(function (a, b) { return b.zeit - a.zeit; });
        return m;
    }

    /** Sucht Film oder Folge zu einem Verlaufseintrag. */
    function findeEintrag(m, schluessel) {
        for (var g = 0; g < m.genres.length; g++) for (var i = 0; i < m.genres[g].filme.length; i++) {
            if (m.genres[g].filme[i].schluessel === schluessel) return { art: "film", film: m.genres[g].filme[i] };
        }
        for (var o = 0; o < m.serien.length; o++) {      // Dateien ohne Staffel/Folge
            var og = m.serien[o].ohne || [];
            for (var k = 0; k < og.length; k++) if (og[k].schluessel === schluessel) return { art: "datei", serie: m.serien[o], datei: og[k] };
        }
        for (var s = 0; s < m.serien.length; s++) {
            var se = m.serien[s];
            for (var t = 0; t < se.staffeln.length; t++) for (var f = 0; f < se.staffeln[t].folgen.length; f++) {
                var fo = se.staffeln[t].folgen[f];
                for (var d = 0; d < fo.dateien.length; d++) if (fo.dateien[d].schluessel === schluessel) return { art: "folge", serie: se, staffel: se.staffeln[t], folge: fo, datei: fo.dateien[d] };
            }
        }
        return null;
    }

    /**
     * Verlauf nach dem Beenden einer Wiedergabe fortschreiben (rein). bestaetigt = Wiedergabe lief wirklich.
     * Position > 0: Eintrag ersetzen/vorn einfügen. Position 0 ("Von vorn" und sofort beendet): bei bestätigtem Lauf alten Eintrag entfernen,
     * bei fehlgeschlagenem Start den alten Stand unangetastet lassen. Rückgabe { verlauf, geaendert }.
     */
    function merkePosition(verlauf, schluessel, position, dauer, fallbackDauer, bestaetigt, jetzt) {
        if (!schluessel) return { verlauf: verlauf, geaendert: false };
        var ohne = verlauf.filter(function (v) { return v.schluessel !== schluessel; });
        var alt = verlauf.filter(function (v) { return v.schluessel === schluessel; })[0];
        if (!bestaetigt && alt && alt.position === position) return { verlauf: verlauf, geaendert: false };   // unbestätigt und unverändert: nichts anfassen
        if (!(position > 0)) {
            if (!bestaetigt) return { verlauf: verlauf, geaendert: false };
            return { verlauf: ohne, geaendert: ohne.length !== verlauf.length };
        }
        ohne.unshift({ schluessel: schluessel, position: position, dauer: dauer || fallbackDauer || 0, zeit: jetzt });
        return { verlauf: ohne, geaendert: true };
    }

    var api = { baue: baue, findeEintrag: findeEintrag, lokaleUri: lokaleUri, merkePosition: merkePosition };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.modell = api; }
    if (knoten) module.exports = api;
}());
