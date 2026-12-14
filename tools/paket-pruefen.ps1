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
$bv = [IO.Path]::GetFullPath($Build).TrimEnd('\') + '\'; $rv = [IO.Path]::GetFullPath($repo).TrimEnd('\') + '\'
if ($bv.StartsWith($rv, [StringComparison]::OrdinalIgnoreCase)) { throw 'Build-Ordner liegt im Repository - abgebrochen (nur ausserhalb erlaubt)' }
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
'Netz: Adressen ' + $urls.Count + ' (Dateien: ' + (($urls | Select-Object -ExpandProperty Datei -Unique) -join ',') + '; Hosts: ' + (($urls | ForEach-Object { ($_.Url -split '/')[2] } | Sort-Object -Unique) -join ',') + '), unzulaessig ' + $urlsFalsch.Count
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
'config.xml gegen ' + $Basis + ': hinzugefuegt ' + $plus.Count + ', entfernt ' + $minus.Count
$plus | ForEach-Object { '  + ' + $_ }
if ($minus.Count -or (Compare-Object $erwartet $plus)) { [void]$fehler.Add('config.xml weicht anders ab als erwartet') }
'Privilegien: ' + ((Select-String -Path (Join-Path $dir 'config.xml') -Pattern 'privilege name="([^"]+)"' -AllMatches | ForEach-Object { $_.Matches | ForEach-Object { ($_.Groups[1].Value -split '/')[-1] } }) -join ', ')

# 4. Schluessel (nur Zaehler/Dateinamen)
$kd = @('TMBD-key.txt', 'TMDB-key.txt') | ForEach-Object { Join-Path $repo $_ } | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
$getrackt = @(& $git ls-files | Where-Object { $_ -match '(?i)tm[bd][bd].*key|\.dpapi$' })
'Schluesseldateien im Repository (getrackt): ' + $getrackt.Count
if ($getrackt.Count) { [void]$fehler.Add('Schluesseldatei getrackt') }
if ($kd) {
    $k = ([IO.File]::ReadAllText($kd)).Trim()
    if ($k.Length -lt 20) { [void]$fehler.Add('Schluessel zu kurz fuer eine sichere Suche') } else {
        $imPaket = @(Get-ChildItem -Recurse -File $dir | Where-Object { [IO.File]::ReadAllText($_.FullName, [Text.Encoding]::GetEncoding(28591)).Contains($k) } | ForEach-Object { $_.FullName.Substring($dir.Length + 1).Replace('\', '/') })
        'Schluessel im Paket in ' + $imPaket.Count + ' Datei(en): ' + ($imPaket -join ',')
        if ($imPaket.Count -gt 1 -or @($imPaket | Where-Object { $_ -ne 'js/kern/tmdb-schluessel.js' }).Count) { [void]$fehler.Add('Schluessel ausserhalb von tmdb-schluessel.js') }
        try {
            $revs = @(& $git rev-list --all)
            $inCommits = @($k | & $git grep -l -F -f - $revs 2>$null)
            $inIndex = @($k | & $git grep -l --cached -F -f - 2>$null)
            $inBaum = @($k | & $git grep -l -F -f - 2>$null)
            $imLog = 0; if ((& $git log -p --all --no-color | Out-String).Contains($k)) { $imLog = 1 }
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
