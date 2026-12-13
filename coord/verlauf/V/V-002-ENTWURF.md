# V-002 (ENTWURF, NICHT GESENDET) – Diagnose-App M1, Zuschnitt

Stand 13.12.2026. Warum nicht gesendet: V-001 hat laut Messung 42,96 Credits verbraucht (402 s, 31 Modellaufrufe) und damit die vom Benutzer gesetzte Grenze von 40 Credits je Auftrag überschritten. Nach der Regel werden keine neuen Codex-Aufträge gesendet, bis der Benutzer entscheidet.

Vorschlag zur Kostenbegrenzung (zur Entscheidung): kleinere, strikt abgegrenzte Aufträge (je ein Modul, feste Dateiliste, keine Webrecherche, Quellen stehen bereits in m1-privilegien.md), Ziel je Auftrag unter 20 Credits.

| Auftrag | Inhalt | Dateien (Codex) |
|---|---|---|
| V-002 | Gerüst der Diagnose-App: config.xml (nur Privilegien aus m1-privilegien.md, nach Entscheidung zu externalstorage), index.html, Bedienung per Pfeiltasten, Protokoll-/Berichtsmodul (Anzeige, kein Schreiben auf USB), Systeminfo | systemtest/ |
| V-003 | Speichermodul: beide USB-Platten gleichzeitig auflisten, rekursiver Verzeichnisscan mit Zeitmessung, ausschließlich Modus r, Fehlerpfade; Simulations-Doppel | systemtest/, tests/ |
| V-004 | Playermodul AVPlay: Wiedergabe der Testdateien (M1-TESTDATEIEN.md), Pause, Fortsetzen, Springen, Spulen, Fehlerverhalten; Betrieb ohne PC (keine Netzzugriffe); Simulationstests | systemtest/, tests/ |

Voraussetzung für das Ausführen der Tests: Node.js (Freigabe I-4 in BENUTZER-SCHRITTE.md). Ohne Freigabe schreibt Codex Tests, die als „nicht ausgeführt“ gelten.
