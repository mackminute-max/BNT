@echo off
cd /d "%~dp0"
node bridge.mjs --node-only --frostgate --imported-gate --gate-repaint --asset-inspect
if errorlevel 1 pause
