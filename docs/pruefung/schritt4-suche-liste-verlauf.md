# Schritt 4 – Suche, Meine Liste, dauerhafter Verlauf (Prüfbericht)

Umfang
- app/js/ui/suche.js: Suche über Filme und Serien; umlauttolerant (ä = ae = a, ö/ü entsprechend, ß = ss, Akzente/Groß-klein/Apostrophe egal), Wörter in beliebiger Reihenfolge, Rang: ganzer Titel > Titelanfang > Wortanfang > Teilwort.
- Ansicht „Suche“: eigene Bildschirmtastatur (A–Z, Ä Ö Ü ß, Ziffern, Leerzeichen, Löschen) mit Sofort-Treffern (Filme als Poster, Serien als Kacheln) und „⌨ TV-Tastatur“ (echtes Eingabefeld → Tizen-IME inkl. Spracheingabe; Fertig 65376 / Abbrechen 65385 / Zurück schließen sie). Suchtext bleibt beim Zurückkehren erhalten.
- Meine Liste: Knopf „＋ Meine Liste“ / „✓ In Meiner Liste“ in Film- und Seriendetails (hinzufügen/entfernen), eigene Ansicht (Filme, Serien, zuletzt gemerkt zuerst, Fortschrittsbalken), Leerzustand, Hinweis auf Einträge nicht angeschlossener Platten (bleiben gespeichert).
- app/js/kern/nutzerdaten.js: Verlauf/Positionen (wgt-private/verlauf-v1.json, max. 400) und Meine Liste (wgt-private/liste-v1.json, max. 1000) – Schreiben ausschließlich über speicher.schreibeJson (pfadschutz: nur wgt-private), atomar über .neu + moveFile, Schreibaufträge nacheinander (neuester Stand gewinnt).
- Robustheit: kaputte Datei → Sicherung nach wgt-private/defekt/, Wiederherstellung aus .neu falls gültig, sonst leerer Stand; ungültige/doppelte Einträge werden verworfen; Hinweis an den Benutzer.
- Positionen werden beim Beenden, bei TV-Aus (sofort) und während der Wiedergabe alle 30 s gesichert. Fortsetzen bleibt vorausgewählt, Start nur mit OK; nach TV-Aus keine automatische Wiederaufnahme.

Tests
- node --test tests/*.test.js: 38/38 (neu: tests/suche-nutzerdaten.test.js, 7 Tests – Umlaute, Rangfolge, Speichern/Laden, nur wgt-private, atomar, kaputte Datei, .neu-Wiederherstellung, ungültige Einträge). Statischer Schreibschutz-Test besteht weiter (nutzerdaten.js nutzt nur speicher.js).
- Rendertests (Vorschau, 1920×1080) ohne JS-Fehler.
