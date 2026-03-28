import logging
import time
from fastapi import APIRouter, UploadFile, File
from fastapi.responses import FileResponse
from app.services import stt_service, tts_service
from app.services.llm_service import clean_display_text
from app.utils.pronunciation import compare_transcription, calculate_accuracy

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/audio", tags=["audio"])


@router.post("/transcribe")
async def transcribe_audio(file: UploadFile = File(...)):
    """Transcribe uploaded audio using faster-whisper."""
    audio_bytes = await file.read()
    logger.info("[Audio] Transcribing: %d bytes", len(audio_bytes))
    t0 = time.time()
    result = stt_service.transcribe(audio_bytes)
    elapsed = round((time.time() - t0) * 1000)
    logger.info("[Audio] Transcription done in %dms: '%s'", elapsed, result.get("text", "")[:80])
    return result


@router.post("/synthesize")
async def synthesize_speech(text: str, voice: str | None = None, rate: str | None = None):
    """Generate TTS audio and return the file."""
    text = clean_display_text(text)
    logger.info("[Audio] Synthesizing TTS: %d chars, voice=%s rate=%s", len(text), voice, rate)
    t0 = time.time()
    audio_path = await tts_service.synthesize(text, voice=voice, rate=rate)
    elapsed = round((time.time() - t0) * 1000)
    logger.info("[Audio] TTS done in %dms -> %s", elapsed, audio_path)
    return FileResponse(
        str(audio_path),
        media_type="audio/mpeg",
        filename="speech.mp3",
    )


@router.post("/synthesize-slow")
async def synthesize_slow(text: str, voice: str | None = None):
    """Generate slow TTS audio for practice."""
    text = clean_display_text(text)
    logger.info("[Audio] Synthesizing slow TTS: %d chars, voice=%s", len(text), voice)
    t0 = time.time()
    audio_path = await tts_service.synthesize_slow(text, voice=voice)
    elapsed = round((time.time() - t0) * 1000)
    logger.info("[Audio] Slow TTS done in %dms", elapsed)
    return FileResponse(
        str(audio_path),
        media_type="audio/mpeg",
        filename="speech_slow.mp3",
    )


@router.get("/voices")
async def get_voices():
    """Get available TTS voices."""
    logger.info("[Audio] GET voices")
    return {"voices": tts_service.get_available_voices()}


@router.post("/compare")
async def compare_audio(
    expected: str,
    file: UploadFile = File(...),
):
    """Transcribe audio and compare against expected text."""
    audio_bytes = await file.read()
    logger.info("[Audio] Compare: expected='%s' audio=%d bytes", expected[:50], len(audio_bytes))
    t0 = time.time()
    stt_result = stt_service.transcribe(audio_bytes)
    comparison = compare_transcription(expected, stt_result["text"])
    accuracy = calculate_accuracy(comparison)
    elapsed = round((time.time() - t0) * 1000)
    logger.info("[Audio] Compare done in %dms: actual='%s' accuracy=%s%%", elapsed, stt_result["text"][:50], accuracy)

    return {
        "expected": expected,
        "actual": stt_result["text"],
        "comparison": comparison,
        "accuracy": accuracy,
        "duration": stt_result.get("duration", 0),
    }
