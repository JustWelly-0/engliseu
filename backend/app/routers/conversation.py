import logging
import time
from fastapi import APIRouter
from app.services import llm_service
from app.services.llm_service import parse_json, clean_json
from app.utils.prompts import (
    INTERMEDIATE_SYSTEM,
    ADVANCED_SYSTEM,
    SCRIPT_GENERATION_SYSTEM,
    TOPIC_SUGGESTIONS_INTERMEDIATE,
    TOPIC_SUGGESTIONS_ADVANCED,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/conversation", tags=["conversation"])


@router.get("/topics/{level}")
async def get_topics(level: str):
    """Get topic suggestions for intermediate or advanced level."""
    logger.info("[Conversation] GET topics for level=%s", level)
    if level == "advanced":
        return {"topics": TOPIC_SUGGESTIONS_ADVANCED}
    return {"topics": TOPIC_SUGGESTIONS_INTERMEDIATE}


@router.post("/generate-script")
async def generate_script(
    level: str,
    topic: str,
    custom_topic: str | None = None,
    model: str | None = None,
    thinking: bool = False,
):
    """Generate a conversation script for the given topic and level (one-shot mode)."""
    topic_text = custom_topic or topic
    logger.info("[Conversation] Generating script: level=%s topic='%s' model=%s thinking=%s", level, topic_text, model, thinking)
    t0 = time.time()

    system = SCRIPT_GENERATION_SYSTEM.format(
        turn_count=4,
        topic=topic_text,
        level="advanced" if level == "advanced" else "intermediate",
    )
    prompt = f"Generate a 4-turn conversation script about: {topic_text}"

    raw = await llm_service.generate(prompt=prompt, system=system, model=model, thinking=thinking, json_mode=True)
    data = parse_json(raw, {"topic": topic_text, "turns": []})

    elapsed = round((time.time() - t0) * 1000)
    turn_count = len(data.get("turns", []))
    logger.info("[Conversation] Script generated: %d turns in %dms", turn_count, elapsed)
    if turn_count == 0:
        logger.warning("[Conversation] Script has 0 turns! Raw response (first 300 chars): %s", raw[:300])
    return data


@router.post("/respond")
async def generate_response(
    level: str,
    conversation_history: str,
    user_message: str,
    model: str | None = None,
    thinking: bool = False,
):
    """Generate Edge's next response in an ongoing conversation (real-time mode)."""
    system = ADVANCED_SYSTEM if level == "advanced" else INTERMEDIATE_SYSTEM
    logger.info("[Conversation] Real-time respond: level=%s user_msg='%s' model=%s", level, user_message[:80], model)
    t0 = time.time()

    prompt = f"""Conversation so far:
{conversation_history}

User just said: {user_message}

Generate Edge's natural response. Include IPA for any words the user should learn.
Respond in JSON: {{"role": "agent", "text": "response", "words": [{{"word": "example", "ipa": "ɪɡˈzæmpəl"}}]}}"""

    raw = await llm_service.generate(prompt=prompt, system=system, model=model, thinking=thinking, json_mode=True)
    data = parse_json(raw, {"role": "agent", "text": raw, "words": []})
    if not data.get("text"):
        data["text"] = clean_json(raw) or raw

    elapsed = round((time.time() - t0) * 1000)
    logger.info("[Conversation] Response generated in %dms: '%s'", elapsed, data["text"][:80])
    return data
