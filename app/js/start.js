/* FilmArchiv TV – Start auf dem Fernseher: Cache sofort zeigen, dann Platten im Hintergrund einlesen (nur lesend). */
(function () {
    "use strict";
    var F = window.FATV;
    var wurzel = document.getElementById("app");
    if (typeof tizen === "undefined") { if (!window.FATV_VORSCHAU) wurzel.textContent = "Kein Tizen-Gerät – bitte tests/ui/vorschau.html verwenden."; return; }
    var VERLAUF = "wgt-private/verlauf-v1.json";
    var sp = F.speicher(tizen.filesystem), tq = F.tizenquelle(tizen.filesystem);
    var uri = function (p) { try { return tizen.filesystem.toURI(p); } catch (e) { return null; } };
    function modell() { return F.modell.baue(F.katalog.laden(sp), sp.leseJson(VERLAUF) || [], uri); }
    var ui = F.oberflaeche(wurzel, modell(), {
        beenden: function () { tizen.application.getCurrentApplication().exit(); }
    });
    F.einlesen.einlesen(tq, sp, { fortschritt: ui.einlesestatus, verkleinern: F.bilder.verkleinern }).then(function () {
        ui.einlesestatus("");
        ui.neuesModell(modell());
    }, function (f) { ui.einlesestatus("Einlesen fehlgeschlagen: " + (f && f.message || f)); });
}());
