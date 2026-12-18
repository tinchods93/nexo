@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul || (
  echo Se necesita Node.js 22 o superior.
  pause
  exit /b 1
)
node develop.mjs
if errorlevel 1 pause
