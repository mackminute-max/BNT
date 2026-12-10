@echo off
cd /d "%~dp0"
node bridge.mjs --node-only --field --frostgate --painted-model-gate --team-driver-field
if errorlevel 1 pause


