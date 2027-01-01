@echo off
setlocal
cd /d "%~dp0"
title Build NetScope for Windows x64
if not exist "client\dist\index.html" (
  echo Build the client first. See README.md.
  goto :fail
)
if exist "desktop\.venv\Scripts\python.exe" goto :install
where py >nul 2>nul
if errorlevel 1 (
  python -m venv "desktop\.venv"
) else (
  py -3.12 -m venv "desktop\.venv"
)
if errorlevel 1 goto :fail
:install
set "PY=desktop\.venv\Scripts\python.exe"
"%PY%" -c "import sys, platform; assert sys.version_info[:2] == (3,12) and platform.machine().lower() in ('amd64','x86_64') and sys.maxsize > 2**32"
if errorlevel 1 goto :fail
"%PY%" -m pip install -r "desktop\requirements-windows.txt"
if errorlevel 1 goto :fail
"%PY%" -m PyInstaller --noconfirm --clean --onefile --windowed --noupx ^
  --workpath "desktop\build" --specpath "desktop" --distpath "release" ^
  --icon "%CD%\desktop\NetScope.ico" --name NetScope ^
  --add-data "%CD%\client\dist;client\dist" ^
  --collect-all pythonnet --collect-all clr_loader --collect-all webview ^
  --hidden-import=clr --hidden-import=_cffi_backend --hidden-import=webview.platforms.winforms ^
  --hidden-import=webview.platforms.edgechromium "%CD%\backend\desktop.py"
if errorlevel 1 goto :fail
start "" /wait "release\NetScope.exe" --self-test
if errorlevel 1 (
  echo The package did not pass the startup test. Check %%LOCALAPPDATA%%\NetScope\startup-error.txt.
  goto :fail
)
echo Success. The new Windows application is release\NetScope.exe
pause
exit /b 0
:fail
echo Build failed. Check for 64-bit Python 3.12, WebView2 and .NET Framework 4.8.
pause
exit /b 1
