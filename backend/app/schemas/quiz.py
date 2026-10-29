from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

class QuizCategoryAvailability(BaseModel):
    category: str
    label: str
    description: str
    is_eligible: bool
    available_count: int
    content_count: int = 0
    supported_formats: List[str]

class QuizAvailabilityResponse(BaseModel):
    total_eligible_questions: int
    categories: List[QuizCategoryAvailability]
    has_enough_content: bool
    empty_reason: Optional[str] = None
    patient_name: Optional[str] = None

class QuizSessionCreate(BaseModel):
    category: str = Field(default="all", description="all, people, memories, places")
    difficulty: str = Field(default="gentle", description="gentle, standard, challenge")
    requested_length: int = Field(default=5, ge=1, le=20)
    patient_id: Optional[int] = None

class QuizQuestionClient(BaseModel):
    id: int
    question_index: int
    category: str
    question_format: str
    prompt_text: str
    media_url: Optional[str] = None
    media_caption: Optional[str] = None
    options: Optional[List[Any]] = None
    unlocked_hints: List[str] = []
    hints_available: int = 0
    hints_used: int = 0
    status: str = "unanswered"
    user_response: Optional[str] = None
    is_correct: Optional[bool] = None
    is_uncertain: bool = False
    revealed_answer: bool = False
    explanation: Optional[str] = None
    correct_answer: Optional[str] = None

class QuizSessionStateResponse(BaseModel):
    session_id: int
    patient_id: Optional[int] = None
    category: str
    difficulty: str
    total_questions: int
    current_question_index: int
    status: str
    current_question: Optional[QuizQuestionClient] = None
    is_completed: bool = False
    answered_count: int = 0
    correct_count: int = 0
    summary: Optional[Dict[str, Any]] = None

class QuizAnswerSubmit(BaseModel):
    answer: str

class QuizAnswerResponse(BaseModel):
    question_id: int
    user_response: str
    is_correct: Optional[bool]
    is_uncertain: bool
    correct_answer: str
    explanation: str
    feedback_message: str
    session_completed: bool
    next_question_index: Optional[int] = None

class QuizHintResponse(BaseModel):
    question_id: int
    hint_level: int
    hint_text: str
    total_hints_unlocked: int
    hints_remaining: int

class QuizRevealResponse(BaseModel):
    question_id: int
    correct_answer: str
    explanation: str
    feedback_message: str
    session_completed: bool

class QuizSkipResponse(BaseModel):
    question_id: int
    status: str
    feedback_message: str
    session_completed: bool
    next_question_index: Optional[int] = None

class QuizSessionSummaryResponse(BaseModel):
    session_id: int
    category: str
    difficulty: str
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    total_questions: int
    answered_count: int
    correct_count: int
    skipped_count: int
    revealed_count: int
    hints_used_count: int
    uncertain_count: int
    summary_headline: str
    summary_message: str
    disclaimer: str
