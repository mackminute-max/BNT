@echo off
cd /d "%~dp0"
node bridge.mjs --node-only --field --frostgate
if errorlevel 1 pause
