#!/usr/bin/env python3
"""
╔══════════════════════════════════════════╗
║   Ebgliseu — Feature Smoke Test Suite   ║
╚══════════════════════════════════════════╝

Hits every API endpoint and reports ✓ PASS / ✗ FAIL / ✗ ERROR.

Usage:
  python3 smoke_test.py
  python3 smoke_test.py --url http://localhost:8000   # custom host

Make sure the backend is running first:
  cd backend && uvicorn app.main:app --reload
"""

import io
import json
import struct
import sys
import time
import wave
import argparse

try:
    import requests
except ImportError:
    print("Missing dependency: pip install requests")
    sys.exit(1)

# ── CLI ───────────────────────────────────────────────────────────────────
parser = argparse.ArgumentParser(description="Ebgliseu smoke test")
parser.add_argument("--url", default="http://localhost:8000", help="Backend base URL")
parser.add_argument("--timeout", default=60, type=int, help="Per-request timeout (seconds)")
args = parser.parse_args()

BASE    = args.url.rstrip("/")
TIMEOUT = args.timeout

# ── ANSI colours ─────────────────────────────────────────────────────────
GREEN  = "\033[92m"
RED    = "\033[91m"
YELLOW = "\033[93m"
CYAN   = "\033[96m"
BOLD   = "\033[1m"
DIM    = "\033[2m"
RESET  = "\033[0m"

_results: list[tuple[str, str, float, str]] = []   # (status, name, elapsed, detail)


# ─────────────────────────────────────────────────────────────────────────
#  Helpers
# ─────────────────────────────────────────────────────────────────────────

def make_silent_wav(duration_secs: float = 0.5, sample_rate: int = 16_000) -> bytes:
    """Return bytes of a valid WAV file filled with silence."""
    n = int(sample_rate * duration_secs)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(struct.pack("<" + "h" * n, *([0] * n)))
    return buf.getvalue()


def section(title: str) -> None:
    print(f"\n{CYAN}{BOLD}  ── {title} {'─' * max(0, 38 - len(title))}{RESET}")


def test(name: str, fn) -> None:
    """Run *fn*, catch errors, print result line, append to _results."""
    pad = 50 - len(name)
    sys.stdout.write(f"  {DIM}·{RESET} {name}{' ' * max(1, pad)}")
    sys.stdout.flush()
    t0 = time.time()
    try:
        detail = fn() or "ok"
        elapsed = time.time() - t0
        print(f"{GREEN}✓ PASS{RESET}  {DIM}{elapsed:.2f}s  {str(detail)[:60]}{RESET}")
        _results.append(("pass", name, elapsed, str(detail)))
    except AssertionError as exc:
        elapsed = time.time() - t0
        print(f"{RED}✗ FAIL{RESET}  {DIM}{elapsed:.2f}s{RESET}  {RED}{exc}{RESET}")
        _results.append(("fail", name, elapsed, str(exc)))
    except Exception as exc:
        elapsed = time.time() - t0
        print(f"{RED}✗ ERROR{RESET} {DIM}{elapsed:.2f}s{RESET}  {RED}{type(exc).__name__}: {exc}{RESET}")
        _results.append(("error", name, elapsed, f"{type(exc).__name__}: {exc}"))


# ─────────────────────────────────────────────────────────────────────────
#  Test definitions
# ─────────────────────────────────────────────────────────────────────────

def run() -> None:
    wav_bytes = make_silent_wav()

    print(f"\n{BOLD}╔══════════════════════════════════════════╗{RESET}")
    print(f"{BOLD}║   Ebgliseu — Feature Smoke Test Suite   ║{RESET}")
    print(f"{BOLD}╚══════════════════════════════════════════╝{RESET}")
    print(f"  Target : {CYAN}{BASE}{RESET}")
    print(f"  Timeout: {TIMEOUT}s per request")

    # ──────────────────────────────────────────────────────────────────────
    section("Health & Connectivity")
    # ──────────────────────────────────────────────────────────────────────

    def t_health():
        r = requests.get(f"{BASE}/api/health", timeout=TIMEOUT)
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        assert d.get("status") == "ok", f"status={d.get('status')}"
        return f"backend=ok  ollama={d.get('ollama', '?')}"
    test("GET  /api/health", t_health)

    # ──────────────────────────────────────────────────────────────────────
    section("Audio — Text-to-Speech  (Edge TTS)")
    # ──────────────────────────────────────────────────────────────────────

    def t_voices():
        r = requests.get(f"{BASE}/api/audio/voices", timeout=TIMEOUT)
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        voices = d.get("voices", [])
        assert len(voices) > 0, "Empty voices list"
        names = ", ".join(v.get("name", v.get("id", "?")) for v in voices[:3])
        return f"{len(voices)} voices  (e.g. {names})"
    test("GET  /api/audio/voices", t_voices)

    def t_synthesize_normal():
        r = requests.post(f"{BASE}/api/audio/synthesize?text=Hello+world", timeout=TIMEOUT)
        assert r.status_code == 200, f"HTTP {r.status_code}"
        ct = r.headers.get("content-type", "")
        assert "audio" in ct, f"Expected audio, got content-type={ct}"
        size = len(r.content)
        assert size > 1_000, f"Suspiciously small audio: {size} bytes"
        return f"{size // 1024} KB  content-type={ct.split(';')[0]}"
    test("POST /api/audio/synthesize  (normal speed)", t_synthesize_normal)

    def t_synthesize_slow():
        r = requests.post(f"{BASE}/api/audio/synthesize-slow?text=Practice+this", timeout=TIMEOUT)
        assert r.status_code == 200, f"HTTP {r.status_code}"
        ct = r.headers.get("content-type", "")
        assert "audio" in ct, f"Expected audio, got content-type={ct}"
        size = len(r.content)
        assert size > 500, f"Suspiciously small audio: {size} bytes"
        return f"{size // 1024} KB"
    test("POST /api/audio/synthesize-slow  (slow speed)", t_synthesize_slow)

    # ──────────────────────────────────────────────────────────────────────
    section("Audio — Speech-to-Text  (faster-whisper)")
    # ──────────────────────────────────────────────────────────────────────

    def t_transcribe():
        r = requests.post(
            f"{BASE}/api/audio/transcribe",
            files={"file": ("test.wav", wav_bytes, "audio/wav")},
            timeout=TIMEOUT,
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        assert "text" in d, f"Missing 'text' key — got: {list(d.keys())}"
        return f"transcribed: '{d['text'][:50]}'"
    test("POST /api/audio/transcribe  (silent WAV)", t_transcribe)

    def t_compare():
        r = requests.post(
            f"{BASE}/api/audio/compare",
            params={"expected": "hello world"},
            files={"file": ("test.wav", wav_bytes, "audio/wav")},
            timeout=TIMEOUT,
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        assert "accuracy" in d,   f"Missing 'accuracy' key — got: {list(d.keys())}"
        assert "comparison" in d, f"Missing 'comparison' key — got: {list(d.keys())}"
        assert isinstance(d["accuracy"], (int, float)), f"accuracy not a number: {d['accuracy']}"
        comparison = d["comparison"]
        assert isinstance(comparison, list), f"'comparison' is not a list: {type(comparison)}"
        return f"accuracy={d['accuracy']}%  words_checked={len(comparison)}"
    test("POST /api/audio/compare    (pronunciation check)", t_compare)

    # ──────────────────────────────────────────────────────────────────────
    section("Beginner — Word Practice")
    # ──────────────────────────────────────────────────────────────────────

    def t_beg_generate():
        r = requests.post(f"{BASE}/api/beginner/generate-exercise", timeout=TIMEOUT)
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        assert "sentence" in d or "words" in d, \
            f"Expected 'sentence' or 'words' — got: {list(d.keys())}"
        sentence = d.get("sentence", "")
        words    = d.get("words",    [])
        assert sentence or words, "Both sentence and words are empty"
        return f"'{sentence[:35]}' | {len(words)} words"
    test("POST /api/beginner/generate-exercise", t_beg_generate)

    def t_beg_generate_fast():
        r = requests.post(
            f"{BASE}/api/beginner/generate-exercise?thinking=false", timeout=TIMEOUT
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        assert "sentence" in d or "words" in d, f"Unexpected keys: {list(d.keys())}"
        return f"fast mode ok  words={len(d.get('words', []))}"
    test("POST /api/beginner/generate-exercise  [fast mode]", t_beg_generate_fast)

    def t_beg_correct():
        r = requests.post(
            f"{BASE}/api/beginner/correct?expected=thinking&actual=tinking",
            timeout=TIMEOUT,
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        assert "correction" in d, f"Missing 'correction' key — got: {list(d.keys())}"
        correction = d["correction"]
        assert correction and len(str(correction)) > 5, \
            f"Correction looks empty: '{correction}'"
        return f"'{str(correction)[:55]}'"
    test("POST /api/beginner/correct  (pronunciation tip)", t_beg_correct)

    # ──────────────────────────────────────────────────────────────────────
    section("Conversation — Intermediate")
    # ──────────────────────────────────────────────────────────────────────

    def t_topics_int():
        r = requests.get(f"{BASE}/api/conversation/topics/intermediate", timeout=TIMEOUT)
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        topics = d.get("topics", [])
        assert len(topics) > 0, "No intermediate topics returned"
        titles = ", ".join(t.get("title", "?") for t in topics[:3])
        return f"{len(topics)} topics  (e.g. {titles})"
    test("GET  /api/conversation/topics/intermediate", t_topics_int)

    def t_script_int():
        r = requests.post(
            f"{BASE}/api/conversation/generate-script"
            "?level=intermediate&topic=daily+routines",
            timeout=TIMEOUT,
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        turns = d.get("turns", [])
        assert isinstance(turns, list), f"'turns' is not a list: {type(turns)}"
        assert len(turns) > 0, "Script has 0 turns"
        roles = [t.get("role", "?") for t in turns]
        return f"{len(turns)} turns  roles={roles}"
    test("POST /api/conversation/generate-script  [intermediate]", t_script_int)

    def t_respond_int():
        r = requests.post(
            f"{BASE}/api/conversation/respond"
            "?level=intermediate"
            "&conversation_history=Edge%3A+Hello%21+How+are+you%3F"
            "&user_message=I+am+doing+great+thank+you",
            timeout=TIMEOUT,
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        assert "text" in d or "role" in d, f"Unexpected keys: {list(d.keys())}"
        text = d.get("text", "")
        assert text, "Edge responded with empty text"
        return f"'{str(text)[:55]}'"
    test("POST /api/conversation/respond  [intermediate]", t_respond_int)

    # ──────────────────────────────────────────────────────────────────────
    section("Conversation — Advanced")
    # ──────────────────────────────────────────────────────────────────────

    def t_topics_adv():
        r = requests.get(f"{BASE}/api/conversation/topics/advanced", timeout=TIMEOUT)
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        topics = d.get("topics", [])
        assert len(topics) > 0, "No advanced topics returned"
        titles = ", ".join(t.get("title", "?") for t in topics[:3])
        return f"{len(topics)} topics  (e.g. {titles})"
    test("GET  /api/conversation/topics/advanced", t_topics_adv)

    def t_script_adv():
        r = requests.post(
            f"{BASE}/api/conversation/generate-script"
            "?level=advanced&topic=climate+change",
            timeout=180,
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        turns = d.get("turns", [])
        assert isinstance(turns, list), f"'turns' is not a list: {type(turns)}"
        assert len(turns) > 0, "Advanced script has 0 turns"
        return f"{len(turns)} turns"
    test("POST /api/conversation/generate-script  [advanced]", t_script_adv)

    def t_respond_adv():
        r = requests.post(
            f"{BASE}/api/conversation/respond"
            "?level=advanced"
            "&conversation_history=Edge%3A+Let%27s+discuss+AI+ethics."
            "&user_message=AI+can+be+both+beneficial+and+harmful",
            timeout=TIMEOUT,
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        text = d.get("text", "")
        assert text, "Edge responded with empty text"
        return f"'{str(text)[:55]}'"
    test("POST /api/conversation/respond  [advanced]", t_respond_adv)

    # ──────────────────────────────────────────────────────────────────────
    section("Listening — Comprehension")
    # ──────────────────────────────────────────────────────────────────────

    def t_listen_topics():
        r = requests.get(f"{BASE}/api/listening/topics", timeout=TIMEOUT)
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        topics = d.get("topics", [])
        assert len(topics) > 0, "No listening topics returned"
        titles = ", ".join(
            (t.get("title") or t.get("name") or str(t))[:20] for t in topics[:3]
        )
        return f"{len(topics)} topics  (e.g. {titles})"
    test("GET  /api/listening/topics", t_listen_topics)

    def t_listen_generate_easy():
        r = requests.post(
            f"{BASE}/api/listening/generate?topic=weather&difficulty=easy",
            timeout=TIMEOUT,
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        assert "passage" in d, f"Missing 'passage' key — got: {list(d.keys())}"
        passage = d["passage"]
        assert len(passage) > 10, f"Passage too short: '{passage}'"
        key_points = d.get("key_points", [])
        return f"passage={len(passage)} chars  key_points={len(key_points)}"
    test("POST /api/listening/generate  [easy, weather]", t_listen_generate_easy)

    def t_listen_generate_hard():
        r = requests.post(
            f"{BASE}/api/listening/generate?topic=economics&difficulty=hard",
            timeout=TIMEOUT,
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        assert "passage" in d, f"Missing 'passage' key — got: {list(d.keys())}"
        return f"passage={len(d['passage'])} chars  difficulty=hard"
    test("POST /api/listening/generate  [hard, economics]", t_listen_generate_hard)

    def t_listen_evaluate_good():
        r = requests.post(
            f"{BASE}/api/listening/evaluate"
            "?passage=The+weather+today+is+sunny+and+warm+with+light+winds"
            "&key_points=%5B%22sunny%22%2C%22warm%22%2C%22winds%22%5D"
            "&user_answer=The+speaker+talked+about+sunny+and+warm+weather+with+light+winds",
            timeout=TIMEOUT,
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        assert "score"      in d, f"Missing 'score' — got: {list(d.keys())}"
        assert "is_correct" in d, f"Missing 'is_correct' — got: {list(d.keys())}"
        assert "feedback"   in d, f"Missing 'feedback' — got: {list(d.keys())}"
        assert isinstance(d["score"], (int, float)), f"score not numeric: {d['score']}"
        return f"score={d['score']}  is_correct={d['is_correct']}"
    test("POST /api/listening/evaluate  [good answer]", t_listen_evaluate_good)

    def t_listen_evaluate_bad():
        r = requests.post(
            f"{BASE}/api/listening/evaluate"
            "?passage=The+weather+today+is+sunny+and+warm+with+light+winds"
            "&key_points=%5B%22sunny%22%2C%22warm%22%5D"
            "&user_answer=I+did+not+understand+anything",
            timeout=TIMEOUT,
        )
        assert r.status_code == 200, f"HTTP {r.status_code}"
        d = r.json()
        assert "score" in d, f"Missing 'score' — got: {list(d.keys())}"
        return f"score={d['score']}  is_correct={d['is_correct']}  (bad answer path)"
    test("POST /api/listening/evaluate  [poor answer]", t_listen_evaluate_bad)

    # ──────────────────────────────────────────────────────────────────────
    #  Summary
    # ──────────────────────────────────────────────────────────────────────
    total   = len(_results)
    passed  = sum(1 for r in _results if r[0] == "pass")
    failed  = sum(1 for r in _results if r[0] in ("fail", "error"))
    avg_t   = sum(r[2] for r in _results) / total if total else 0
    total_t = sum(r[2] for r in _results)

    print(f"\n  {'─' * 44}")
    print(f"\n  {BOLD}Results:{RESET}  "
          f"{GREEN}{BOLD}{passed} passed{RESET}  "
          f"{(RED + BOLD) if failed else DIM}{failed} failed{RESET}  "
          f"{DIM}/ {total} total{RESET}")
    print(f"  {BOLD}Timing:{RESET}   {DIM}avg {avg_t:.1f}s  total {total_t:.0f}s{RESET}\n")

    if failed:
        print(f"  {RED}{BOLD}Failed tests:{RESET}")
        for r in _results:
            if r[0] in ("fail", "error"):
                label = f"{RED}FAIL{RESET}" if r[0] == "fail" else f"{RED}ERROR{RESET}"
                print(f"    {label} {r[1]}")
                print(f"         {DIM}{r[3]}{RESET}")
        print()
        sys.exit(1)
    else:
        print(f"  {GREEN}{BOLD}All features are working. 🚀{RESET}\n")


if __name__ == "__main__":
    run()
