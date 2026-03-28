import logging
import time
from fastapi import APIRouter
from app.services import llm_service
from app.services.llm_service import parse_json, clean_json, clean_display_text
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

    # Clean IPA artifacts from turn text fields
    for turn in data.get("turns", []):
        if "text" in turn:
            if isinstance(turn["text"], dict):
                turn["text"] = turn["text"].get("text", str(turn["text"]))
            turn["text"] = clean_display_text(str(turn["text"]))
        if isinstance(turn.get("words"), list):
            turn["words"] = [w for w in turn["words"] if isinstance(w, dict) and w.get("word")]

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

    if conversation_history.strip():
        context = f"Conversation so far:\n{conversation_history}\n\nUser just said: {user_message}"
    else:
        context = f"The user wants to start a conversation. They said: {user_message}"

    prompt = f"""{context}

Generate Edge's natural conversational response (1-3 sentences).
Include IPA for 1-3 key vocabulary words the user should learn.
The "text" field must be plain English only — no IPA, phonetic symbols, or emojis in the text.
Respond in JSON: {{"text": "your response here", "words": [{{"word": "example", "ipa": "ɪɡˈzæmpəl"}}]}}"""

    raw = await llm_service.generate(prompt=prompt, system=system, model=model, thinking=thinking, json_mode=True)
    data = parse_json(raw, {"role": "agent", "text": "", "words": []})
    # Extract text robustly
    if not data.get("text"):
        # Try to extract from raw JSON
        try:
            import json
            parsed = json.loads(clean_json(raw))
            data["text"] = parsed.get("text", "") or parsed.get("response", "") or raw
        except Exception:
            data["text"] = raw
    # Ensure text is a string, not a nested object
    if isinstance(data.get("text"), dict):
        data["text"] = data["text"].get("text", str(data["text"]))
    # Clean IPA artifacts, emojis, and leaked JSON from text
    data["text"] = clean_display_text(str(data["text"]))
    # Also clean each turn text in the words array if present
    if isinstance(data.get("words"), list):
        data["words"] = [w for w in data["words"] if isinstance(w, dict) and w.get("word")]
    if not data["text"]:
        data["text"] = "I'd love to talk about that! What would you like to discuss?"

    elapsed = round((time.time() - t0) * 1000)
    logger.info("[Conversation] Response generated in %dms: '%s'", elapsed, data["text"][:80])
    return data
