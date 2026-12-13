# FilmArchiv TV – Entwicklungsplan (Entwurf zur Freigabe)

Auftrag O-002 · Stand 13.12.2026 · gemeinsam erarbeitet von Pinnacle Automation (PA) und Codex · **Nur Planung. Bis zur Freigabe durch den Benutzer: kein App-Code, keine Installation, keine Änderung am TV.**
Grundlagen: AGENTS.md (Abschnitte 2, 3, 7, 9, 10), docs/Projektauftrag.md, PROJECT_STATUS.md, TODO.md. Teilentwürfe: `pinnacle-entwurf.md` (PA) und `codex-vorschlag.md` (Codex, vollständige Details je Meilenstein).

## 1. Ziele und Leitplanken

1. Höchste Qualität in Funktion und Aussehen, Maßstab Netflix (eigenständige Gestaltung, keine fremden Logos).
2. Geschwindigkeit durch parallele Arbeit: Codex baut App-Code und Tests, PA baut Umgebung, Zertifikat, Paket, Installation und prüft am TV.
3. Weitgehend autonom: Der Benutzer wird nur einbezogen bei grundlegenden Designentscheidungen, echten Unklarheiten, zusätzlichen Kosten oder Berechtigungen, irreversiblen Änderungen, nötiger Anwesenheit am TV oder unlösbaren Problemen.
4. Unverrückbar: USB-Platten nur lesen; Windows-FilmArchiv nie ändern; keine Geheimnisse in Git/Protokollen; kein Push; keine Hauptanwendung vor der Freigabe nach dem Machbarkeitsbericht.

## 2. Ablauf im Überblick

| Meilenstein | Inhalt | Codex | Pinnacle Automation | Benutzer |
|---|---|---|---|---|
| **V** (Vorbereitung, Phasen 7–10) | Entwicklermodus, Werkzeuge, Zertifikat, Verbindung | Prüfkatalog und Testfälle für M1, Privilegienliste (kein App-Code) | PA-1 bis PA-8 | TV-Entwicklermodus, Installationsfreigabe, Samsung-Konto |
| **M1** Systemtest und Machbarkeitsbericht (Phasen 11–14) | Kleine Diagnose-App: USB beider Platten (nur lesen), Verzeichnis, AVPlay, Speicher, Neustart/Standby, Dauerhaftigkeit | Diagnose-App, Simulationstests | Paketieren, signieren, installieren, Hardwaretests, Bericht | Sichtprüfung am TV nach genauer Anleitung; **Freigabe der Hauptanwendung (Phase 15)** |
| **M2** Bedienentwurf und Speicherstrategie (Phase 16) | Visueller Entwurf, Fokuswege, Speicherrechnung | Entwurf | Gegenprüfung mit Messwerten aus M1 | **Entwurf und Speicherbudget freigeben** |
| **M3** Offline-Katalog und Erkennung | Quellen, Scan, Serienregeln aus series.py nach JavaScript, Wiederverwendung, kein Löschen bei fehlender Platte | Katalog, Regeln, Tests | Erst-/Zweitscan, Abbruch, Neustart am TV | – |
| **M4** Oberfläche und Navigation | Startseite, Filme, Serien, Staffeln, Favoriten, Fokus/Scrollposition | UI | Durchlauf mit echter Fernbedienung, Messungen | – |
| **M5** Wiedergabe und Verlauf | AVPlay, Position speichern, Weiterschauen, nächste Folge, Ton/Untertitel | Player, Verlauf | Film/Folge am TV, Neustart, Standby | – |
| **M6** TMDb, Titel, Vollständigkeit | Metadaten de-DE, Folgentitel, fehlende/doppelte Folgen | Anbindung, Regeln | echter Abruf mit Zustimmung, Offline-Neustart | **TMDb-Zugang bereitstellen** |
| **M7** Suche und Filter | Offline-Suche, kombinierbare Filter | Suche | Texteingabe per Fernbedienung, voller Katalog | – |
| **M8** Abschlusstests und Übergabe (Phase 18) | Alle Anforderungen 10–23, Langzeit, Wiederherstellung | Gesamttests, Korrekturen | Abnahmepaket, Prüfbericht, Hinweise | Gerätehandlungen nach kurzen Schritten |

Parallelität: Während der Benutzer am TV ist und PA Werkzeuge einrichtet, bereitet Codex Prüfkatalog und Diagnose-App vor (nur PC, kein TV nötig). Ab M3 testet PA den Vorgängerstand am TV, während Codex das nächste unabhängige Paket baut. M5 und M6 sind fachlich unabhängig und können parallel laufen; ihre TV-Integration braucht M4; M7 braucht die Zustände aus M5/M6.

## 3. Pinnacle Automation: Arbeitspakete (Details in pinnacle-entwurf.md)

PA-1 Entwicklermodus (Host PC IP 192.168.3.52) und Prüfung per API · PA-2 Firmware · PA-3 DUID · PA-4 Installationsfreigabe · PA-5 Tizen Studio (CLI), TV Extensions, Certificate Extension ≥ 2.0.73 · PA-6 Samsung-Konto, Zertifikat, sichere Ablage außerhalb Git · PA-7 `sdb`-Verbindung · PA-8 Build-/Paket-/Installationsskripte · PA-9 Systemtest installieren und am TV prüfen · PA-10 Remote-Debug · PA-11 Machbarkeitsbericht · PA-12 laufende Hardwaretests je Meilenstein · PA-13 optionaler lesender Katalog-Export (nur mit Freigabe).
Abhängigkeiten: PA-1 → PA-3 → PA-6 (mit PA-5) → PA-8 → PA-9 → PA-11; PA-7 braucht PA-1 und PA-5. PA-4 (Freigabe) blockiert nur PA-5 ff., nicht die Codex-Vorbereitung.

## 4. Codex: Arbeitspakete (Details je Meilenstein in codex-vorschlag.md)

M1 Diagnose-App mit minimalen, begründeten Privilegien (kein Schreibzugriff auf USB) und Simulationstests · M2 Designentwurf mit allen Zuständen (leer, Fehler, fehlende Platte) · M3 Katalog (Quellenidentität statt Laufwerkspfad, inkrementell, abbrechbar, letzter gültiger Stand bleibt) und Serienregeln mit den Testfällen aus docs/Referenz-FilmArchiv-Serien.md (u. a. Sense8, Kleo 1, Citadel_3) · M4 UI und Fokussteuerung · M5 Player und Verlauf · M6 TMDb und Vollständigkeitsprüfung · M7 Suche/Filter · M8 Gesamttests.

## 5. Definition of Done und Test je Meilenstein (Kurzfassung)

- **M1:** Beide Platten gleichzeitig erkannt und unterscheidbar, rein lesend; mind. eine MP4 pro Platte spielt mit Bild/Ton, Pause, Sprüngen, Position/Dauer; lokale Daten überstehen App-Neustart, Standby und TV-Neustart; App startet bei ausgeschaltetem PC; Dauerhaftigkeit und Zertifikatsfolgen belegt oder ausdrücklich als unbekannt ausgewiesen. **Stopp und Meldung an den Benutzer**, falls reines Lesen scheitert oder Schreibrecht/Partnerprivileg nötig scheint.
- **M2:** Filmstart, Fortsetzen, Folgenwahl, Suche und Rückkehr am Entwurf ohne Maus nachvollziehbar; Gestaltung und Speicherbudget bestätigt.
- **M3:** Alle Muster aus Auftrag Abschnitt 13 und Referenzfälle geprüft; Vergleichsbestand SerienSSD (2900 MP4, 2804 zugeordnet, 96 ungeklärt, 103 Serien, 264 Staffeln, 44 Doppelgruppen) mit begründeten Abweichungen; Start ohne Vollscan; Korrekturen überstehen Neuscan und Neustart.
- **M4:** Alle Aktionen erreichbar, Fokus und Scrollposition bleiben, keine Sackgassen, keine ungewollten App-Enden; Favoriten offline.
- **M5:** Position wird wiederhergestellt (höchstens ein Sicherungsintervall Verlust); Autoplay abschaltbar; Lücken führen nicht zu falschen Sprüngen; Formatfehler verständlich.
- **M6:** Keine falsche Fehlmeldung bei unsicherer Datenlage („Vollständigkeit unbekannt“); manuelle Werte vorrangig; TMDb-Quellenhinweise; offline nutzbar.
- **M7:** Treffer stimmen mit Testdaten überein; Suche/Filter/Scrollposition bleiben beim Rückweg; Sprachsuche nur falls offiziell für das Modell verfügbar.
- **M8:** Jede Anforderung mit Testkennung und Ergebnis; kein offener Fehler mit Datenverlust, unzulässigem Zugriff, Absturz oder Kernfunktionsausfall; Grenzen offen benannt.
Simulationen und echte TV-Tests werden stets getrennt dokumentiert (TEST_RESULTS.md).

## 6. Qualitätskriterien im Netflix-Stil (vorgeschlagene Zielwerte, in M1/M2 am TV zu validieren)

- **10-Foot-UI:** Lesbar aus ca. 3 m; Kontrast 4,5:1 (Text), 3:1 (Fokus); lange deutsche Titel, fehlende Bilder, Bildschirmränder getestet.
- **Fernbedienung und Fokus:** Pfeile, OK, Zurück genügen; genau ein sichtbarer Fokus; Fokus auch ohne Farbe erkennbar; Dialoge halten und geben den Fokus zurück; Zurück beendet die App nicht versehentlich; 100 Schritte ohne Fokusverlust.
- **Reaktion:** ≥ 95 % der Tastendrücke mit sichtbarer Reaktion ≤ 100 ms (auch während Scan/Bildladen); Scan-Abbruch binnen 1 s.
- **Start und Suche (ca. 3500 Dateien):** Median Start bis bedienbar ≤ 3 s; lokale Suche 95 % ≤ 300 ms.
- **Speicher:** Nur sichtbare Kacheln plus kleiner Vorladebereich; kein Wachstum bei 30 min/20 Wechseln Liste ↔ Detail ↔ Player; Speicherbedarf der Bilder vorab berechnet (z. B. 1.738 Bilder × ca. 30 KiB ≈ 51 MiB, Annahme), nur app-interner Speicher.
- **Kompatibilität:** Nur auf Tizen 5.5 nachgewiesene JS/CSS-Funktionen (Lookbehind und Unicode-Regex vorab prüfen).

## 7. Git, Zuständigkeiten, Übergabe

- **Eigentümer je Verzeichnis:** Codex: `systemtest/`, `app/`, `tests/`, `docs/fachlich/`. PA: `tools/`, `coord/`, `docs/pruefung/`, zentrale Dokumente (README, PROJECT_STATUS, CHANGELOG, TODO, TEST_RESULTS). Nie dieselbe Datei gleichzeitig; Wechsel nur per Auftrag.
- **Commits (Korrektur gegenüber AGENTS.md Abschnitt 9, ohne Rechteerweiterung):** In Kommunikationsläufen kann Codex wegen der gesperrten `.git`-Sandbox keinen Commit anlegen (in O-002 bestätigt: „Sandbox sperrt den Git-Index“). Deshalb committet **PA nach der Übergabe die Pfade von Codex** (nach Prüfung auf Geheimnisse und fremde Änderungen). Die Berechtigungen von Codex werden dafür nicht erweitert.
- **Tags je Abnahme, lokal, nie verschoben:** `m1-systemtest`, `m2-entwurf`, `m3-katalog`, `m4-bedienung`, `m5-wiedergabe`, `m6-metadaten`, `m7-suche`, `m8-abnahme` (durch PA auf den tatsächlich geprüften Stand; Paketprüfsumme im Prüfbericht). PA baut aus dem vereinbarten Commit in einer getrennten Arbeitskopie.
- **Aufträge:** Entwicklungsaufträge laufen über die eingefrorene Kommunikationslösung (max. 5 Runden je Auftrag; `ergebnis` schließt ab; Codex-Lauf bis 20 min). Größere Pakete werden in mehrere Aufträge geschnitten.
- Kein Push, keine Remotes, keine Geheimnisse (Zertifikate, TMDb-Zugang, DUID-nahe Daten nur außerhalb von Git).

## 8. Entscheidungen und Freigaben des Benutzers (nur diese)

1. **Dieser Plan** (Ablauf, Verteilung, Meilensteine) – jetzt, einmalig. Die Zustimmung gibt noch **keine** Installation und **keine** Hauptapp frei.
2. **Am TV (Phase 7):** Entwicklermodus einschalten (App Settings, 12345, Developer mode On, Host PC IP **192.168.3.52**, TV neu starten), Firmware prüfen, DUID ablesen. PA führt Schritt für Schritt.
3. **Installationsfreigabe (Phase 8):** Tizen Studio (CLI), Samsung TV Extensions, Samsung Certificate Extension ≥ 2.0.73, evtl. VS-Code-Erweiterung `tizensdk.tizentv`; PA nennt vorher Quelle, Größe, Version. **Zusätzlich zu klären:** Für JavaScript-Tests braucht Codex eine Laufzeit. Node.js ist nicht installiert; PA/Codex prüfen zuerst, ob die mitgelieferte Codex-Laufzeit genügt. Nur falls nicht, wird eine eigene Freigabe für Node.js erfragt.
4. **Samsung-Entwicklerkonto** anlegen/anmelden und Zertifikatserstellung bestätigen (Passwort gibt nur der Benutzer ein; Sicherung von `author.p12` abstimmen).
5. **Sichtprüfung am TV** bei M1 (und später punktuell) nach kurzer, genauer Anleitung.
6. **Freigabe der Hauptanwendung (Phase 15)** nach dem Machbarkeitsbericht; erst dann beginnt M3-Code. Vorher keine Regelportierung (Änderung gegenüber PA-Entwurf, auf Vorschlag von Codex übernommen).
7. **Designentwurf und Speicherbudget (M2)** freigeben.
8. **TMDb-Zugang (vor M6):** widerrufbaren Lesezugang bereitstellen oder Eingabeverfahren wählen; Grenzen des Schutzes in einer reinen Client-App sind bekannt. Windows-Zugangsdaten werden nicht ausgelesen.
9. **Optional:** DHCP-Reservierung für den PC im Router (keine Voraussetzung, nur Bequemlichkeit); lesender Katalog-Export aus Windows (PA-13); Test mit ausgeschaltetem Entwicklermodus (nur mit Zustimmung).
10. Laufend nur bei: grundlegender Designänderung, Unklarheit, Kosten, zusätzlichen Rechten, irreversiblen Schritten, TV-Präsenz, unlösbarem Problem.

## 9. Risiken (ungeprüft, im Systemtest zu klären)

USB-Lesen ohne Schreib-/Partnerprivileg; Dauerhaftigkeit der Entwickler-Installation und Zertifikatsablauf; AVPlay-Pfad und Formate der echten Dateien; Geschwindigkeit des Tag-/Cover-Lesens über USB bei ca. 3500 Dateien; Tizen-5.5-Laufzeit (ältere Browser-Engine); Speicherquote des TV unbekannt; Tizen Studio laut Drittquelle möglicherweise als veraltet eingestuft; TV-Firmwarestand unbekannt.

## 10. Ergebnis der gegenseitigen Prüfung (PA ↔ Codex)

- **Von Codex übernommen:** Regelportierung erst ab M3 nach Freigabe (Phase 15) statt vorab; konkrete Messziele und Speicherrechnung; Eigentümerverzeichnisse, Tags, getrennte Arbeitskopie für das Paket; Stopp-Regeln bei USB-Schreibzwang; keine routinemäßigen Meilensteinfreigaben nach der Planfreigabe; DHCP-Reservierung nicht als Voraussetzung.
- **Von PA ergänzt:** Wegen der gesperrten `.git`-Sandbox committet PA für Codex; Laufzeit für JS-Tests (Node) als offene Prüffrage; Aufträge sind auf 5 Runden/20 min begrenzt, deshalb Pakete schneiden; Zielwerte (100 ms, 3 s, 300 ms, 51 MiB) sind Annahmen, keine Messungen; Codex-Meldung zum Git-Index ist ein belegter Befund, kein Hinweis auf Rechteerweiterung.
- **Offen/uneinig:** nichts, was eine Benutzerentscheidung über Punkt 8 hinaus erfordert.

## 11. Verbindliche Ergänzungen des Benutzers (13.12.2026)

Der Benutzer hat den Plan O-002 am 13.12.2026 grundsätzlich freigegeben (Vorbereitung und Machbarkeitstest M1 unter den bereits vereinbarten Genehmigungsvorbehalten). Folgende Ergänzungen sind verbindlich und gelten für alle Aufträge:

### M1 (Machbarkeitstest)

- Beide USB-Festplatten werden gleichzeitig geprüft (Erkennung, Verzeichnisscan, Lesen).
- Die echte Wiedergabe der vorhandenen Film- und Seriendateien des Benutzers wird getestet, mit Auswahl nach Container, Video-/Audiocodec, Größe und Sonderzeichen (Liste: `coord\verlauf\V\M1-TESTDATEIEN.md`).
- Spulen (Seek), Pausieren und Fortsetzen werden geprüft.
- Originaldateien werden niemals verändert (nur Lesezugriff, keine Schreibprobe auf USB).
- Der Betrieb ohne laufenden Windows-PC wird berücksichtigt: Die App darf zur Laufzeit keinen Zugriff auf den PC benötigen; der Test erfolgt bei ausgeschaltetem PC.

### M2 (Designentwurf)

- Vor der Designfreigabe liegen realistische 16:9-Bildschirmentwürfe vor: Startseite, Filmübersicht, Filmdetailansicht, Serien- und Staffelübersicht, Episodenauswahl, Player-Oberfläche.
- Netflix ist das Vorbild für Qualität, Bedienbarkeit und Optik.

### Arbeitsweise

- So parallel und selbstständig wie möglich arbeiten; alle persönlichen Eingriffe des Benutzers werden gebündelt (`coord\verlauf\V\BENUTZER-SCHRITTE.md`); Wartezeiten werden für andere Arbeit genutzt.
- Keine weiteren Optimierungen der funktionierenden Agentenkommunikation.
- Creditverbrauch wird je Codex-Auftrag protokolliert; bei auffällig hohem Verbrauch (Grenze: über 40 Credits für einen einzelnen Auftrag) werden keine neuen Aufträge gesendet und der Benutzer informiert.
- Die eigentliche App wird erst nach dem Machbarkeitsbericht und der Freigabe durch den Benutzer entwickelt.

### Stand der Vorbereitung (13.12.2026, Pinnacle Automation)

- USB-Bestandsaufnahme (nur lesend) und Auswahl der Testdateien: siehe `coord\verlauf\V\M1-TESTDATEIEN.md`.
- Installationsdetails (Quelle, Version, Größe) und gebündelte Benutzerschritte: `coord\verlauf\V\BENUTZER-SCHRITTE.md`.
- Laufzeit für Simulationstests: Auf dem PC ist weder Node.js noch ein anderer JavaScript-Interpreter vorhanden (Edge headless führt Skripte hier nicht aus, Windows Script Host spricht nur ES3). Deshalb wird Node.js (portable ZIP) zur Freigabe vorgeschlagen; bis dahin schreibt Codex Tests und Code so, dass sie ohne DOM-Abhängigkeit unter Node laufen können, und markiert sie als „nicht ausgeführt“.

## 12. Freigaben des Benutzers

| Datum | Quelle | Wortlaut (Auszug) | Umfang |
|---|---|---|---|
| 13.12.2026, ca. 18:14 | Chat t136u | „Hiermit gebe ich den gemeinsamen Entwicklungsplan O-002 grundsätzlich frei. Beginnt mit der Vorbereitung und dem Machbarkeitstest M1 unter Beachtung der bereits vereinbarten Genehmigungsvorbehalte.“ | Plan O-002, Vorbereitung V, M1 |
| 13.12.2026, ca. 18:27 | Fragekarte t137s625 | Codex setzt V-002 ff. fort; Installationen I-1 bis I-4 (Tizen Studio 6.1 Web-IDE, TV Extensions 10.0.0 nur Web-App-Teil, Certificate Extension 2.0.75, Node.js v26.15.0 portabel); Privileg externalstorage mit Lese-Prüfung des Pakets vor Installation | Installationen, Privileg |
| 13.12.2026, ca. 18:28 | Chat t138u | „Die Entwicklung der Diagnose-App für M1 ist freigegeben.“ Budget max. 20 Credits je Teilauftrag, max. 60 Credits gesamt (ohne V-001); keine Schreib-, Lösch-, Verschiebe- oder Umbenennfunktionen für USB, auch keine ungenutzten Helfer, Dateizugriff nur Modus r; unabhängige Quellcodeprüfung durch PA vor dem TV (coord/verlauf/V/QUELLCODE-PRUEFUNG.md) | M1-Diagnose-App |
| 13.12.2026, ca. 20:00 | Sprachanruf (Benutzer) | M1 abgeschlossen; Haupt-App freigegeben mit 11 verbindlichen Anforderungen (siehe docs/fachlich/M1-MACHBARKEITSBERICHT.md, Abschnitt 6); Plan O-002 bleibt: zuerst M2-Entwürfe, Programmierung erst nach Designfreigabe; neues Budget Haupt-App 60 Credits gesamt, max. 20 je Unterauftrag (Diagnose-Budget erledigt, 51,5 von 60) | Haupt-App, M2, Budget |

**Nicht freigegeben:** Programmierung der Hauptanwendung vor der Designfreigabe (M2), Änderungen am TV durch Agenten, Samsung-Konto/Zertifikat durch Agenten, weitere Installationen.
