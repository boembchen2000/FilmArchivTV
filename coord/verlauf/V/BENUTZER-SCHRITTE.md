# Bündelung aller persönlichen Schritte des Benutzers (V / M1)

Stand: 13.12.2026, Pinnacle Automation. Ziel: so wenig Sitzungen wie möglich, alles andere erledigen die Agenten selbstständig. Nichts davon wurde bisher ausgeführt; es wurde nichts heruntergeladen, installiert oder am Fernseher verändert.

## Ergebnis in Kürze

- **Schritt 0 – Freigaben im Chat (ca. 3 Minuten, ohne Anwesenheit am TV):** Der Benutzer gibt die unten aufgeführten Installationen ausdrücklich frei (oder streicht einzelne).
- **Sitzung TV-1 (ca. 10 Minuten, am Fernseher):** Entwicklermodus einschalten, Daten ablesen.
- **Sitzung PC (ca. 15 Minuten aktive Zeit, danach läuft alles automatisch):** Samsung-Konto anmelden und Zertifikatskennwort selbst eingeben; die Installationen laufen im Hintergrund.
- **Sitzung TV-2 (ca. 30–40 Minuten, am Fernseher, Prüfkatalog M1):** USB-Platten stecken lassen, App starten, Bedienung und Beobachtungen; später PC ausschalten für den Offline-Test.

Reihenfolge: Schritt 0 → TV-1 → PC-Sitzung → (Agenten bauen und installieren die Diagnose-App) → TV-2. TV-1 und PC-Sitzung können direkt nacheinander am selben Abend stattfinden; der TV-Neustart in TV-1 läuft, während der PC-Teil beginnt.

## Schritt 0 – Freigaben, die der Benutzer im Chat erteilen muss

Alle Größen stammen aus den offiziellen Paketlisten und Verzeichnissen (abgerufen am 13.12.2026). Installiert wird nach Freigabe durch Pinnacle Automation auf dem Windows-PC, in einem eigenen Ordner (z. B. `C:\tizen-studio` bzw. `C:\Users\boemb\tools\node`), nicht in das Windows-FilmArchiv.

| Nr. | Paket | Quelle (offiziell) | Version | Download | Platz nach Installation | Zweck |
|---|---|---|---|---|---|---|
| I-1 | Tizen Studio mit IDE (Windows 64 Bit, Web-Installer, enthält Certificate Manager und eigenes Java) | https://download.tizen.org/sdk/Installer/tizen-studio_6.1/web-ide_Tizen_Studio_6.1_windows-64.exe (Download-Seite: https://developer.tizen.org/development/tizen-studio/download) | 6.1 (Mai 2025) | 660.423.048 Byte (ca. 630 MiB); der Installer lädt danach weitere Pakete nach | ca. 2 bis 3 GB (Schätzung, nicht gemessen) | Bauen, Signieren, Installieren der App auf dem TV; Zertifikatserstellung |
| I-1a | Alternative zu I-1 nur für die Kommandozeile (Web-CLI) | https://download.tizen.org/sdk/Installer/tizen-studio_6.1/web-cli_Tizen_Studio_6.1_windows-64.exe | 6.1 | 295.377.744 Byte (ca. 282 MiB); Paketliste Web-CLI inkl. eingebettetem Java: ca. 290 MB Download, ca. 411 MB entpackt | ca. 0,5 bis 1 GB | wie I-1, aber ohne grafische Oberfläche. Die Samsung-Zertifikatserstellung läuft laut offizieller Anleitung über den grafischen Certificate Manager (Tools > Certificate Manager); ob sie mit der CLI-Variante allein möglich ist, ist ungeprüft. Empfehlung: I-1. |
| I-2 | Samsung TV Extensions (nur Teil „Web app. development“, ohne Emulator) | Package Manager von Tizen Studio, Reiter „Extension SDK“ (Repository https://download.tizen.org/sdk/extensions/tv_extensions/); Offline-Abbild: https://developer.samsung.com/smarttv/develop/tools/tv-extension/archive.html | 10.0.0 (26.02.2026); Teilpakete websimulator 10.0.6 und eplugin 10.0.1 | ca. 0,22 GB (Gesamtabbild mit Emulator 1,1 GB, nicht nötig) | ca. 0,57 GB | TV-Profil, Web-App-Werkzeuge. Hinweis: Version 10.0 ist die aktuelle Erweiterung; die Zielplattform des Q95T (2020, vermutlich Tizen 5.5) wird über `required_version` in der config.xml festgelegt. Ob das mit Erweiterung 10.0 sauber baut, zeigt erst der erste Build. |
| I-3 | Samsung Certificate Extension | Package Manager, Reiter „Extension SDK“, oder https://download.tizen.org/sdk/extensions/tizen-certificate-extension_2.0.75.zip | 2.0.75 (03.11.2025); Pflicht: mindestens 2.0.73 | 44.139.317 Byte (ca. 42 MiB) | ca. 0,1 GB (Schätzung) | Samsung-Zertifikate erstellen (ältere Versionen können seit September 2025 keine mehr erstellen) |
| I-4 | Node.js LTS, portable ZIP (nur zum Ausführen der Simulationstests; ändert das System nicht) | https://nodejs.org/dist/v26.15.0/node-v26.15.0-win-x64.zip | v26.15.0 (07.12.2026) | 41.178.511 Byte (ca. 39 MiB) | ca. 0,15 GB (Schätzung) | Auf dem PC ist kein JavaScript-Interpreter vorhanden (Edge headless führt Skripte hier nicht aus, Windows Script Host kann nur ES3). Ohne Node.js bleiben die Simulationstests „nicht ausgeführt“. |

Gesamt für I-1 + I-2 + I-3 + I-4: Download ca. 1 GB, Platz ca. 3 bis 4 GB. Nicht benötigt und nicht vorgeschlagen: Emulator, VS-Code-Erweiterung `tizensdk.tizentv` (Alternative, falls I-1 abgelehnt wird).

Zusätzlich braucht der Benutzer eine **Entscheidung zu einem App-Recht:** Laut Samsung-Dokumentation verlangt der Zugriff auf externe Speicher (USB) neben `filesystem.read` das Recht `externalstorage`, das als Vollzugriff auf externe Speicher beschrieben ist; ein reines Leserecht ist nicht ausgewiesen (siehe `docs/fachlich/m1-privilegien.md`). Der Code würde USB trotzdem nur mit Modus `r` öffnen, und PA prüft das Paket vor der Installation. Das Restrisiko bleibt, dass die Plattform das nicht technisch erzwingt. Bitte entscheiden: (a) M1 mit diesem Recht durchführen, oder (b) M1 ohne USB-Test abbrechen.

## Sitzung TV-1 – Fernseher (ca. 10 Minuten)

Voraussetzung: Fernseher und PC im selben Netz; PC-Adresse aktuell 192.168.3.52 (DHCP; falls sie sich ändert, sagt PA es vorher an).

1. Smart-Hub-Startseite > **Apps** öffnen (ca. 1 Min).
2. Auf der Fernbedienung die Zahlen **1 2 3 4 5** eingeben (Tastenfeld per Ziffern-Taste / Bildschirmtastatur). Es erscheint „Entwicklermodus“ (Developer mode) (ca. 1 Min).
3. Entwicklermodus auf **Ein** stellen; als **Host-PC-IP 192.168.3.52** eintragen, bestätigen (ca. 1 Min).
4. Fernseher **neu starten** (ausschalten und wieder einschalten, das Netzkabel nicht ziehen) (ca. 2 Min).
5. **Firmware/Softwareversion ablesen:** Einstellungen > Support > Über diesen Fernseher; Zeile „Softwareversion“ und Modellcode notieren (ca. 1 Min).
6. **Geräte-ID (DUID) ablesen:** Menü > Support > Samsung kontaktieren > **Eindeutige Geräte-ID** (englisch: Unique Device ID); die Zeichenfolge exakt abschreiben oder fotografieren und im Chat senden (ca. 2 Min). Die DUID wird für das Zertifikat gebraucht.
7. Prüfen, dass beide USB-Platten an der One Connect Box angeschlossen sind und bleiben (nichts formatieren oder reparieren lassen, falls der TV es anbietet: abbrechen).

Ergebnis, das ich brauche: Softwareversion, DUID, Bestätigung „Entwicklermodus an, Host-IP 192.168.3.52, neu gestartet“.

## Sitzung PC (ca. 15 Minuten aktive Zeit)

Voraussetzung: Schritt 0 erteilt, TV-1 erledigt. PA lädt und installiert I-1 bis I-4 selbstständig (Dauer je nach Leitung 10 bis 30 Minuten; Fortschrittsfenster mit MB/s), danach braucht PA den Benutzer nur für die Teile, die ein Mensch eingeben muss:

1. Falls noch kein Konto: **Samsung-Entwicklerkonto** anlegen bzw. anmelden (https://developer.samsung.com), E-Mail-Bestätigung (ca. 5 Min). Das Passwort gibt nur der Benutzer ein.
2. Im Certificate Manager (PA öffnet ihn): **Samsung-Konto-Anmeldung** im Fenster selbst ausführen (ca. 2 Min).
3. **Zertifikatskennwort** festlegen und eintragen (Autorenzertifikat und Distributor-Zertifikat mit der DUID aus TV-1); Sicherungsordner bestätigen. PA kennt das Kennwort nicht und speichert es nicht (ca. 5 Min).
4. Der Benutzer bestätigt, wenn der Fernseher beim Installieren eine Meldung zeigt (nur falls sie erscheint).

Danach baut, signiert und installiert PA die Diagnose-App auf dem TV (nach Fertigstellung durch Codex), ohne weiteren Eingriff.

## Sitzung TV-2 – Prüfung am Fernseher (ca. 30–40 Minuten)

Nach Übergabe durch PA; die genaue Anleitung steht in `docs/fachlich/m1-pruefkatalog.md` (Abschnitt „Kurzanleitung für den Benutzer“). Kurzfassung:

1. **Start und Platten (ca. 8 Min):** beide Platten angeschlossen, App „FilmArchiv TV – Systemtest“ starten, beide Platten erkennen lassen, Ordner und Dateien durchsehen.
2. **Film und Folge abspielen (ca. 10 Min):** die von PA markierten Testdateien (siehe M1-TESTDATEIEN.md) abspielen; Pause, Fortsetzen, Springen, Spulen ausprobieren. Beobachtungen (Bild, Ton, Ruckeln) in einem Satz je Datei an PA melden.
3. **Prüfwert und App-Neustart (ca. 5 Min).**
4. **Test ohne PC (ca. 10 Min):** Windows-PC ausschalten, App frisch öffnen, Film und Folge abspielen, TV kurz in Standby, danach Neustart. Das kann auch an einem anderen Abend geschehen, wenn der PC sowieso aus ist.
5. Optional, nur auf Wunsch: Platte sicher auswerfen und wieder anstecken (TV-15). Entwicklermodus wieder ausschalten (TV-17) nur nach eigener ausdrücklicher Zustimmung und zuletzt.

## Nicht nötig für den Benutzer

- Keine Installation durch den Benutzer selbst, wenn Schritt 0 erteilt ist.
- Keine Eingabe von Passwörtern gegenüber den Agenten; Konto und Zertifikatskennwort tippt der Benutzer selbst.
- Kein Zugriff auf das Windows-FilmArchiv, keine Änderung an den USB-Dateien.

## Offene Punkte / Risiken

- Die tatsächliche Tizen-Version des Q95T (2020) ist Annahme (5.5) und wird in TV-1 bestätigt.
- AV1- (T18) und MPEG-4-Part-2-Dateien (T19) sind auf diesem Fernseher voraussichtlich nicht oder nur teilweise abspielbar; das wäre ein Befund, kein Fehler.
- Die DHCP-Adresse des PCs (192.168.3.52) kann sich ändern; eine feste Adresse im Router wäre robuster (nur Empfehlung, keine Änderung ohne Auftrag).
