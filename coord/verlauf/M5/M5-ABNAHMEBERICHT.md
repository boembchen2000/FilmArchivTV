# M5 – Abnahmebericht Wiedergabe und Verlauf

Stand: 14.12.2026, 18:20 (MEZ) · Pinnacle Automation · Auftrag: formale Abnahme M5 (Sprachanruf des Nutzers)

## 1. Ergebnis in Kürze

**M5 gilt NICHT als bestanden.** Der Tag `m5-wiedergabe` wurde **nicht** gesetzt.

- Ein Abnahmekriterium ist nicht erfüllt: **„Autoplay abschaltbar“**. Einen Autoplay-Schalter gibt es nicht. Die App spielt nie von selbst weiter, aber abschalten kann man nichts.
- Die Tests am TV (App-Neustart, Standby, TV-Neustart, echte Wiedergabe) sind **noch offen**. Sie brauchen den Nutzer an der Fernbedienung. Per sdb lässt sich der gespeicherte Verlauf nicht auslesen (siehe Abschnitt 3).
- Die Logik ist automatisiert geprüft und grün: Sicherungsintervall, Wiederherstellung, Standby, Lücken, Formatfehler. Gefunden wurde dabei ein Mangel bei „nächste Folge“ auf der Serienseite (Befund B1).

| Nr. | Test (Wortlaut Nutzer) | Status |
|---|---|---|
| 1 | Positionsspeicherung und Wiederherstellung nach App-Neustart | **nicht durchführbar ohne Nutzer am TV** (Simulation bestanden) |
| 2 | dasselbe nach Standby des TV | **nicht durchführbar ohne Nutzer am TV** (Simulation bestanden) |
| 3 | TV-Neustart mit Wiederherstellung | **nicht durchführbar ohne Nutzer am TV** (Simulation bestanden) |
| 4 | Weiterschauen und nächste Folge bei echten Film- und Seriendateien | **nicht bestanden** (Befund B1); TV-Teil offen |
| 5 | Autoplay abschalten | **nicht bestanden – nicht implementiert** |
| 6 | Lücken in Folgen ohne falsche Sprünge | **bestanden** (automatisiert, echte Lücken aus dem Plattenbestand) |
| 7 | Formatfehler werden verständlich angezeigt | **bestanden** (automatisiert); Beobachtung mit echter Risikodatei am TV offen |

## 2. Stand und Testumgebung

- Repository `C:\Users\boemb\Projekte\FilmArchivTV`, geprüfter Stand **eae41e3**.
- Auf dem TV installiert ist **450847c**. `git diff 450847c eae41e3 -- app` ist leer: Der installierte App-Code ist identisch mit dem geprüften.
- Relevante Commits:
  - 6516bec: Player, kein Autostart, Ende bei TV-Aus, Folgen-Vorauswahl
  - 10130af: Verlauf, Positionen und Liste in wgt-private
  - 60848a0, f581a74: Rückfallschutz, Nutzerdaten-Sperre
  - a2cd8ce, 7c991e8: P-012 und P-013, Player-Bedienung
- Tests: `node --test tests/*.test.js` mit Node v26.15.0.
  - Vorher: 184 Tests, alle grün.
  - Nachher: **191 Tests, 190 bestanden, 0 fehlgeschlagen, 1 „todo“**. Der todo-Test dokumentiert Befund B1 und lässt die Suite nicht scheitern.
- Neue Testdatei: `tests/m5-abnahme.test.js`. Am App-Code wurde nichts geändert.
  - Die Tests laden die echten App-Module: steuerung, playeransicht, app, ansichten, modell, nutzerdaten, speicher.
  - Simuliert werden nur AVPlay (Backend-Attrappe), die Uhr, `visibilitychange` und `tizen.filesystem` (mockfs, nur wgt-private).
  - Datei- und Ordnernamen stammen aus dem echten Plattenbestand (`tests/ui/testdaten.js`), zum Beispiel `SciFi/Bright.mp4`, die Serie „Zoo“, Arcadia S1 mit den Folgen 1, 2, 7 und Blindspot S1 mit den Folgen 1, 7, 10, 14.
- TV: Samsung GQ65Q95TCTXZG, Tizen 5.5, `192.168.3.9:26101`.
  - `sdb connect` und `sdb devices` melden ihn als „device“.
  - `vd_applist` führt FaTvMain01.FilmArchivTV (installiert unter `/opt/usr/home/owner/apps_rw/FaTvMain01/`).

## 3. Was am TV per sdb möglich war (nur lesend)

| Versuch | Ergebnis |
|---|---|
| `sdb devices` / `connect` | erreichbar |
| `sdb shell 0 vd_applist`, `applist` | App vorhanden |
| `sdb pull …/apps_rw/FaTvMain01/data/verlauf-v1.json` | **verweigert**: „You cannot pull files from this path“ |
| `sdb shell ls …` (normale Shell) | keine Ausgabe (Shell beim Retail-TV gesperrt) |
| `sdb capability` | `sdbd_rootperm:disabled`, `log_enable:disabled` (kein dlog) |
| Laufzustand oder Statuszeile der App | per sdb **nicht feststellbar** (`appid2pid`, `vd_getfocusapp` ohne Ausgabe) |

Folgerungen:

- **Kein `was_kill`/`was_execute` ausgeführt.** Ob gerade eingelesen wird, ließ sich nicht prüfen, weil weder die Statuszeile noch Logs lesbar sind. Ein laufendes Einlesen darf nicht gestört werden.
- Ein Neustart per sdb hätte außerdem nichts Beobachtbares geliefert. Die gespeicherte Position ist von außen nicht lesbar.
- Der einzige Weg, den Verlauf technisch vor und nach dem Neustart auszulesen, ist der Web-Inspector (`sdb shell 0 debug FaTvMain01.FilmArchivTV`, PA-10). Dieser Weg startet die App im Debug-Modus neu und braucht deshalb die Zustimmung des Nutzers. Er wurde nicht benutzt.
- Keine Tastendruck-Injektion, kein Standby und kein Neustart per Befehl. Keine Zugriffe auf die USB-Platten, nichts installiert, keine TV-Einstellung geändert.

## 4. Code-Befund: wie M5 umgesetzt ist

- **Sicherungsintervall:**
  - `player/playeransicht.js` (Takt): Solange der Zustand „spielt“ ist, ruft die App **alle 30 s** `app.playerZwischenstand` auf, also `modell.merkePosition`, `nutzerdaten.speichereVerlauf` und schließlich `wgt-private/verlauf-v1.json` (atomar über `.neu`/`.alt`).
  - Beim Beenden sichert die App die exakte Stelle über `app.playerBeendet`. Gründe für ein Beenden sind Stopp/Zurück, Folgenende und TV-Aus (`visibilitychange`).
- **Wiederherstellung:**
  - Die App liest `nutzerdaten.laden()` beim Start.
  - Die Stelle kann über mehrere Wege fortgesetzt werden: Filmdetails („Fortsetzen ab mm:ss“), Startseite (Hero „Weiterschauen“ und Reihe „Weiterschauen“), Serienseite („Fortsetzen: Sx · Fy“) oder Folgenauswahl („Weiter ab …“).
  - Der Player springt zuerst an die Stelle (`seekTo`) und spielt dann.
  - Misslingt der Sprung, beginnt die Wiedergabe von vorn. Die alte Stelle bleibt gespeichert, bis 10 s echter Fortschritt gemessen sind.
- **TV-Aus/Standby:** `steuerung.sichtbarkeit(false)` beendet die Wiedergabe sofort mit dem Grund „tv-aus“ und sichert die Stelle. Danach erscheint der Hinweis „Wiedergabe beendet. Mit OK auf ‚Fortsetzen‘ …“. Es gibt kein automatisches Weiterspielen.
- **Nächste Folge:**
  - Es gibt **keine** Aktion „Nächste Folge“ im Player oder nach dem Folgenende.
  - Die Folgenauswahl wählt die nächste *vorhandene* Folge vor, wenn die zuletzt gesehene zu mehr als 95 % gesehen ist.
- **Autoplay:** Es gibt nicht einmal eine Autoplay-Funktion: „Kein Autostart … nie automatisch weiterspielen“ (`app.js`, `steuerung.js`). Einen Schalter gibt es nicht.
- **Ton/Untertitel** (Inhalt von M5 laut Plan): **nicht implementiert**. `avplay.js` nutzt weder `getTotalTrackInfo` noch `setSelectTrack`.
- **Formatfehler:**
  - `player/formate.js` prüft vorab Container und Codecs (AVI, MKV, AV1, MPEG-4 Part 2, VP9, AC-3/E-AC-3/DTS).
  - AVPlay-Fehler, Zeitüberschreitung und eine fehlende Platte erscheinen als Dialog „Kann nicht abgespielt werden“ mit Klartext und Dateipfad.

## 5. Die 7 Tests im Einzelnen

### Test 1 – Position und Wiederherstellung nach App-Neustart
- **Methode:** Automatisierter Test `M5-1/3`.
  1. `SciFi/Bright.mp4` 125 s abspielen.
  2. Dann **harter Abbruch ohne beenden()**, so wie bei `was_kill`.
  3. Neue App-Instanz auf demselben wgt-private starten.
  4. Filmdetails öffnen und „Fortsetzen ab“ wählen.
- **Beobachtung:**
  - Die Zwischenstände kamen in Abständen von 30,0 bis 31,0 s (mindestens 4 in 125 s).
  - Der Verlust beim Abbruch betrug höchstens ein Intervall (≤ 31 s).
  - Nach dem Neustart zeigte der Knopf „Fortsetzen ab <gesicherte Zeit>“, und der Player rief erst `seekTo(gesicherte Stelle)` auf, dann `play`.
  - Geschrieben wurde nur unter `wgt-private/`.
- **Beleg:** `tests/m5-abnahme.test.js`, Test „M5-1/3“: grün.
- **Status:** **nicht durchführbar ohne Nutzer am TV.** Die Logik ist bestanden (Simulation). Der echte Neustart am TV fehlt (siehe Abschnitt 3).

### Test 2 – dasselbe nach Standby
- **Methode:** Automatisierter Test `M5-2`.
  1. 47 s abspielen.
  2. `visibilitychange` auf hidden setzen.
  3. Nach 60 s wieder sichtbar machen.
- **Beobachtung:**
  - AVPlay wurde geschlossen.
  - Gespeichert wurde genau 47 s (kein Verlust).
  - Nach dem Aufwachen startete keine Wiedergabe von selbst.
- **Beleg:** Test „M5-2“: grün. Dazu der vorhandene Test `player.test.js` „TV-Aus beendet ohne spätere Wiederaufnahme“.
- **Status:** **nicht durchführbar ohne Nutzer am TV** (Simulation bestanden).
- **Offen:** ob Tizen 5.5 beim Standby des Q95T das Ereignis `visibilitychange` tatsächlich liefert, bevor die App angehalten wird.

### Test 3 – TV-Neustart mit Wiederherstellung
- **Methode:** Bei einem harten Neustart (Strom weg oder Neustart ohne Ereignis) gilt dieselbe Lage wie in Test 1 (harter Abbruch). Abgedeckt durch „M5-1/3“. Bei einem Neustart mit Ereignis gilt Test 2.
- **Beobachtung:** wie in Test 1, also höchstens 30 s Verlust.
- **Status:** **nicht durchführbar ohne Nutzer am TV** (Simulation bestanden). Auch `M1-MACHBARKEITSBERICHT.md` Zeile 59 führt „Standby, TV-Neustart“ weiterhin als offen.

### Test 4 – Weiterschauen und nächste Folge (echte Dateinamen)
- **Methode:** Automatisierter Test `M5-4`.
  1. Film „Bright“ 40 s ansehen.
  2. Zoo S1 F1 bis zum Ende ansehen (`onstreamcompleted`).
  3. Startseite und Folgenauswahl prüfen.
- **Beobachtung:**
  - Die Folge gilt als gesehen (Position gleich Dauer).
  - Der Hero „Weiterschauen · zuletzt gesehen“ zeigt den angefangenen Film, nicht die fertige Folge.
  - Die Folgenauswahl wählt die nächste Folge vor, und die neue Folge beginnt am Anfang.
  - Die Filmposition (40 s) bleibt gespeichert.
- **Befund B1 (Mangel):** Siehe Abschnitt 6, Test „M5-Befund B1“ (todo).
  - Nach einer fertig gesehenen Folge zeigt die **Serienseite** „Fortsetzen: S1 · F2“ und auf der Staffelkarte „weiter bei Folge 2“, also die **gesehene** Folge.
  - Der Knopf startet diese Folge von vorn (Position gleich Dauer, deshalb beginnt der Player bei 0). Er bietet nicht die nächste Folge an.
- **Status:** **nicht bestanden** (B1). Der Test mit echter Wiedergabe am TV ist zusätzlich offen.

### Test 5 – Autoplay abschalten
- **Methode:**
  - Codeprüfung: Suche nach Autoplay oder einer Einstellung in `app/js`.
  - Automatisierter Test `M5-5`: nach dem Folgenende 120 s warten.
- **Beobachtung:**
  - Eine Autoplay-Funktion und ein Schalter fehlen.
  - Nach dem Folgenende startet nichts von selbst (bestätigt).
- **Status:** **nicht bestanden – nicht implementiert.** Das Kriterium „Autoplay abschaltbar“ verlangt einen Schalter. Faktisch ist Autoplay immer aus.

### Test 6 – Lücken in Folgen ohne falsche Sprünge
- **Methode:** Automatisierter Test `M5-6` mit echten Lücken aus dem Plattenbestand: Arcadia S1 (Folgen 1, 2, 7) und Blindspot S1 (Folgen 1, 7, 10, 14).
- **Beobachtung:**
  - Die Staffelkarte zeigt „Vorhanden: Folgen 1, 2, 7“.
  - Nach F2 ist F7 vorgewählt (keine Phantom-F3).
  - Nach F7, der letzten Folge, bleibt F7 vorgewählt. Es gibt keinen Sprung in eine andere Staffel oder zum Anfang.
  - Bei Blindspot ist nach F7 die F10 vorgewählt.
- **Status:** **bestanden** (automatisiert). Für die reine Auswahllogik ist eine Bestätigung am TV nicht zwingend.

### Test 7 – Formatfehler verständlich
- **Methode:**
  - Automatisierter Test `M5-7`:
    - AVPlay meldet beim Fortsetzen von `SciFi/Bright.mp4` den Fehler `PLAYER_ERROR_NOT_SUPPORTED_FORMAT`.
    - Platte nicht angeschlossen.
    - `.mkv` und VP9.
  - Dazu die vorhandenen Tests in `player.test.js` (AVI, AV1, MPEG-4 Part 2, AC-3).
- **Beobachtung:**
  - Der Dialog „Kann nicht abgespielt werden“ zeigt: „Diese Datei konnte nicht abgespielt werden (H.264). Die Datei ist evtl. beschädigt oder nutzt ein nicht unterstütztes Format.“ und den Dateipfad. Ein roher Fehlercode erscheint nicht.
  - OK schließt den Dialog. Die gespeicherte Stelle (40 s) bleibt unverändert.
  - Bei fehlender Platte erscheint „Die Filmplatte ist nicht angeschlossen.“ ohne AVPlay-Aufruf.
  - MKV und VP9 erhalten jeweils einen Klartext.
- **Status:** **bestanden** (automatisiert). Mit einer echten nicht abspielbaren Datei am TV noch nicht beobachtet. Die Risiko-Formate aus M1 sind weiterhin offen.

## 6. Befunde und Mängel

| Nr. | Art | Befund | Ort |
|---|---|---|---|
| B1 | FEHLER (M5) | Die Serienseite bietet nach einer fertig gesehenen Folge „Fortsetzen“ dieser Folge an (startet sie von vorn) statt der nächsten Folge. Auch die Staffelkarte zeigt „weiter bei Folge <gesehene>“. | `app/js/ui/ansichten.js` Z. 241–250 (`A.serie`: `letzte` ohne 95-%-Prüfung) |
| B2 | FEHLT (Abnahmekriterium) | Kein Autoplay-Schalter, Autoplay ist überhaupt nicht vorhanden. | – |
| B3 | FEHLT (M5-Inhalt) | Keine Auswahl von Tonspur und Untertitel (`getTotalTrackInfo`/`setSelectTrack` werden nicht genutzt). | `app/js/player/avplay.js` |
| B4 | HINWEIS | Nach einer fertig gesehenen Folge verschwindet die Serie aus „Weiterschauen“ (Startseite). Die nächste Folge wird dort nicht angeboten; erreichbar ist sie nur über die Folgenauswahl. Es gibt keine „Nächste Folge“-Aktion am Folgenende. | `ansichten.js` Z. 66, 112 |
| B5 | HINWEIS | Am TV ist der Verlauf per sdb nicht lesbar (pull verweigert, keine Shell, kein dlog). Für eine technische Vorher/Nachher-Prüfung wäre der Web-Inspector (PA-10) nötig. | – |

Nach den Regeln wurde **nichts am App-Code geändert, nichts gebaut und nichts installiert**. Die Behebung von B1 bis B3 ist eine Entscheidung des Nutzers: Bei B2 und B3 ändert sie freigegebenes Verhalten.

## 7. Offene Punkte – Schrittfolge für den Nutzer am TV

Vorbereitung:

- PC und TV im selben Netz.
- FilmArchiv TV ist geöffnet, und die Statuszeile oben ist leer, es läuft also kein Einlesen.
- Die abgelesenen Zeiten sind die Belege. Am besten fotografiert der Nutzer jeweils den Bildschirm.

**A – App-Neustart (Test 1)**
1. Einen Film öffnen, der noch keine Position hat (Detailseite zeigt „Abspielen“), und mit OK starten.
2. Mindestens 2 Minuten laufen lassen. Dann einmal OK drücken (Pause) und die angezeigte Zeit notieren, z. B. 2:14. Mit OK weiterspielen.
3. Mir sagen: „jetzt neu starten“. Ich führe dann `was_kill` und `was_execute` per sdb aus. Variante ohne PC: Zurück, dann im Dialog „Beenden“ wählen, danach die App neu öffnen.
4. Erwartung: Auf der Startseite steht der Film unter „Weiterschauen“, und die Filmdetails zeigen „Fortsetzen ab …“ höchstens 30 s vor der notierten Zeit. Bei „Beenden“ über Zurück muss die Zeit genau stimmen.
5. „Fortsetzen ab …“ drücken. Erwartung: Die Wiedergabe beginnt an dieser Stelle.

**B – Standby (Test 2)**
1. Eine Serienfolge starten und etwa 1 Minute laufen lassen. Die Zeit notieren (Pause, Zeit ablesen, Weiter).
2. Die Power-Taste kurz drücken (TV geht in Standby) und 1 Minute warten.
3. Den TV einschalten und FilmArchiv TV öffnen, falls sie nicht schon im Vordergrund ist.
4. Erwartung: Es läuft nichts von selbst. Eventuell erscheint der Hinweis „Wiedergabe beendet. Mit OK auf ‚Fortsetzen‘ …“. In der Folgenauswahl steht „Weiter ab <notierte Zeit>“ (±1 s).

**C – TV-Neustart (Test 3)**
1. Einen Film starten und 2 Minuten laufen lassen. Die Zeit notieren.
2. Die Power-Taste der Fernbedienung gedrückt halten, bis der TV neu startet (Samsung-Logo). Alternativ für den härtesten Fall: Während der Wiedergabe den Netzstecker 30 s ziehen.
3. Nach dem Hochfahren die App öffnen.
4. Erwartung: „Fortsetzen ab …“ höchstens 30 s vor der notierten Zeit. Auch Meine Liste und die übrigen Positionen sind noch da. Das Einlesen danach nicht unterbrechen.

**D – Weiterschauen und nächste Folge (Test 4)**
1. Eine Folge einer Serie mit mehreren Folgen in der Staffel starten. Bis kurz vor das Ende spulen und zu Ende laufen lassen.
2. Erwartung: Der Player schließt sich, und nichts startet von selbst (Test 5, Ist-Verhalten). In der Folgenauswahl ist die gesehene Folge mit „✓ Gesehen“ markiert, und die **nächste** Folge ist vorgewählt.
3. Zur Serienseite zurückgehen. Erwartet wird laut Befund B1 „Fortsetzen: <gesehene Folge>“. Bitte bestätigen, ob das so erscheint.
4. Die Startseite öffnen. Ein angefangener Film steht unter „Weiterschauen“, die fertige Folge nicht.

**E – Lücke und Formatfehler (optional, Tests 6 und 7)**
1. Eine Staffel wählen, deren Karte „Vorhanden: Folgen …“ mit Lücke zeigt. Die Folge vor der Lücke zu Ende sehen. Erwartung: Die nächste *vorhandene* Folge ist vorgewählt.
2. Falls eine Datei bekannt ist, die nicht abspielt, diese starten. Erwartung: Der Dialog „Kann nicht abgespielt werden“ erscheint mit Klartext und Dateiname, und OK führt zurück.

Optional, nur mit Zustimmung des Nutzers: Web-Inspector (`sdb shell 0 debug`). Damit ließe sich `verlauf-v1.json` vor und nach jedem Schritt technisch auslesen. Der Debug-Start beendet die laufende App, also nur, wenn kein Einlesen läuft.

## 8. Gesamturteil

**M5 nicht bestanden.**

- Erfüllt (automatisiert):
  - Wiederherstellung mit höchstens einem Sicherungsintervall (30 s) Verlust
  - Lücken ohne falsche Sprünge
  - verständliche Formatfehler
- Nicht erfüllt:
  - Autoplay abschaltbar (B2)
  - nächste Folge auf der Serienseite (B1)
- Ton und Untertitel fehlen (B3).
- Die Tests am TV (App-Neustart, Standby, TV-Neustart, echte Wiedergabe) sind offen und brauchen den Nutzer.

Der Tag `m5-wiedergabe` wird erst gesetzt, wenn alle 7 Punkte bestanden sind.


## Nachtrag 14.12.2026: TV-Test A (App-Neustart)

- 19:01 MEZ: App per sdb neu gestartet (was_kill/was_execute, Antwort "launched"), installierter Stand 450847c.
- Nutzer notierte vor dem Neustart 2:08, nach dem Neustart setzte "Fortsetzen" bei 2:02 ein.
- Verlust 6 s, erlaubt sind hoechstens 30 s (ein Sicherungsintervall).
- **Test 1 (App-Neustart): bestanden am TV.**

## Nachtrag 14.12.2026: TV-Test B (Standby)

- ca. 19:03 MEZ: Folge ca. 1 min abgespielt, Zeit notiert, TV per kurzem Power-Druck in Standby, nach ca. 1 min eingeschaltet, App geoeffnet.
- Nutzer bestaetigt ("stimmt alles"): nichts lief von selbst weiter, "Weiter ab" in der Folgenauswahl entsprach der notierten Zeit. Exakte Zeiten wurden nicht gemeldet.
- **Test 2 (Standby): bestanden am TV.**

## Nachtrag 14.12.2026: TV-Test C (TV-Neustart)

- ca. 19:05 MEZ: Film ca. 2 min abgespielt, Zeit notiert, TV-Neustart per langem Power-Druck (Samsung-Logo), App neu geoeffnet.
- Nutzer bestaetigt: Meine Liste noch vorhanden; Fortsetzen-Position stimmte "bis auf wenige Sekunden" (unter 30 s). Exakte Zeiten wurden nicht gemeldet.
- **Test 3 (TV-Neustart): bestanden am TV.**

## Nachtrag 14.12.2026: TV-Test D (naechste Folge)

- ca. 19:08 MEZ: Folge bis zum Ende abgespielt. Nutzer bestaetigt "alles nach Plan": nichts startete von selbst, Folge als gesehen markiert, naechste Folge vorgewaehlt.
- Befund B1 (Serienseite bietet gesehene Folge zum Fortsetzen an) bleibt laut Code und todo-Test bestehen; Beobachtung am TV noch nicht eindeutig bestaetigt.
- **Test 4: Folgenauswahl am TV bestanden; Gesamtpunkt bleibt wegen B1 nicht bestanden.**

## Zwischenstand Gesamturteil

Tests 1-3 bestanden am TV, 6 und 7 bestanden (automatisiert), 4 wegen B1 und 5 (B2, kein Autoplay-Schalter) nicht bestanden; B3 (Ton/Untertitel) fehlt. M5 gilt damit weiter als **nicht bestanden**, Tag `m5-wiedergabe` nicht gesetzt.

## Abschluss 14.12.2026

- **B1:** Nutzerentscheidung im Telefonat (19:15 MEZ): Das Angebot der zuletzt gesehenen Folge zum Fortsetzen und die Gesehen-Markierung am Folgenende sind gewolltes Verhalten. Kein Fehler, Test 4 damit **bestanden** (TV-Test D ok). Der todo-Test zu B1 bleibt als Dokumentation stehen und wird bei Gelegenheit an das gewollte Verhalten angepasst.
- **B2 Autoplay:** gebaut in P-015 (Commits 3314c05, 1bcd8b4; Zahnrad rechts neben "Meine Liste", Einstellung "Autoplay", Voreinstellung aus, gespeichert in wgt-private/einstellungen-v1.json; Hinweis "Naechste Folge ... Startet in 8 s"). Paket FaTvMain01-signiert-3314c05.wgt am 14.12. 19:28 MEZ installiert. Nutzer-TV-Test 19:41 MEZ: Zahnrad, Umschalten und automatischer Start der naechsten Folge funktionieren. Test 5 **bestanden**.
- **B3 Ton/Untertitel:** auf Nutzerentscheidung aus M5 gestrichen (nur deutsche Dateien mit einer Tonspur).

### Gesamturteil

Tests 1-3 bestanden am TV, 4 bestanden (B1 gewollt), 5 bestanden am TV (P-015), 6 und 7 bestanden (automatisiert). **M5 Wiedergabe und Verlauf: BESTANDEN.** Tag `m5-wiedergabe`.

## Nachtrag 14.12.2026: B1-Test angepasst
- Laut Nutzer ist B1 erledigt und gewolltes Verhalten (die Serienseite bietet die zuletzt gesehene, fertig gesehene Folge zum Fortsetzen an). Der bisherige todo-Test "M5-Befund B1" in tests/m5-abnahme.test.js ist jetzt ein normaler Test, der dieses gewollte Verhalten prüft. Die Suite hat damit kein todo mehr: node --test tests/*.test.js = 228 Tests, 228 bestanden.
