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
