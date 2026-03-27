import json
import logging
import re
import time
import httpx
from fastapi import HTTPException
from app.config import settings

logger = logging.getLogger(__name__)

# Ollama can be slow on first load or in thinking mode — allow 5 min read timeout
_OLLAMA_TIMEOUT = httpx.Timeout(connect=10.0, read=300.0, write=10.0, pool=10.0)


def clean_json(raw: str) -> str:
    """Strip markdown code fences, <think> blocks, and surrounding prose.

    Qwen3.5 often wraps JSON in ```json ... ``` blocks, emits chain-of-thought
    inside <think> ... </think> tags, or prepends/appends explanatory prose.
    This function returns a clean string that json.loads() can parse reliably.
    """
    # Remove <think>…</think> blocks (Qwen3.5 thinking mode)
    text = re.sub(r"<think>.*?</think>", "", raw, flags=re.DOTALL)
    # Strip markdown code fences: ```json … ``` or ``` … ```
    text = re.sub(r"```(?:json)?", "", text)
    text = text.replace("```", "")
    text = text.strip()
    # Extract the first complete JSON object or array from anywhere in the text.
    # This handles cases where the model adds prose before/after the JSON.
    m = re.search(r'(\{.*\}|\[.*\])', text, flags=re.DOTALL)
    if m:
        text = m.group(1)
    return text.strip()


def parse_json(raw: str, fallback: dict) -> dict:
    """Clean *raw* LLM output and parse as JSON; return *fallback* on failure."""
    try:
        return json.loads(clean_json(raw))
    except (json.JSONDecodeError, ValueError):
        return fallback


async def generate(
    prompt: str,
    system: str = "",
    model: str | None = None,
    thinking: bool = False,
    json_mode: bool = False,
) -> str:
    """Call Ollama chat completion and return the assistant message.

    Set *json_mode=True* to enable Ollama's native JSON output mode, which
    forces the model to emit valid JSON regardless of its tendency to add prose.
    """
    model = model or settings.OLLAMA_DEFAULT_MODEL
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    payload: dict = {
        "model": model,
        "messages": messages,
        "stream": False,
        "think": thinking,
        "options": {"temperature": 0.7},
    }
    if json_mode:
        payload["format"] = "json"

    prompt_len = sum(len(m["content"]) for m in messages)
    logger.info("[LLM] Request: model=%s json_mode=%s thinking=%s prompt_len=%d", model, json_mode, thinking, prompt_len)
    t0 = time.time()

    async with httpx.AsyncClient(timeout=_OLLAMA_TIMEOUT) as client:
        try:
            resp = await client.post(
                f"{settings.OLLAMA_BASE_URL}/api/chat",
                json=payload,
            )
            resp.raise_for_status()
        except httpx.ReadTimeout:
            logger.error("[LLM] Ollama read timeout after %.1fs", time.time() - t0)
            raise HTTPException(
                status_code=503,
                detail="Ollama timed out (model may still be loading). Please try again in a few seconds.",
            )
        except httpx.ConnectError:
            logger.error("[LLM] Cannot connect to Ollama at %s", settings.OLLAMA_BASE_URL)
            raise HTTPException(
                status_code=503,
                detail="Cannot reach Ollama. Make sure it is running: ollama serve",
            )
        data = resp.json()
        content = data["message"]["content"]
        elapsed = round((time.time() - t0) * 1000)
        logger.info("[LLM] Response: %dms, %d chars", elapsed, len(content))
        return content


async def generate_stream(
    prompt: str,
    system: str = "",
    model: str | None = None,
    thinking: bool = False,
):
    """Stream tokens from Ollama chat completion."""
    model = model or settings.OLLAMA_DEFAULT_MODEL
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    async with httpx.AsyncClient(timeout=_OLLAMA_TIMEOUT) as client:
        async with client.stream(
            "POST",
            f"{settings.OLLAMA_BASE_URL}/api/chat",
            json={
                "model": model,
                "messages": messages,
                "stream": True,
                "think": thinking,
                "options": {"temperature": 0.7},
            },
        ) as resp:
            import json as json_mod

            async for line in resp.aiter_lines():
                if line.strip():
                    chunk = json_mod.loads(line)
                    if "message" in chunk and "content" in chunk["message"]:
                        content = chunk["message"]["content"]
                        # Skip thinking tokens (emitted when think=True)
                        if not chunk["message"].get("thinking"):
                            yield content


async def check_ollama() -> bool:
    """Check if Ollama is running and model is available."""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(f"{settings.OLLAMA_BASE_URL}/api/tags")
            resp.raise_for_status()
            return True
    except Exception:
        return False
