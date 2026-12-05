@echo off
title Push to GitHub - Hunting House BD
cd /d "%~dp0"
echo ========================================================
echo   Hunting House BD - Push to GitHub Repository
echo ========================================================
echo.

where git >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Git is not installed on this system or not in PATH!
    echo.
    echo Please install Git for Windows from:
    echo https://git-scm.com/download/win
    echo.
    echo Once installed, double-click this file again to push.
    echo.
    pause
    exit /b
)

echo Initializing repository...
if not exist ".git" (
    git init
)

echo Setting remote origin to https://github.com/dipbarmon9/Hunting-House-BD.git ...
git remote remove origin 2>nul
git remote add origin https://github.com/dipbarmon9/Hunting-House-BD.git

echo Staging files...
git add .

echo Committing files...
git commit -m "Initial commit: Hunting House BD modern landing page"

echo Setting main branch and pushing to GitHub...
git branch -M main
git push -u origin main

echo.
echo ========================================================
echo   Successfully pushed to GitHub!
echo   https://github.com/dipbarmon9/Hunting-House-BD
echo ========================================================
pause
