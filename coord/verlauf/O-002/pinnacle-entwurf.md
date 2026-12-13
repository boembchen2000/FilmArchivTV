# O-002 – Planentwurf Pinnacle Automation (Teil 1: PC, Tizen, TV)

Stand: 13.12.2026. Nur Planung. Basis: AGENTS.md (Abschnitte 2, 3, 7, 9, 10), PROJECT_STATUS.md, TODO.md, docs/Projektauftrag.md, docs/Recherche-Samsung.md. Keine Installation, keine TV-Änderung, kein Code bis zur Freigabe des Benutzers.

## 1. Rolle von Pinnacle Automation (PA)

PC, Tizen Studio, Zertifikat, `sdb`, Paketierung, Installation auf dem TV, Hardwaretests am TV, Prüfberichte, Federführung `coord/`. Codex: App-Code (HTML/CSS/JavaScript), automatisierte Tests, Serienerkennung. Nie gleichzeitig dieselben Dateien.

## 2. Infrastruktur-Arbeitspakete (PA) mit Abhängigkeiten

| ID | Arbeitspaket | Hängt ab von | Benutzer nötig? |
|---|---|---|---|
| PA-1 | Entwicklermodus am TV: Smart Hub, Apps, App Settings, 12345, Developer mode On, **Host PC IP 192.168.3.52**, TV neu starten. Danach PA prüft `GET http://192.168.3.9:8001/api/v2/` auf `developerMode=1`, `developerIP=192.168.3.52` | – | **Ja, am TV** |
| PA-2 | Firmware des TV prüfen (Einstellungen, Support, Softwareaktualisierung) | – | Ja, am TV |
| PA-3 | DUID des TV ablesen (Support, Samsung kontaktieren, Eindeutige Geräte-ID) bzw. per sdb übernehmen | PA-1 | Ja (nur falls sdb sie nicht liefert) |
| PA-4 | **Freigabe zur Installation** von Tizen Studio (CLI genügt), Samsung TV Extensions, Samsung Certificate Extension ab 2.0.73, evtl. VS-Code-Erweiterung `tizensdk.tizentv`; vorher genaue Paketliste, Quelle, Größe nennen | Freigabe | **Ja, Freigabe** |
| PA-5 | Installation und Einrichtung der Werkzeuge aus offiziellen Quellen, Prüfung `sdb version`, `tizen version`; keine vorhandenen Umgebungen anfassen | PA-4 | nein |
| PA-6 | Samsung-Entwicklerkonto (kostenlos) und Zertifikatsprofil (Samsung, TV, mit DUID) erstellen; `author.p12` und Distributor-Zertifikat **außerhalb** von Git sichern (DPAPI/ACL, Sicherung beim Benutzer anbieten) | PA-5, PA-3 | **Ja**: Anmeldung am Samsung-Konto durch den Benutzer, Passwort nie an Agenten |
| PA-7 | `sdb connect 192.168.3.9`, Gerät sichtbar, Capability-Abfrage (Plattformversion, Auflösung, Speicher) | PA-1, PA-5 | nein |
| PA-8 | Build-/Paket-/Installationsskripte (`tizen build-web`, `tizen package`, `tizen install`, `tizen run`) als Wrapper in `tools/` (kein App-Code), Log nach außerhalb Git | PA-5, PA-6 | nein |
| PA-9 | Systemtest (von Codex entwickelt) paketieren, signieren, installieren, starten; Hardwaretests am TV (USB-Erkennung beider Platten, Verzeichnis, AVPlay, Speicher, Neustart, Standby, Dauerhaftigkeit); Ergebnisse in TEST_RESULTS.md, Simulation getrennt | PA-8 und Codex M1 | **Ja**: Sichtprüfung/Bedienung am TV, genau erklärte Schritte |
| PA-10 | Web-Inspector/Remote-Debug-Zugang für Fehlersuche, Screenshot-/Log-Beschaffung vom TV, soweit offiziell möglich | PA-7 | nein |
| PA-11 | Machbarkeitsbericht (Phase 14) aus den Hardwaretests | PA-9 | Freigabe Hauptapp |
| PA-12 | Fortlaufend: Installation jedes Meilensteins auf dem TV, Hardwaretests je Meilenstein, Messwerte (Startzeit, Scanzeit, Speicher) | M-Abnahmen | teils (Sichtprüfung) |
| PA-13 | Optional, nur mit Freigabe: einmaliger **lesender** Katalog-Export aus dem Windows-FilmArchiv als Beschleuniger (Windows-FilmArchiv wird nicht verändert) | Entscheidung | **Ja, Freigabe** |

Parallelität: PA-1/PA-2 (Benutzer am TV) laufen gleichzeitig mit Codex-Arbeit am Systemtest-Code und den Regel-Portierungen (reine PC-Tests, kein TV nötig). PA-4/PA-5/PA-6 blockieren nur Installation und Zertifikat, nicht die Codex-Arbeit.

## 3. Bekannte offene Punkte, die den Benutzer brauchen

1. **Entwicklermodus am TV einschalten** (Schritte siehe PA-1), IP 192.168.3.52; TV neu starten. PA führt Schritt für Schritt.
2. **Freigabe zur Installation** von Tizen Studio und der Extensions (PA-4).
3. **Samsung-Entwicklerkonto** anlegen bzw. anmelden (PA-6); Passwort nur der Benutzer.
4. DHCP-Reservierung für den PC im Router (damit 192.168.3.52 stabil bleibt) – Entscheidung des Benutzers, PA ändert nichts am Router.
5. Optionaler Katalog-Export aus Windows (PA-13), nur lesend.
6. TMDb-Zugang: Schutz in Client-App nicht möglich; Konzept zur Eingabe/Speicherung abstimmen (`tmdb-key.dpapi` wird von PA nicht gelesen).
7. Designentwurf (visuell) vor Umsetzung der UI zur Freigabe (Auftrag Abschnitt 17).
8. Speicherstrategie für Cover auf dem TV nach Berechnung zur Abstimmung (Auftrag Abschnitt 16).

## 4. Technische Risiken aus PA-Sicht (ungeprüft, im Systemtest zu klären)

- USB-Lesezugriff ohne Schreibprivileg und ohne Partnerzertifikat (`filesystem.read`, `resolve(…, 'r')`); falls nur mit Schreibrecht möglich, **vor weiteren Schritten dem Benutzer melden** (Auftrag Abschnitt 7).
- Dauerhaftigkeit der Entwickler-Installation (Zertifikatsablauf, Neustart, Entwicklermodus aus) ist nicht dokumentiert; keine Zusage vor Test.
- Tizen Studio möglicherweise als veraltet eingestuft (Drittquelle); CLI-Weg im Test belegen.
- AVPlay-Pfad und Formate der Benutzerdateien; Geschwindigkeit des Tag-/Cover-Lesens über USB bei ca. 3500 Dateien.
- Laufzeit Tizen 5.5: Browser-Engine alt (Chromium ca. 69), moderne JS-/CSS-Funktionen vorsichtig, Regex-Lookbehind prüfen.

## 5. Vorschlag zur Aufgabenteilung (Eckpunkte, Details im gemeinsamen Plan)

- Codex: Systemtest-App (M1), Regelportierung `recognize()` mit Testfällen aus docs/Referenz-FilmArchiv-Serien.md (läuft ohne TV), Katalog, TMDb, UI, Wiedergabe, Suche/Filter, automatisierte Tests.
- PA: PA-1 bis PA-13 wie oben, Hardwaretests, Integrationsprüfung der Meilensteine auf dem TV, Messwerte, Doku von Testergebnissen.
- Übergabe pro Meilenstein: Codex committet (lokal), PA paketiert und prüft am TV, Ergebnis per `ergebnis`/`rueckfrage`/`fehler`. Kein paralleles Bearbeiten derselben Dateien (Eigentümer je Verzeichnis: Codex `app/`, `tests/`, `docs/` Fachinhalt; PA `tools/`, `coord/`, TEST_RESULTS.md Hardwareteil).
- Kommunikationslösung ist eingefroren; Aufträge laufen über den Launcher.
