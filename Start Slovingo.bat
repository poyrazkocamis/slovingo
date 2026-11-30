@echo off
title Slovingo
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get it from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing packages, this only happens the first time...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo.
echo Starting Slovingo. Your browser will open in a moment.
echo To use it on your iPhone, open the "Network" URL below in Safari (same Wi-Fi).
echo Close this window to stop the app.
echo.
call npm run dev -- --host --open
pause
