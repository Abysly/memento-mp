from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey, Index
from datetime import datetime
from app.core.database import Base

class QuizSession(Base):
    """
    A gentle, cognitive engagement quiz session for a patient.
    Tracks session configuration, progress, and supportive summary stats.
    """
    __tablename__ = "quiz_sessions"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patient_profile.id"), nullable=True, index=True)
    category = Column(String(50), default="all")            # "all", "people", "memories", "places"
    difficulty = Column(String(50), default="gentle")        # "gentle", "standard", "challenge"
    requested_length = Column(Integer, default=5)
    total_questions = Column(Integer, default=0)
    current_question_index = Column(Integer, default=0)      # 0-indexed position
    status = Column(String(30), default="in_progress")       # "in_progress", "completed", "abandoned"
    score_summary = Column(Text, nullable=True)             # JSON summary string
    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)


class QuizQuestion(Base):
    """
    An individual question within a quiz session.
    All distractors, hints, and answers are strictly grounded in verified database records.
    The correct answer and full explanation remain private on the backend until answered or revealed.
    """
    __tablename__ = "quiz_questions"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("quiz_sessions.id"), nullable=False, index=True)
    question_index = Column(Integer, nullable=False)         # 0-indexed position within session
    category = Column(String(50), nullable=False)            # "people", "memories", "places"
    question_format = Column(String(50), nullable=False)     # "multiple_choice", "yes_no", "open_recall", "photo_matching"
    prompt_text = Column(Text, nullable=False)
    media_url = Column(Text, nullable=True)
    media_caption = Column(String(255), nullable=True)
    options_json = Column(Text, nullable=True)              # JSON array of randomized options
    correct_answer = Column(String(255), nullable=False)     # Server-authoritative correct answer
    correct_source_type = Column(String(50), nullable=False) # "person", "memory", "location"
    correct_source_id = Column(Integer, nullable=False)      # Primary key of the source record
    distractor_source_ids_json = Column(Text, nullable=True) # JSON list of primary keys used as distractors
    hints_json = Column(Text, nullable=False, default="[]") # JSON list of progressive hint strings
    current_hint_level = Column(Integer, default=0)          # Number of hints unlocked
    explanation = Column(Text, nullable=True)               # Grounded therapeutic explanation
    status = Column(String(30), default="unanswered")        # "unanswered", "answered", "skipped", "revealed"
    user_response = Column(Text, nullable=True)
    is_correct = Column(Boolean, nullable=True)              # True=correct, False=incorrect, None=uncertain/skipped/revealed
    is_uncertain = Column(Boolean, default=False)            # True if patient clicked "I'm not sure"
    hints_used = Column(Integer, default=0)
    revealed_answer = Column(Boolean, default=False)
    answered_at = Column(DateTime, nullable=True)

    __table_args__ = (
        Index("idx_quiz_question_session_seq", "session_id", "question_index"),
    )
