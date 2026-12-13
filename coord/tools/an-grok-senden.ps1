<#
.SYNOPSIS
  FilmArchivTV: Sendet eine signierte Nachricht von Codex an Pinnacle Automation (Grok Bot) per Webhook.

.DESCRIPTION
  Liest Webhook-URL, Header-Name und den DPAPI-geschuetzten Schluessel aus C:\Users\boemb\.filmarchivtv\
  (ausserhalb des Repos), signiert den JSON-Body (HMAC-SHA256 ueber "<t>.<body>") und sendet ihn per HTTPS-POST.
  Die gesendete Nachricht wird mit Zeitstempel (Europe/Berlin) und HTTP-Status an coord\PROTOKOLL.md angehaengt.
  Der Schluessel wird nie ausgegeben oder protokolliert.

  Ausgang (Codex-Sandbox): In der Codex-Sandbox (codex exec) sind DPAPI-Schluessel des Benutzers und das Netz
  nicht verfuegbar. Dort mit -Ausgang aufrufen: die Nachricht wird unsigniert als JSON in coord\ausgang\ abgelegt
  und im Protokoll eingetragen. an-codex-senden.ps1 (laeuft als boemb) signiert und sendet sie nach dem Codex-Lauf
  mit -AusgangDatei. Scheitert ein direkter Versand an Schluessel oder Netz, wird automatisch der Ausgang benutzt (Exit 10).

  Exitcodes:
    0 = gesendet (HTTP 2xx) bzw. mit -Ausgang im Ausgang abgelegt
    10 = direkter Versand nicht moeglich, Nachricht im Ausgang abgelegt (Launcher sendet)
    2 = ungueltige Parameter oder Konfiguration fehlt
    3 = Schluessel nicht lesbar (DPAPI)
    4 = Server hat mit HTTP-Fehler geantwortet
    5 = Netzwerkfehler (keine Verbindung, Sandbox ohne Netz, DNS, TLS)

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File coord\tools\an-grok-senden.ps1 -AuftragId T-001 -Runde 2 -Typ antwort -Nachricht "Text" -Ausgang
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File coord\tools\an-grok-senden.ps1 -AuftragId T-001 -Runde 2 -Typ antwort -Nachricht "Text"
.EXAMPLE
  Launcher (Schema-Modus): ... -AuftragId T-003 -Runde 2 -Typ ergebnis -NachrichtDatei <Textdatei> -Ausgang
#>
[CmdletBinding()]
param(
    [string]$AuftragId,
    [int]$Runde,
    [string]$Typ,
    [string]$Nachricht,
    [string]$NachrichtDatei,
    [string]$CodexSessionId,
    [switch]$Ausgang,
    [string]$AusgangDatei
)

$ErrorActionPreference = 'Stop'
$MaxRunden = 5
$NL = [Environment]::NewLine
$KonfigDatei = 'C:\Users\boemb\.filmarchivtv\webhook.json'
$ProjektRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$CoordDir = Join-Path $ProjektRoot 'coord'
$ProtokollDatei = Join-Path $CoordDir 'PROTOKOLL.md'
$AusgangDir = Join-Path $CoordDir 'ausgang'
$KanalText = 'Webhook (coord\tools\an-grok-senden.ps1)'
$MitText = $true

function Get-BerlinZeit {
    $tz = [TimeZoneInfo]::FindSystemTimeZoneById('W. Europe Standard Time')
    return [TimeZoneInfo]::ConvertTime([DateTimeOffset]::UtcNow, $tz).ToString('yyyy-MM-dd HH:mm:ss zzz')
}

function Write-Protokoll([string]$Status) {
    $zitat = ($Nachricht -split '\r?\n' | ForEach-Object { '> ' + $_ }) -join $NL
    $sid = if ($CodexSessionId) { $CodexSessionId } else { '(keine)' }
    $eintrag = $NL + "### $(Get-BerlinZeit) | Codex -> Pinnacle Automation | $AuftragId | Runde $Runde | typ=$Typ" + $NL +
               "Kanal: $KanalText | Codex-Session: $sid | Ergebnis: $Status" + $NL
    if ($MitText) { $eintrag += $NL + $zitat + $NL }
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

function Save-Ausgang([string]$Grund) {
    if (-not (Test-Path $AusgangDir)) { New-Item -ItemType Directory -Force $AusgangDir | Out-Null }
    $datei = Join-Path $AusgangDir ("$AuftragId-r$Runde-$Typ-" + (Get-Date).ToString('yyyyMMddHHmmss') + '.json')
    $daten = [ordered]@{ absender = 'codex'; auftrag_id = $AuftragId; runde = $Runde; typ = $Typ; nachricht = $Nachricht
                         codex_session_id = $CodexSessionId; erstellt = (Get-BerlinZeit); grund = $Grund }
    [IO.File]::WriteAllText($datei, ($daten | ConvertTo-Json -Depth 5), (New-Object System.Text.UTF8Encoding($false)))
    $script:KanalText = 'Ausgang coord\ausgang\ (Versand durch an-codex-senden.ps1 als boemb)'
    Write-Protokoll "im Ausgang abgelegt ($Grund)"
    return $datei
}

# --- Ausgang-Datei vom Launcher senden (laeuft als boemb) ---
if ($AusgangDatei) {
    if (-not (Test-Path $AusgangDatei)) { Exit-Mit 2 "Ausgang-Datei fehlt: $AusgangDatei" }
    $voll = (Resolve-Path $AusgangDatei).Path
    if (-not $voll.StartsWith($AusgangDir + '\', [StringComparison]::OrdinalIgnoreCase)) { Exit-Mit 2 'Ausgang-Datei liegt nicht in coord\ausgang\.' }
    # Sicherheit: Die Datei wird ausschliesslich als Daten gelesen (ConvertFrom-Json) und strikt geprueft.
    # Es wird nie etwas daraus ausgefuehrt (kein Invoke-Expression, kein Dot-Sourcing, keine Befehlsfelder).
    if ((Get-Item $voll).Length -gt 32768) { Exit-Mit 2 'Ausgang-Datei ist groesser als 32 KB.' }
    try { $a = Get-Content $voll -Raw -Encoding UTF8 | ConvertFrom-Json } catch { Exit-Mit 2 'Ausgang-Datei ist kein gueltiges JSON.' }
    if ($a -isnot [System.Management.Automation.PSCustomObject]) { Exit-Mit 2 'Ausgang-Datei: JSON-Objekt erwartet.' }
    $erlaubteFelder = @('absender', 'auftrag_id', 'runde', 'typ', 'nachricht', 'codex_session_id', 'erstellt', 'grund')
    foreach ($feld in $a.PSObject.Properties) {
        if ($erlaubteFelder -notcontains $feld.Name) { Exit-Mit 2 "Ausgang-Datei: unbekanntes Feld '$($feld.Name)'." }
        if ($null -ne $feld.Value -and $feld.Value -isnot [string] -and $feld.Value -isnot [int] -and $feld.Value -isnot [long]) { Exit-Mit 2 "Ausgang-Datei: Feld '$($feld.Name)' hat keinen einfachen Wert." }
    }
    foreach ($pf in @('absender', 'auftrag_id', 'runde', 'typ', 'nachricht')) { if (-not $a.PSObject.Properties[$pf]) { Exit-Mit 2 "Ausgang-Datei: Pflichtfeld '$pf' fehlt." } }
    if ($a.absender -ne 'codex') { Exit-Mit 2 'Ausgang-Datei: absender muss codex sein.' }
    if ($a.runde -isnot [int] -and $a.runde -isnot [long]) { Exit-Mit 2 'Ausgang-Datei: runde muss eine Zahl sein.' }
    if ($a.codex_session_id -and [string]$a.codex_session_id -notmatch '^[0-9a-fA-F-]{36}$') { Exit-Mit 2 'Ausgang-Datei: codex_session_id ist keine UUID.' }
    $AuftragId = [string]$a.auftrag_id; $Runde = [int]$a.runde; $Typ = [string]$a.typ; $Nachricht = [string]$a.nachricht
    if ($a.codex_session_id) { $CodexSessionId = [string]$a.codex_session_id }
    $KanalText = "Webhook aus Ausgang $(Split-Path $voll -Leaf) (Versand durch Launcher als boemb)"
    $MitText = $false
    $Ausgang = $false
}

# --- Nachricht aus Textdatei (Launcher im Schema-Modus; vermeidet Quoting-Probleme der Kommandozeile) ---
# Die Datei wird nur als Text gelesen, nie ausgefuehrt.
if ($NachrichtDatei -and -not $AusgangDatei) {
    if (-not (Test-Path $NachrichtDatei)) { Exit-Mit 2 "Nachricht-Datei fehlt: $NachrichtDatei" }
    if ((Get-Item $NachrichtDatei).Length -gt 65536) { Exit-Mit 2 'Nachricht-Datei ist groesser als 64 KB.' }
    $Nachricht = [IO.File]::ReadAllText((Resolve-Path $NachrichtDatei).Path, (New-Object System.Text.UTF8Encoding($false)))
}

# --- Parameter pruefen ---
if (-not $AuftragId -or -not $Typ -or -not $Runde) { Exit-Mit 2 'AuftragId, Runde, Typ und Nachricht sind Pflicht (oder -AusgangDatei).' }
if ($AuftragId -notmatch '^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$') { Exit-Mit 2 "Ungueltige AuftragId '$AuftragId'." }
if ($Runde -lt 1 -or $Runde -gt $MaxRunden) { Exit-Mit 2 "Runde $Runde liegt ausserhalb 1..$MaxRunden (Rundenlimit)." }
$erlaubt = @('antwort', 'rueckfrage', 'ergebnis', 'abschluss', 'fehler')
if ($erlaubt -notcontains $Typ) { Exit-Mit 2 "Ungueltiger Typ '$Typ'. Erlaubt: $($erlaubt -join ', ')." }
if ([string]::IsNullOrWhiteSpace($Nachricht)) { Exit-Mit 2 'Nachricht ist leer.' }
if (-not (Test-Path (Join-Path $CoordDir ('auftraege\' + $AuftragId + '.json')))) { Exit-Mit 2 "Auftrag $AuftragId existiert nicht in coord\auftraege\." }
if ($Nachricht.Length -gt 8000) { Exit-Mit 2 'Nachricht ist laenger als 8000 Zeichen.' }

# Session-ID: Parameter > Umgebungsvariable CODEX_THREAD_ID > Auftragsdatei
if (-not $CodexSessionId -and $env:CODEX_THREAD_ID) { $CodexSessionId = $env:CODEX_THREAD_ID }
if (-not $CodexSessionId) {
    $af = Join-Path $CoordDir ('auftraege\' + $AuftragId + '.json')
    if (Test-Path $af) {
        try { $CodexSessionId = (Get-Content $af -Raw -Encoding UTF8 | ConvertFrom-Json).codex_session_id } catch { }
    }
}

if ($Ausgang) {
    $f = Save-Ausgang 'Aufruf mit -Ausgang'
    Exit-Mit 0 "AUSGANG: abgelegt in coord\ausgang\$(Split-Path $f -Leaf). Versand erfolgt nach dem Codex-Lauf durch an-codex-senden.ps1."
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
    if (-not $AusgangDatei) {
        $f = Save-Ausgang 'Schluessel im aktuellen Benutzerkontext nicht lesbar'
        [Console]::Error.WriteLine("HINWEIS (10): Schluessel hier nicht lesbar (Sandbox?). Nachricht im Ausgang abgelegt: coord\ausgang\$(Split-Path $f -Leaf). Versand erfolgt durch an-codex-senden.ps1.")
        exit 10
    }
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
    if (-not $AusgangDatei) {
        $f = Save-Ausgang "kein Netz ($($_.Exception.Status))"
        [Console]::Error.WriteLine("HINWEIS (10): Kein Netz hier (Sandbox?). Nachricht im Ausgang abgelegt: coord\ausgang\$(Split-Path $f -Leaf). Versand erfolgt durch an-codex-senden.ps1.")
        exit 10
    }
    Write-Protokoll "FEHLER Netzwerk ($($_.Exception.Status))"
    Exit-Mit 5 "Netzwerkfehler: $($_.Exception.Status) - $($_.Exception.Message)"
} catch {
    Write-Protokoll 'FEHLER Netzwerk'
    Exit-Mit 5 "Netzwerkfehler: $($_.Exception.Message)"
}

Write-Protokoll "gesendet, HTTP $status"
Exit-Mit 0 "HTTP-Status: $status (gesendet: $AuftragId, Runde $Runde, typ=$Typ)"
