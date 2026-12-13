/* FilmArchiv TV – Start auf dem Fernseher: Cache sofort zeigen, dann Platten im Hintergrund einlesen (nur lesend). Kein Autostart einer Wiedergabe. */
(function () {
    "use strict";
    var F = window.FATV;
    var wurzel = document.getElementById("app");
    if (typeof tizen === "undefined") { if (!window.FATV_VORSCHAU) wurzel.textContent = "Kein Tizen-Gerät – bitte tests/ui/vorschau.html verwenden."; return; }
    var sp = F.speicher(tizen.filesystem), tq = F.tizenquelle(tizen.filesystem);
    var uri = function (p) { try { return tizen.filesystem.toURI(p); } catch (e) { return null; } };
    var platten = null; // [{label, id, art}] nach der Erkennung
    var scanLaeuft = true;

    // Medientasten der Fernbedienung (Privileg tv.inputdevice, Anforderung aus M1)
    ["MediaPlayPause", "MediaPlay", "MediaPause", "MediaStop", "MediaRewind", "MediaFastForward"].forEach(function (name) {
        try { tizen.tvinputdevice.registerKey(name); } catch (e) { /* Taste nicht vorhanden */ }
    });

    /** Absolute file:///-URI der Datei für AVPlay; Auflösen nur im Modus "r". */
    function dateiUri(eintrag) {
        var d = F.playeransicht.dateiVon(eintrag);
        if (!platten) return Promise.reject(new Error("Die Platten werden noch erkannt – bitte einen Moment warten."));
        var p = platten.filter(function (x) { return x.id === d.platte; })[0];
        if (!p) return Promise.reject(new Error((eintrag.art === "film" ? "Die Filmplatte" : "Die Serienplatte") + " ist nicht angeschlossen."));
        return new Promise(function (ok, err) {
            tizen.filesystem.resolve(p.label + "/" + d.pfad, function (datei) {
                try { ok(datei.toURI()); } catch (e) { err(e); }
            }, function (e) { err(new Error("Datei nicht gefunden: " + d.pfad + " (" + (e && e.message || e) + ")")); }, F.pfadschutz.pruefeLesemodus("r"));
        });
    }

    // Verlauf/Positionen und Meine Liste: nur wgt-private, atomar, robust gegen kaputte Dateien (kern/nutzerdaten.js)
    var ui = null;
    var nd = F.nutzerdaten.nutzerdaten(sp, { fehler: function (t) { if (ui) ui.meldung("Speichern nicht möglich: " + t); } }), daten = nd.laden();
    function modell(verlauf) {
        var m = F.modell.baue(F.katalog.laden(sp), verlauf, uri);
        // Erkannte, aber noch nicht im Index gespeicherte Platten: Startseite zeigt "wird eingelesen" statt "Keine Platte gefunden"
        m.scanLaeuft = scanLaeuft;
        m.erkannt = { filme: false, serien: false };
        (platten || []).forEach(function (p) { if (p.art === "filme") m.erkannt.filme = true; if (p.art === "serien") m.erkannt.serien = true; });
        return m;
    }
    function modellAktualisieren() { if (ui) ui.neuesModell(modell(ui.modell.verlauf)); }
    ui = F.oberflaeche(wurzel, modell(daten.verlauf), {
        liste: daten.liste,
        verlaufGeaendert: function (v) { nd.speichereVerlauf(v); },
        listeGeaendert: function (l) { nd.speichereListe(l); },
        beenden: function () {   // ausstehende Schreibvorgänge abschließen (höchstens 3 s), dann beenden
            var weg = function () { try { tizen.application.getCurrentApplication().exit(); } catch (e) { /* nichts */ } };
            var fertig = false, protokollPromise = null, einmal = function () { if (!fertig) { fertig = true; weg(); } };
            // Ergebnis EINMAL protokollieren (Konsole + wgt-private/beenden-log.txt) und das Schreiben abwarten (höchstens weitere 0,5 s);
            // beendet wird nach Abschluss ODER nach höchstens 3 s; die Gesamtwartezeit beträgt höchstens 3,5 s. Beenden und Protokoll sind je nur einmal möglich.
            var protokoll = function (text) {
                try { console.log("[FilmArchiv TV] Beenden: " + text); } catch (e) { /* keine Konsole */ }
                try { return sp.schreibeText("wgt-private/beenden-log.txt", new Date().toISOString() + " " + text + "\n").then(function () { /* geschrieben */ }, function () { /* nur Protokoll */ }); } catch (e) { return Promise.resolve(); }
            };
            // Das Protokoll wird abgewartet (höchstens weitere 0,5 s), danach wird beendet
            var mitProtokoll = function (text) {          // schreibt das Protokoll höchstens einmal
                if (protokollPromise) return protokollPromise;      // weitere Aufrufe warten auf das erste (laufende) Schreiben
                protokollPromise = Promise.resolve().then(function () { return protokoll(text); });
                setTimeout(einmal, 500);
                return protokollPromise;
            };
            setTimeout(function () { if (!fertig) mitProtokoll("Zeitüberschreitung nach 3 s – ausstehende Schreibvorgänge evtl. unvollständig").then(einmal); }, 3000);
            nd.fertig().then(function (r) { if (!fertig) mitProtokoll(r && r.ok ? "alle Daten gesichert" : "beendet MIT Fehlern: " + ((r && r.meldungen) || []).join(" | ")).then(einmal); },
                             function (e) { if (!fertig) mitProtokoll("Fehler beim Abschluss: " + (e && e.message || e)).then(einmal); });
        },
        playerQuelle: { backend: function () { return F.avplay(window.webapis); }, uri: dateiUri }
    });
    F.einlesen.einlesen(tq, sp, { fortschritt: ui.einlesestatus, verkleinern: F.bilder.verkleinern, vorab: F.covervorab.laden(F.covervorab.paketleser(tizen.filesystem, window.XMLHttpRequest)), zuordnung: function (z) { platten = z; modellAktualisieren(); }, zwischenspeicher: true,
        zwischenstand: function () { modellAktualisieren(); } }).then(function () {
        scanLaeuft = false;
        ui.einlesestatus("");
        ui.neuesModell(modell(ui.modell.verlauf));
    }, function (f) { scanLaeuft = false; modellAktualisieren(); ui.einlesestatus("Einlesen fehlgeschlagen: " + (f && f.message || f)); });
    if (daten.meldungen.length) nd.sicherungen().then(function (m) {
        ui.meldung(m.length ? m.join(" · ") : "Gespeicherte Daten waren teilweise unbrauchbar – brauchbare Einträge wurden übernommen.");
    });
}());
