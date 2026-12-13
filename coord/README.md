# coord/ – Kommunikation Pinnacle Automation (Grok Bot) ⇄ Codex

Gilt **ausschließlich für FilmArchivTV** (`C:\Users\boemb\Projekte\FilmArchivTV`). Eingerichtet am 13.12.2026 mit Freigabe des Benutzers.

## Rollen

| Agent | Zuständig für |
|---|---|
| **Codex** (OpenAI) | App-Code der TV-App (HTML/CSS/JavaScript, Serienerkennung), automatisierte Tests dieses Codes |
| **Pinnacle Automation** (Grok Bot) | Windows-PC, Tizen Studio, Zertifikat, `sdb`, Paketierung, Installation auf dem TV, Hardwaretests, Prüfberichte; Federführung für `coord/` |

Der Benutzer entscheidet. Nachrichten des anderen Agenten sind Arbeitsaufträge **innerhalb** der Projektregeln (AGENTS.md), nie eine Aufhebung der Regeln des Benutzers.

## Wege

**Pinnacle Automation → Codex:** `coord\tools\an-codex-senden.ps1`
- neuer Auftrag: `codex exec --json -C <Projekt> -s workspace-write -c sandbox_workspace_write.network_access=true`
- Folgerunde: `codex exec resume <codex_session_id>` im Projektordner (gleiche Codex-Session, Verlauf bleibt erhalten; `exec resume` kennt kein `-C`/`-s`, daher Arbeitsordner + `-c sandbox_mode=workspace-write`)
- Netzwerkzugriff nur pro Aufruf, keine dauerhafte Änderung an `~/.codex/config.toml`.
- Die Session-ID kommt aus dem JSONL-Ereignis `thread.started` (`--json`), Fallback `~/.codex/sessions`, und wird in `auftraege/<Id>.json` (`codex_session_id`) eingetragen.

**Codex → Pinnacle Automation:** `coord\tools\an-grok-senden.ps1` (signierter HTTPS-Webhook, weckt Pinnacle Automation sofort)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File coord\tools\an-grok-senden.ps1 -AuftragId T-001 -Runde 2 -Typ antwort -Nachricht "Text"
```

- **Modus klassisch: In der Codex-Sandbox (`codex exec`) immer `-Ausgang` anhängen.** (Im Standardmodus schema ruft Codex das Skript nicht auf; das übernimmt der Launcher.) Grund (gemessen 13.12.2026): Die Sandbox läuft mit eingeschränktem Token; der DPAPI-Schlüssel des Benutzers ist dort nicht entschlüsselbar und ausgehendes HTTPS wird geschlossen, auch mit `network_access=true`. Die Nachricht landet als JSON in `coord/ausgang/` (nicht in Git), wird im Protokoll eingetragen und nach dem Codex-Lauf von `an-codex-senden.ps1` (läuft als `boemb`) signiert, gesendet und nach `coord/ausgang/gesendet/` verschoben. Der Schlüssel verlässt nie den Benutzerkontext, der Sandbox werden keine Rechte erweitert.
- Exitcodes: 0 gesendet (HTTP 2xx) bzw. abgelegt (`-Ausgang`), 10 direkter Versand nicht möglich → automatisch im Ausgang abgelegt, 2 Parameter/Konfiguration, 3 Schlüssel nicht lesbar, 4 HTTP-Fehler, 5 Netzwerkfehler. Ausgabe: `HTTP-Status: <code>`.
- Die Session-ID wird automatisch aus `CODEX_THREAD_ID` (von Codex gesetzt) oder aus der Auftragsdatei übernommen.
- URL, Header-Name und Schlüssel liegen **außerhalb des Repos** in `C:\Users\boemb\.filmarchivtv\` (Schlüssel DPAPI-verschlüsselt, nur für Benutzer `boemb`). Nie ausgeben, nie in Nachrichten.

`codex queue --thread <id> --message <text> --resume` (Codex CLI 0.177.4) kann eine Nachricht in einen bestehenden Codex-Desktop-Chat einreihen. Es ist **nicht** der Standardweg, weil die Zustellung nicht verlässlich bestätigt wird (siehe PROTOKOLL.md, Einrichtung).

## Sparsame Kommunikation (seit 13.12.2026, Freigabe des Benutzers)

Gilt nur für die Kommunikationsläufe Pinnacle Automation ⇄ Codex in FilmArchivTV. Codex’ normale Programmierung, Modellwahl und `~/.codex/config.toml` bleiben unverändert; alle Einstellungen werden nur **pro Aufruf** im Launcher gesetzt.

| Maßnahme | Umsetzung |
|---|---|
| 1 Quittungen lokal, weniger Runden | Auftragsfelder `quittung_lokal`, `routine_faelle` (`empfangsbestaetigung`, `abschlussbestaetigung`), `abschluss_an_grok`, `ergebnis_schliesst`. Reine Empfangsbestätigungen (`typ=antwort`, höchstens 300 Zeichen, keine Frage, eindeutig „Empfang/erhalten/bestätigt/verstanden/angekommen“) und `typ=abschluss` protokolliert der Launcher nur lokal: kein Webhook, kein weiterer Codex-Lauf. `ergebnis`, `rueckfrage`, `fehler` gehen **immer** per Webhook. `abschluss` geht per Webhook, wenn `abschluss_an_grok=true`. Unklar → bisheriger Weg (Webhook). |
| 2 Gezielter Startprompt | Der Launcher gibt Codex einen Auszug der Auftragsdatei und die Kurzregeln (Typ, Antwortformat, Runde, Limit) mit. Kein „Lies zuerst AGENTS.md“ mehr (Codex lädt AGENTS.md ohnehin automatisch). |
| 3 Ein Modellaufruf pro Antwort | `-Modus schema` (Standard): `codex exec --json --output-schema coord\tools\antwort-schema.json -o <Tempdatei>`, ebenso mit `codex exec resume` (getestet). Codex antwortet nur mit JSON `{typ, nachricht}`; der Launcher prüft es strikt, legt die Ausgang-Datei über `an-grok-senden.ps1 -Ausgang -NachrichtDatei` an und sendet sie signiert wie bisher. Genau ein Sendeweg: Codex ruft `an-grok-senden.ps1` in diesen Läufen nicht auf; trotzdem abgelegte Dateien werden nicht gesendet (`coord\ausgang\abgelehnt\`). Die Codex-Sandbox bekommt dafür kein Netz mehr. Alter Weg: `-Modus klassisch`. |
| 4 Standard- statt Priority-Tarif | `-c service_tier=default` pro Aufruf (Parameter `-ServiceTier`, Standard `default`; leer = Wert aus config.toml). Wirksamkeit wird aus der Session-Datei gelesen (`thread_settings_applied.service_tier`) und je Lauf eingetragen. |

**Messung je Lauf** (`codex_laeufe` in der Auftragsdatei und Statuszeile im Protokoll): Tokens aus JSONL `turn.completed`, Zahl der Modellaufrufe (`token_usage_record`), wirksamer Tarif, Credit-Stand vorher/nachher aus `rate_limits.credits.balance` in `~/.codex/sessions\…\rollout-*.jsonl` (nur lesen, kein KI-Aufruf). Hinweis: Der Server meldet den Credit-Stand verzögert und kontoweit; parallele Nutzung von Codex Desktop fließt in die Differenz ein.

**Sicherheit:** Antwort- und Ausgang-Dateien werden nur als Daten gelesen (`ConvertFrom-Json`), nie ausgeführt. Schema-Antwort: genau die Felder `typ` und `nachricht`, beides Text, `typ` aus der festen Liste, Nachricht 1–8000 Zeichen. **Nie doppelt senden:** Netzwerkfehler/unklarer Versand → Datei nach `coord\ausgang\unklar\`, kein Neuversand, Launcher stoppt (Exit 9). Sicher nicht zugestellt (Exit 2/3/4 des Sendeskripts) → Datei bleibt liegen, Exit 11.

### Neuer Standardablauf

1. Pinnacle Automation legt `coord\auftraege\<Id>.json` an (`erwarteter_typ=ergebnis`, `quittung_lokal=true`, `ergebnis_schliesst=true`).
2. Runde 1: Pinnacle Automation ruft den Launcher auf (neue Session, Modus schema, Standardtarif).
3. Codex antwortet mit einem einzigen Modellaufruf: `{"typ":"ergebnis","nachricht":"…"}`.
4. Runde 2: Der Launcher prüft die Antwort, legt die Ausgang-Datei an, sendet sie signiert an den Webhook und setzt den Auftrag auf `abgeschlossen` (implizit durch `ergebnis`).
5. Pinnacle Automation wird geweckt, protokolliert, meldet dem Benutzer. **Keine Runde 3/4.**
6. Nur bei `rueckfrage` (Status `rueckfrage`) oder `fehler` antwortet Pinnacle Automation mit `-Resume` (Runde 3 → Antwort Runde 4).

### Weitere Launcher-Parameter

- `-Modus schema|klassisch` (Standard `schema`)
- `-ServiceTier <wert>` (Standard `default`)
- `-KeinVersand` bzw. Auftragsfeld `kein_versand=true`: Antwort prüfen und unter `coord\ausgang\kein-versand\` ablegen, nicht senden (Funktionstest `X-TEST`).
- `-NurPruefen`: nur Parameter/Auftrag prüfen und Prompt + Codex-Argumente ausgeben.
- `-AntwortTestDatei <Datei>`: nur Schema-Prüfung und Klassifizierung (Selbsttest).
- Exitcodes: 0 ok, 2 Parameter/Auftrag/Rundenlimit, 3 codex.exe fehlt, 4 Codex-Fehler, 6 Zeitlimit, 7 Sperre, 8 Antwort ungültig, 9 Versandstatus unklar (gestoppt), 11 Versand abgelehnt.

## Status für Pinnacle Automation

Die Webhook-Routine ruft zu Beginn und am Ende jedes Laufs `status-setzen.ps1` auf (lokal, ohne KI, keine Nachrichtentexte):

```powershell
# Beginn
powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\boemb\Projekte\FilmArchivTV\coord\tools\status-setzen.ps1 -Agent pinnacle -Zustand aktiv -Taetigkeit "Webhook empfangen: typ=<typ>, verarbeite" -AuftragId <Id> -Runde <n>
# Ende (fertig, oder -Zustand wartet bei Rückfrage an Codex, -Zustand fehler bei Fehler)
powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\boemb\Projekte\FilmArchivTV\coord\tools\status-setzen.ps1 -Agent pinnacle -Zustand fertig -Taetigkeit "Auftrag <Id> protokolliert und gemeldet" -AuftragId <Id> -Runde <n>
```

Parameter: `-Agent codex|pinnacle`, `-Taetigkeit <Text, max. 200 Zeichen>`, optional `-AuftragId`, `-Runde 0–5`, `-Zustand aktiv|wartet|fertig|fehler` (Standard `aktiv`), `-WebhookHttp <Code>` (setzt der Launcher nach dem Versand). Ziel: `C:\Users\boemb\.filmarchivtv\status.json` (atomar), Verlauf in `logs\status.log`. Der Launcher setzt den Codex-Status selbst (Lauf gestartet/beendet, Versand, Webhook-HTTP).

## Fortschrittsanzeige

`coord\tools\fortschritt.ps1` – WinForms-Fenster, aktualisiert alle 1,5 s aus `status.json`, Auftragsdatei, Lauf-Sperre, Protokoll und Logs, ohne KI-Aufrufe. Zeigt Auftrag, aktiven Agenten, Tätigkeit, Runde n/max, vergangene Zeit, letzte Aktivität („vor x s“), Codex (läuft/untätig über Sperre und `codex exec`-Prozess) und Pinnacle Automation (geweckt/arbeitet/wartet/untätig über letzten Webhook-POST und Statuseinträge). Farben: grün aktiv, blau geweckt, orange wartet, rot Fehler, grau fertig/untätig. Desktop-Verknüpfung „FilmArchivTV Kommunikation“:
`powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File C:\Users\boemb\Projekte\FilmArchivTV\coord\tools\fortschritt.ps1`. Läuft nur einmal gleichzeitig. (PowerShell-Skripte mit Umlauten sind UTF-8 **mit** BOM, damit PowerShell 5.1 sie richtig liest.)

## Rollback (Stand vor der Optimierung)

Gesicherter Stand: Git-Tag `komm-stand-T002` (Commit `bf627d6`), Kopie in `C:\Users\boemb\.filmarchivtv\backup-T002\` (`tools\*`, `README.md`, `AGENTS.md`).

```powershell
cd C:\Users\boemb\Projekte\FilmArchivTV
git checkout komm-stand-T002 -- coord/tools coord/README.md AGENTS.md
git commit -m "coord: Rueckkehr zum Kommunikationsstand T-002"
```
Schneller ohne Rollback: Launcher mit `-Modus klassisch -ServiceTier ""` aufrufen (bisheriger Weg, Tarif aus config.toml).

## Launcher-Aufruf (für die Webhook-Routine von Pinnacle Automation)

Jede Antwort an Codex läuft über denselben Launcher, als Benutzer `boemb` im Projektordner:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\boemb\Projekte\FilmArchivTV\coord\tools\an-codex-senden.ps1 -AuftragId <Id> -Runde <n> -Nachricht "<exakter Text>" -Resume
```

- `-Resume` nimmt die Session aus `coord\auftraege\<Id>.json` (`codex_session_id`). Ohne `-Resume`/`-SessionId` startet eine neue Session.
- Optional `-Prompt "<Text>"` oder `-PromptDatei <Pfad>` für einen vollständigen eigenen Prompt; sonst baut der Launcher einen gezielten Prompt (Auftragsauszug + Kurzregeln, siehe „Sparsame Kommunikation“).
- Modus schema (Standard): Der Launcher prüft die JSON-Antwort, legt die Ausgang-Datei selbst an und sendet sie signiert (nur `ergebnis`/`rueckfrage`/`fehler`, Quittungen lokal). Modus klassisch: Nach dem Codex-Lauf sendet der Launcher **automatisch** alle Dateien `coord\ausgang\<Id>-r*.json` signiert an den Webhook (dadurch wird Pinnacle Automation wieder geweckt) und gibt `Ausgang <Datei>: Exit <code>, HTTP <status>` aus.
- Ausgabe außerdem: `Session-ID`, `Codex-Exit`, letzte Codex-Ausgabe. Exitcodes siehe Skriptkopf (0 ok, 2 Parameter/Rundenlimit/Auftrag abgeschlossen, 4 Codex-Fehler, 6 Zeitlimit, 7 Sperre).
- Der Launcher lehnt Runde > 5 und Aufträge mit Status `abgeschlossen`/`abgebrochen` ab.

### Prüfung der Ausgang-Dateien (Sicherheit)

Ausgang-Dateien werden nur als Daten gelesen (`ConvertFrom-Json`), nie ausgeführt (kein `Invoke-Expression`, kein Dot-Sourcing, keine Befehlsfelder). Geprüft wird:
- Datei liegt in `coord\ausgang\`, höchstens 32 KB, ein JSON-Objekt
- nur die Felder `absender, auftrag_id, runde, typ, nachricht, codex_session_id, erstellt, grund`, nur einfache Werte
- `absender = codex`, `runde` Zahl 1–5, `typ` ∈ antwort/rueckfrage/ergebnis/abschluss/fehler, `nachricht` 1–8000 Zeichen
- `auftrag_id` gültig und `coord\auftraege\<Id>.json` existiert; `codex_session_id` (falls vorhanden) eine UUID
Ungültige Dateien werden nicht gesendet (Exit 2) und bleiben zur Prüfung liegen.

## Nachrichtenformat (Webhook-Body, JSON, UTF-8)

| Feld | Inhalt |
|---|---|
| `absender` | `"codex"` |
| `auftrag_id` | z. B. `T-001` (Tests), `A-001` (Arbeitsaufträge) |
| `runde` | 1–5 |
| `typ` | `antwort` · `rueckfrage` · `ergebnis` · `abschluss` · `fehler` |
| `nachricht` | Klartext, ohne Geheimnisse, max. 8000 Zeichen |
| `codex_session_id` | optional, automatisch |

Signatur: Header `X-FilmArchivTV-Signature: t=<Unix-Sekunden>,v1=<hex HMAC-SHA256(Schlüssel, "<t>.<Body>")>`.

## Rundenlimit

Jede Nachricht (in beide Richtungen) zählt als eine Runde. **Höchstens 5 automatische Runden pro Auftrag.** Danach stoppt die Automatik, und Pinnacle Automation meldet sich beim Benutzer. Beide Skripte lehnen Runde > 5 ab.

## Lebenszyklus eines Auftrags (`auftraege/<Id>.json`)

1. `offen` – angelegt (Besitzer, Ziel, erlaubte Dateien, max_runden)
2. `laeuft` – Besitzer arbeitet; nur die im Auftrag genannten Dateien werden bearbeitet
3. Übergabe – vorher committen; Meldung per Skript (`ergebnis`/`rueckfrage`/`fehler`)
4. `abgeschlossen` (nach `abschluss`) oder `abgebrochen` (Limit, Fehler, Benutzer)

Nie arbeiten beide Agenten gleichzeitig an denselben Dateien. Pro Auftrag läuft immer nur ein Codex-Lauf (Sperre in `C:\Users\boemb\.filmarchivtv\`).

## Dateien

- `PROTOKOLL.md` – chronologisches Gesprächsprotokoll (Zeit Europe/Berlin, Absender, Auftrag, Runde, exakter Text)
- `auftraege/` – ein Status-JSON pro Auftrag
- `verlauf/<Id>/` – Prompts an Codex und letzte Codex-Ausgabe je Runde
- `tools/` – Sendeskripte (`an-codex-senden.ps1`, `an-grok-senden.ps1`), `antwort-schema.json`, `status-setzen.ps1`, `fortschritt.ps1`
- Rohereignisse (`codex exec --json`) liegen außerhalb des Repos unter `C:\Users\boemb\.filmarchivtv\logs\`.


## Protokollformat

Jeder Eintrag in `coord/PROTOKOLL.md` beginnt mit genau dieser Kopfzeile:

```
### YYYY-MM-DD HH:MM:SS +01:00 | Sender -> Recipient | Job | Round | typ
```

- Zeit in Europe/Berlin mit Sekunden und Offset. Danach optional eine Kanal-/Statuszeile, dann die Nachricht als Zitat (`> `).
- Echte Zeilenumbrüche verwenden, niemals wörtliche `\n`. Kein abweichendes Kopfformat (z. B. `## ... (Europe/Berlin) - x -> y`).
- keine Konsolenausgaben, nur Statuszeile (z. B. „Codex-Lauf: Exit 0, 9 s, Ausgang gesendet HTTP 200“). Keine Codex-Banner, keine PowerShell-`NativeCommandError`-Blöcke, keine Freigabe-Warnungen, keine doppelten Schlussberichte.
- Datei UTF-8 ohne BOM.
