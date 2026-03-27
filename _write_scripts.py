"""Write Ebgliseu launcher scripts to disk."""
import os

ROOT = os.path.dirname(os.path.abspath(__file__))

START_SH = r"""#!/bin/bash
# =============================================================
#  Ebgliseu - Production Start Script (macOS / Linux)
#  Builds the frontend, starts the FastAPI server,
#  and opens the browser once the server is confirmed ready.
# =============================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"
VENV_DIR="$BACKEND_DIR/.venv"
PORT=8000
URL="http://localhost:$PORT"

# Colours
RESET="\033[0m"; BOLD="\033[1m"; CYAN="\033[36m"; GREEN="\033[32m"
YELLOW="\033[33m"; RED="\033[31m"; DIM="\033[2m"

step() { echo -e "\n${CYAN}${BOLD}>> $*${RESET}"; }
ok()   { echo -e "  ${GREEN}[OK]  $*${RESET}"; }
info() { echo -e "  ${DIM}[..] $*${RESET}"; }
warn() { echo -e "  ${YELLOW}[!!] $*${RESET}"; }
die()  { echo -e "\n  ${RED}[ERR] $*${RESET}\n"; exit 1; }

# Banner
echo -e "${CYAN}${BOLD}"
echo "  +------------------------------------------+"
echo "  |        Ebgliseu  --  Production           |"
echo "  |   English Speaking Practice Platform     |"
echo "  +------------------------------------------+"
echo -e "${RESET}"

# Cleanup on exit
BACKEND_PID=""
cleanup() {
    echo ""
    step "Shutting down..."
    [ -n "$BACKEND_PID" ] && kill "$BACKEND_PID" 2>/dev/null && ok "Backend stopped (pid $BACKEND_PID)"
    ok "Goodbye!"
}
trap cleanup EXIT INT TERM

# -----------------------------------------------------------
step "[1/9] Checking system dependencies"
# -----------------------------------------------------------

command -v python3 >/dev/null 2>&1 \
    || die "Python 3 not found.\n       Install: brew install python3   |   https://python.org"
ok "Python 3 found: $(python3 --version 2>&1)"

python3 -c 'import sys; assert sys.version_info >= (3,10)' 2>/dev/null \
    || die "Python 3.10+ required. Current: $(python3 --version 2>&1)"
ok "Python version OK (>=3.10)"

command -v node >/dev/null 2>&1 \
    || die "Node.js not found.\n       Install: brew install node   |   https://nodejs.org"
ok "Node.js found: $(node --version)"

command -v npm >/dev/null 2>&1 \
    || die "npm not found. Re-install Node.js from https://nodejs.org"
ok "npm found: $(npm --version)"

command -v ollama >/dev/null 2>&1 \
    || die "Ollama not found.\n       Install: brew install ollama   |   https://ollama.com"
ok "Ollama found: $(ollama --version 2>&1 | head -1)"

# -----------------------------------------------------------
step "[2/9] Checking Ollama service"
# -----------------------------------------------------------

if ! curl -sf http://localhost:11434/api/tags >/dev/null 2>&1; then
    info "Ollama not running -- starting it in the background..."
    ollama serve >/dev/null 2>&1 &
    info "Waiting for Ollama to become ready..."
    for i in $(seq 1 20); do
        sleep 1
        if curl -sf http://localhost:11434/api/tags >/dev/null 2>&1; then
            ok "Ollama ready (took ${i}s)"; break
        fi
        [ "$i" -eq 20 ] && die "Ollama failed to start after 20s. Try: ollama serve"
        info "  Still waiting... ($i/20)"
    done
else
    ok "Ollama already running"
fi

# -----------------------------------------------------------
step "[3/9] Checking LLM model -- Qwen3.5 0.8B"
# -----------------------------------------------------------

if ollama list 2>/dev/null | grep -q "qwen3.5:0.8b"; then
    ok "qwen3.5:0.8b already downloaded -- skipping"
else
    info "Downloading qwen3.5:0.8b (~500 MB). This may take a few minutes on first run..."
    ollama pull qwen3.5:0.8b
    ok "qwen3.5:0.8b downloaded successfully"
fi

# -----------------------------------------------------------
step "[4/9] Setting up Python virtual environment (.venv)"
# -----------------------------------------------------------

info "Location: $VENV_DIR"
if [ ! -d "$VENV_DIR" ]; then
    info "No .venv found -- creating one now..."
    python3 -m venv "$VENV_DIR"
    ok ".venv created"
else
    ok ".venv already exists -- reusing"
fi

info "Activating .venv..."
# shellcheck disable=SC1091
. "$VENV_DIR/bin/activate"
ok "Python environment active"
info "Python binary : $(which python)"
info "Python version: $(python --version 2>&1)"

# -----------------------------------------------------------
step "[5/9] Installing Python dependencies"
# -----------------------------------------------------------

info "Source: $BACKEND_DIR/requirements.txt"
pip install --upgrade pip --quiet
info "pip: $(pip --version)"
pip install -r "$BACKEND_DIR/requirements.txt"
ok "All Python packages installed"
info "Key installed packages:"
pip show fastapi uvicorn faster-whisper edge-tts 2>/dev/null \
    | grep -E "^(Name|Version):" \
    | paste - - \
    | while IFS= read -r line; do info "    $line"; done

# -----------------------------------------------------------
step "[6/9] Setting up frontend (Node.js)"
# -----------------------------------------------------------

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
    info "node_modules not found -- running npm install (first run)..."
    cd "$FRONTEND_DIR"
    npm install
    ok "npm packages installed"
else
    ok "node_modules already present"
    info "Running npm install to sync any new packages..."
    cd "$FRONTEND_DIR"
    npm install --silent
    ok "Frontend dependencies up to date"
fi

# -----------------------------------------------------------
step "[7/9] Building frontend for production"
# -----------------------------------------------------------

info "Working directory: $FRONTEND_DIR"
info "Running: npm run build"
cd "$FRONTEND_DIR"
npm run build
ok "Frontend built successfully"
info "Output: $FRONTEND_DIR/dist/"
DU_OUT="$(du -sh "$FRONTEND_DIR/dist" 2>/dev/null | cut -f1)"
info "Build size: $DU_OUT"

# -----------------------------------------------------------
step "[8/9] Starting Ebgliseu backend server"
# -----------------------------------------------------------

info "URL  : $URL"
info "Host : 0.0.0.0 (accessible on your local network)"
info "Mode : Production (no hot-reload)"

cd "$BACKEND_DIR"
python -m uvicorn app.main:app \
    --host 0.0.0.0 \
    --port "$PORT" \
    --log-level info &
BACKEND_PID=$!
ok "Backend process started (pid $BACKEND_PID)"

# -----------------------------------------------------------
step "[9/9] Waiting for server health check, then opening browser"
# -----------------------------------------------------------

info "Polling $URL/api/health ..."
for i in $(seq 1 30); do
    sleep 1
    if curl -sf "$URL/api/health" >/dev/null 2>&1; then
        ok "Server is healthy after ${i}s -- ready!"
        break
    fi
    [ "$i" -eq 30 ] && warn "Health check timed out after 30s -- opening browser anyway" && break
    info "  Not ready yet... ($i/30)"
done

info "Opening browser at $URL"
if open "$URL" 2>/dev/null; then
    ok "Browser opened (macOS)"
elif xdg-open "$URL" 2>/dev/null; then
    ok "Browser opened (Linux)"
else
    warn "Could not auto-open browser. Please visit $URL manually."
fi

echo ""
echo -e "  ${GREEN}${BOLD}[RUNNING] Ebgliseu is live at $URL${RESET}"
echo -e "  ${DIM}Press Ctrl+C to stop the server${RESET}"
echo ""

# Keep alive
wait "$BACKEND_PID"
"""

DEV_SH = r"""#!/bin/bash
# =============================================================
#  Ebgliseu - Dev Start Script (macOS / Linux)
#  Runs backend with hot-reload (port 8000) AND
#  Vite dev server (port 5173) in parallel.
#  Opens the browser once both are confirmed ready.
# =============================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"
VENV_DIR="$BACKEND_DIR/.venv"
BACKEND_PORT=8000
FRONTEND_PORT=5173
BACKEND_URL="http://localhost:$BACKEND_PORT"
FRONTEND_URL="http://localhost:$FRONTEND_PORT"

# Colours
RESET="\033[0m"; BOLD="\033[1m"; CYAN="\033[36m"; GREEN="\033[32m"
YELLOW="\033[33m"; RED="\033[31m"; DIM="\033[2m"; MAGENTA="\033[35m"

step()   { echo -e "\n${CYAN}${BOLD}>> $*${RESET}"; }
ok()     { echo -e "  ${GREEN}[OK]  $*${RESET}"; }
info()   { echo -e "  ${DIM}[..] $*${RESET}"; }
warn()   { echo -e "  ${YELLOW}[!!] $*${RESET}"; }
server() { echo -e "  ${MAGENTA}[SV] $*${RESET}"; }
die()    { echo -e "\n  ${RED}[ERR] $*${RESET}\n"; exit 1; }

# Banner
echo -e "${MAGENTA}${BOLD}"
echo "  +------------------------------------------+"
echo "  |         Ebgliseu  --  Dev Mode            |"
echo "  |   English Speaking Practice Platform     |"
echo "  +------------------------------------------+"
echo -e "${RESET}"
echo -e "  ${DIM}Backend  -> $BACKEND_URL  (FastAPI + hot-reload)${RESET}"
echo -e "  ${DIM}Frontend -> $FRONTEND_URL  (Vite HMR)${RESET}"
echo ""

# Cleanup on exit
BACKEND_PID=""
FRONTEND_PID=""
cleanup() {
    echo ""
    step "Shutting down dev servers..."
    [ -n "$BACKEND_PID"  ] && kill "$BACKEND_PID"  2>/dev/null && ok "Backend  stopped (pid $BACKEND_PID)"
    [ -n "$FRONTEND_PID" ] && kill "$FRONTEND_PID" 2>/dev/null && ok "Frontend stopped (pid $FRONTEND_PID)"
    ok "Goodbye!"
}
trap cleanup EXIT INT TERM

# -----------------------------------------------------------
step "[1/9] Checking system dependencies"
# -----------------------------------------------------------

command -v python3 >/dev/null 2>&1 \
    || die "Python 3 not found.\n       Install: brew install python3   |   https://python.org"
ok "Python 3 found: $(python3 --version 2>&1)"

python3 -c 'import sys; assert sys.version_info >= (3,10)' 2>/dev/null \
    || die "Python 3.10+ required. Current: $(python3 --version 2>&1)"
ok "Python version OK (>=3.10)"

command -v node >/dev/null 2>&1 \
    || die "Node.js not found.\n       Install: brew install node   |   https://nodejs.org"
ok "Node.js found: $(node --version)"

command -v npm >/dev/null 2>&1 \
    || die "npm not found. Re-install Node.js from https://nodejs.org"
ok "npm found: $(npm --version)"

command -v ollama >/dev/null 2>&1 \
    || die "Ollama not found.\n       Install: brew install ollama   |   https://ollama.com"
ok "Ollama found: $(ollama --version 2>&1 | head -1)"

# -----------------------------------------------------------
step "[2/9] Checking Ollama service"
# -----------------------------------------------------------

if ! curl -sf http://localhost:11434/api/tags >/dev/null 2>&1; then
    info "Ollama not running -- starting it in the background..."
    ollama serve >/dev/null 2>&1 &
    info "Waiting for Ollama to become ready..."
    for i in $(seq 1 20); do
        sleep 1
        if curl -sf http://localhost:11434/api/tags >/dev/null 2>&1; then
            ok "Ollama ready (took ${i}s)"; break
        fi
        [ "$i" -eq 20 ] && die "Ollama failed to start after 20s. Try: ollama serve"
        info "  Still waiting... ($i/20)"
    done
else
    ok "Ollama already running"
fi

# -----------------------------------------------------------
step "[3/9] Checking LLM model -- Qwen3.5 0.8B"
# -----------------------------------------------------------

if ollama list 2>/dev/null | grep -q "qwen3.5:0.8b"; then
    ok "qwen3.5:0.8b already downloaded -- skipping"
else
    info "Downloading qwen3.5:0.8b (~500 MB)..."
    ollama pull qwen3.5:0.8b
    ok "qwen3.5:0.8b downloaded"
fi

# -----------------------------------------------------------
step "[4/9] Setting up Python virtual environment (.venv)"
# -----------------------------------------------------------

info "Location: $VENV_DIR"
if [ ! -d "$VENV_DIR" ]; then
    info "No .venv found -- creating one now..."
    python3 -m venv "$VENV_DIR"
    ok ".venv created"
else
    ok ".venv already exists -- reusing"
fi

info "Activating .venv..."
# shellcheck disable=SC1091
. "$VENV_DIR/bin/activate"
ok "Python environment active"
info "Python binary : $(which python)"
info "Python version: $(python --version 2>&1)"

# -----------------------------------------------------------
step "[5/9] Installing Python dependencies"
# -----------------------------------------------------------

info "Source: $BACKEND_DIR/requirements.txt"
pip install --upgrade pip --quiet
info "pip: $(pip --version)"
pip install -r "$BACKEND_DIR/requirements.txt"
ok "All Python packages installed"
info "Key installed packages:"
pip show fastapi uvicorn faster-whisper edge-tts 2>/dev/null \
    | grep -E "^(Name|Version):" \
    | paste - - \
    | while IFS= read -r line; do info "    $line"; done

# -----------------------------------------------------------
step "[6/9] Setting up frontend (Node.js)"
# -----------------------------------------------------------

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
    info "node_modules not found -- running npm install (first run)..."
    cd "$FRONTEND_DIR"
    npm install
    ok "npm packages installed"
else
    ok "node_modules already present"
    info "Running npm install to sync any new packages..."
    cd "$FRONTEND_DIR"
    npm install --silent
    ok "Frontend dependencies up to date"
fi

# -----------------------------------------------------------
step "[7/9] Starting backend dev server (hot-reload)"
# -----------------------------------------------------------

info "Port     : $BACKEND_PORT"
info "Log level: debug"
info "Hot-reload: ON (watches backend/ for changes)"

cd "$BACKEND_DIR"
python -m uvicorn app.main:app \
    --host 0.0.0.0 \
    --port "$BACKEND_PORT" \
    --reload \
    --log-level debug &
BACKEND_PID=$!
ok "Backend started (pid $BACKEND_PID)"

# -----------------------------------------------------------
step "[8/9] Starting Vite dev server (HMR)"
# -----------------------------------------------------------

info "Port: $FRONTEND_PORT"
info "HMR : ON (Hot Module Replacement for instant UI updates)"
info "API : Proxied to $BACKEND_URL"

cd "$FRONTEND_DIR"
npm run dev &
FRONTEND_PID=$!
ok "Vite dev server started (pid $FRONTEND_PID)"

# -----------------------------------------------------------
step "[9/9] Waiting for servers to become ready, then opening browser"
# -----------------------------------------------------------

info "Polling backend at $BACKEND_URL/api/health ..."
for i in $(seq 1 30); do
    sleep 1
    if curl -sf "$BACKEND_URL/api/health" >/dev/null 2>&1; then
        ok "Backend  ready after ${i}s"
        break
    fi
    [ "$i" -eq 30 ] && warn "Backend health check timed out" && break
    info "  Backend not ready yet... ($i/30)"
done

info "Polling frontend at $FRONTEND_URL ..."
for i in $(seq 1 20); do
    sleep 1
    if curl -sf "$FRONTEND_URL" >/dev/null 2>&1; then
        ok "Frontend ready after ${i}s"
        break
    fi
    [ "$i" -eq 20 ] && warn "Frontend health check timed out -- opening anyway" && break
    info "  Frontend not ready yet... ($i/20)"
done

info "Opening browser at $FRONTEND_URL"
if open "$FRONTEND_URL" 2>/dev/null; then
    ok "Browser opened (macOS)"
elif xdg-open "$FRONTEND_URL" 2>/dev/null; then
    ok "Browser opened (Linux)"
else
    warn "Could not auto-open browser. Visit $FRONTEND_URL manually."
fi

echo ""
echo -e "  ${GREEN}${BOLD}[RUNNING] Dev environment is live${RESET}"
server "Backend  -> $BACKEND_URL  (FastAPI, hot-reload, --log-level debug)"
server "Frontend -> $FRONTEND_URL  (Vite HMR)"
echo -e "\n  ${DIM}Press Ctrl+C to stop both servers${RESET}"
echo ""

# Keep alive -- wait for either process to die
wait
"""

START_BAT = r"""@echo off
setlocal EnableDelayedExpansion
:: =============================================================
::  Ebgliseu -- Production Start Script (Windows)
::  Builds the frontend, starts the FastAPI server,
::  and opens the browser once the server is confirmed ready.
:: =============================================================
title Ebgliseu -- Production

echo.
echo  +------------------------------------------+
echo  ^|        Ebgliseu  --  Production           ^|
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

npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERR] npm not found. Re-install Node.js.
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('npm --version') do echo [OK]  npm %%v found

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
    if !errorlevel! equ 0 goto OLLAMA_READY
    if !WAIT! geq 20 (
        echo [ERR] Ollama failed to start after 20s. Try: ollama serve
        pause & exit /b 1
    )
    echo [..] Still waiting... (!WAIT!/20)
    goto OLLAMA_WAIT
    :OLLAMA_READY
    echo [OK]  Ollama ready (took !WAIT!s^)
) else (
    echo [OK]  Ollama already running
)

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
    echo [OK]  .venv created
) else (
    echo [OK]  .venv already exists -- reusing
)

echo [..] Activating .venv...
call "%VENV%\Scripts\activate.bat"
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
    npm install
    echo [OK]  npm packages installed
) else (
    echo [OK]  node_modules already present
    echo [..] Running npm install to sync packages...
    cd /d "%FRONTEND%"
    npm install --silent
    echo [OK]  Frontend dependencies up to date
)

:: =============================================================
echo.
echo [7/9] Building frontend for production...
:: =============================================================

echo [..] Working directory: %FRONTEND%
echo [..] Running: npm run build
cd /d "%FRONTEND%"
npm run build
echo [OK]  Frontend built successfully ^(output: frontend\dist\^)

:: =============================================================
echo.
echo [8/9] Starting Ebgliseu backend server...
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
echo  [RUNNING] Ebgliseu is live at %URL%
echo  Press Ctrl+C or close this window to stop.
echo.

:: Keep window open
pause
"""

scripts = {
    "start.sh": START_SH,
    "dev.sh": DEV_SH,
    "start.bat": START_BAT,
}

for name, content in scripts.items():
    path = os.path.join(ROOT, name)
    with open(path, "w", newline="\n") as f:
        f.write(content.lstrip("\n"))
    print(f"Written: {path}  ({content.count(chr(10))} lines)")

print("Done.")
