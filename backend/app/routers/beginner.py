import logging
from fastapi import APIRouter
from app.services import llm_service
from app.services.llm_service import parse_json
from app.utils.prompts import BEGINNER_SYSTEM, BEGINNER_CORRECTION

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/beginner", tags=["beginner"])


@router.post("/generate-exercise")
async def generate_exercise(model: str | None = None, thinking: bool = False):
    """Generate a new beginner exercise (sentence + IPA words)."""
    raw = await llm_service.generate(
        prompt="Generate a new simple sentence for a beginner English learner to practice pronunciation. Use everyday words.",
        system=BEGINNER_SYSTEM,
        model=model,
        thinking=thinking,
        json_mode=True,
    )
    data = parse_json(raw, {"sentence": raw, "words": [], "encouragement": ""})
    return data


@router.post("/correct")
async def correct_pronunciation(expected: str, actual: str, model: str | None = None, thinking: bool = False):
    """Get pronunciation correction feedback."""
    prompt = BEGINNER_CORRECTION.format(expected=expected, actual=actual)
    correction = await llm_service.generate(prompt=prompt, model=model, thinking=thinking)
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
    correction = None

    if not is_correct:
        prompt = BEGINNER_CORRECTION.format(expected=expected_word, actual=actual_word)
        correction = await llm_service.generate(prompt=prompt, model=model, thinking=thinking)

    return {
        "is_correct": is_correct,
        "expected": expected_word,
        "actual": actual_word,
        "correction": correction,
        "word_index": word_index,
    }
