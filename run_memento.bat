@echo off
setlocal
set "ROOT=%~dp0"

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

start "Memento Backend" cmd /k "cd /d ""%ROOT%backend"" && ""%ROOT%backend\venv\Scripts\python.exe"" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"
start "Memento Frontend" cmd /k "cd /d ""%ROOT%frontend"" && npm.cmd run dev -- --port 5173"

timeout /t 3 /nobreak >nul
start "" "http://localhost:5173"

endlocal
