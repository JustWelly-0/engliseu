# Changelog

All notable changes to Engliseu are documented here.

---

## [0.4.0] — 2026-03-28

### Fixed
- **JSON / raw text no longer shown in UI** — `clean_display_text()` in `llm_service.py` now strips "Key vocabulary:", "Vocabulary:", "Pronunciation:" blocks with embedded IPA, standalone `- word: /ipa/` lines, parenthetical `(...)` IPA, and slash-delimited `/.../` IPA from LLM output. Double-brace `{{…}}` wrapping is unwrapped before parsing.
- **TTS safety net** — `/api/audio/synthesize` and `/api/audio/synthesize-slow` endpoints now run `clean_display_text()` on the input before passing it to edge-tts, so raw JSON can never be spoken even if it slips past the conversation layer.
- **Conversation empty-state centred** — "Select a topic to see the script" placeholder and icon are now vertically and horizontally centred inside the card in both one-shot and real-time modes.
- **Beginner loading modal** — exercise generation now shows as a full-screen overlay instead of re-routing; duplicate story card removed; spacing between Slow / Listen / New Story buttons increased.
- **Navbar transparent** — `.header-bar` background, border, and border-radius removed; navbar is now fully transparent against the page background.
- **Homepage width consistency** — removed the `glass-card-hero` wrapper so the home page content width matches the navbar and all inner pages.

---

## [0.3.0] — 2026-03-28

### Added
- **Real-time conversation mode** — Intermediate and Advanced pages now generate Edge's response one turn at a time instead of pre-generating a full 4-turn script upfront. Flow: pick topic → LLM generates opening line only → user speaks → STT transcribes → LLM generates next turn from rolling history → repeat. Reduces time-to-first-words from ~2–3 s to ~500–900 ms.
- **Per-turn response timing badge** — inline `⚡ Xms` indicator inside the Edge card shows how fast the LLM responded each turn. Logged to browser console for comparison.
- **Console logging across all pages** — structured `[Conversation]`, `[Listening]`, `[Beginner]` prefixed logs for topic load, generation timing, STT result, TTS timing, accuracy, and error states.
- **Topic drawer overlay** — replaced the 2-column sidebar layout on Conversation and Listening pages with a frosted-glass overlay that slides open inside the Edge card. Users see the Edge card and all content cards immediately on load; the drawer fades out once a topic is selected and can be re-opened via "Change Topic".
- **AI Feedback inline in Edge card** — the standalone feedback card below the grid has been moved inside the Edge/Speaker card as a compact single-line bar (lightbulb icon + text + timing badge), freeing up vertical space.
- **"Edge's Words" panel** — right column on Conversation page now shows IPA word breakdown for Edge's most recent turn instead of the user-script pronunciation card, since in real-time mode there is no pre-written user script.

### Changed
- **One-page fixed layout** — Conversation and Listening pages now use `height: 100vh; overflow: hidden` with an internal flex column. The Edge/Speaker card is fixed height at the top; content cards fill the remaining height with internal scroll. Users never need to scroll the page itself.
- **Listening page redesigned** to match Conversation page structure: compact Speaker card at top with topic drawer overlay, 2-column grid below (Your Answer | Result), inline AI Feedback bar, `⚡ Xms` generation timing badge.
- **Script & Pronunciation card** — full sentence always shown as a quote first; word-by-word IPA breakdown displayed below in a compact inline flow instead of large isolated word tiles.
- **Navbar titles** — all inner pages (Beginner, Intermediate, Advanced, Listening, Settings) now display the page name and subtitle directly in the fixed header bar, replacing the "Engliseu" logo + mode-dot pattern. Duplicate `<h1>` titles removed from `<main>` content.
- **`INTERMEDIATE_SYSTEM` / `ADVANCED_SYSTEM` prompts** — removed the "generate both sides of the conversation" instruction; prompts now describe Edge as a single conversational agent responding naturally, compatible with per-turn generation.
- **`conversation.py` router** — `generate_response` endpoint is now the primary path for Conversation pages; `generate_script` remains available but is no longer called by the frontend.
- **Listening result card** — score circle shrunk to 4 rem and placed inline with the feedback text; Transcript toggle and New Exercise button are grouped as action buttons inside the result card.

### Fixed
- `Listening.jsx` build error caused by orphaned old JSX content after component closing `}` — removed via `head -n` truncation.
- Settings page blank right column — replaced single-column narrow layout with a 2-column `.settings-grid` that fills the full page width.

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
