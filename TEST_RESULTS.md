# Testergebnisse

Grundsatz: Nur Dinge eintragen, die wirklich ausgeführt wurden. Simulation und Hardwaretests getrennt.

## 1. Hardwaretests auf dem Fernseher (App-Funktionen)

| Test | Ergebnis |
|---|---|
| Systeminformationen | noch nicht durchgeführt |
| USB-Datenträgererkennung (beide Platten, stabile IDs) | noch nicht durchgeführt |
| Verzeichnis- und Dateiliste, rekursiver Scan | noch nicht durchgeführt |
| Videowiedergabe (AVPlay) von Filme-/Serienplatte | noch nicht durchgeführt |
| Lokaler Speicher (App beenden/neu starten, Standby, TV-Neustart) | noch nicht durchgeführt |
| Dauerhafte Installation (Smart Hub, Neustart, Dev-PC aus, Entwicklermodus aus, Zertifikat) | noch nicht durchgeführt |

## 2. Simulationen und automatisierte Tests

Noch nicht durchgeführt (es gibt noch keinen Code).

## 3. Umgebungsprüfungen (keine App-Tests) – tatsächlich ausgeführt am 13.12.2026

| Prüfung | Ergebnis |
|---|---|
| `Test-Connection 192.168.3.9` (3 Pakete) | erreichbar, 0–1 ms |
| TCP-Verbindung 8001 / 8002 / 26101 | offen / offen / keine Antwort |
| `GET http://192.168.3.9:8001/api/v2/` | HTTP 200; `developerMode=0`, `developerIP=0.0.0.0`, `OS=Tizen`, `PowerState=on`, `networkType=wired`, `firmwareVersion=Unknown` |
| `Find-NetRoute -RemoteIPAddress 192.168.3.9` | Ethernet 2, 192.168.3.52 |
| `Get-NetIPConfiguration` / Adapterliste | keine virtuellen/VPN-Adapter; WLAN/Bluetooth getrennt |
| Suche nach Tizen Studio, sdb, tizen.bat, Extensions | nicht vorhanden |
| Java/Git/Python/Node | Java 21 (+17, 11), Git 2.56.0, Python 3.14.8, Node nicht vorhanden |
| VS Code Erweiterungen | keine Tizen-Erweiterung |

Hinweis: Die Windows-Tests von FilmArchiv (`test_filmarchiv.py`) wurden **nicht** ausgeführt (nur gezählt).
