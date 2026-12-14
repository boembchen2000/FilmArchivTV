# P-014 – Statuszeile, Platten ab-/anstecken, kein unvollständiges Einlesen speichern, Ersatzgrafik ohne Titelbild

Stand: 7c991e8 + P-014. Freigabe des Benutzers: „Korrekturen vorbereiten und testen und installieren“. coord/PROTOKOLL.md nicht Teil dieses Commits.

## Ausgangslage (Analyse PA-30)
- Statuszeile blieb nach dem Einlesen dauerhaft stehen: `start.js:105` (alt) ließ jeden Text mit „wiederverwendet“ stehen; seit 383f38c hängt `einlesen.js` diesen Zusatz an jede Statuszeile an. Regress seit 383f38c (in 3cf5661/ed94161 wurde geleert).
- „Einlesen fehlgeschlagen: Invalid path“ (TV 05:59 nach Ab-/Anstecken): Die Platten wurden nur einmal beim Start ermittelt (`listStorages`), es gab keinen Storage-Listener. Ein Fehler von `resolve`/`wurzelOrdner` oder ein synchron geworfener `openFile`-Fehler brach das ganze Einlesen ab.
- Ein verkürzter Scan (Ordner nicht lesbar) wurde als neuer Stand gespeichert.
- Titel ohne Titelbild zeigten einen bunten Farbverlauf-Platzhalter.

## Änderungen
1. **Statuszeile** – `app/js/start.js:99`: `BLEIBT = /Fehler|nicht gespeichert|nicht lesbar|unvollständig|nicht mehr erreichbar|Ersatzweg/` (ohne „wiederverwendet“). Nach erfolgreichem Einlesen wird geleert; echte Fehler, Ersatzweg und unvollständig gelesene Platten bleiben stehen. `app/js/ui/app.js:60, 149–150`: der Text übersteht einen Neuaufbau der Ansicht.
2. **Storage-Listener** – `app/js/start.js:104–158`:
   - `einlesenStarten()` (:104): jeder Lauf hat eine Nummer; ein neuerer Lauf oder ein Abbruch macht ihn ungültig (`abbruch()` liefert true, seine Meldungen werden ignoriert).
   - `einlesenNeu(ms)` (:126): bricht ab und startet erst neu, wenn der alte Lauf beendet ist (nie zwei Läufe gleichzeitig), entprellt.
   - `plattenAenderung(s)` (:137): nur `type === "EXTERNAL"`. MOUNTED → „Platte angeschlossen – wird eingelesen …“, Neustart nach 2 s Ruhe. Sonst (REMOVED/UNMOUNTABLE) → laufendes Einlesen abbrechen, Platte aus der Zuordnung nehmen (Wiedergabe meldet „nicht angeschlossen“), dezenter Hinweis „Platte entfernt“; lief ein Einlesen, wird die übrige Platte nach 3 s fertig eingelesen.
   - Anmeldung (:156) nur, wenn `tizen.filesystem.addStorageStateChangeListener` vorhanden ist, in try/catch. Kein neues Privileg in config.xml (Recherche: Methode gehört zu `filesystem.read`, das bereits vorhanden ist; fehlt sie oder wird sie verweigert, verhält sich die App wie bisher).
   - Windows-Cover-Zuordnung wird nur einmal geladen und von jedem Lauf wiederverwendet.
3. **Kein unvollständiges Einlesen speichern** – `app/js/kern/einlesen.js`:
   - `unvollstaendig(scan, vorher)` (:21, Grenzen :16): Abbruch der Dateisuche, Lesefehler (`scan.fehler`) oder Dateizahl unter 80 % des alten Stands (ab 20 alten Dateien).
   - :93: In diesen Fällen bei bekannter Platte nichts speichern, keinen Teilstand melden, keine MP4 lesen; der bisherige Eintrag bleibt (auch in der Anzeige). Hinweis „<Platte> unvollständig gelesen – bisheriger Stand bleibt (<Grund>)“ in der Statuszeile. Erst-Scan mit Lesefehlern wird weiter gespeichert (Teilstand besser als nichts), mit Hinweis.
   - :74: `wurzelOrdner`-Fehler je Platte abgefangen („Platte nicht lesbar (…)“), :88: `scanne`-Ablehnung (Wurzel nicht erreichbar) je Platte abgefangen – die andere Platte wird gelesen.
   - :176: `extrahiere` in `Promise.resolve().then(…)`: ein synchron geworfener `openFile`-Fehler bleibt bei der Datei. :181: nach 10 Lesefehlern in Folge gilt die Platte als nicht mehr erreichbar; die MP4-Phase dieser Platte endet („nicht mehr erreichbar – Lesen abgebrochen“). Die Dateiliste ist dann vollständig, der Fortschritt wird gesichert (:200), nicht gelesene Dateien folgen beim nächsten Lauf.
4. **Ersatzgrafik** – `app/js/ui/ansichten.js:11` `ersatz(titel, unter)` für `poster()` und `kachel()`; `app/css/app.css:79–89`: dunkle Fläche (Verlauf #26262e → #101013), Bernstein-Leiste oben (#f2b33d), Wiedergabe-Symbol in Bernstein, Titel weiß (Poster höchstens 3, Kachel höchstens 2 Zeilen, dann „…“), Untertitel #b9b9c2. Reines HTML/CSS, keine Bilddateien. Größen von Poster (hochkant 210×315) und Kachel (quer) und die Fokusregel unverändert. Filmdetailseite und Folgenliste (eigene Platzhalter) unverändert.

## Tests
Vorher 170, nachher **184, alle grün** (`node --test tests/*.test.js`, Node v26.15.0). Neu `tests/p014-platten-status-ersatz.test.js` (14 Tests): Statuszeile geleert/bleibt bei Fehlern, Listener (Abziehen → Abbruch + Hinweis, Anstecken → genau ein neuer Lauf nach Ende des alten, kein Doppellauf, INTERNAL ignoriert), Lesefehler/Dateizahl-Rückgang/Abbruch → alter Eintrag bleibt, „Invalid path“ bei Erkennung und Scan, synchroner openFile-Fehler, Ersatzgrafik HTML und CSS, ES5. Angepasst: `tests/p011-fokus-auffrischen.test.js` (Erwartung „wiederverwendet hält die Statuszeile fest“ umgekehrt).

Optische Vorschau (Edge, nur Darstellung der CSS, nicht der TV): `C:\Users\boemb\.filmarchivtv\vorschau-p014\ersatz.png`.

## Offen / nicht geprüft
- Verhalten des Storage-Listeners am echten TV (Ereignisfolge beim Ab-/Anstecken) nur simuliert.
- Ob der neueste Film („Die Pute von Panem …“) ein eingebettetes Cover hat, ist nicht geprüft (Filmplatte nicht am PC). Ohne Cover zeigt er jetzt die Ersatzgrafik.
