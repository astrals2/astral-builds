# Keeps Windows awake and runs the orchestrator in this window.
Set-Location $PSScriptRoot
$local = Join-Path $PSScriptRoot '.data\expansion\config-dir.txt'
if (-not $env:CLAUDE_CONFIG_DIR -and (Test-Path $local)) { $env:CLAUDE_CONFIG_DIR = (Get-Content $local -Raw).Trim() }
$power = Add-Type -PassThru -Name Power -Namespace Expansion -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
[void]$power::SetThreadExecutionState([uint32]"0x80000001")
try { node node_modules/tsx/dist/cli.mjs scripts/expansion/orchestrator.ts @args }
finally { [void]$power::SetThreadExecutionState([uint32]"0x80000000") }
