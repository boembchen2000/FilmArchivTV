# Schritt 2 – Oberfläche (Prüfbericht)

Umfang
- app/js/ui/format.js, fokus.js, modell.js, ansichten.js, app.js, bilder.js; app/css/app.css (Entwurf M2, Akzent #F2B33D); Inter eingebettet (app/fonts, OFL-Lizenz beiliegend).
- Ansichten: Start (Weiterschauen-Hero mit vorselektiertem „Fortsetzen“, kein Autostart; Zeilen Weiterschauen / Zuletzt hinzugefügt / Serien A–Z), Filme (Genre-Chips, Genres alphabetisch, Filme in Plattenreihenfolge, Hochformat-Poster), Filmdetails (Format aus Hauptvideospur, Technik), Serien (Raster 4 Spalten A–Z, Buchstabenleiste, Querformat), Serie (Staffelkarten, „Vollständigkeit unbekannt“), Folgen (Staffelliste + Folgenliste, Fortsetzungsfolge vorselektiert), Leerzustand ohne Platten, Beenden-Dialog (Fokus auf „Abbrechen“).
- Titel ohne Cover: farbige Kachel mit Name. Cover werden beim Einlesen per Canvas auf max. 480×640 verkleinert (JPEG 0,86) und nur nach wgt-private geschrieben.
- Platzhalter: Player (Schritt 3), Suche/Meine Liste/Verlauf schreiben (Schritt 4).

Schreibschutz
- Neue UI-Dateien enthalten keine Schreib-APIs; der statische Test (schreibschutz.test.js) prüft rekursiv app/js inkl. ui/ und besteht.

Tests
- node --test tests/*.test.js: 21/21 bestanden (neu: tests/oberflaeche.test.js mit 5 Tests für format, fokus, modell).
- Rendertest: tests/ui/vorschau.html mit Testdaten (tests/ui/baue-testdaten.js → testdaten.js; echte Pfade der Stichprobe, Bilder aus coord/verlauf/M2/assets), Headless-Chrome 1920×1080, alle Ansichten ohne JS-Fehler.
