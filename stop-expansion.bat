@echo off
if not exist "%~dp0.data\expansion" mkdir "%~dp0.data\expansion"
echo stop> "%~dp0.data\expansion\STOP"
echo The orchestrator stops within a few seconds.
