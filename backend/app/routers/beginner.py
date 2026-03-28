import logging
import random
import time
from fastapi import APIRouter
from app.services import llm_service
from app.services.llm_service import parse_json
from app.utils.prompts import BEGINNER_SYSTEM, BEGINNER_CORRECTION

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/beginner", tags=["beginner"])


@router.post("/generate-exercise")
async def generate_exercise(model: str | None = None, thinking: bool = False):
    """Generate a beginner exercise -- a short story with 3-7 sentences and IPA words."""
    sentence_count = random.randint(3, 7)
    logger.info("[Beginner] Generating story exercise: model=%s thinking=%s sentences=%d", model, thinking, sentence_count)
    t0 = time.time()
    system = BEGINNER_SYSTEM.format(sentence_count=sentence_count)
    raw = await llm_service.generate(
        prompt=f"Generate a short {sentence_count}-sentence story for a beginner English learner to practice pronunciation. Use simple everyday words. The sentences should connect to form a coherent mini-story.",
        system=system,
        model=model,
        thinking=thinking,
        json_mode=True,
    )
    data = parse_json(raw, {"story_title": "Practice", "sentences": []})
    # Backward compat: if old single-sentence format, wrap into story
    if "sentence" in data and "sentences" not in data:
        data = {
            "story_title": "Practice",
            "sentences": [{"sentence": data["sentence"], "words": data.get("words", [])}],
        }
    # Ensure we have at least one sentence
    if not data.get("sentences"):
        data["sentences"] = [{"sentence": raw.strip()[:100], "words": []}]
    elapsed = round((time.time() - t0) * 1000)
    sent_count = len(data.get("sentences", []))
    logger.info("[Beginner] Story generated in %dms: '%s' (%d sentences)", elapsed, data.get("story_title", "")[:40], sent_count)
    return data


@router.post("/correct")
async def correct_pronunciation(expected: str, actual: str, model: str | None = None, thinking: bool = False):
    """Get pronunciation correction feedback."""
    logger.info("[Beginner] Correction request: expected='%s' actual='%s'", expected, actual)
    t0 = time.time()
    prompt = BEGINNER_CORRECTION.format(expected=expected, actual=actual)
    correction = await llm_service.generate(prompt=prompt, model=model, thinking=thinking)
    elapsed = round((time.time() - t0) * 1000)
    logger.info("[Beginner] Correction generated in %dms", elapsed)
    return {"correction": correction, "expected": expected, "actual": actual}


@router.post("/next-word")
async def next_word_feedback(
    sentence: str,
    word_index: int,
    expected_word: str,
    actual_word: str,
    model: str | None = None,
    thinking: bool = False,
):
    """Check a single word and provide feedback."""
    expected_clean = expected_word.lower().strip(".,!?;:'\"")
    actual_clean = actual_word.lower().strip(".,!?;:'\"")

    is_correct = expected_clean == actual_clean
    logger.info("[Beginner] Word check: expected='%s' actual='%s' correct=%s", expected_word, actual_word, is_correct)
    correction = None

    if not is_correct:
        t0 = time.time()
        prompt = BEGINNER_CORRECTION.format(expected=expected_word, actual=actual_word)
        correction = await llm_service.generate(prompt=prompt, model=model, thinking=thinking)
        elapsed = round((time.time() - t0) * 1000)
        logger.info("[Beginner] Word correction generated in %dms", elapsed)

    return {
        "is_correct": is_correct,
        "expected": expected_word,
        "actual": actual_word,
        "correction": correction,
        "word_index": word_index,
    }
