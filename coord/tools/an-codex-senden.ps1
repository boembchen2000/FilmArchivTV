<#
.SYNOPSIS
  FilmArchivTV: Pinnacle Automation (Grok Bot) beauftragt Codex per "codex exec" bzw. "codex exec resume".

.DESCRIPTION
  Modus "schema" (Standard, seit 13.12.2026):
    - codex exec --json --output-schema coord\tools\antwort-schema.json -o <Tempdatei> (auch mit "exec resume" getestet)
    - Codex liefert genau ein JSON {typ, nachricht}. Der Launcher prueft es strikt (nur Daten, nie ausgefuehrt),
      legt die Ausgang-Datei selbst ueber an-grok-senden.ps1 -Ausgang -NachrichtDatei an und sendet sie signiert.
      Genau ein Sendeweg: Codex ruft an-grok-senden.ps1 in diesem Modus nicht auf; trotzdem abgelegte
      Ausgang-Dateien werden nicht gesendet, sondern nach coord\ausgang\abgelehnt\ verschoben.
    - Gezielter Prompt: Auftragsauszug + Kurzregeln, kein "Lies zuerst AGENTS.md" (AGENTS.md laedt Codex ohnehin).
    - Kein Netz fuer die Codex-Sandbox (nicht mehr noetig, der Launcher sendet).
    - Quittungen lokal: Bei quittung_lokal=true in der Auftragsdatei werden reine Empfangsbestaetigungen
      (typ=antwort, Routinefall "empfangsbestaetigung") und typ=abschluss (Routinefall "abschlussbestaetigung",
      sofern nicht abschluss_an_grok=true) nur lokal protokolliert: kein Webhook, kein weiterer Codex-Lauf.
      ergebnis/rueckfrage/fehler werden immer per Webhook gemeldet. Unklare Faelle: bisheriger Weg (Webhook).
    - ergebnis schliesst den Auftrag implizit ab (ergebnis_schliesst, Standard true).
  Modus "klassisch": bisheriges Verfahren (Codex ruft an-grok-senden.ps1 -Ausgang selbst auf, Netz pro Aufruf),
    ebenfalls mit gezieltem Prompt.
  Service-Tarif nur pro Aufruf: -c service_tier=<ServiceTier> (Standard "default" = Standardtarif; ~/.codex/config.toml
    bleibt unveraendert). Leerer Wert = Einstellung aus config.toml.
  kein_versand=true (Auftragsdatei) oder -KeinVersand: Antwort wird geprueft und abgelegt, aber nicht gesendet
    (coord\ausgang\kein-versand\).
  -NurPruefen: nur Parameter/Auftrag pruefen und Prompt + Codex-Argumente ausgeben, kein Codex-Lauf.
  -AntwortTestDatei <Datei>: nur Schema-Pruefung und Klassifizierung einer Antwortdatei, kein Codex-Lauf, kein Versand.
  Messung je Lauf (in coord\auftraege\<Id>.json, codex_laeufe): Tokens aus JSONL "turn.completed", wirksamer
    service_tier aus der Session-Datei (thread_settings_applied), Credit-Stand vorher/nachher aus
    rate_limits.credits.balance der Session-Dateien in ~/.codex/sessions (nur lesen, kein KI-Aufruf).
  Status fuer die Fortschrittsanzeige: coord\tools\status-setzen.ps1 bei jedem Schritt.
  Nie doppelt senden: Ist der Versandstatus unklar (Netzwerkfehler/Zeitlimit), wird die Datei nach
    coord\ausgang\unklar\ verschoben, nicht erneut gesendet, und der Launcher stoppt (Exit 9).

  Exitcodes: 0 = ok, 2 = Parameter/Auftrag/Rundenlimit, 3 = codex.exe nicht gefunden, 4 = Codex-Lauf mit Fehler,
             6 = Zeitlimit, 7 = Sperre belegt, 8 = Antwort ungueltig (Schema), 9 = Versandstatus unklar (gestoppt),
             11 = Versand abgelehnt/nicht moeglich (sicher nicht zugestellt).

.EXAMPLE
  .\an-codex-senden.ps1 -AuftragId T-003 -Runde 1 -Nachricht "Hallo Codex ..."
  .\an-codex-senden.ps1 -AuftragId T-003 -Runde 3 -Nachricht "Antwort auf Rueckfrage ..." -Resume
  .\an-codex-senden.ps1 -AuftragId T-003 -Runde 1 -Nachricht "..." -Modus klassisch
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
    [ValidateSet('schema', 'klassisch')][string]$Modus = 'schema',
    [string]$ServiceTier = 'default',
    [switch]$KeinVersand,
    [switch]$NurPruefen,
    [string]$AntwortTestDatei,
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
$AusgangDir = Join-Path $CoordDir 'ausgang'
$SchemaDatei = Join-Path $PSScriptRoot 'antwort-schema.json'
$StatusSkript = Join-Path $PSScriptRoot 'status-setzen.ps1'
$GrokSkript = Join-Path $PSScriptRoot 'an-grok-senden.ps1'
$PrivatDir = 'C:\Users\boemb\.filmarchivtv'
$LogDir = Join-Path $PrivatDir 'logs'
$TmpDir = Join-Path $PrivatDir 'tmp'
$SperrDatei = Join-Path $PrivatDir ('lock-' + $AuftragId + '.lock')
$ErlaubteTypen = @('antwort', 'rueckfrage', 'ergebnis', 'abschluss', 'fehler')
$utf8 = New-Object System.Text.UTF8Encoding($false)
$script:StatusRunde = $Runde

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
function Save-Auftrag($a) {
    $tmp = $AuftragDatei + '.tmp'
    [IO.File]::WriteAllText($tmp, ($a | ConvertTo-Json -Depth 10), $utf8)
    for ($i = 0; $i -lt 10; $i++) { try { [IO.File]::Replace($tmp, $AuftragDatei, [NullString]::Value); return } catch { Start-Sleep -Milliseconds 100 } }
    [IO.File]::WriteAllText($AuftragDatei, ($a | ConvertTo-Json -Depth 10), $utf8)
}
function Set-Feld($obj, [string]$name, $wert) {
    if ($obj.PSObject.Properties[$name]) { $obj.$name = $wert } else { $obj | Add-Member -NotePropertyName $name -NotePropertyValue $wert }
}
function Get-Bool($obj, [string]$name, [bool]$standard) {
    if ($obj -and $obj.PSObject.Properties[$name] -and $null -ne $obj.$name) { return [bool]$obj.$name }
    return $standard
}
function Set-Status([string]$Agent, [string]$Text, [string]$Zustand = 'aktiv', [int]$Http = 0) {
    try { $null = & $StatusSkript -Agent $Agent -Taetigkeit $Text -AuftragId $AuftragId -Runde $script:StatusRunde -Zustand $Zustand -WebhookHttp $Http 2>&1 } catch { }
}

# Strikte Pruefung der Schema-Antwort (nur Daten; nie ausfuehren).
function Test-SchemaAntwort([string]$Text) {
    $r = @{ ok = $false; fehler = ''; typ = $null; nachricht = $null }
    if ([string]::IsNullOrWhiteSpace($Text)) { $r.fehler = 'leere Antwort'; return $r }
    if ($Text.Length -gt 32768) { $r.fehler = 'Antwort groesser als 32 KB'; return $r }
    try { $o = $Text.Trim() | ConvertFrom-Json } catch { $r.fehler = 'kein gueltiges JSON'; return $r }
    if ($o -isnot [System.Management.Automation.PSCustomObject]) { $r.fehler = 'JSON-Objekt erwartet'; return $r }
    $namen = @($o.PSObject.Properties | ForEach-Object { $_.Name })
    foreach ($n in $namen) { if (@('typ', 'nachricht') -cnotcontains $n) { $r.fehler = "unbekanntes Feld '$n'"; return $r } }
    foreach ($n in @('typ', 'nachricht')) { if ($namen -cnotcontains $n) { $r.fehler = "Pflichtfeld '$n' fehlt"; return $r } }
    if ($o.typ -isnot [string] -or $o.nachricht -isnot [string]) { $r.fehler = 'typ und nachricht muessen Text sein'; return $r }
    if ($ErlaubteTypen -cnotcontains $o.typ) { $r.fehler = "ungueltiger typ '$($o.typ)'"; return $r }
    $n = $o.nachricht.Trim()
    if ($n.Length -lt 1 -or $n.Length -gt 8000) { $r.fehler = 'nachricht muss 1 bis 8000 Zeichen haben'; return $r }
    $r.ok = $true; $r.typ = $o.typ; $r.nachricht = $n
    return $r
}

# Weg der Antwort: 'webhook' oder 'lokal'. Im Zweifel immer 'webhook' (bisheriger Weg).
function Get-Klassifizierung($a, [string]$Typ, [string]$Text) {
    if (@('ergebnis', 'rueckfrage', 'fehler') -contains $Typ) { return @{ weg = 'webhook'; grund = "typ=$Typ wird immer per Webhook gemeldet" } }
    if (-not (Get-Bool $a 'quittung_lokal' $false)) { return @{ weg = 'webhook'; grund = 'quittung_lokal nicht gesetzt (bisheriger Weg)' } }
    $faelle = @()
    if ($a.PSObject.Properties['routine_faelle'] -and $a.routine_faelle) { $faelle = @($a.routine_faelle | ForEach-Object { [string]$_ }) }
    if ($Typ -eq 'abschluss') {
        if (Get-Bool $a 'abschluss_an_grok' $false) { return @{ weg = 'webhook'; grund = 'Auftrag verlangt Abschluss an Pinnacle Automation (abschluss_an_grok)' } }
        if ($faelle -contains 'abschlussbestaetigung') { return @{ weg = 'lokal'; grund = 'Routinefall abschlussbestaetigung' } }
        return @{ weg = 'webhook'; grund = 'abschluss ohne Routinefall (bisheriger Weg)' }
    }
    if ($Typ -eq 'antwort') {
        if ($faelle -notcontains 'empfangsbestaetigung') { return @{ weg = 'webhook'; grund = 'kein Routinefall empfangsbestaetigung' } }
        if ($Text.Length -gt 300) { return @{ weg = 'webhook'; grund = 'zu lang fuer eine reine Empfangsbestaetigung' } }
        if ($Text.Contains('?')) { return @{ weg = 'webhook'; grund = 'enthaelt eine Frage' } }
        if ($Text -notmatch '(?i)empfang|erhalten|best(ae|\u00e4)tig|verstanden|angekommen') { return @{ weg = 'webhook'; grund = 'nicht eindeutig als Empfangsbestaetigung erkennbar' } }
        return @{ weg = 'lokal'; grund = 'Routinefall empfangsbestaetigung' }
    }
    return @{ weg = 'webhook'; grund = 'unklar (bisheriger Weg)' }
}

# Letzter Credit-Stand aus Codex-Session-Dateien (rate_limits.credits.balance). Nur lesen, kein KI-Aufruf.
function Get-CreditStand([string]$Datei) {
    $dateien = @()
    if ($Datei) { if (Test-Path $Datei) { $dateien = @(Get-Item $Datei) } }
    else {
        $dateien = @(Get-ChildItem (Join-Path $env:USERPROFILE '.codex\sessions') -Recurse -Filter 'rollout-*.jsonl' -ErrorAction SilentlyContinue |
            Where-Object { $_.LastWriteTime -gt (Get-Date).AddDays(-7) } | Sort-Object LastWriteTime -Descending | Select-Object -First 5)
    }
    foreach ($f in $dateien) {
        $treffer = @(Select-String -Path $f.FullName -SimpleMatch '"balance"' -ErrorAction SilentlyContinue)
        for ($i = $treffer.Count - 1; $i -ge 0; $i--) {
            $z = $treffer[$i].Line
            if ($z -match '"credits":\{[^}]*"balance":"?([0-9]+(\.[0-9]+)?)') {
                $wert = [double]::Parse($Matches[1], [Globalization.CultureInfo]::InvariantCulture)
                $zeit = ''
                if ($z -match '^\{"timestamp":"([^"]+)"') { $zeit = $Matches[1] }
                return [pscustomobject][ordered]@{ stand = [Math]::Round($wert, 4); zeit_utc = $zeit; quelle = $f.Name }
            }
        }
    }
    return $null
}

# --- Pruefungen ---
if ($AuftragId -notmatch '^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$') { Exit-Mit 2 "Ungueltige AuftragId '$AuftragId'." }
if ($Runde -lt 1 -or $Runde -gt $MaxRunden) { Exit-Mit 2 "Runde $Runde ausserhalb 1..$MaxRunden (Rundenlimit erreicht?)." }
if (-not (Test-Path $AuftragDatei)) { Exit-Mit 2 "Auftragsdatei fehlt: $AuftragDatei" }
if ($ServiceTier -and $ServiceTier -notmatch '^[a-z_]{1,20}$') { Exit-Mit 2 "Ungueltiger ServiceTier '$ServiceTier'." }
if ($Modus -eq 'schema' -and -not (Test-Path $SchemaDatei)) { Exit-Mit 2 "Schema fehlt: $SchemaDatei" }
$auftrag = Read-Auftrag
$max = if ($auftrag.max_runden) { [int]$auftrag.max_runden } else { $MaxRunden }
if ($max -gt $MaxRunden) { $max = $MaxRunden }

# Nur Antwortdatei pruefen (Selbsttest), kein Codex-Lauf
if ($AntwortTestDatei) {
    if (-not (Test-Path $AntwortTestDatei)) { Exit-Mit 2 "Antwortdatei fehlt: $AntwortTestDatei" }
    $pr = Test-SchemaAntwort ([IO.File]::ReadAllText((Resolve-Path $AntwortTestDatei).Path, $utf8))
    if (-not $pr.ok) { Exit-Mit 8 "Antwort ungueltig: $($pr.fehler)" }
    $kl = Get-Klassifizierung $auftrag $pr.typ $pr.nachricht
    Exit-Mit 0 "Antwort gueltig: typ=$($pr.typ), Weg=$($kl.weg) ($($kl.grund))"
}

if (@('abgeschlossen', 'abgebrochen') -contains $auftrag.status) { Exit-Mit 2 "Auftrag $AuftragId ist bereits '$($auftrag.status)'." }
if ($Runde -gt $max) { Exit-Mit 2 "Rundenlimit $max fuer $AuftragId erreicht." }
$antwortRunde = $Runde + 1
if ($Modus -eq 'schema' -and $antwortRunde -gt $max) { Exit-Mit 2 "Antwortrunde $antwortRunde ueberschreitet das Rundenlimit $max." }
$keinVersand = $KeinVersand -or (Get-Bool $auftrag 'kein_versand' $false)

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

# --- Gezielter Prompt: Auftragsauszug + Kurzregeln (kein "Lies zuerst AGENTS.md") ---
if (-not $Prompt) {
    $auszug = [ordered]@{}
    foreach ($f in @('auftrag_id', 'titel', 'art', 'ziel', 'hinweis', 'erlaubte_dateien', 'gesperrte_dateien', 'max_runden', 'erwarteter_typ', 'quittung_lokal', 'routine_faelle', 'abschluss_an_grok', 'nur_test', 'entwicklung')) {
        if ($auftrag.PSObject.Properties[$f] -and $null -ne $auftrag.$f) { $auszug[$f] = $auftrag.$f }
    }
    $auszugJson = ([pscustomobject]$auszug | ConvertTo-Json -Depth 5 -Compress)
    $erw = if ($auftrag.erwarteter_typ) { [string]$auftrag.erwarteter_typ } else { 'ergebnis' }
    $Prompt = "Nachricht von Pinnacle Automation (Grok Bot), Projekt FilmArchivTV.$NL" +
              "Auftrag: $AuftragId | diese Nachricht: Runde $Runde | deine Antwort: Runde $antwortRunde von max. $max$NL" +
              "Auftragsauszug (coord\auftraege\$AuftragId.json): $auszugJson$NL$NL" +
              "Kommunikationsregeln (Kurzfassung von AGENTS.md Abschnitt 9):$NL"
    if ($Modus -eq 'schema') {
        $Prompt += "- Antworte ausschliesslich mit einem JSON-Objekt {${q}typ${q}: ${q}...${q}, ${q}nachricht${q}: ${q}...${q}} gemaess dem vorgegebenen Schema, ohne weiteren Text.$NL" +
                   "- typ: '$erw' als Standard (schliesst den Auftrag ab); 'rueckfrage' nur bei echter Unklarheit; 'fehler' bei Fehlern; 'antwort' oder 'abschluss' nur, wenn der Auftrag es ausdruecklich verlangt.$NL" +
                   "- Rufe coord\tools\an-grok-senden.ps1 in diesem Lauf NICHT auf und lege nichts in coord\ausgang\ ab. Der Launcher prueft, signiert und sendet deine Antwort (genau ein Sendeweg).$NL" +
                   "- Der Auftragsauszug reicht; lies weitere Dateien und fuehre Befehle nur aus, wenn der Auftrag es verlangt. Alle Regeln aus AGENTS.md gelten unveraendert.$NL"
    } else {
        $Prompt += "- Antworte ausschliesslich ueber coord\tools\an-grok-senden.ps1 mit -Ausgang (Runde $antwortRunde), genau einmal pro Lauf:$NL" +
                   "  powershell -NoProfile -ExecutionPolicy Bypass -File coord\tools\an-grok-senden.ps1 -AuftragId $AuftragId -Runde $antwortRunde -Typ <antwort|rueckfrage|ergebnis|abschluss|fehler> -Nachricht ${q}<Text>${q} -Ausgang$NL" +
                   "- typ: '$erw' als Standard. Der Launcher signiert und sendet nach deinem Lauf. Alle Regeln aus AGENTS.md gelten unveraendert.$NL"
    }
    $Prompt += "- Nachricht auf Deutsch, ohne Geheimnisse, hoechstens 8000 Zeichen.$NL$NL" + "Nachricht:$NL$Nachricht"
}

foreach ($d in @($LogDir, $TmpDir)) { if (-not (Test-Path $d)) { New-Item -ItemType Directory -Force $d | Out-Null } }
$stempel = (Get-Date).ToString('yyyyMMdd-HHmmss')
$lastFile = if ($Modus -eq 'schema') { Join-Path $TmpDir ("$AuftragId-r$Runde-$stempel-antwort.json") } else { Join-Path $VerlaufDir ("r$Runde-antwort.md") }
$eventFile = Join-Path $LogDir ("$AuftragId-r$Runde-$stempel.jsonl")
$tierArg = if ($ServiceTier) { " -c service_tier=$ServiceTier" } else { '' }
$netz = if ($Modus -eq 'klassisch') { ' -c sandbox_workspace_write.network_access=true' } else { '' }
$schemaArg = if ($Modus -eq 'schema') { " --output-schema $q$SchemaDatei$q" } else { '' }
if ($SessionId) {
    $argumente = "exec resume --json -c sandbox_mode=workspace-write$netz$tierArg$schemaArg -o $q$lastFile$q $SessionId -"
    $kanal = "codex exec resume $SessionId"
} else {
    $argumente = "exec --json -C $q$ProjektRoot$q -s workspace-write$netz$tierArg$schemaArg -o $q$lastFile$q -"
    $kanal = 'codex exec (neue Session)'
}

if ($NurPruefen) {
    Write-Output "PRUEFUNG OK: Auftrag $AuftragId, Runde $Runde -> Antwort Runde $antwortRunde/$max, Modus $Modus, Tarif '$ServiceTier', kein_versand=$keinVersand"
    Write-Output "Codex-Argumente: $argumente"
    Write-Output '--- Prompt ---'
    Write-Output $Prompt
    exit 0
}

# --- Sperre: nie zwei Codex-Laeufe fuer denselben Auftrag gleichzeitig ---
if (-not (Test-Path $VerlaufDir)) { New-Item -ItemType Directory -Force $VerlaufDir | Out-Null }
$warteBis = (Get-Date).AddMinutes(15)
$sperre = $null
while (-not $sperre) {
    try { $sperre = [IO.File]::Open($SperrDatei, 'OpenOrCreate', 'ReadWrite', 'None') }
    catch { if ((Get-Date) -gt $warteBis) { Exit-Mit 7 "Sperre fuer $AuftragId seit 15 Minuten belegt." }; Start-Sleep -Seconds 5 }
}

try {
    [IO.File]::WriteAllText((Join-Path $VerlaufDir ("r$Runde-prompt.md")), $Prompt, $utf8)
    Add-Protokoll "Pinnacle Automation -> Codex | $AuftragId | Runde $Runde" "Kanal: $kanal (coord\tools\an-codex-senden.ps1, Modus $Modus) | Prompt: coord\verlauf\$AuftragId\r$Runde-prompt.md" $Nachricht
    $auftrag = Read-Auftrag
    Set-Feld $auftrag 'status' 'laeuft'
    Set-Feld $auftrag 'aktuelle_runde' $Runde
    if ($Runde -eq 1 -and -not $SessionId) { Set-Feld $auftrag 'gestartet' (Get-BerlinZeit) }
    Save-Auftrag $auftrag

    $vorherAusgang = @(Get-ChildItem $AusgangDir -Filter ($AuftragId + '-r*.json') -File -ErrorAction SilentlyContinue | ForEach-Object { $_.Name })
    $creditVorher = Get-CreditStand
    Set-Status 'pinnacle' "wartet auf Codex ($AuftragId Runde $Runde)" 'wartet'
    Set-Status 'codex' "Codex-Lauf Runde $Runde gestartet (Modus $Modus)" 'aktiv'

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
    $dauer = [int]((Get-Date) - $start).TotalSeconds

    # Session-ID, Tokens, Hinweise aus JSONL
    $gefunden = $SessionId
    $quelle = ''
    $tok = [ordered]@{ input = 0; cached_input = 0; output = 0; reasoning_output = 0; modellaufrufe = 0 }
    $tierHinweis = ''
    foreach ($zeile in ($stdout -split '\r?\n')) {
        if (-not $zeile.Trim()) { continue }
        try { $ev = $zeile | ConvertFrom-Json } catch { continue }
        if (-not $gefunden -and $ev.thread_id) { $gefunden = $ev.thread_id; $quelle = "JSONL-Ereignis $($ev.type)" }
        if ($ev.type -eq 'turn.completed' -and $ev.usage) {
            $tok.input += [long]$ev.usage.input_tokens; $tok.cached_input += [long]$ev.usage.cached_input_tokens
            $tok.output += [long]$ev.usage.output_tokens; $tok.reasoning_output += [long]$ev.usage.reasoning_output_tokens
        }
        if ($ev.type -eq 'item.completed' -and $ev.item.type -eq 'error' -and [string]$ev.item.message -match 'service tier') { $tierHinweis = [string]$ev.item.message }
    }
    $sessionDatei = $null
    if ($gefunden) {
        $sessionDatei = Get-ChildItem (Join-Path $env:USERPROFILE '.codex\sessions') -Recurse -Filter ("rollout-*$gefunden.jsonl") -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    }
    if (-not $gefunden) {
        $sess = Get-ChildItem (Join-Path $env:USERPROFILE '.codex\sessions') -Recurse -Filter 'rollout-*.jsonl' -ErrorAction SilentlyContinue |
            Where-Object { $_.CreationTime -ge $start.AddSeconds(-5) } | Sort-Object CreationTime -Descending
        foreach ($s in $sess) {
            $kopf = Get-Content $s.FullName -TotalCount 1 -Encoding UTF8
            if ($kopf -like '*FilmArchivTV*' -and $s.Name -match '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$') {
                $gefunden = $Matches[1]; $quelle = 'Datei in .codex\sessions'; $sessionDatei = $s; break
            }
        }
    }
    $tierWirksam = $null
    if ($sessionDatei) {
        $startUtc = $start.ToUniversalTime().AddSeconds(-2).ToString('yyyy-MM-ddTHH:mm:ss')
        foreach ($t in @(Select-String -Path $sessionDatei.FullName -SimpleMatch 'thread_settings_applied' -ErrorAction SilentlyContinue)) {
            if ($t.Line -match '^\{"timestamp":"([^"]+)"' -and $Matches[1] -ge $startUtc) {
                if ($t.Line -match '"service_tier":null') { $tierWirksam = 'keiner (Standardtarif)' }
                elseif ($t.Line -match '"service_tier":"([^"]*)"') { $tierWirksam = $Matches[1] }
            }
        }
        $tok.modellaufrufe = @(Select-String -Path $sessionDatei.FullName -SimpleMatch '"type":"token_usage_record"' -ErrorAction SilentlyContinue | Where-Object { $_.Line -match '^\{"timestamp":"([^"]+)"' -and $Matches[1] -ge $startUtc }).Count
    }
    if ($tierHinweis -and -not $tierWirksam) { $tierWirksam = 'vom Server nicht angeboten, weggelassen (Standardtarif)' }
    $creditNachher = if ($sessionDatei) { Get-CreditStand $sessionDatei.FullName } else { $null }
    $creditVerbrauch = $null
    if ($creditVorher -and $creditNachher) { $creditVerbrauch = [Math]::Round($creditVorher.stand - $creditNachher.stand, 4) }

    $letzte = if (Test-Path $lastFile) { [IO.File]::ReadAllText($lastFile, $utf8) } else { '' }
    $tokText = "Tokens: $($tok.input) Eingabe ($($tok.cached_input) Cache), $($tok.output) Ausgabe, $($tok.modellaufrufe) Modellaufrufe"
    $creditText = if ($null -ne $creditVerbrauch) { "Credits: $($creditVorher.stand) -> $($creditNachher.stand) (Differenz $creditVerbrauch)" } else { 'Credits: nicht lesbar' }
    Set-Status 'codex' "Codex-Lauf Runde $Runde beendet (Exit $exit, $dauer s)" $(if ($exit -eq 0) { 'fertig' } else { 'fehler' })

    $antwortTyp = $null; $weg = $null; $wegGrund = $null; $versandStatus = 'keiner'; $versand = @(); $endCode = 0

    if ($Modus -eq 'schema') {
        [IO.File]::WriteAllText((Join-Path $VerlaufDir ("r$Runde-antwort.md")), $letzte, $utf8)
        # Genau ein Sendeweg: von Codex trotzdem abgelegte Ausgang-Dateien werden nicht gesendet.
        $neu = @(Get-ChildItem $AusgangDir -Filter ($AuftragId + '-r*.json') -File -ErrorAction SilentlyContinue | Where-Object { $vorherAusgang -notcontains $_.Name })
        if ($neu.Count -gt 0) {
            $abgelehntDir = Join-Path $AusgangDir 'abgelehnt'
            if (-not (Test-Path $abgelehntDir)) { New-Item -ItemType Directory -Force $abgelehntDir | Out-Null }
            foreach ($f in $neu) { Move-Item $f.FullName (Join-Path $abgelehntDir $f.Name) -Force }
            Add-Protokoll "System | $AuftragId | Runde $Runde | Hinweis" "Codex hat im Schema-Modus $($neu.Count) Ausgang-Datei(en) abgelegt; nicht gesendet, verschoben nach coord\ausgang\abgelehnt\." ''
        }
        if (-not $fertig -or $exit -ne 0) {
            $endCode = if (-not $fertig) { 6 } else { 4 }
            Add-Protokoll "System | $AuftragId | Runde $Runde | Codex-Lauf fehlgeschlagen" "Exit: $exit | Dauer: $dauer s | Modus schema | keine Antwort gesendet | $tokText | $creditText" ''
        } else {
            $pr = Test-SchemaAntwort $letzte
            if (-not $pr.ok) {
                $endCode = 8
                Add-Protokoll "System | $AuftragId | Runde $Runde | Antwort ungueltig" "Codex-Lauf: Exit $exit, $dauer s | Schema-Pruefung: $($pr.fehler) | nicht gesendet | $tokText | $creditText" ''
                Set-Status 'codex' "Antwort ungueltig: $($pr.fehler)" 'fehler'
            } else {
                $antwortTyp = $pr.typ
                $kl = Get-Klassifizierung (Read-Auftrag) $pr.typ $pr.nachricht
                $weg = $kl.weg; $wegGrund = $kl.grund
                if ($keinVersand) { $weg = 'kein_versand'; $wegGrund = 'kein_versand gesetzt (Test)' }
                Add-Protokoll "System | $AuftragId | Runde $Runde | Codex-Lauf beendet" "Exit: $exit | Dauer: $dauer s | Modus schema | Tarif: $tierWirksam | $tokText | $creditText | Antwort typ=$antwortTyp -> Weg: $weg ($wegGrund)" ''
                $script:StatusRunde = $antwortRunde

                if ($weg -eq 'lokal') {
                    Add-Protokoll "Codex -> Pinnacle Automation | $AuftragId | Runde $antwortRunde | typ=$antwortTyp" "Kanal: lokal quittiert durch Launcher (kein Webhook, kein weiterer Codex-Lauf) | Grund: $wegGrund" $pr.nachricht
                    $versandStatus = 'lokal'
                    Set-Status 'codex' "Quittung typ=$antwortTyp lokal protokolliert" 'fertig'
                } else {
                    # Ausgang-Datei ueber an-grok-senden.ps1 -Ausgang anlegen (gleiche Pruefung/Format wie bisher)
                    $msgDatei = Join-Path $TmpDir ("$AuftragId-r$antwortRunde-$stempel-nachricht.txt")
                    [IO.File]::WriteAllText($msgDatei, $pr.nachricht, $utf8)
                    $ga = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $GrokSkript, '-AuftragId', $AuftragId, '-Runde', [string]$antwortRunde, '-Typ', $antwortTyp, '-NachrichtDatei', $msgDatei, '-Ausgang')
                    if ($gefunden) { $ga += @('-CodexSessionId', [string]$gefunden) }
                    $ausgabe = & powershell @ga 2>&1 | Out-String
                    $code = $LASTEXITCODE
                    Remove-Item $msgDatei -Force -ErrorAction SilentlyContinue
                    $datei = $null
                    if ($code -eq 0 -and $ausgabe -match 'coord\\ausgang\\([A-Za-z0-9_.-]+\.json)') { $datei = Join-Path $AusgangDir $Matches[1] }
                    if (-not $datei -or -not (Test-Path $datei)) {
                        $endCode = 11; $versandStatus = 'nicht_abgelegt'
                        Add-Protokoll "System | $AuftragId | Runde $antwortRunde | Fehler" "Ausgang-Datei konnte nicht angelegt werden (Exit $code). Nichts gesendet." ''
                        Set-Status 'codex' 'Ausgang-Datei konnte nicht angelegt werden' 'fehler'
                    } elseif ($weg -eq 'kein_versand') {
                        $kvDir = Join-Path $AusgangDir 'kein-versand'
                        if (-not (Test-Path $kvDir)) { New-Item -ItemType Directory -Force $kvDir | Out-Null }
                        Move-Item $datei (Join-Path $kvDir (Split-Path $datei -Leaf)) -Force
                        $versandStatus = 'kein_versand'
                        Add-Protokoll "System | $AuftragId | Runde $antwortRunde | kein Versand" "Antwort geprueft und abgelegt in coord\ausgang\kein-versand\$(Split-Path $datei -Leaf); nicht gesendet (kein_versand)." ''
                        Set-Status 'codex' "Antwort typ=$antwortTyp geprueft, nicht gesendet (Test)" 'fertig'
                    } else {
                        Set-Status 'codex' "sendet Runde $antwortRunde (typ=$antwortTyp) an Pinnacle Automation" 'aktiv'
                        $ausgabe = & powershell -NoProfile -ExecutionPolicy Bypass -File $GrokSkript -AusgangDatei $datei 2>&1 | Out-String
                        $code = $LASTEXITCODE
                        $http = if ($ausgabe -match 'HTTP(?:-Status:)? (\d{3})') { [int]$Matches[1] } else { 0 }
                        $name = Split-Path $datei -Leaf
                        if ($code -eq 0) {
                            $gesendetDir = Join-Path $AusgangDir 'gesendet'
                            if (-not (Test-Path $gesendetDir)) { New-Item -ItemType Directory -Force $gesendetDir | Out-Null }
                            Move-Item $datei (Join-Path $gesendetDir $name) -Force
                            $versandStatus = 'gesendet'
                            Set-Status 'codex' "Runde $antwortRunde gesendet, Webhook HTTP $http" 'fertig' $http
                        } elseif (@(2, 3, 4) -contains $code) {
                            $endCode = 11; $versandStatus = 'abgelehnt'
                            Add-Protokoll "System | $AuftragId | Runde $antwortRunde | Versand abgelehnt" "Ausgang $name nicht zugestellt (Exit $code, HTTP $http). Datei bleibt in coord\ausgang\, kein automatischer Neuversand." ''
                            Set-Status 'codex' "Versand abgelehnt (Exit $code, HTTP $http)" 'fehler' $http
                        } else {
                            $endCode = 9; $versandStatus = 'unklar'
                            $unklarDir = Join-Path $AusgangDir 'unklar'
                            if (-not (Test-Path $unklarDir)) { New-Item -ItemType Directory -Force $unklarDir | Out-Null }
                            Move-Item $datei (Join-Path $unklarDir $name) -Force
                            Add-Protokoll "System | $AuftragId | Runde $antwortRunde | Versandstatus unklar" "Ausgang $name (Exit $code). Verschoben nach coord\ausgang\unklar\. Gestoppt, kein erneuter Versand." ''
                            Set-Status 'codex' 'Versandstatus unklar - gestoppt, kein erneuter Versand' 'fehler'
                        }
                        $versand += [pscustomobject][ordered]@{ datei = $name; exit = $code; http_status = $http }
                        Write-Output "Ausgang ${name}: Exit $code, HTTP $http"
                    }
                }
            }
        }
    } else {
        # --- Modus klassisch: Ausgang dieses Auftrags signieren und senden (Benutzerkontext boemb) ---
        $gesendetDir = Join-Path $AusgangDir 'gesendet'
        $ausgangDateien = @(Get-ChildItem $AusgangDir -Filter ($AuftragId + '-r*.json') -File -ErrorAction SilentlyContinue | Sort-Object Name)
        Add-Protokoll "System | $AuftragId | Runde $Runde | Codex-Lauf beendet" "Exit: $exit | Dauer: $dauer s | Modus klassisch | Tarif: $tierWirksam | $tokText | $creditText | Ausgang-Dateien: $($ausgangDateien.Count)" ''
        $script:StatusRunde = $antwortRunde
        foreach ($f in $ausgangDateien) {
            Set-Status 'codex' "sendet $($f.Name)" 'aktiv'
            $ausgabe = & powershell -NoProfile -ExecutionPolicy Bypass -File $GrokSkript -AusgangDatei $f.FullName 2>&1 | Out-String
            $code = $LASTEXITCODE
            $http = if ($ausgabe -match 'HTTP(?:-Status:)? (\d{3})') { [int]$Matches[1] } else { 0 }
            if ($code -eq 0) {
                if (-not (Test-Path $gesendetDir)) { New-Item -ItemType Directory -Force $gesendetDir | Out-Null }
                Move-Item $f.FullName (Join-Path $gesendetDir $f.Name) -Force
                $versandStatus = 'gesendet'
                Set-Status 'codex' "$($f.Name) gesendet, Webhook HTTP $http" 'fertig' $http
            } elseif (@(2, 3, 4) -contains $code) {
                $versandStatus = 'abgelehnt'; $endCode = 11
                Set-Status 'codex' "Versand abgelehnt (Exit $code, HTTP $http)" 'fehler' $http
            } else {
                $unklarDir = Join-Path $AusgangDir 'unklar'
                if (-not (Test-Path $unklarDir)) { New-Item -ItemType Directory -Force $unklarDir | Out-Null }
                Move-Item $f.FullName (Join-Path $unklarDir $f.Name) -Force
                $versandStatus = 'unklar'; $endCode = 9
                Add-Protokoll "System | $AuftragId | Versandstatus unklar" "Ausgang $($f.Name) (Exit $code). Verschoben nach coord\ausgang\unklar\. Gestoppt, kein erneuter Versand." ''
                Set-Status 'codex' 'Versandstatus unklar - gestoppt' 'fehler'
            }
            $versand += [pscustomobject][ordered]@{ datei = $f.Name; exit = $code; http_status = $http }
            Write-Output "Ausgang $($f.Name): Exit $code, HTTP $http"
            if ($versandStatus -eq 'unklar') { break }
        }
        if (-not $fertig) { $endCode = 6 } elseif ($exit -ne 0 -and $endCode -eq 0) { $endCode = 4 }
    }

    # --- Auftragsdatei aktualisieren ---
    $auftrag = Read-Auftrag
    if ($gefunden -and -not $auftrag.codex_session_id) {
        Set-Feld $auftrag 'codex_session_id' $gefunden
        Set-Feld $auftrag 'codex_session_quelle' $quelle
    }
    $lauf = [ordered]@{
        runde = $Runde; von = 'pinnacle-automation'; an = 'codex'; kanal = $kanal; modus = $Modus
        gestartet = $start.ToString('yyyy-MM-dd HH:mm:ss'); dauer_s = $dauer; codex_exit = $exit
        zeitlimit_ueberschritten = (-not $fertig); session_id = $gefunden
        service_tier_angefordert = $ServiceTier; service_tier_wirksam = $tierWirksam
        tokens = [pscustomobject]$tok; credits_vorher = $creditVorher; credits_nachher = $creditNachher; credits_verbrauch = $creditVerbrauch
        antwort_typ = $antwortTyp; weg = $weg; weg_grund = $wegGrund; versand_status = $versandStatus; ausgang_versand = $versand
        prompt = "coord/verlauf/$AuftragId/r$Runde-prompt.md"; antwort = "coord/verlauf/$AuftragId/r$Runde-antwort.md"
    }
    $alt = @(); if ($auftrag.PSObject.Properties['codex_laeufe'] -and $auftrag.codex_laeufe) { $alt = @($auftrag.codex_laeufe) }
    Set-Feld $auftrag 'codex_laeufe' (@($alt) + @([pscustomobject]$lauf))
    if ($Modus -eq 'schema' -and $antwortTyp -and @('gesendet', 'lokal', 'kein_versand') -contains $versandStatus) {
        Set-Feld $auftrag 'aktuelle_runde' $antwortRunde
        $schliessen = ($antwortTyp -eq 'abschluss') -or ($antwortTyp -eq 'ergebnis' -and (Get-Bool $auftrag 'ergebnis_schliesst' $true))
        if ($versandStatus -eq 'kein_versand') { Set-Feld $auftrag 'status' 'test_geprueft' }
        elseif ($schliessen) {
            Set-Feld $auftrag 'status' 'abgeschlossen'
            Set-Feld $auftrag 'abgeschlossen' (Get-BerlinZeit)
            Set-Feld $auftrag 'abgeschlossen_durch' "typ=$antwortTyp in Runde $antwortRunde (Launcher, $versandStatus)"
        }
        elseif ($antwortTyp -eq 'rueckfrage') { Set-Feld $auftrag 'status' 'rueckfrage' }
        elseif ($antwortTyp -eq 'fehler') { Set-Feld $auftrag 'status' 'fehler' }
        elseif ($versandStatus -eq 'lokal') { Set-Feld $auftrag 'status' 'quittiert' }
        else { Set-Feld $auftrag 'status' 'wartet_auf_pinnacle' }
    } elseif ($endCode -ne 0) { Set-Feld $auftrag 'status' 'fehler' }
    Save-Auftrag $auftrag

    Write-Output "Session-ID: $gefunden ($quelle)"
    Write-Output "Codex-Exit: $exit (Dauer $dauer s, Modus $Modus, Tarif $tierWirksam)"
    Write-Output $tokText
    Write-Output $creditText
    if ($antwortTyp) { Write-Output "Antwort: typ=$antwortTyp, Weg=$weg ($wegGrund), Versand=$versandStatus" }
    Write-Output "Ereignisse: $eventFile"
    if ($Modus -eq 'klassisch') { Write-Output '--- Letzte Codex-Ausgabe ---'; Write-Output $letzte }
    if ($stderr -and ($exit -ne 0 -or $endCode -ne 0)) { Write-Output '--- stderr (gekuerzt) ---'; Write-Output ($stderr.Substring(0, [Math]::Min(2000, $stderr.Length))) }
    exit $endCode
}
finally {
    if ($sperre) { $sperre.Close() }
}
