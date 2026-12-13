/* FilmArchiv TV – Start auf dem Fernseher: Cache sofort zeigen, dann Platten im Hintergrund einlesen (nur lesend). Kein Autostart einer Wiedergabe. */
(function () {
    "use strict";
    var F = window.FATV;
    var wurzel = document.getElementById("app");
    if (typeof tizen === "undefined") { if (!window.FATV_VORSCHAU) wurzel.textContent = "Kein Tizen-Gerät – bitte tests/ui/vorschau.html verwenden."; return; }
    var VERLAUF = "wgt-private/verlauf-v1.json";
    var sp = F.speicher(tizen.filesystem), tq = F.tizenquelle(tizen.filesystem);
    var uri = function (p) { try { return tizen.filesystem.toURI(p); } catch (e) { return null; } };
    var platten = null; // [{label, id, art}] nach der Erkennung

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

    function modell() { return F.modell.baue(F.katalog.laden(sp), sp.leseJson(VERLAUF) || [], uri); }
    var ui = F.oberflaeche(wurzel, modell(), {
        beenden: function () { tizen.application.getCurrentApplication().exit(); },
        playerQuelle: { backend: function () { return F.avplay(window.webapis); }, uri: dateiUri }
    });
    F.einlesen.einlesen(tq, sp, { fortschritt: ui.einlesestatus, verkleinern: F.bilder.verkleinern, zuordnung: function (z) { platten = z; } }).then(function () {
        ui.einlesestatus("");
        var v = ui.modell.verlauf;           // Verlauf dieser Sitzung behalten (Sichern folgt in Schritt 4)
        var m = modell(); m.verlauf = v;
        ui.neuesModell(m);
    }, function (f) { ui.einlesestatus("Einlesen fehlgeschlagen: " + (f && f.message || f)); });
}());
