# Changelog

All notable changes to Ebgliseu are documented here.

---

## [0.2.0] — 2026-03-27

### Added
- **Listening level** — new session type where Edge speaks a generated passage and the user types their comprehension. LLM evaluates the answer and returns a 0–100 score with feedback and missed key points.
  - 3 difficulty tiers: Easy (1–2 sentences), Medium (3–5 sentences), Hard (full paragraph)
  - Replay and slow replay (−40% speed) buttons
  - Hint questions shown before submission
  - Show/hide transcript after result
- **Listening topic picker** with pre-defined topics (Daily Routine, News Report, Mini TED Talk, etc.)
- **Difficulty selector** on Listening page (Easy / Medium / Hard)

### Changed
- **LLM model updated** to **Qwen3.5 0.8B** (default) and **Qwen3.5 2B** (optional) — replacing the earlier `qwen3:0.6b` / `qwen3:1.7b` selection
  - Model references: [Qwen3.5-0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B) · [Qwen3.5-2B](https://huggingface.co/Qwen/Qwen3.5-2B)
- Launcher scripts (`start.sh`, `start.bat`) updated to pull `qwen3.5:0.8b` on first run
- Settings page model labels updated to reflect new model names and sizes

---

## [0.1.0] — 2026-03-27

### Added
- **Project scaffolded** — full V1 foundation

#### Backend (FastAPI)
- `app/main.py` — FastAPI server with CORS, lifespan hooks, static file serving
- `app/config.py` — centralised settings via Pydantic Settings
- `app/models/schemas.py` — Pydantic models for all request/response types
- `app/services/llm_service.py` — Ollama chat completion wrapper (sync + streaming)
- `app/services/stt_service.py` — faster-whisper transcription with word-level timestamps and VAD filter
- `app/services/tts_service.py` — edge-tts synthesis with normal and slow (−40%) rate
- `app/routers/beginner.py` — exercise generation, word correction endpoints
- `app/routers/conversation.py` — topic listing, script generation, agent response
- `app/routers/listening.py` — listening exercise generation and comprehension evaluation
- `app/routers/audio.py` — transcribe, synthesize, compare (STT diff) endpoints
- `app/utils/prompts.py` — system prompts for all 4 levels + topic suggestion lists
- `app/utils/pronunciation.py` — difflib-based pronunciation comparison with fuzzy matching and accuracy scoring

#### Frontend (React + Vite)
- **Home page** — level selector with 4 cards (Beginner, Intermediate, Advanced, Listening)
- **Beginner page** — word-by-word pronunciation practice with streak counter, colour-coded feedback, listen-to-word buttons
- **Intermediate / Advanced page** — topic picker, LLM-generated conversation script, talk → STT compare → IPA word display → Edge TTS response loop
- **Listening page** — full listening comprehension session UI
- **Settings page** — system status health check, model switcher, voice picker, theme note
- **Components:** `GlassCard`, `Spectrum`, `TalkButton`, `StatusBadge`, `WordDisplay`, `ThemeToggle`
- **Hooks:** `useAudioRecorder` (MediaRecorder API), `useAudioPlayer`
- **API service layer** — typed fetch wrappers for all backend endpoints
- **Global CSS** — Liquid Glass design system, light/dark theme vars, Inter font, 28px card radius, spectrum animation, score circle

#### Launcher Scripts
- `start.sh` — macOS/Linux one-click launcher with dep checks, venv, npm build, Ollama start
- `start.bat` — Windows equivalent
