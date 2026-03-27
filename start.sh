#!/bin/bash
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
