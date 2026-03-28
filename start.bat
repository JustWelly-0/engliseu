@echo off
setlocal EnableDelayedExpansion
:: =============================================================
::  Engliseu -- Production Start Script (Windows)
::  Builds the frontend, starts the FastAPI server,
::  and opens the browser once the server is confirmed ready.
:: =============================================================
title Engliseu -- Production

echo.
echo  +------------------------------------------+
echo  ^|        Engliseu  --  Production           ^|
echo  ^|   English Speaking Practice Platform     ^|
echo  +------------------------------------------+
echo.

set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"
set "FRONTEND=%ROOT%frontend"
set "VENV=%BACKEND%\.venv"
set "PORT=8000"
set "URL=http://localhost:%PORT%"

:: =============================================================
echo [1/9] Checking system dependencies...
:: =============================================================

python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERR] Python not found.
    echo       Install Python 3.10+ from: https://python.org
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('python --version 2^>^&1') do echo [OK]  %%v found

node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERR] Node.js not found.
    echo       Install from: https://nodejs.org
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do echo [OK]  Node.js %%v found

call npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERR] npm not found. Re-install Node.js.
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('call npm --version') do echo [OK]  npm %%v found

ollama --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERR] Ollama not found.
    echo       Install from: https://ollama.com
    pause & exit /b 1
)
echo [OK]  Ollama found

:: =============================================================
echo.
echo [2/9] Checking Ollama service...
:: =============================================================

curl -sf http://localhost:11434/api/tags >nul 2>&1
if %errorlevel% neq 0 (
    echo [..] Ollama not running -- starting in background...
    start /min "" ollama serve
    echo [..] Waiting for Ollama to become ready...
    set /a WAIT=0
    :OLLAMA_WAIT
    timeout /t 1 /nobreak >nul
    set /a WAIT+=1
    curl -sf http://localhost:11434/api/tags >nul 2>&1
    if !errorlevel! equ 0 (
        echo [OK]  Ollama ready (took !WAIT!s^)
        goto OLLAMA_DONE
    )
    if !WAIT! geq 20 (
        echo [ERR] Ollama failed to start after 20s. Try: ollama serve
        pause & exit /b 1
    )
    echo [..] Still waiting... (!WAIT!/20)
    goto OLLAMA_WAIT
) else (
    echo [OK]  Ollama already running
)
:OLLAMA_DONE

:: =============================================================
echo.
echo [3/9] Checking LLM model -- Qwen3.5 0.8B...
:: =============================================================

ollama list 2>nul | findstr /C:"qwen3.5:0.8b" >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK]  qwen3.5:0.8b already downloaded -- skipping
) else (
    echo [..] Downloading qwen3.5:0.8b (~500 MB^). This may take a few minutes...
    ollama pull qwen3.5:0.8b
    echo [OK]  qwen3.5:0.8b downloaded successfully
)

:: =============================================================
echo.
echo [4/9] Setting up Python virtual environment (.venv^)...
:: =============================================================

echo [..] Location: %VENV%
if not exist "%VENV%" (
    echo [..] No .venv found -- creating one now...
    python -m venv "%VENV%"
    if %errorlevel% neq 0 (
        echo [ERR] Failed to create .venv at %VENV%
        pause & exit /b 1
    )
    echo [OK]  .venv created
) else (
    echo [OK]  .venv already exists -- reusing
)

echo [..] Activating .venv...
if not exist "%VENV%\Scripts\activate.bat" (
    echo [ERR] Missing activation script: %VENV%\Scripts\activate.bat
    pause & exit /b 1
)
call "%VENV%\Scripts\activate.bat"
if %errorlevel% neq 0 (
    echo [ERR] Failed to activate .venv
    pause & exit /b 1
)
echo [OK]  Python environment active
for /f "tokens=*" %%v in ('python --version 2^>^&1') do echo [..]  Python: %%v
for /f "tokens=*" %%p in ('where python') do echo [..]  Binary: %%p

:: =============================================================
echo.
echo [5/9] Installing Python dependencies...
:: =============================================================

echo [..] Source: %BACKEND%\requirements.txt
pip install --upgrade pip --quiet
pip install -r "%BACKEND%\requirements.txt"
echo [OK]  All Python packages installed

:: =============================================================
echo.
echo [6/9] Setting up frontend (Node.js^)...
:: =============================================================

if not exist "%FRONTEND%\node_modules" (
    echo [..] node_modules not found -- running npm install (first run^)...
    cd /d "%FRONTEND%"
    call npm install
    echo [OK]  npm packages installed
) else (
    echo [OK]  node_modules already present
    echo [..] Running npm install to sync packages...
    cd /d "%FRONTEND%"
    call npm install --silent
    echo [OK]  Frontend dependencies up to date
)

:: =============================================================
echo.
echo [7/9] Building frontend for production...
:: =============================================================

echo [..] Working directory: %FRONTEND%
echo [..] Running: npm run build
cd /d "%FRONTEND%"
call npm run build
echo [OK]  Frontend built successfully ^(output: frontend\dist\^)

:: =============================================================
echo.
echo [8/9] Starting Engliseu backend server...
:: =============================================================

echo [..] URL : %URL%
echo [..] Host: 0.0.0.0
echo [..] Mode: Production

cd /d "%BACKEND%"
start /b "" python -m uvicorn app.main:app --host 0.0.0.0 --port %PORT% --log-level info
echo [OK]  Backend process started

:: =============================================================
echo.
echo [9/9] Waiting for server health check, then opening browser...
:: =============================================================

echo [..] Polling %URL%/api/health ...
set /a WAIT=0
:HEALTH_WAIT
timeout /t 1 /nobreak >nul
set /a WAIT+=1
curl -sf "%URL%/api/health" >nul 2>&1
if !errorlevel! equ 0 goto HEALTH_READY
if !WAIT! geq 30 (
    echo [!!] Health check timed out after 30s -- opening browser anyway
    goto OPEN_BROWSER
)
echo [..] Not ready yet... (!WAIT!/30^)
goto HEALTH_WAIT

:HEALTH_READY
echo [OK]  Server is healthy after !WAIT!s -- ready!

:OPEN_BROWSER
echo [..] Opening browser at %URL%
start "" "%URL%"
echo [OK]  Browser opened

echo.
echo  [RUNNING] Engliseu is live at %URL%
echo  Press Ctrl+C or close this window to stop.
echo.

:: Keep window open
pause
