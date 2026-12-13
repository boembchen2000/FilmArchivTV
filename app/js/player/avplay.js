/* FilmArchiv TV – Wiedergabe über Samsung AVPlay (am TV in M1 mit absoluter file:///-URI aus File.toURI() geprüft). */
(function () {
    "use strict";
    var knoten = typeof module !== "undefined" && module.exports;

    /** avplay(webapis) -> Backend für steuerung(). Die Bildfläche wird seitenrichtig gesetzt (rechteck aus letterbox.js). */
    function avplay(webapis) {
        var av = webapis && webapis.avplay;
        var offen = false;
        return {
            verfuegbar: !!(av && av.open),
            oeffne: function (uri, r, cb) {
                if (!av) throw new Error("AVPlay nicht verfügbar");
                if (!/^file:\/\/\/[^\/]/i.test(uri)) throw new Error("Keine lokale Datei-URI");
                av.open(uri); offen = true;
                av.setListener({
                    onbufferingstart: function () { cb.puffert(true); },
                    onbufferingcomplete: function () { cb.puffert(false); },
                    oncurrentplaytime: function (ms) { cb.zeit(ms / 1000); },
                    onstreamcompleted: function () { cb.ende(); },
                    onerror: function (e) { cb.fehler(String(e)); },
                    onevent: function () {}
                });
                av.setDisplayRect(r.x, r.y, r.b, r.h);
                // Fläche hat bereits das richtige Seitenverhältnis der Hauptspur -> ausfüllen; ohne bekanntes Verhältnis entscheidet das Gerät mit Balken
                av.setDisplayMethod(r.art === "geraet" ? "PLAYER_DISPLAY_MODE_LETTER_BOX" : "PLAYER_DISPLAY_MODE_FULL_SCREEN");
                av.prepareAsync(function () { cb.bereit(av.getDuration() / 1000); }, function (e) { cb.fehler(String(e)); });
            },
            spiele: function () { av.play(); },
            pause: function () { av.pause(); },
            springe: function (sek, ok, fehler) { av.seekTo(Math.max(0, Math.round(sek * 1000)), ok, fehler); },
            schliesse: function () {
                if (!offen) return; offen = false;
                try { av.stop(); } catch (e) { /* nicht gestartet */ }
                try { av.close(); } catch (e) { /* bereits zu */ }
            }
        };
    }
    var api = avplay;

    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.avplay = api; }
    if (knoten) module.exports = api;
}());
