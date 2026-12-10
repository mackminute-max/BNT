@echo off
cd /d "%~dp0"
node bridge.mjs --node-only --field --frostgate --painted-model-gate --rigged-turnout-field --no-outlines
if errorlevel 1 pause
