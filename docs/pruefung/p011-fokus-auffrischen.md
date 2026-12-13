# P-011 – Genre-Fokus, Infozeile, Auffrischen ohne Neuaufbau, kürzere Übergänge

Stand: HEAD 383f38c + P-011. **Nicht gebaut, nicht signiert, nicht installiert** (Anweisung des Nutzers: Korrekturen sammeln). Fernseher, FaTvMain01/FaTvDiag01 unberührt.

## Änderungen pro Punkt
1. **Genre-Knopf sichtbar fokussiert** – `app/css/app.css:49` (`.chip.f`: #F2B33D, Text #141414, ES5/Chromium-69-tauglich) und `app/js/ui/app.js:49` (`fokusFarbe`, Inline-Farbe wie die Navigation).
2. **Infozeile leer bei Genre-Fokus** – `app/js/ui/ansichten.js:169` (`nachFokus`, z = 0 leert alle `.fokusinfo`). Zusätzlich `genreScroll` (`ansichten.js:39`): die Genre-Reihe scrollt nach gemessener Chip-Breite statt nach Schätzung (die Schätzung stimmte bei unterschiedlich breiten Knöpfen nicht; Rückfall auf die alte Rechnung ohne Layout-API).
3. **Auffrischen ohne Neuaufbau** – neues Modul `app/js/ui/auffrischen.js` (`zerlege` :18, `plane` :35; reiner String-Vergleich alt/neu, ES5) und `app/js/ui/app.js:152–173` (`auffrischen`, `neuaufbauPlanen`, `pruefeRuhe`, `RUHE_MS`=2500), `app.js:53–58` (`zeichne(behalten)`), `app.js:212` (letzte Taste). Eingebunden in `app/index.html:27` und `tests/ui/vorschau.html`.
   - Gleiche Struktur: nur neue Titelbilder (und Kachel-Innenleben) werden in die bestehenden Kacheln geschrieben; Fokus, Fokusklasse und Scrollposition bleiben, kein innerHTML der Ansicht.
   - **Strukturänderung** (neuer/entfernter Titel, andere Reihenfolge): der Neuaufbau wird zurückgestellt, bis 2,5 s keine Taste gedrückt wurde und kein Player/Dialog offen ist. Begründung: sofortiges Neuzeichnen würde mitten in der Navigation Fokus/Position verschieben und Ruckeln erzeugen; beim Einlesen kommen laufend neue Titel, ein Aufschub bis zur Ruhe ist unsichtbar. Beim Neuaufbau werden Fokus und Reihen-Versatz übernommen.
   - Unterseiten (Suche/Folgen): nur das Modell wird getauscht.
4. **Übergänge .08 s** – `app.css:71` (`.zeilen`), `app.css:73` (`.reihe`), weiter nur transform.
5. **Diagnose entfernt** – `fokusDiag`-Funktion und Aufruf, `fokusdiag`-Zeile in `kopf()`, CSS-Regel, `diagInfo` in `app/js/start.js`. Statuszeile „wiederverwendet“ bleibt.

## Tests
Vorher 136, nachher **150, alle grün** (`node --test tests/*.test.js`). Neu: `tests/p011-fokus-auffrischen.test.js` (14 Tests: CSS-Regel/dunkler Text, Infozeile leer, Genre-Scroll, Auffrischen gleich/Cover/Zurückstellen mit Fokus + Versatz, Unterseite, Diagnose entfernt, ES5/Einbindung, `plane`). Angepasst: `tests/p007-korrekturen.test.js` (prüft jetzt „innerHTML unverändert“ statt Neuzeichnen).

## Nachbau (headless Edge, Kopie in agent-tools/navanalyse, Übergänge dort abgeschaltet für stabile Messung)
- Genre-Knopf fokussiert: Hintergrund rgb(242,179,61), Text rgb(20,20,20) – sichtbar; Infozeile leer; Zurück nach unten zeigt wieder die Info des Titels.
- 19 Genres: alle Knöpfe bleiben beim Durchlaufen (rechts bis zum letzten und zurück) im Bild (rechter Rand 1824 px), keine Schrumpfung/Umbruch.
- Echter Browser, Auffrischen: Cover-Update behält Ansicht (gleiches DOM-Element), Fokus 1-7 und translateX(-354px); neuer Titel wird sofort nicht, nach 4 s Ruhe aufgebaut, Fokus und Versatz erhalten.

## Offen
- Auf dem Fernseher nicht gemessen (nicht installiert); Trägheit dort nach Installation prüfen.
- readData/writeData bleiben synchron (unverändert).
- coord/PROTOKOLL.md nicht Teil dieses Commits.
