@echo off
setlocal
set "ROOT=%~dp0"

if /i "%~1"=="__backend" goto :run_backend

if not exist "%ROOT%backend\venv\Scripts\python.exe" (
  echo Backend virtual environment not found at:
  echo %ROOT%backend\venv
  echo Follow the backend setup instructions in README.md first.
  pause
  exit /b 1
)

if not exist "%ROOT%frontend\node_modules" (
  echo Frontend dependencies not found. Installing them now...
  pushd "%ROOT%frontend"
  call npm.cmd install
  if errorlevel 1 (
    popd
    pause
    exit /b 1
  )
  popd
)

if not exist "%ROOT%frontend\certs\memento-dev.pfx" (
  echo Creating the local HTTPS certificate for Memento...
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%ROOT%setup_https.ps1"
  if errorlevel 1 (
    echo Could not create the HTTPS certificate. See the message above.
    pause
    exit /b 1
  )
)

start "Memento Backend" "%ComSpec%" /k ""%ROOT%run_memento.bat" __backend"
start "Memento Frontend" cmd /k "cd /d ""%ROOT%frontend"" && npm.cmd run dev -- --port 5173"

timeout /t 3 /nobreak >nul
start "" "https://localhost:5173"

endlocal
exit /b

:run_backend
pushd "%ROOT%backend"
"%ROOT%backend\venv\Scripts\python.exe" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
if errorlevel 1 (
  echo.
  echo Memento backend stopped with an error. Review the message above.
  pause
)
popd
endlocal
