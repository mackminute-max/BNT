@echo off
if not exist "runtime\Godot_v4.7.2-stable_win64_console.exe" (
    echo The bundled Godot 4.7.2 Windows runtime is missing.
    exit /b 1
)
if not exist ".local-user" mkdir ".local-user"
if exist ".godot\global_script_class_cache.cfg" if exist ".godot\imported" exit /b 0
"runtime\Godot_v4.7.2-stable_win64_console.exe" --path "%CD%" --headless --audio-driver Dummy --import
exit /b %errorlevel%
