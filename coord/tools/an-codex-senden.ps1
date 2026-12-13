<#
.SYNOPSIS
  FilmArchivTV: Pinnacle Automation (Grok Bot) beauftragt Codex per "codex exec" bzw. "codex exec resume".

.DESCRIPTION
  - Neuer Auftrag (ohne -Resume/-SessionId): codex exec --json -C <Projekt> -s workspace-write
  - Folgerunde (-Resume oder -SessionId): codex exec resume <SessionId> im Projektordner
    (exec resume kennt kein -C/-s; Arbeitsordner wird gesetzt, Sandbox per -c sandbox_mode=workspace-write).
  - Netzwerk nur fuer diesen Aufruf: -c sandbox_workspace_write.network_access=true
    (noetig, damit Codex coord\tools\an-grok-senden.ps1 per HTTPS aufrufen kann). Keine dauerhafte Config-Aenderung.
  - Prompt kommt per stdin (UTF-8). Die Session-/Thread-ID wird aus dem JSONL-Ereignis "thread.started"
    gelesen (Fallback: neueste Datei in C:\Users\boemb\.codex\sessions) und in coord\auftraege\<Id>.json eingetragen.
  - Protokolliert Nachricht und Ergebnis in coord\PROTOKOLL.md, Prompt und letzte Codex-Antwort in coord\verlauf\<Id>\.
    Rohereignisse (JSONL) liegen ausserhalb des Repos in C:\Users\boemb\.filmarchivtv\logs\.
  - Rundenlimit: max. 5 pro Auftrag. Abgeschlossene/abgebrochene Auftraege werden nicht weitergefuehrt.
  - Sperre: pro Auftrag laeuft immer nur ein Codex-Lauf (wartet bis 15 Min. auf den vorherigen).
  - Ausgang: In der Codex-Sandbox sind Benutzer-DPAPI und Netz nicht verfuegbar. Codex legt seine Webhook-Nachricht
    mit "an-grok-senden.ps1 ... -Ausgang" in coord\ausgang\ ab. Nach dem Codex-Lauf signiert und sendet dieses Skript
    (als boemb) alle Ausgang-Dateien dieses Auftrags und verschiebt sie nach coord\ausgang\gesendet\.

  Exitcodes: 0 = Codex-Lauf beendet (Exit 0), 2 = Parameter/Auftrag/Rundenlimit, 3 = codex.exe nicht gefunden,
             4 = Codex-Lauf mit Fehler beendet, 6 = Zeitlimit ueberschritten (Prozess beendet), 7 = Sperre belegt.

.EXAMPLE
  .\an-codex-senden.ps1 -AuftragId T-001 -Runde 1 -Nachricht "Hallo Codex ..." -Prompt $promptText
  .\an-codex-senden.ps1 -AuftragId T-001 -Runde 3 -Nachricht "Empfang bestaetigt ..." -Resume
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$AuftragId,
    [Parameter(Mandatory = $true)][int]$Runde,
    [Parameter(Mandatory = $true)][string]$Nachricht,
    [string]$Prompt,
    [string]$PromptDatei,
    [string]$SessionId,
    [switch]$Resume,
    [int]$TimeoutMinuten = 20,
    [string]$CodexExe
)

$ErrorActionPreference = 'Stop'
$MaxRunden = 5
$NL = [Environment]::NewLine
$q = [char]34
$ProjektRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$CoordDir = Join-Path $ProjektRoot 'coord'
$ProtokollDatei = Join-Path $CoordDir 'PROTOKOLL.md'
$AuftragDatei = Join-Path $CoordDir ('auftraege\' + $AuftragId + '.json')
$VerlaufDir = Join-Path $CoordDir ('verlauf\' + $AuftragId)
$PrivatDir = 'C:\Users\boemb\.filmarchivtv'
$LogDir = Join-Path $PrivatDir 'logs'
$SperrDatei = Join-Path $PrivatDir ('lock-' + $AuftragId + '.lock')
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Get-BerlinZeit {
    $tz = [TimeZoneInfo]::FindSystemTimeZoneById('W. Europe Standard Time')
    return [TimeZoneInfo]::ConvertTime([DateTimeOffset]::UtcNow, $tz).ToString('yyyy-MM-dd HH:mm:ss zzz')
}
function Add-Protokoll([string]$Kopf, [string]$Zeile, [string]$Text) {
    $e = $NL + "### $(Get-BerlinZeit) | $Kopf" + $NL + $Zeile + $NL
    if ($Text) { $e += $NL + (($Text -split '\r?\n' | ForEach-Object { '> ' + $_ }) -join $NL) + $NL }
    for ($i = 0; $i -lt 5; $i++) { try { [IO.File]::AppendAllText($ProtokollDatei, $e, $utf8); return } catch { Start-Sleep -Milliseconds 300 } }
}
function Exit-Mit([int]$Code, [string]$Text) {
    if ($Code -eq 0) { Write-Output $Text } else { [Console]::Error.WriteLine("FEHLER ($Code): $Text") }
    exit $Code
}
function Read-Auftrag { return (Get-Content $AuftragDatei -Raw -Encoding UTF8 | ConvertFrom-Json) }
function Save-Auftrag($a) { [IO.File]::WriteAllText($AuftragDatei, ($a | ConvertTo-Json -Depth 10), $utf8) }
function Set-Feld($obj, [string]$name, $wert) {
    if ($obj.PSObject.Properties[$name]) { $obj.$name = $wert } else { $obj | Add-Member -NotePropertyName $name -NotePropertyValue $wert }
}

# --- Pruefungen ---
if ($AuftragId -notmatch '^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$') { Exit-Mit 2 "Ungueltige AuftragId '$AuftragId'." }
if ($Runde -lt 1 -or $Runde -gt $MaxRunden) { Exit-Mit 2 "Runde $Runde ausserhalb 1..$MaxRunden (Rundenlimit erreicht?)." }
if (-not (Test-Path $AuftragDatei)) { Exit-Mit 2 "Auftragsdatei fehlt: $AuftragDatei" }
$auftrag = Read-Auftrag
if (@('abgeschlossen', 'abgebrochen') -contains $auftrag.status) { Exit-Mit 2 "Auftrag $AuftragId ist bereits '$($auftrag.status)'." }
$max = if ($auftrag.max_runden) { [int]$auftrag.max_runden } else { $MaxRunden }
if ($Runde -gt $max) { Exit-Mit 2 "Rundenlimit $max fuer $AuftragId erreicht." }

if ($Resume -and -not $SessionId) { $SessionId = $auftrag.codex_session_id }
if ($Resume -and -not $SessionId) { Exit-Mit 2 'Resume verlangt, aber keine codex_session_id in der Auftragsdatei.' }
if ($SessionId -and $SessionId -notmatch '^[0-9a-fA-F-]{36}$') { Exit-Mit 2 'SessionId ist keine UUID.' }
if ($PromptDatei) { $Prompt = [IO.File]::ReadAllText($PromptDatei, $utf8) }

if (-not $CodexExe) {
    $cfg = Join-Path $env:USERPROFILE '.codex\config.toml'
    if (Test-Path $cfg) {
        $m = Select-String -Path $cfg -Pattern "CODEX_CLI_PATH\s*=\s*'([^']+)'" | Select-Object -First 1
        if ($m) { $CodexExe = $m.Matches[0].Groups[1].Value }
    }
}
if (-not $CodexExe) { $CodexExe = 'C:\Program Files\WindowsApps\OpenAI.Codex_26.1209.5187.0_x64__2p2nqsd0c76g0\app\resources\codex.exe' }
if (-not (Test-Path $CodexExe)) { Exit-Mit 3 "codex.exe nicht gefunden: $CodexExe" }

# --- Sperre: nie zwei Codex-Laeufe fuer denselben Auftrag gleichzeitig ---
foreach ($d in @($LogDir, $VerlaufDir)) { if (-not (Test-Path $d)) { New-Item -ItemType Directory -Force $d | Out-Null } }
$warteBis = (Get-Date).AddMinutes(15)
$sperre = $null
while (-not $sperre) {
    try { $sperre = [IO.File]::Open($SperrDatei, 'OpenOrCreate', 'ReadWrite', 'None') }
    catch { if ((Get-Date) -gt $warteBis) { Exit-Mit 7 "Sperre fuer $AuftragId seit 15 Minuten belegt." }; Start-Sleep -Seconds 5 }
}

try {
    if (-not $Prompt) {
        $Prompt = "Nachricht von Pinnacle Automation (Grok Bot) fuer FilmArchivTV.$NL" +
                  "Auftrag: $AuftragId | Runde: $Runde von max. $max$NL" +
                  "Lies zuerst AGENTS.md (Abschnitt 'Kommunikation mit Pinnacle Automation') und coord\auftraege\$AuftragId.json.$NL" +
                  "Antworte ausschliesslich ueber coord\tools\an-grok-senden.ps1 mit -Ausgang (Runde $($Runde + 1)), z. B.:$NL" +
                  "powershell -NoProfile -ExecutionPolicy Bypass -File coord\tools\an-grok-senden.ps1 -AuftragId $AuftragId -Runde $($Runde + 1) -Typ <antwort|rueckfrage|ergebnis|abschluss|fehler> -Nachricht ""<Text>"" -Ausgang$NL" +
                  "Der Launcher signiert und sendet die Nachricht nach deinem Lauf. Rufe das Skript pro Lauf nur einmal auf.$NL$NL" +
                  "Nachricht:$NL$Nachricht"
    }
    $stempel = (Get-Date).ToString('yyyyMMdd-HHmmss')
    [IO.File]::WriteAllText((Join-Path $VerlaufDir ("r$Runde-prompt.md")), $Prompt, $utf8)
    $lastFile = Join-Path $VerlaufDir ("r$Runde-antwort.md")
    $eventFile = Join-Path $LogDir ("$AuftragId-r$Runde-$stempel.jsonl")

    $netz = '-c sandbox_workspace_write.network_access=true'
    if ($SessionId) {
        $argumente = "exec resume --json -c sandbox_mode=workspace-write $netz -o $q$lastFile$q $SessionId -"
        $kanal = "codex exec resume $SessionId"
    } else {
        $argumente = "exec --json -C $q$ProjektRoot$q -s workspace-write $netz -o $q$lastFile$q -"
        $kanal = 'codex exec (neue Session)'
    }

    Add-Protokoll "Pinnacle Automation -> Codex | $AuftragId | Runde $Runde" "Kanal: $kanal (coord\tools\an-codex-senden.ps1) | Prompt: coord\verlauf\$AuftragId\r$Runde-prompt.md" $Nachricht
    $auftrag = Read-Auftrag
    Set-Feld $auftrag 'status' 'laeuft'
    Set-Feld $auftrag 'aktuelle_runde' $Runde
    Save-Auftrag $auftrag

    $start = Get-Date
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $CodexExe
    $psi.Arguments = $argumente
    $psi.WorkingDirectory = $ProjektRoot
    $psi.UseShellExecute = $false
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = $utf8
    $psi.StandardErrorEncoding = $utf8
    $psi.CreateNoWindow = $true
    $proc = [System.Diagnostics.Process]::Start($psi)
    $outTask = $proc.StandardOutput.ReadToEndAsync()
    $errTask = $proc.StandardError.ReadToEndAsync()
    $pb = $utf8.GetBytes($Prompt)
    $proc.StandardInput.BaseStream.Write($pb, 0, $pb.Length)
    $proc.StandardInput.Close()
    $fertig = $proc.WaitForExit($TimeoutMinuten * 60 * 1000)
    if (-not $fertig) { try { $proc.Kill() } catch { } }
    $proc.WaitForExit()
    $stdout = $outTask.Result
    $stderr = $errTask.Result
    [IO.File]::WriteAllText($eventFile, $stdout, $utf8)
    $exit = if ($fertig) { $proc.ExitCode } else { -1 }

    $gefunden = $SessionId
    $quelle = ''
    if (-not $gefunden) {
        foreach ($zeile in ($stdout -split '\r?\n')) {
            if ($zeile -notmatch 'thread|session') { continue }
            try { $ev = $zeile | ConvertFrom-Json } catch { continue }
            if ($ev.thread_id) { $gefunden = $ev.thread_id; $quelle = "JSONL-Ereignis $($ev.type)"; break }
            if ($ev.session_id) { $gefunden = $ev.session_id; $quelle = "JSONL-Ereignis $($ev.type)"; break }
        }
    }
    if (-not $gefunden) {
        $sess = Get-ChildItem (Join-Path $env:USERPROFILE '.codex\sessions') -Recurse -Filter 'rollout-*.jsonl' -ErrorAction SilentlyContinue |
            Where-Object { $_.CreationTime -ge $start.AddSeconds(-5) } | Sort-Object CreationTime -Descending
        foreach ($s in $sess) {
            $kopf = Get-Content $s.FullName -TotalCount 1 -Encoding UTF8
            if ($kopf -like '*FilmArchivTV*' -and $s.Name -match '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$') {
                $gefunden = $Matches[1]; $quelle = 'Datei in .codex\sessions'; break
            }
        }
    }

    $letzte = if (Test-Path $lastFile) { (Get-Content $lastFile -Raw -Encoding UTF8) } else { '' }
    $dauer = [int]((Get-Date) - $start).TotalSeconds

    # --- Ausgang dieses Auftrags signieren und senden (Benutzerkontext boemb) ---
    $ausgangDir = Join-Path $CoordDir 'ausgang'
    $gesendetDir = Join-Path $ausgangDir 'gesendet'
    $versand = @()
    $ausgangDateien = @(Get-ChildItem $ausgangDir -Filter ($AuftragId + '-r*.json') -File -ErrorAction SilentlyContinue | Sort-Object Name)
    foreach ($f in $ausgangDateien) {
        $grokSkript = Join-Path $PSScriptRoot 'an-grok-senden.ps1'
        $ausgabe = & powershell -NoProfile -ExecutionPolicy Bypass -File $grokSkript -AusgangDatei $f.FullName 2>&1 | Out-String
        $code = $LASTEXITCODE
        $http = if ($ausgabe -match 'HTTP(?:-Status:)? (\d{3})') { [int]$Matches[1] } else { $null }
        if ($code -eq 0) {
            if (-not (Test-Path $gesendetDir)) { New-Item -ItemType Directory -Force $gesendetDir | Out-Null }
            Move-Item $f.FullName (Join-Path $gesendetDir $f.Name) -Force
        }
        $versand += [pscustomobject][ordered]@{ datei = $f.Name; exit = $code; http_status = $http }
        Write-Output "Ausgang $($f.Name): Exit $code, HTTP $http"
    }

    $auftrag = Read-Auftrag
    if ($gefunden -and -not $auftrag.codex_session_id) {
        Set-Feld $auftrag 'codex_session_id' $gefunden
        Set-Feld $auftrag 'codex_session_quelle' $quelle
    }
    $lauf = [ordered]@{
        runde = $Runde; von = 'pinnacle-automation'; an = 'codex'; kanal = $kanal
        gestartet = $start.ToString('yyyy-MM-dd HH:mm:ss'); dauer_s = $dauer; codex_exit = $exit
        zeitlimit_ueberschritten = (-not $fertig); session_id = $gefunden; ausgang_versand = $versand
        prompt = "coord/verlauf/$AuftragId/r$Runde-prompt.md"; antwort = "coord/verlauf/$AuftragId/r$Runde-antwort.md"
    }
    $alt = @(); if ($auftrag.PSObject.Properties['codex_laeufe'] -and $auftrag.codex_laeufe) { $alt = @($auftrag.codex_laeufe) }
    Set-Feld $auftrag 'codex_laeufe' (@($alt) + @([pscustomobject]$lauf))
    Save-Auftrag $auftrag

    $kurz = if ($letzte.Length -gt 1500) { $letzte.Substring(0, 1500) + ' [...]' } else { $letzte }
    Add-Protokoll "System | $AuftragId | Runde $Runde | Codex-Lauf beendet" "Exit: $exit | Dauer: $dauer s | Session: $gefunden | Letzte Codex-Ausgabe (nicht die Webhook-Nachricht):" $kurz

    Write-Output "Session-ID: $gefunden ($quelle)"
    Write-Output "Codex-Exit: $exit (Dauer $dauer s)"
    Write-Output "Ereignisse: $eventFile"
    Write-Output '--- Letzte Codex-Ausgabe ---'
    Write-Output $letzte
    if ($stderr) { Write-Output '--- stderr (gekuerzt) ---'; Write-Output ($stderr.Substring(0, [Math]::Min(2000, $stderr.Length))) }
    if (-not $fertig) { exit 6 }
    if ($exit -ne 0) { exit 4 }
    exit 0
}
finally {
    if ($sperre) { $sperre.Close() }
}
