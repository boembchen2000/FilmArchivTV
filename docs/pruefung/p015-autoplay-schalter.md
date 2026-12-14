# P-015 – Autoplay-Schalter (Befund B2 der M5-Abnahme)

Stand: d5b181b + P-015. Auftrag des Benutzers (Telefonat 14.12.2026): Zahnrad rechts neben „Meine Liste“, Einstellungen-Overlay mit Autoplay-Schalter, Zustand dauerhaft, Autoplay im Player, Tizen-5.5-tauglich, bestehende Funktionen unverändert. coord/PROTOKOLL.md nicht Teil dieses Commits. Nicht installiert, keine Befehle an den TV.

## Ausgangslage
- M5-Bericht (coord/verlauf/M5/M5-ABNAHMEBERICHT.md), Befund B2: Es gab keinen Schalter; die App spielte grundsätzlich nie von selbst weiter (`app.js` playerBeendet, `steuerung.js:194` TV-Aus, `ansichten.js:280` Vorauswahl).

## Änderungen
1. **Zahnrad in der Leiste** – `app/js/ui/app.js:5`: sechster Eintrag der Navigation `["Einstellungen", "einstellungen"]` direkt nach „Meine Liste“; `:8` eigenes SVG-Zahnrad (`fill="currentColor"`, keine Bilddatei); `:21` gerendert als `<span data-nav="5" class="zahnrad" title="Einstellungen">`. Es nutzt die vorhandene Fokussteuerung der Leiste (links/rechts, unten in die Ansicht) und denselben Fokusstil (`.nav span.fn`: Bernstein #f2b33d, Symbol #141414, zusätzlich inline über `fokusFarbe`). `:320` OK auf dem Zahnrad öffnet das Overlay statt einer Ansicht.
2. **Einstellungen-Overlay** – `app.js:137–168`: `zeigeEinstellungen()` legt `#einstellungen` (Stil wie der Beenden-Dialog) über die Ansicht. Eine Zeile **„Autoplay“** mit Schalter und Wert „An“/„Aus“ und Erklärtext:
   - An: „Nach dem Ende einer Folge startet die nächste Folge automatisch.“
   - Aus: „Die nächste Folge wird nur vorgewählt und mit OK gestartet.“
   - `einstTaste` (:157): OK schaltet um und speichert sofort; Zurück schließt, der Fokus bleibt auf dem Zahnrad. Pfeile ändern nichts. Während das Overlay offen ist, wird ein neues Modell (Einlesen) wie beim Dialog zurückgestellt (:239, :263).
3. **Speicherung** – `app/js/kern/nutzerdaten.js:7, 16, 118, 123, 127`: neue Datei `wgt-private/einstellungen-v1.json` (Einträge `{ schluessel: "autoplay", wert: true|false, zeit }`) über denselben Weg wie Verlauf und Meine Liste: atomar über `.neu`, beschädigte Datei wird nach `wgt-private/defekt/` gesichert, bei unklarem Zustand wird nichts überschrieben, `fertig()` (Beenden) wartet auch auf diese Datei. `laden()` ist unverändert; geladen wird über `ladeEinstellungen()`. `app/js/start.js:56, 78, 81` reicht den Stand an die Oberfläche und speichert Änderungen.
   - Begründung statt localStorage: Die App hält alle Nutzerdaten bereits robust in wgt-private; dieser Weg hat App-Neustart, Standby und TV-Neustart in der M5-Abnahme am TV bestanden (Tests A–C) und wird beim Beenden gesichert. localStorage wäre ein zweiter, am TV nicht geprüfter Speicherort.
   - **Voreinstellung aus** (`autoplay.js` STANDARD); fehlt die Datei oder ist sie unbrauchbar, bleibt es beim bisherigen Verhalten.
4. **Autoplay-Logik** – neues Modul `app/js/ui/autoplay.js` (rein, ohne DOM, ES5), eingebunden in `app/index.html` und `tests/ui/vorschau.html` vor `ui/app.js`:
   - `naechsteFolge(e)`: nächster vorhandener Eintrag derselben Staffel, also dieselbe Folge wie die Vorauswahl der Folgenauswahl, auch über Lücken (Arcadia S1: F2 → F7); nach der letzten Folge, bei Filmen und bei Dateien ohne Staffelangabe `null`.
   - `soll(an, grund, gestartet, e)`: nur bei Schalter an, Grund `"ende"` (reguläres Ende, AVPlay onstreamcompleted), echter Wiedergabe und vorhandener nächster Folge. Kein Autoplay bei Zurück/Stopp (`"stopp"`), Standby/TV-Aus (`"tv-aus"`), Formatfehler (`"fehler"`).
   - `app.js:135` in `playerBeendet`: zuerst wie bisher Position sichern (Ende = gesehen) und Ansicht auffrischen, dann bei `soll(...)` der Hinweis.
   - Hinweis (`app.js:170–205`): unten rechts „Gleich geht es weiter – Nächste Folge: S1 · F7 – Startet in 8 s“. OK oder Play startet sofort, Zurück oder Stopp bricht ab, andere Tasten bleiben wirkungslos. Geht der TV während des Hinweises in Standby (`visibilitychange`), wird abgebrochen; nach dem Aufwachen startet nichts. Startstelle wie beim OK in der Folgenauswahl (angefangene Folge an der gespeicherten Stelle, sonst von vorn).
5. **CSS** – `app/css/app.css:187–213`: Zahnrad, Overlay, Schalter (Bewegung nur über `transform`), Hinweis. Kein flex `gap`, kein `inset`, kein `aspect-ratio`, kein `!important`.

Unverändert: Position sichern (30-s-Zwischenstand, Ende, Standby), Weiterschauen, Standby-Verhalten (`steuerung.js` nicht geändert), Vorauswahl (`ansichten.js` nicht geändert), übriges Design. B1 und B3 nicht angefasst, der todo-Test für B1 ist unverändert.

## Tests
Vorher 191 (190 grün, 1 todo), nachher **205: 204 grün, 1 todo (B1, unverändert)**, `node --test tests/*.test.js`, Node v26.15.0. Neu `tests/p015-autoplay-schalter.test.js` (14 Tests):
- Logik: nächste Folge mit Lücken, letzte Folge, Film, Datei ohne Staffel; `soll` für ende/stopp/tv-aus/fehler; Voreinstellung aus, unbrauchbare Werte, Startstelle.
- Speichern/Laden: Datei in wgt-private, atomar, ohne Reste, neue Instanz lädt den Zustand; `laden()` unverändert; beschädigte Datei → aus und gesichert.
- Oberfläche: Zahnrad nach „Meine Liste“, über Fernbedienungstasten erreichbar; OK öffnet, OK schaltet und speichert, Zurück schließt, Fokus bleibt auf dem Zahnrad; Zustand nach App-Neustart wiederhergestellt.
- Player (Arcadia, echte Datei- und Ordnernamen): an → nach F2 Hinweis „S1 · F7“, nach 8 s startet F7, F2 gesehen; OK startet sofort, Kette F1 → F2 → F7, Zurück bricht ab; aus → nichts; letzte Folge und Film → nichts; Abbruch mit Zurück/Stopp → nichts, Position gesichert; Standby während der Folge und während des Hinweises → nichts; Formatfehler → nichts.
- ES5-Grep (kein let/const/=>/Template-Literal/`?.`/`??`) für autoplay.js, app.js, nutzerdaten.js, start.js; Einbindung vor app.js; CSS-Grep des P-015-Blocks auf gap/inset/aspect-ratio. Der bestehende CSS-Test für Chromium 69 läuft über die ganze Datei.

Optische Vorschau (Edge, Vorschau-Weg `tests/ui/vorschau.html`; nur Darstellung, nicht der TV), `C:\Users\boemb\.filmarchivtv\vorschau-p015\`:
- `start-zahnrad.png`: Startseite mit Zahnrad
- `start-zahnrad-fokus.png`: Zahnrad im Fokus
- `overlay-aus.png`, `overlay-an.png`: Overlay
- `weiter-hinweis.png`: Hinweis vor der nächsten Folge, statische Seite mit derselben CSS

## Offen / nicht geprüft
- Am TV nicht geprüft (nicht installiert): Darstellung des SVG-Zahnrads, Ablauf am echten Folgenende (AVPlay onstreamcompleted), Standby während des Hinweises.
- Autoplay bleibt innerhalb einer Staffel, wie die Vorauswahl. Am Staffelende, bei „Weitere Folgen“ ohne Staffelangabe und bei Filmen passiert nichts.
- Der M5-Bericht ist nicht angepasst; B2 gilt nach einem TV-Test als erledigt.

## Nachtrag: Bau und Paketprüfung (14.12.2026, 19:24 MEZ) – NICHT installiert
- Quelle: `git archive 3314c05 app` nach `C:\Users\boemb\.filmarchivtv\build\main-src-3314c05`; `tizen package -t wgt -s FilmArchivTV`, Standardeingabe aus leerer Datei, keine Kennwortabfrage (Log `build\package-p015.log`).
- Paket: `C:\Users\boemb\.filmarchivtv\build\FaTvMain01-signiert-3314c05.wgt`, 35 955 912 Bytes, SHA256 C05CA030497581313A941F1CF6061D31940BA3C6E500A6BDB8B62B85C14C4328. `FaTvMain01-signiert.wgt` (= installiertes 450847c) ist nicht überschrieben.
- Paketprüfung: 2208 Commit-Dateien, 2210 im Paket, 0 fehlend, 0 abweichend (Blob-Vergleich), zusätzlich nur author-signature.xml und signature1.xml. Greps (js/html/css/json) auf fetch, WebSocket, http(s)://, eval: je 0. Privilegien (filesystem.read, filesystem.write, externalstorage, tv.inputdevice) unverändert, config.xml blob-gleich mit 450847c. `js/ui/autoplay.js` im Paket und in index.html eingebunden.
- Rückfallpaket: `FaTvMain01-signiert-450847c.wgt`, 35 951 937 Bytes, SHA256 9EA13A5F14621B287052FA18DCE6B19A2E694DC9450B445391B758FE7DE1E021.
- Installation erst nach Freigabe des Benutzers; dann über die bestehende App mit `tizen install -n FaTvMain01-signiert-3314c05.wgt -t GQ65Q95TCTXZG -- C:\Users\boemb\.filmarchivtv\build`.
