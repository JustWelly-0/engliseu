# Engliseu

An English speaking practice platform powered by local AI. Learn to speak English with real-time pronunciation feedback, AI conversation, and listening comprehension — all running on your own machine.

---

## Features

| Level | What you do |
|---|---|
| **Beginner** | Pronounce words one by one. LLM generates sentences, STT checks your pronunciation word-by-word, and gives corrections. |
| **Intermediate** | Have conversations with Edge (the AI agent) on everyday topics. IPA guides, pronunciation diff, and slow replay included. |
| **Advanced** | Deep discussions on complex topics — technology, philosophy, business — using advanced vocabulary. |
| **Listening** | Listen to Edge speak a passage. Type what you understood. LLM scores your comprehension (0–100). |

---

## Quick Start

> **Prerequisites:** [Python 3.10+](https://python.org) · [Node.js 18+](https://nodejs.org) · [Ollama](https://ollama.com)

### macOS / Linux

```bash
./start.sh
```

### Windows

```batch
start.bat
```

The launcher automatically:
1. Checks Python, Node.js, and Ollama are installed
2. Downloads `qwen3.5:0.8b` on first run (~500 MB)
3. Creates a Python virtual environment and installs all dependencies
4. Builds the frontend
5. Starts the server and opens `http://localhost:8000`

> **First run** takes 3–10 minutes (model download + dependency install). Subsequent starts take ~5 seconds.

---

## System Requirements

### Minimum
| Component | Requirement |
|---|---|
| OS | macOS 12+, Ubuntu 20.04+, Windows 10 |
| CPU | 4-core x86-64 or Apple Silicon |
| RAM | **8 GB** |
| Disk | **2 GB** free (model + dependencies) |
| Network | Internet (for edge-tts audio synthesis) |
| Python | 3.10+ |
| Node.js | 18+ |
| Ollama | Latest |

### Recommended
| Component | Recommendation |
|---|---|
| OS | macOS 14+ (Apple Silicon) |
| CPU | Apple M1 / AMD Ryzen 5 5600+ / Intel Core i5-12th gen+ |
| RAM | **16 GB** |
| Disk | 5 GB free (room for the 2B model and audio cache) |
| Storage | SSD |
| GPU | Apple Neural Engine or NVIDIA GPU (speeds up Whisper STT) |

> On Apple Silicon the 0.8B model responds in ~300–600 ms. On an 8 GB Intel machine expect ~1–2 s per turn.

---

## Dev Mode

To run with hot-reload (backend + frontend simultaneously):

```bash
./dev.sh          # macOS / Linux
```

Frontend runs at `http://localhost:5173`, backend at `http://localhost:8000`.

---

## Tech Stack

| Component | Technology |
|---|---|
| LLM | [Qwen3.5 0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B) / [2B](https://huggingface.co/Qwen/Qwen3.5-2B) via [Ollama](https://ollama.com) |
| Speech-to-Text | [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (local, no API key) |
| Text-to-Speech | [edge-tts](https://github.com/rany2/edge-tts) (Microsoft Edge neural voices, free) |
| Backend | FastAPI + Uvicorn |
| Frontend | React + Vite |

---

## Model Options

Switch models from the **Settings** page inside the app.

| Model | Size | Speed | Quality |
|---|---|---|---|
| Qwen3.5 0.8B (default) | ~500 MB | Fast | Good for conversation |
| Qwen3.5 2B | ~1.3 GB | Moderate | Better pronunciation correction |

---

## Project Structure

```
engliseu/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app entry
│   │   ├── config.py         # Settings
│   │   ├── models/           # Pydantic schemas
│   │   ├── routers/          # API endpoints (beginner, conversation, listening, audio)
│   │   ├── services/         # LLM, STT, TTS services
│   │   └── utils/            # Prompts, pronunciation diff
│   ├── audio_cache/          # Temp TTS files
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/            # Home, Beginner, Conversation, Listening, Settings
│   │   ├── components/       # GlassCard, Spectrum, TalkButton, etc.
│   │   ├── hooks/            # useAudioRecorder, useAudioPlayer
│   │   ├── services/         # API client
│   │   └── styles/           # Global CSS (Liquid Glass theme)
│   └── vite.config.js
├── start.sh                  # macOS/Linux one-click launcher
├── start.bat                 # Windows one-click launcher
├── dev.sh                    # macOS/Linux dev mode (hot-reload)
└── README.md
```

---

## UI Design

- **Style:** Minimalist Liquid Glass — frosted glass cards, 28px rounded corners
- **Font:** Inter
- **Themes:** Light and Dark (toggle in top-right)
- **Responsive:** Works on laptop screens and up

---

## Credits

- [Qwen3.5](https://huggingface.co/Qwen) by Alibaba DAMO Academy
- [faster-whisper](https://github.com/SYSTRAN/faster-whisper) by SYSTRAN
- [edge-tts](https://github.com/rany2/edge-tts) by rany2
- [Ollama](https://ollama.com) for local LLM serving


| Level | What you do |
|---|---|
| **Beginner** | Pronounce words one by one. LLM generates sentences, STT checks your pronunciation word-by-word, and gives corrections. |
| **Intermediate** | Have conversations with Edge (the AI agent) on everyday topics. IPA guides, pronunciation diff, and slow replay included. |
| **Advanced** | Deep discussions on complex topics — technology, philosophy, business — using advanced vocabulary. |
| **Listening** | Listen to Edge speak a passage. Type what you understood. LLM scores your comprehension (0–100). |

---

## Tech Stack

| Component | Technology |
|---|---|
| LLM | [Qwen3.5 0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B) / [2B](https://huggingface.co/Qwen/Qwen3.5-2B) via [Ollama](https://ollama.com) |
| Speech-to-Text | [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (local, no API key) |
| Text-to-Speech | [edge-tts](https://github.com/rany2/edge-tts) (Microsoft Edge neural voices, free) |
| Backend | FastAPI + Uvicorn |
| Frontend | React + Vite |

---

## Requirements

- Python 3.10+
- Node.js 18+
- [Ollama](https://ollama.com) installed and running
- Internet connection (for edge-tts)
- ~1GB free disk space (for the 0.8B model)

---

## Quick Start

### macOS / Linux

```bash
# Clone / download the project, then:
./start.sh
```

### Windows

```batch
start.bat
```

The launcher will:
1. Check for Python, Node.js, and Ollama
2. Pull `qwen3.5:0.8b` on first run (~500MB)
3. Install all dependencies automatically
4. Build the frontend
5. Start the server and open `http://localhost:8000`

> First run takes ~5 minutes. After that it starts in seconds.

---

## Manual Start (Dev Mode)

**Terminal 1 — Backend:**
```bash
cd backend
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm install
npm run dev
# opens at http://localhost:5173 (proxied to :8000)
```

**Ollama (separate terminal or background):**
```bash
ollama serve
ollama pull qwen3.5:0.8b
# Optional upgrade:
ollama pull qwen3.5:2b
```

---

## Model Options

You can switch models from the **Settings** page inside the app.

| Model | Size | Speed | Quality |
|---|---|---|---|
| Qwen3.5 0.8B (default) | ~500MB | Fast | Good for conversation |
| Qwen3.5 2B | ~1.3GB | Moderate | Better pronunciation correction |

---

## Project Structure

```
engliseu/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app entry
│   │   ├── config.py         # Settings
│   │   ├── models/           # Pydantic schemas
│   │   ├── routers/          # API endpoints (beginner, conversation, listening, audio)
│   │   ├── services/         # LLM, STT, TTS services
│   │   └── utils/            # Prompts, pronunciation diff
│   ├── audio_cache/          # Temp TTS files
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/            # Home, Beginner, Conversation, Listening, Settings
│   │   ├── components/       # GlassCard, Spectrum, TalkButton, etc.
│   │   ├── hooks/            # useAudioRecorder, useAudioPlayer
│   │   ├── services/         # API client
│   │   └── styles/           # Global CSS (Liquid Glass theme)
│   └── vite.config.js
├── start.sh                  # macOS/Linux launcher
├── start.bat                 # Windows launcher
└── README.md
```

---

## UI Design

- **Style:** Minimalist Liquid Glass — frosted glass cards, 28px rounded corners
- **Font:** Inter
- **Themes:** Light and Dark (toggle in top-right)
- **Responsive:** Works on laptop screens and up

---

## Credits

- [Qwen3.5](https://huggingface.co/Qwen) by Alibaba DAMO Academy
- [faster-whisper](https://github.com/SYSTRAN/faster-whisper) by SYSTRAN
- [edge-tts](https://github.com/rany2/edge-tts) by rany2
- [Ollama](https://ollama.com) for local LLM serving
