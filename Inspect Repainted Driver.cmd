@echo off
cd /d "%~dp0"
runtime\Godot_v4.7.2-stable_win64.exe --path "%CD%" res://driver_preview.tscn -- --t-pose-driver --driver-repaint
if errorlevel 1 pause


