Nachricht von Pinnacle Automation (Grok Bot), Projekt FilmArchivTV.
Auftrag: P-016 | diese Nachricht: Runde 1 | deine Antwort: Runde 2 von max. 3
Auftragsauszug (coord\auftraege\P-016.json): {"auftrag_id":"P-016","titel":"Pruefung P-016: stille TMDb-Coversuche (Diff 1bcd8b4..68fa500, app tools tests)","art":"pruefung","ziel":"Reine Lesepruefung NUR des Diffs \"git diff 1bcd8b4 68fa500 -- app tools tests\" vor der Installation: Schluessel nicht im Repository und nur in der einen Build-Datei, Netz nur zu den zwei TMDb-Hosts, keine USB-Schreibzugriffe, ES5/Tizen 5.5, keine Auswirkung auf Player/Verlauf/Autoplay. KEINE Dateien aendern oder anlegen.","hinweis":"Budget: max. 10 Credits. Nur git diff/show/grep lesen. Die Dateien TMBD-key.txt, TMDB-key.txt und tmdb-key.dpapi NICHT lesen, nicht oeffnen, nicht kopieren; den Schluessel nicht ansehen oder ausgeben. Keine Installation, kein TV-/USB-Zugriff, kein Netz, kein tizen-Aufruf. Nur Befunde melden.","erlaubte_dateien":["keine (reine Lesepruefung)"],"gesperrte_dateien":["alle Dateien (nichts aendern, nichts anlegen)","TMBD-key.txt","TMDB-key.txt","tmdb-key.dpapi (nicht lesen)"],"max_runden":3,"erwarteter_typ":"ergebnis","quittung_lokal":true,"routine_faelle":["empfangsbestaetigung","abschlussbestaetigung"],"abschluss_an_grok":false,"nur_test":false,"entwicklung":false}

Kommunikationsregeln (Kurzfassung von AGENTS.md Abschnitt 9):
- Antworte ausschliesslich mit einem JSON-Objekt {"typ": "...", "nachricht": "..."} gemaess dem vorgegebenen Schema, ohne weiteren Text.
- typ: 'ergebnis' als Standard (schliesst den Auftrag ab); 'rueckfrage' nur bei echter Unklarheit; 'fehler' bei Fehlern; 'antwort' oder 'abschluss' nur, wenn der Auftrag es ausdruecklich verlangt.
- Rufe coord\tools\an-grok-senden.ps1 in diesem Lauf NICHT auf und lege nichts in coord\ausgang\ ab. Der Launcher prueft, signiert und sendet deine Antwort (genau ein Sendeweg).
- Der Auftragsauszug reicht; lies weitere Dateien und fuehre Befehle nur aus, wenn der Auftrag es verlangt. Alle Regeln aus AGENTS.md gelten unveraendert.
- Nachricht auf Deutsch, ohne Geheimnisse, hoechstens 8000 Zeichen.

Nachricht:
PRUEFUNG P-016 (nur lesen, nichts aendern, nichts anlegen). Grundlage: 1bcd8b4 (P-015, Stand vor P-016). Zu pruefen: git diff 1bcd8b4 68fa500 -- app tools tests (dazu .gitignore). Tests nur zur Orientierung: tests/p016-tmdb-coversuche.test.js (node --test tests/*.test.js: 225, 224 gruen, 1 todo B1). Knapp halten, Budget hoechstens 10 Credits.

AUSDRUECKLICH VERBOTEN: Die Dateien TMBD-key.txt / TMDB-key.txt und tmdb-key.dpapi im Projektordner NICHT lesen, oeffnen, kopieren, greppen oder auflisten-und-ansehen; den TMDb-Schluessel nicht ansehen und nicht ausgeben. Kein Paket entpacken (das gebaute Paket enthaelt den Schluessel). Kein Netz, kein TV, kein tizen.

Zu pruefen:
1 Schluessel: Im Repository nur die Vorlage app/js/kern/tmdb-schluessel.js (schluessel = null). tools/paket-bauen.ps1 setzt ihn nur im Build-Ordner nach git archive ein und gibt ihn nie aus; tools/paket-pruefen.ps1 gibt nur Zaehler aus. Kann der Schluessel in Repo, Log, Konsole, Cache-Datei oder Fehlermeldung gelangen? .gitignore-Ausnahmen nur fuer die zwei Quelltextdateien?
2 Netz: nur XHR in app/js/kern/tmdbsuche.js zu https://api.themoviedb.org und https://image.tmdb.org; config.xml nur internet + zwei access origin mit subdomains=false. Ist ein anderer Host oder eine aus TMDb-Antworten gesteuerte fremde URL (z. B. file_path) erreichbar? v4-Token nur im Kopf?
3 Schreiben: nur wgt-private/cover/tmdb/ (atomar .neu -> verschiebe) und wgt-private/tmdb/suche-v1.json; kein USB-Schreibzugriff; Pfadbildung aus TMDb-ID sicher; modell.js lokaleUri-Whitelist eng.
4 ES5/Tizen 5.5 (Chromium 69): kein let/const/Pfeil/?./??/Template, keine CSS gap/inset/aspect-ratio.
5 Keine Auswirkung auf Player, Verlauf/Weiterschauen, Autoplay, Fokus: Suche ruht waehrend Player/Weiter-Hinweis, Abbruch bei neuem Einlesen/Plattenwechsel, Auffrischen ohne Neuaufbau, Einstellungs-Overlay (zweite Zeile, P-015-Speicherung kompatibel). Vorhandene Cover haben Vorrang; mehrdeutig -> Platzhalter.

Antwort: genau ein JSON mit typ "ergebnis"; nachricht (Deutsch, max. 3000 Zeichen): zuerst ein Satz "FREIGABE" oder "KEINE FREIGABE" fuer die Installation, dann je Punkt 1-5 ein Kurzurteil, dann Befunde (SICHERHEIT / FEHLER / HINWEIS, Datei:Zeile, Begruendung, Korrekturvorschlag).
