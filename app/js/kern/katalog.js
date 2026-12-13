/* FilmArchiv TV – Katalog aus Scan-Ergebnissen (Filme und Serien), Index-Cache in wgt-private. */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;
    var serienerkennung = knoten ? require("./serienerkennung.js") : window.FATV.serienerkennung;
    var VERSION = 1;
    var CACHE_PFAD = "wgt-private/katalog/index-v1.json";

    function filmTitel(stamm) {
        return stamm.replace(/_\d$/, "").replace(/_ /g, ": ").replace(/_/g, " ").replace(/\s+/g, " ").trim();
    }

    /** Filme: Genre = erster Ordner; Reihenfolge innerhalb des Genres = Plattenreihenfolge; Genres alphabetisch wie auf der Platte. */
    function baueFilme(dateien) {
        var genres = {};
        dateien.forEach(function (d) {
            var teile = d.pfad.split("/");
            var name = teile[teile.length - 1].replace(/\.mp4$/i, "");
            var genre = teile.length > 1 ? teile[0] : "";
            var film = { pfad: d.pfad, titel: filmTitel(name), genre: genre, unterordner: teile.slice(1, -1).join("/"),
                         bytes: d.bytes, geaendert: d.geaendert, ordnung: d.ordnung };
            (genres[genre] = genres[genre] || []).push(film);
        });
        var namen = Object.keys(genres).sort(function (a, b) { return a.localeCompare(b, "de", { sensitivity: "base" }); });
        return namen.map(function (g) {
            return { genre: g, filme: genres[g].sort(function (a, b) { return a.ordnung - b.ordnung; }) };
        });
    }

    function zuletztHinzugefuegt(genres, anzahl) {
        var alle = [];
        genres.forEach(function (g) { alle = alle.concat(g.filme); });
        return alle.filter(function (f) { return typeof f.geaendert === "number"; })
            .sort(function (a, b) { return b.geaendert - a.geaendert || a.ordnung - b.ordnung; }).slice(0, anzahl || 20);
    }

    /** Serien: Serie (A–Z, deutsch, ohne Groß/Klein) → Staffel → Folge → [Dateien]; Unklares in "nichtZugeordnet". */
    function baueSerien(dateien) {
        var serien = {}, nichtZugeordnet = [];
        dateien.forEach(function (d) {
            var r = serienerkennung.erkenne(d.pfad, d.tags);
            var eintrag = { pfad: d.pfad, titel: r.titel, bytes: d.bytes, geaendert: d.geaendert, ordnung: d.ordnung };
            if (r.grund || r.konflikt || !r.serie) { eintrag.grund = r.grund; eintrag.serie = r.serie; nichtZugeordnet.push(eintrag); return; }
            var schluessel = r.serie.toLowerCase();
            var s = serien[schluessel] = serien[schluessel] || { name: r.serie, staffeln: {} };
            var st = s.staffeln[r.staffel] = s.staffeln[r.staffel] || {};
            (st[r.folge] = st[r.folge] || []).push(eintrag);
        });
        var liste = Object.keys(serien).map(function (k) {
            var s = serien[k];
            var staffeln = Object.keys(s.staffeln).map(Number).sort(function (a, b) { return a - b; }).map(function (n) {
                var folgen = Object.keys(s.staffeln[n]).map(Number).sort(function (a, b) { return a - b; })
                    .map(function (f) { return { folge: f, dateien: s.staffeln[n][f] }; });
                return { staffel: n, folgen: folgen };
            });
            return { name: s.name, staffeln: staffeln };
        }).sort(function (a, b) { return a.name.localeCompare(b.name, "de", { sensitivity: "base", numeric: true }); });
        // Dateien ohne Staffel/Folge, aber mit Serie: Serie trotzdem anzeigen (Liste "ohne Zuordnung" in der Serie)
        return { serien: liste, nichtZugeordnet: nichtZugeordnet };
    }

    /** Übernimmt Zusatzdaten (Cover, Video-Info, Ton, Tags) für unveränderte Dateien (gleicher Pfad, Größe, Datum). Liefert die Anzahl der übernommenen, vollständig gelesenen Einträge (mit Videodaten).
 *  Nicht übernommen wird "fehler": Dateien, die beim letzten Mal nicht lesbar waren, werden erneut versucht. */
    function wiederverwenden(neueDateien, alterCache) {
        var alt = {};
        ((alterCache && alterCache.dateien) || []).forEach(function (d) { alt[d.pfad] = d; });
        var wieder = 0;
        neueDateien.forEach(function (d) {
            var a = alt[d.pfad];
            if (a && a.bytes === d.bytes && a.geaendert === d.geaendert) {
                ["cover", "vorab", "video", "audio", "tags", "dauer"].forEach(function (k) { if (a[k] !== undefined) d[k] = a[k]; });
                if (a.video !== undefined) wieder++;     // gezählt werden nur vollständig gelesene Einträge (Videodaten vorhanden)
            }
        });
        return wieder;
    }

    /** Eintrag einer Platte im Index (auch für den Stand im Speicher verwendet). */
    function baueEintrag(platte, dateien) {
        return { id: platte.id, art: platte.art, ordner: platte.ordner, gescannt: Date.now(),
                 erkennungsVersion: serienerkennung.VERSION, dateien: dateien };
    }

    function gueltig(c) { return !!(c && c.version === VERSION && c.platten && typeof c.platten === "object"); }

    function speichern(sp, platte, dateien) {
        var cache = ladeStand(sp) || { version: VERSION, platten: {} };
        cache.platten[platte.id] = baueEintrag(platte, dateien);
        return sp.schreibeJson(CACHE_PFAD, cache).then(function () { return cache; });
    }

    /** Liest den Index; ist die Hauptdatei unbrauchbar (z. B. Beenden mitten im Schreiben), gilt die vollständig geschriebene .neu-Datei. */
    function ladeStand(sp) {
        var c = null, n = null;
        try { c = sp.leseJson(CACHE_PFAD); } catch (e) { c = null; }
        if (gueltig(c)) return c;
        try { n = sp.leseJson(CACHE_PFAD + ".neu"); } catch (e) { n = null; }
        if (gueltig(n)) return n;
        var a = null;   // .alt = vorheriger Stand, falls zwischen "Ziel sichern" und "umbenennen" beendet wurde
        try { a = sp.leseJson(CACHE_PFAD + ".alt"); } catch (e) { a = null; }
        return gueltig(a) ? a : null;
    }

    function laden(sp) { return ladeStand(sp); }

    var api = { baueFilme: baueFilme, baueSerien: baueSerien, zuletztHinzugefuegt: zuletztHinzugefuegt, filmTitel: filmTitel,
                wiederverwenden: wiederverwenden, baueEintrag: baueEintrag, speichern: speichern, laden: laden, CACHE_PFAD: CACHE_PFAD };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.katalog = api; }
    if (knoten) module.exports = api;
}());
