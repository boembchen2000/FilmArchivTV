# Schritt 5 – Bau, Prüfung und Installation der Haupt-App FaTvMain01

Stand: 13.12.2026, ca. 21:35 Uhr (Europe/Berlin)

## Nutzerentscheidung

Die unabhängige Prüfung durch Codex (P-005, Diff f581a74..6ccd024) endete mit **KEINE FREIGABE** wegen zwei Restbefunden:
- start.js:48–54: Ein zweiter Abschlusszweig konnte die App beenden, bevor das erste Protokoll-Schreiben fertig war.
- ui/modell.js:16–18: lokaleUri lehnte nur ganze ".."-Segmente ab, nicht jede Zeichenfolge "..".

Der Nutzer hat danach selbst entschieden: „Behebe die zwei Zeilen und installiere direkt.“ – ohne weitere Codex-Prüfung. Die Installation erfolgte also auf ausdrückliche Entscheidung des Nutzers, ohne erneute Codex-Nachprüfung der beiden Korrekturen.

## Korrekturen (Commit b0c9545)

- start.js: Das erste Protokoll-Promise wird gespeichert und bei weiteren Aufrufen zurückgegeben; der Kommentar nennt die maximale Gesamtwartezeit von 3,5 s.
- ui/modell.js: lokaleUri lehnt jede Zeichenfolge ".." im Rest ab (rest.indexOf("..") >= 0).
- Tests: tests/schritt5d-korrekturen.test.js (Promise-Weitergabe, Verhalten mit simulierten Abschlusszweigen, ".."-Ablehnung). Gegenprobe: Mit der alten Fassung schlagen die neuen Tests fehl.
- Alle Tests: 73 von 73 grün (Box und PC, Node v26).

## Commits

| Commit | Inhalt |
|---|---|
| 10130af | Schritt 4 (Ausgangsstand) |
| 420e907 | Korrekturen zu P-001 (Befunde 5–9, 11–15, % im Pfadschutz, lokale Cover-URIs) |
| 60848a0 | Korrekturen zu P-002 |
| f581a74 | Korrekturen zu P-003 |
| 6ccd024 | Korrekturen zu P-004, Unterlagen P-001 bis P-004 |
| b0c9545 | Korrekturen zu den zwei Restbefunden aus P-005, Unterlagen P-005 |

## Bau und Signierung

- Quelle: git archive von b0c9545, nur app/, nach C:\Users\boemb\.filmarchivtv\build\main-src.
- Befehl: tizen package -t wgt -s FilmArchivTV, Standardeingabe aus einer leeren Datei. Es wurde nie ein Kennwort eingegeben; es kam keine Kennwortabfrage.
- Paket: C:\Users\boemb\.filmarchivtv\build\FaTvMain01-signiert.wgt (528771 Bytes)
- SHA256: BC1EA1F35A1065A282F76D2F5B817C8A27FA3637E20C5B281742F6EF55C24ED7

## Eigene Paketprüfung

- Inhalt gegen Commit b0c9545: 32 Dateien im Commit, 34 im Paket, 0 fehlend oder abweichend (Blob-Vergleich). Zusätzlich nur author-signature.xml und signature1.xml.
- Privilegien: filesystem.read, filesystem.write, externalstorage, tv.inputdevice. Unverändert; App-ID FaTvMain01.FilmArchivTV.
- Schreib-Grep: Schreib-, Verschiebe- und Anlegeaufrufe nur in kern/speicher.js, jeweils über pruefeSchreibziel (nur wgt-private). tizenquelle.js öffnet nur lesend ("r").
- Netz-Grep: keine http/https/ftp/ws-Adressen, kein XHR, fetch, WebSocket, eval.
- Secrets-Grep: keine Treffer.

## Codex-Prüfungen und Credits

| Prüfung | Ergebnis | Credits |
|---|---|---|
| P-001 | Sicherheit FREIGABE, Funktionsfehler 5–15 | ca. 19,3 |
| P-002 | KEINE FREIGABE | 0 (Stand blieb 666,4486) |
| P-003 | KEINE FREIGABE | 0 |
| P-004 | KEINE FREIGABE | 0 |
| P-005 | KEINE FREIGABE (zwei Restbefunde, siehe oben) | 0 |

Summe ca. 19,3 Credits, unter der Grenze von 40.

## Installation

- Vorher: FaTvDiag01.Diagnose installiert; FaTvMain01 nicht installiert.
- tizen install -n FaTvMain01-signiert.wgt -t GQ65Q95TCTXZG: „install completed“, „successfully installed“. Kein Verbindungsabbruch während der Installation.
- Danach in der App-Liste: FaTvDiag01.Diagnose (unverändert) und FaTvMain01.FilmArchivTV.
- Start mit sdb shell 0 was_execute FaTvMain01.FilmArchivTV: „launch start“, „launched“.
- Einschränkung: Ob die App tatsächlich läuft und ob das erste Einlesen beginnt, ließ sich vom PC aus nicht unabhängig bestätigen. Prozessliste, dlog und das Auslesen des App-Datenordners sind auf diesem TV per sdb nicht verfügbar (Shell-Befehle liefern nichts bzw. „closed“, dlog leer, pull „cannot pull“). Das muss der Nutzer am Bildschirm prüfen.

## TV-Testliste für den Nutzer

1. App aus Smart Hub öffnen: Startseite erscheint, erstes Einlesen beider Platten beginnt (kann wegen der Cover einige Minuten dauern); danach prüfen, ob Cover angezeigt werden.
2. Vermächtnis-Film mit Letterbox abspielen.
3. Fortsetzen ab gespeicherter Stelle.
4. Spulen: Antippen und Halten, Vorlauf/Rücklauf, OK bei gehaltener Richtungstaste.
5. Medientasten der Fernbedienung.
6. Eine HEVC-Datei und die AC-3-Folge.
7. AV1- bzw. MPEG-4-Part-2-Datei: verständliche Meldung statt Absturz.
8. Suche mit Umlauten, auch über die TV-Tastatur.
9. Meine Liste: hinzufügen und entfernen.
10. Nach TV-Aus keine automatische Wiederaufnahme.
11. Positionen bleiben nach App-Neustart erhalten.
12. Serie ohne Staffelangabe zeigt alle Dateien; Fortsetzen bietet die Datei an.
