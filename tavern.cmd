@echo off
setlocal
cd /d "%~dp0"
set "PATH=%CD%\.tools\node_modules\node-win-x64\bin;%PATH%"
set "PNPM_HOME=%CD%\.tools\pnpm"
if /i "%~1"=="bootstrap" (
  call npm.cmd install --prefix .tools --no-save --ignore-scripts --no-audit --no-fund node-win-x64@24.24.0 pnpm@11.25.0
  exit /b
)
set "TAVERN_NODE=%CD%\.tools\node_modules\node-win-x64\bin\node.exe"
if not exist "%TAVERN_NODE%" (
  echo Run tavern.cmd bootstrap first.
  exit /b 1
)
for /f "delims=" %%V in ('""%TAVERN_NODE%" --version"') do set "TAVERN_NODE_VERSION=%%V"
if not "%TAVERN_NODE_VERSION%"=="v24.24.0" (
  echo Tavern requires Node v24.24.0. The pinned executable reported "%TAVERN_NODE_VERSION%". Run tavern.cmd bootstrap again.
  exit /b 1
)
if /i "%~1"=="start" (
  "%TAVERN_NODE%" --import tsx apps/server/src/main.ts %2 %3
  exit /b
)
"%TAVERN_NODE%" .tools\node_modules\pnpm\bin\pnpm.cjs %*
exit /b %errorlevel%
