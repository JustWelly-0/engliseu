import uuid
import edge_tts
from pathlib import Path
from app.config import settings


async def synthesize(
    text: str,
    voice: str | None = None,
    rate: str | None = None,
) -> Path:
    """
    Generate TTS audio file using edge-tts.
    Returns the path to the generated MP3 file.
    """
    voice = voice or settings.TTS_DEFAULT_VOICE
    rate = rate or settings.TTS_RATE

    filename = f"{uuid.uuid4().hex}.mp3"
    output_path = Path(settings.AUDIO_CACHE_DIR) / filename

    communicate = edge_tts.Communicate(text, voice, rate=rate)
    await communicate.save(str(output_path))

    return output_path


async def synthesize_slow(
    text: str,
    voice: str | None = None,
) -> Path:
    """Generate TTS at -40% speed for slow playback."""
    return await synthesize(text, voice=voice, rate="-40%")


def get_available_voices() -> list[dict]:
    """Return curated list of English voices."""
    return [
        {"id": "en-US-AriaNeural", "name": "Aria (Friendly)", "gender": "Female"},
        {"id": "en-US-GuyNeural", "name": "Guy (Formal)", "gender": "Male"},
        {"id": "en-US-JennyNeural", "name": "Jenny (Casual)", "gender": "Female"},
        {"id": "en-GB-SoniaNeural", "name": "Sonia (British)", "gender": "Female"},
        {"id": "en-AU-NatashaNeural", "name": "Natasha (Australian)", "gender": "Female"},
    ]
