# P-013 – Stufenlose Spulkurve, Zeichnen pro Bild, Zeitlabel ohne Spul-Blase

Stand: HEAD 0db6485 + P-013. **Nur Analyse, Code, Tests, Commit. Nicht gebaut, nicht signiert, nicht installiert, App am Fernseher nicht gestartet.** coord/PROTOKOLL.md nicht Teil dieses Commits.

## Ursachen des Ruckelns (Stand a2cd8ce)
1. **Harte Stufen (Hauptursache):** `spulen.js:10–11` (alt) hatte feste Tempi ×20/×60/×250/×520/×900. An den Grenzen (1,2 s, 2,5 s, 4 s, 6 s) sprang das Tempo abrupt, z. B. bei 2,5 s von 60 auf 250 s Film pro Sekunde (Faktor 4). Die Zielposition lief zwar stetig, aber mit Knicken; sichtbar wurde das als Ruck.
2. **Aktualisierungstakt:** `playeransicht.js:91–95` (alt) zeichnete per `setInterval` nur alle 100 ms neu. Bei hohem Tempo (×660 nach 6 s) springt das Ziel pro Takt um ca. 66 s Film, also sichtbar in Schritten statt flüssig.
3. **Tastenwiederholung:** keine Ursache. Wiederholte keydown-Ereignisse werden ignoriert, solange dieselbe Richtung gehalten wird (`spulen.js:41`); das Ziel wird aus der Uhrzeit berechnet, nicht aus den Wiederholungen.
4. **Zeitlabel:** Beim Spulen zeigte zusätzlich die Spul-Blase `.p-blase` (`playeransicht.js:37, 70–73` alt; `app.css:128`: `bottom: 150px`, `border: 2px solid #F2B33D`) die Zeit samt Tempo. Sie war waagerecht auf den Abspielkopf zentriert (`translateX(-50%)`) und lag mit ihrer Unterkante etwa auf Höhe der Leiste. Genau das passt zur Beobachtung „Zeit hinter dem Kopf, mit gelbem Rand, vom Kopf verdeckt“. Das Label `.p-pos` selbst hatte keinen Rand.

## Änderungen
1. **Stufenlose Kurve** – `app/js/player/spulen.js:8–29`
   - Bis 0,4 s nur der kleine Schritt (Antippen = 2 s).
   - Danach s(t) = 2 + A · (t − 0,4)^P, t in Sekunden; Tempo v(t) = A · P · (t − 0,4)^(P−1), beginnt bei 0 und steigt stetig.
   - P = ln(1498/68) / ln(5,6/1,6) ≈ 2,4684; A = 68 / 1,6^P ≈ 21,3132 (`spulen.js:11–12`).
   - `kurve`, `tempoKurve`, `zeitFuerTempo` (`:15–19`), `strecke` (`:22`), `tempo` (`:24`), `stufe` (`:26–29`, zeigt das gerundete Momentantempo, z. B. „×105“; wird derzeit nicht angezeigt, weil die Blase entfernt ist).
   - Unverändert: Loslassen → 500 ms → genau ein seekTo (`steuerung.js`), Notbremse 2 s, keyup-Regel.
2. **Vorlauf/Rücklauf (417/412)** – `steuerung.js:21–23, 102–106, 129`: Start mit ×20; das Ziel läuft ab dem Kurvenzeitpunkt, an dem die Kurve ×20 erreicht, entlang derselben Kurve weiter und beschleunigt also stufenlos. Jeder weitere Druck setzt das Starttempo auf ×60, ×180, ×480 (ohne Sprung der Position), danach beschleunigt die Kurve weiter. Festgelegt wird weiter mit OK.
3. **Zeichnen pro Bild** – `playeransicht.js:87–95`: Selbstplanender Takt; im Zustand „spult“ per `requestAnimationFrame` (ca. 60 Hz), sonst alle 100 ms (beim Spulen ohne rAF alle 16 ms). `playeransicht.js:99`: `clearTimeout`; ein laufendes rAF endet über `offen = false`.
4. **Zeitlabel** – `playeransicht.js:37` (Blase aus dem Aufbau entfernt), `:70–73` alt (Blase zeichnen entfernt). `app.css:124`: `.p-pos` mit `z-index: 2; border: 0;`; `app.css:123`: `.p-punkt` mit `z-index: 1`. Die Position (rechts neben dem Kopf, am Ende links, ohne Überlappung) aus P-012 bleibt, `zeitPlatz` unverändert. Die CSS-Regeln der Blase (`app.css:128–129`) bleiben ungenutzt stehen.

## Kurve
s(t) = 2 + 21,3132 · (t − 0,4)^2,4684 (t ≥ 0,4 s; davor 2 s)

| Halten | Strecke | Tempo |
|---|---|---|
| 1 s | 8,0 s | ×25 |
| 2 s | 70,0 s | ×105 |
| 3 s | 227 s (3,8 min) | ×214 |
| 4 s | 505 s (8,4 min) | ×345 |
| 6 s | 1500 s (25 min) | ×660 |

Nach 1 s sind es 8 s statt vorher 14 s, weil das Tempo jetzt bei 0 beginnt und gleichmäßig steigt.

## Tests
Vorher 161, nachher **170, alle grün** (`node --test tests/*.test.js`, Node v26.15.0). Neu `tests/p013-spulkurve-zeitlabel.test.js` (9 Tests): Kurve stetig/monoton/Tempo ohne Sprünge, Strecken 1/2/3/4/6 s, Schritt pro Bild klein, Halten 6 s mit laufend steigender Tempo-Anzeige und ein seekTo nach 500 ms, 417 mit ×20 und Kurvenbeschleunigung, rAF beim Spulen, keine Blase, kein Rand und z-index am Label, Label ohne Überlappung über die ganze Leiste. Angepasst: `tests/p012-player-technik.test.js`, `tests/player.test.js`.

## Offen
- Am Fernseher nicht geprüft (nicht installiert). Falls dort noch die Blase mit gelbem Rand erscheint, läuft noch die alte Instanz; App beenden und neu öffnen.
