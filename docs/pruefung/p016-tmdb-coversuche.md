# P-016 – Stille TMDb-Coversuche in der TV-App (Variante A)

Stand: 1bcd8b4 + P-016. Entscheidung des Benutzers vom 14.12.2026: Die App sucht fehlende Cover im Hintergrund ohne Meldungen bei TMDB. Oben rechts zeigt ein kleines Symbol an, dass gerade gesucht wird. coord/PROTOKOLL.md ist nicht Teil dieses Commits. Nicht installiert, keine Befehle an den TV.

## Änderungen
1. **Suchmodul** – neu `app/js/kern/tmdbsuche.js` (ES5, ohne DOM, Tizen 5.5 / Chromium 69):
   - Netzwerk nur per XHR zu `https://api.themoviedb.org/3` (`/search/movie`, `/search/tv`, language=de-DE) und `https://image.tmdb.org/t/p/`.
   - Verwendet wird nur ein v4-Lesezugriffstoken, ausschließlich als `Authorization: Bearer`-Kopf, nie in der URL. Ein v3-Schlüssel wird nicht verwendet, weil er in der URL stünde (Codex-Befund). Bildanfragen tragen keinen Schlüssel.
   - **Kandidaten**: Filme ohne Windows-Cover (vorab), ohne eingebettetes covr und mit gelesenen Videodaten. Serien, bei denen keine Folge ein Cover hat und alle Folgen gelesen sind.
   - Vorhandene Cover haben immer Vorrang und werden nie überschrieben. Die Ersatzgrafik bleibt, solange es keinen eindeutigen Treffer gibt.
   - **Eindeutigkeit**: Ein Film gilt als Treffer nur bei genau einem Ergebnis mit gleichem normalisiertem Titel (oder Originaltitel) und gleichem Jahr. Ohne Jahr reicht nur ein einziges exakt gleichnamiges Ergebnis. Eine Serie gilt als Treffer nur bei genau einem gleichnamigen Ergebnis. Mehrdeutig oder kein Treffer: kein Bild. Meldet TMDB weitere Ergebnisseiten (`total_pages` > 1), ist Eindeutigkeit nicht belegbar: Platzhalter bleibt.
   - **Bildgrößen**: Film-Poster w342. Serien sind in der App Querformat, daher Hintergrundbild w780, ersatzweise Poster w500. w500 gibt es bei TMDB nur für Poster, nicht für Hintergründe.
   - **Ablage**: `wgt-private/cover/tmdb/f<TMDb-ID>.jpg` bzw. `s<ID>.jpg`, atomar (`.neu` → Prüfung JPEG-Kopf/-Ende → umbenennen).
   - **Cache**: `wgt-private/tmdb/suche-v1.json`, atomar über `speicher.schreibeJson`.
     - Treffer werden ohne Ablauf gemerkt.
     - „Kein/mehrdeutiger Treffer“ wird mit Zeitstempel gemerkt und frühestens nach 30 Tagen erneut gesucht.
     - Ein Treffer, dessen Bilddatei fehlt, wird beim Laden verworfen.
   - **Ablauf**: streng nacheinander, mit 1,2 s Pause und 10 s Zeitlimit je Anfrage, jederzeit abbrechbar.
     - Während Player oder Weiter-Hinweis aktiv sind, ruht die Suche in 5-s-Schritten. Geprüft wird vor jedem Titel, vor jeder Anfrage, vor jedem Schreiben (Bild und Cache, auch „kein Treffer“) und vor jedem Modell-Update; ein offenes Update folgt erst nach der Wiedergabe. Beginnt die Wiedergabe während einer Anfrage, wird sie abgebrochen (xhr.abort, Prüfung alle 0,5 s) und danach wiederholt.
     - Offline, Zeitlimit, 429, 401/403 und 5xx beenden den Lauf still. Solche Fehler werden nicht gemerkt, der nächste Start versucht es erneut.
     - Es gibt keine Meldung, keinen Dialog und keine Konsolenausgabe mit Schlüssel oder URL.
2. **Schlüssel-Vorlage** – neu `app/js/kern/tmdb-schluessel.js`: im Repository nur `var schluessel = null;`. Ohne Schlüssel ist die Funktion still aus und sendet keine einzige Anfrage. `.gitignore` erhält Ausnahmen nur für diese zwei Quelltextdateien, weil die Regel `tmdb*` sie sonst ausschließen würde. Die Regeln für die Schlüsseldateien bleiben unverändert.
3. **Paketbau** – neu `tools/paket-bauen.ps1`:
   - `git archive` (nur app/) in den Build-Ordner außerhalb des Repositorys.
   - Der Build-Ordner muss außerhalb des Repositorys liegen (sonst Abbruch).
   - Dort, und nur dort, wird ein v4-Token aus der lokalen Schlüsseldatei programmatisch in `js/kern/tmdb-schluessel.js` eingesetzt. Ein v3-Schlüssel wird nicht eingesetzt. `tmdb-key.dpapi` wird nie gelesen.
   - Die Zwischenordner (Quelle mit Schlüssel, Zip, Ausgabe) werden danach gelöscht; übrig bleibt nur das signierte Paket.
   - `tizen package` mit Profil FilmArchivTV und leerer Standardeingabe. Eine Kennwortabfrage bricht ab.
   - Ausgegeben werden nur das Format des Schlüssels, Pfad, Größe und SHA256.
4. **Paketprüfung** – neu `tools/paket-pruefen.ps1`:
   - Blob-Vergleich gegen den Commit. Nur `js/kern/tmdb-schluessel.js` darf abweichen, nur die zwei Signaturdateien dürfen zusätzlich vorhanden sein.
   - Netz-Grep: Adressen nur in `tmdbsuche.js` und nur für die zwei Hosts; kein fetch, WebSocket, sendBeacon, EventSource, eval oder new Function.
   - config.xml gegen den Basis-Commit: genau drei Zeilen hinzugefügt, keine entfernt.
   - Schlüssel höchstens in der einen Paketdatei. In Git kein Treffer in allen Commits, Index, Arbeitsbaum und `git log -p`. Das Suchmuster geht nur über die Standardeingabe an git. Es werden nur Zähler und Dateinamen ausgegeben, keine URLs.
   - Der entpackte Prüfbestand wird am Ende (finally) gelöscht.
5. **Einbindung** – `app/js/start.js`:
   - Startet die Suche 5 s nach Abschluss oder Abbruch des Einlesens, und erneut nach jedem Einlesen.
   - Stoppt sie sofort, sobald ein neues Einlesen angefordert wird (auch bei MOUNTED vor dem verzögerten Start), und bei Plattenwechsel.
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
- `node --test tests/*.test.js`: **228 Tests, 227 bestanden, 0 fehlgeschlagen, 1 todo** (B1 unverändert) – seit 14.12.2026 ist der B1-Test ein normaler Test des gewollten Verhaltens: **228 von 228 grün, kein todo**. Das sind alle 205 bisherigen Tests plus 23 neue in `tests/p016-tmdb-coversuche.test.js`.
- Netzwerk ausschließlich über ein XHR-Mock. Abgedeckt:
  - eindeutig, mehrdeutig, kein Treffer;
  - Vorrang vorhandener Cover;
  - Cache für Treffer und für „kein Treffer“ (30 Tage), verwaister Cache-Eintrag;
  - offline/Zeitlimit, 5xx, 401, 429;
  - kaputtes Bild;
  - fehlender Schlüssel und v3-Schlüssel (kein XHR), v4-Token nur im Kopf;
  - weitere Ergebnisseiten → mehrdeutig; Wiedergabe zwischen Suche und Bildabruf → warten, kein Update während der Wiedergabe;
  - Schalter aus, Speicherung, Kompatibilität mit P-015;
  - Symbol an/aus, Wiedergabe hat Vorrang, Abbruch;
  - config.xml, Netz-/ES5-/CSS-Regeln.
- Testschlüssel sind erfundene Platzhalter. Der echte Schlüssel kommt in keinem Test vor.

## Vorschau
Edge, Vorschau-Weg `tests/ui/vorschau.html` (nur Darstellung, nicht der TV), `C:\Users\boemb\.filmarchivtv\vorschau-p016\`:
- `start-ohne-suche.png`, `start-tmdb-symbol.png` (#tmdb=1, Symbol vor „Filme“)
- `zahnrad-fokus.png`
- `overlay-autoplay-fokus.png`, `overlay-coversuche-fokus.png`, `overlay-coversuche-aus.png`

## Codex-Prüfung Runde 1 (Diff 1bcd8b4..68fa500): KEINE FREIGABE – Korrekturen
| Befund | Korrektur |
|---|---|
| SICHERHEIT paket-pruefen.ps1: entpacktes Paket und muster.tmp bleiben liegen | Prüfbestand im finally gelöscht; Muster nur über Standardeingabe an git, keine Musterdatei |
| SICHERHEIT paket-bauen.ps1: Build-Pfad im Repository möglich | Abbruch, wenn der Build-Ordner im Repository liegt; Zwischenordner werden gelöscht |
| SICHERHEIT tmdbsuche.js: v3-Schlüssel in der URL | Nur noch v4 im Authorization-Kopf. Die lokale Schlüsseldatei enthält einen v3-Schlüssel: er wird nicht eingesetzt, die Coversuche ist im Paket still aus, bis ein v4-Lesezugriffstoken vorliegt |
| SICHERHEIT paket-pruefen.ps1: volle URLs bei Verstößen | Nur Dateiname und Trefferzahl |
| FEHLER tmdbsuche.js: Beschäftigung nur vor jedem Titel | Zusätzlich vor Bildabruf, Schreiben und Modell-Update; offenes Update nach der Wiedergabe |
| FEHLER start.js: Suche läuft bei MOUNTED bis zum verzögerten Einlesen | tmdbStoppen() in einlesenNeu() |
| HINWEIS tmdbsuche.js: Eindeutigkeit nur auf Seite 1 | Weitere Seiten → Platzhalter |

## Codex-Nachprüfung P-017 (Diff 68fa500..b6dd702): KEINE FREIGABE – Korrekturen
| Befund | Korrektur |
|---|---|
| SICHERHEIT Build-Pfad nur lexikalisch geprüft | Nur absoluter lokaler Pfad (Laufwerk, kein UNC, nicht relativ); Ordner aufgelöst, Reparse Points im ganzen Pfad abgelehnt, nicht im Repository, nicht in einem Git-Arbeitsbaum (git rev-parse); danach nur der aufgelöste Pfad. Gegenproben: Pfad im Repo, relativer Pfad und Junction werden abgelehnt |
| SICHERHEIT paket-pruefen.ps1 gibt URL-Teile und config.xml-Zeilen aus | Nur Trefferzahlen je fest erlaubtem Host; config.xml nur Zähler und „genau die drei erwarteten Zeilen: ja/nein“; Privilegnamen nur nach festem Muster |
| FEHLER laufende Anfrage und Cache-Schreiben während der Wiedergabe | xhr.abort beim Wiedergabestart und Wiederholung danach; Cache-Schreiben wartet auf das Ende der Wiedergabe |
| HINWEIS git-Fehler als null Treffer | Exitcodes ausgewertet: rev-list/ls-files/log nur 0, grep nur 0/1, sonst NICHT BESTANDEN |

## Codex-Nachprüfung P-018 (Diff b6dd702..5426394): KEINE FREIGABE – Korrekturen
| Befund | Korrektur |
|---|---|
| SICHERHEIT Netzlaufwerke, Laufwerkswurzel, git-Fehler als freier Pfad | Vor New-Item: DriveInfo.DriveType muss Fixed sein; Laufwerkswurzeln (C:\\) abgelehnt; git rev-parse: Exit 0 = Arbeitsbaum → Abbruch, jeder andere Fehler als „not a git repository“ → Abbruch. Gegenproben C:\\ und Z:\\x abgelehnt |
| FEHLER Cache-Schreiben bei Abbruch während der Wiedergabe | Abgebrochen und Wiedergabe aktiv: Cache wird nicht geschrieben (nächster Lauf sucht erneut) |
| FEHLER Zeilenkommentar verschluckte den Fehlerhandler | Kommentar in eigene Zeile, .then(null, …) wieder aktiv; Test: Cache-Schreibfehler beendet den Lauf nicht |
| HINWEIS grep-Exitcodes | -notin @(0, 1) |

## Offene Punkte
- Für eine aktive Coversuche wird ein TMDB-v4-Lesezugriffstoken („API Read Access Token“) in der lokalen Schlüsseldatei benötigt.
- Verhalten von XHR/CORS unter der Tizen-WRT am echten TV (access origin + internet) ist erst nach Installation belegbar.
- Staffel- und Folgenbilder erhalten keine TMDb-Cover, nur Film- und Serientitel.
- Titel mit mehrdeutigem Namen (Remakes ohne Jahr, gleichnamige Serien) bleiben absichtlich beim Platzhalter.

## Nachtrag: Bau, Paketprüfung und Codex-Ergebnis (Stand 659d3f8)
- Paket: `C:\Users\boemb\.filmarchivtv\build\FaTvMain01-signiert-659d3f8.wgt`, 35 965 075 Bytes, SHA256 `D30D2AAD4135B1BEAF8EE23E50E8C960E4D6B5B94CF9B0F59B3AFBABD48D8241`. Profil FilmArchivTV ohne Kennwortabfrage. Nicht installiert.
- Schlüssel: Die lokale Schlüsseldatei enthält einen v3-API-Key (32 Hex-Zeichen). Er wird nicht eingesetzt, deshalb ist die Coversuche im Paket still aus, bis ein v4-Lesezugriffstoken vorliegt. Der Schlüssel steht weder im Repository noch im Paket (Prüfung: 61 Commits, Index, Arbeitsbaum, `git log -p`: 0 Treffer).
- `tools/paket-pruefen.ps1 -Commit 659d3f8 -Basis 1bcd8b4`: **BESTANDEN**.
  - 2210 Dateien wie im Commit, 0 fehlend, 0 abweichend, nur die zwei Signaturdateien zusätzlich.
  - Netzadressen nur in tmdbsuche.js: api.themoviedb.org 3, image.tmdb.org 3, unzulässig 0.
  - fetch, WebSocket, sendBeacon, EventSource, eval und new Function: jeweils 0.
  - config.xml: genau die drei erwarteten Zeilen hinzugefügt, nichts entfernt.
- Probe vom PC (nur Status): `/3/configuration` HTTP 200, ACAO `*`; Bildserver HTTP 200, ACAO `*`; CORS-Preflight für den Authorization-Kopf HTTP 200, Authorization erlaubt.
- Codex-Prüfungen:
  - P-016 (68fa500): keine Freigabe.
  - P-017 (b6dd702): keine Freigabe.
  - P-018 (5426394): keine Freigabe.
  - **P-019 (659d3f8): FREIGABE.** Ein Hinweis bleibt für später: New-Item läuft vor der Reparse-Point-Prüfung. Codex sieht darin kein Installationshindernis.
  - Credits laut Rollout: 666.4486 → 666.4486, also kein messbarer Verbrauch.
