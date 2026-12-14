<#
.SYNOPSIS
  FilmArchiv TV - Paketbau der Haupt-App (seit P-016).
.DESCRIPTION
  1. git archive (nur app/) aus dem angegebenen Commit nach <Build>\main-src-<hash> (ausserhalb des Repositorys).
  2. TMDb-Schluessel NUR dort einsetzen: app\js\kern\tmdb-schluessel.js wird aus der lokalen Schluesseldatei im Projektordner
     erzeugt (TMBD-key.txt mit Tippfehler, ersatzweise TMDB-key.txt; per .gitignore ausgeschlossen). tmdb-key.dpapi wird nie gelesen.
     Eingesetzt wird nur ein v4-Lesezugriffstoken (die App sendet es nur im Authorization-Kopf). Ein v3-Schluessel wird nicht
     eingesetzt, weil er in der URL stuende. Fehlt die Datei oder passt das Format nicht, bleibt die Vorlage (ohne Schluessel) im Paket: die Coversuche ist dann still aus.
     Der Schluessel wird nie ausgegeben oder protokolliert; berichtet wird nur das Format.
  3. tizen package -t wgt -s FilmArchivTV (Profil ohne Kennwort; Standardeingabe aus leerer Datei - eine Kennwortabfrage bricht ab).
  4. Ergebnis: <Build>\FaTvMain01-signiert-<hash>.wgt (Groesse, SHA256). Die Zwischenordner (mit Schluessel) werden danach geloescht.
  Der Build-Ordner muss ausserhalb des Repositorys liegen.
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File tools\paket-bauen.ps1 -Commit HEAD
#>
param([string]$Commit = 'HEAD', [string]$Build = (Join-Path $env:USERPROFILE '.filmarchivtv\build'))
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$git = 'C:\Program Files\Git\cmd\git.exe'
$tizen = 'C:\tizen-studio\tools\ide\bin\tizen.bat'
Set-Location $repo
# Build-Ordner: absoluter lokaler Pfad, tatsaechlich aufgeloest, ohne Reparse Points (Junction/Symlink), ausserhalb des Repositorys und
# ausserhalb jedes Git-Arbeitsbaums (git loest Junctions/subst selbst auf). Danach wird nur noch der aufgeloeste Pfad verwendet.
if (-not [IO.Path]::IsPathRooted($Build) -or $Build -match '^[\\/]{2}' -or $Build -notmatch '^[A-Za-z]:\\') { throw 'Build-Ordner muss ein absoluter lokaler Pfad sein - abgebrochen' }
if ($Build.TrimEnd('\', '/') -match '^[A-Za-z]:$') { throw 'Build-Ordner darf keine Laufwerkswurzel sein - abgebrochen' }
if ((New-Object IO.DriveInfo($Build.Substring(0, 1))).DriveType -ne [IO.DriveType]::Fixed) { throw 'Build-Ordner liegt nicht auf einem lokalen festen Datentraeger - abgebrochen' }
New-Item -ItemType Directory -Force -Path $Build | Out-Null
$bi = Get-Item -LiteralPath $Build -Force
for ($x = $bi; $x; $x = $x.Parent) { if ($x.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Build-Pfad enthaelt einen Reparse Point - abgebrochen' } }
if ($null -eq $bi.Parent) { throw 'Build-Ordner darf keine Laufwerkswurzel sein - abgebrochen' }
$Build = $bi.FullName.TrimEnd('\')
$rv = (Get-Item -LiteralPath $repo -Force).FullName.TrimEnd('\') + '\'
if (($Build + '\').StartsWith($rv, [StringComparison]::OrdinalIgnoreCase)) { throw 'Build-Ordner liegt im Repository - abgebrochen (nur ausserhalb erlaubt)' }
$eap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; $gitAus = (& $git -C $Build rev-parse --show-toplevel 2>&1 | Out-String); $gitCode = $LASTEXITCODE; $ErrorActionPreference = $eap
if ($gitCode -eq 0) { throw 'Build-Ordner liegt in einem Git-Arbeitsbaum - abgebrochen (nur ausserhalb erlaubt)' }
if ($gitAus -notmatch 'not a git repository') { throw 'Git-Pruefung des Build-Ordners unerwartet fehlgeschlagen - abgebrochen' }
$hash = (& $git rev-parse --short=7 $Commit).Trim()
$src = Join-Path $Build "main-src-$hash"; $zip = Join-Path $Build "main-zip-$hash.zip"; $out = Join-Path $Build "main-out-$hash"
foreach ($p in @($src, $out)) { if (Test-Path $p) { Remove-Item -Recurse -Force $p } }
if (Test-Path $zip) { Remove-Item -Force $zip }
try {
& $git archive --format=zip -o $zip $hash app
if ($LASTEXITCODE -ne 0) { throw 'git archive fehlgeschlagen' }
Expand-Archive $zip $src -Force
$ziel = Join-Path $src 'app\js\kern\tmdb-schluessel.js'
if (-not (Test-Path $ziel)) { throw 'app/js/kern/tmdb-schluessel.js fehlt im Commit' }

$kd = @('TMBD-key.txt', 'TMDB-key.txt') | ForEach-Object { Join-Path $repo $_ } | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
$format = 'fehlt - Coversuche im Paket still aus'
if ($kd) {
    $k = ([IO.File]::ReadAllText($kd)).Trim()
    $art = $null
    if ($k -cmatch '^[0-9a-f]{32}$') { $format = 'v3-API-Key (32 Hex-Zeichen) - NICHT eingesetzt (stuende in der URL; noetig ist das v4-Lesezugriffstoken), Coversuche im Paket still aus' }
    elseif ($k -cmatch '^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$') { $art = 'v4'; $format = 'v4-Bearer-Token (' + $k.Length + ' Zeichen)' }
    else { $format = 'unbekanntes Format (' + $k.Length + ' Zeichen) - nicht verwendet, Coversuche still aus' }
    if ($art) {
        $t = [IO.File]::ReadAllText($ziel)
        if (([regex]::Matches($t, 'var schluessel = null;')).Count -ne 1) { throw 'Vorlage tmdb-schluessel.js unerwartet' }
        $t = $t.Replace('var schluessel = null;', 'var schluessel = { art: "' + $art + '", wert: "' + $k + '" };')
        [IO.File]::WriteAllText($ziel, $t, (New-Object Text.UTF8Encoding $false))
    }
    $k = $null; $t = $null
}
'Schluessel: ' + $format

New-Item -ItemType Directory -Force $out | Out-Null
$leer = Join-Path $Build 'leer.txt'; if (-not (Test-Path $leer)) { New-Item -ItemType File $leer | Out-Null }
$log = Join-Path $Build ('package-' + $hash + '.log')
$argumente = @('package', '-t', 'wgt', '-s', 'FilmArchivTV', '-o', ('"' + $out + '"'), '--', ('"' + (Join-Path $src 'app') + '"'))
$p = Start-Process -FilePath $tizen -ArgumentList $argumente -RedirectStandardInput $leer -RedirectStandardOutput $log -RedirectStandardError ($log + '.err') -NoNewWindow -Wait -PassThru
$txt = (Get-Content $log -Raw) + (Get-Content ($log + '.err') -Raw)
if ($txt -match '(?i)password|kennwort') { throw 'tizen package fragt nach einem Kennwort - abgebrochen' }
$wgt = Get-ChildItem $out -Filter *.wgt | Select-Object -First 1
if (-not $wgt) { throw ('kein Paket erzeugt (Exit ' + $p.ExitCode + '), siehe ' + $log) }
$fertig = Join-Path $Build ('FaTvMain01-signiert-' + $hash + '.wgt')
Copy-Item $wgt.FullName $fertig -Force
} finally {
    foreach ($p in @($src, $out, $zip)) { if (Test-Path $p) { Remove-Item -Recurse -Force $p } }   # Zwischenstaende mit Schluessel nicht liegen lassen
}
'Paket: ' + $fertig
'Groesse: ' + (Get-Item $fertig).Length
'SHA256: ' + (Get-FileHash $fertig -Algorithm SHA256).Hash
