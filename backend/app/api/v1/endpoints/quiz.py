from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional

from app.core.database import get_db
from app.schemas.quiz import (
    QuizAvailabilityResponse,
    QuizSessionCreate,
    QuizSessionStateResponse,
    QuizAnswerSubmit,
    QuizAnswerResponse,
    QuizHintResponse,
    QuizRevealResponse,
    QuizSkipResponse,
    QuizSessionSummaryResponse,
)
from app.services.quiz_service import (
    QuizEligibilityService,
    QuizSessionService,
)

router = APIRouter(prefix="/quiz", tags=["quiz"])

@router.get("/availability", response_model=QuizAvailabilityResponse)
def get_quiz_availability(
    patient_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    """
    Returns available categories, question counts, and supported formats
    derived strictly from patient records.
    """
    return QuizEligibilityService.check_eligibility(db, patient_id)


@router.post("/sessions", response_model=QuizSessionStateResponse)
def create_quiz_session(
    payload: QuizSessionCreate,
    db: Session = Depends(get_db),
):
    """
    Initializes a new gentle memory quiz session with questions bounded by verified records.
    """
    try:
        session = QuizSessionService.create_session(db, payload)
        return QuizSessionService.get_session_state(db, session.id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create quiz session: {e}")


@router.get("/sessions/{session_id}", response_model=QuizSessionStateResponse)
def get_quiz_session(
    session_id: int,
    db: Session = Depends(get_db),
):
    """
    Returns the current state of a quiz session and the active question.
    Secret answer keys are withheld until answered or revealed.
    """
    try:
        return QuizSessionService.get_session_state(db, session_id)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/sessions/{session_id}/answer", response_model=QuizAnswerResponse)
def submit_quiz_answer(
    session_id: int,
    payload: QuizAnswerSubmit,
    db: Session = Depends(get_db),
):
    """
    Submits a patient response. Returns gentle feedback and revealed explanation.
    """
    try:
        return QuizSessionService.submit_answer(db, session_id, payload.answer)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/sessions/{session_id}/hint", response_model=QuizHintResponse)
def request_quiz_hint(
    session_id: int,
    db: Session = Depends(get_db),
):
    """
    Unlocks the next progressive hint grounded in verified memory context.
    """
    try:
        return QuizSessionService.unlock_hint(db, session_id)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/sessions/{session_id}/reveal", response_model=QuizRevealResponse)
def reveal_quiz_answer(
    session_id: int,
    db: Session = Depends(get_db),
):
    """
    Gently reveals the verified answer and reassurance without penalty.
    """
    try:
        return QuizSessionService.reveal_answer(db, session_id)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/sessions/{session_id}/skip", response_model=QuizSkipResponse)
def skip_quiz_question(
    session_id: int,
    db: Session = Depends(get_db),
):
    """
    Skips the current question gently without marking it as a failure.
    """
    try:
        return QuizSessionService.skip_question(db, session_id)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/sessions/{session_id}/next", response_model=QuizSessionStateResponse)
def advance_to_next_question(
    session_id: int,
    db: Session = Depends(get_db),
):
    """
    Advances to the next question in the session or completes the session.
    """
    try:
        return QuizSessionService.next_question(db, session_id)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/history", response_model=List[QuizSessionSummaryResponse])
def get_quiz_history(
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
):
    """
    Returns previous completed quiz session summaries.
    """
    return QuizSessionService.get_history(db, limit)
