@echo off
setlocal
cd /d "%~dp0"
set "APPDATA=%CD%\..\Ram Rig\.local-user"
set "LOCALAPPDATA=%APPDATA%"
if not exist "%APPDATA%" mkdir "%APPDATA%"
if not exist ".godot\imported\ram.glb-*.scn" (
    "runtime\Godot_v4.7.2-stable_win64_console.exe" --path "%CD%" --headless --audio-driver Dummy --import
    if errorlevel 1 exit /b 1
)
where node >nul 2>&1
if errorlevel 1 (
    echo Node.js is required on PATH.
    exit /b 1
)
"runtime\Godot_v4.7.2-stable_win64.exe" --path "%CD%" --audio-driver Dummy res://main.tscn -- --ram-playtest %*
exit /b %errorlevel%
