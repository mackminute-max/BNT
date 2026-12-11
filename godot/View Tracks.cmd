@echo off
setlocal
cd /d "%~dp0"
set "APPDATA=%CD%\.local-user"
set "LOCALAPPDATA=%APPDATA%"
call "tools\prepare-godot.cmd"
if errorlevel 1 exit /b 1
"runtime\Godot_v4.7.2-stable_win64_console.exe" --path "%CD%" --audio-driver Dummy --rendering-method gl_compatibility res://track/track_viewer.tscn -- %*
exit /b %errorlevel%
