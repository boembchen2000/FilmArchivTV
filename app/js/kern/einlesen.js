/* FilmArchiv TV – Ablauf "Platten einlesen": erkennen → scannen (nur lesen) → Vorab-Cover → Cover/Video-Info → Index-Cache (wgt-private). */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;
    var F = knoten ? {
        plattenerkennung: require("./plattenerkennung.js"), scanner: require("./scanner.js"),
        katalog: require("./katalog.js"), coverextraktor: require("./coverextraktor.js")
    } : window.FATV;

    /** Gibt der Ereignisschleife des Browsers (Tasten, Zeichnen) Gelegenheit; die Promise-Kette allein würde sie aushungern. */
    function abgeben() { return new Promise(function (ok) { setTimeout(ok, 0); }); }

    /**
     * einlesen(tq, sp, optionen) – tq: tizenquelle (oder Test-Ersatz), sp: speicher.
     * optionen: { cover: true, abbruch(), fortschritt(text), verkleinern, zuordnung([{label,id,art}]) – sofort nach der Erkennung,
     *             vorab: Promise|Objekt aus covervorab.laden() (optional, wird parallel geladen), vorabZeitlimitMs: Wartezeit des Cover-Schritts auf die Zuordnung (Standard 30000),
     *             vorabInfo(): Text, warum keine Vorab-Cover verfügbar sind (nur Anzeige),
     *             zwischenspeicher: true = Index je Platte schon VOR dem (langsamen) Cover-Schritt speichern,
     *             zwischenstand(cache, art) – Stand des Index (im Speicher, unabhängig davon, ob das Schreiben gelang);
     *                art "sichtbar" = Anzeige auffrischen, "still" = nur merken (Zwischensicherung während der MP4-Schleife),
     *             sicherungAlle: Zwischensicherung des Index alle n Dateien der MP4-Schleife (Standard 25; mindestens sicherungMs Abstand, Standard 4000) }
     * Ergebnis: { platten: [{label,id,art,anzahl,neu}], cache }
     */
    function einlesen(tq, sp, optionen) {
        optionen = optionen || {};
        var melde = optionen.fortschritt || function () {};
        var alt = F.katalog.laden(sp) || { platten: {} };
        var bekannte = Object.keys(alt.platten).map(function (k) { return alt.platten[k]; });
        var live = { version: 1, platten: {} };                 // Stand im Speicher (unabhängig vom Dateisystem)
        Object.keys(alt.platten).forEach(function (k) { live.platten[k] = alt.platten[k]; });
        var sicherungAlle = optionen.sicherungAlle > 0 ? optionen.sicherungAlle : 25;
        var sicherungMs = optionen.sicherungMs >= 0 ? optionen.sicherungMs : 4000;
        var vorab = null;   // Vorab-Cover (Windows-FilmArchiv); fehlt oder fehlerhaft -> null -> überall eingebettetes covr
        // Die Zuordnung wird parallel geladen und NICHT vor der Plattenerkennung abgewartet; erst der Cover-Schritt wartet (höchstens vorabZeitlimitMs).
        var vorabStand = "laedt", vorabWarten = null;
        var vorabAbgelaufen = false;   // nach dem Zeitlimit wird ein spätes Ergebnis nicht mehr übernommen
        Promise.resolve(optionen.vorab).then(function (v) { if (!vorabAbgelaufen) vorab = v || null; vorabStand = "fertig"; }, function () { vorab = null; vorabStand = "fertig"; });
        function warteVorab() {
            if (vorabWarten) return vorabWarten;
            vorabWarten = new Promise(function (ok) {
                if (vorabStand === "fertig") return ok();
                var ende = Date.now() + (optionen.vorabZeitlimitMs > 0 ? optionen.vorabZeitlimitMs : 30000);
                (function pruefe() {
                    if (vorabStand === "fertig") return ok();
                    if (Date.now() >= ende) { vorab = null; vorabAbgelaufen = true; return ok(); }   // Zeitlimit: ohne Vorab-Cover weiter (covr)
                    setTimeout(pruefe, 50);
                }());
            });
            return vorabWarten;
        }
        var stat = { treffer: 0, ok: 0, fehler: 0, letzter: "" };   // Vorab-Cover (nur Anzeige/Diagnose)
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
                        var platte = { id: z.id, art: z.art, ordner: gefunden.filter(function (g) { return g.label === z.label; })[0].klasse.ordner };
                        var gesamt = scan.dateien.length;
                        var offen = scan.dateien.filter(function (d) { return d.video === undefined; });
                        var warnung = "", letzteSicherung = Date.now(), letzteMeldung = 0;

                        function meldeStand(art) {
                            var c = { version: 1, platten: {} };
                            Object.keys(live.platten).forEach(function (k) { c.platten[k] = live.platten[k]; });
                            c.platten[z.id] = F.katalog.baueEintrag(platte, scan.dateien);
                            live = c;
                            if (optionen.zwischenstand) { try { optionen.zwischenstand(c, art); } catch (e) { /* Anzeige darf das Einlesen nicht stören */ } }
                        }
                        /** Index schreiben (atomar über .neu; das Ergebnis wird auch bei Fehlern gemeldet, nie verschluckt). */
                        function sichere() {
                            if (scan.abgebrochen) return Promise.resolve();
                            letzteSicherung = Date.now();
                            return F.katalog.speichern(sp, platte, scan.dateien).then(function () { warnung = ""; }, function (e) {
                                warnung = " · Index nicht gespeichert: " + String(e && e.message || e).slice(0, 60);
                            });
                        }
                        // Speichern darf die Anzeige nie aufhalten: höchstens 4 s warten
                        function sichereMitFrist() {
                            return Promise.race([sichere(), new Promise(function (ok) { setTimeout(ok, 4000); })]);
                        }
                        function text() {
                            var mit = 0, vid = 0;
                            for (var i = 0; i < scan.dateien.length; i++) { if (scan.dateien[i].cover) mit++; if (scan.dateien[i].video !== undefined) vid++; }
                            var t = "Titelbilder " + mit + " / " + gesamt + " · Videodaten " + vid + " / " + gesamt;
                            if (vorab) {
                                t += " · Windows-Cover " + stat.ok + (stat.fehler ? " (Fehler " + stat.fehler + ")" : "");
                                var m = vorab.modus && vorab.modus(); if (m) t += " [" + m + "]";
                                if (stat.fehler && stat.letzter) t += " " + stat.letzter.slice(0, 70);
                            } else if (optionen.vorabInfo) { try { t += " · " + optionen.vorabInfo(); } catch (e) { /* nur Anzeige */ } }
                            var d = sp.diagnose && sp.diagnose();
                            if (d && d.moveDefekt) t += " · Speichern per Ersatzweg";
                            return t + warnung;
                        }

                        // 1. Titel sofort sichtbar machen: Stand im Speicher melden, Index sichern (Erst-Scan dauert wegen der Cover lange)
                        var c = Promise.resolve();
                        if (optionen.zwischenspeicher && !scan.abgebrochen) {
                            c = c.then(function () { return sichereMitFrist(); }).then(function () { meldeStand("sichtbar"); });
                        }
                        if (optionen.cover !== false && offen.length) {
                            // 2. Vorab-Cover (Windows-FilmArchiv) zuerst: schnell, ohne die Platte zu lesen; Titelbilder erscheinen sofort
                            c = c.then(warteVorab).then(function () {
                                if (!vorab) return;
                                var treffer = [];
                                offen.forEach(function (d) { var t = vorab.suche(z.art, d.pfad); if (t) treffer.push({ d: d, t: t }); });
                                stat.treffer += treffer.length;
                                var k = Promise.resolve();
                                treffer.forEach(function (x, n) {
                                    k = k.then(function () {
                                        if (optionen.abbruch && optionen.abbruch()) return;
                                        if (n % 8 === 0) return abgeben().then(function () { return uebernehme(x, n); });
                                        return uebernehme(x, n);
                                    });
                                });
                                function uebernehme(x, n) {
                                    if (n % 25 === 0) melde(text());
                                    return F.coverextraktor.vorabUebernehmen(x.t, vorab, sp).then(function (name) { x.d.cover = name; stat.ok++; },
                                        function (e) { stat.fehler++; stat.letzter = String(e && e.message || e); });
                                }
                                return k;
                            }).then(function () {
                                melde(text());
                                if (optionen.zwischenspeicher && !scan.abgebrochen) return sichereMitFrist().then(function () { meldeStand("sichtbar"); });
                            });
                            // 3. MP4 lesen (Video-/Audio-Info, Dauer, Tags; eingebettetes Cover, falls nötig) – nie überspringen
                            offen.forEach(function (d, n) {
                                c = c.then(function () {
                                    if (optionen.abbruch && optionen.abbruch()) return;
                                    return abgeben();
                                }).then(function () {
                                    if (optionen.abbruch && optionen.abbruch()) return;
                                    if (n % 25 === 0 || Date.now() - letzteMeldung >= 1000) { letzteMeldung = Date.now(); melde(text()); }
                                    return F.coverextraktor.extrahiere(d, function (x) { return tq.oeffneLeser(z.label + "/" + x.pfad, x.bytes); }, sp,
                                        { verkleinern: optionen.verkleinern, vorab: vorab, art: z.art, stat: stat }).catch(function (e) { d.fehler = String(e && e.message || e); });
                                }).then(function () {
                                    // Zwischensicherung: Fortschritt überlebt ein Beenden (Index enthält video/cover der fertigen Dateien)
                                    if (n > 0 && n % sicherungAlle === 0 && Date.now() - letzteSicherung >= sicherungMs) {
                                        return sichereMitFrist().then(function () { meldeStand("still"); melde(text()); });
                                    }
                                });
                            });
                        }
                        return c.then(function () {
                            if (scan.abgebrochen) return; // Teilscan nie als gültigen Stand speichern
                            return sichere();
                        }).then(function () {
                            if (!scan.abgebrochen) { melde(text()); meldeStand("sichtbar"); }
                            ergebnis.push({ label: z.label, id: z.id, art: z.art, anzahl: scan.dateien.length, neu: z.neu,
                                            fehler: scan.fehler, abgebrochen: scan.abgebrochen, warnung: warnung });
                        });
                    });
                });
            });
            return kette.then(function () { return { platten: ergebnis, cache: F.katalog.laden(sp) || live }; });
        });
    }

    var api = { einlesen: einlesen };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.einlesen = api; }
    if (knoten) module.exports = api;
}());
