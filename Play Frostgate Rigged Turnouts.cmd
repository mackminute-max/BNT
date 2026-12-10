@echo off
cd /d "%~dp0"
node bridge.mjs --node-only --field --frostgate --painted-model-gate --rigged-turnout-field
if errorlevel 1 pause



