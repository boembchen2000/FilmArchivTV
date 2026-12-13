# Haupt-App – Schritt 1: Kern (Erkennung, Einlesen, Cache)

Stand 13.12.2026, ca. 20:40 Uhr (Europe/Berlin) · Pinnacle Automation · ohne Codex, keine Credits · noch kein Bau, keine Installation am TV.
Hinweis zur Rollenaufteilung (O-002, Abschnitt 7): `app/` und `tests/` sind Codex-Verzeichnisse. Schritt 1 hat PA auf Anweisung des Benutzers selbst geschrieben, Codex lief nicht. Bei späteren Codex-Aufträgen gilt wieder die Aufteilung nach Abschnitt 7.

## Umfang

| Datei | Inhalt |
|---|---|
| `app/config.xml` | Paket `FaTvMain01`, App `FaTvMain01.FilmArchivTV`, Name „FilmArchiv TV“, Tizen 5.5, Rechte: `filesystem.read`, `filesystem.write`, `externalstorage`, `tv.inputdevice` (sonst keine) |
| `app/js/kern/pfadschutz.js` | Schreibziel nur `wgt-private/…` (ohne `..`, Backslash, `:`, leere Teile); Lesemodus nur `"r"` |
| `app/js/kern/speicher.js` | **einzige** Datei mit Schreibaufrufen (`openFile(…, "w")`, `writeData`, `createDirectory`, `moveFile`); jeder Aufruf erst nach `pruefeSchreibziel`; JSON atomar (`.neu` → Ziel) |
| `app/js/kern/plattenerkennung.js` | Plattenart über Inhalt: Buchstabenordner A–Z/NEU → Serien, Genre-Ordner → Filme; Kennung = Art + Fingerabdruck der Wurzelordner; Wiedererkennung per Ähnlichkeit (Label `removable_*` nur Zugriffsweg) |
| `app/js/kern/scanner.js` | rein lesendes Einlesen aller MP4 in Plattenreihenfolge (Reihenfolge von `listFiles`), abbrechbar, Fehler je Ordner |
| `app/js/kern/serienerkennung.js` | Portierung von `series.recognize()` (Windows-FilmArchiv) ohne Lookbehind/Unicode-Flag |
| `app/js/kern/katalog.js` | Filme: Genres A–Z wie auf der Platte, innerhalb Plattenreihenfolge, „Zuletzt hinzugefügt“ nach Datum; Serien A–Z → Staffel → Folge → Dateien, „Nicht zugeordnet“ mit Grund; Wiederverwendung bei gleicher Größe und gleichem Datum; Index-Cache `wgt-private/katalog/index-v1.json` |
| `app/js/kern/mp4.js` | MP4-Parser nur lesend (Sprung über Box-Köpfe, moov am Ende): Hauptvideospur (nie MJPEG/PNG-Titelbild), Breite/Höhe, PAR (`pasp`), DAR, Dauer, Tags (©nam, tvsh, tvsn, tves), Titelbild (`covr`) |
| `app/js/kern/coverextraktor.js` | Titelbild einmalig lesen → `wgt-private/cover/<kennung>.jpg/.png`, gleiche Bilder nur einmal; Verkleinern per Canvas wird in Schritt 2 eingehängt |
| `app/js/kern/tizenquelle.js` | tizen.filesystem-Anbindung (in M1 am TV bewährte Aufrufe), USB nur `"r"` |
| `app/js/kern/einlesen.js`, `app/js/start.js`, `app/index.html` | Ablauf erkennen → scannen → Cover/Video-Info → Cache; Teilscans werden nie als gültiger Stand gespeichert. Oberfläche folgt in Schritt 2 |
| `tests/*.test.js`, `tests/fixtures`, `tests/hilfen`, `tests/echt` | 16 Node-Tests ohne Abhängigkeiten; Echtprüfung gegen die Platten (nur lesend) |

## Beleg Schreibschutz (USB bleibt read-only)

1. **Laufzeit:** `pruefeSchreibziel` weist u. a. `removable_sda2/…`, `wgt-private/../removable_sda2/…`, `wgt-private//x`, `/opt/usr/…`, `documents/…`, `wgt-private-x/…` ab. Der Test prüft, dass dabei **kein einziger** Dateisystemaufruf erfolgt.
2. **Statisch:** Ein Test durchsucht alle `app/js`-Dateien. Schreib-APIs (`writeData`, `writeString`, `createDirectory`, `moveFile`, `deleteFile`, `copyTo`, `rename` …) kommen nur in `speicher.js` vor; jedes `openFile` außerhalb von `speicher.js` enthält `pruefeLesemodus("r")`.
3. **Ende-zu-Ende:** Mit einem protokollierenden Ersatz-Dateisystem (zwei Platten) gehen alle Schreibaufrufe nach `wgt-private/`; auf `removable_*` gibt es nur `listFiles`, `resolve(…, "r")` und `openFile(…, "r")`. Beim zweiten Lauf wird keine USB-Datei erneut geöffnet.

## Testergebnisse

| Test | Ergebnis |
|---|---|
| `node --test tests/*.test.js` mit Node v26.15.0 am PC (PATH nur für den Aufruf gesetzt) | **16 / 16 bestanden** |
| Serienerkennung: Stichprobe 478 echte Pfade (Fixture) | gleich wie Windows-FilmArchiv |
| Serienerkennung: alle 2900 Pfade gegen `SerienKatalog.json` (nur gelesen) | **2900 / 2900** gleich (Serie, Staffel, Folge, Widerspruch) |
| Plattenerkennung mit echten Wurzelordnern J:/H:, Label-Tausch, neuer Genre-Ordner | bestanden |
| MP4-Parser: synthetische Datei wie Testfall Vermächtnis (MJPEG 160×226 + H.264 512×212) | Hauptspur avc1, DAR 128:53, Titelbild erkannt |
| Echtprüfung gegen die Platten (`tests/echt/echt-pruefung.js`) | **offen**: Platten waren um 20:40 Uhr nicht am PC angeschlossen. Nachholen, sobald J:/H: am PC hängen, oder direkt am TV in Schritt 5 |

Titel: Die Windows-Titel stammen bei rund 20 % der Folgen aus MP4-Tags, die teils falsch sind (z. B. 3 Body Problem). Die TV-App nimmt den Tag-Titel, sofern er brauchbar ist, und sonst den Dateinamen-Titel, wie in Windows.

## Offen für spätere Schritte

- Titelbilder per Canvas auf TV-Größe verkleinern (Schritt 2), Lesezeit pro Datei am TV messen
- Video-Info und Cover am TV mit echten Dateien prüfen (Schritt 5)
