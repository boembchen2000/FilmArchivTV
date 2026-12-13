/* Vorschau/Test: Ersatz für AVPlay. Zeigt statt des Videos ein Testbild in der seitenrichtig berechneten Bildfläche. */
(function () {
    "use strict";
    function backend(o) {
        var cb = null, pos = 0, uhr = null;
        return {
            oeffne: function (uri, r, rueck) {
                cb = rueck;
                var f = document.querySelector(".bildflaeche");
                if (f) f.innerHTML = '<img src="testbild-2-4.svg" alt="">';
                setTimeout(function () { if (o.fehler) cb.fehler("PLAYER_ERROR_NOT_SUPPORTED_FILE"); else cb.bereit(o.dauer || 7166.9); }, 30);
            },
            spiele: function () { clearInterval(uhr); uhr = setInterval(function () { pos += 0.5; cb.zeit(pos); }, 500); },
            pause: function () { clearInterval(uhr); },
            springe: function (s, ok) { pos = s; setTimeout(function () { cb.zeit(pos); ok(); }, 10); },
            schliesse: function () { clearInterval(uhr); }
        };
    }
    window.FATV_ATTRAPPE = { quelle: function (o) { return { backend: function () { return backend(o || {}); }, uri: function () { return Promise.resolve("file:///opt/media/USBDriveA1/vorschau.mp4"); } }; } };
}());
