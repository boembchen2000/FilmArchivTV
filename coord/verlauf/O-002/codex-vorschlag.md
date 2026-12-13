# FilmArchiv TV – Vorschlag von Codex zum gemeinsamen Entwicklungsplan

O-002 · 13.12.2026 · Nur Planung · Grundlage sind die Projektregeln, der dokumentierte Stand der Phasen 1–6, der Projektauftrag, die beiden Fachreferenzen in `docs/` und Pinnacles Entwurf PA-1 bis PA-13.

**Ziel der ersten Freigabe ist der Machbarkeitsbericht M1.** Pinnacle Automation (PA) legt dem Benutzer den zusammengeführten Plan einmal vor. Die Zustimmung zum Ablauf erteilt für sich genommen keine Installationsrechte und gibt die Hauptanwendung noch nicht frei. Alle folgenden Abnahmekriterien sind Vorschläge für künftige Prüfungen. Die tatsächliche Tizen-Version, App-Auflösung, Speichergrenzen und die Nutzbarkeit von USB und AVPlay sind offen.

## 1. Reihenfolge und parallele Arbeit

| Zeitfenster | Codex | Pinnacle Automation | Voraussetzung für den nächsten Schritt |
|---|---|---|---|
| Nach Planfreigabe, Phasen 7–10 | Prüfkatalog, erwartete Ergebnisse, Schnittstellen und minimale Privilegien für den Systemtest anhand offizieller Dokumentation vorbereiten | PA-1 bis PA-7 mit dem Benutzer, Werkzeugliste und Freigaben, Zertifikat, Verbindung | Host-IP und Entwicklermodus bestätigt, passendes Profil gesichert, TV erreichbar |
| M1, Phasen 11–14 | Eigenständige Diagnose-App und simulierte Tests erstellen, Fehler des geprüften Stands beheben | Parallel PA-8 und PA-10 vorbereiten. Nach Codex-Übergabe PA-9, dann PA-11 | Bestandene Grundprüfung am Gerät und ausdrückliche Freigabe der Hauptanwendung in Phase 15 |
| M2, Phase 16 | Visuellen Entwurf und Bedienabläufe vorlegen | Messwerte, Testfälle und Speicherrechnung gegenprüfen | Benutzer stimmt Gestaltung und Speicherstrategie zu |
| M3–M7, Phase 17 | Erkennung und Katalog M3, Bedienung M4, Wiedergabe M5, Metadaten M6, Suche M7 | PA-12 je prüfbarem Stand. Parallel zum nächsten unabhängigen Paket den festgelegten Vorgänger testen und Ergebnisse dokumentieren | M3 liefert das gemeinsame Datenmodell. M4 braucht M3. M5 und M6 sind fachlich unabhängig, ihre TV-Integration braucht M4. M7 braucht die Zustände aus M5 und M6 |
| M8, Phase 18 | Gesamttests, Korrekturen und Wiederholungsprüfungen | Abnahmepaket, reale Nutzung, Langzeittest, Abschlussbericht | Derselbe freigegebene Stand besteht die Abschlussprüfung |

PA prüft vor PA-1 die aktuelle Route und die TV-API erneut. Zuletzt war 192.168.3.52 die Host-IP für 192.168.3.9. Der Benutzer prüft den Firmwarestand, aktiviert den Entwicklermodus und startet den TV neu. PA vergleicht Modus und Host-IP mit dem Soll. PA-3 möglichst beim selben Termin am Gerät erledigen, damit die Zertifikatserstellung nicht auf eine spätere Verbindung warten muss. Gerätekennung und Zugangsdaten bleiben außerhalb der Protokolle. PA-4 nennt Quelle, Größe, Zweck und Version der tatsächlich benötigten Komponenten. PA-5 erst nach ausdrücklicher Zustimmung. CLI-Verfügbarkeit, TV-Ziel und passende Certificate Extension vorab prüfen. Keine zusätzlichen Editorerweiterungen oder Laufzeiten auf Vorrat.

PA kann Prüfabläufe und Paketierung vorbereiten, während Codex die Diagnose entwickelt. Signieren braucht das Profil, Installieren zusätzlich die autorisierte Geräteverbindung und den geprüften Paketstand. Bei Wartezeiten an freigegebenen, unabhängigen Tests oder Dokumentation weiterarbeiten. Eine offene Freigabe darf dabei nicht übersprungen werden.

## 2. Meilensteine, Testverfahren und Definition of Done

### M1 – FilmArchiv TV – Systemtest und Machbarkeitsbericht

Codex liefert ein kleines, separat identifizierbares Diagnosepaket mit Fernbedienungsmenü, begrenzten Messungen und begründeter Privilegienliste in `config.xml`. PA prüft das Manifest und die Zugriffspfade vor der Installation, signiert und testet am Q95T. Codex simuliert vorab fehlende APIs, abgewiesene Zugriffe, wechselnde Datenträger, Abbrüche und Wiedergabefehler. Die Simulation belegt nur das Verhalten der App.

| Prüffeld nach Abschnitt 10 | Verfahren und erforderlicher Nachweis am TV |
|---|---|
| System und Laufzeit | Modell, Plattform, Panel- und App-Auflösung, verfügbare APIs, Tasten, Speicherangaben und Privilegien getrennt erfassen. Verwendete JS-/CSS-Funktionen, Unicode-Grenzen und Lookbehind mit isolierten Proben testen. Nicht verfügbare Werte ausdrücklich kennzeichnen. |
| USB-Schutz und Identität | Externe Speicher gleichzeitig auflisten. Bezeichnung, Kennung, Pfad, Zustand, Kapazität, freien Platz und Lesbarkeit soweit verfügbar erfassen. Nur Leserecht und Öffnungsmodus `'r'` für USB. Beide Platten nach Neustart und nach sicherem Wiederanschluss durch den Benutzer vergleichen. Keine Schreibprobe. |
| Dateien und Zeitbedarf | Mit Pfeilen, OK und Zurück Verzeichnisse durchlaufen, MP4-Name, Größe und Pfad prüfen. Erst begrenzte Rekursion, etwa 20 Dateien je Platte. Namen und Zeiten, dann Tags und eingebettete Bilder separat messen. Erst nach Erfolg vollständigen, abbrechbaren Verzeichnisscan mit Fortschritt prüfen. Anzahl, Fehler, Dauer und gelesene Datenmengen soweit messbar erfassen. |
| AVPlay | Je Platte mindestens eine reale MP4 über einen vom Gerät gelieferten absoluten Pfad starten. Bild und Ton, Vollbild, Pause, Fortsetzen, Sprünge in beide Richtungen, Position, Dauer, Stopp und Rückkehr zur Auswahl prüfen. Formate und Sonderzeichen variieren. Fehlercode, aufgerufene Funktion und belegte Ursache trennen. |
| Persistenz | IndexedDB, lokalen App-Datenspeicher und private Dateien auf Verfügbarkeit prüfen. Kleinen Datensatz und soweit möglich eine kleine Datei ausschließlich app-intern schreiben und zurücklesen. Inhalt nach Beenden, erneutem Start, Standby und vollständigem Neustart vergleichen. Keine Speicherfülltests. |
| Installation und Betrieb | Start aus Smart Hub, Möglichkeit der Aufnahme auf den Startbildschirm, Start und Wiedergabe bei ausgeschaltetem Entwicklungs-PC, Standby und Neustart separat prüfen. Zertifikatsfristen anhand offizieller Angaben prüfen. Abschalten des Entwicklermodus nur abgestimmt durch den Benutzer und zuletzt mit Wiederherstellungsplan testen. Beobachtungszeitraum festhalten. |

**Abnahme.** PA-11 liefert pro Prüffeld Soll, Ist, Belege, Einschränkungen, offene Punkte und eine begründete Empfehlung. Codex prüft den Bericht gegen die Testfälle. Die App muss ohne PC starten, beide Quellen unterscheiden, sie rein lesend nutzen und Videos von beiden abspielen können. Lokale Daten müssen erhalten bleiben. Unbekannte Langzeitwirkung ausdrücklich ausweisen. Bei Hindernissen offiziell unterstützte Alternativen und ihre Folgen darstellen. Ein negativer Bericht kann den Prüfauftrag abschließen, begründet aber keine Freigabe für M2.

**Sofort anhalten und melden**, falls reines Lesen scheitert oder zusätzliche Schreibrechte erforderlich erscheinen. Keine Erweiterung der Rechte, kein Wechsel auf einen Schreibmodus. Auch ein fehlendes Partnerprivileg, ein nicht nutzbarer Wiedergabepfad oder verlorene lokale Daten bleiben bis zur Klärung Sperrgründe für den betroffenen Funktionsumfang.

### M2 – Bedienentwurf und Speicherentscheidung

- **Codex** erstellt nach Phase 15 einen eigenen visuellen Entwurf für Start, Filme, Serien, Favoriten, Weiterschauen, Zuletzt angesehen, Suche und Einstellungen. Zusätzlich Detailansicht, Staffel und Folgen, Player, Zuordnung, leere Liste, fehlende Platte, Lade- und Fehlerzustände zeigen. Fokuswege und Rücksprünge anhand konkreter Abläufe einzeichnen.
- **PA** prüft am tatsächlichen Bildformat und mit dem Benutzer vom Sitzplatz aus die Lesbarkeit und Bedienwege. Gemeinsam die Speicherrechnung aus Abschnitt 3 mit M1-Messungen prüfen.
- **Abnahme.** Anhand des Entwurfs sind Filmstart, Fortsetzen, Folgenwahl, Suchtreffer und Rückkehr ohne Maus nachvollziehbar. Gestaltungsentscheidungen einschließlich Farben und Anordnung sowie das Speicherbudget sind bestätigt. Erst dann endgültige Umsetzung.

### M3 – Eigener Offline-Katalog und Erkennungsregeln

- **Codex** trennt Quellenidentität, relativen Pfad und wechselnden Einhängepunkt. Automatische Erkennung und manuelle Zuordnung für Filme und Serien. Bei Mehrdeutigkeit Auswahl verlangen. Ordnerdaten zuerst, MP4-Tags und Cover in begrenzten, abbrechbaren Arbeitsschritten. Wiederverwendung je Quelle und Pfad bei gleicher Größe, verlässlicher Änderungszeit, gleicher Erkennungsversion, fehlerfreiem Eintrag und intakten benötigten Vorschauen. Fehlende Zeitauflösung dokumentieren und zweifelhafte Treffer erneut prüfen.
- **Codex** portiert die Referenzregeln für Erkennung, Index und Validierung. Serie → Staffel → Folge → Liste aller Dateien. Automatische, manuelle und Online-Daten getrennt halten. Widersprüche, Lesefehler und fehlende Angaben mit Grund unter „Nicht zugeordnet“ erhalten. Nur vollständige fehlerfreie Durchläufe dürfen Abwesenheit feststellen. Fehlende Platten, Teilscans und Abbrüche löschen keine Einträge. Neue Katalogversion vor dem Umschalten prüfen, letzten gültigen Stand app-intern erhalten.
- **Tests.** Alle Muster aus Abschnitt 13 und die Referenzfälle mit erwarteten Feldern und Gründen prüfen, darunter Sense8, Kleo 1, Teil 1, Resident Alien-1-1, Citadel_3, Codec-Zahlen, Umlaute, Platzhalterordner, widersprechende Tags, Staffel 0 und Mehrfachdateien. Beschädigte Daten, ungültige Pfade, unterbrochene Aktualisierung und manuelle Korrekturen simulieren. PA vergleicht Erstscan, unveränderten Zweitscan, Abbruch, Neustart und wechselnde Quellen am TV. Dateiänderungen ausschließlich simulieren.
- **Abnahme.** Jede gefundene Datei ist nachvollziehbar erfasst. Bei identischem Bestand und gleichwertigen Tags dienen 2.900 Serien-MP4, 2.804 zugeordnete, 96 ungeklärte, 103 Serien, 264 Staffeln und 44 Doppelgruppen als Vergleich. Abweichungen einzeln begründen. Der Start aus dem Katalog benötigt keinen Vollscan. Korrekturen überstehen Neuscan und Neustart.

### M4 – Oberfläche und Navigation

- **Codex** setzt den bestätigten Entwurf mit wiederverwendbarer Fokussteuerung, begrenzten sichtbaren Listen, Details, Staffelansicht, Favoriten und manuellen Korrekturen um. Die Bereiche für Wiedergabeverlauf, Online-Daten und Suchergebnisse werden in M5–M7 mit ihren Funktionen verbunden.
- **Tests.** Automatisierte Tastenfolgen für erste und letzte Kachel, leere Reihen, schnelle Wiederholung, Dialogabbruch, Bildnachladen und entfernte Quelle. PA durchläuft am TV Start → Serie → Staffel → Folge → zurück sowie Film → Favorit → Neustart mit der normalen Fernbedienung.
- **Abnahme.** Alle vorhandenen Aktionen sind erreichbar, Fokus und Scrollposition bleiben erhalten, Favoriten und Korrekturen sind offline sichtbar. Keine Sackgassen, abgeschnittenen Auswahlrahmen oder unerwarteten App-Enden.

### M5 – Wiedergabe und persönlicher Verlauf

- **Codex** integriert die in M1 belegten Playerfunktionen, regelmäßiges lokales Sichern der Position sowie Sicherung bei Pause, Stopp und soweit möglich beim Verlassen. Fortsetzen, von vorne beginnen, gesehen/ungesehen, Fortschritt, Weiterschauen, zuletzt angesehen und abschaltbare automatische Folge verbinden. Verfügbare Tonspuren und Untertitel anbieten. Bei Lücken oder mehrdeutiger Reihenfolge keine ungewollten Sprünge.
- **Tests.** Zustandswechsel, verspätete Rückmeldungen, Seek-Grenzen, fehlende nächste Folge, Doppeldateien und Quellverlust simulieren. PA prüft Film und Folge mit Bild und Ton, Neustart, Standby, Sprachspuren und Untertiteln anhand geeigneter Dateien sowie verständliche Formatfehler.
- **Abnahme.** Die gespeicherte Position wird im Rahmen der gemessenen Sprunggenauigkeit wiederhergestellt. Bei Unterbrechung höchstens ein Sicherungsintervall zusätzlich verlieren. Stopp führt zur vorherigen Detailauswahl. Autoplay aus, Staffelende und Lücken sind geprüft. Gerätebedingte Einschränkungen sind belegt.

### M6 – TMDb, Titel und Vollständigkeit

- **Codex** testet zunächst mit künstlichen Antworten. Vor echtem Abruf Zugangsverfahren, Nutzungsbedingungen und Quellenhinweise klären. Nur Metadaten und zugehörige Bilder in de-DE abrufen. Für Filme und Serien alle Felder aus Abschnitt 14 bis hin zu Staffelcovern, Folgentiteln, Vorschaubildern, Sendeterminen und erwarteten Anzahlen abdecken. Eindeutige Treffer automatisch, bei Mehrdeutigkeit Auswahl mit Bild, Titel und Jahr. Bestätigte IDs und Daten lokal wiederverwenden.
- **Regeln.** Manuelle Titel vor brauchbarem MP4-Titel, dann sinnvoller Dateititel, danach TMDb. Generische Angaben wie „Folge 2“ oder „Unbekannt“ verwerfen, Widersprüche zur Auswahl stellen. Fehlende Folgen nur bei verlässlicher, nicht leerer Liste mit passender Anzahl und bereits erreichtem Sendetermin an richtiger Position mit Titel ausweisen. Zukunft, unbekannte Termine, mögliche Lücken, Duplikate und Specials unterscheiden. Serienstatus nur bei vollständiger Staffelliste und vollständigen regulären Staffeln als vollständig werten. Staffel 0 getrennt behandeln.
- **Tests.** Feste Testdaten und festes Vergleichsdatum für eindeutige und mehrdeutige Treffer, „Dark“ S01E02, ungültige Titel, fehlende, zukünftige und undatierte Folgen, unvollständige Antworten, Netzfehler und erneuten Abruf. PA prüft nach Zustimmung einen echten Abruf, Quellenhinweis, Wiederverwendung und Offline-Neustart ohne Zugangsdaten in der Ausgabe.
- **Abnahme.** Keine falsche Fehlmeldung bei unsicherer Datenlage. Nachgewiesene Lücken ergeben „Unvollständig“, unklare Vollständigkeit bleibt „Vollständigkeit unbekannt“. Manuelle Werte bleiben vorrangig. Kein Online-Zwang für vorhandene Inhalte.

### M7 – Offline-Suche und kombinierte Filter

- **Codex** verbindet lokale Suche nach Film-, Serien-, Original- und Folgentiteln, Personen, Genre und Jahr mit sämtlichen Filtern aus Abschnitt 20. Dazu gehören Medientyp, Genre, Jahr, Favoriten, gesehen, ungesehen, angefangen, vollständige und unvollständige Serien, fehlende Folgen, ungeklärte Dateien und fehlende Metadaten.
- **Tests.** Erwartete Treffermengen für Einzel- und Kombinationsfilter, Groß-/Kleinschreibung, Umlaute, leere Eingabe und null Treffer vergleichen. PA prüft Texteingabe per TV-Fernbedienung, Filterwechsel, Detailaufruf und Rückkehr offline am vollen Katalog.
- **Abnahme.** Treffer stimmen mit den Testdaten überein. Suchtext, Filter, Auswahl und Scrollposition bleiben beim Rückweg erhalten. Sprachsuche nur bei belegter offizieller Unterstützung für das konkrete Modell.

### M8 – Abschlusstests und Übergabe

- **Codex** wiederholt alle automatisierten Tests aus Abschnitt 23 einschließlich Migration, Wiederherstellung und Fehlerfällen. **PA** prüft das signierte Paket am TV gegen die Abschnitte 10–23. Jede Anforderung erhält eine Testkennung, Ergebnis und gegebenenfalls eine belegte Einschränkung.
- **Verfahren.** Kaltstart mit vorhandenem Katalog, beide Platten, nur eine und keine Platte, Wiederanschluss im sicheren Zustand, Abbruch des Scans, lange Navigation, wiederholte Playerwechsel, Standby, Neustart und Betrieb ohne PC und Internet. Benutzer führt notwendige Gerätehandlungen nach kurzen Schritten mit erwartetem Ergebnis aus. Keine Änderungen an Router oder Firewall. Update und Datenerhalt zuerst mit entbehrlichen Testdaten prüfen. Kein riskantes Überschreiben des einzigen echten Katalogs.
- **Abnahme.** Keine offenen Fehler mit Datenverlust, unzulässigen Zugriffen, Absturz, blockierter Bedienung oder Ausfall einer Kernfunktion. Alle vereinbarten Pflichtfälle am selben Stand bestanden. Nicht prüfbare Fälle und Abweichungen offen ausweisen und bei Auswirkungen auf das vereinbarte Ziel vor Abschluss klären. PA übergibt Prüfbericht, Stand, Bedien- und Wiederherstellungshinweise sowie verbleibende Grenzen der privaten Installation.

## 3. Messbare Qualität am 65-Zoll-TV

Netflix dient als Maßstab für Lesbarkeit, Orientierung und flüssige Bedienung aus Sitzentfernung. Gestaltung und Bildmaterial bleiben eigenständig. Die folgenden Zahlen sind **vorgeschlagene Zielwerte**, keine Messergebnisse oder zugesicherten Gerätegrenzen. PA und Codex gleichen sie in M1/M2 mit den Möglichkeiten des Geräts ab und dokumentieren Abweichungen.

| Merkmal | Prüfung und vorgeschlagenes Ziel |
|---|---|
| 10-Foot-UI | Vom üblichen Sitzplatz, als Richtwert etwa drei Meter, müssen Titel, Folge, Auswahl und Fortschritt lesbar sein. Lange deutsche Texte, helle und dunkle Hintergründe, fehlende Bilder und Bildschirmränder prüfen. Kontrastziel 4,5 zu 1 für normalen Text und 3 zu 1 für den Fokus zum Umfeld. Maßgeblich ist die gemessene App-Auflösung. |
| Fernbedienung und Fokus | Pfeile, OK und Zurück genügen für alle Kernwege. Wiedergabe, Pause, Vor- und Rücklauf gemäß vorhandenen Tasten. Genau ein sichtbarer Fokus im aktiven Bereich. Fokus, Auswahl, deaktiviert, lädt und Fehler auch ohne Farberkennung unterscheiden. Dialoge halten den Fokus und geben ihn zurück. Keine Fokusverluste in 100 aufeinanderfolgenden Navigationsschritten. |
| Reaktionszeit | Auf dem TV mindestens 100 Tastendrücke je Messreihe, auch während Scan und Bildnachladen. Bei mindestens 95 % sichtbare Reaktion innerhalb 100 ms anstreben. Eingangsereignis bis Aktualisierung und tatsächlich sichtbare Reaktion getrennt bezeichnen. Scanabbruch binnen einer Sekunde bestätigen, keine neuen Leseaufträge danach starten. |
| Start und Suche | Bei rund 3.500 Dateien fünf Starts aus persistentem Katalog bis zur ersten bedienbaren Ansicht messen, Kalt- und Warmstart getrennt. Ziel für den Median höchstens drei Sekunden. Mindestens 20 lokale Suchläufe, Ziel für 95 % höchstens 300 ms bis zur Ergebnisanzeige. Messbereich, Streuung und langsamsten Lauf ausweisen. |
| Arbeitsspeicher | Nur sichtbare Kacheln und kleinen Vorladebereich halten. Bilddekodierungen begrenzen, alte Bilder und Playerressourcen freigeben. Mindestens 30 Minuten und 20 Wechsel zwischen Liste, Detailansicht und Player. Kein Absturz oder fortlaufendes Wachstum nach Rückkehr bei gleicher Last. Falls Speicherwerte fehlen, Bild-, Element- und Handle-Zahlen als Ersatzindikatoren kennzeichnen. |

**Kompatibilität.** Tizen 5.5 ist die vorläufige Zielplattform. Für jede verwendete API und jedes Privileg die offizielle Dokumentation mit der in M1 ermittelten Laufzeit abgleichen. Nur nachgewiesene JS- und CSS-Funktionen einsetzen. Falls Lookbehind oder Unicode-Grenzen abweichen, die angrenzenden Zeichen ausdrücklich prüfen und dieselben Erkennungsfälle am Gerät wiederholen.

**Speicherentscheidung vor Umsetzung.** Mit den Stichproben aus M1 je Bildklasse die Anzahl eindeutiger Bilder mit der gemessenen mittleren Vorschaugröße multiplizieren. Katalog, Suchindex, letzte gültige Fassung, Arbeitskopie und Reserve hinzurechnen. Bei 1.738 verschiedenen Bildern und angenommenen 30 KiB je Vorschau ergibt sich ein Bedarf von rund 51 MiB allein für diese Bilder. Film-, Staffel- und Hintergrundbilder gesondert kalkulieren. Für den Arbeitsspeicher separat mit Breite × Höhe × 4 Byte je dekodiertem Bild als Näherung rechnen und zusätzlichen Laufzeitbedarf messen.

Nur nachgewiesenen app-internen Speicher einplanen. Serienbilder teilen, kleine auf dem Gerät getestete Vorschauformate nutzen, lokale und eingebettete Cover nach Referenz priorisieren. Bei knappem Platz zuerst weitere Bildübernahmen begrenzen. Manuelle Daten, Verlauf und der letzte gültige Katalog haben Vorrang. Keine Auslagerung auf USB. Bei unbekannter Quote konservatives Budget mit dem Benutzer vereinbaren.

## 4. Zuständigkeiten, Nachweise und lokale Git-Stände

| Eigentümer | Vorgeschlagener Schreibbereich in künftigen Aufträgen |
|---|---|
| Codex | `systemtest/` und `app/` einschließlich jeweiliger `config.xml`, `tests/` einschließlich synthetischer Testdaten und Simulationsergebnissen, `docs/fachlich/` für Modell, Bedienentwurf und Testfälle |
| PA | `tools/`, `coord/` samt Auftragsverwaltung, `docs/pruefung/`, zentrale `README.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`, `TODO.md` und `TEST_RESULTS.md` |
| Nur nach gesonderter Zuweisung | Bestehende Grundsatz- und Referenzdateien, weitere gemeinsame Dateien. Für O-002 schreibt Codex ausschließlich diesen Vorschlag. |

1. Vor dem Start jedes Arbeitspakets Besitzer, Status und konkrete Dateien im Auftrag festhalten. Bei Eigentümerwechsel zuerst Übergabe und Freigabe der Dateien. Keine gleichzeitigen Änderungen derselben Datei, auch nicht in getrennten Abschnitten. Bestehende Kommunikationswege bleiben unverändert.
2. Vor wesentlichen Änderungen funktionierenden Ausgangsstand lokal sichern. Je Übergabe nur die eigenen Pfade nach Prüfung auf Geheimnisse und sachfremde Änderungen committen. Git-Index und Commits im gemeinsamen Arbeitsverzeichnis zeitlich abstimmen. PA baut aus dem vereinbarten Commit in einer getrennten Arbeitskopie ohne fremde Zwischenstände. Keine Remotes oder Veröffentlichungen.
3. Codex liefert Commit-ID, Testumfang und Ergebnisse. PA prüft den Code gegen die Anforderungen, Codex die Befunde gegen die Tests. PA aktualisiert die zentralen Dokumente nach jedem relevanten Stand und trennt Simulation, TV-Test, Recherche und Annahme. Je Fall Gerät, Version, Testdatenumfang, Schritte, Soll, Ist, Fehlercode und Status erfassen. Keine privaten Dateilisten, Zertifikate, Schlüssel oder ungefilterten Protokolle einchecken.
4. PA setzt den jeweiligen lokalen Tag nach Abnahme auf den tatsächlich geprüften Quellstand und verknüpft ihn im Prüfbericht mit Paketprüfsumme und Berichtscommit. Bei Korrektur neuer Commit, betroffene Tests und Kernabläufe erneut durchführen. Bestehende Tags nicht verschieben. Ein Git-Stand stellt keine TV-Nutzerdaten wieder her.

| Meilenstein | Beispiel für den letzten fachlichen Commit | Lokaler Abnahmetag |
|---|---|---|
| M1 | Systemtest für USB, Wiedergabe und Persistenz abschließen | `m1-systemtest` |
| M2 | Bestätigten Bedienentwurf und Speicherbedarf dokumentieren | `m2-entwurf` |
| M3 | Inkrementellen Katalog und Serienerkennung absichern | `m3-katalog` |
| M4 | Fernbedienung und Fokusführung integrieren | `m4-bedienung` |
| M5 | Wiedergabe und Verlauf verbinden | `m5-wiedergabe` |
| M6 | Metadaten und Vollständigkeitsprüfung integrieren | `m6-metadaten` |
| M7 | Offline-Suche und Filter abschließen | `m7-suche` |
| M8 | Geprüften Auslieferungsstand sichern | `m8-abnahme` |

## 5. Entscheidungen des Benutzers und Änderungen am PA-Entwurf

- **Einmalige Planvorlage.** Reihenfolge und Umfang von M1 bestätigen lassen. Die konkreten Rechte für Werkzeuginstallation, Entwicklerverbindung, Installation und Tests am TV getrennt kenntlich machen und nur fehlende Zustimmungen einholen. Die nötigen TV-Handlungen, Kontoeingaben und Sicherung des Autorzertifikats bündeln. Firmware nur prüfen. Eine DHCP-Reservierung ist keine Voraussetzung.
- **Wichtigste Änderung der Parallelität.** Vorgezogene Regelportierung aus dem PA-Entwurf auf M3 verschieben. Vor Phase 15 nur Machbarkeitsarbeit. In M1 reichen isolierte Laufzeitproben. So bleibt Phase 15 eine echte Entscheidung über die Hauptanwendung. Nach positivem Bericht die ausdrückliche Freigabe einholen, anschließend in M2 Erscheinungsbild und Speicherbedarf gemeinsam abstimmen.
- **Zugriff und Datenbestand.** Wechselnde USB-Kennungen, grobe Zeitstempel und unvollständige Scans gezielt prüfen. Den optionalen PA-13-Export erst nach Messung und eigener Zustimmung erwägen. Er wäre ein getrennter, rein lesender Beschleuniger. Der TV muss den Katalog selbst aufbauen können. Windows-FilmArchiv und seine Kataloge bleiben unverändert.
- **TMDb vor M6.** Eingabe und Speicherung eines vom Benutzer bereitgestellten, möglichst widerrufbaren Lesezugangs abstimmen. Die Grenzen des Schutzes auf dem Client offenlegen. Kein Auslesen oder Kopieren der Windows-Zugangsdaten. Die TV-Vorgabe für eindeutige Treffer hat Vorrang vor der generellen Bestätigung im Windows-Programm.
- **Installationsrisiko.** App-Erhalt, Daten-Erhalt nach Paketwechsel und Zertifikatsablauf einzeln bewerten. Test mit ausgeschaltetem Entwicklermodus nur nach Zustimmung. Keine Zusage über den beobachteten Zeitraum hinaus. Bei tatsächlicher Einschränkung unterstützte Alternativen vorlegen, keine eigenmächtige Veröffentlichung.
- **Laufende Entscheidungen.** Keine weiteren routinemäßigen Meilensteinfreigaben. Den Benutzer bei nötiger TV-Präsenz mit genauen Schritten, bei grundlegenden Abweichungen, zusätzlichen Rechten, Kosten, irreversiblen Schritten oder ungelösten Blockaden einbeziehen.
