@echo off
cd /d "%~dp0"
node bridge.mjs --node-only --field --frostgate --imported-gate --gate-repaint
if errorlevel 1 pause
