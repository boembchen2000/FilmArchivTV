(function () {
    "use strict";
    const testdateien = [{"id":"T01","zweck":"Serie H264 1080p Standard (moov am Ende)","platte":"SerienSSD","relativ":"V/V Wars/V Wars - Flg. 3 Weil ich beim Tod nicht halten konnt.mp4"},
        {"id":"T02","zweck":"Serie H264 720p Standard (moov am Ende)","platte":"SerienSSD","relativ":"A/Absentia/Absentia S1/Absentia S01E01 Emily.mp4"},
        {"id":"T03","zweck":"Serie H264 mit moov am Anfang (schneller Start)","platte":"SerienSSD","relativ":"A/Arcadia/Arcadia S01E01 GERMAN WEB 720p AVC x264-iND.mp4"},
        {"id":"T04","zweck":"Serie HEVC (hev1) 1080p oder 720p","platte":"SerienSSD","relativ":"O/OA/Staffel 1/The OA (1 x 1) - Kapitel 1_ Rückkehr.mp4"},
        {"id":"T05","zweck":"Serie AC-3-Audio (Dolby Digital)","platte":"SerienSSD","relativ":"F/FUBAR/S2/FUBAR - FUBAR - Flg. 1 Vollstes Haus.mp4"},
        {"id":"T06","zweck":"Serie niedrige Aufloesung 672x368","platte":"SerienSSD","relativ":"T/The Tribe/S1/TH967D~1.MP4"},
        {"id":"T07","zweck":"Serie 1024x576 / 4:3-nah ungerade Aufloesung","platte":"SerienSSD","relativ":"H/Homeland/Homeland S1/Homeland  S1 F1 Der Verdacht.mp4"},
        {"id":"T08","zweck":"Serie sehr gross (groesste Serien-Datei)","platte":"SerienSSD","relativ":"R/Resident Alien/Resident Alien S1/Resident Alien-1-9.mp4"},
        {"id":"T09","zweck":"Serie winzige Datei (moeglicherweise defekt/Platzhalter)","platte":"SerienSSD","relativ":"H/Haus des Geldes/Teil 5/Haus des Geldes (5 x 1) - Haus des Geldes - Teil 5_ Flg. 1 Das Ende des Weges.mp4"},
        {"id":"T10","zweck":"Sonderzeichen: Aufzaehlungspunkt/Umlaute im Namen","platte":"SerienSSD","relativ":"T/The Lost Symbol/Dan Brown\u0027s The Lost Symbol S1 F1 Staffel 1 • Wie oben, so unten.mp4"},
        {"id":"T11","zweck":"Sonderzeichen: Komma, Umlaut, Doppel-Leerzeichen, Ausrufezeichen","platte":"SerienSSD","relativ":"C/Continuum/Staffel 1/Continuum Staffel 1, F. 9  Revolution!(1x9.mp4"},
        {"id":"T12","zweck":"Sonderzeichen: Klammern und Bindestrich (Teil 5)","platte":"SerienSSD","relativ":"H/Haus des Geldes/Teil 5/Haus des Geldes (5 x 1) - Haus des Geldes - Teil 5_ Flg. 1 Das Ende des Weges_2.mp4"},
        {"id":"T13","zweck":"Film H264 1080p Standard (moov am Ende)","platte":"Filme","relativ":"Action/Blood Red Sky.mp4"},
        {"id":"T14","zweck":"Film H264 720p","platte":"Filme","relativ":"spiri/QIE-Der Schlüssel zum Bewusstsein.mp4"},
        {"id":"T15","zweck":"Film H264 Breitbild 1920x800 (Scope)","platte":"Filme","relativ":"Abenteuer/The First King_ Romulus \u0026 Remus.mp4"},
        {"id":"T16","zweck":"Film H264 480x360 (4:3, niedrige Aufloesung)","platte":"Filme","relativ":"Doku/Zeit für Veränderung.mp4"},
        {"id":"T17","zweck":"Film HEVC (hev1)","platte":"Filme","relativ":"Phantasie/Stay Alive – Überleben um jeden Preis.mp4"},
        {"id":"T18","zweck":"Film AV1 (av01) - vermutlich nicht abspielbar","platte":"Filme","relativ":"Alte Filme/Heinz Erhardt/Der letzte Fußgänger.mp4"},
        {"id":"T19","zweck":"Film MPEG-4 Part 2 (mp4v)","platte":"Filme","relativ":"spiri/Bruno/Bruno Würtenberger.mp4"},
        {"id":"T20","zweck":"Film Mono-Ton (1 Kanal)","platte":"Filme","relativ":"Drama/Dreizehn.mp4"},
        {"id":"T21","zweck":"Film brand mp42","platte":"Filme","relativ":"Doku/Der GEIST und die Aura sind mächtig.mp4"},
        {"id":"T22","zweck":"Film groesste Datei (\u003e4 GB, Seek weit hinten)","platte":"Filme","relativ":"SciFi/In Time Deine Zeit laeuft ab.mp4"},
        {"id":"T23","zweck":"Film zweitgroesste (1080p, \u003e6 GB)","platte":"Filme","relativ":"Phantasie/The School for Good and Evil.mp4"},
        {"id":"T24","zweck":"Film ohne lesbaren moov (Fehlerverhalten)","platte":"Filme","relativ":"Phantasie/book of eli.mp4.mp4"},
        {"id":"T25","zweck":"Kurzes Video 5 MB (Seek/Ende)","platte":"Filme","relativ":"spiri/Musik/Snatam Kaur - Long Time Sun (480p_30fps_H264-128kbit_AAC).mp4"},
        {"id":"T26","zweck":"AVI","platte":"Filme","relativ":"Phantasie/Vulkan.Teil1+2/vulkan 01.avi"}];
    if (typeof window !== "undefined") {
        window.FATV = window.FATV || {};
        window.FATV.testdateien = testdateien;
    }
    if (typeof module !== "undefined" && module.exports) module.exports = testdateien;
}());
