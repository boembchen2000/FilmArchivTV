/* Schritt 1: Start ohne Oberfläche – liest beim Start die Platten ein und zeigt den Stand als Text. */
(function () {
    "use strict";
    var F = window.FATV;
    var status = document.getElementById("status");
    function zeige(t) { status.textContent = t; }
    if (typeof tizen === "undefined") { zeige("Kein Tizen-Gerät – nur Vorschau."); return; }
    var tq = F.tizenquelle(tizen.filesystem), sp = F.speicher(tizen.filesystem);
    F.einlesen.einlesen(tq, sp, { fortschritt: zeige }).then(function (e) {
        zeige(e.platten.map(function (p) { return (p.art === "filme" ? "Filme" : "Serien") + ": " + p.anzahl + " Videos"; }).join(" · ") || "Keine Platte erkannt");
    }, function (f) { zeige("Fehler beim Einlesen: " + (f && f.message || f)); });
}());
