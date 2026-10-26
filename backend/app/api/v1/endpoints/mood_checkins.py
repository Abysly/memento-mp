from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.mood_checkin import MoodCheckIn
from app.models.orientation import PatientProfile
from app.schemas.mood_checkin import MoodCheckInCreate, MoodCheckInResponse

router = APIRouter(prefix="/mood-checkins", tags=["mood check-ins"])


def parse_date(value: Optional[str], field_name: str) -> Optional[date]:
    if value is None:
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"{field_name} must use YYYY-MM-DD format")


@router.get("", response_model=list[MoodCheckInResponse])
def get_mood_checkins(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
    if not profile:
        return []

    start = parse_date(start_date, "start_date")
    end = parse_date(end_date, "end_date")
    if start and end and start > end:
        raise HTTPException(status_code=400, detail="start_date must be on or before end_date")

    query = db.query(MoodCheckIn).filter(MoodCheckIn.patient_id == profile.id)
    if start:
        query = query.filter(MoodCheckIn.date_str >= start.isoformat())
    if end:
        query = query.filter(MoodCheckIn.date_str <= end.isoformat())
    return query.order_by(MoodCheckIn.date_str.desc()).all()


@router.post("", response_model=MoodCheckInResponse, status_code=201)
def create_mood_checkin(checkin_in: MoodCheckInCreate, db: Session = Depends(get_db)):
    profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
    if not profile:
        raise HTTPException(status_code=404, detail="No active patient profile")

    try:
        checkin_date = date.fromisoformat(checkin_in.date_str)
    except ValueError:
        raise HTTPException(status_code=400, detail="date_str must be a valid date")

    existing = (
        db.query(MoodCheckIn)
        .filter(MoodCheckIn.patient_id == profile.id, MoodCheckIn.date_str == checkin_date.isoformat())
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="A mood check-in has already been saved for this date")

    checkin = MoodCheckIn(
        patient_id=profile.id,
        date_str=checkin_date.isoformat(),
        mood=checkin_in.mood,
        note=checkin_in.note.strip() or None if checkin_in.note else None,
    )
    db.add(checkin)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A mood check-in has already been saved for this date")
    db.refresh(checkin)
    return checkin
