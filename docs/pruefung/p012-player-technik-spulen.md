# P-012 – Abspielzeit neben dem Abspielkopf, Technik-Knopf entfernt, schnelleres Vorspulen

Stand: HEAD 47dc7fb (P-011) + P-012. Alle Punkte vom Nutzer freigegeben.

## Änderungen pro Punkt
8. **Abspielzeit neben dem Kopf**
   - `app/js/player/playeransicht.js:37`: `.p-pos` sitzt jetzt im Balken (`.p-balken`) direkt nach dem Punkt; in `.p-zeiten` steht nur noch die Dauer (rechts).
   - `playeransicht.js:14–24`: neue reine Funktion `zeitPlatz(anteil, balkenBreite, textBreite)`: linke Kante in px = Kopf + 26 px (halber Punkt 14 + Ring 6 + Luft 6); passt die Zeit dort nicht mehr in den Balken, steht sie links neben dem Kopf (Kopf − 26 px − Textbreite, nie < 0).
   - `playeransicht.js:64–68` (`zeichne`): Position bei jedem Zeichnen aus demselben Anteil wie der Punkt (bei Spulen also das Spulziel); gemessen über `offsetWidth`, Ersatzmaße 1728 px / geschätzte Textbreite.
   - `app/css/app.css:124`: `.p-pos` position:absolute, senkrecht mittig auf dem Balken, dunkle Hinterlegung rgba(11,11,14,.82), 30 px fett, tabular-nums; `app.css:125`: `.p-zeiten` justify-content:flex-end. Chromium-69-tauglich (kein gap/inset), left in px.
9. **Technik-Knopf entfernt** – `app/js/ui/ansichten.js:191` (Knopf samt Handler) und die nur über ihn sichtbare Zeile `#technik` (Codec/Auflösung/Bildpunkte, `ansichten.js:205` alt) entfernt. Die Knöpfe werden weiter aus `knoepfe` nummeriert (`data-f="0-s"`, `laengen`), dadurch bleibt die Fokusreihenfolge lückenlos (Abspielen bzw. Fortsetzen/Von vorn, dann Merkliste). Formatangaben stehen weiter in den Tags der Detailseite.
10. **Vorspulen**
   - `app/js/player/spulen.js:7–12`: Halten ab 0,4 s; Stufen ×20 ab 0,4 s, ×60 ab 1,2 s, ×250 ab 2,5 s, ×520 ab 4 s, ×900 ab 6 s. Die Vorgabe (×180 ab 2,5 s, ×480 ab 4 s) ergab nur 6,1 min nach 4 s und 22 min nach 6 s; deshalb ×250/×520. Ergebnis: 1 s → 14 s, 2 s → 66 s, 4 s → 7,9 min, 6 s → 25,2 min. Antippen bleibt 2 s.
   - `app/js/player/steuerung.js:8–9`: `NOTBREMSE` = 2000 ms, `FESTLEGEN` = 500 ms (vorher 900).
   - `steuerung.js:23` und `:144`: nach dem ersten keyup im Player gilt keyup als verlässlich; `steuerung.js:127–128`: die Zeitgrenze greift nur, solange noch kein keyup kam (Notbremse 2 s statt 700 ms).
   - `steuerung.js:21`: Vorlauf/Rücklauf (417/412) `SUCHLAUF` = [20, 60, 180, 480], Start ×20, jeder weitere Druck eine Stufe höher.
   - `steuerung.js:138`: Sprung 500 ms nach dem Loslassen; weiterhin genau ein seekTo pro Spulvorgang.

## Tests
Vorher 150, nachher **161, alle grün** (`node --test tests/*.test.js`, Node v26.15.0). Neu: `tests/p012-player-technik.test.js` (11 Tests: Spulstrecken 1/2/4/6 s, Halten mit Wiederholung + Sprung nach 500 ms + ein seekTo, Antippen, Halten ohne Wiederholungen mit keyup nach 3 s, Notbremse, 417/412 mit ×20, Zeitposition Mitte/Rand, Aufbau/CSS/ES5, Technik weg, Fokusreihenfolge). Angepasst: `tests/player.test.js` (Stufennamen), `tests/schritt5-korrekturen.test.js` (Kommentar 500 ms).

## Hinweise
- Notbremse setzt wie bisher auf den Zeitpunkt der letzten Taste zurück (ergibt einen kleinen Schritt), nur jetzt nach 2 s.
- Ob der Fernseher beim Halten Wiederholungen oder nur keyup schickt, ist am Gerät nicht gemessen; beide Fälle sind abgedeckt.
- coord/PROTOKOLL.md nicht Teil dieses Commits.
