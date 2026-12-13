<#
.SYNOPSIS
  FilmArchivTV: Sendet eine signierte Nachricht von Codex an Pinnacle Automation (Grok Bot) per Webhook.

.DESCRIPTION
  Liest Webhook-URL, Header-Name und den DPAPI-geschuetzten Schluessel aus C:\Users\boemb\.filmarchivtv\
  (ausserhalb des Repos), signiert den JSON-Body (HMAC-SHA256 ueber "<t>.<body>") und sendet ihn per HTTPS-POST.
  Die gesendete Nachricht wird mit Zeitstempel (Europe/Berlin) und HTTP-Status an coord\PROTOKOLL.md angehaengt.
  Der Schluessel wird nie ausgegeben oder protokolliert.

  Exitcodes:
    0 = gesendet (HTTP 2xx)
    2 = ungueltige Parameter oder Konfiguration fehlt
    3 = Schluessel nicht lesbar (DPAPI)
    4 = Server hat mit HTTP-Fehler geantwortet
    5 = Netzwerkfehler (keine Verbindung, Sandbox ohne Netz, DNS, TLS)

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File coord\tools\an-grok-senden.ps1 -AuftragId T-001 -Runde 2 -Typ antwort -Nachricht "Text"
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$AuftragId,
    [Parameter(Mandatory = $true)][int]$Runde,
    [Parameter(Mandatory = $true)][string]$Typ,
    [Parameter(Mandatory = $true)][string]$Nachricht,
    [string]$CodexSessionId
)

$ErrorActionPreference = 'Stop'
$MaxRunden = 5
$NL = [Environment]::NewLine
$KonfigDatei = 'C:\Users\boemb\.filmarchivtv\webhook.json'
$ProjektRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$CoordDir = Join-Path $ProjektRoot 'coord'
$ProtokollDatei = Join-Path $CoordDir 'PROTOKOLL.md'

function Get-BerlinZeit {
    $tz = [TimeZoneInfo]::FindSystemTimeZoneById('W. Europe Standard Time')
    return [TimeZoneInfo]::ConvertTime([DateTimeOffset]::UtcNow, $tz).ToString('yyyy-MM-dd HH:mm:ss zzz')
}

function Write-Protokoll([string]$Status) {
    $zitat = ($Nachricht -split '\r?\n' | ForEach-Object { '> ' + $_ }) -join $NL
    $sid = if ($CodexSessionId) { $CodexSessionId } else { '(keine)' }
    $eintrag = $NL + "### $(Get-BerlinZeit) | Codex -> Pinnacle Automation | $AuftragId | Runde $Runde | typ=$Typ" + $NL +
               "Kanal: Webhook (coord\tools\an-grok-senden.ps1) | Codex-Session: $sid | Ergebnis: $Status" + $NL + $NL +
               $zitat + $NL
    $enc = New-Object System.Text.UTF8Encoding($false)
    for ($i = 0; $i -lt 5; $i++) {
        try { [IO.File]::AppendAllText($ProtokollDatei, $eintrag, $enc); return } catch { Start-Sleep -Milliseconds 300 }
    }
    Write-Warning 'PROTOKOLL.md konnte nicht geschrieben werden.'
}

function Exit-Mit([int]$Code, [string]$Text) {
    if ($Code -eq 0) { Write-Output $Text } else { [Console]::Error.WriteLine("FEHLER ($Code): $Text") }
    exit $Code
}

# --- Parameter pruefen ---
if ($AuftragId -notmatch '^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$') { Exit-Mit 2 "Ungueltige AuftragId '$AuftragId'." }
if ($Runde -lt 1 -or $Runde -gt $MaxRunden) { Exit-Mit 2 "Runde $Runde liegt ausserhalb 1..$MaxRunden (Rundenlimit)." }
$erlaubt = @('antwort', 'rueckfrage', 'ergebnis', 'abschluss', 'fehler')
if ($erlaubt -notcontains $Typ) { Exit-Mit 2 "Ungueltiger Typ '$Typ'. Erlaubt: $($erlaubt -join ', ')." }
if ([string]::IsNullOrWhiteSpace($Nachricht)) { Exit-Mit 2 'Nachricht ist leer.' }
if ($Nachricht.Length -gt 8000) { Exit-Mit 2 'Nachricht ist laenger als 8000 Zeichen.' }

# Session-ID: Parameter > Umgebungsvariable CODEX_THREAD_ID > Auftragsdatei
if (-not $CodexSessionId -and $env:CODEX_THREAD_ID) { $CodexSessionId = $env:CODEX_THREAD_ID }
if (-not $CodexSessionId) {
    $af = Join-Path $CoordDir ('auftraege\' + $AuftragId + '.json')
    if (Test-Path $af) {
        try { $CodexSessionId = (Get-Content $af -Raw -Encoding UTF8 | ConvertFrom-Json).codex_session_id } catch { }
    }
}

# --- Konfiguration und Schluessel ---
if (-not (Test-Path $KonfigDatei)) { Exit-Mit 2 "Konfiguration fehlt: $KonfigDatei" }
try { $konfig = Get-Content $KonfigDatei -Raw -Encoding UTF8 | ConvertFrom-Json } catch { Exit-Mit 2 'webhook.json ist nicht lesbar.' }
if (-not $konfig.webhook_url -or -not $konfig.signature_header -or -not $konfig.secret_file) { Exit-Mit 2 'webhook.json ist unvollstaendig.' }

$geheim = $null
try {
    $sec = (Get-Content $konfig.secret_file -Raw).Trim() | ConvertTo-SecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try { $geheim = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
} catch {
    Exit-Mit 3 'Schluessel konnte nicht entschluesselt werden (DPAPI, nur fuer Benutzer boemb lesbar).'
}

# --- Body und Signatur ---
$body = [ordered]@{
    absender   = 'codex'
    auftrag_id = $AuftragId
    runde      = $Runde
    typ        = $Typ
    nachricht  = $Nachricht
}
if ($CodexSessionId) { $body['codex_session_id'] = [string]$CodexSessionId }
$json = $body | ConvertTo-Json -Compress
$utf8 = New-Object System.Text.UTF8Encoding($false)
$bodyBytes = $utf8.GetBytes($json)
$t = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$hmac = New-Object System.Security.Cryptography.HMACSHA256 (, $utf8.GetBytes($geheim))
$geheim = $null
$sig = ($hmac.ComputeHash($utf8.GetBytes("$t.$json")) | ForEach-Object { $_.ToString('x2') }) -join ''
$hmac.Dispose()

# --- Senden ---
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$anfrage = @{
    Uri             = $konfig.webhook_url
    Method          = 'Post'
    UseBasicParsing = $true
    TimeoutSec      = 30
    ContentType     = 'application/json; charset=utf-8'
    Body            = $bodyBytes
    Headers         = @{ ($konfig.signature_header) = "t=$t,v1=$sig" }
}
$status = 0
try {
    $antwort = Invoke-WebRequest @anfrage
    $status = [int]$antwort.StatusCode
} catch [System.Net.WebException] {
    if ($_.Exception.Response) {
        $status = [int]$_.Exception.Response.StatusCode
        Write-Protokoll "FEHLER HTTP $status"
        Exit-Mit 4 "Webhook antwortete mit HTTP $status."
    }
    Write-Protokoll "FEHLER Netzwerk ($($_.Exception.Status))"
    Exit-Mit 5 "Netzwerkfehler: $($_.Exception.Status) - $($_.Exception.Message)"
} catch {
    Write-Protokoll 'FEHLER Netzwerk'
    Exit-Mit 5 "Netzwerkfehler: $($_.Exception.Message)"
}

Write-Protokoll "gesendet, HTTP $status"
Exit-Mit 0 "HTTP-Status: $status (gesendet: $AuftragId, Runde $Runde, typ=$Typ)"
