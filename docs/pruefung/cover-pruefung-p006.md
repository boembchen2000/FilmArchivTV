# Cover-Übernahme und TV-Fixes – Delta-Prüfung P-006

Stand: 13.12.2026, ca. 22:05 Uhr (Europe/Berlin)

## Nutzerentscheidung

Der Nutzer hat selbst entschieden: „Lass den neuen Code kurz prüfen und installiere dann bei Freigabe.“

## Paket (nicht installiert)

- Commit: `40a79d4` (enthält `f054f77`: Fokusfarbe der Navigation, Zwischenstand beim Erst-Scan, Einlese-Leerzustand; dazu die Übernahme der Windows-Cover).
- Datei: `C:\Users\boemb\.filmarchivtv\build\FaTvMain01-signiert.wgt`
- Größe: 35 936 051 Bytes (34,27 MiB)
- SHA256: `624F0A7A46965347115F0398B8A804B111A7BF0AD9BF5F3D2856BA009126D421`
- Signiert ohne Kennwortabfrage. Eigene Paketprüfung: 2206 von 2206 Dateien blob-identisch mit dem Commit, zusätzlich nur die zwei Signaturdateien, Privilegien unverändert.
- Auf dem TV ist weiterhin `9871f48` installiert.

## Delta-Prüfung P-006 durch Codex

- Auftrag über `coord\tools\an-codex-senden.ps1`, Diff `9871f48..40a79d4`, nur Code in `app/`. Die JPEGs unter `app/cover-vorab/` waren ausgeschlossen, `zuordnung-kompakt.json` nur strukturell.
- Lauf: 21:59:27 bis 22:00:14 Uhr (Europe/Berlin), 46 s, Codex-Exit 0.
- **Ergebnis: KEINE FREIGABE.**
- Credits: Stand vorher 666,4486, nachher 666,4486, gemessener Verbrauch 0 (Grenze 8). Der Anteil der Nutzung im 5-Stunden-Fenster stieg von 18 % auf 20 %.

### Befunde

| Art | Stelle | Befund | Sicherheitsrelevant |
|---|---|---|---|
| FEHLER (Grund der Ablehnung) | `app/js/kern/covervorab.js:108–118`, `app/js/kern/einlesen.js:24` | Der XHR-Fallback hat kein Zeitlimit. Lösen weder `onload` noch `onerror` aus, bleibt das Promise offen und der Scan hängt; beim Laden der Zuordnung schon vor der Plattenerkennung. Vorschlag: Zeitlimit mit `ontimeout`/`onabort` und eigenem Timer, der abbricht und ablehnt, danach Rückfall auf covr. | nein (Verfügbarkeit/Funktion). Betrifft nur den Ersatzweg, falls das Lesen über `tizen.filesystem` aus `wgt-package` scheitert. |
| HINWEIS | `app/js/ui/ansichten.js:55–58` | Solange `scanLaeuft`, steht schon vor der Erkennung „Platten werden eingelesen … Die Platten wurden erkannt …“. Bis zur Erkennung wäre „Platten werden gesucht …“ zutreffender. | nein |
| HINWEIS | `app/js/kern/einlesen.js:45–46` | Eine Ausnahme im ersten `zwischenstand`-Callback verwirft die Scan-Kette. Wie beim Abschluss-Callback mit try/catch absichern. | nein |
| HINWEIS | `app/js/kern/covervorab.js:75, 47` | Positive Bruchwerte oder übergroße Breiten in `groesse` können durch `\| 0` zu 0 werden und den Maßvergleich umgehen. Vorher positive Ganzzahlen in sinnvollen Grenzen prüfen. Die gelieferte Zuordnung enthält nur ganze Maße. | nein |

### Kurzurteile von Codex

- Punkt 1, Pfadschutz für `wgt-package`: OK. Strikte Pfadprüfung, nur Lesemodus „r“, Schreibschutz unverändert, kein Pfadausbruch über eine manipulierte Zuordnung.
- Punkt 2, XHR-Fallback: TEILWEISE. Nur geprüftes relatives GET ohne fremden Host, aber ohne Zeitlimit und Abbruchbehandlung.
- Punkt 3, Schreiben nur nach `wgt-private`: OK. Neue Schreibziele nur unter `wgt-private/cover/`, zuerst `.jpg.neu`, dann verschieben. Keine neuen USB-Schreibzugriffe. MP4-Lesen und URI-Whitelist unverändert.
- Punkt 4, Auswahlregel und Fehlerfälle: WEITGEHEND OK.
- Punkt 5, Leerzustandslogik: WEITGEHEND OK.
- Punkt 6, bereits indexierte Dateien: BESTÄTIGT. Unveränderte, schon indexierte Dateien behalten ihr bisheriges Cover. Ohne geforderte rückwirkende Übernahme kein Fehler.
- Sicherheit: Kein neuer unzulässiger Schreib- oder Netzwerkpfad im Diff gefunden.

## Installation

Nicht installiert, weil P-006 keine Freigabe erteilt hat. Gemäß Auftrag wurde nicht weiter iteriert und nichts am Code geändert. Es gab keinen Zugriff auf den TV, keine Deinstallation, `FaTvDiag01` blieb unberührt.

## Offen

- Entscheidung des Nutzers, ob die Befunde behoben werden sollen oder ob trotzdem installiert wird.
- Falls installiert wird: Bereits indexierte, unveränderte Dateien behalten ihr altes Cover (siehe Punkt 6).


## Nachtrag 13.12.2026, ca. 22:06 Uhr (Europe/Berlin): Korrekturen zu P-006 und Installation

### Nutzerentscheidung

Nach der KEINE FREIGABE von P-006 hat der Nutzer selbst entschieden: „Behebe das Zeitlimit und die Hinweise und installiere direkt.“ Es gab bewusst **keine weitere Codex-Prüfung**. Die Installation erfolgte auf diese ausdrückliche Entscheidung des Nutzers.

### Korrekturen (Commit `3b3404d`)

- `covervorab.js`: Jeder Lesevorgang der Vorab-Cover hat ein Zeitlimit, 5 s je Cover-Datei und 10 s für die Zuordnung.
  - XHR: `timeout` wird gesetzt, `ontimeout` und `onabort` lehnen ab. Zusätzlich bricht ein eigener Timer den Request mit `abort()` ab und lehnt ab.
  - `tizen.filesystem`: Das Lesen ist dort synchron. Es ist trotzdem mit demselben Zeitlimit umschlossen, falls ein Aufruf später ausbleibt.
  - Nach einem Zeitlimit greift der Rückfall auf das eingebettete covr bzw. es wird ohne Vorab-Cover weitergearbeitet.
- `einlesen.js`: Die Zuordnung wird parallel geladen und nicht mehr vor der Plattenerkennung abgewartet. Erst der Cover-Schritt wartet darauf, höchstens 15 s. Danach geht es ohne Vorab-Cover weiter, und ein später eintreffendes Ergebnis wird nicht mehr übernommen.
- `einlesen.js`: Der erste `zwischenstand`-Callback ist wie der abschließende mit try/catch abgesichert.
- `ansichten.js`: Solange der Scan läuft und noch keine Platte erkannt ist, zeigt die Startseite „Platten werden gesucht …“. Erst nach der Erkennung steht dort „Platten werden eingelesen …“.
- `covervorab.js`: Breite und Höhe werden nur als positive Ganzzahlen von 1 bis 10000 übernommen. Alles andere gilt als „Maße unbekannt“, der Eintrag wird nicht verwendet.
- Tests: `tests/p006-korrekturen.test.js` (8 neue Tests: Zeitlimit und abort beim XHR, `ontimeout`/`onabort`, hängender XHR im Scan führt zu covr, hängende Zuordnung verzögert die Erkennung nicht, verspätete Zuordnung wird ignoriert, Ausnahme im `zwischenstand`, ungültige Maße, Leerzustand vor und nach der Erkennung).
- Alle Tests: 94 von 94 grün (PC, Node v26).

### Bau und Paketprüfung

- Paket: `C:\Users\boemb\.filmarchivtv\build\FaTvMain01-signiert.wgt`, 35 937 379 Bytes.
- SHA256: `E900AEA7B2F2C71CC9C79430048783FCC2F9B806E87F490E900F5308EC311663`
- Signiert ohne Kennwortabfrage. Das vorherige Paket aus `40a79d4` liegt als `FaTvMain01-signiert-40a79d4.wgt` daneben.
- Inhalt gegen Commit `3b3404d`: 2206 von 2206 Dateien blob-identisch, nichts fehlt, zusätzlich nur `author-signature.xml` und `signature1.xml`.
- Privilegien unverändert: `filesystem.read`, `filesystem.write`, `externalstorage`, `tv.inputdevice`.
- Netz-Grep: kein `fetch`, WebSocket, `http(s)://`, `sendBeacon`, EventSource, `eval` oder `new Function`. Ein Treffer für XMLHttpRequest: der Paketleser mit relativer URL `cover-vorab/<rel>`.
- Schreib-APIs nur in `speicher.js` (der Treffer in `nutzerdaten.js` ist wie zuvor). `openFile` außerhalb von `speicher.js` nur im Modus „r“ mit `pruefeLesemodus`.

### Installation

- `tizen install -n FaTvMain01-signiert.wgt -t GQ65Q95TCTXZG` über die bestehende App: „install completed“, „successfully installed“, rund 20 s. Keine Deinstallation, kein `vd_appuninstall`, kein Verbindungsabbruch.
- Start per `was_execute FaTvMain01.FilmArchivTV`: „launched“ (22:05 Uhr).
- `vd_applist`: `FaTvMain01.FilmArchivTV` („FilmArchiv TV“) ist eingetragen.
- `FaTvDiag01.Diagnose` steht in dieser `vd_applist` nicht mehr, obwohl es nach der Installation in Schritt 5 noch eingetragen war. Ich habe FaTvDiag01 nicht angefasst und nichts deinstalliert. Die Ursache ist vom PC aus nicht feststellbar.

### Vom Nutzer am TV zu prüfen

1. Direkt nach dem Start steht „Platten werden gesucht …“, nach der Erkennung „Platten werden eingelesen …“, nicht „Keine Platte gefunden“.
2. Die Fokus-Pille in der Navigation ist bernstein mit dunklem Text.
3. Filme und Serien zeigen die Windows-Cover, besonders die Serien-Kacheln.
4. Bereits indexierte, unveränderte Dateien behalten ihr bisheriges Cover, bis sie neu gelesen werden.
5. Der Scan läuft bis zum Ende durch und bleibt nicht hängen.
6. Verlauf und „Meine Liste“ sind noch vorhanden.
7. Ob FaTvDiag01 noch installiert ist.
