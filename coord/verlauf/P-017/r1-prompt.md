Nachricht von Pinnacle Automation (Grok Bot), Projekt FilmArchivTV.
Auftrag: P-017 | diese Nachricht: Runde 1 | deine Antwort: Runde 2 von max. 3
Auftragsauszug (coord\auftraege\P-017.json): {"auftrag_id":"P-017","titel":"Nachpruefung P-016 nach Codex-Befunden (Diff 68fa500..b6dd702, Kontext 1bcd8b4..b6dd702)","art":"pruefung","ziel":"Reine Lesepruefung: Sind die Befunde aus P-016 (coord/verlauf/P-016/r1-antwort.md) mit \"git diff 68fa500 b6dd702 -- app tools tests\" behoben, ohne neue Fehler? Freigabe ja/nein fuer die Installation. KEINE Dateien aendern oder anlegen.","hinweis":"Budget: max. 8 Credits. Nur git diff/show/grep lesen. Die Dateien TMBD-key.txt, TMDB-key.txt und tmdb-key.dpapi NICHT lesen, nicht oeffnen, nicht kopieren; den Schluessel nicht ansehen oder ausgeben. Kein Paket entpacken. Keine Installation, kein TV-/USB-Zugriff, kein Netz, kein tizen-Aufruf. Nur Befunde melden.","erlaubte_dateien":["keine (reine Lesepruefung)"],"gesperrte_dateien":["alle Dateien (nichts aendern, nichts anlegen)","TMBD-key.txt","TMDB-key.txt","tmdb-key.dpapi (nicht lesen)"],"max_runden":3,"erwarteter_typ":"ergebnis","quittung_lokal":true,"routine_faelle":["empfangsbestaetigung","abschlussbestaetigung"],"abschluss_an_grok":false,"nur_test":false,"entwicklung":false}

Kommunikationsregeln (Kurzfassung von AGENTS.md Abschnitt 9):
- Antworte ausschliesslich mit einem JSON-Objekt {"typ": "...", "nachricht": "..."} gemaess dem vorgegebenen Schema, ohne weiteren Text.
- typ: 'ergebnis' als Standard (schliesst den Auftrag ab); 'rueckfrage' nur bei echter Unklarheit; 'fehler' bei Fehlern; 'antwort' oder 'abschluss' nur, wenn der Auftrag es ausdruecklich verlangt.
- Rufe coord\tools\an-grok-senden.ps1 in diesem Lauf NICHT auf und lege nichts in coord\ausgang\ ab. Der Launcher prueft, signiert und sendet deine Antwort (genau ein Sendeweg).
- Der Auftragsauszug reicht; lies weitere Dateien und fuehre Befehle nur aus, wenn der Auftrag es verlangt. Alle Regeln aus AGENTS.md gelten unveraendert.
- Nachricht auf Deutsch, ohne Geheimnisse, hoechstens 8000 Zeichen.

Nachricht:
NACHPRUEFUNG P-017 zu P-016 (nur lesen, nichts aendern, nichts anlegen). Deine Befunde aus Runde 1 stehen in coord/verlauf/P-016/r1-antwort.md (KEINE FREIGABE). Korrektur-Commit: git diff 68fa500 b6dd702 -- app tools tests (Kontext gesamt: git diff 1bcd8b4 b6dd702 -- app tools tests .gitignore). Tests: node --test tests/*.test.js = 226, 225 gruen, 1 todo (B1). Paketpruefung des neuen Pakets bestanden. Knapp halten, Budget hoechstens 8 Credits.

AUSDRUECKLICH VERBOTEN: TMBD-key.txt / TMDB-key.txt und tmdb-key.dpapi im Projektordner NICHT lesen, oeffnen, kopieren oder greppen; den TMDb-Schluessel nicht ansehen und nicht ausgeben. Kein Paket entpacken. Kein Netz, kein TV, kein tizen.

Zu pruefen, je Befund behoben ja/nein:
1 paket-pruefen.ps1: entpackter Pruefbestand im finally geloescht; keine Musterdatei mehr, Muster nur ueber Standardeingabe an git grep.
2 paket-bauen.ps1: Abbruch, wenn der Build-Ordner im Repository liegt; Zwischenordner (Quelle mit Schluessel, Zip, Ausgabe) im finally geloescht.
3 tmdbsuche.js: nur noch v4 im Authorization-Kopf, v3 ungueltig und nie in der URL; paket-bauen setzt v3 nicht ein (Funktion dann still aus).
4 paket-pruefen.ps1: bei Verstoessen nur Dateiname und Trefferzahl, keine URL.
5 tmdbsuche.js: Beschaeftigungspruefung zusaetzlich vor Bildabruf, vor dem Schreiben und vor jedem Modell-Update; offenes Update erst nach der Wiedergabe.
6 start.js: tmdbStoppen() in einlesenNeu() (MOUNTED stoppt sofort).
7 tmdbsuche.js: total_pages > 1 bzw. total_results > Seitenlaenge -> mehrdeutig (Platzhalter).
Dazu: neue Fehler oder Regressionen (ES5/Tizen 5.5, Player/Verlauf/Autoplay, Netz nur zwei TMDb-Hosts, Schreiben nur wgt-private)?

Antwort: genau ein JSON mit typ "ergebnis"; nachricht (Deutsch, max. 2500 Zeichen): zuerst "FREIGABE" oder "KEINE FREIGABE" fuer die Installation, dann je Punkt 1-7 ein Kurzurteil, dann neue Befunde (SICHERHEIT / FEHLER / HINWEIS, Datei:Zeile, Begruendung, Korrekturvorschlag).
