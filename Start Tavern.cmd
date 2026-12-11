@echo off
setlocal
cd /d "%~dp0"
set "TAVERN_DATA_ROOT=%CD%\.data"
call tavern.cmd run build
if errorlevel 1 goto error
call tavern.cmd start open
if not errorlevel 1 exit /b 0
:error
echo Check docs\OPERATIONS.md for setup and recovery.
pause
exit /b 1
