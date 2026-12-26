<#
Starts and ends the real helper next to stand-ins for VRChat, SteamVR (vrserver) and Neon, on a PC without SteamVR.
It checks the life of the process, not the dragging: that needs a headset.
#>
param([Parameter(Mandatory)][string]$Helper)
$ErrorActionPreference = 'Stop'
$Helper = (Resolve-Path $Helper).Path
$dir = Join-Path ([IO.Path]::GetTempPath()) "neon-lifecycle-$PID"
New-Item -ItemType Directory $dir | Out-Null
$status = Join-Path $dir 'status.json'
$log = Join-Path $dir 'spacedrag.log'
'{"enabled":true}' | Set-Content (Join-Path $dir 'settings.json')
$fakes = @{}

function Fake($name) {
    $exe = Join-Path $dir "$name.exe"
    if (-not (Test-Path $exe)) { Copy-Item C:\Windows\System32\PING.EXE $exe }
    $fakes[$name] = Start-Process $exe -ArgumentList '-n 900 127.0.0.1' -PassThru -WindowStyle Hidden
}
function EndFake($name) { $fakes[$name] | Stop-Process -Force; $fakes[$name].WaitForExit(5000) | Out-Null }
function Start-Helper {
    if (Test-Path $log) { Remove-Item $log }
    Start-Process $Helper -ArgumentList "--settings `"$(Join-Path $dir 'settings.json')`" --status `"$status`" --base `"$(Join-Path $dir 'base.json')`"" -PassThru
}
function Must-End($p, $seconds, $why) {
    $t = [Diagnostics.Stopwatch]::StartNew()
    if (-not $p.WaitForExit($seconds * 1000)) { Get-Content $log -ErrorAction SilentlyContinue; throw "$why`: still running after $seconds s" }
    Write-Host ("ok: {0} (ended after {1:n1} s)" -f $why, $t.Elapsed.TotalSeconds)
}
function Must-Run($p, $why) { if ($p.HasExited) { Get-Content $log -ErrorAction SilentlyContinue; throw "$why`: it is not running" }; Write-Host "ok: $why" }

try {
    # nothing else is running: it must not even try, that is what used to open SteamVR
    $p = Start-Helper
    Must-End $p 5 'ends at once without VRChat and SteamVR'
    if ((Get-Content $log -Raw) -match 'OpenVR init') { throw 'it asked for SteamVR although SteamVR was closed' }

    Fake 'VRChat'; Fake 'Neon'
    $p = Start-Helper
    Must-End $p 5 'ends at once while SteamVR is closed'
    if ((Get-Content $log -Raw) -match 'OpenVR init') { throw 'it asked for SteamVR although SteamVR was closed' }

    # everything seems to be there, but SteamVR refuses (no headset): stay, ask less and less often
    Fake 'vrserver'
    $p = Start-Helper
    Start-Sleep 3
    Must-Run $p 'stays while VRChat, SteamVR and Neon run'
    $second = Start-Helper
    Must-End $second 5 'a second helper ends by itself'
    Must-Run $p 'the first one is not disturbed by it'

    # Neon closes or updates
    $quit = [Threading.EventWaitHandle]::OpenExisting('Local\Neon.SpaceDrag.Quit')
    $quit.Set() | Out-Null
    Must-End $p 2 'ends when Neon asks'
    $quit.Dispose()

    # and can be started again right away
    $p = Start-Helper
    Start-Sleep 2
    Must-Run $p 'starts again after that'

    EndFake 'vrserver'
    Must-End $p 8 'ends when SteamVR closes'

    Fake 'vrserver'
    $p = Start-Helper
    Start-Sleep 2
    Must-Run $p 'starts again with the next SteamVR'
    EndFake 'VRChat'
    Must-End $p 8 'ends when VRChat closes'

    # Neon crashes: nobody can ask any more
    Fake 'VRChat'
    $p = Start-Helper
    Start-Sleep 2
    EndFake 'Neon'
    Must-End $p 20 'ends by itself when Neon is killed'
}
finally {
    foreach ($f in $fakes.Values) { if (-not $f.HasExited) { $f | Stop-Process -Force } }
    Get-Process Neon.SpaceDrag -ErrorAction SilentlyContinue | Stop-Process -Force
}
