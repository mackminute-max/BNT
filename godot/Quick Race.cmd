@echo off
setlocal
cd /d "%~dp0"
set "APPDATA=%CD%\.local-user"
set "LOCALAPPDATA=%APPDATA%"
where node >nul 2>&1
if errorlevel 1 (
    echo Node.js is required on PATH.
    exit /b 1
)
call "tools\prepare-godot.cmd"
if errorlevel 1 exit /b 1
"runtime\Godot_v4.7.2-stable_win64.exe" --path "%CD%" --audio-driver Dummy res://main.tscn -- %*
exit /b %errorlevel%
