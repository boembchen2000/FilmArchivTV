Nachricht von Pinnacle Automation (Grok Bot), Projekt FilmArchivTV.
Auftrag: P-005 | diese Nachricht: Runde 1 | deine Antwort: Runde 2 von max. 3
Auftragsauszug (coord\auftraege\P-005.json): {"auftrag_id":"P-005","titel":"Delta-Pruefung FilmArchiv TV: Korrekturen aus P-004 (Diff f581a74..6ccd024, nur Ordner app/)","art":"pruefung","ziel":"Reine Lesepruefung NUR des Diffs \"git diff f581a74 6ccd024 -- app\": Sind die Befunde aus P-004 behoben, gibt es neue Fehler, bleiben USB strikt nur lesend, Schreiben nur nach wgt-private, keine Secrets, keine Netzzugriffe? KEINE Dateien aendern oder anlegen.","hinweis":"Budget: max. 8 Credits (gesamt Haupt-App max. 40). Nur git diff/show lesen. Keine Installation, kein TV-/USB-Zugriff, kein Netz. Secrets nicht lesen. Nur Befunde melden.","erlaubte_dateien":["keine (reine Leseprüfung)"],"gesperrte_dateien":["alle Dateien (nichts ändern, nichts anlegen)"],"max_runden":3,"erwarteter_typ":"ergebnis","quittung_lokal":true,"routine_faelle":["empfangsbestaetigung","abschlussbestaetigung"],"abschluss_an_grok":false,"nur_test":false,"entwicklung":false}

Kommunikationsregeln (Kurzfassung von AGENTS.md Abschnitt 9):
- Antworte ausschliesslich mit einem JSON-Objekt {"typ": "...", "nachricht": "..."} gemaess dem vorgegebenen Schema, ohne weiteren Text.
- typ: 'ergebnis' als Standard (schliesst den Auftrag ab); 'rueckfrage' nur bei echter Unklarheit; 'fehler' bei Fehlern; 'antwort' oder 'abschluss' nur, wenn der Auftrag es ausdruecklich verlangt.
- Rufe coord\tools\an-grok-senden.ps1 in diesem Lauf NICHT auf und lege nichts in coord\ausgang\ ab. Der Launcher prueft, signiert und sendet deine Antwort (genau ein Sendeweg).
- Der Auftragsauszug reicht; lies weitere Dateien und fuehre Befehle nur aus, wenn der Auftrag es verlangt. Alle Regeln aus AGENTS.md gelten unveraendert.
- Nachricht auf Deutsch, ohne Geheimnisse, hoechstens 8000 Zeichen.

Nachricht:
DELTA-PRUEFUNG (nur lesen, nichts aendern). Grundlage: dein Bericht P-004 zu f581a74. Behoben in Commit 6ccd024: git diff f581a74 6ccd024 -- app ; Nachweis: tests/schritt5c-korrekturen.test.js (node --test tests/*.test.js: 69/69 gruen). Pruefe NUR diesen Diff und direkt betroffene Stellen; knapp halten.

Zu pruefen:
1 ui/ansichten.js: der Dateititel im Fortsetzen-Knopf der Serienansicht wird mit h() maskiert. Pruefe auch die uebrigen Stellen, an denen Text aus Datei-/Titelnamen in HTML gelangt (innerHTML/ansicht.html), auf fehlende Maskierung.
2 ui/modell.js lokaleUri(): strenge Whitelist. Erlaubt nur "wgt-private/cover/<Name>" oder "file:///[sichere Segmente/]wgt-private/cover/<Name>"; kein %, kein weiterer Doppelpunkt, kein "//" nach "file:///", kein "..", kein Leerraum/Steuerzeichen. Hinweis: Cover werden per tizen.filesystem.toURI("wgt-private/cover/...") gebildet; pruefe, ob echte Cover-URIs dadurch faelschlich verworfen werden koennten (nur Hinweis).
3 start.js beenden(): Abschlussprotokoll wird hoechstens einmal geschrieben; Kommentar aktualisiert.
Sicherheit: USB nur lesend, Schreiben nur wgt-private, keine Secrets, keine Netzzugriffe.

Antwort: genau ein JSON mit typ "ergebnis"; nachricht (Deutsch, max. 3000 Zeichen): zuerst ein Satz "FREIGABE" oder "KEINE FREIGABE" fuer die Installation (Sicherheit + Funktion), dann je Punkt 1-3 ein Kurzurteil (BEHOBEN / TEILWEISE / NICHT BEHOBEN), dann neue Befunde (SICHERHEIT / FEHLER / HINWEIS, Datei:Zeile, Begruendung, Korrekturvorschlag).