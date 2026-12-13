# P-007 – Korrekturen nach TV-Test von 3b3404d (13.12.2026, Europe/Berlin)

Auftrag des Nutzers (freigegeben): Cover-Cache, Beenden-Dialog/Fokusfarbe, Titelliste beim Start. Keine Codex-Prüfung (Nutzerentscheidung, wie bei 3b3404d).

## Ursachen (Hypothesen – auf dem TV noch nicht bestätigt)
1. **Titelbilder 0 / 619, Startseite hängt bei „Platten werden eingelesen“** – app/js/kern/einlesen.js (alt, Z. ~60–110): der Index wurde erst nach der MP4-Schleife gespeichert, der Zwischenstand wurde aus dem Dateisystem nachgelesen (`katalog.laden`). Auf dem TV war der Erst-Scan sehr langsam und das Speichern per `moveFile` (speicher.js `schreibeJson`, alt Z. ~60) hat vermutlich nie geantwortet/ist fehlgeschlagen → es gab nie einen lesbaren Zwischenstand. Wahrscheinlichkeit: mittel-hoch. Der Zähler wurde nicht aus Dateien berechnet, sondern lief mit dem Laufindex über `offen`.
2. **Vorab-Cover nicht verwendet** – Reihenfolge war richtig (Vorab zuerst), aber die Cover wurden erst in der MP4-Schleife pro Datei übernommen (nach jedem langsamen MP4-Lesen); ob der Lesepfad `wgt-package/cover-vorab` auf Tizen 5.5 funktioniert, ließ sich offline nicht belegen.
3. **Weiße Fokus-Pille / weißer „Abbrechen“-Knopf** – CSS-Quelle ist korrekt (app.css: `.nav span.fn` bernstein #F2B33D/#141414; `.btn.f` weiß mit Text #0b0b0e; der Dialog stammt von der App, `zeigeDialog` in app.js, kein Tizen-Systemdialog). Vermutung: veraltet gerasterter Text, solange der Haupt-Thread durch die Scan-Schleife blockiert ist (Hintergrund neu, Text alt). Sicherheit: mittel.
4. **Zurück hängt** – gleiche Ursache (Haupt-Thread) plus `beenden()` in start.js wartete auf das Protokoll-Schreiben (bis 3,5 s).

## Änderungen (Commit siehe Bericht)
- einlesen.js: **Vorab-Cover-Phase A vor der MP4-Schleife** (Titelbilder sofort), `abgeben()` (setTimeout 0) pro Datei/je 8 Cover, Stand im Speicher (`live`) unabhängig vom Dateisystem, Zwischensicherung des Index alle 25 Dateien (≥ 4 s Abstand), Zähler „Titelbilder X / N · Videodaten Y / N“ aus dem Index/den Cover-Feldern, Diagnose in der Statuszeile (Lesepfad, Fehlertext, „Index nicht gespeichert: …“, „Speichern per Ersatzweg“).
- covervorab.js: Leser mit drei Wegen (filesystem / XHR relativ / resolve→toURI→XHR mit URI-Prüfung), zuletzt erfolgreicher Weg zuerst, Weg nach 3 Fehlern ohne je Erfolg gesperrt.
- speicher.js: `verschiebe` mit Frist (3 s) und **Ersatzweg** (lesen + direkt ins Ziel schreiben, `.neu` best-effort löschen), `diagnose()`.
- katalog.js: `baueEintrag`, `laden` fällt auf `index-v1.json.neu` zurück. Dateiname und `VERSION = 1` unverändert.
- start.js: `live`-Stand, `beenden()`: auf `nd.fertig()` warten, Protokoll nur anstoßen, 3-s-Notbremse, `exit()` genau einmal.
- app.js: Zurück auf der Startseite per `setTimeout(…, 0)` (Doppel-Guard); Unterseiten sofort.
- app.css: `-webkit-text-fill-color` für Fokus-Pille und `.btn.f`.

## Tests
109 Tests, alle grün (vorher 94; neu: tests/p007-korrekturen.test.js mit DOM-Stub tests/hilfen/dom.js). Alte Tests, die das frühere Beenden/moveFile-Verhalten festschrieben (P2-6, P4-3, P5-1/1b/1c, P-006-XHR), wurden angepasst.

## Persistenz-Antworten
- Index: `wgt-private/katalog/index-v1.json` (atomar über `.neu`); Cover: `wgt-private/cover/<id>.jpg` (ebenfalls `.neu`); Verlauf/Liste: `wgt-private/nutzerdaten/…` (`.neu`). Index nun zusätzlich als Zwischenstand vor den Covern und alle 25 Dateien.
- Beenden mitten im Schreiben: kann `.neu`-Reste hinterlassen; `nutzerdaten.lies` und jetzt `katalog.laden` übernehmen eine gültige `.neu`.
- 3b3404d/f054f77/40a79d4 haben Speicherpfade, Dateinamen und Versionsschlüssel nicht geändert.

## Installation
`tizen install -n FaTvMain01-signiert.wgt -t GQ65Q95TCTXZG` – erfolgreich; Start per `was_execute`. FaTvDiag01 nicht angefasst (fehlt in `vd_applist` seit der Installation von 3b3404d; Ursache unklar).

## Nachtrag P-008 (Commit 3cf5661, 13.12.2026 22:35 MEZ)
TV-Test von 2ac8750: Lesepfad filesystem ok, moveFile versagt (Ersatzweg greift), Kacheln trotzdem leer, Fokusknopf weiss auf weiss.
- Kacheln leer: modell.lokaleUri (app/js/ui/modell.js, Whitelist) liess nur URIs mit dem Teilstueck "wgt-private/cover/" durch; tizen.filesystem.toURI("wgt-private/...") liefert auf dem Geraet die echte Geraetedatei (ohne "wgt-private") -> bild = null -> Platzhalter. (Hypothese, hohe Sicherheit; die Eingabe ist im Code eindeutig, der konkrete URI-Text wird jetzt unten rechts angezeigt.)
- Loesung: Windows-Cover werden gar nicht mehr kopiert; Index-Feld vorab = "<art>/<id>.jpg", Anzeige per relativer Paket-URL cover-vorab/... ; covr-Cover ueber die Geraete-URI des Ordners (coverBasis, validiert); faellt <img> aus, liest start.js bildErsatz die Bytes (Modus r) und liefert eine Blob-URL.
- Anzeige wird alle 3 s bzw. bei Aenderung der Titelbild-Zahl aufgefrischt; app.neuesModell(m, true) behaelt Ansicht und Fokus.
- Fokusfarben: im CSS keine unbekannte Syntax gefunden (keine Variablen, keine :is/:where/:has, keine Listen in :not, keine Transition auf Farben); zusaetzlich Inline-Stil mit !important beim Fokussieren und Diagnosezeile unten rechts (berechnete Farben). Ursache auf dem Geraet nicht bewiesen.
- Ersatzweg: .neu wird vollstaendig geschrieben, Ziel direkt geschrieben und zurueckgelesen (Groesse), Fehler -> .neu bleibt, katalog.laden/nutzerdaten lesen die .neu.
- Tests: 120 gruen (neu: css-chromium69.test.js, Erweiterungen in p007-korrekturen.test.js).

## Nachtrag P-009 (Commit ed94161, 13.12.2026, Europe/Berlin) – NICHT installiert
Ursache "Speichern per Ersatzweg (Given path does not point to directory.)": speicher.js verschiebe (Stand 3cf5661, Z. 87) rief fs.moveFile(von, nach, true, …) mit dem Zieldateinamen auf.
Tizen-5.5-Doku (Filesystem API, moveFile, seit 5.0): "destinationPath: A destination directory path to move the file to." rename(path, newName) benennt um, meldet aber IOError, wenn der neue Name schon existiert.
Umstellung: .neu schreiben; vorhandenes Ziel per rename als <ziel>.alt sichern; .neu per rename auf den Zielnamen; .alt löschen. Schlägt rename fehl oder antwortet es nicht (3 s), bleibt der Ersatzweg.
Laden: katalog.laden liest nach Hauptdatei und .neu auch .alt; nutzerdaten.lies nimmt .alt als Hauptdatei, wenn diese fehlt.
covr-Cover werden direkt mit schreibeBytes geschrieben (kein Umbenennen), daher nicht betroffen.
Tests: 126 grün. Paket SHA256 7B0C60A96214067F145599DB09A443B1521C1DC282BA74BDB3B28E29DCEEE739, 35 943 534 B, 2206 Dateien ohne Abweichung.
Installation auf Wunsch des Nutzers zurückgestellt, bis das laufende Einlesen am TV fertig ist.
