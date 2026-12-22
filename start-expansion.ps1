# Opens the orchestrator in its own window, started by Explorer so that it outlives this terminal.
$dir = Join-Path $PSScriptRoot '.data\expansion'
New-Item -ItemType Directory -Force $dir | Out-Null
if ($env:CLAUDE_CONFIG_DIR) { Set-Content (Join-Path $dir 'config-dir.txt') $env:CLAUDE_CONFIG_DIR -Encoding ascii }
$run = Join-Path $dir 'window.cmd'
Set-Content $run "@echo off`r`ntitle Catalogue expansion`r`npowershell -NoProfile -ExecutionPolicy Bypass -File `"$PSScriptRoot\expansion-orchestrator.ps1`"`r`npause" -Encoding ascii
explorer.exe $run
