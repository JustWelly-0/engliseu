import logging
from fastapi import APIRouter
from app.services import llm_service
from app.services.llm_service import parse_json, clean_json
from app.utils.prompts import (
    INTERMEDIATE_SYSTEM,
    ADVANCED_SYSTEM,
    TOPIC_SUGGESTIONS_INTERMEDIATE,
    TOPIC_SUGGESTIONS_ADVANCED,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/conversation", tags=["conversation"])


@router.get("/topics/{level}")
async def get_topics(level: str):
    """Get topic suggestions for intermediate or advanced level."""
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
    """Generate a conversation script for the given topic and level."""
    system = ADVANCED_SYSTEM if level == "advanced" else INTERMEDIATE_SYSTEM
    topic_text = custom_topic or topic

    prompt = f"Create a 4-turn conversation script about: {topic_text}. Keep it short and natural."

    raw = await llm_service.generate(prompt=prompt, system=system, model=model, thinking=thinking, json_mode=True)
    data = parse_json(raw, {"topic": topic_text, "turns": []})
    return data


@router.post("/respond")
async def generate_response(
    level: str,
    conversation_history: str,
    user_message: str,
    model: str | None = None,
    thinking: bool = False,
):
    """Generate Edge's next response in an ongoing conversation."""
    system = ADVANCED_SYSTEM if level == "advanced" else INTERMEDIATE_SYSTEM

    prompt = f"""Conversation so far:
{conversation_history}

User just said: {user_message}

Generate Edge's natural response. Include IPA for any words the user should learn.
Respond in JSON: {{"role": "agent", "text": "response", "words": [{{"word": "example", "ipa": "ɪɡˈzæmpəl"}}]}}"""

    raw = await llm_service.generate(prompt=prompt, system=system, model=model, thinking=thinking, json_mode=True)
    data = parse_json(raw, {"role": "agent", "text": raw, "words": []})
    # Guard against model returning valid JSON but with an empty text field
    if not data.get("text"):
        data["text"] = clean_json(raw) or raw
    return data
