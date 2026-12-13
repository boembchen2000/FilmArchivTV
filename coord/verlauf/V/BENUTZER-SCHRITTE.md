# Bündelung aller persönlichen Schritte des Benutzers (V / M1)

Stand: 13.12.2026, ca. 18:55 (Europe/Berlin), Pinnacle Automation.

## Erledigt

- **Schritt 0 – Freigaben (erledigt, Fragekarte t137s625 und Chat t138u):** Installationen I-1 bis I-4, Privileg `externalstorage`, Entwicklung der Diagnose-App. PA hat installiert:
  - Node.js v26.15.0 portabel: `C:\Users\boemb\Tools\node-v26.15.0` (SHA256 geprüft, keine PATH-Änderung).
  - Tizen Studio 6.1 (Web-IDE-Installer, still installiert): `C:\tizen-studio`, Daten `C:\tizen-studio-data`; danach durch den Package Manager auf den aktuellen Paketstand gebracht (Tizen CLI 2.5.25, sdb 4.2.36, Certificate Manager vorhanden).
  - Samsung TV Extensions 10.0 nur Web-App-Teil (TV-SAMSUNG-Public-WebAppDevelopment, kein Emulator) und Samsung Certificate Extension 2.0.75 (cert-add-on).
- Diagnose-App fertig programmiert (V-002, V-003), 28 Simulationstests bestanden, unabhängige Quellcodeprüfung bestanden (`coord/verlauf/V/QUELLCODE-PRUEFUNG.md`).

## Noch offen – drei Sitzungen

Reihenfolge: **TV-1 → PC → TV-2.** TV-1 und PC können direkt nacheinander am selben Abend stattfinden (zusammen ca. 25 Minuten).

### Sitzung TV-1 – am Fernseher (ca. 10 Minuten)

1. Smart-Hub-Startseite öffnen, zu **Apps** gehen (ca. 1 Min).
2. Im Apps-Bereich auf der Fernbedienung nacheinander **1 2 3 4 5** eingeben (bei der Smart Remote über die Zifferntaste/Bildschirm-Zahlenfeld). Das Fenster „Developer Mode“ erscheint (ca. 1 Min).
3. Developer Mode auf **On** stellen, als Host-PC-IP **192.168.3.52** eintragen, **OK** (ca. 1 Min).
4. Fernseher mit der Fernbedienung **aus- und wieder einschalten** (Netzstecker nicht ziehen). Nach dem Neustart steht in Apps oben „Developer Mode“ (ca. 2 Min).
5. **Softwareversion ablesen:** Einstellungen → Support → Über diesen Fernseher → Zeile „Softwareversion“; Modellcode mit notieren (ca. 1 Min).
6. **Geräte-ID (DUID) ablesen:** Einstellungen → Support → Samsung kontaktieren (bzw. „Über diesen Fernseher“) → **Eindeutige Geräte-ID / Unique Device ID**. Zeichenfolge exakt abschreiben oder fotografieren und im Chat senden (ca. 2 Min).
7. Beide USB-Platten an der One Connect Box angeschlossen lassen. Falls der TV Formatieren/Reparieren anbietet: **abbrechen** (ca. 1 Min).

Bitte an PA melden: Softwareversion, DUID, „Developer Mode an, Host-IP 192.168.3.52, neu gestartet“.

### Sitzung PC – Konto und Zertifikat (ca. 15 Minuten, nur Eingaben durch den Benutzer)

Voraussetzung: DUID aus TV-1. PA öffnet den Certificate Manager (`C:\tizen-studio\tools\certificate-manager\certificate-manager.exe`) und sagt jeden Klick an.
1. Falls noch kein Konto: auf https://developer.samsung.com ein **Samsung-Konto** anlegen bzw. anmelden, E-Mail bestätigen (ca. 5 Min). Das Passwort gibt nur der Benutzer ein.
2. Im Certificate Manager: **+** → **Samsung** → **TV** → Profilname „FilmArchivTV“ → „Create a new author certificate“ → Name eintragen und ein **Zertifikatskennwort** selbst festlegen (ca. 3 Min). PA kennt es nicht und speichert es nicht; bitte sicher notieren.
3. **Mit dem Samsung-Konto anmelden**, wenn das Anmeldefenster erscheint (ca. 2 Min).
4. Distributor-Zertifikat: „Create a new distributor certificate“, Privilegstufe **Public**, die **DUID** aus TV-1 eintragen → Finish (ca. 3 Min). Sicherungsordner bestätigen.
5. Danach übernimmt PA: Paket bauen und signieren, Inhalt erneut prüfen (Grep-Prüfung am .wgt), per sdb auf den TV installieren. Kein weiterer Eingriff nötig.

### Sitzung TV-2 – Prüfung am Fernseher (ca. 30–40 Minuten)

Genaue Anleitung: `docs/fachlich/m1-pruefkatalog.md`, Abschnitt „Kurzanleitung für den Benutzer“. Kurzfassung:
1. **Start und Platten (ca. 8 Min):** App „FilmArchiv TV – Systemtest“ in Apps öffnen. Menü „System“ ansehen, dann „Platten“: beide Platten müssen erscheinen. Im „Browser“ je Platte einen Ordner öffnen, mit Zurück eine Ebene hoch. „Scan“ starten, einmal abbrechen, erneut starten und zu Ende laufen lassen.
2. **Film und Folge (ca. 10 Min):** Menü „Testdateien“ → T13 (Film) und T01 (Folge) abspielen, dann nach Wunsch weitere (HEVC T04/T17, AC-3 T05, große Datei T22). Im Player: OK = Pause/Weiter, ← −10 s, → +30 s, ↑ Vorlauf, ↓ Rücklauf, Zurück/Stopp = Ende. Je Datei kurz melden: Bild ok? Ton ok und synchron? Ruckeln? Fehlermeldung? (T06 bitte über den Browser wählen, der Listeneintrag hat einen Windows-Kurznamen.)
3. **Prüfwert (ca. 5 Min):** Menü „Prüfwert“ → speichern, Wert notieren; App ganz beenden und neu öffnen → derselbe Wert muss angezeigt werden.
4. **Ohne PC (ca. 10 Min, auch an einem anderen Abend möglich):** Windows-PC ganz ausschalten. App öffnen, T13 und T01 abspielen. TV kurz in Standby und wieder an, erneut prüfen. Dann TV neu starten (Ein-Taste gedrückt halten bis zum Samsung-Logo), App öffnen, Prüfwert und Wiedergabe erneut prüfen.
5. Optional nur auf Wunsch: Platte sicher auswerfen und wieder anstecken (TV-15). Developer Mode wieder ausschalten (TV-17) nur nach ausdrücklicher Zustimmung und ganz am Ende.

## Nicht nötig für den Benutzer

- Keine Installationen, keine Passwörter an Agenten, keine Änderungen an USB-Dateien oder am Windows-FilmArchiv.

## Offene Punkte / Risiken

- Tizen-Version des Q95T (vermutlich 5.5) wird in TV-1 bestätigt.
- `tizen build-web` meldet nach dem Paket-Update einen Java-Klassenfehler (ClassNotFoundException WebConstant); für das Paket wird `tizen package` direkt aus dem Quellordner verwendet – wird nach der Zertifikatssitzung geprüft.
- AV1 (T18) und MPEG-4 Part 2 (T19) voraussichtlich nicht abspielbar (Befund, kein Fehler).
- Die DHCP-Adresse 192.168.3.52 des PCs kann sich ändern; dann Host-IP am TV anpassen (PA sagt es an).

## Aktualisierung 13.12.2026, ca. 19:25: TV-1 und PC erledigt – jetzt TV-2

Stand: Developer Mode an, sdb verbunden (192.168.3.9, Tizen 5.5, Q95T), Zertifikatsprofil „FilmArchivTV“ aktiv (bis 13.12.2027), Diagnose-App **installiert und einmal gestartet** (App-ID `FaTvDiag01.Diagnose`). Die Schritte „TV-1“ und „PC“ oben sind damit erledigt.

### TV-2 jetzt (ca. 30–40 Minuten, am Fernseher)

**0. USB-Platten anschließen (ca. 2 Min):** Beide USB-Festplatten (Filme J: und SerienSSD H:) **gleichzeitig** an die One Connect Box bzw. den TV anstecken und eingesteckt lassen. Fragt der TV nach **Formatieren, Reparieren, Überprüfen oder Initialisieren**: immer **Abbrechen/Nein** (nichts bestätigen). Auf Pop-ups wie „USB-Gerät erkannt“ nur schließen.
1. **App starten:** Apps → „FilmArchiv TV – Systemtest“ (liegt weit hinten oder unter „Zuletzt“; läuft bereits, falls PA sie gestartet hat – dann mit Zurück beenden und neu öffnen).
2. **System** öffnen, **Platten** öffnen: beide Platten müssen erscheinen. Melden: Namen und ob „mehrdeutig“ dabeisteht. **Wenn der TV eine Meldung zu Rechten/Speicherzugriff zeigt, bitte genau abschreiben.**
3. **Browser:** je Platte einen Ordner öffnen, mit Zurück eine Ebene hoch. **Scan:** starten, einmal abbrechen, neu starten und zu Ende laufen lassen; angezeigte Zeiten und Zähler notieren oder fotografieren.
4. **Testdateien:** T13 (Film) und T01 (Folge) abspielen; dann nach Wunsch T04, T17 (HEVC), T05 (AC-3), T22 (7 GB, in der Mitte und hinten springen). Im Player: OK Pause/Weiter, ← −10 s, → +30 s, ↑ Vorlauf, ↓ Rücklauf, Zurück beendet. Je Datei kurz melden: Bild, Ton, Synchronität, Ruckeln, Fehlertext. T06 über den **Browser** wählen (Kurzname in der Liste).
5. **Prüfwert:** speichern, App ganz beenden, neu öffnen – derselbe Wert muss stehen.
6. **Ohne PC (ca. 10 Min, auch später):** Windows-PC ausschalten, App öffnen, T13 und T01 abspielen, TV kurz Standby, dann Neustart (Ein-Taste halten bis Samsung-Logo), Prüfwert und Wiedergabe erneut prüfen. Wichtig: Dazu muss der Debug-Modus nicht beendet werden; PA wertet nur aus, was Sie melden.
7. Optional nur auf Wunsch: Platte sicher auswerfen/wieder anstecken, Developer Mode am Ende wieder ausschalten (nur nach ausdrücklicher Zustimmung).
