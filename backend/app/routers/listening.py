import logging
import time
from fastapi import APIRouter
from app.services import llm_service
from app.services.llm_service import parse_json, clean_display_text
from app.utils.prompts import (
    LISTENING_SYSTEM,
    LISTENING_EVALUATE,
    LISTENING_TOPICS,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/listening", tags=["listening"])


@router.get("/topics")
async def get_listening_topics():
    """Get available listening exercise topics."""
    logger.info("[Listening] GET topics")
    return {"topics": LISTENING_TOPICS}


@router.post("/generate")
async def generate_listening_exercise(
    topic: str | None = None,
    difficulty: str = "easy",
    model: str | None = None,
    thinking: bool = False,
):
    """Generate a listening comprehension exercise."""
    topic_text = topic or "daily life"
    logger.info("[Listening] Generating exercise: topic='%s' difficulty=%s model=%s", topic_text, difficulty, model)
    t0 = time.time()

    prompt = f"Generate a listening comprehension exercise about '{topic_text}' at {difficulty} difficulty level."

    raw = await llm_service.generate(
        prompt=prompt, system=LISTENING_SYSTEM, model=model, thinking=thinking, json_mode=True
    )
    data = parse_json(raw, {
        "topic": topic_text,
        "passage": "",
        "key_points": [],
        "difficulty": difficulty,
        "questions": [],
    })
    # Ensure passage is clean text, not raw JSON
    if not data.get("passage") or data["passage"] == raw:
        data["passage"] = clean_display_text(data.get("passage", "")) or topic_text
    data["passage"] = clean_display_text(data["passage"])

    elapsed = round((time.time() - t0) * 1000)
    passage_len = len(data.get("passage", ""))
    logger.info("[Listening] Exercise generated in %dms: passage=%d chars, %d key_points", elapsed, passage_len, len(data.get("key_points", [])))
    return data


@router.post("/evaluate")
async def evaluate_listening(
    passage: str,
    key_points: str,
    user_answer: str,
    model: str | None = None,
    thinking: bool = False,
):
    """Evaluate user's listening comprehension answer."""
    logger.info("[Listening] Evaluating answer: answer_len=%d", len(user_answer))
    t0 = time.time()

    prompt = LISTENING_EVALUATE.format(
        passage=passage,
        key_points=key_points,
        user_answer=user_answer,
    )
    raw = await llm_service.generate(prompt=prompt, model=model, thinking=thinking, json_mode=True)
    data = parse_json(raw, {
        "score": 0,
        "is_correct": False,
        "feedback": raw,
        "missed_points": [],
    })

    elapsed = round((time.time() - t0) * 1000)
    logger.info("[Listening] Evaluation done in %dms: score=%s", elapsed, data.get("score"))
    return data
