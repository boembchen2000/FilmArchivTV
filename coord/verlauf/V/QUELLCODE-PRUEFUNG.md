# Unabhängige Quellcodeprüfung der M1-Diagnose-App (vor jeder TV-Installation)

Prüfer: Pinnacle Automation (nicht Codex). Datum: 13.12.2026, ca. 18:45 (Europe/Berlin). Geprüfter Stand: Arbeitsbaum nach V-003 (Commit siehe unten), Verzeichnis `systemtest/m1-diagnose/`.

## Umfang

Vollständig gelesen: `config.xml` (10 Zeilen), `index.html` (27), `css/app.css` (30), `js/app.js` (306), `js/player.js` (152), `js/protokoll.js` (38), `js/usbquelle.js` (169), `js/testdateien.js` (34, nur Daten). Tests unter `tests/m1/` ausgeführt: Node v26.15.0, 28 bestanden, 0 fehlgeschlagen.

## Ergebnis: bestanden

- **Keine** Schreib-, Lösch-, Verschiebe-, Umbenenn- oder Kopierfunktion, auch keine ungenutzten Helfer.
- Alle Dateizugriffe sind lesend mit ausdrücklichem Modus `"r"`: `app.js:141` `tizen.filesystem.resolve(pfad, ok, err, "r")`, `usbquelle.js:99` `fs.resolve(label, ok, err, "r")`, `usbquelle.js:153` `fs.openFile(pfad, "r")` (Leseprobe max. 64 KiB, Handle wird in `finally` geschlossen; derzeit von der Oberfläche nicht aufgerufen).
- Sonst nur lesende Aufrufe: `listStorages`, `listFiles`, `toURI`, `readData`, `close`, `systeminfo.getPropertyValue/getCapability`, `webapis.avplay` (open/play/pause/seekTo/setSpeed/stop/close – betrifft nur die Wiedergabe, nicht die Datei).
- Einziges Schreiben: `localStorage.setItem` für den Prüfwert (`protokoll.js:18`, über `app.js:23`) – app-interner Speicher, nicht USB.
- Keine Netzwerkzugriffe (kein XMLHttpRequest, fetch, WebSocket, keine http(s)-Ressourcen); die drei `http://`-Treffer in `config.xml` sind XML-Namespace- bzw. Privileg-Kennungen. `$WEBAPIS/webapis/webapis.js` ist die lokale Samsung-Bibliothek auf dem TV.
- `config.xml`: Privilegien genau `filesystem.read` und `externalstorage` (vom Benutzer freigegeben); kein `access origin`, kein `filesystem.write`, kein `mediastorage`.

## Grep-Prüfung (alle Dateien unter systemtest/m1-diagnose/, Groß-/Kleinschreibung ignoriert)

| Muster | Treffer |
|---|---|
| deleteFile, deleteDirectory, moveTo, copyTo, rename, createFile, createDirectory | 0 |
| .write…(, writeData, writeString, writeBytes, writeBase64, openStream | 0 |
| tizen.content, filesystem.write, mediastorage | 0 |
| Modi "w", 'w', "a", 'a', "rw", 'rw', "rwo", "wa" | 0 |
| unlink, truncate, eval( | 0 |
| .remove…( | 1 – `usbquelle.js:71` `removeStorageStateChangeListener` (meldet nur einen Ereignis-Listener ab, keine Dateioperation) |
| XMLHttpRequest, fetch(, WebSocket, url( | 0 |
| http(s):// | 3 – nur Namespace-/Privileg-URIs in config.xml |

Zusätzlich verhindert `tests/m1/schutz.test.js` (Codex) automatisch, dass solche Muster neu hinzukommen.

## Hinweise (keine Sicherheitsmängel)

- T06 in `js/testdateien.js` enthält einen kurzen DOS-Dateinamen (`TH967D~1.MP4`) aus dem Windows-Scan; auf dem TV existiert dieser Name nicht. T06 ist am TV über den Browser auszuwählen oder die Liste ist vor dem Test zu korrigieren.
- Ob die Plattform `externalstorage` technisch auf Lesen begrenzt, ist nicht belegt (Restrisiko laut m1-privilegien.md); der Code selbst schreibt nicht.
- Vor der Paketierung wird diese Prüfung am exakt verpackten Inhalt (.wgt) wiederholt (gleiche Grep-Liste, Prüfsumme festhalten).

## Nachtrag Paketprüfung (13.12.2026, ca. 18:53)

Unsigniertes Testpaket aus genau den geprüften Quelldateien erstellt (ZIP, außerhalb von Git: C:\Users\boemb\.filmarchivtv\tmp\FaTvDiag01-unsigniert.wgt, SHA256 66BB966197E70FCADC85B57663BAC6D4D7F7B9253C4036A509A471D763736D63, 8 Dateien, identische Größen wie geprüft). Signiertes Paket folgt erst nach der Zertifikatssitzung; dann Grep-Prüfung am signierten .wgt wiederholen.
