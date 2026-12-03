@echo off
setlocal
cd /d "%~dp0"
echo Updating CORE V10...
git -C "..\corev10" pull --ff-only || exit /b 1
echo Updating OBS V10...
git pull --ff-only || exit /b 1
start "" "%~dp0index.html"
