import os
import uuid
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from datetime import datetime
from typing import List, Optional
from app.core.database import get_db
from app.models.orientation import PatientProfile, DailyRoutine
from app.schemas.orientation import (
    OrientationResponse,
    RoutineUpdate,
    PatientProfileCreate,
    PatientProfileUpdate,
    PatientProfileResponse,
)

from typing import List, Optional

def calculate_age_from_dob(dob_str: Optional[str]) -> Optional[int]:
    if not dob_str:
        return None
    try:
        clean = dob_str.strip()[:10]
        dob = datetime.strptime(clean, "%Y-%m-%d").date()
        today = datetime.utcnow().date()
        age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        return age if age >= 0 else None
    except Exception:
        return None

router = APIRouter(prefix="/orientation", tags=["orientation"])

def get_time_of_day(hour: int) -> str:
    if 5 <= hour < 12:
        return "Morning"
    elif 12 <= hour < 17:
        return "Afternoon"
    elif 17 <= hour < 21:
        return "Evening"
    else:
        return "Night"

@router.get("/", response_model=OrientationResponse)
def get_orientation(db: Session = Depends(get_db)):
    profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
    if not profile:
        profile = db.query(PatientProfile).first()
        if profile:
            profile.is_active = True
            db.commit()
            db.refresh(profile)

    now = datetime.now()
    routines = db.query(DailyRoutine).filter(DailyRoutine.is_enabled == True).order_by(DailyRoutine.order).all()

    if not profile:
        return {
            "id": None,
            "patient_name": None,
            "preferred_name": None,
            "gender": None,
            "date_of_birth": None,
            "age": None,
            "avatar_url": None,
            "home_address": None,
            "room_details": None,
            "emergency_contact_name": None,
            "emergency_contact_phone": None,
            "emergency_contact_relation": None,
            "caregiver_note": None,
            "diagnosis_stage": None,
            "is_active": False,
            "enabled_features": None,
            "date_display": now.strftime("%A, %B %d, %Y"),
            "time_display": now.strftime("%I:%M %p"),
            "day_of_week": now.strftime("%A"),
            "time_of_day": get_time_of_day(now.hour),
            "routines": routines
        }

    return {
        "id": profile.id,
        "patient_name": profile.full_name,
        "preferred_name": profile.preferred_name,
        "gender": profile.gender,
        "date_of_birth": profile.date_of_birth,
        "age": profile.age,
        "avatar_url": profile.avatar_url,
        "home_address": profile.home_address,
        "room_details": profile.room_details,
        "emergency_contact_name": profile.emergency_contact_name,
        "emergency_contact_phone": profile.emergency_contact_phone,
        "emergency_contact_relation": profile.emergency_contact_relation,
        "caregiver_note": profile.caregiver_note,
        "diagnosis_stage": profile.diagnosis_stage,
        "is_active": profile.is_active,
        "enabled_features": profile.enabled_features,
        "date_display": now.strftime("%A, %B %d, %Y"),
        "time_display": now.strftime("%I:%M %p"),
        "day_of_week": now.strftime("%A"),
        "time_of_day": get_time_of_day(now.hour),
        "routines": routines
    }

@router.get("/profiles", response_model=List[PatientProfileResponse])
def get_profiles(db: Session = Depends(get_db)):
    return db.query(PatientProfile).order_by(PatientProfile.is_active.desc(), PatientProfile.id.asc()).all()

@router.post("/profiles", response_model=PatientProfileResponse)
def create_profile(profile_in: PatientProfileCreate, db: Session = Depends(get_db)):
    if profile_in.is_active:
        db.query(PatientProfile).update({PatientProfile.is_active: False})
        db.commit()

    computed_age = profile_in.age if profile_in.age is not None else calculate_age_from_dob(profile_in.date_of_birth)

    profile = PatientProfile(
        full_name=profile_in.full_name,
        preferred_name=profile_in.preferred_name,
        gender=profile_in.gender,
        date_of_birth=profile_in.date_of_birth,
        age=computed_age,
        home_address=profile_in.home_address,
        room_details=profile_in.room_details,
        emergency_contact_name=profile_in.emergency_contact_name,
        emergency_contact_phone=profile_in.emergency_contact_phone,
        emergency_contact_relation=profile_in.emergency_contact_relation,
        caregiver_note=profile_in.caregiver_note,
        avatar_url=profile_in.avatar_url,
        diagnosis_stage=profile_in.diagnosis_stage,
        is_active=profile_in.is_active if profile_in.is_active is not None else False,
        enabled_features=profile_in.enabled_features or '{"today":true,"memories":true,"people":true,"journey":true,"scanner":true,"companion":true,"games":true,"addMemory":true,"voice":true,"reassurance":true}'
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile

@router.get("/profiles/{profile_id}", response_model=PatientProfileResponse)
def get_profile(profile_id: int, db: Session = Depends(get_db)):
    profile = db.query(PatientProfile).filter(PatientProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile

@router.put("/profiles/{profile_id}", response_model=PatientProfileResponse)
def update_profile(profile_id: int, profile_in: PatientProfileUpdate, db: Session = Depends(get_db)):
    profile = db.query(PatientProfile).filter(PatientProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    if profile_in.is_active is True:
        db.query(PatientProfile).filter(PatientProfile.id != profile_id).update({PatientProfile.is_active: False})

    update_data = profile_in.model_dump(exclude_unset=True)

    # Auto-calculate age if date_of_birth changed and age not explicitly given
    if "date_of_birth" in update_data and ("age" not in update_data or update_data["age"] is None):
        update_data["age"] = calculate_age_from_dob(update_data["date_of_birth"])

    for field, value in update_data.items():
        setattr(profile, field, value)

    db.commit()
    db.refresh(profile)
    return profile

@router.post("/profiles/{profile_id}/activate", response_model=PatientProfileResponse)
def activate_profile(profile_id: int, db: Session = Depends(get_db)):
    profile = db.query(PatientProfile).filter(PatientProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    db.query(PatientProfile).update({PatientProfile.is_active: False})
    profile.is_active = True
    db.commit()
    db.refresh(profile)
    return profile

@router.delete("/profiles/{profile_id}")
def delete_profile(profile_id: int, db: Session = Depends(get_db)):
    count = db.query(PatientProfile).count()
    if count <= 1:
        raise HTTPException(status_code=400, detail="Cannot delete the only remaining profile")

    profile = db.query(PatientProfile).filter(PatientProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    was_active = profile.is_active
    db.delete(profile)
    db.commit()

    if was_active:
        first_profile = db.query(PatientProfile).first()
        if first_profile:
            first_profile.is_active = True
            db.commit()

    return {"message": "Profile deleted successfully"}

@router.post("/routines/{routine_id}/toggle")
def toggle_routine(routine_id: int, db: Session = Depends(get_db)):
    routine = db.query(DailyRoutine).filter(DailyRoutine.id == routine_id).first()
    if not routine:
        raise HTTPException(status_code=404, detail="Routine not found")
    routine.completed = not routine.completed
    db.commit()
    return {"id": routine.id, "completed": routine.completed}


UPLOAD_AVATARS_DIR = Path(__file__).resolve().parents[4] / "ai_tests" / "uploads"
UPLOAD_AVATARS_DIR.mkdir(parents=True, exist_ok=True)

@router.post("/upload-avatar")
async def upload_avatar(file: UploadFile = File(...)):
    """
    Upload a patient profile avatar/photo from device gallery.
    Saves image to static media storage and returns the image URL.
    """
    suffix = Path(file.filename or "avatar.jpg").suffix.lower() or ".jpg"
    allowed = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"}
    if suffix not in allowed:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported image type: {suffix}. Allowed: {', '.join(sorted(allowed))}",
        )

    safe_filename = f"avatar_{uuid.uuid4().hex[:10]}{suffix}"
    dest_path = UPLOAD_AVATARS_DIR / safe_filename

    content = await file.read()
    with open(dest_path, "wb") as f:
        f.write(content)

    return {
        "image_url": f"/static/uploads/{safe_filename}",
        "filename": safe_filename,
    }

