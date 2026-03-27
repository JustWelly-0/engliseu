import os
from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    # Ollama
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL_SMALL: str = "qwen3.5:0.8b"
    OLLAMA_MODEL_LARGE: str = "qwen3.5:2b"
    OLLAMA_DEFAULT_MODEL: str = "qwen3.5:0.8b"

    # faster-whisper
    WHISPER_MODEL_SIZE: str = "base.en"
    WHISPER_DEVICE: str = "cpu"
    WHISPER_COMPUTE_TYPE: str = "int8"

    # edge-tts
    TTS_VOICE_FRIENDLY: str = "en-US-AriaNeural"
    TTS_VOICE_FORMAL: str = "en-US-GuyNeural"
    TTS_DEFAULT_VOICE: str = "en-US-AriaNeural"
    TTS_RATE: str = "+0%"

    # Paths
    BASE_DIR: str = str(Path(__file__).resolve().parent.parent)
    AUDIO_CACHE_DIR: str = str(Path(__file__).resolve().parent.parent / "audio_cache")

    class Config:
        env_file = ".env"


settings = Settings()
os.makedirs(settings.AUDIO_CACHE_DIR, exist_ok=True)
