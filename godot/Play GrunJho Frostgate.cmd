@echo off
setlocal
cd /d "%~dp0"
set "APPDATA=%CD%\.local-user"
set "LOCALAPPDATA=%APPDATA%"
if not exist ".godot\imported\grunjho-race.glb-*.scn" (
    "runtime\Godot_v4.7.2-stable_win64_console.exe" --path "%CD%" --headless --audio-driver Dummy --import
    if errorlevel 1 exit /b 1
)
call "%CD%\Quick Race.cmd" --grunjho-playtest --no-outlines %*
exit /b %errorlevel%
