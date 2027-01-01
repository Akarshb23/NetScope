@echo off
setlocal
cd /d "%~dp0"
title NetScope - Local Monitor
if not exist "client\dist\index.html" (
  echo Frontend build missing. See README.md to build the client.
  goto :failed
)
if exist "backend\.venv\Scripts\python.exe" goto :dependencies
where py >nul 2>nul
if errorlevel 1 (
  python -m venv backend\.venv
) else (
  py -3 -m venv backend\.venv
)
if errorlevel 1 goto :failed
:dependencies
set "PY=backend\.venv\Scripts\python.exe"
"%PY%" -c "import psutil; assert 6 <= psutil.version_info[0] < 8" >nul 2>nul
if errorlevel 1 (
  "%PY%" -m pip install -r backend\requirements.txt
  if errorlevel 1 goto :failed
)
cd backend
".venv\Scripts\python.exe" -m app.main --open
if errorlevel 1 goto :failed
exit /b 0
:failed
echo Check that Python 3.10 or newer is installed and see README.md.
pause
exit /b 1
