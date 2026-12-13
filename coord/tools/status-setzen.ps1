<#
.SYNOPSIS
  FilmArchivTV: Setzt den Kommunikationsstatus fuer die lokale Fortschrittsanzeige (ohne KI-Aufruf).

.DESCRIPTION
  Schreibt C:\Users\boemb\.filmarchivtv\status.json atomar (temporaere Datei + Ersetzen, Mutex gegen
  gleichzeitige Schreiber). Aufrufer: an-codex-senden.ps1 (Agent codex) und die Webhook-Routine von
  Pinnacle Automation (Agent pinnacle). Die Datei enthaelt keine Nachrichtentexte und keine Geheimnisse.
  Zusaetzlich eine Zeile in C:\Users\boemb\.filmarchivtv\logs\status.log.

  Exitcodes: 0 = gesetzt, 2 = ungueltige Parameter, 5 = Status konnte nicht geschrieben werden.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File coord\tools\status-setzen.ps1 -Agent pinnacle -Zustand aktiv -Taetigkeit "Webhook empfangen" -AuftragId T-003 -Runde 2
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][ValidateSet('codex', 'pinnacle')][string]$Agent,
    [Parameter(Mandatory = $true)][string]$Taetigkeit,
    [string]$AuftragId,
    [int]$Runde = 0,
    [ValidateSet('aktiv', 'wartet', 'fertig', 'fehler')][string]$Zustand = 'aktiv',
    [int]$WebhookHttp = 0
)

$ErrorActionPreference = 'Stop'
$PrivatDir = 'C:\Users\boemb\.filmarchivtv'
$StatusDatei = Join-Path $PrivatDir 'status.json'
$LogDatei = Join-Path $PrivatDir 'logs\status.log'
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Exit-Mit([int]$Code, [string]$Text) {
    if ($Code -eq 0) { Write-Output $Text } else { [Console]::Error.WriteLine("FEHLER ($Code): $Text") }
    exit $Code
}
function Get-BerlinZeit {
    $tz = [TimeZoneInfo]::FindSystemTimeZoneById('W. Europe Standard Time')
    return [TimeZoneInfo]::ConvertTime([DateTimeOffset]::UtcNow, $tz).ToString('yyyy-MM-dd HH:mm:ss zzz')
}

if ($AuftragId -and $AuftragId -notmatch '^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$') { Exit-Mit 2 "Ungueltige AuftragId '$AuftragId'." }
if ($Runde -lt 0 -or $Runde -gt 5) { Exit-Mit 2 "Runde $Runde ausserhalb 0..5." }
if ($WebhookHttp -lt 0 -or $WebhookHttp -gt 599) { Exit-Mit 2 'WebhookHttp ungueltig.' }
$text = ($Taetigkeit -replace '[\x00-\x1F\x7F]', ' ').Trim()
if (-not $text) { Exit-Mit 2 'Taetigkeit ist leer.' }
if ($text.Length -gt 200) { $text = $text.Substring(0, 200) }

if (-not (Test-Path (Split-Path $LogDatei))) { New-Item -ItemType Directory -Force (Split-Path $LogDatei) | Out-Null }
$mutex = New-Object System.Threading.Mutex($false, 'Local\FilmArchivTV-Status')
$hat = $false
try {
    try { $hat = $mutex.WaitOne(5000) } catch [System.Threading.AbandonedMutexException] { $hat = $true }
    $alt = $null
    if (Test-Path $StatusDatei) { try { $alt = Get-Content $StatusDatei -Raw -Encoding UTF8 | ConvertFrom-Json } catch { $alt = $null } }
    $jetzt = Get-BerlinZeit

    $agenten = [ordered]@{ codex = $null; pinnacle = $null }
    foreach ($n in @('codex', 'pinnacle')) { if ($alt -and $alt.agenten -and $alt.agenten.$n) { $agenten[$n] = $alt.agenten.$n } }
    $agenten[$Agent] = [pscustomobject][ordered]@{ zustand = $Zustand; taetigkeit = $text; zeit = $jetzt; auftrag_id = $AuftragId; runde = $Runde }

    $auftrag = if ($AuftragId) { $AuftragId } elseif ($alt) { $alt.auftrag_id } else { $null }
    $runde = $Runde
    if ($runde -eq 0 -and $alt -and $alt.auftrag_id -eq $auftrag -and $alt.runde) { $runde = [int]$alt.runde }
    $anderer = if ($Agent -eq 'codex') { 'pinnacle' } else { 'codex' }
    $aktiver = if ($Zustand -eq 'aktiv') { $Agent } elseif ($agenten[$anderer] -and $agenten[$anderer].zustand -eq 'aktiv') { $anderer } else { 'keiner' }

    $webhook = if ($alt) { $alt.letzter_webhook } else { $null }
    if ($WebhookHttp -gt 0) { $webhook = [pscustomobject][ordered]@{ zeit = $jetzt; http_status = $WebhookHttp; auftrag_id = $auftrag; runde = $runde } }

    $verlauf = @()
    if ($alt -and $alt.verlauf) { $verlauf = @($alt.verlauf) }
    $verlauf = @($verlauf) + @([pscustomobject][ordered]@{ zeit = $jetzt; agent = $Agent; zustand = $Zustand; taetigkeit = $text; auftrag_id = $AuftragId; runde = $Runde })
    if ($verlauf.Count -gt 30) { $verlauf = @($verlauf[($verlauf.Count - 30)..($verlauf.Count - 1)]) }

    $neu = [ordered]@{
        aktualisiert = $jetzt; auftrag_id = $auftrag; runde = $runde; aktiver_agent = $aktiver
        agenten = [pscustomobject]$agenten; letzter_webhook = $webhook; verlauf = $verlauf
    }
    $tmp = $StatusDatei + '.tmp'
    [IO.File]::WriteAllText($tmp, ($neu | ConvertTo-Json -Depth 6), $utf8)
    $ok = $false
    for ($i = 0; $i -lt 10 -and -not $ok; $i++) {
        try {
            if (Test-Path $StatusDatei) { [IO.File]::Replace($tmp, $StatusDatei, [NullString]::Value) } else { [IO.File]::Move($tmp, $StatusDatei) }
            $ok = $true
        } catch { Start-Sleep -Milliseconds 100 }
    }
    if (-not $ok) { Exit-Mit 5 'status.json konnte nicht ersetzt werden.' }
    try { [IO.File]::AppendAllText($LogDatei, "$jetzt | $Agent | $Zustand | $auftrag | Runde $runde | $text" + [Environment]::NewLine, $utf8) } catch { }
}
finally {
    if ($hat) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
Exit-Mit 0 "Status gesetzt: $Agent $Zustand ($text)"
