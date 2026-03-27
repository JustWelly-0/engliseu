import logging
from fastapi import APIRouter, UploadFile, File
from fastapi.responses import FileResponse
from app.services import stt_service, tts_service
from app.utils.pronunciation import compare_transcription, calculate_accuracy

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/audio", tags=["audio"])


@router.post("/transcribe")
async def transcribe_audio(file: UploadFile = File(...)):
    """Transcribe uploaded audio using faster-whisper."""
    audio_bytes = await file.read()
    result = stt_service.transcribe(audio_bytes)
    return result


@router.post("/synthesize")
async def synthesize_speech(text: str, voice: str | None = None, rate: str | None = None):
    """Generate TTS audio and return the file."""
    audio_path = await tts_service.synthesize(text, voice=voice, rate=rate)
    return FileResponse(
        str(audio_path),
        media_type="audio/mpeg",
        filename="speech.mp3",
    )


@router.post("/synthesize-slow")
async def synthesize_slow(text: str, voice: str | None = None):
    """Generate slow TTS audio for practice."""
    audio_path = await tts_service.synthesize_slow(text, voice=voice)
    return FileResponse(
        str(audio_path),
        media_type="audio/mpeg",
        filename="speech_slow.mp3",
    )


@router.get("/voices")
async def get_voices():
    """Get available TTS voices."""
    return {"voices": tts_service.get_available_voices()}


@router.post("/compare")
async def compare_audio(
    expected: str,
    file: UploadFile = File(...),
):
    """Transcribe audio and compare against expected text."""
    audio_bytes = await file.read()
    stt_result = stt_service.transcribe(audio_bytes)
    comparison = compare_transcription(expected, stt_result["text"])
    accuracy = calculate_accuracy(comparison)

    return {
        "expected": expected,
        "actual": stt_result["text"],
        "comparison": comparison,
        "accuracy": accuracy,
        "duration": stt_result.get("duration", 0),
    }
