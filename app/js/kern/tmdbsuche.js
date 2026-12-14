/* FilmArchiv TV – stille TMDb-Coversuche im Hintergrund (P-016, Nutzerentscheidung 14.12.2026). Rein, ohne DOM, ES5.
 * Netz NUR per XMLHttpRequest zu https://api.themoviedb.org und https://image.tmdb.org (config.xml: access origin, subdomains=false).
 * Sucht nur für Titel ohne Windows-Cover und ohne eingebettetes covr, übernimmt nur eindeutige Treffer, zeigt keine Meldungen und keine Dialoge.
 * Ohne Internet, bei Fehlern oder Rate-Limit (429) endet der Lauf still. Bilder: wgt-private/cover/tmdb/ (atomar über .neu);
 * Ergebnis-Cache (auch „kein Treffer“ mit Zeitstempel): wgt-private/tmdb/suche-v1.json. USB-Platten werden nicht berührt. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;
    var vorabModul = knoten ? require("./covervorab.js") : window.FATV.covervorab;
    var API = "https://api.themoviedb.org/3";
    var BILD = "https://image.tmdb.org/t/p/";
    var CACHE_PFAD = "wgt-private/tmdb/suche-v1.json";
    var BILD_ORDNER = "wgt-private/cover/tmdb";
    var VERSION = 1;
    var KEIN_TREFFER_MS = 30 * 24 * 3600 * 1000;      // „kein Treffer“/„mehrdeutig“ frühestens nach 30 Tagen erneut suchen
    var GROESSE = { poster: "w342", quer: "w780", querErsatz: "w500" };   // Filme hochkant (Poster), Serien-Kacheln quer (Hintergrundbild, sonst Poster w500)
    var STANDARD = { pauseMs: 1200, zeitlimitMs: 10000, wartenMs: 5000, auffrischenMs: 3000, speichernNach: 5, wacheMs: 500 };
    var BILDPFAD_RE = /^\/[A-Za-z0-9_-]+\.jpg$/;
    var QUELLE = "Dieses Produkt verwendet die TMDB-API, ist aber nicht von TMDB unterstützt oder zertifiziert.";

    /** Schlüssel aus js/kern/tmdb-schluessel.js (nur im Build-Ordner befüllt): nur { art: "v4", wert: API-Lesezugriffstoken }, gesendet ausschließlich im Authorization-Kopf. v3-Schlüssel werden nicht verwendet (sie stünden in der URL). */
    function schluesselGueltig(s) {
        if (!s || typeof s.wert !== "string") return false;
        if (s.art === "v4") return /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(s.wert);
        return false;
    }

    /** Vergleichsform: Unicode NFC, klein, ß -> ss, Satzzeichen und Unterstriche -> Leerzeichen. */
    function normalisiere(s) {
        s = String(s || "");
        if (typeof s.normalize === "function") s = s.normalize("NFC");
        return s.toLowerCase().replace(/\u00df/g, "ss").replace(/[^0-9a-z\u00e0-\u00f6\u00f8-\u00ff]+/g, " ").replace(/^ +| +$/g, "");
    }
    var JAHR_RE = /\s*[\(\[]((?:19|20)\d\d)[\)\]]\s*/;
    /** Filmtitel aus der vorhandenen Titellogik (katalog.filmTitel); ein Jahr in Klammern wird als Jahr verwendet und aus dem Suchtext genommen. */
    function filmSuchbegriff(titel) {
        var t = String(titel || ""), m = t.match(JAHR_RE);
        return { titel: (m ? t.replace(JAHR_RE, " ") : t).replace(/\s+/g, " ").replace(/^ | $/g, ""), jahr: m ? m[1] : "" };
    }
    function filmKey(titel) { var b = filmSuchbegriff(titel); return "f|" + normalisiere(b.titel) + "|" + b.jahr; }
    function serieKey(name) { return "s|" + normalisiere(name); }
    function zahlId(n) { return typeof n === "number" && isFinite(n) && n > 0 && Math.floor(n) === n; }

    /** Filme: Titel (deutsch oder original) muss genau passen, bei bekanntem Jahr auch das Erscheinungsjahr; genau ein Kandidat, sonst kein Treffer. */
    function waehleFilm(ergebnisse, titel, jahr) {
        var q = normalisiere(titel);
        if (!q) return { art: "keiner" };
        var k = (ergebnisse || []).filter(function (r) { return r && (normalisiere(r.title) === q || normalisiere(r.original_title) === q); });
        if (jahr) k = k.filter(function (r) { return String(r.release_date || "").slice(0, 4) === String(jahr); });
        if (k.length > 1) return { art: "mehrdeutig" };
        if (k.length === 1 && zahlId(k[0].id) && typeof k[0].poster_path === "string" && BILDPFAD_RE.test(k[0].poster_path))
            return { art: "treffer", r: k[0], bild: GROESSE.poster + k[0].poster_path };
        return { art: "keiner" };
    }
    /** Serien: Serienname (deutsch oder original) muss genau passen; genau ein Kandidat. Bild quer: Hintergrundbild w780, sonst Poster w500. */
    function waehleSerie(ergebnisse, name) {
        var q = normalisiere(name);
        if (!q) return { art: "keiner" };
        var k = (ergebnisse || []).filter(function (r) { return r && (normalisiere(r.name) === q || normalisiere(r.original_name) === q); });
        if (k.length > 1) return { art: "mehrdeutig" };
        if (k.length !== 1 || !zahlId(k[0].id)) return { art: "keiner" };
        var r = k[0];
        if (typeof r.backdrop_path === "string" && BILDPFAD_RE.test(r.backdrop_path)) return { art: "treffer", r: r, bild: GROESSE.quer + r.backdrop_path };
        if (typeof r.poster_path === "string" && BILDPFAD_RE.test(r.poster_path)) return { art: "treffer", r: r, bild: GROESSE.querErsatz + r.poster_path };
        return { art: "keiner" };
    }

    /* ---------- Cache (wgt-private/tmdb/suche-v1.json) ---------- */
    function leererCache() { return { version: VERSION, eintraege: {} }; }
    function gueltig(c) { return !!(c && c.version === VERSION && c.eintraege && typeof c.eintraege === "object"); }
    function bildPfadGueltig(p) { return typeof p === "string" && /^wgt-private\/cover\/tmdb\/[fs][0-9]+\.jpg$/.test(p); }
    /** Unbrauchbare Einträge und Treffer ohne Bilddatei (z. B. beim Schreiben beendet) verwerfen – sie werden später neu gesucht. */
    function bereinige(c, sp) {
        Object.keys(c.eintraege).forEach(function (k) {
            var e = c.eintraege[k];
            if (!e || (e.s !== "t" && e.s !== "k") || typeof e.z !== "number") { delete c.eintraege[k]; return; }
            if (e.s === "t") {
                var da = false;
                try { da = bildPfadGueltig(e.d) && sp.existiert(e.d); } catch (x) { da = false; }
                if (!da) delete c.eintraege[k];
            }
        });
        return c;
    }
    function ladeCache(sp) {
        var pfade = [CACHE_PFAD, CACHE_PFAD + ".neu", CACHE_PFAD + ".alt"];
        for (var i = 0; i < pfade.length; i++) {
            var c = null;
            try { c = sp.leseJson(pfade[i]); } catch (e) { c = null; }
            if (gueltig(c)) return bereinige(c, sp);
        }
        return leererCache();
    }
    /** Bild aus dem Cache für einen Film ({ titel }) bzw. eine Serie ({ name }); null, wenn keiner gefunden wurde. */
    function bildFuer(cache, art, x) {
        if (!gueltig(cache) || !x) return null;
        var e = cache.eintraege[art === "film" ? filmKey(x.titel) : serieKey(x.name)];
        return e && e.s === "t" && bildPfadGueltig(e.d) ? e.d : null;
    }

    /* ---------- Welche Titel werden gesucht? ---------- */
    function gelesen(d) { return !!d && d.video !== undefined; }      // MP4 gelesen: erst dann ist bekannt, dass kein covr vorhanden ist
    /** kandidaten(modell, cache, jetzt): Filme ohne Bild (kein Windows-Cover, kein covr), Serien ohne jedes Bild; vorhandene Cover haben immer Vorrang. */
    function kandidaten(m, cache, jetzt) {
        var aus = [], gesehen = {}, ein = gueltig(cache) ? cache.eintraege : {};
        function frei(key) {
            if (gesehen[key]) return false;
            gesehen[key] = true;
            var e = ein[key];
            if (!e) return true;
            if (e.s === "t") return false;
            return !(jetzt - e.z < KEIN_TREFFER_MS);
        }
        ((m && m.genres) || []).forEach(function (g) {
            (g.filme || []).forEach(function (f) {
                if (f.bild || !gelesen(f)) return;
                var b = filmSuchbegriff(f.titel), key = filmKey(f.titel);
                if (normalisiere(b.titel) && frei(key)) aus.push({ art: "film", key: key, titel: b.titel, jahr: b.jahr });
            });
        });
        ((m && m.serien) || []).forEach(function (se) {
            if (se.bild) return;
            var alle = [];
            (se.staffeln || []).forEach(function (st) { (st.folgen || []).forEach(function (fo) { alle = alle.concat(fo.dateien || []); }); });
            alle = alle.concat(se.ohne || []);
            if (!alle.length || !alle.every(gelesen) || alle.some(function (d) { return !!d.bild; })) return;
            var key = serieKey(se.name);
            if (normalisiere(se.name) && frei(key)) aus.push({ art: "serie", key: key, name: se.name });
        });
        return aus;
    }

    /* ---------- Netz (nur XHR, nur die beiden TMDb-Hosts) ---------- */
    function anfrage(XHR, url, opt, ms, merke) {
        return new Promise(function (ok) {
            var x = null, fertig = false, uhr = null;
            function ende(status, daten) { if (fertig) return; fertig = true; if (uhr) clearTimeout(uhr); ok({ status: status, daten: daten }); }
            try {
                x = new XHR();
                if (merke) merke(x);
                x.open("GET", url, true);
                if (opt.binaer) x.responseType = "arraybuffer";
                if (opt.bearer) x.setRequestHeader("Authorization", "Bearer " + opt.bearer);
                try { x.timeout = ms; } catch (e) { /* ältere Engine */ }
                x.onload = function () { ende(x.status, opt.binaer ? x.response : x.responseText); };
                x.onerror = function () { ende(0, null); };
                x.ontimeout = function () { ende(0, null); };
                x.onabort = function () { ende(-1, null); };
                uhr = setTimeout(function () { try { x.abort(); } catch (e) { /* schon beendet */ } ende(0, null); }, ms + 1000);
                x.send();
            } catch (e) { ende(0, null); }
        });
    }

    /**
     * suche(o) – ein Lauf, nacheinander mit Pause, abbrechbar. o: { schluessel, XHR, sp, cache, kandidaten,
     *   beschaeftigt(): true während Wiedergabe (dann wird gewartet, keine Anfrage), anzeige(an): Suchsymbol, neu(): neue Cover anzeigen,
     *   warte(ms), jetzt(), pauseMs, zeitlimitMs, wartenMs }. Rückgabe { fertig: Promise<stand>, abbrechen(), stand }.
     */
    function suche(o) {
        o = o || {};
        var c = gueltig(o.cache) ? o.cache : leererCache(), s = o.schluessel, cfg = {};
        Object.keys(STANDARD).forEach(function (k) { cfg[k] = o[k] > 0 ? o[k] : STANDARD[k]; });
        var warte = o.warte || function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
        var jetzt = o.jetzt || function () { return Date.now(); };
        var abgebrochen = false, xhr = null, sichtbar = false, ungespeichert = 0, letztesAuffrischen = 0, neuOffen = false;
        var stand = { gesucht: 0, treffer: 0, kein: 0, mehrdeutig: 0, grund: "" };
        function anzeige(an) { if (an === sichtbar) return; sichtbar = an; try { if (o.anzeige) o.anzeige(an); } catch (e) { /* nur Anzeige */ } }
        function speichern(immer) {
            if (!ungespeichert || (!immer && ungespeichert < cfg.speichernNach)) return Promise.resolve();
            ungespeichert = 0;
            // Cache erst nach der Wiedergabe schreiben (auch „kein Treffer“); abgebrochen während der Wiedergabe: nicht schreiben (nächster Lauf sucht erneut)
            return warteFrei().then(function () { if (abgebrochen && o.beschaeftigt && o.beschaeftigt()) return null; return o.sp.schreibeJson(CACHE_PFAD, c); }).then(null, function () { /* still: nächster Lauf sucht erneut */ });
        }
        function auffrischen(immer) {
            if (!neuOffen || (!immer && jetzt() - letztesAuffrischen < cfg.auffrischenMs)) return;
            if (o.beschaeftigt && o.beschaeftigt()) return;     // während der Wiedergabe kein Modell-Update; bleibt offen
            neuOffen = false; letztesAuffrischen = jetzt();
            try { if (o.neu) o.neu(); } catch (e) { /* nur Anzeige */ }
        }
        function merke(key, e) { e.z = jetzt(); c.eintraege[key] = e; ungespeichert++; }
        function hole(url, binaer) {
            if (abgebrochen) return Promise.resolve({ status: -1, daten: null });
            var opt = { binaer: binaer };
            if (!binaer) opt.bearer = s.wert;     // nur v4, nur im Kopf, nie in der URL; Bildanfragen ohne Schlüssel
            // Wiedergabe beginnt während der Anfrage: laufende Anfrage abbrechen (xhr.abort), nach der Wiedergabe wiederholen
            var unterbrochen = false, wache = null;
            var p = anfrage(o.XHR, url, opt, cfg.zeitlimitMs, function (x) { xhr = x; });
            if (o.beschaeftigt) wache = setInterval(function () { if (xhr && !unterbrochen && o.beschaeftigt()) { unterbrochen = true; try { xhr.abort(); } catch (e) { /* schon beendet */ } } }, cfg.wacheMs);
            return p.then(function (r) {
                xhr = null; if (wache) clearInterval(wache);
                if (!unterbrochen || abgebrochen) return r;
                return warteFrei().then(function () { if (abgebrochen) return { status: -1, daten: null }; anzeige(true); return hole(url, binaer); });
            });
        }
        function stopp(st) {
            if (abgebrochen || st === -1) return "abgebrochen";
            if (st === 0) return "offline";
            if (st === 429) return "ratelimit";
            if (st === 401 || st === 403) return "schluessel";
            if (st >= 500) return "server";
            return "";
        }
        function bearbeite(k) {
            var url = k.art === "film"
                ? API + "/search/movie?language=de-DE&include_adult=false&query=" + encodeURIComponent(k.titel) + (k.jahr ? "&year=" + k.jahr : "")
                : API + "/search/tv?language=de-DE&include_adult=false&query=" + encodeURIComponent(k.name);
            return hole(url, false).then(function (r) {
                var g = stopp(r.status);
                if (g) return g;
                if (r.status !== 200) return "";          // sonstige Antwort: Titel überspringen, nichts merken
                var daten = null;
                try { daten = JSON.parse(r.daten); } catch (e) { return ""; }
                var w = k.art === "film" ? waehleFilm(daten && daten.results, k.titel, k.jahr) : waehleSerie(daten && daten.results, k.name);
                // Eindeutigkeit nur belegbar, wenn alle Ergebnisse auf dieser Seite stehen; sonst Platzhalter behalten
                if (w.art === "treffer" && (daten.total_pages > 1 || daten.total_results > daten.results.length)) w = { art: "mehrdeutig" };
                stand.gesucht++;
                if (w.art !== "treffer") {
                    if (w.art === "mehrdeutig") stand.mehrdeutig++; else stand.kein++;
                    merke(k.key, { s: "k", g: w.art === "mehrdeutig" ? "m" : "k" });
                    return "";
                }
                return warteFrei().then(function () { anzeige(true); return hole(BILD + w.bild, true); }).then(function (b) {   // Wiedergabe begonnen: erst danach
                    var g2 = stopp(b.status);
                    if (g2) return g2;
                    var bytes = b.status === 200 && b.daten ? new Uint8Array(b.daten) : null;
                    if (!bytes || !vorabModul.pruefeJpeg(bytes)) { stand.kein++; merke(k.key, { s: "k", g: "b" }); return ""; }
                    var ziel = BILD_ORDNER + "/" + (k.art === "film" ? "f" : "s") + w.r.id + ".jpg";
                    return warteFrei().then(function () { if (abgebrochen) throw new Error("abgebrochen"); return o.sp.schreibeBytes(ziel + ".neu", bytes); })
                        .then(function () { return o.sp.verschiebe(ziel + ".neu", ziel); })
                        .then(function () { stand.treffer++; merke(k.key, { s: "t", d: ziel, id: w.r.id }); neuOffen = true; auffrischen(false); return ""; },
                              function () { return ""; });   // Schreiben misslungen: nichts merken, beim nächsten Lauf erneut
                });
            });
        }
        function warteFrei() {
            if (abgebrochen || !o.beschaeftigt || !o.beschaeftigt()) return Promise.resolve();
            anzeige(false);
            return warte(cfg.wartenMs).then(warteFrei);
        }
        var liste = o.kandidaten || [], i = 0;
        function naechster() {
            if (abgebrochen) return Promise.resolve("abgebrochen");
            if (i >= liste.length) return Promise.resolve("");
            var k = liste[i++];
            return warteFrei().then(function () {
                if (abgebrochen) return "abgebrochen";
                anzeige(true);
                return bearbeite(k);
            }).then(function (g) {
                if (g) return g;
                return speichern(false).then(function () { return i < liste.length ? warte(cfg.pauseMs) : null; }).then(naechster);
            });
        }
        var start = schluesselGueltig(s) && o.XHR && o.sp ? naechster() : Promise.resolve("kein-schluessel");
        var fertig = start.then(null, function () { return "fehler"; }).then(function (g) {
            stand.grund = g || "fertig";
            anzeige(false);
            return speichern(true);
        }).then(function () { return neuOffen && !abgebrochen ? warteFrei() : null; })   // offenes Update erst nach der Wiedergabe
          .then(function () { if (!abgebrochen) auffrischen(true); return stand; });
        return { fertig: fertig, stand: stand, abbrechen: function () { abgebrochen = true; if (xhr) { try { xhr.abort(); } catch (e) { /* schon beendet */ } } } };
    }

    /* ---------- Einstellung „Cover automatisch suchen“ (wgt-private/einstellungen-v1.json, Voreinstellung An) ---------- */
    function ausEintraegen(eintraege) {
        var an = true;
        (eintraege || []).forEach(function (x) { if (x && x.schluessel === "coverSuche" && typeof x.wert === "boolean") an = x.wert; });
        return { coverSuche: an };
    }
    function alsEintraege(einst, zeit) { return [{ schluessel: "coverSuche", wert: !(einst && einst.coverSuche === false), zeit: zeit }]; }

    var api = { schluesselGueltig: schluesselGueltig, normalisiere: normalisiere, filmSuchbegriff: filmSuchbegriff, filmKey: filmKey, serieKey: serieKey,
        waehleFilm: waehleFilm, waehleSerie: waehleSerie, ladeCache: ladeCache, bereinige: bereinige, bildFuer: bildFuer, kandidaten: kandidaten, suche: suche,
        ausEintraegen: ausEintraegen, alsEintraege: alsEintraege, QUELLE: QUELLE, CACHE_PFAD: CACHE_PFAD, BILD_ORDNER: BILD_ORDNER, GROESSE: GROESSE,
        KEIN_TREFFER_MS: KEIN_TREFFER_MS, HOSTS: ["https://api.themoviedb.org", "https://image.tmdb.org"] };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.tmdbsuche = api; }
    if (knoten) module.exports = api;
}());
