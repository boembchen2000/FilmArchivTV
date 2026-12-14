# P-016 – Stille TMDb-Coversuche in der TV-App (Variante A)

Stand: 1bcd8b4 + P-016. Entscheidung des Benutzers vom 14.12.2026: Die App sucht fehlende Cover im Hintergrund ohne Meldungen bei TMDB. Oben rechts zeigt ein kleines Symbol an, dass gerade gesucht wird. coord/PROTOKOLL.md ist nicht Teil dieses Commits. Nicht installiert, keine Befehle an den TV.

## Änderungen
1. **Suchmodul** – neu `app/js/kern/tmdbsuche.js` (ES5, ohne DOM, Tizen 5.5 / Chromium 69):
   - Netzwerk nur per XHR zu `https://api.themoviedb.org/3` (`/search/movie`, `/search/tv`, language=de-DE) und `https://image.tmdb.org/t/p/`.
   - Ein v3-Schlüssel wird nur an API-Aufrufe als Parameter angehängt. Ein v4-Token geht als `Authorization: Bearer`-Kopf, nie in die URL. Bildanfragen tragen keinen Schlüssel.
   - **Kandidaten**: Filme ohne Windows-Cover (vorab), ohne eingebettetes covr und mit gelesenen Videodaten. Serien, bei denen keine Folge ein Cover hat und alle Folgen gelesen sind.
   - Vorhandene Cover haben immer Vorrang und werden nie überschrieben. Die Ersatzgrafik bleibt, solange es keinen eindeutigen Treffer gibt.
   - **Eindeutigkeit**: Ein Film gilt als Treffer nur bei genau einem Ergebnis mit gleichem normalisiertem Titel (oder Originaltitel) und gleichem Jahr. Ohne Jahr reicht nur ein einziges exakt gleichnamiges Ergebnis. Eine Serie gilt als Treffer nur bei genau einem gleichnamigen Ergebnis. Mehrdeutig oder kein Treffer: kein Bild.
   - **Bildgrößen**: Film-Poster w342. Serien sind in der App Querformat, daher Hintergrundbild w780, ersatzweise Poster w500. w500 gibt es bei TMDB nur für Poster, nicht für Hintergründe.
   - **Ablage**: `wgt-private/cover/tmdb/f<TMDb-ID>.jpg` bzw. `s<ID>.jpg`, atomar (`.neu` → Prüfung JPEG-Kopf/-Ende → umbenennen).
   - **Cache**: `wgt-private/tmdb/suche-v1.json`, atomar über `speicher.schreibeJson`.
     - Treffer werden ohne Ablauf gemerkt.
     - „Kein/mehrdeutiger Treffer“ wird mit Zeitstempel gemerkt und frühestens nach 30 Tagen erneut gesucht.
     - Ein Treffer, dessen Bilddatei fehlt, wird beim Laden verworfen.
   - **Ablauf**: streng nacheinander, mit 1,2 s Pause und 10 s Zeitlimit je Anfrage, jederzeit abbrechbar.
     - Während Player oder Weiter-Hinweis aktiv sind, ruht die Suche in 5-s-Schritten.
     - Offline, Zeitlimit, 429, 401/403 und 5xx beenden den Lauf still. Solche Fehler werden nicht gemerkt, der nächste Start versucht es erneut.
     - Es gibt keine Meldung, keinen Dialog und keine Konsolenausgabe mit Schlüssel oder URL.
2. **Schlüssel-Vorlage** – neu `app/js/kern/tmdb-schluessel.js`: im Repository nur `var schluessel = null;`. Ohne Schlüssel ist die Funktion still aus und sendet keine einzige Anfrage. `.gitignore` erhält Ausnahmen nur für diese zwei Quelltextdateien, weil die Regel `tmdb*` sie sonst ausschließen würde. Die Regeln für die Schlüsseldateien bleiben unverändert.
3. **Paketbau** – neu `tools/paket-bauen.ps1`:
   - `git archive` (nur app/) in den Build-Ordner außerhalb des Repositorys.
   - Dort, und nur dort, wird der Schlüssel aus der lokalen Schlüsseldatei programmatisch in `js/kern/tmdb-schluessel.js` eingesetzt. `tmdb-key.dpapi` wird nie gelesen.
   - `tizen package` mit Profil FilmArchivTV und leerer Standardeingabe. Eine Kennwortabfrage bricht ab.
   - Ausgegeben werden nur das Format des Schlüssels, Pfad, Größe und SHA256.
4. **Paketprüfung** – neu `tools/paket-pruefen.ps1`:
   - Blob-Vergleich gegen den Commit. Nur `js/kern/tmdb-schluessel.js` darf abweichen, nur die zwei Signaturdateien dürfen zusätzlich vorhanden sein.
   - Netz-Grep: Adressen nur in `tmdbsuche.js` und nur für die zwei Hosts; kein fetch, WebSocket, sendBeacon, EventSource, eval oder new Function.
   - config.xml gegen den Basis-Commit: genau drei Zeilen hinzugefügt, keine entfernt.
   - Schlüssel nur in der einen Paketdatei. In Git kein Treffer in allen Commits, Index, Arbeitsbaum und `git log -p`. Es werden nur Zähler ausgegeben.
5. **Einbindung** – `app/js/start.js`:
   - Startet die Suche 5 s nach Abschluss oder Abbruch des Einlesens, und erneut nach jedem Einlesen.
   - Stoppt sie vor einem neuen Einlesen und bei Plattenwechsel.
   - Reicht das gefundene Bild über `modell.baue(..., { tmdbBild })` weiter und frischt die Ansicht mit `neuesModell(m, true)` auf. Es gibt keinen Neuaufbau und keinen Fokusverlust; neue Cover erscheinen gedrosselt etwa alle 3 s.
   - `app/js/ui/modell.js`: TMDb-Bild nur, wenn kein eigenes Bild vorhanden ist. `lokaleUri` lässt nur `wgt-private/cover/tmdb/<Name>` zu.
   - `app/index.html`: beide neuen Skripte nach nutzerdaten.js, vor der Oberfläche.
6. **Symbol** – `app/js/ui/app.js`, `app/css/app.css`:
   - Kleine Lupe in Bernstein #F2B33D, sanft pulsierend (nur `opacity`, 1,8 s), direkt links vor der Plattenanzeige in `.status`.
   - Nur während eines Laufs vorhanden. Wird ohne Neuaufbau eingefügt bzw. entfernt, `aria-hidden`, nicht fokussierbar. Die Navigation hat unverändert 6 Einträge.
7. **Schalter** – Einstellungs-Overlay:
   - Zweite Zeile „Cover automatisch suchen“ (An/Aus, Voreinstellung An). ▲/▼ wechselt die Zeile, OK schaltet um.
   - Gespeichert in `wgt-private/einstellungen-v1.json` (Eintrag `coverSuche`) neben `autoplay`.
   - Ausschalten bricht einen laufenden Lauf sofort ab. Einschalten startet die Suche nach 1 s.
   - Darunter der Quellenhinweis: „Dieses Produkt verwendet die TMDB-API, ist aber nicht von TMDB unterstützt oder zertifiziert.“
8. **config.xml** – nur hinzugefügt: `http://tizen.org/privilege/internet`, `<access origin="https://api.themoviedb.org" subdomains="false"/>`, `<access origin="https://image.tmdb.org" subdomains="false"/>`. Kein Platzhalter. Dokumentiert in `docs/fachlich/m1-privilegien.md` (Nachtrag P-016, „Nutzerentscheidung 14.12.2026“).

Unverändert: Autoplay, Wiedergabeposition, Weiterschauen, Standby, das freigegebene Design außer Symbol und Schalter, sowie die USB-Nutzung (nur lesend).

## Tests
- `node --test tests/*.test.js`: **225 Tests, 224 bestanden, 0 fehlgeschlagen, 1 todo** (B1 unverändert). Das sind alle 205 bisherigen Tests plus 20 neue in `tests/p016-tmdb-coversuche.test.js`.
- Netzwerk ausschließlich über ein XHR-Mock. Abgedeckt:
  - eindeutig, mehrdeutig, kein Treffer;
  - Vorrang vorhandener Cover;
  - Cache für Treffer und für „kein Treffer“ (30 Tage), verwaister Cache-Eintrag;
  - offline/Zeitlimit, 5xx, 401, 429;
  - kaputtes Bild;
  - fehlender Schlüssel (kein XHR), v4-Token nur im Kopf;
  - Schalter aus, Speicherung, Kompatibilität mit P-015;
  - Symbol an/aus, Wiedergabe hat Vorrang, Abbruch;
  - config.xml, Netz-/ES5-/CSS-Regeln.
- Testschlüssel sind erfundene Platzhalter. Der echte Schlüssel kommt in keinem Test vor.

## Vorschau
Edge, Vorschau-Weg `tests/ui/vorschau.html` (nur Darstellung, nicht der TV), `C:\Users\boemb\.filmarchivtv\vorschau-p016\`:
- `start-ohne-suche.png`, `start-tmdb-symbol.png` (#tmdb=1, Symbol vor „Filme“)
- `zahnrad-fokus.png`
- `overlay-autoplay-fokus.png`, `overlay-coversuche-fokus.png`, `overlay-coversuche-aus.png`

## Offene Punkte
- Verhalten von XHR/CORS unter der Tizen-WRT am echten TV (access origin + internet) ist erst nach Installation belegbar.
- Staffel- und Folgenbilder erhalten keine TMDb-Cover, nur Film- und Serientitel.
- Titel mit mehrdeutigem Namen (Remakes ohne Jahr, gleichnamige Serien) bleiben absichtlich beim Platzhalter.
