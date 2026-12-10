@echo off
cd /d "%~dp0"
node bridge.mjs --node-only --frostgate --painted-model-gate --asset-inspect
if errorlevel 1 pause
