# M1 - Repräsentative Testdateien (nur lesender Zugriff)

Erstellt von Pinnacle Automation am 13.12.2026 aus einem lesenden Scan beider USB-Laufwerke (MP4-Header/Container-Boxen, keine Änderung, kein ffprobe, nichts installiert). Die Laufwerksbuchstaben gelten am Windows-PC; am Fernseher heißen die Laufwerke anders (tizen.filesystem, Labels removable_*). Auswahl nach Codec-Abdeckung, Größe, Sonderzeichen und Fehlerfällen.

## Laufwerke

| Laufwerk | Name | Inhalt | mp4-Dateien | Summe | größte Datei |
|---|---|---|---|---|---|
| J: | Filme | Filme, Dokus, Hörbücher/Musik (1846 mp3, 21 m4a, 3 ogg), 3 avi | 617 | 478,7 GB | 7,19 GB |
| H: | SerienSSD | Serien (Ordner A-Z, dann Serie, Staffel) | 2900 | 1243,1 GB | 3,27 GB |

## Codec-Verteilung (alle mp4)

| Merkmal | J: Filme (617) | H: SerienSSD (2900) |
|---|---|---|
| Video H.264 (avc1) | 598 | 2807 |
| Video HEVC (hev1) | 14 | 93 |
| Video AV1 (av01) | 1 | 0 |
| Video MPEG-4 Part 2 (mp4v) | 3 | 0 |
| Audio AAC (mp4a) | 616 | 2899 |
| Audio AC-3 | 0 | 1 |
| Stereo / Mono | 597 / 19 | 2899 / 0 |
| moov-Atom am Ende der Datei | 515 | 2726 |
| häufige Auflösungen | 1280x720 (161), 1920x1080 (100), 1280x528 (44) | 1280x720 (1475), 1920x1080 (900), 1280x640 (157) |
| ohne lesbaren moov (defekt/unvollständig) | 1 | 0 |

Weitere Dateien auf J: (nicht mp4): 3 avi (je 702 MB), 1846 mp3 (13,2 GB), 21 m4a, 3 ogg, 2 zip (3,5 GB), nfo/pdf/jpeg. Auf H: nur mp4.

## Testdateien

| ID | Zweck | Pfad (PC) | Größe | Video | Auflösung | Audio |
|---|---|---|---|---|---|---|
| T01 | Serie H264 1080p Standard (moov am Ende) | H:\V\V Wars\V Wars - Flg. 3 Weil ich beim Tod nicht halten konnt.mp4 | 300 MB | avc1 | 1920x1080 | mp4a |
| T02 | Serie H264 720p Standard (moov am Ende) | H:\A\Absentia\Absentia S1\Absentia S01E01 Emily.mp4 | 510 MB | avc1 | 1280x720 | mp4a |
| T03 | Serie H264 mit moov am Anfang (schneller Start) | H:\A\Arcadia\Arcadia S01E01 GERMAN WEB 720p AVC x264-iND.mp4 | 488 MB | avc1 | 1280x720 | mp4a |
| T04 | Serie HEVC (hev1) 1080p oder 720p | H:\O\OA\Staffel 1\The OA (1 x 1) - Kapitel 1_ Rückkehr.mp4 | 467 MB | hev1 | 1280x720 | mp4a |
| T05 | Serie AC-3-Audio (Dolby Digital) | H:\F\FUBAR\S2\FUBAR - FUBAR - Flg. 1 Vollstes Haus.mp4 | 1798 MB | avc1 | 1920x1080 | ac-3 |
| T06 | Serie niedrige Aufloesung 672x368 | H:\T\The Tribe\S1\TH967D~1.MP4 | 159 MB | avc1 | 672x368 | mp4a |
| T07 | Serie 1024x576 / 4:3-nah ungerade Aufloesung | H:\H\Homeland\Homeland S1\Homeland  S1 F1 Der Verdacht.mp4 | 435 MB | avc1 | 1024x576 | mp4a |
| T08 | Serie sehr gross (groesste Serien-Datei) | H:\R\Resident Alien\Resident Alien S1\Resident Alien-1-9.mp4 | 3350 MB | avc1 | 1920x1080 | mp4a |
| T09 | Serie winzige Datei (moeglicherweise defekt/Platzhalter) | H:\H\Haus des Geldes\Teil 5\Haus des Geldes (5 x 1) - Haus des Geldes - Teil 5_ Flg. 1 Das Ende des Weges.mp4 | 0 MB | avc1 | 1280x720 | mp4a |
| T10 | Sonderzeichen: Aufzaehlungspunkt/Umlaute im Namen | H:\T\The Lost Symbol\Dan Brown's The Lost Symbol S1 F1 Staffel 1 • Wie oben, so unten.mp4 | 436 MB | avc1 | 960x540 | mp4a |
| T11 | Sonderzeichen: Komma, Umlaut, Doppel-Leerzeichen, Ausrufezeichen | H:\C\Continuum\Staffel 1\Continuum Staffel 1, F. 9  Revolution!(1x9.mp4 | 340 MB | avc1 | 1280x720 | mp4a |
| T12 | Sonderzeichen: Klammern und Bindestrich (Teil 5) | H:\H\Haus des Geldes\Teil 5\Haus des Geldes (5 x 1) - Haus des Geldes - Teil 5_ Flg. 1 Das Ende des Weges_2.mp4 | 368 MB | avc1 | 1280x720 | mp4a |
| T13 | Film H264 1080p Standard (moov am Ende) | J:\Action\Blood Red Sky.mp4 | 1040 MB | avc1 | 1920x1080 | mp4a |
| T14 | Film H264 720p | J:\spiri\QIE-Der Schlüssel zum Bewusstsein.mp4 | 929 MB | avc1 | 1280x720 | mp4a |
| T15 | Film H264 Breitbild 1920x800 (Scope) | J:\Abenteuer\The First King_ Romulus & Remus.mp4 | 1911 MB | avc1 | 1920x800 | mp4a |
| T16 | Film H264 480x360 (4:3, niedrige Aufloesung) | J:\Doku\Zeit für Veränderung.mp4 | 307 MB | avc1 | 480x360 | mp4a |
| T17 | Film HEVC (hev1) | J:\Phantasie\Stay Alive – Überleben um jeden Preis.mp4 | 1572 MB | hev1 | 1920x800 | mp4a |
| T18 | Film AV1 (av01) - vermutlich nicht abspielbar | J:\Alte Filme\Heinz Erhardt\Der letzte Fußgänger.mp4 | 787 MB | av01 | 1440x1080 | mp4a |
| T19 | Film MPEG-4 Part 2 (mp4v) | J:\spiri\Bruno\Bruno Würtenberger.mp4 | 1370 MB | mp4v | 640x480 | mp4a |
| T20 | Film Mono-Ton (1 Kanal) | J:\Drama\Dreizehn.mp4 | 462 MB | avc1 | 640x336 | mp4a |
| T21 | Film brand mp42 | J:\Doku\Der GEIST und die Aura sind mächtig.mp4 | 1522 MB | avc1 | 1280x720 | mp4a |
| T22 | Film groesste Datei (>4 GB, Seek weit hinten) | J:\SciFi\In Time Deine Zeit laeuft ab.mp4 | 7362 MB | avc1 | 1280x544 | mp4a |
| T23 | Film zweitgroesste (1080p, >6 GB) | J:\Phantasie\The School for Good and Evil.mp4 | 6525 MB | avc1 | 1920x1080 | mp4a |
| T24 | Film ohne lesbaren moov (Fehlerverhalten) | J:\Phantasie\book of eli.mp4.mp4 | 420 MB | - | x | - |
| T25 | Kurzes Video 5 MB (Seek/Ende) | J:\spiri\Musik\Snatam Kaur - Long Time Sun (480p_30fps_H264-128kbit_AAC).mp4 | 5 MB | avc1 | 640x480 | mp4a |
| T26 | AVI (altes Format) | J:\Phantasie\Vulkan.Teil1+2\vulkan 01.avi | 702 MB | avi (nicht untersucht) | - | - |
| T27 | Audio MP3 | J:\Hoerbuecher\Alexandra Reinwarth - Ommh Arsch vorbei geht auch ein Weg\Alexandra Reinwarth - Ommh Arsch vorbei geht auch ein Weg - 01.mp3 | 2,5 MB | - | - | mp3 |
| T28 | Audio M4A | J:\spiri\Bruno\Eckhart Tolle\Das Tor der Stille_ Meditation mit Eckhart Tolle\Das Tor der Stille  Meditation mit Eckhart Tolle .m4a | 27,3 MB | - | - | m4a |
| T29 | Audio OGG (Opus) | J:\spiri\Musik\Neuer Ordner\Ajeet Kaur - Ong Namo (152kbit_Opus).ogg | 9,3 MB | - | - | ogg/opus |

Hinweise: T05 meldet im Scan 25187 Kanäle - das ist ein Artefakt des einfachen Scanners bei AC-3, kein echter Wert. T09 (0,5 MB) ist vermutlich ein defektes/abgebrochenes Duplikat; T24 hat keinen lesbaren moov-Atom und dient dem Fehlerverhalten. T18 (AV1) und T19 (MPEG-4 Part 2) sind auf dem Fernseher (2020, Tizen 5.5) voraussichtlich nicht oder nur teilweise abspielbar - das Ergebnis zählt trotzdem als Befund. T26-T29 sind Randfälle (nur Abspielbarkeit prüfen).

Die vollständige Dateiliste (über 3500 Pfade) liegt bewusst außerhalb von Git in einer privaten Arbeitsdatei auf dem PC.

## Zuordnung zu den Platzhaltern im Prüfkatalog (docs/fachlich/m1-pruefkatalog.md)

| Katalog-ID | Testdatei | Bemerkung |
|---|---|---|
| F01 | T13 (Film H.264 1080p, ca. 1 GB) | Pflichtfall Film |
| S01 | T01 (Serie H.264 1080p, ca. 300 MB) | Pflichtfall Folge |
| F02 | T22 (7,2 GB, größte Datei, moov am Ende) | große Datei, Spulen weit hinten |
| S02 | T10 (Aufzählungspunkt im Namen) | Sonderzeichen |
| weitere | T04 / T17 (HEVC), T05 (AC-3), T03 / T14 (moov am Anfang), T18 / T19 (voraussichtlich nicht abspielbar), T24 (defekt) | Codec- und Fehlerabdeckung |
