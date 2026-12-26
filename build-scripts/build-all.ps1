#!/usr/bin/env pwsh

[CmdletBinding()]
param (
    [Parameter()]
    [Switch]
    $NoCI
)

$ErrorActionPreference = "Stop"

cd "$PSScriptRoot/.."

$root = Resolve-Path .

$Date = Get-Date -format yyyyMMdd
$ZipName = "Neon_" + $Date + ".zip"
$SetupName = "Neon_" + $Date + "_Setup_x64.exe"

Write-Host "Building .Net..." -ForegroundColor Green

dotnet build Dotnet\VRCX-Cef.csproj -p:Configuration=Release -p:WarningLevel=0 -p:Platform=x64 -t:"Clean;Build" -maxcpucount --runtime win-x64 --self-contained

# The helpers go into build\Cef after the app build above, its Clean would remove them
Write-Host "Building the helpers..." -ForegroundColor Green
dotnet build SpaceDrag\SpaceDrag.csproj -p:Configuration=Release -p:WarningLevel=0 -p:Platform=x64 -p:PlatformTarget=x64 --runtime win-x64 --self-contained
cargo build --release --manifest-path AuraAudio\Cargo.toml
New-Item -ItemType Directory -Path "build\Cef\AuraAudio" -Force | Out-Null
Copy-Item "AuraAudio\target\release\aurora-audio-capture.exe" "build\Cef\AuraAudio\" -Force

Write-Host "Building Node.js..." -ForegroundColor Green
Remove-Item -Path "node_modules" -Force -Recurse -ErrorAction SilentlyContinue

if ($NoCI) {
    npm install --package-lock-only=false --no-save
}
else {
    npm ci --loglevel=error
}

# this is for some long forgotten reason, possibly something returning non-zero despite a passing build
$ErrorActionPreference = "Continue"

npm run prod

$ErrorActionPreference = "Stop"

Remove-Item -Path "build\Cef\html" -Force -Recurse -ErrorAction SilentlyContinue
New-Item -ItemType Junction -Path "$root\build\Cef\html" -Target "$root\build\html"

Write-Host "Creating Zip..." -ForegroundColor Green
cd "build\Cef"
7z a -tzip $ZipName * -mx=7 -xr0!"*.log" -xr0!"*.pdb"
Move-Item $ZipName ..\..\$ZipName -Force
cd ..\..\

Write-Host "Creating Installer..." -ForegroundColor Green
$version = (Get-Content -Path "Version" -Raw).Trim()
cd "Installer"
Out-File -FilePath "version_define.nsh" -Encoding UTF8 -InputObject "!define PRODUCT_VERSION_FROM_FILE `"$version.0`""
$nsisPath = "C:\Program Files (x86)\NSIS\makensis.exe"
&$nsisPath installer.nsi
Start-Sleep -Seconds 1
Move-Item Neon_Setup_x64.exe ..\$SetupName -Force
cd ..

Write-Host "Creating SHA256-hash..." -ForegroundColor Green
$hash = Get-FileHash -Path $SetupName -Algorithm SHA256
$hashLine = "$($hash.Hash)  $SetupName"
$hashLine | Out-File -FilePath "SHA256SUMS.txt" -Encoding ASCII

Write-Host "Done!" -ForegroundColor Green
