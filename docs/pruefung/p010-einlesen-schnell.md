# P-010 – Einlesen beschleunigen ohne Fingerabdruck (13.12.2026, Europe/Berlin)

Auftrag des Nutzers (freigegeben): Schritt 1 (Diagnose „wiederverwendet“, audio übernehmen) und Schritt 2 (gezieltes Lesen großer moov-Boxen). Nur committet, **nicht installiert**.

## Änderungen
- **katalog.js** `wiederverwenden`: übernimmt jetzt auch `audio` (fehlte, die Tonspur wird für die Formatinfo gebraucht). Rückgabewert zählt nur vollständig gelesene Einträge (mit Videodaten); `fehler` wird bewusst nicht übernommen (erneuter Versuch).
- **einlesen.js**: Statuszeile ergänzt um `wiederverwendet X (gespeichert Y)` – X = aus dem Index übernommene Dateien mit Videodaten, Y = im bisherigen Index gespeicherte Dateien mit Videodaten (über alle Platten summiert). X ≪ Y bedeutet: Größe oder Änderungsdatum stimmen nicht mehr; Y = 0: kein brauchbarer Index geladen.
- **start.js**: Die Statuszeile bleibt nach dem Einlesen stehen, wenn sie „wiederverwendet“ enthält (sonst wäre sie bei einem vollständig wiederverwendeten Index sofort wieder leer).
- **mp4.js**: Hybrid-Leser. moov bis 512 KB (`VOLL_BIS`) wie bisher in einem Zugriff. Größeres moov: nur Boxköpfe lesen (Lesefenster 16 KB), gezielt mvhd, trak/tkhd, mdia/mdhd, hdlr, minf/stbl/stsd und udta/meta/ilst (covr vollständig) in ein schlankes Ersatz-moov kopieren, das derselbe Auswertecode wie bisher verarbeitet. Sprungtabellen (stts, stsz, stco, co64, ctts, stss …) werden übersprungen. Option `vollBis` (Tests/Vergleich).

## Vergleich alt gegen neu (echte Dateien, 855 MP4 auf G:, nur lesend)
- Ergebnis (video, audio, dauer, tags, cover inkl. Bytes) bei **855 von 855 Dateien identisch** (4 Dateien ohne moov: bei beiden „kein moov“).
- Gelesene Menge: **506,9 MB → 36,5 MB** (−93 %), Zugriffe 4123 → 4453 (4,8 → 5,2 je Datei).
- 166 Dateien haben moov > 512 KB: dort 476,5 MB → 6,1 MB, Zugriffe 782 → 1112.
- Keine Zeitmessung am TV (USB-Platten der App sind am PC nicht angesteckt); die Zeitersparnis am Gerät ist nicht gemessen.

## Tests
- tests/p010-einlesen-schnell.test.js (10 Tests) + tests/hilfen/mp4gross.js: Vergleich alt/neu über > 500 synthetische MP4 (moov vorn/hinten, Kopf normal/64-Bit/Größe 0, meta mit/ohne Versionsfeld, tkhd/mdhd/mvhd Version 0/1, Tabellen 0/5 KB/200 KB vor/nach stsd, Titelbild JPEG/PNG/300 KB/keins), fehlendes moov, abgeschnittene und beschädigte Dateien, Zähler für Zugriffe/Bytes, Schwelle, zweiter Lauf ohne MP4-Öffnen, audio bleibt erhalten, Abbruch nach 3 Dateien → nur der Rest, geänderte Datei → nur diese, fehlende Datei, keine Platte angesteckt (Index unverändert).
- Gesamt: 136 Tests, alle grün (vorher 126).

## Offen / Risiken
- Zeitgewinn am TV ungemessen; kleine Zugriffe auf der USB-Platte können dort teurer sein als hier (Lesefenster und Schwelle 512 KB mindern das).
- Ob `modified` auf Tizen für USB-Dateien stabil ist, ist weiter ungeprüft; die Statuszeile zeigt es jetzt (X gegen Y).
