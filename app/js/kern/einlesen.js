/* FilmArchiv TV – Ablauf "Platten einlesen": erkennen → scannen (nur lesen) → Cover/Video-Info → Index-Cache (wgt-private). */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;
    var F = knoten ? {
        plattenerkennung: require("./plattenerkennung.js"), scanner: require("./scanner.js"),
        katalog: require("./katalog.js"), coverextraktor: require("./coverextraktor.js")
    } : window.FATV;

    /**
     * einlesen(tq, sp, optionen) – tq: tizenquelle (oder Test-Ersatz), sp: speicher.
     * optionen: { cover: true, abbruch(), fortschritt(text), verkleinern, zuordnung([{label,id,art}]) – sofort nach der Erkennung,
     *             vorab: Promise|Objekt aus covervorab.laden() (optional, wird parallel geladen), vorabZeitlimitMs: Wartezeit des Cover-Schritts auf die Zuordnung (Standard 15000),
     *             zwischenspeicher: true = Index je Platte schon VOR dem (langsamen) Cover-Schritt speichern und zwischenstand(cache) melden,
     *             zwischenstand(cache) – nach jedem Zwischen- und Endstand des Index }
     * Ergebnis: { platten: [{label,id,art,anzahl,neu}], cache }
     */
    function einlesen(tq, sp, optionen) {
        optionen = optionen || {};
        var melde = optionen.fortschritt || function () {};
        var alt = F.katalog.laden(sp) || { platten: {} };
        var bekannte = Object.keys(alt.platten).map(function (k) { return alt.platten[k]; });
        var vorab = null;   // Vorab-Cover (Windows-FilmArchiv); fehlt oder fehlerhaft -> null -> überall eingebettetes covr
        // Die Zuordnung wird parallel geladen und NICHT vor der Plattenerkennung abgewartet; erst der Cover-Schritt wartet (höchstens vorabZeitlimitMs).
        var vorabStand = "laedt", vorabWarten = null;
        var vorabAbgelaufen = false;   // nach dem Zeitlimit wird ein spätes Ergebnis nicht mehr übernommen
        Promise.resolve(optionen.vorab).then(function (v) { if (!vorabAbgelaufen) vorab = v || null; vorabStand = "fertig"; }, function () { vorab = null; vorabStand = "fertig"; });
        function warteVorab() {
            if (vorabWarten) return vorabWarten;
            vorabWarten = new Promise(function (ok) {
                if (vorabStand === "fertig") return ok();
                var ende = Date.now() + (optionen.vorabZeitlimitMs > 0 ? optionen.vorabZeitlimitMs : 15000);
                (function pruefe() {
                    if (vorabStand === "fertig") return ok();
                    if (Date.now() >= ende) { vorab = null; vorabAbgelaufen = true; return ok(); }   // Zeitlimit: ohne Vorab-Cover weiter (covr)
                    setTimeout(pruefe, 50);
                }());
            });
            return vorabWarten;
        }
        return tq.platten().then(function (labels) {
            return Promise.all(labels.map(function (l) {
                return tq.wurzelOrdner(l).then(function (o) { return { label: l, klasse: F.plattenerkennung.klassifiziere(o) }; });
            }));
        }).then(function (gefunden) {
            gefunden = gefunden.filter(function (g) { return g.klasse.art !== "unbekannt"; });
            var zuordnung = F.plattenerkennung.zuordnen(gefunden, bekannte);
            if (optionen.zuordnung) optionen.zuordnung(zuordnung.map(function (z) { return { label: z.label, id: z.id, art: z.art }; }));
            var ergebnis = [];
            var kette = Promise.resolve();
            zuordnung.forEach(function (z) {
                kette = kette.then(function () {
                    melde("Lese " + (z.art === "filme" ? "Filmplatte" : "Serienplatte") + " …");
                    return F.scanner.scanne(tq.quelle(z.label), { abbruch: optionen.abbruch }).then(function (scan) {
                        var vorher = alt.platten[z.id];
                        F.katalog.wiederverwenden(scan.dateien, vorher);
                        var offen = scan.dateien.filter(function (d) { return d.video === undefined; });
                        var c = Promise.resolve();
                        // Zwischenstand: Titel schon vor den Covern sichtbar machen (Erst-Scan bei leerem wgt-private dauert wegen der Cover lange)
                        var vorherSpeichern = Promise.resolve();
                        if (optionen.zwischenspeicher && !scan.abgebrochen) {
                            vorherSpeichern = F.katalog.speichern(sp, { id: z.id, art: z.art, ordner: gefunden.filter(function (g) { return g.label === z.label; })[0].klasse.ordner }, scan.dateien)
                                .then(function (cache) { if (optionen.zwischenstand) { try { optionen.zwischenstand(cache); } catch (e) { /* Anzeige darf das Einlesen nicht stören */ } } }, function () { /* Zwischenstand optional; der Endstand wird ohnehin gespeichert */ });
                        }
                        c = c.then(function () { return vorherSpeichern; });
                        if (optionen.cover !== false && offen.length) c = c.then(warteVorab);
                        if (optionen.cover !== false) offen.forEach(function (d, n) {
                            c = c.then(function () {
                                if (optionen.abbruch && optionen.abbruch()) return;
                                if (n % 25 === 0) melde("Titelbilder " + n + " / " + offen.length);
                                return F.coverextraktor.extrahiere(d, function (x) { return tq.oeffneLeser(z.label + "/" + x.pfad, x.bytes); }, sp,
                                    { verkleinern: optionen.verkleinern, vorab: vorab, art: z.art }).catch(function (e) { d.fehler = String(e && e.message || e); });
                            });
                        });
                        return c.then(function () {
                            if (scan.abgebrochen) return; // Teilscan nie als gültigen Stand speichern
                            return F.katalog.speichern(sp, { id: z.id, art: z.art, ordner: gefunden.filter(function (g) { return g.label === z.label; })[0].klasse.ordner }, scan.dateien);
                        }).then(function () {
                            if (optionen.zwischenstand && !scan.abgebrochen) { try { optionen.zwischenstand(F.katalog.laden(sp)); } catch (e) { /* Anzeige darf das Einlesen nicht stören */ } }
                            ergebnis.push({ label: z.label, id: z.id, art: z.art, anzahl: scan.dateien.length, neu: z.neu,
                                            fehler: scan.fehler, abgebrochen: scan.abgebrochen });
                        });
                    });
                });
            });
            return kette.then(function () { return { platten: ergebnis, cache: F.katalog.laden(sp) }; });
        });
    }

    var api = { einlesen: einlesen };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.einlesen = api; }
    if (knoten) module.exports = api;
}());
