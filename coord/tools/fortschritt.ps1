<#
.SYNOPSIS
  FilmArchivTV: Lokale Fortschrittsanzeige der Kommunikation Pinnacle Automation <-> Codex (ohne KI-Aufrufe).
.DESCRIPTION
  WinForms-Fenster (PowerShell 5.1, keine Installation). Aktualisiert sich alle 1,5 s aus
  C:\Users\boemb\.filmarchivtv\status.json, coord\auftraege\<Id>.json, der Lauf-Sperre, coord\PROTOKOLL.md und den Logs.
  Liest nur, schreibt nichts, ruft keine KI auf. Laeuft nur einmal gleichzeitig.
  Start: powershell -WindowStyle Hidden -ExecutionPolicy Bypass -File coord\tools\fortschritt.ps1
#>
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Continue'

$PrivatDir = 'C:\Users\boemb\.filmarchivtv'
$StatusDatei = Join-Path $PrivatDir 'status.json'
$LogDir = Join-Path $PrivatDir 'logs'
$ProjektRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$CoordDir = Join-Path $ProjektRoot 'coord'
$AuftragDir = Join-Path $CoordDir 'auftraege'
$ProtokollDatei = Join-Path $CoordDir 'PROTOKOLL.md'

$script:mx = New-Object System.Threading.Mutex($false, 'Local\FilmArchivTV-Fortschritt')
$frei = $false
try { $frei = $script:mx.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $frei = $true }
if (-not $frei) { exit 0 }

$F = @{
    aktiv   = [Drawing.Color]::FromArgb(46, 160, 67)
    wartet  = [Drawing.Color]::FromArgb(212, 140, 0)
    fertig  = [Drawing.Color]::FromArgb(95, 104, 116)
    fehler  = [Drawing.Color]::FromArgb(207, 34, 46)
    geweckt = [Drawing.Color]::FromArgb(9, 105, 218)
    text    = [Drawing.Color]::FromArgb(235, 238, 242)
    grau    = [Drawing.Color]::FromArgb(160, 168, 178)
    hg      = [Drawing.Color]::FromArgb(24, 26, 31)
    hg2     = [Drawing.Color]::FromArgb(34, 37, 44)
}

$form = New-Object Windows.Forms.Form
$form.Text = 'FilmArchivTV – Kommunikation Pinnacle Automation ⇄ Codex'
$form.Size = New-Object Drawing.Size(700, 600)
$form.MinimumSize = New-Object Drawing.Size(560, 460)
$form.StartPosition = 'CenterScreen'
$form.BackColor = $F.hg
$form.ForeColor = $F.text
$form.Font = New-Object Drawing.Font('Segoe UI', 10)

$liste = New-Object Windows.Forms.ListBox
$liste.Dock = 'Fill'; $liste.BackColor = $F.hg2; $liste.ForeColor = $F.text; $liste.BorderStyle = 'None'
$liste.Font = New-Object Drawing.Font('Consolas', 9)
$form.Controls.Add($liste)

$fuss = New-Object Windows.Forms.Label
$fuss.Dock = 'Bottom'; $fuss.Height = 24; $fuss.ForeColor = $F.grau; $fuss.TextAlign = 'MiddleLeft'
$fuss.Padding = New-Object Windows.Forms.Padding(10, 0, 0, 0)
$form.Controls.Add($fuss)

$verlaufTitel = New-Object Windows.Forms.Label
$verlaufTitel.Dock = 'Top'; $verlaufTitel.Height = 26; $verlaufTitel.Text = '  Letzte Ereignisse'; $verlaufTitel.ForeColor = $F.grau
$verlaufTitel.TextAlign = 'BottomLeft'
$form.Controls.Add($verlaufTitel)

$tbl = New-Object Windows.Forms.TableLayoutPanel
$tbl.Dock = 'Top'; $tbl.ColumnCount = 2; $tbl.AutoSize = $true; $tbl.Padding = New-Object Windows.Forms.Padding(12, 8, 12, 4)
[void]$tbl.ColumnStyles.Add((New-Object Windows.Forms.ColumnStyle([Windows.Forms.SizeType]::Absolute, 200)))
[void]$tbl.ColumnStyles.Add((New-Object Windows.Forms.ColumnStyle([Windows.Forms.SizeType]::Percent, 100)))
$W = @{}
foreach ($z in @(
        @('auftrag', 'Aktueller Auftrag'), @('agent', 'Aktiver Agent'), @('taetigkeit', 'Aktuelle Tätigkeit'),
        @('runde', 'Kommunikationsrunde'), @('dauer', 'Vergangene Zeit'), @('aktivitaet', 'Letzte Aktivität'),
        @('codex', 'Codex'), @('pinnacle', 'Pinnacle Automation'))) {
    $l = New-Object Windows.Forms.Label
    $l.Text = $z[1]; $l.AutoSize = $true; $l.ForeColor = $F.grau; $l.Margin = New-Object Windows.Forms.Padding(3, 7, 3, 7)
    $v = New-Object Windows.Forms.Label
    $v.Text = '–'; $v.AutoSize = $true; $v.MaximumSize = New-Object Drawing.Size(440, 0)
    $v.Font = New-Object Drawing.Font('Segoe UI', 10.5, [Drawing.FontStyle]::Bold); $v.Margin = New-Object Windows.Forms.Padding(3, 7, 3, 7)
    $tbl.Controls.Add($l); $tbl.Controls.Add($v); $W[$z[0]] = $v
}
$form.Controls.Add($tbl)

$banner = New-Object Windows.Forms.Label
$banner.Dock = 'Top'; $banner.Height = 54; $banner.TextAlign = 'MiddleCenter'
$banner.Font = New-Object Drawing.Font('Segoe UI', 15, [Drawing.FontStyle]::Bold)
$banner.ForeColor = [Drawing.Color]::White; $banner.BackColor = $F.fertig; $banner.Text = 'Lade …'
$form.Controls.Add($banner)

function Lies-Json([string]$p) {
    try { if (Test-Path $p) { return (Get-Content $p -Raw -Encoding UTF8 | ConvertFrom-Json) } } catch { }
    return $null
}
function Zeit([object]$s) {
    if (-not $s) { return $null }
    $d = [DateTimeOffset]::MinValue
    if ([DateTimeOffset]::TryParse([string]$s, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::AssumeLocal, [ref]$d)) { return $d }
    return $null
}
function Vor($d) {
    if (-not $d) { return '–' }
    $s = [int]([DateTimeOffset]::Now - $d).TotalSeconds; if ($s -lt 0) { $s = 0 }
    $t = if ($s -lt 120) { "vor $s s" } elseif ($s -lt 7200) { "vor $([int][Math]::Floor($s / 60)) min" } else { "vor $([int][Math]::Floor($s / 3600)) h" }
    return $d.ToLocalTime().ToString('HH:mm:ss') + "  ($t)"
}
function Dauer([TimeSpan]$ts) {
    if ($ts.TotalSeconds -lt 0) { $ts = [TimeSpan]::Zero }
    if ($ts.TotalHours -ge 1) { return ('{0}:{1:00}:{2:00} h' -f [int][Math]::Floor($ts.TotalHours), $ts.Minutes, $ts.Seconds) }
    return ('{0}:{1:00} min' -f $ts.Minutes, $ts.Seconds)
}
function Sperre-Belegt([string]$id) {
    if (-not $id) { return $false }
    $f = Join-Path $PrivatDir "lock-$id.lock"
    if (-not (Test-Path $f)) { return $false }
    try { $h = [IO.File]::Open($f, 'Open', 'Read', 'ReadWrite'); $h.Close(); return $false } catch { return $true }
}
$script:codexProzesse = 0
$script:prozessZaehler = 0
$script:alterVerlauf = ''

function Aktualisiere {
    $st = Lies-Json $StatusDatei
    $id = if ($st -and $st.auftrag_id) { [string]$st.auftrag_id } else { $null }
    if (-not $id) {
        $neu = Get-ChildItem $AuftragDir -Filter '*.json' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if ($neu) { $id = $neu.BaseName }
    }
    $af = if ($id) { Join-Path $AuftragDir "$id.json" } else { $null }
    $a = if ($af) { Lies-Json $af } else { $null }

    $titel = if ($a -and $a.titel) { " – $($a.titel)" } else { '' }
    $astatus = if ($a -and $a.status) { [string]$a.status } else { '?' }
    $W.auftrag.Text = "$id$titel  [$astatus]"

    $cx = if ($st -and $st.agenten) { $st.agenten.codex } else { $null }
    $pn = if ($st -and $st.agenten) { $st.agenten.pinnacle } else { $null }
    $aktiv = if ($st) { [string]$st.aktiver_agent } else { 'keiner' }
    $W.agent.Text = switch ($aktiv) { 'codex' { 'Codex' } 'pinnacle' { 'Pinnacle Automation' } default { 'keiner' } }
    $W.agent.ForeColor = if ($aktiv -eq 'keiner') { $F.grau } else { $F.aktiv }

    $letzter = $null
    if ($st -and $st.verlauf) { $letzter = @($st.verlauf)[-1] }
    $W.taetigkeit.Text = if ($letzter) { "$($letzter.taetigkeit)  ($(if ($letzter.agent -eq 'codex') { 'Codex' } else { 'Pinnacle' }))" } else { '–' }

    $max = if ($a -and $a.max_runden) { [int]$a.max_runden } else { 5 }
    $rn = 0
    if ($st -and $st.runde) { $rn = [int]$st.runde }
    if ($a -and $a.aktuelle_runde -and [int]$a.aktuelle_runde -gt $rn) { $rn = [int]$a.aktuelle_runde }
    $W.runde.Text = "$rn / $max"
    $W.runde.ForeColor = if ($rn -ge $max) { $F.fehler } elseif ($rn -ge $max - 1) { $F.wartet } else { $F.text }

    $beginn = if ($a -and $a.gestartet) { Zeit $a.gestartet } elseif ($a) { Zeit $a.erstellt } else { $null }
    $ende = if ($a -and $astatus -eq 'abgeschlossen') { Zeit $a.abgeschlossen } else { $null }
    if ($beginn -and $ende) { $W.dauer.Text = (Dauer ($ende - $beginn)) + '  (abgeschlossen)' }
    elseif ($astatus -eq 'offen' -and -not ($a -and $a.gestartet)) { $W.dauer.Text = '– (noch nicht gestartet)' }
    elseif ($beginn) { $W.dauer.Text = (Dauer ([DateTimeOffset]::Now - $beginn)) + '  seit Auftragsbeginn' }
    else { $W.dauer.Text = '–' }

    $zeiten = @()
    if ($st) { $z = Zeit $st.aktualisiert; if ($z) { $zeiten += $z } }
    foreach ($p in @($af, $ProtokollDatei)) { if ($p -and (Test-Path $p)) { $zeiten += [DateTimeOffset](Get-Item $p).LastWriteTime } }
    $lg = Get-ChildItem $LogDir -Filter '*.jsonl' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($lg) { $zeiten += [DateTimeOffset]$lg.LastWriteTime }
    $neueste = $zeiten | Sort-Object -Descending | Select-Object -First 1
    $W.aktivitaet.Text = Vor $neueste

    # Codex: Lauf-Sperre + Prozess "codex exec"
    $script:prozessZaehler++
    if ($script:prozessZaehler % 4 -eq 1) {
        try { $script:codexProzesse = @(Get-CimInstance Win32_Process -Filter "Name='codex.exe'" -ErrorAction Stop | Where-Object { $_.CommandLine -match '\sexec(\s|$)' }).Count } catch { $script:codexProzesse = 0 }
    }
    $laeuft = (Sperre-Belegt $id) -or ($script:codexProzesse -gt 0)
    if ($laeuft) {
        $W.codex.Text = "läuft – " + $(if ($cx) { "$($cx.taetigkeit) ($(Vor (Zeit $cx.zeit)))" } else { 'codex exec aktiv' })
        $W.codex.ForeColor = $F.aktiv
    } elseif ($cx -and $cx.zustand -eq 'fehler') {
        $W.codex.Text = "Fehler – $($cx.taetigkeit)"; $W.codex.ForeColor = $F.fehler
    } else {
        $W.codex.Text = 'untätig' + $(if ($cx) { " – zuletzt: $($cx.taetigkeit) ($(Vor (Zeit $cx.zeit)))" } else { '' })
        $W.codex.ForeColor = $F.grau
    }

    # Pinnacle: letzter Webhook-POST + Statuseintraege
    $wh = if ($st) { $st.letzter_webhook } else { $null }
    $whZeit = if ($wh) { Zeit $wh.zeit } else { $null }
    $pnZeit = if ($pn) { Zeit $pn.zeit } else { $null }
    $pinZustand = 'untaetig'
    if ($whZeit -and (-not $pnZeit -or $whZeit -gt $pnZeit) -and ([DateTimeOffset]::Now - $whZeit).TotalMinutes -lt 10) {
        $pinZustand = 'geweckt'; $W.pinnacle.Text = "geweckt – Webhook HTTP $($wh.http_status) $(Vor $whZeit), Routine startet"; $W.pinnacle.ForeColor = $F.geweckt
    } elseif ($pn -and $pn.zustand -eq 'aktiv' -and $pnZeit -and ([DateTimeOffset]::Now - $pnZeit).TotalMinutes -lt 15) {
        $pinZustand = 'arbeitet'; $W.pinnacle.Text = "arbeitet – $($pn.taetigkeit) ($(Vor $pnZeit))"; $W.pinnacle.ForeColor = $F.aktiv
    } elseif ($pn -and $pn.zustand -eq 'fehler') {
        $pinZustand = 'fehler'; $W.pinnacle.Text = "Fehler – $($pn.taetigkeit)"; $W.pinnacle.ForeColor = $F.fehler
    } elseif ($pn -and $pn.zustand -eq 'wartet') {
        $pinZustand = 'wartet'; $W.pinnacle.Text = "wartet – $($pn.taetigkeit) ($(Vor $pnZeit))"; $W.pinnacle.ForeColor = $F.wartet
    } else {
        $W.pinnacle.Text = 'untätig' + $(if ($pn) { " – zuletzt: $($pn.taetigkeit) ($(Vor $pnZeit))" } else { '' }); $W.pinnacle.ForeColor = $F.grau
    }

    # Banner
    if ($laeuft) { $banner.BackColor = $F.aktiv; $banner.Text = "$id · Codex arbeitet" }
    elseif ($pinZustand -eq 'geweckt') { $banner.BackColor = $F.geweckt; $banner.Text = "$id · Pinnacle Automation wird geweckt" }
    elseif ($pinZustand -eq 'arbeitet') { $banner.BackColor = $F.aktiv; $banner.Text = "$id · Pinnacle Automation arbeitet" }
    elseif (($cx -and $cx.zustand -eq 'fehler') -or $pinZustand -eq 'fehler' -or $astatus -eq 'fehler') { $banner.BackColor = $F.fehler; $banner.Text = "$id · Fehler – siehe Protokoll" }
    elseif ($astatus -eq 'abgeschlossen') { $banner.BackColor = $F.fertig; $banner.Text = "$id · abgeschlossen" }
    elseif (@('laeuft', 'rueckfrage', 'wartet_auf_pinnacle') -contains $astatus) { $banner.BackColor = $F.wartet; $banner.Text = "$id · wartet ($astatus)" }
    else { $banner.BackColor = $F.fertig; $banner.Text = "$id · $astatus" }

    # Verlauf
    $zeilen = @()
    if ($st -and $st.verlauf) {
        foreach ($e in (@($st.verlauf) | Select-Object -Last 14)) {
            $t = Zeit $e.zeit
            $hh = if ($t) { $t.ToLocalTime().ToString('HH:mm:ss') } else { '--:--:--' }
            $ag = if ($e.agent -eq 'codex') { 'Codex   ' } else { 'Pinnacle' }
            $zeilen += "$hh  $ag  $(([string]$e.zustand).PadRight(6))  $($e.auftrag_id) R$($e.runde)  $($e.taetigkeit)"
        }
        [array]::Reverse($zeilen)
    }
    $neuText = $zeilen -join '|'
    if ($script:alterVerlauf -ne $neuText) {
        $liste.BeginUpdate(); $liste.Items.Clear(); foreach ($z in $zeilen) { [void]$liste.Items.Add($z) }; $liste.EndUpdate()
        $script:alterVerlauf = $neuText
    }
    $fuss.Text = "Aktualisiert $((Get-Date).ToString('HH:mm:ss')) · alle 1,5 s · lokal, ohne KI-Aufrufe"
}

$timer = New-Object Windows.Forms.Timer
$timer.Interval = 1500
$timer.Add_Tick({ try { Aktualisiere } catch { $fuss.Text = 'Anzeigefehler: ' + $_.Exception.Message } })
$form.Add_Shown({ try { Aktualisiere } catch { }; $timer.Start() })
$form.Add_FormClosed({ $timer.Stop(); try { $script:mx.ReleaseMutex() } catch { } })
[Windows.Forms.Application]::EnableVisualStyles()
[void]$form.ShowDialog()
