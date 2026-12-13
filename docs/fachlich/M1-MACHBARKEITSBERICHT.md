# M1 – Machbarkeitsbericht FilmArchiv TV

Stand 13.12.2026, ca. 20:20 Uhr (Europe/Berlin) · erstellt von Pinnacle Automation (PA) · Grundlage: Prüfkatalog `docs/fachlich/m1-pruefkatalog.md`, Testdateien `coord/verlauf/V/M1-TESTDATEIEN.md`, Hardwaretest TV-2 am 13.12.2026 mit dem Benutzer.

## 1. Ergebnis in Kürze

**Die Machbarkeit ist gegeben.** Eine selbst signierte Tizen-Web-App kann auf dem Samsung GQ65Q95TCTXZG (Q95T, 2020, Tizen 5.5) beide USB-Platten gleichzeitig rein lesend erkennen, durchsuchen und echte Filme und Serienfolgen über AVPlay abspielen, einschließlich Spulen, Pause und Fortsetzen. Es wurde kein Schreibrecht und kein Partnerprivileg benötigt. Gefunden wurden vier Punkte, die die Haupt-App lösen muss: Seitenverhältnis (verzerrtes Bild bei einem Breitbildfilm), Unterscheidung der Platten (die API liefert weder Name noch Größe), Medientasten (Zugriff verweigert ohne Tastenregistrierung) und Risiko-Formate (AV1, MPEG-4 Part 2, AC-3, AVI). Zwei Prüfungen sind noch offen (Abschnitt 5). Der Benutzer hat die Haupt-App am 13.12.2026 freigegeben. Nächster Schritt ist **M2, der Designentwurf**.

## 2. Testumgebung

| Punkt | Wert |
|---|---|
| Fernseher | Samsung GQ65Q95TCTXZG, Tizen 5.5, Panel 3840×2160, App-Auflösung 1920×1080, LAN 192.168.3.9 |
| Diagnose-App | `FaTvDiag01.Diagnose` „FilmArchiv TV – Systemtest“, signiert (Autor-/Distributor-Zertifikat „FilmArchivTV“, gültig bis 13.12.2027), installiert am 13.12.2026 um 19:16 Uhr |
| Verbindung | `sdb` über 192.168.3.9:26101 (Entwicklermodus, Host-PC 192.168.3.52), nur Starten und Beenden der App |
| Platten | „Filme“ (am PC J:, 617 MP4 laut Bestandsaufnahme, 478,7 GB) und „SerienSSD“ (am PC H:, 2900 MP4), beide über die One Connect Box |

## 3. Ergebnisse des Hardwaretests TV-2 (geprüft am Gerät)

| Prüfpunkt | Ergebnis | Bewertung |
|---|---|---|
| Anstecken beider Platten | Kein Formatierungs-Dialog. Beide gleichzeitig erkannt: `removable_sda2` (Filme, Genre-Ordner) und `removable_sdb2` (Serien) | bestanden |
| Plattenname/-größe | Die API liefert Name und Größe als „unbekannt“. Der TV selbst zeigt nur Adapternamen („USB to ATA/ATAPI…“, „Ugreen Storage De…“) | **Anforderung 7**: Platten über Geräte-ID bzw. Inhalt erkennen, nie über Label oder Einhängereihenfolge |
| Verzeichnis lesen | Funktioniert. Umlaute, `&` und Gedankenstriche werden korrekt angezeigt, Bytegrößen stimmen | bestanden |
| Wiedergabe | Film und Serienfolge laufen problemlos mit Bild und Ton. Spulen, Pause und Fortsetzen funktionieren | bestanden |
| Bildformat | Verzerrtes Bild bei `Abenteuer/Das Vermächtnis des geheimen Buches.mp4` (Details unten) | **Anforderung 1**: Seitenverhältnis korrigieren |
| Medientasten | `MediaRewind`/`MediaFastForward`: `SecurityError: Permission denied` | **Anforderung 8**: `tizen.tvinputdevice.registerKey()` mit Privileg `http://tizen.org/privilege/tv.inputdevice` |
| App selbst starten | Die App ist als „Meine App“ registriert und über Home › Apps (installierte Apps bzw. Ende der Home-Leiste) erreichbar | Pfad vom Benutzer **noch nicht bestätigt** |

### Bildformat des Testfalls (gelesen am PC mit ffprobe, nur lesend)

`Das Vermächtnis des geheimen Buches.mp4`: MP4, Video H.264 High 512×212, SAR 1:1, **DAR 128:53 (≈ 2,42:1)**, 25 fps progressiv, Audio AAC-LC, Dauer 7166,9 s (1:59:27). Zusätzlich steckt ein eingebettetes Titelbild (MJPEG 160×226, Hochformat) als **zweite Videospur** in der Datei. Der TV hat das sehr breite Bild offenbar auf volle 16:9-Höhe gezogen. Folgerung: Die App liest Breite, Höhe und SAR **nur aus der Hauptvideospur** (nie aus der Titelbildspur), passt das Bild seitenrichtig ein und lässt schwarze Balken stehen (hier 1920×795 mit je ca. 142 px oben und unten).

### Stichprobe Serienplatte (gelesen am PC, nur lesend)

- Zoo S2E2 „Blutregen“: H.264 Main 1280×720, kein SAR-Eintrag (also quadratische Bildpunkte, 16:9), ≈ 23,98 fps, AAC-LC Stereo, ca. 40 Min.
- Westworld, Absentia, American Gods: 720p H.264. Da Vinci's Demons: 1080p HEVC. StartUp: 720p HEVC. Orange Is the New Black: 720×404 (fast 16:9).
- Viele Folgen tragen ein MJPEG-Cover als zweite Videospur, teils in 4:3 (z. B. 1600×1200, 2048×1536). Das bestätigt die Regel „nur Hauptvideospur“.

### Gesamtinventar und Risiko-Formate

| Platte | Video | Audio | Sonstiges |
|---|---|---|---|
| Filme (617 MP4) | 598 H.264, **14 HEVC, 1 AV1, 3 MPEG-4 Part 2** | AAC (616) | 3 AVI, 1846 MP3, 21 M4A, 3 OGG, 1 MP4 ohne lesbaren moov-Atom |
| SerienSSD (2900 MP4) | 2807 H.264, **93 HEVC** | AAC, **1 × AC-3** | – |

Am TV geprüft sind H.264/AAC (Film und Folge). **Nicht geprüft** und für Tizen 5.5 unbestätigt: AV1, MPEG-4 Part 2, AC-3, AVI sowie HEVC aus der eigenen App. Die Haupt-App muss nicht abspielbare Dateien verständlich melden, ohne Absturz oder Fokusverlust.

## 4. Befunde zur Diagnose-App (nur dokumentiert, die App wird nicht mehr geändert)

- Das Prüfwert-Feld erzeugt bei jedem Druck nach rechts einen neuen Prüfwert und einen Protokolleintrag (6 Einträge 19:48:08–19:48:12 Uhr, zuletzt gültig: `M1-1797187692950`). Lehre für die Haupt-App: Werte nur auf ausdrückliche Bestätigung (OK) schreiben, nie beim Navigieren.
- Fokusstil (weiß mit hellgrauer Schrift) war kaum lesbar. Lehre: Fokus mit hohem Kontrast (z. B. weiße Fläche mit dunkler Schrift oder weißer Rahmen) und zusätzlich über Größe erkennbar.

## 5. Offen, nicht getestet

| Punkt | Stand |
|---|---|
| Prüfwert-Vergleich nach App-Neustart (lokaler Speicher) | **offen**: Wert gespeichert, Vergleich nach Neustart noch nicht abgelesen |
| Betrieb ohne PC, Standby, TV-Neustart | **offen**: noch nicht durchgeführt |
| Weitere Testdateien T13, T01, T04, T17, T05, T22 sowie Risiko-Formate | **offen** |
| Startpfad Home › Apps | vom Benutzer noch nicht bestätigt |
| Dauer der Entwickler-Installation, Folgen eines ausgeschalteten Entwicklermodus | **unbekannt** (Zertifikat gültig bis 13.12.2027) |

Diese Punkte blockieren den Designentwurf (M2) nicht. Sie werden bei der nächsten Sitzung des Benutzers am TV gebündelt nachgeholt und spätestens vor M5 (Wiedergabe und Verlauf) geklärt.

## 6. Verbindliche Anforderungen an die Haupt-App (Freigabe des Benutzers, 13.12.2026)

1. **Seitenverhältnis** aus der Hauptvideospur lesen (nie aus dem Titelbild), seitenrichtig einpassen mit schwarzen Balken, nie strecken oder stauchen. Testfall: „Das Vermächtnis des geheimen Buches“.
2. **Spulen wie der originale Samsung-Player**: Fortschrittsbalken mit wanderndem Positionspunkt, die Zeitanzeige bleibt sichtbar.
3. **Fortsetzungspunkt**: den zuletzt gesehenen Titel vorselektieren, **nicht automatisch starten**, der Benutzer bestätigt.
4. **Keine automatische Wiederaufnahme** nach dem Ausschalten des TV.
5. **Sortierung**: Serien alphabetisch, Filme **nicht** alphabetisch (nach Genre bzw. zuletzt hinzugefügt).
6. **Umlaute** und Sonderzeichen korrekt.
7. **Platten über Geräte-ID bzw. Inhalt** unterscheiden, nicht über Label oder Reihenfolge.
8. **Medientasten** abfangen (`tvinputdevice`).
9. **Netflix als Qualitätsreferenz** für Schärfe, Farbtreue und Bedienung.
10. **Streng read-only.** Löschen kommt erst später als eigene Phase mit Bestätigungsdialog.
11. **Serienplatte**: 2900 Folgen, 16:9, 720p/1080p, H.264/HEVC.

## 7. Kosten Diagnose-App und Budget Haupt-App

- Diagnose-App: V-002 26,73 + V-003 24,78 = **51,5 von 60 Credits**. Abgeschlossen, das Budget ist erledigt.
- Haupt-App: **neues Budget 60 Credits gesamt, höchstens 20 pro Unterauftrag** (Freigabe am 13.12.2026). Vor einer absehbaren Überschreitung wird der Benutzer gefragt.

## 8. Fazit und nächster Schritt

Machbarkeit gegeben, Haupt-App freigegeben. **Nächster Schritt: M2.** Realistische 16:9-Entwürfe liegen in `coord/verlauf/M2/` und warten auf die Designfreigabe des Benutzers. Erst danach wird programmiert (M3 ff.).
