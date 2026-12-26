@echo off
title ViperPad 4.37 - Falcon BMS Bridge & Tablet Server
cd /d "%~dp0"
echo ============================================================
echo   VIPERPAD 4.37 - FALCON BMS 4.37 BRIDGE & TABLET SERVER
echo ============================================================
echo.

where python >nul 2>nul
if %errorlevel%==0 (
    python bms437_bridge.py %*
    goto :end
)

if exist "%LOCALAPPDATA%\Python\pythoncore-3.14-64\python.exe" (
    "%LOCALAPPDATA%\Python\pythoncore-3.14-64\python.exe" bms437_bridge.py %*
    goto :end
)

where py >nul 2>nul
if %errorlevel%==0 (
    py bms437_bridge.py %*
    goto :end
)

echo [ERROR] Python 3 was not found in PATH.
echo Please install Python 3.10+ from https://www.python.org/
pause

:end
if %errorlevel% neq 0 pause
