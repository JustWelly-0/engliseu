import io
import logging
from faster_whisper import WhisperModel
from app.config import settings

logger = logging.getLogger(__name__)

_model: WhisperModel | None = None


def get_model() -> WhisperModel:
    global _model
    if _model is None:
        logger.info(
            "Loading faster-whisper model: %s (device=%s, compute=%s)",
            settings.WHISPER_MODEL_SIZE,
            settings.WHISPER_DEVICE,
            settings.WHISPER_COMPUTE_TYPE,
        )
        _model = WhisperModel(
            settings.WHISPER_MODEL_SIZE,
            device=settings.WHISPER_DEVICE,
            compute_type=settings.WHISPER_COMPUTE_TYPE,
        )
    return _model


def transcribe(audio_bytes: bytes) -> dict:
    """
    Transcribe audio bytes and return text + word-level info.
    Accepts WAV or raw audio bytes.
    """
    model = get_model()
    audio_file = io.BytesIO(audio_bytes)

    segments, info = model.transcribe(
        audio_file,
        language="en",
        word_timestamps=True,
        vad_filter=True,
    )

    words = []
    full_text_parts = []

    for segment in segments:
        full_text_parts.append(segment.text)
        if segment.words:
            for w in segment.words:
                words.append(
                    {
                        "word": w.word.strip(),
                        "start": round(w.start, 2),
                        "end": round(w.end, 2),
                        "probability": round(w.probability, 3),
                    }
                )

    return {
        "text": " ".join(full_text_parts).strip(),
        "words": words,
        "language": info.language,
        "duration": round(info.duration, 2),
    }
