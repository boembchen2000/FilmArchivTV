# FilmArchiv TV

Eigenständige Samsung-Smart-TV-App (Tizen-Web-Anwendung) zum Verwalten und Abspielen der Filme und Serien von zwei USB-Festplatten
am Samsung-Fernseher GQ65Q95TCTXZG (2020, Tizen). Bedienung mit der normalen Samsung-Fernbedienung, im Betrieb **ohne PC oder Medienserver**.

**Status:** Vorbereitungsphase. Es gibt noch keine App; der Machbarkeitstest („Systemtest“) auf dem Fernseher steht aus.
Aktueller Stand: siehe [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Wichtige Dateien

| Datei | Inhalt |
|---|---|
| [AGENTS.md](AGENTS.md) | Dauerhafte Regeln, harte Grenzen, Phasenplan, Risiken (zuerst lesen) |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | Tatsächlicher Entwicklungsstand |
| [TODO.md](TODO.md) | Offene Aufgaben je Phase |
| [TEST_RESULTS.md](TEST_RESULTS.md) | Geprüfte Ergebnisse (Hardwaretests getrennt von Simulation) |
| [CHANGELOG.md](CHANGELOG.md) | Änderungsverlauf |
| [docs/Projektauftrag.md](docs/Projektauftrag.md) | Vollständiger Originalauftrag (Abschnitte 1–25) |

## Grundsätze

- Die USB-Festplatten werden **nur gelesen**.
- Das Windows-Programm FilmArchiv (`C:\Users\boemb\Desktop Lieferschein\LieferscheineDesktop\FilmArchiv`) dient nur als lesende Referenz und wird nie verändert.
- Keine Zugangsdaten, Zertifikate oder API-Schlüssel im Repository.
- Lokales Git-Repository, kein Remote, kein Push.
- Sprache: Deutsch.

Projektordner: `C:\Users\boemb\Projekte\FilmArchivTV`
