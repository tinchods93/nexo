@echo off
cd /d "%~dp0"
set "NODE_USE_SYSTEM_CA=1"
if not exist node_modules\phaser\package.json call npm ci
if errorlevel 1 goto error
call npm run build
if errorlevel 1 goto error
node local.mjs
:error
pause
