@echo off
cd /d "%~dp0"
node bridge.mjs --node-only --field --frostgate --imported-gate
if errorlevel 1 pause
