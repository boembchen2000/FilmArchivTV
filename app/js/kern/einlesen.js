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
    function kurz(e) { return String(e && e.message || e).slice(0, 80); }

    // Unvollständiges Einlesen nie speichern: fällt die Dateizahl einer bekannten Platte (mindestens MIN_ALT Dateien) unter ANTEIL des
    // bisherigen Stands, gilt der Scan als unvollständig (z. B. Platte während des Einlesens abgezogen); der bisherige Eintrag bleibt.
    var MIN_ALT = 20, ANTEIL = 0.8;
    // So viele MP4 hintereinander nicht lesbar: Platte gilt als nicht mehr erreichbar, die MP4-Phase dieser Platte endet ohne Abschluss-Speichern.
    var MAX_FEHLER_FOLGE = 10;

    /** Grund, warum ein Scan nicht gespeichert werden darf ("" = vollständig). */
    function unvollstaendig(scan, vorher) {
        var altAnzahl = vorher && vorher.dateien ? vorher.dateien.length : 0;
        if (scan.abgebrochen) return "abgebrochen";
        if (scan.fehler && scan.fehler.length) return "Lesefehler: " + scan.fehler.length + " Ordner nicht lesbar";
        if (altAnzahl >= MIN_ALT && scan.dateien.length < altAnzahl * ANTEIL) return "nur " + scan.dateien.length + " statt " + altAnzahl + " Dateien";
        return "";
    }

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
        var abbruch = function () { return !!(optionen.abbruch && optionen.abbruch()); };
        var hinweise = [];   // dauerhafte Hinweise dieses Laufs (Platte nicht lesbar / unvollständig gelesen), hängen an jeder Statuszeile
        var wiederGesamt = 0, gespeichertGesamt = 0;   // Diagnose: aus dem Index übernommene Dateien / im Index gespeicherte Dateien mit Videodaten (alle Platten)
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
        return tq.platten().then(function (labels) {
            return Promise.all(labels.map(function (l) {
                // Eine nicht lesbare Platte (z. B. gerade abgezogen: "Invalid path") bricht nicht das ganze Einlesen ab
                return tq.wurzelOrdner(l).then(function (o) { return { label: l, klasse: F.plattenerkennung.klassifiziere(o) }; },
                    function (e) { hinweise.push("Platte nicht lesbar (" + kurz(e) + ")"); return { label: l, klasse: { art: "unbekannt", ordner: [] } }; });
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
                    if (abbruch()) return;
                    return F.scanner.scanne(tq.quelle(z.label), { abbruch: optionen.abbruch }).then(null, function (e) {
                        // Wurzel nicht erreichbar: wie ein Scan mit Lesefehler behandeln (bisheriger Stand bleibt), die nächste Platte wird trotzdem gelesen
                        return { dateien: [], ordner: 0, fehler: ["Wurzel: " + kurz(e)], abgebrochen: false };
                    }).then(function (scan) {
                        var vorher = alt.platten[z.id];
                        var plattenName = z.art === "filme" ? "Filmplatte" : "Serienplatte";
                        var grund = unvollstaendig(scan, vorher);
                        if (grund && (vorher || scan.abgebrochen)) {
                            // Bisherigen Eintrag behalten: nicht speichern, nicht melden, keine MP4 lesen (live enthält weiter den alten Stand)
                            if (!scan.abgebrochen && !abbruch()) { hinweise.push(plattenName + " unvollständig gelesen – bisheriger Stand bleibt (" + grund + ")"); melde(plattenName + " · " + hinweise.join(" · ")); }
                            ergebnis.push({ label: z.label, id: z.id, art: z.art, anzahl: scan.dateien.length, neu: z.neu, fehler: scan.fehler, abgebrochen: scan.abgebrochen, behalten: true, grund: grund });
                            return;
                        }
                        if (grund) hinweise.push(plattenName + " unvollständig gelesen (" + grund + ")");   // Erst-Scan mit Lesefehlern: Teilstand ist besser als nichts
                        wiederGesamt += F.katalog.wiederverwenden(scan.dateien, vorher);
                        ((vorher && vorher.dateien) || []).forEach(function (x) { if (x && x.video !== undefined) gespeichertGesamt++; });
                        var platte = { id: z.id, art: z.art, ordner: gefunden.filter(function (g) { return g.label === z.label; })[0].klasse.ordner };
                        var gesamt = scan.dateien.length;
                        var offen = scan.dateien.filter(function (d) { return d.video === undefined; });
                        var warnung = "", letzteSicherung = Date.now(), letzteMeldung = 0, letzteAnzeige = Date.now();
                        var fehlerFolge = 0, nichtErreichbar = false;   // MP4 hintereinander nicht lesbar -> Platte vermutlich abgezogen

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
                            var mit = 0, vid = 0, win = 0;
                            for (var i = 0; i < scan.dateien.length; i++) {
                                var x = scan.dateien[i];
                                if (x.cover || x.vorab) mit++; if (x.vorab) win++; if (x.video !== undefined) vid++;
                            }
                            var t = "Titelbilder " + mit + " / " + gesamt + " · Videodaten " + vid + " / " + gesamt;
                            if (vorab) t += " · Windows-Cover " + win + " (Paket)";
                            else if (optionen.vorabInfo) { try { t += " · " + optionen.vorabInfo(); } catch (e) { /* nur Anzeige */ } }
                            t += " · wiederverwendet " + wiederGesamt + " (gespeichert " + gespeichertGesamt + ")";
                            if (hinweise.length) t += " · " + hinweise.join(" · ");
                            var d = sp.diagnose && sp.diagnose();
                            if (d && d.moveDefekt) t += " · Speichern per Ersatzweg (" + d.moveFehler + ")";
                            return t + warnung;
                        }

                        // 1. Titel sofort sichtbar machen: Stand im Speicher melden, Index sichern (Erst-Scan dauert wegen der Cover lange)
                        var c = Promise.resolve();
                        if (optionen.zwischenspeicher && !scan.abgebrochen) {
                            c = c.then(function () { if (abbruch()) return; return sichereMitFrist().then(function () { meldeStand("sichtbar"); }); });
                        }
                        if (optionen.cover !== false) {
                            // 2. Windows-Cover (Vorab-Cover im App-Paket) zuerst: reine Zuordnung im Speicher, kein Lesen von Bilddateien. Die Bilder
                            //    werden direkt aus dem Paket angezeigt (relative URL cover-vorab/…); es gibt keine Kopie nach wgt-private.
                            c = c.then(warteVorab).then(function () {
                                if (!vorab) return;
                                scan.dateien.forEach(function (d) {
                                    var t = null;
                                    try { t = vorab.suche(z.art, d.pfad); } catch (e) { t = null; }
                                    if (d.video === undefined) { if (t) d.vorab = t.datei; }                         // noch nicht gelesen: Windows-Cover vormerken (MP4-Phase prüft die Auswahlregel)
                                    else if (d.vorab) { if (!t || t.datei !== d.vorab) d.vorab = null; }              // Paket geändert: Verweis ungültig
                                    else if (t && d.cover === "wgt-private/cover/" + t.name + ".jpg") { d.vorab = t.datei; d.cover = null; }   // Altbestand: früher kopiert
                                });
                            }).then(function () {
                                if (abbruch()) return;
                                melde(text());
                                if (optionen.zwischenspeicher && !scan.abgebrochen) return sichereMitFrist().then(function () { meldeStand("sichtbar"); });
                            });
                        }
                        if (optionen.cover !== false && offen.length) {
                            // 3. MP4 lesen (Video-/Audio-Info, Dauer, Tags; eingebettetes Cover, falls nötig) – nie überspringen
                            offen.forEach(function (d, n) {
                                c = c.then(function () {
                                    if (abbruch() || nichtErreichbar) return;
                                    return abgeben();
                                }).then(function () {
                                    if (abbruch() || nichtErreichbar) return;
                                    if (n % 25 === 0 || Date.now() - letzteMeldung >= 1000) { letzteMeldung = Date.now(); melde(text()); }
                                    // Promise.resolve().then: auch ein synchron geworfener Fehler (openFile auf einer abgezogenen Platte) bleibt bei dieser Datei
                                    return Promise.resolve().then(function () {
                                        return F.coverextraktor.extrahiere(d, function (x) { return tq.oeffneLeser(z.label + "/" + x.pfad, x.bytes); }, sp,
                                            { verkleinern: optionen.verkleinern, vorab: vorab, art: z.art });
                                    }).then(function () { fehlerFolge = 0; }, function (e) {
                                        d.fehler = String(e && e.message || e);
                                        if (++fehlerFolge >= MAX_FEHLER_FOLGE) { nichtErreichbar = true; hinweise.push(plattenName + " nicht mehr erreichbar – Lesen abgebrochen"); }
                                    });
                                }).then(function () {
                                    if (abbruch() || nichtErreichbar) return;
                                    // Zwischensicherung: Fortschritt überlebt ein Beenden; Anzeige höchstens alle 3 s auffrischen (gedrosselt, Fokus bleibt)
                                    var sichtbar = Date.now() - letzteAnzeige >= 3000;
                                    var sichern = n > 0 && n % sicherungAlle === 0 && Date.now() - letzteSicherung >= sicherungMs;
                                    if (!sichtbar && !sichern) return;
                                    return (sichern ? sichereMitFrist() : Promise.resolve()).then(function () {
                                        if (sichtbar) letzteAnzeige = Date.now();
                                        meldeStand(sichtbar ? "sichtbar" : "still");
                                        if (sichern) melde(text());
                                    });
                                });
                            });
                        }
                        return c.then(function () {
                            // Teilscan (Dateiliste unvollständig) nie speichern. Endet nur die MP4-Phase vorzeitig (Abbruch, Platte nicht mehr erreichbar),
                            // ist die Dateiliste vollständig: der Fortschritt wird gesichert, nicht gelesene Dateien folgen beim nächsten Lauf.
                            if (scan.abgebrochen) return;
                            return sichere();
                        }).then(function () {
                            if (!scan.abgebrochen) { melde(text()); meldeStand("sichtbar"); }
                            ergebnis.push({ label: z.label, id: z.id, art: z.art, anzahl: scan.dateien.length, neu: z.neu,
                                            fehler: scan.fehler, abgebrochen: scan.abgebrochen, warnung: warnung });
                        });
                    });
                });
            });
            return kette.then(function () { return { platten: ergebnis, cache: F.katalog.laden(sp) || live, abgebrochen: abbruch(), hinweise: hinweise.slice() }; });
        });
    }

    var api = { einlesen: einlesen };
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.einlesen = api; }
    if (knoten) module.exports = api;
}());
