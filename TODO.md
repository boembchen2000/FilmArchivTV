# TODO

## Erledigt
- [x] Phase 1: Projektordner (`C:\Users\boemb\Projekte\FilmArchivTV`)
- [x] Phase 2: AGENTS.md und Projektdokumentation, Originalauftrag
- [x] Phase 3: Lokales Git, Ausgangsstand-Commit
- [x] Phase 4: Inventur der Windows-Entwicklungsumgebung
- [x] Phase 5: Recherche der Samsung-Voraussetzungen (nur Dokumentation)
- [x] Phase 6: TV und Netzwerk lesend geprüft, PC-IP ermittelt (192.168.3.52)

## Als Nächstes (Benutzer muss mitwirken)
- [ ] Phase 7: Entwicklermodus am TV einschalten (Host PC IP 192.168.3.52), TV neu starten, `developerMode` per API prüfen
- [ ] Benutzer: aktuelle TV-Firmware prüfen (Einstellungen → Support → Softwareaktualisierung)
- [ ] Benutzer: Samsung-Entwicklerkonto bereithalten; Eindeutige Geräte-ID (DUID) am TV ablesen
- [ ] Entscheidung: DHCP-Reservierung für den PC im Router (damit die Host-PC-IP stabil bleibt) – nicht durch den Agenten

## Phase 8–14 (nach Freigabe)
- [ ] Freigabe des Benutzers für Installationen einholen (Tizen Studio, TV Extensions, Certificate Extension ≥ 2.0.73; evtl. VS-Code-Erweiterung `tizensdk.tizentv`)
- [ ] Zertifikatsprofil (Samsung, TV, mit DUID) gemeinsam erstellen; Zertifikat außerhalb von Git sichern
- [ ] sdb-Verbindung zum TV herstellen
- [ ] Systemtest-App entwickeln (Systeminfo, USB-Erkennung, Verzeichnis/Datei, AVPlay, lokaler Speicher, Installationsdauer); config.xml mit minimalen Privilegien, nur lesend
- [ ] Systemtest installieren und auf dem TV prüfen (Hardwaretests protokollieren)
- [ ] Machbarkeitsbericht

## Klärungsbedarf / Entscheidungen
- [ ] USB-Lesezugriff ohne Schreibprivileg und ohne Partnerstufe? (Systemtest)
- [ ] Geschwindigkeit des Tag-/Cover-Lesens; ggf. optionalen Katalog-Export aus Windows (Freigabe des Benutzers, getrennter lesender Export)
- [ ] Speicherstrategie für Cover/Katalog auf dem TV (Speicherbedarf berechnen, abstimmen)
- [ ] Gültigkeit/Dauer der Entwickler-Installation
- [ ] TMDb-Zugang: Eingabe-/Speicherkonzept abstimmen

## Später (nach Freigabe, Phasen 15–18)
- [ ] Regeln aus FilmArchiv (series.py) nach JavaScript portieren, Testfälle übernehmen
- [ ] Designentwurf zur Freigabe, Hauptanwendung, Abschlusstests
