# Projektstatus – FilmArchiv TV

**Stand: 13.12.2026, 16:40 Uhr (Europe/Berlin).** Phasen 1–6 abgeschlossen. Es gibt **noch keinen Anwendungscode** und **keine Änderung am Fernseher**.
Nächster Schritt: Phase 7 (Entwicklermodus gemeinsam mit dem Benutzer am TV aktivieren). Danach Freigabe für Phase 8 (Installation der Werkzeuge) einholen.

Legende: **[geprüft]** = auf diesem PC/TV tatsächlich festgestellt · **[recherchiert]** = Samsung-Dokumentation gelesen, nicht praktisch geprüft · **[Annahme]** = abgeleitet, ungeprüft.

## Abgeschlossen und geprüft

- Projektordner `C:\Users\boemb\Projekte\FilmArchivTV` mit eigenem lokalen Git-Repository (Branch `main`, kein Remote). [geprüft]
- Projektdokumentation und Originalauftrag (`docs/Projektauftrag.md`) angelegt. [geprüft]
- Inventur der Windows-Entwicklungsumgebung (lesend). [geprüft]
- Lesende Prüfung des Fernsehers und des Netzwerks. [geprüft]
- Recherche der offiziellen Samsung-Dokumentation (`docs/Recherche-Samsung.md`). [recherchiert]
- Lesende Analyse des aktuellen Windows-FilmArchiv als Referenz (`docs/Referenz-FilmArchiv-Serien.md`). [geprüft, nur gelesen]

## Fernseher (lesend geprüft am 13.12.2026)

- Ping 192.168.3.9: 3/3 Antworten, 0–1 ms. TCP **8001 offen**, **8002 offen**, 26101 geschlossen/keine Antwort (Port, über den die Entwicklerverbindung läuft – [Annahme] erst bei aktivem Entwicklermodus offen).
- `GET http://192.168.3.9:8001/api/v2/` → HTTP 200. Felder: `modelName=GQ65Q95TCTXZG`, `model=20_NIKEM_QTV`, `name=[TV] Samsung Q90 Series (65)`, `OS=Tizen`, `PowerState=on`,
  `networkType=wired`, `resolution=3840x2160`, `countryCode=DE`, `Language=de_DE`, `FrameTVSupport=false`, `TokenAuthSupport=true`, **`developerMode=0`**, **`developerIP=0.0.0.0`**,
  `firmwareVersion=Unknown` (die API nennt die Firmware nicht), API-Version `2.0.25`.
- **Entwicklermodus: aus.** Die Tizen-Version (5.5) ist **nicht** über die API bestätigt (Modellgruppe laut Auftrag) – [Annahme].
- Es wurde nichts am Fernseher geändert (nur GET und Verbindungstests; keine WebSocket-Fernsteuerung, kein Pairing).

## Windows-PC und Netz (lesend geprüft)

- Route zum TV (`Find-NetRoute`): Schnittstelle **Ethernet 2** (Realtek PCIe 5GbE), **IPv4 192.168.3.52**, Netz 192.168.3.0/24, Gateway 192.168.3.3 – gleiches Subnetz wie der TV, direkt erreichbar.
- Weitere Adapter: WLAN, WLAN 4, WLAN 2 (nicht vorhanden), Bluetooth-Netzwerk – alle getrennt (nur 169.254.x.x). **Keine** Hyper-V-, WSL-, VirtualBox-, TAP-/WireGuard-/Tailscale-Adapter gefunden.
- **IP für den TV-Entwicklermodus („Host PC IP“): 192.168.3.52.**
- Die Adresse wird per **DHCP** vergeben (Lease-Restlaufzeit ca. 9 Tage 21 Std.). Ändert sie sich, muss die IP im TV neu eingetragen werden. Eine feste Zuordnung (DHCP-Reservierung im Router) wäre sinnvoll – **nicht durchgeführt**, Entscheidung beim Benutzer.

## Entwicklungswerkzeuge (Inventur, lesend)

Vorhanden [geprüft]:
- Git 2.56.0.windows.2 (kein globales user.name/user.email gesetzt – im Projekt lokal gesetzt)
- Java: Eclipse Temurin JDK 21.0.12 (Standard, `JAVA_HOME` gesetzt), zusätzlich 17 und 11 installiert
- Python 3.14.8 (`py`-Launcher; der Befehl `python` ist nur der Microsoft-Store-Platzhalter)
- Visual Studio Code 1.150.0 mit u. a. Python, C/C++, PlatformIO IDE, Flutter/Dart, Jupyter, PowerShell, OpenAI Codex/ChatGPT, Edge DevTools. **Keine Tizen-Erweiterung** (`tizensdk.tizentv` fehlt).
- Android Studio 2026.2 (+ Android SDK), Visual Studio (+ Installer), PlatformIO (ESP32-Umgebung über VS Code). Arduino/ESP-IDF eigenständig: nicht gefunden. – Alles bleibt unverändert.

Fehlt [geprüft] (Name – Zweck):
- **Tizen Studio** (mit Package Manager) – offizielle Samsung-Entwicklungsumgebung, liefert `sdb`/`tizen`-CLI
- **Samsung TV Extensions** (Extension SDK) – TV-Plattform, Web-Inspector, Emulator/Simulator
- **Samsung Certificate Extension ≥ 2.0.73** – Zertifikatsprofil für TV erstellen
- **sdb** (Smart Development Bridge) und **tizen.bat** (Tizen-CLI: Paket bauen/signieren/installieren) – in keiner Installation und nicht im PATH gefunden
- Alternativ/ergänzend: **VS-Code-Erweiterung „Tizen TV“** (`tizensdk.tizentv`)
- **Samsung-Entwicklerkonto** (kostenlos, vom Benutzer anzulegen) – für das Zertifikat; **DUID** des TV
- Optional: Node.js/npm (nicht installiert; nur für Samsung Wits/Live-Reload nötig, sonst nicht erforderlich), Google Chrome für Web-Inspector (nicht geprüft)

Es wurde **nichts installiert**.

## Unterstützte Entwicklungsumgebung (Ergebnis der Recherche)

- **Offiziell dokumentiert:** Tizen Studio + Samsung TV Extensions + Samsung Certificate Extension **oder** VS Code mit Erweiterung „Tizen TV“. Beide führen über Entwicklermodus, Host-PC-IP und signiertes Paket zum TV. [recherchiert]
- Empfehlung für Phase 8 (nach Freigabe): Tizen Studio (CLI genügt, kein IDE-Zwang) + TV Extensions + Certificate Extension, Bedienung aus VS Code/Codex per `tizen`- und `sdb`-Kommandozeile. [Annahme: CLI-Weg funktioniert vollständig, im Test belegen]
- Ob Tizen Studio selbst von Samsung als „deprecated“ eingestuft ist, ist nur aus einem Drittartikel bekannt; Samsungs TV-Seiten beschreiben es noch als Weg. [Annahme]

## Referenz FilmArchiv (Windows)

Das Windows-FilmArchiv wurde heute umgebaut: **Serienarchiv** mit Serien-/Staffel-/Folgenmodell, eigenem Katalog (`SerienKatalog.json`) und TMDb-Anbindung; die Änderungen sind noch nicht committet.
Gemessen: 2900 Folgen der SerienSSD, 2804 zugeordnet, 96 nicht zugeordnet, 103 Serien, 264 Staffeln. Regeln und Datenmodell: `docs/Referenz-FilmArchiv-Serien.md` (Vorlage für die JavaScript-Portierung).
FilmArchiv wurde **nicht verändert**.

## Technische Einschränkungen und offene Fragen

1. USB-Zugriff für eine selbst signierte Entwickler-App und ob reines Lesen (`'r'`) möglich ist – **offen**, Samsungs Beispiele nutzen `filesystem.read` und `filesystem.write` sowie `'rw'`. [recherchiert, ungeprüft]
2. Privilegstufe (public/partner) von `filesystem.read` nicht belegt – **offen**.
3. AVPlay spielt laut Doku absolute lokale Pfade ab; Pfad von `removable_*` und Formatunterstützung – **offen**.
4. Dauer der Installation einer Entwickler-App (Zertifikatsablauf, Neustart, Entwicklermodus aus) – **nicht dokumentiert, offen**; keine Dauerhaftigkeit versprochen.
5. Geschwindigkeit des Einlesens von MP4-Tags/Covern aus ~3500 Dateien per JavaScript über USB – **Risiko**, im Systemtest messen; Katalog-Export aus Windows nur nach Freigabe als Option (AGENTS.md, Abschnitt 7).
6. TMDb-Zugang in einer reinen Client-App nicht schützbar (AGENTS.md, 7b).
7. Regex-Portierung: Unicode-\w/Lookbehind auf Tizen-5.5-Laufzeit prüfen.
8. TV-Speicher: 1738 Windows-Cover (PNG, 168 MB) sind zu groß; Strategie (kleine JPEG-Vorschauen, Speicherbedarf berechnen) mit dem Benutzer abstimmen (Auftrag Abschnitt 16).
9. Firmware-Stand des TV unbekannt (API liefert „Unknown“); Samsung verlangt für den Entwicklertest die aktuelle Firmware.

## Nächster Schritt

Phase 7 mit dem Benutzer: Entwicklermodus am TV einschalten, **Host PC IP = 192.168.3.52** eintragen, TV neu starten. Danach erneut `GET /api/v2/` prüfen (erwartet `developerMode=1`, `developerIP=192.168.3.52`).
Anschließend Freigabe für Phase 8 einholen (Tizen Studio + TV Extensions + Certificate Extension installieren, Samsung-Konto/Zertifikat gemeinsam einrichten).
