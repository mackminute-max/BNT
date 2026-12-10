@echo off
cd /d "%~dp0"
node bridge.mjs --node-only --field --frostgate --painted-model-gate --t-pose-driver
if errorlevel 1 pause

