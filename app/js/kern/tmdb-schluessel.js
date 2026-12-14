/* FilmArchiv TV – TMDb-Zugang (P-016). VORLAGE im Repository: absichtlich OHNE Schlüssel – die Coversuche bleibt damit still aus.
 * Der Paketbau (tools/paket-bauen.ps1) ersetzt diese Datei NUR im Build-Ordner durch eine Fassung mit dem Schlüssel aus der lokalen,
 * per .gitignore ausgeschlossenen Schlüsseldatei. Diese Datei darf nie mit einem Schlüssel committet werden. */
(function () {
    "use strict";
    var schluessel = null;
    if (typeof window !== "undefined") { window.FATV = window.FATV || {}; window.FATV.tmdbSchluessel = schluessel; }
    if (typeof module !== "undefined" && module.exports) module.exports = schluessel;
}());
