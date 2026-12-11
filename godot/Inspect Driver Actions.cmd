@echo off
cd /d "%~dp0"
set "APPDATA=%CD%\.local-user"
set "LOCALAPPDATA=%APPDATA%"
runtime\Godot_v4.7.2-stable_win64.exe --audio-driver Dummy --path "%CD%" res://driver_preview.tscn
exit /b %errorlevel%
