@echo off
setlocal
cd /d "%~dp0"
if not "%~2"=="" goto usage
if not "%~1"=="" if not "%~1"=="--overwrite" goto usage
if exist ".protein-cart" if not "%~1"=="--overwrite" (
  echo Already set up. Open Play Protein Cart or rerun with --overwrite to refresh.
  if not defined CI pause
  exit /b 1
)
set /p VERSION=<.node-version
set "ARCH=x64"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "ARCH=arm64"
if /i "%PROCESSOR_ARCHITEW6432%"=="ARM64" set "ARCH=arm64"
set "NODEDIR=node-v%VERSION%-win-%ARCH%"
set "WORK=%TEMP%\protein-cart-%RANDOM%-%RANDOM%"
mkdir "%WORK%" || exit /b 1
echo Downloading a private copy of Node.js for Protein Cart...
curl.exe -fsSL "https://nodejs.org/dist/v%VERSION%/%NODEDIR%.zip" -o "%WORK%\node.zip" || goto failed
powershell.exe -NoProfile -Command "$hash = (Get-FileHash -LiteralPath (Join-Path $env:WORK 'node.zip') -Algorithm SHA256).Hash; if ((Get-Content tools/node-checksums.txt) -notcontains ($hash + '  ' + $env:NODEDIR + '.zip')) { throw 'Node.js checksum failed' }" || goto failed
tar.exe -xf "%WORK%\node.zip" -C "%WORK%" || goto failed
"%WORK%\%NODEDIR%\node.exe" tools\setup.js %1 || goto failed
rmdir /s /q "%WORK%"
if not defined CI pause
exit /b 0
:failed
rmdir /s /q "%WORK%"
echo Setup failed. See the message above.
if not defined CI pause
exit /b 1
:usage
echo Usage: Setup.cmd [--overwrite]
exit /b 1
