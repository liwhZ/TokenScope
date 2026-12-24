@echo off
setlocal
cd /d "%~dp0" || exit /b 1
where.exe node.exe >nul 2>&1 || (
  echo Please install Node.js 24 LTS and add it to PATH.
  pause
  exit /b 1
)
node.exe "%~dp0launcher.cjs" --stop
if errorlevel 1 pause
