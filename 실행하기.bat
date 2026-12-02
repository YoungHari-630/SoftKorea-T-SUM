@echo off
cd /d "%~dp0"

if not exist node_modules (
  echo Installing project dependencies...
  call npm install
  if errorlevel 1 goto failed
)

call npm start
if errorlevel 1 goto failed
goto end

:failed
echo.
echo Could not start the app. Check that Node.js and npm are installed.
pause

:end
