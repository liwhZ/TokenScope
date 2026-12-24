@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if exist "%~dp0runtime\node.exe" (
  set "NODE_BIN=%~dp0runtime\node.exe"
) else (
  where.exe node.exe >nul 2>&1 || (
    echo Download the portable Windows ZIP from https://github.com/liwhZ/TokenScope/releases
    echo Source checkouts require Node.js 24 or later on PATH.
    pause
    exit /b 1
  )
  set "NODE_BIN=node.exe"
)
"%NODE_BIN%" "%~dp0launcher.cjs" --stop
if errorlevel 1 (
  pause
  exit /b 1
)
