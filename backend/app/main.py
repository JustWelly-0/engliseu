import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path

from app.routers import beginner, conversation, listening, audio
from app.services import llm_service

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown events."""
    logger.info("Starting Ebgliseu backend...")
    ollama_ok = await llm_service.check_ollama()
    if ollama_ok:
        logger.info("Ollama is running and reachable.")
    else:
        logger.warning("Ollama is not reachable! Make sure it's running.")
    yield
    logger.info("Shutting down Ebgliseu backend...")


app = FastAPI(
    title="Ebgliseu",
    description="English Speaking Practice Platform",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS for local dev (Vite runs on :5173)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API routers
app.include_router(beginner.router)
app.include_router(conversation.router)
app.include_router(listening.router)
app.include_router(audio.router)


@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    ollama_ok = await llm_service.check_ollama()
    return {
        "status": "ok",
        "ollama": "connected" if ollama_ok else "disconnected",
    }


# Serve frontend build in production
frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="frontend")
