from pydantic import BaseModel
from typing import Optional


class Level(BaseModel):
    id: str  # beginner, intermediate, advanced, listening
    name: str
    description: str


class TopicOption(BaseModel):
    id: str
    title: str
    description: str
    difficulty: str  # easy, medium, hard


class STTResult(BaseModel):
    text: str
    words: list[dict]  # [{word, start, end, probability}]


class TTSRequest(BaseModel):
    text: str
    voice: Optional[str] = None
    rate: Optional[str] = None


class LLMRequest(BaseModel):
    prompt: str
    model: Optional[str] = None
    system: Optional[str] = None


class LLMResponse(BaseModel):
    text: str
    model: str


class PronunciationWord(BaseModel):
    word: str
    ipa: str
    is_correct: Optional[bool] = None


class ConversationTurn(BaseModel):
    role: str  # user, agent
    text: str
    pronunciation: Optional[list[PronunciationWord]] = None


class BeginnerExercise(BaseModel):
    sentence: str
    words: list[PronunciationWord]
    current_word_index: int = 0
    all_correct: bool = False


class ListeningExercise(BaseModel):
    passage: str
    topic: str
    difficulty: str
    expected_context: str  # what the user should understand


class ListeningAnswer(BaseModel):
    user_answer: str
    exercise_id: Optional[str] = None


class ListeningResult(BaseModel):
    is_correct: bool
    score: float  # 0-100
    feedback: str
    original_passage: str
    key_points: list[str]


class UserSettings(BaseModel):
    model: Optional[str] = None  # qwen3:0.6b or qwen3:1.7b
    voice: Optional[str] = None
    theme: Optional[str] = None  # light or dark
