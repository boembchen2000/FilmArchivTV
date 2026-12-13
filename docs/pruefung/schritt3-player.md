# Schritt 3 – Player (Prüfbericht)

Entscheidung: Samsung AVPlay statt HTML5-Video
- AVPlay ist am TV in M1 bereits erfolgreich geprüft (Film und Folge, Bild/Ton, Pause, Sprünge) – mit absoluter file:///-URI aus File.toURI().
- Hardware-Dekoder-Pfad des Geräts (HEVC/4K, große Dateien bis 7 GB, schnelles seekTo), Fehlercodes je Datei, setDisplayRect für exakte Bildfläche.
- HTML5-<video> auf Tizen 5.5 (Chromium ~M69) nutzt intern ebenfalls den Plattform-Player, bietet aber weniger Kontrolle (keine Display-Methode, Seeking großer lokaler MP4 weniger robust) und war nicht Gegenstand der M1-Prüfung.

Umfang
- app/js/player/: spulen.js (Spullogik), letterbox.js (Bildfläche), formate.js (Formatprüfung/Meldungen), steuerung.js (Zustände), avplay.js (Backend), playeransicht.js (Oberfläche).
- Letterbox: Bildfläche aus dem Seitenverhältnis der Hauptvideospur (inkl. pasp) → setDisplayRect + FULL_SCREEN innerhalb dieser Fläche; nie gestreckt. Ohne Angabe: ganze Fläche mit LETTER_BOX des Geräts.
- Spulen: Antippen ◀/▶ = 2 s (mehrfach summiert, Sprung nach 0,9 s Ruhe); Halten: ab 0,5 s ×8, 1,5 s ×20, 3 s ×60, 5 s ×180, 8 s ×480. Vorlauf/Rücklauf-Taste: Stufen ×8/×20/×60/×180, OK/Play legt fest. Fortschrittsbalken mit wanderndem Positionspunkt, Zielblase, Zeitanzeige bleibt sichtbar.
- Pause/Weiter: OK, MediaPlayPause, MediaPlay, MediaPause; MediaStop/Zurück beendet. Medientasten über tizen.tvinputdevice.registerKey (Privileg tv.inputdevice).
- Kein Autostart (Start nur nach OK). TV-Aus/App verdeckt (visibilitychange) → Wiedergabe sofort beendet, später keine automatische Wiederaufnahme; Position bleibt für „Fortsetzen“ (in dieser Sitzung; Sichern folgt in Schritt 4).
- Formate: AVI/Nicht-MP4 werden mit Erklärung abgelehnt. AV1, MPEG-4 Part 2, AC-3 sind am TV unbestätigt → Versuch; bei AVPlay-Fehler erscheint die formatgenaue Erklärung, bei AC-3 zusätzlich ein Hinweis zum Ton. MP4-Parser liefert dafür jetzt auch die Tonspur-Codecs.
- Korrektur aus Schritt 2: Folgenauswahl wählt die angefangene (bzw. nach einer gesehenen die nächste) Folge vor. Einlesen: Ordnerliste je Platte jetzt über das Label zugeordnet; Plattenzuordnung steht sofort nach der Erkennung für die Wiedergabe bereit.

Tests
- node --test tests/*.test.js: 31/31 (neu: tests/player.test.js, 10 Tests – Spulen, Letterbox, Formate, Steuerung mit Ersatz-Backend inkl. kein Autostart, TV-Aus, Fehler).
- Rendertest mit Ersatz-Backend (tests/ui/attrappe.js) und Testbild 2,4:1 (tests/ui/testbild-2-4.svg); dabei gefunden und behoben: setTimeout als Methode gebunden („Illegal invocation“).
- Am TV noch nicht geprüft (folgt mit Schritt 5).
