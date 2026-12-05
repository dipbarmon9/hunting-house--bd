@echo off
title Hunting House BD - Local Server
echo ========================================================
echo   Hunting House BD - Localhost Web Server
echo ========================================================
echo.
echo Opening browser at http://localhost:3000 ...
echo Press Ctrl+C in this window anytime to stop the server.
echo.

:: Automatically open default web browser
start http://localhost:3000

:: Run the local PowerShell HTTP server
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"

pause
