param([string]$Exe,[int]$Minutes=45)
$page = "file:///" + ((Resolve-Path tools/soak/page.html).Path -replace '\\','/')
Start-Process "C:\Program Files\Google\Chrome\Application\chrome.exe" "--autoplay-policy=no-user-gesture-required --no-first-run --user-data-dir=$env:RUNNER_TEMP\c $page"
Start-Sleep 8
# repeated sessions: close the normal way, nothing may stay behind
for ($i=1; $i -le 4; $i++) {
  Start-Process $Exe; Start-Sleep 25
  $n=(Get-Process Neon -EA SilentlyContinue).Count
  taskkill /IM Neon.exe 2>&1 | Out-Null; Start-Sleep 12
  $left=@(Get-Process Neon,Neon.SpaceDrag,aurora-audio-capture -EA SilentlyContinue)
  "session $i`: $n processes, after closing: $($left.Count) $(($left|%{$_.Name}) -join ',')"
  $left | Stop-Process -Force -EA SilentlyContinue; Start-Sleep 2
}
Start-Process $Exe
$t=[Diagnostics.Stopwatch]::StartNew()
for ($m=0; $m -le $Minutes; $m+=3) {
  while ($t.Elapsed.TotalMinutes -lt $m) { Start-Sleep 2 }
  $p=Get-CimInstance Win32_Process -Filter "Name='Neon.exe'"
  $rows=$p | %{ $g=Get-Process -Id $_.ProcessId -EA SilentlyContinue; if($g){ $kind= if($_.CommandLine -match '--type=([\w-]+)'){ $Matches[1] } else {'main'}; if($_.CommandLine -match 'utility-sub-type=[\w.]*?\.(\w+)(\s|$)'){$kind+=':'+$Matches[1]}; [pscustomobject]@{k=$kind;mb=[math]::Round($g.PrivateMemorySize64/1MB);h=$g.HandleCount;th=$g.Threads.Count;cpu=[math]::Round($g.CPU,1)} } }
  "SOAK $m min total $(($rows|Measure-Object mb -Sum).Sum) MB handles $(($rows|Measure-Object h -Sum).Sum) | " + (($rows|Sort-Object k|%{ "$($_.k) $($_.mb)MB h$($_.h) t$($_.th) c$($_.cpu)" }) -join ' | ')
}
$l=Get-ChildItem "$env:APPDATA\Neon\logs" -Filter Neon*.log | Sort-Object LastWriteTime | Select-Object -Last 1
"--- log"; Get-Content $l.FullName | Select-String 'Cover|UiPatch|backup|ERROR|WARN|Exception' | Select-Object -First 25 | %{ $_.Line.Substring(0,[math]::Min(220,$_.Line.Length)) }
"--- backups"; Get-ChildItem "$([Environment]::GetFolderPath('MyDocuments'))\Neon-backups\auto" -EA SilentlyContinue | %{ "$($_.Name) $($_.Length)" }
