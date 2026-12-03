@echo off
setlocal
cd /d "%~dp0"
git -C "..\corev10" pull --ff-only || exit /b 1
git pull --ff-only
exit /b %errorlevel%
