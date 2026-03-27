#!/usr/bin/env python3
"""
Ebgliseu LLM Speed Test
Benchmarks token generation speed for the configured Ollama model.
Runs multiple prompts covering all feature types (beginner, conversation, listening).

Usage:
    python3 speedtest.py
    python3 speedtest.py --model hf.co/bartowski/Qwen_Qwen3.5-0.8B-GGUF:Q4_K_M
    python3 speedtest.py --runs 5 --no-think
"""

import argparse
import asyncio
import json
import sys
import time

try:
    import httpx
except ImportError:
    sys.exit("httpx not installed. Run: pip install httpx  (or use the .venv)")

OLLAMA_URL = "http://localhost:11434"
DEFAULT_MODEL = "qwen3.5:0.8b"
ALT_MODEL = "hf.co/bartowski/Qwen_Qwen3.5-0.8B-GGUF:Q4_K_M"  # requires Ollama >=0.6

# One representative prompt per feature area
BENCHMARKS = [
    {
        "name": "Beginner — generate sentence",
        "system": "You are an English pronunciation tutor for beginners.",
        "prompt": (
            "Generate a new simple sentence (5-8 words) for a beginner English learner "
            "to practice pronunciation. Reply in JSON: "
            '{\"sentence\": \"...\", \"words\": [{\"word\": \"hello\", \"ipa\": \"həˈloʊ\"}]}'
        ),
    },
    {
        "name": "Beginner — pronunciation correction",
        "system": "You are a pronunciation correction assistant.",
        "prompt": (
            "Expected word: 'comfortable'. STT heard: 'comftable'. "
            "Give a brief, friendly correction in under 3 sentences."
        ),
    },
    {
        "name": "Conversation — generate script",
        "system": "You are a friendly English conversation partner for intermediate learners.",
        "prompt": (
            "Generate a short 4-turn conversation script about ordering coffee. "
            'Reply in JSON: {"topic": "...", "turns": [{"role": "user", "text": "..."}]}'
        ),
    },
    {
        "name": "Listening — generate passage",
        "system": "You are an English listening comprehension tutor.",
        "prompt": (
            "Generate an easy listening exercise about 'daily routine' (2-3 sentences). "
            'Reply in JSON: {"topic": "...", "passage": "...", "key_points": [], "questions": []}'
        ),
    },
    {
        "name": "Listening — evaluate answer",
        "system": "You are evaluating a student's listening comprehension.",
        "prompt": (
            "Passage: 'John wakes up at 7am, makes coffee, and reads the news.' "
            "Key points: ['morning routine', 'coffee', 'news']. "
            "Student answer: 'He gets up early and drinks coffee.' "
            'Evaluate in JSON: {"score": 75, "is_correct": true, "feedback": "...", "missed_points": []}'
        ),
    },
]

# ANSI colours
CYAN   = "\033[36m"
GREEN  = "\033[32m"
YELLOW = "\033[33m"
RED    = "\033[31m"
BOLD   = "\033[1m"
DIM    = "\033[2m"
RESET  = "\033[0m"


def hdr(text):  print(f"\n{CYAN}{BOLD}{text}{RESET}")
def ok(text):   print(f"  {GREEN}[OK]{RESET}  {text}")
def warn(text): print(f"  {YELLOW}[!!]{RESET}  {text}")
def err(text):  print(f"  {RED}[ERR]{RESET} {text}")
def dim(text):  print(f"  {DIM}{text}{RESET}")


async def check_ollama(client: httpx.AsyncClient, model: str) -> bool:
    hdr("Checking Ollama")
    try:
        r = await client.get(f"{OLLAMA_URL}/api/tags", timeout=5)
        r.raise_for_status()
        models = [m["name"] for m in r.json().get("models", [])]
        ok(f"Ollama is running  ({len(models)} model(s) loaded)")
        if any(model in m or m in model for m in models):
            ok(f"Model found: {model}")
        else:
            warn(f"Model '{model}' not in ollama list — Ollama will auto-pull on first use")
            warn(f"Available: {', '.join(models) or '(none)'}")
        return True
    except httpx.ConnectError:
        err("Cannot reach Ollama at http://localhost:11434")
        err("Start it with: ollama serve")
        return False


async def run_single(
    client: httpx.AsyncClient,
    name: str,
    system: str,
    prompt: str,
    model: str,
    thinking: bool,
    run_idx: int,
    total_runs: int,
) -> dict:
    messages = [
        {"role": "system", "content": system},
        {"role": "user",   "content": prompt},
    ]
    t0 = time.perf_counter()
    first_token_t = None
    output_tokens = 0
    full_text = ""

    # Live ticker so terminal doesn't look frozen while waiting for first token
    ticker_done = asyncio.Event()
    async def _ticker():
        elapsed = 0
        while not ticker_done.is_set():
            print(f"\r    run {run_idx}/{total_runs}: waiting... {elapsed}s", end="", flush=True)
            await asyncio.sleep(1)
            elapsed += 1
    ticker_task = asyncio.create_task(_ticker())

    try:
        async with client.stream(
            "POST",
            f"{OLLAMA_URL}/api/chat",
            json={
                "model": model,
                "messages": messages,
                "stream": True,
                "think": thinking,
                "options": {"temperature": 0.7},
            },
            timeout=httpx.Timeout(connect=10, read=120, write=10, pool=10),
        ) as resp:
            resp.raise_for_status()
            async for line in resp.aiter_lines():
                if not line.strip():
                    continue
                chunk = json.loads(line)
                msg = chunk.get("message", {})
                # Skip thinking tokens (emitted when think=True)
                if msg.get("thinking"):
                    continue
                token = msg.get("content", "")
                if token:
                    if first_token_t is None:
                        ticker_done.set()
                        ticker_task.cancel()
                        print(f"\r", end="")  # clear the waiting line
                        first_token_t = time.perf_counter() - t0
                    output_tokens += 1
                    full_text += token
                if chunk.get("done"):
                    break

        elapsed = time.perf_counter() - t0
        ticker_done.set()
        ticker_task.cancel()
        tps = output_tokens / elapsed if elapsed > 0 else 0

        print(
            f"    run {run_idx}/{total_runs}: "
            f"{elapsed:.2f}s total | "
            f"TTFT {first_token_t:.2f}s | "
            f"{output_tokens} tokens | "
            f"{tps:.1f} tok/s"
        )
        return {
            "ok": True,
            "elapsed": elapsed,
            "ttft": first_token_t or 0,
            "tokens": output_tokens,
            "tps": tps,
            "output": full_text[:120].replace("\n", " "),
        }

    except httpx.ReadTimeout:
        ticker_done.set()
        ticker_task.cancel()
        err(f"Timed out on run {run_idx}")
        return {"ok": False}
    except Exception as e:
        ticker_done.set()
        ticker_task.cancel()
        err(f"Run {run_idx} failed: {e}")
        return {"ok": False}


async def benchmark(model: str, runs: int, thinking: bool):
    mode_label = "THINKING" if thinking else "NO_THINK (fast)"

    print(f"\n{CYAN}{BOLD}")
    print("  ╔══════════════════════════════════════════════╗")
    print("  ║         Ebgliseu LLM Speed Test              ║")
    print("  ╚══════════════════════════════════════════════╝")
    print(f"{RESET}")
    print(f"  Model : {BOLD}{model}{RESET}")
    print(f"  Mode  : {mode_label}")
    print(f"  Runs  : {runs} per benchmark")

    async with httpx.AsyncClient() as client:
        if not await check_ollama(client, model):
            sys.exit(1)

        summary_rows = []

        for bench in BENCHMARKS:
            hdr(f"Benchmark: {bench['name']}")
            results = []
            for i in range(1, runs + 1):
                r = await run_single(
                    client,
                    bench["name"],
                    bench["system"],
                    bench["prompt"],
                    model,
                    thinking,
                    i,
                    runs,
                )
                if r["ok"]:
                    results.append(r)

            if not results:
                warn("All runs failed — skipping summary")
                continue

            avg_elapsed = sum(r["elapsed"] for r in results) / len(results)
            avg_ttft    = sum(r["ttft"]    for r in results) / len(results)
            avg_tps     = sum(r["tps"]     for r in results) / len(results)
            avg_tokens  = sum(r["tokens"]  for r in results) / len(results)

            ok(f"Avg total    : {avg_elapsed:.2f}s")
            ok(f"Avg TTFT     : {avg_ttft:.2f}s  (time to first token)")
            ok(f"Avg tokens   : {avg_tokens:.0f}")
            ok(f"Avg speed    : {avg_tps:.1f} tok/s")
            dim(f"Sample output: {results[-1]['output']}...")

            summary_rows.append({
                "name": bench["name"],
                "avg_s": avg_elapsed,
                "ttft_s": avg_ttft,
                "tok_s": avg_tps,
            })

        # Final summary table
        if summary_rows:
            hdr("Summary")
            col_w = max(len(r["name"]) for r in summary_rows) + 2
            print(f"  {'Benchmark':<{col_w}}  {'Avg(s)':>7}  {'TTFT(s)':>8}  {'tok/s':>7}")
            print(f"  {'-'*col_w}  {'-'*7}  {'-'*8}  {'-'*7}")
            for r in summary_rows:
                print(
                    f"  {r['name']:<{col_w}}  "
                    f"{r['avg_s']:>7.2f}  "
                    f"{r['ttft_s']:>8.2f}  "
                    f"{r['tok_s']:>7.1f}"
                )
            overall_tps = sum(r["tok_s"] for r in summary_rows) / len(summary_rows)
            print(f"\n  {GREEN}{BOLD}Overall average speed: {overall_tps:.1f} tok/s{RESET}")

    print()


def main():
    parser = argparse.ArgumentParser(description="Ebgliseu LLM speed test")
    parser.add_argument(
        "--model", default=DEFAULT_MODEL,
        help=f"Ollama model to test (default: {DEFAULT_MODEL})",
    )
    parser.add_argument(
        "--runs", type=int, default=3,
        help="Number of runs per benchmark (default: 3)",
    )
    parser.add_argument(
        "--think", action="store_true",
        help="Use /think prefix (thinking mode, slower but deeper)",
    )
    args = parser.parse_args()
    asyncio.run(benchmark(args.model, args.runs, args.think))


if __name__ == "__main__":
    main()
