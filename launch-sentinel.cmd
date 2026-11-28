@echo off
setlocal
cd /d "%~dp0"
echo.
echo  PROJECT SENTINEL 0.1.4
 echo ======================
where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js 22 or newer is required.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo ERROR: npm is required. Reinstall Node.js with npm included.
  pause
  exit /b 1
)
for /f %%V in ('node -p "Number(process.versions.node.split('.')[0])"') do set NODE_MAJOR=%%V
if %NODE_MAJOR% LSS 22 (
  echo ERROR: Node.js 22 or newer is required. Detected major version %NODE_MAJOR%.
  pause
  exit /b 1
)
if not exist "node_modules\typescript\bin\tsc" (
  where tsc >nul 2>nul
  if errorlevel 1 (
    echo Installing pinned build dependency...
    call npm ci
    if errorlevel 1 exit /b 1
  )
)
echo Starting local PWA at http://localhost:4173
call npm run dev
endlocal
