@echo off
setlocal
set "NEXO_EQUIPO_PORT=4786"
cd /d "%~dp0"
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "PATH=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;%PATH%"
where node.exe >nul 2>nul || (
  echo Se necesita Node.js 22 o superior.
  pause
  exit /b 1
)
node internet.mjs --stop
node server.mjs --stop
if errorlevel 1 pause

