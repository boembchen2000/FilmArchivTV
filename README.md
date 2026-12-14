# FilmArchiv TV

Lokale Film- und Serienverwaltung für Samsung-Smart-TVs (Tizen-Web-Anwendung, Tizen 5.5).
Die App liest Filme und Serien von angeschlossenen USB-Festplatten ein, zeigt sie mit
Titelbildern an und spielt sie direkt auf dem Fernseher ab. Die Bedienung erfolgt mit der
normalen Samsung-Fernbedienung, im Betrieb **ohne PC oder Medienserver**.

Entwickelt und geprüft auf einem Samsung GQ65Q95T (2020, Tizen).

## Funktionen

- **Platten einlesen:** USB-Festplatten werden anhand ihres Inhalts erkannt (nicht über Label oder Anschlussreihenfolge) und rein lesend nach MP4-Dateien durchsucht.
- **Filme und Serien:** automatische Serienerkennung (Serie, Staffel, Folge), Katalog mit Filmen und Serien A–Z.
- **Titelbilder:** Cover werden einmalig aus den MP4-Dateien gelesen bzw. aus vorab bereitgestellten Bildern übernommen; Titel ohne Bild erhalten eine Ersatzgrafik.
- **Ansichten:** Startseite, Filmübersicht, Filmdetails, Serien mit Staffeln, Folgenauswahl, Suche (eigene Bildschirmtastatur oder TV-Tastatur), „Meine Liste“ und Verlauf mit zuletzt angesehener Folge.
- **Player:** Wiedergabe über Samsung AVPlay, seitenrichtige Bildfläche (Letterbox/Pillarbox, nie gestreckt), Spulen wie beim Samsung-Player (Antippen = kleiner Schritt, Halten = stufenlos schneller).
- **Plattenwechsel:** Wird eine Platte ab- oder angesteckt, bricht das Einlesen sauber ab, zeigt einen Hinweis und liest neu ein.

## Schreibschutz der USB-Platten

Die USB-Festplatten werden **strikt nur gelesen**. Die Anbindung an `tizen.filesystem` öffnet USB-Speicher ausschließlich im Lesemodus (`r`).
Geschrieben wird nur in den privaten App-Speicher (`wgt-private`), z. B. Katalog-Cache, Cover, Verlauf und „Meine Liste“.
Das wird im Code durch `app/js/kern/speicher.js` und `app/js/kern/pfadschutz.js` erzwungen und durch Tests abgesichert.

## Aufbau

| Ordner/Datei | Inhalt |
|---|---|
| `app/` | Haupt-App für den Fernseher (`config.xml`, `index.html`, `css/`, `js/`, `cover-vorab/`) |
| `app/js/kern/` | Kernlogik ohne DOM (Einlesen, Katalog, Serienerkennung, MP4-Parser, Speicher, Schreibschutz), auch unter Node testbar |
| `app/js/ui/` | Oberfläche und Fernbedienungs-Fokus |
| `app/js/player/` | Player (AVPlay, Spulen, Bildfläche) |
| `tests/` | Automatische Tests mit dem Node.js-Test-Runner (`node:test`) |
| `docs/` | Projektauftrag, Recherchen und Prüfberichte |
| `systemtest/` | Diagnose-App aus der Machbarkeitsphase (M1) |
| `coord/` | Koordination und Verlauf der Entwicklung |

Weitere Dokumentation: [AGENTS.md](AGENTS.md), [PROJECT_STATUS.md](PROJECT_STATUS.md), [CHANGELOG.md](CHANGELOG.md), [TEST_RESULTS.md](TEST_RESULTS.md), [app/README.md](app/README.md).

## Tests

Voraussetzung: Node.js (ohne weitere Abhängigkeiten).

```bash
npm test
# oder direkt:
node --test tests/*.test.js
```

## Build und Installation auf dem Fernseher

Die App wird mit den Samsung-/Tizen-Werkzeugen (Tizen Studio bzw. Tizen-CLI) als `.wgt`-Paket gebaut,
mit einem Samsung-Zertifikatsprofil signiert und per `sdb` auf den Fernseher im Entwicklermodus installiert.
Zertifikate, Profile und Passwörter gehören nicht ins Repository und werden durch die `.gitignore` ausgeschlossen.

## TMDB-Schlüssel

Falls ein TMDB-Zugang verwendet wird, liegt der Schlüssel nur lokal und ist **nicht** Teil dieses Repositorys.
Schlüsseldateien (`tmdb-key*`, `TMBD-key.txt`, `*.env` u. a.) sind in der `.gitignore` ausgeschlossen.

## Grundsätze

- Die USB-Festplatten werden **nur gelesen**.
- Keine Zugangsdaten, Zertifikate oder API-Schlüssel im Repository.
- Sprache: Deutsch.

## Lizenz

Dieses Projekt steht unter der [MIT-Lizenz](LICENSE).
