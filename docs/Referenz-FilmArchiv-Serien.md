# Referenz: Serienerkennung und Datenmodell im Windows-FilmArchiv

Gelesen am 13.12.2026 (nur lesend) aus `C:\Users\boemb\Desktop Lieferschein\LieferscheineDesktop\FilmArchiv`.
FilmArchiv TV soll diese Regeln nach JavaScript **portieren**, nicht neu erfinden. Quelle: `series.py` (Erkennung, Scan, Index, Validierung),
`series_tmdb.py` (TMDb-Abruf), `series_ui.py` (Oberfläche), `catalog.py` (Filmkatalog, neues Feld `Kind`).

## 1. Stand des Windows-Programms (Zusammenfassung)

- (Hinweis: `series_ui.py` wurde nur anhand der Funktionsnamen eingeordnet, nicht vollständig gelesen.)
- Es gibt jetzt zwei Reiter-Gruppen: **Filmarchiv** (bisher) und **Serienarchiv** (neu). Beim Einlesen einer Quelle fragt das Programm „Filme“ oder „Serien“.
- Serienarchiv: Baum Serie → Staffel → Folgen, Suche, Cover-Vorschau, „Speicherort anzeigen“/„Pfad kopieren“, Quelle neu einlesen (abbrechbar), manuelle Korrektur je Datei und Serie,
  TMDb-Zuordnung einer Serie (nur nach ausdrücklicher Bestätigung; Staffeln, Folgentitel, Erstausstrahlung, Vollständigkeitsstatus), Wiederherstellung aus Sicherung (`.bak`), Sperrdatei gegen Doppelzugriffe.
- Der Serienkatalog ist eine **eigene Datei** `%LOCALAPPDATA%\FilmArchiv\SerienKatalog.json` (Version 1), Cover in `...\SerienCover\` (PNG, max. 400×600, Dateiname = SHA-256 des Originalbildes).
  Der Filmkatalog `Katalog.json` bleibt eine Liste von Quellen; neue Quellen tragen `Kind='movies'`, alte Kataloge ohne `Kind` gelten als Filme.
- **Noch nicht committet:** `catalog.py`, `film_archiv.py`, `test_filmarchiv.py` geändert, `series.py`, `series_tmdb.py`, `series_ui.py` neu (Git-Status im Elternrepo, letzter Commit 04da5de). EXE `dist\FilmArchiv.exe` (23,0 MB) wurde am 13.12.2026 16:08 gebaut, ohne Versionsangabe.
- Tests: `test_filmarchiv.py` enthält 40 Testfunktionen (statisch gezählt, **nicht ausgeführt**), davon eine für Staffelordner und ein GUI-Test für Serien-Suche/Filter.
- Der Serienkatalog ist bereits mit der SerienSSD gefüllt (Scan 13.12.2026 16:05, 1 Quelle „SerienSSD“, `RelativeRoot='.'`):
  2900 Dateien, 2804 zugeordnet, 96 nicht zugeordnet (80 ohne Staffel, 12 Widerspruch, 2 ohne Folge, 2 ohne Serie/Staffel/Folge), 103 Serien, 264 Staffeln, 44 Gruppen doppelter Folgennummern,
  2326 mit Titel, 2401 mit Cover, **keine** TMDb-Daten, keine manuellen Korrekturen, keine Lesefehler.
  Der Filmkatalog hat 1 Quelle (Wurzel `J:\`, 626 Dateien, Scan 05.12.2026 20:45, noch ohne `Kind`). In `Katalog.json` gibt es **keine** Quelle mit `Kind=series` (Serien liegen separat).

## 2. Erkennungsregeln (`series.recognize(relative, tags)`)

Eingabe: relativer Pfad ab Laufwerkswurzel (`<Buchstabe>\<Serie>\[<Staffel>\]<Datei>.mp4`) und MP4-Tags (`Title`, `Show`=tvsh, `Season`=tvsn, `Episode`=tves). Ergebnis: `Show`, `Season`, `Episode`, `Title`, `Conflict`, `Reason`.

Konstanten (Python-Regex, Groß-/Kleinschreibung ignoriert; ■ = Hinweis zur JS-Portierung):

```text
SE (S/E-Paare, alle drei werden angewendet, Treffer gesammelt):
 1) (?<![^\W_])s(?:taffel)?\s*(\d{1,2})[\s_.,-]*(?:e(?:p(?:isode)?)?|f(?:olge|lg)?\.?)\s*(\d{1,3})(?!\d)
 2) (?<![^\W_])(\d{1,2})\s*x\s*(\d{1,3})(?!\d)
 3) (?<![^\W_])(?:st\.|teil)\s*(\d{1,2})[\s_,.-]+(?:f(?:lg|olge)?\.?)\s*(\d{1,3})(?!\d)
EP (nur Folge):   (?<![^\W_])(?:folge|flg\.?|ep(?:isode)?\.?)\s*(\d{1,3})(?!\d)
SEASON (Ordner):  (?:^|[\s._-])(?:s(?:taffel)?|teil)\s*(\d{1,2})$
TECH (aus Titel entfernen): (?<![^\W_])(?:720p|1080p|2160p|480p|4k|uhd|web(?:[.-]?dl|rip)?|bluray|hdtv|[hx]26[45]|hevc|aac|ac3|dts|german[._ ](?=web|720p|1080p)|mkv)(?![^\W_])
UNKNOWN_FOLDER: "neuer ordner", "new folder", "unbekannt"
```

■ JS-Portierung: Python-`\w`/`\W` sind Unicode-fähig, in JavaScript nur ASCII (Umlaute!) – Lookbehind (`(?<!…)`) und Unicode-Flag auf der Tizen-5.5-Laufzeit **im Systemtest prüfen** (nicht verifiziert); notfalls ohne Lookbehind lösen.
`(?<![^\W_])` bedeutet „davor kein Buchstabe/keine Ziffer“ (Unterstrich zählt als Trenner).

Ablauf:
1. `parts` = Ordner des Pfads. **Serienname** = `parts[1]`, wenn `parts[0]` ein einzelner Buchstabe oder „neu“ ist (sonst leer). Ist der Name ein UNKNOWN_FOLDER oder sieht aus wie `S1`/`Staffel 2`, wird er verworfen.
2. **Staffel aus Ordnern** (`parts[2:]`): `folder_season(name, show)` = Treffer von SEASON (`S1`, `Staffel 1`, `Dark S1`, `Teil 1`) **oder** `<Serienname>[ _-]+<n>` (z. B. „Kleo 1“).
   Endet der Serienname selbst auf Staffel-Muster (z. B. „Dark S1“ als Serienordner), wird die Staffel daraus genommen und der Name gekürzt. „Sense8“ ergibt **keine** Staffel 8 (Muster braucht Trenner vor `s`).
3. Fehlt ein Serienordner: Serienname aus dem MP4-Tag `tvsh` (auf der SerienSSD nie gesetzt).
4. **Dateiname** (ohne Endung): alle SE-Treffer sammeln (Staffel- und Folgenzahlen); zusätzlich `<Serie>-<s>-<e>` (z. B. „Resident Alien-1-1“). Staffelmengen aus Ordnern und Dateien werden vereinigt.
5. Einzelfolgen: EP-Treffer (`Folge n`, `Flg. n`, `EP n`, `Episode n`). Fehlt noch jede Folge und der Name ist `<Serie>_<n>` („Citadel_3“), zählt `n` als Folge (Ausnahmen 264, 265, 480, 576, 720 = Auflösungen/Codecs).
6. Tags `tvsn`/`tves` werden als zusätzliche Staffel/Folge gewertet (Staffel 0–99, Folge 1–999).
7. **Widerspruch**: mehr als eine verschiedene Staffel- oder Folgenzahl → `Conflict=true`, Staffel/Folge bleiben leer, `Reason='Widerspruch: Staffelangaben […], Folgenangaben […]'` → „Nicht zugeordnet“.
   Eindeutig = genau eine Staffelzahl und genau eine Folgenzahl (Folge 0 ungültig).
8. **Titel**: MP4-Titel, bereinigt: enthält der Tag-Titel ein `SxxExx`-Muster zur selben Staffel/Folge, wird alles bis dahin abgeschnitten (Rekorder-Tags „Serie – S01E02 – Titel“). Unbrauchbar (leer) sind: leer, gleich Serienname, „Netflix“, „Netflix Video“, „German“, reine Zahl, oder selbst ein S/E-/EP-Muster.
   Ist der Tag-Titel unbrauchbar: Rest des Dateinamens hinter dem letzten Marker (Trennzeichen `-,_. ()•` gestutzt; bei doppelt angehängtem „(1x2)“ der Teil davor), TECH-Zusätze abgeschnitten, `_` → Leerzeichen, nochmal auf Brauchbarkeit geprüft.
9. **Grund** (`Reason`) wenn unvollständig: `'Unbekannt: Serie, Staffel, Episode'` (nur fehlende Teile aufgelistet). Dateien mit Grund oder Lesefehler landen in „Nicht zugeordnet“, bleiben aber im Katalog.

## 3. Datenmodell (`SerienKatalog.json`, Version 1)

```text
{ Version: 1, Sources: [ {
    Kind: 'series', Label, Serial, Mount, RelativeRoot,      # Datenträger: Label + Seriennummer + Quellordner (kein Laufwerksbuchstabe als Identität)
    RecognitionVersion: 1, Scanned (ISO), Reused (Anzahl), Errors: [Text],
    Files: [ { RelativePath, Bytes, MtimeNs, FileId, Present: bool, Error?,
               Auto:   { Title, Show, Season, Episode, Year, Genre, Description, Cover, Warning?, Conflict, Reason },
               Manual: { ...gleiche Felder, überschreiben Auto } } ],
    Shows: { <serienname-casefold>: { Manual: {Name, Cover, …},
             Online: { TMDbId, Name, OriginalTitle, Year, Description, Genre, Cover, ExpectedSeasons, ExpectedEpisodes, SeasonListComplete,
                       Seasons: { "<n>": { Name, Description, Year, Cover, Reliable,
                                           Episodes: { "<n>": { Title, Description, AirDate, Year, TMDbId, Cover } } } } } } },
    Posters: { <serie>: cover }, SeasonPosters: { <serie>: { "<n>": cover } } } ] }
```

- **Effektive Werte** = `Auto` überlagert von `Manual`; ein Widerspruch gilt als gelöst, wenn Serie, Staffel und Folge manuell gesetzt sind.
- **Index** (`index_source`): Serie (Schlüssel = Name ohne Groß-/Kleinschreibung) → Staffel (Zahl, 0 = Specials) → Folge → **Liste** von Dateien (doppelte Folgennummern bleiben alle erhalten).
  Nicht zugeordnet = Dateien mit Fehler, Grund oder ohne Serienname (nicht vorhandene Dateien werden übersprungen, `Present=false`, Einträge werden bei Abwesenheit des Datenträgers **nicht gelöscht**).
- **Vollständigkeit** je Staffel: aus TMDb-Staffeldaten. `Reliable` = Folgenliste nicht leer und Anzahl = `episode_count`. Folgen werden „fällig“ (`AirDate ≤ heute`), „zukünftig“ (Datum später) oder „undatiert“.
  Fehlend = fällige − vorhandene (nur wenn `Reliable`). Status: **Unvollständig**, wenn etwas fehlt; **Vollständig**, wenn zuverlässig, fällige Folgen vorhanden und nichts Undatiertes fehlt; sonst **Vollständigkeit unbekannt**.
  Ohne TMDb-Daten: „mögliche Lücken“ = Nummern unterhalb der höchsten vorhandenen Folge, die fehlen. Serienstatus: unvollständig, wenn eine reguläre Staffel unvollständig ist; vollständig nur bei `SeasonListComplete` und allen Staffeln vollständig; sonst unbekannt. Staffel 0 zählt nicht für den Serienstatus.
- **Cover**: Reihenfolge Serie: manuell > lokale Datei (`poster/folder/cover.jpg|png|jpeg|webp` im Serienordner) > Beispielcover einer Folge > TMDb. Staffel: `season/poster/folder/cover` im Staffelordner > Cover einer Folge > TMDb-Staffelcover > Serienbild. Eingebettete Cover werden auf max. 400×600 verkleinert.
- **Unveränderte Dateien** (Wiederverwendung beim Neuscan): gleicher `Bytes` + `MtimeNs` (+ `FileId`, auf dem TV nicht verfügbar), gleiche `RecognitionVersion`, kein Fehler, Cover-Datei vorhanden. Bei Scan-Fehlern werden fehlende Dateien nicht als „nicht vorhanden“ markiert.
- **Schutz**: Katalog wird atomar geschrieben (`.bak`, Sperrdatei), vor Verwendung `validate()` geprüft (Cover-Namen nur `[0-9a-f]{64}.png`, Pfade ohne `..`/Laufwerk, Zahlenbereiche).
- **TMDb** (`series_tmdb.py`): Sprache de-DE; `search/tv`, `tv/{id}`, `tv/{id}/season/{n}`; Bilder `w342`; Treffer werden nur nach Bestätigung durch den Benutzer übernommen; bereits geholte Daten mit gleicher `TMDbId` werden wiederverwendet. Der Zugangsschlüssel liegt DPAPI-verschlüsselt in `tmdb-key.dpapi` und wird von FilmArchiv TV **nicht gelesen oder kopiert**.

## 4. Konsequenzen für FilmArchiv TV

- Erkennungsregeln und Titelpriorität 1:1 portieren und mit denselben Testfällen (Dateinamen aus `test_filmarchiv.py`, lesend entnehmen) absichern. Die 96 „nicht zugeordneten“ Dateien sind ein guter Prüffall (Ergebnis der Portierung soll sich mit dem Windows-Stand decken).
- Ordnerstruktur-Scan (nur Namen, Größe, Datum) ist die billige Stufe; Tag-/Cover-Lesen ist die teure Stufe (Risiko a) in AGENTS.md).
- TV-spezifisch anders: kein `FileId`, keine Laufwerksbuchstaben (Tizen-Speicherlabel + Datenträgerbezeichnung), Cover als kleine JPEG/WebP-Vorschauen im App-Speicher statt 400×600-PNG (1738 PNG = 168 MB sind zu groß).
