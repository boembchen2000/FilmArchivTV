<#
.SYNOPSIS
  FilmArchiv TV - Paketpruefung der Haupt-App (seit P-016).
.DESCRIPTION
  - Inhalt gegen den Commit (Blob-Vergleich): erlaubt sind nur die zwei Signaturdateien zusaetzlich und - falls ein Schluessel eingesetzt
    wurde - genau eine abweichende Datei js/kern/tmdb-schluessel.js.
  - Netz-Grep (js/html/css/json): http(s)-Adressen nur in js/kern/tmdbsuche.js und nur https://api.themoviedb.org bzw. https://image.tmdb.org;
    kein fetch, WebSocket, sendBeacon, EventSource, eval, new Function. XMLHttpRequest nur in covervorab.js, start.js, tmdbsuche.js.
  - config.xml gegen den Basis-Commit: nur hinzugefuegt das Privileg internet und die zwei access origin (subdomains=false), nichts entfernt.
  - Schluessel: nur in js/kern/tmdb-schluessel.js im Paket, in keinem Git-Objekt (alle Commits, Index, Arbeitsbaum, git log -p).
    Ausgegeben werden nur Zaehler und Dateinamen, nie der Schluessel oder eine URL. Das Suchmuster geht nur ueber die Standardeingabe an git;
    der entpackte Pruefbestand wird am Ende (finally) geloescht.
#>
param([Parameter(Mandatory = $true)][string]$Commit, [Parameter(Mandatory = $true)][string]$Basis, [string]$Build = (Join-Path $env:USERPROFILE '.filmarchivtv\build'))
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$git = 'C:\Program Files\Git\cmd\git.exe'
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
$wgt = Join-Path $Build ('FaTvMain01-signiert-' + $hash + '.wgt')
$dir = Join-Path $Build ('main-wgt-entpackt-' + $hash)
$fehler = New-Object System.Collections.ArrayList
if (Test-Path $dir) { Remove-Item -Recurse -Force $dir }
$tz = Join-Path $Build ('tmp-' + $hash + '.zip')
try {
Copy-Item $wgt $tz -Force; Expand-Archive $tz $dir -Force; Remove-Item $tz
'Paket: ' + $wgt + '  Groesse ' + (Get-Item $wgt).Length + '  SHA256 ' + (Get-FileHash $wgt -Algorithm SHA256).Hash

# 1. Inhalt gegen den Commit
$tree = @{}; & $git -c core.quotepath=off ls-tree -r $hash app | ForEach-Object { $p = $_ -split "\s+", 4; $tree[$p[3].Substring(4)] = $p[2] }
$files = @(Get-ChildItem -Recurse -File $dir | ForEach-Object { $_.FullName.Substring($dir.Length + 1).Replace('\', '/') })
$lf = Join-Path $Build ('liste-' + $hash + '.txt'); [IO.File]::WriteAllLines($lf, [string[]]($files | ForEach-Object { Join-Path $dir $_ }), (New-Object Text.UTF8Encoding $false))
$hashes = @(cmd /c ('"' + $git + '" hash-object --stdin-paths < "' + $lf + '"')); Remove-Item $lf
$pk = @{}; for ($i = 0; $i -lt $files.Count; $i++) { $pk[$files[$i]] = $hashes[$i] }
$fehlend = @($tree.Keys | Where-Object { -not $pk.ContainsKey($_) })
$abw = @($tree.Keys | Where-Object { $pk.ContainsKey($_) -and $pk[$_] -ne $tree[$_] })
$extra = @($pk.Keys | Where-Object { -not $tree.ContainsKey($_) })
'Inhalt: Commit ' + $tree.Count + ', Paket ' + $pk.Count + ', fehlend ' + $fehlend.Count + ', abweichend ' + $abw.Count + ' (' + ($abw -join ',') + '), zusaetzlich: ' + ($extra -join ',')
if ($fehlend.Count) { [void]$fehler.Add('fehlende Dateien') }
if (@($abw | Where-Object { $_ -ne 'js/kern/tmdb-schluessel.js' }).Count) { [void]$fehler.Add('unerwartet abweichende Dateien') }
if (@($extra | Where-Object { $_ -notin @('author-signature.xml', 'signature1.xml') }).Count) { [void]$fehler.Add('unerwartete zusaetzliche Dateien') }

# 2. Netz-Grep
$src = @(Get-ChildItem -Recurse -File $dir -Include *.js, *.html, *.css, *.json)
$urls = @($src | Select-String -Pattern 'https?://[^\s"''<>)]+' -AllMatches | ForEach-Object { $r = $_.Path.Substring($dir.Length + 1).Replace('\', '/'); foreach ($m in $_.Matches) { [pscustomobject]@{ Datei = $r; Url = $m.Value } } })
$urlsFalsch = @($urls | Where-Object { $_.Datei -ne 'js/kern/tmdbsuche.js' -or $_.Url -notmatch '^https://(api\.themoviedb\.org|image\.tmdb\.org)(/|$)' })
$nApi = @($urls | Where-Object { $_.Datei -eq 'js/kern/tmdbsuche.js' -and $_.Url -match '^https://api\.themoviedb\.org(/|$)' }).Count
$nBild = @($urls | Where-Object { $_.Datei -eq 'js/kern/tmdbsuche.js' -and $_.Url -match '^https://image\.tmdb\.org(/|$)' }).Count
'Netz: Adressen ' + $urls.Count + ' - erlaubt in js/kern/tmdbsuche.js: api.themoviedb.org ' + $nApi + ', image.tmdb.org ' + $nBild + '; unzulaessig ' + $urlsFalsch.Count
if ($urlsFalsch.Count) { [void]$fehler.Add('unzulaessige Netzadressen'); $urlsFalsch | Group-Object Datei | ForEach-Object { '  ' + $_.Name + ': ' + $_.Count + ' unzulaessige Adresse(n)' } }
foreach ($m in @('\bfetch\s*\(', 'WebSocket', 'sendBeacon', 'EventSource', '\beval\s*\(', 'new Function')) { $n = @($src | Select-String -Pattern $m).Count; 'grep ' + $m + ' = ' + $n; if ($n) { [void]$fehler.Add('verbotener Aufruf ' + $m) } }
$xhr = @($src | Select-String -Pattern 'XMLHttpRequest' | ForEach-Object { $_.Path.Substring($dir.Length + 1).Replace('\', '/') } | Sort-Object -Unique)
'XMLHttpRequest in: ' + ($xhr -join ',')
if (@($xhr | Where-Object { $_ -notin @('js/kern/covervorab.js', 'js/start.js', 'js/kern/tmdbsuche.js') }).Count) { [void]$fehler.Add('XMLHttpRequest ausserhalb der erlaubten Dateien') }

# 3. config.xml gegen den Basis-Commit
$alt = @(& $git show ($Basis + ':app/config.xml') | ForEach-Object { $_.TrimEnd() })
$neu = @(Get-Content (Join-Path $dir 'config.xml') -Encoding UTF8 | ForEach-Object { $_.TrimEnd() })
$plus = @(Compare-Object $alt $neu | Where-Object { $_.SideIndicator -eq '=>' } | ForEach-Object { $_.InputObject.Trim() })
$minus = @(Compare-Object $alt $neu | Where-Object { $_.SideIndicator -eq '<=' } | ForEach-Object { $_.InputObject.Trim() })
$erwartet = @('<tizen:privilege name="http://tizen.org/privilege/internet"/>', '<access origin="https://api.themoviedb.org" subdomains="false"/>', '<access origin="https://image.tmdb.org" subdomains="false"/>')
$cfgOk = -not $minus.Count -and -not (Compare-Object $erwartet $plus)
'config.xml gegen ' + $Basis + ': hinzugefuegt ' + $plus.Count + ', entfernt ' + $minus.Count + ', genau die drei erwarteten Zeilen: ' + $(if ($cfgOk) { 'ja' } else { 'NEIN' })
if ($cfgOk) { '  hinzugefuegt: Privileg internet 1, access origin api.themoviedb.org 1, access origin image.tmdb.org 1 (subdomains=false)' } else { [void]$fehler.Add('config.xml weicht anders ab als erwartet') }
$priv = @(Select-String -Path (Join-Path $dir 'config.xml') -Pattern 'privilege name="([^"]+)"' -AllMatches | ForEach-Object { $_.Matches | ForEach-Object { ($_.Groups[1].Value -split '/')[-1] } })
'Privilegien: ' + (@($priv | Where-Object { $_ -match '^[a-z0-9.]+$' }) -join ', ') + $(if (@($priv | Where-Object { $_ -notmatch '^[a-z0-9.]+$' }).Count) { ' + unbekannte Eintraege' } else { '' })

# 4. Schluessel (nur Zaehler/Dateinamen)
$kd = @('TMBD-key.txt', 'TMDB-key.txt') | ForEach-Object { Join-Path $repo $_ } | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
$getrackt = @(& $git ls-files | Where-Object { $_ -match '(?i)tm[bd][bd].*key|\.dpapi$' })
if ($LASTEXITCODE -ne 0) { [void]$fehler.Add('git ls-files fehlgeschlagen') }
'Schluesseldateien im Repository (getrackt): ' + $getrackt.Count
if ($getrackt.Count) { [void]$fehler.Add('Schluesseldatei getrackt') }
if ($kd) {
    $k = ([IO.File]::ReadAllText($kd)).Trim()
    if ($k.Length -lt 20) { [void]$fehler.Add('Schluessel zu kurz fuer eine sichere Suche') } else {
        $imPaket = @(Get-ChildItem -Recurse -File $dir | Where-Object { [IO.File]::ReadAllText($_.FullName, [Text.Encoding]::GetEncoding(28591)).Contains($k) } | ForEach-Object { $_.FullName.Substring($dir.Length + 1).Replace('\', '/') })
        'Schluessel im Paket in ' + $imPaket.Count + ' Datei(en): ' + ($imPaket -join ',')
        if ($imPaket.Count -gt 1 -or @($imPaket | Where-Object { $_ -ne 'js/kern/tmdb-schluessel.js' }).Count) { [void]$fehler.Add('Schluessel ausserhalb von tmdb-schluessel.js') }
        try {
            # Exitcodes: rev-list/log nur 0; grep 0 (Treffer) oder 1 (kein Treffer), alles andere = Pruefung fehlgeschlagen
            $revs = @(& $git rev-list --all); if ($LASTEXITCODE -ne 0 -or -not $revs.Count) { [void]$fehler.Add('git rev-list fehlgeschlagen') }
            $inCommits = @($k | & $git grep -l -F -f - $revs 2>$null); if ($LASTEXITCODE -notin @(0, 1)) { [void]$fehler.Add('git grep (Commits) fehlgeschlagen') }
            $inIndex = @($k | & $git grep -l --cached -F -f - 2>$null); if ($LASTEXITCODE -notin @(0, 1)) { [void]$fehler.Add('git grep (Index) fehlgeschlagen') }
            $inBaum = @($k | & $git grep -l -F -f - 2>$null); if ($LASTEXITCODE -notin @(0, 1)) { [void]$fehler.Add('git grep (Arbeitsbaum) fehlgeschlagen') }
            $logText = (& $git log -p --all --no-color | Out-String); if ($LASTEXITCODE -ne 0 -or $logText.Length -lt 1000) { [void]$fehler.Add('git log -p fehlgeschlagen') }
            $imLog = 0; if ($logText.Contains($k)) { $imLog = 1 }; $logText = $null
        } finally { }
        'Schluessel in Git: Commits ' + $revs.Count + ' durchsucht, Treffer ' + $inCommits.Count + '; Index ' + $inIndex.Count + '; getrackter Arbeitsbaum ' + $inBaum.Count + '; git log -p ' + $imLog
        if ($inCommits.Count -or $inIndex.Count -or $inBaum.Count -or $imLog) { [void]$fehler.Add('Schluessel in Git gefunden') }
    }
    $k = $null
} else { 'Schluesseldatei fehlt - Paket ohne Schluessel' }
} catch { [void]$fehler.Add('Pruefung abgebrochen: ' + $_.Exception.Message) } finally {
    $k = $null
    foreach ($p in @($dir, $tz)) { if (Test-Path $p) { Remove-Item -Recurse -Force $p } }   # entpacktes Paket (mit Schluessel) nicht liegen lassen
    'Pruefbestand geloescht: ' + (-not (Test-Path $dir))
}

if ($fehler.Count) { 'ERGEBNIS: NICHT BESTANDEN - ' + ($fehler -join '; '); exit 1 } else { 'ERGEBNIS: BESTANDEN' }
