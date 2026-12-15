# Install against the existing loopback L-Town demo only.
param([string]$Data = "output/playwright/ct/release-data", [switch]$SkipSchedule)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$target = Join-Path $env:LOCALAPPDATA "AquaTwin-X-CD"
$dataRoot = (Resolve-Path -LiteralPath $Data).Path
$python = (Get-Command python.exe).Source
foreach ($tool in 'git.exe','gh.exe','docker.exe') { Get-Command $tool | Out-Null }
$mount = docker inspect aquatwin-ct-api-1 --format '{{range .Mounts}}{{if eq .Destination "/app/data"}}{{.Source}}{{end}}{{end}}'
if ($LASTEXITCODE -or $mount -ne $dataRoot) { throw "The aquatwin-ct demo must be running with this data directory." }
New-Item -ItemType Directory -Path $target -Force | Out-Null
Copy-Item -LiteralPath "$PSScriptRoot/demo_cd.py","$PSScriptRoot/demo_smoke.py","$root/compose.ltown.yml" -Destination $target
Set-Content -LiteralPath "$target/data-path.txt" -Encoding UTF8 -Value $dataRoot
Set-Content -LiteralPath "$target/source-path.txt" -Encoding UTF8 -Value $root
& $python "$target/demo_cd.py" local
if ($LASTEXITCODE) { throw "Local release failed." }
if (!$SkipSchedule) {
    $pythonw = Join-Path (Split-Path $python) 'pythonw.exe'
    $action = New-ScheduledTaskAction -Execute $pythonw -Argument ('"' + $target + '\demo_cd.py" poll') -WorkingDirectory $target
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 10)
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
    $principal = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
    Register-ScheduledTask -TaskName 'AquaTwin-X Local CD' -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
}
