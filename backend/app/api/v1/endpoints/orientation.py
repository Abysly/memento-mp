import os
import uuid
import hashlib
import hmac
import secrets
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel
from app.core.database import get_db
from app.models.orientation import PatientProfile, DailyRoutine
from app.models.memory import Memory
from app.models.person import Person
from app.models.medication import Medication, MedicationLog
from app.models.calendar import CalendarEvent, RoutineException, ScheduleReminder
from app.models.location import Location, Geofence
from app.models.quiz import QuizSession, QuizQuestion
from app.models.mood_checkin import MoodCheckIn
from app.models.photo import PhotoUpload
from app.schemas.orientation import (
    OrientationResponse,
    RoutineUpdate,
    PatientProfileCreate,
    PatientProfileUpdate,
    PatientProfileResponse,
    CaregiverPinVerify,
    CaregiverPinSetup,
    CaregiverPinChange,
)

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

def _pin_hash(pin: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", pin.encode("utf-8"), bytes.fromhex(salt), 240_000).hex()

def _valid_pin(pin: str) -> bool:
    return len(pin) == 4 and pin.isdigit()

def _pin_matches(profile: PatientProfile, pin: str) -> bool:
    if not _valid_pin(pin):
        return False
    if not profile.caregiver_pin_salt or not profile.caregiver_pin_hash:
        return False
    return hmac.compare_digest(_pin_hash(pin, profile.caregiver_pin_salt), profile.caregiver_pin_hash)

def _active_profile_or_404(db: Session) -> PatientProfile:
    profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Patient profile not found")
    return profile

@router.post("/caregiver-pin/verify")
def verify_caregiver_pin(request: CaregiverPinVerify, db: Session = Depends(get_db)):
    profile = _active_profile_or_404(db)
    return {"valid": _pin_matches(profile, request.pin)}

@router.post("/caregiver-pin/setup")
def setup_caregiver_pin(request: CaregiverPinSetup, db: Session = Depends(get_db)):
    profile = _active_profile_or_404(db)
    if profile.caregiver_pin_hash:
        raise HTTPException(status_code=409, detail="Caregiver PIN is already configured")
    if not _valid_pin(request.new_pin):
        raise HTTPException(status_code=422, detail="PIN must contain exactly 4 digits")
    salt = secrets.token_bytes(16).hex()
    profile.caregiver_pin_salt = salt
    profile.caregiver_pin_hash = _pin_hash(request.new_pin, salt)
    db.commit()
    return {"success": True}

@router.post("/caregiver-pin/change")
def change_caregiver_pin(request: CaregiverPinChange, db: Session = Depends(get_db)):
    profile = _active_profile_or_404(db)
    if not _pin_matches(profile, request.current_pin):
        raise HTTPException(status_code=400, detail="Current PIN is incorrect")
    if not _valid_pin(request.new_pin):
        raise HTTPException(status_code=422, detail="New PIN must contain exactly 4 digits")
    salt = secrets.token_bytes(16).hex()
    profile.caregiver_pin_salt = salt
    profile.caregiver_pin_hash = _pin_hash(request.new_pin, salt)
    db.commit()
    return {"success": True}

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
            "caregiver_pin_configured": False,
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
        "caregiver_pin_configured": bool(profile.caregiver_pin_hash),
        "date_display": now.strftime("%A, %B %d, %Y"),
        "time_display": now.strftime("%I:%M %p"),
        "day_of_week": now.strftime("%A"),
        "time_of_day": get_time_of_day(now.hour),
        "routines": routines
    }

@router.get("/profiles", response_model=List[PatientProfileResponse])
def get_profiles(db: Session = Depends(get_db)):
    profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
    if not profile:
        profile = db.query(PatientProfile).first()
    return [profile] if profile else []

@router.post("/profiles", response_model=PatientProfileResponse)
def create_profile(profile_in: PatientProfileCreate, db: Session = Depends(get_db)):
    if not _valid_pin(profile_in.caregiver_pin):
        raise HTTPException(status_code=422, detail="Caregiver PIN must contain exactly 4 digits")

    # Clear any previous profiles to enforce single patient paradigm
    db.query(PhotoUpload).delete()
    db.query(PatientProfile).delete()
    db.commit()

    computed_age = profile_in.age if profile_in.age is not None else calculate_age_from_dob(profile_in.date_of_birth)
    preferred_name = profile_in.preferred_name or (profile_in.full_name.split()[0] if profile_in.full_name else "Friend")
    pin_salt = secrets.token_bytes(16).hex()

    profile = PatientProfile(
        id=1,
        full_name=profile_in.full_name,
        preferred_name=preferred_name,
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
        diagnosis_stage=profile_in.diagnosis_stage or "Cognitive Support",
        caregiver_pin_salt=pin_salt,
        caregiver_pin_hash=_pin_hash(profile_in.caregiver_pin, pin_salt),
        is_active=True,
        enabled_features=profile_in.enabled_features or '{"today":true,"memories":true,"people":true,"journey":true,"scanner":true,"companion":true,"games":true,"addMemory":true,"voice":true,"reassurance":true}'
    )
    db.add(profile)
    db.flush()

    if profile_in.date_of_birth:
        db.add(
            CalendarEvent(
                patient_id=profile.id,
                title=f"{preferred_name}'s Birthday",
                description=f"Celebrate {preferred_name}'s birthday.",
                event_date=profile_in.date_of_birth,
                is_all_day=True,
                is_annual=True,
                category="Family & Social",
                reminder_enabled=False,
                created_by="caregiver",
            )
        )

    # If no routines exist, add gentle starter routines
    if db.query(DailyRoutine).count() == 0:
        default_routines = [
            DailyRoutine(title="Morning Breakfast & Vitamin Care", time_str="09:00 AM", order=1, is_enabled=True, category="meal"),
            DailyRoutine(title="Afternoon Gentle Walk & Tea", time_str="02:30 PM", order=2, is_enabled=True, category="exercise"),
            DailyRoutine(title="Evening Family Memories & Relaxation", time_str="07:00 PM", order=3, is_enabled=True, category="social"),
        ]
        for r in default_routines:
            db.add(r)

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


from app.services.face_detector import assert_face_detected

UPLOAD_AVATARS_DIR = Path(__file__).resolve().parents[4] / "ai_tests" / "uploads"
UPLOAD_AVATARS_DIR.mkdir(parents=True, exist_ok=True)

@router.post("/upload-avatar")
async def upload_avatar(file: UploadFile = File(...)):
    """
    Upload a patient profile avatar/photo from device gallery.
    Saves image to static media storage and returns the image URL.
    Rejects the upload if no face is detected in the image.
    """
    suffix = Path(file.filename or "avatar.jpg").suffix.lower() or ".jpg"
    allowed = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"}
    if suffix not in allowed:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported image type: {suffix}. Allowed: {', '.join(sorted(allowed))}",
        )

    content = await file.read()

    # Reject if no human face is detected in the avatar
    assert_face_detected(
        content,
        error_message="No face detected in the photo. Please upload a clear photo showing the patient's face."
    )

    safe_filename = f"avatar_{uuid.uuid4().hex[:10]}{suffix}"
    dest_path = UPLOAD_AVATARS_DIR / safe_filename

    with open(dest_path, "wb") as f:
        f.write(content)

    return {
        "image_url": f"/static/uploads/{safe_filename}",
        "filename": safe_filename,
    }


class ResetDataRequest(BaseModel):
    confirm_text: Optional[str] = None
    confirm: Optional[str] = None


@router.post("/reset-patient-data")
def reset_patient_data(req: Optional[ResetDataRequest] = None, db: Session = Depends(get_db)):
    """
    Purge or clear records across patient tables:
    memories, people, medications, medication_logs, daily_routines,
    calendar_events, routine_exceptions, schedule_reminders,
    locations, geofences, quiz_sessions, mood check-ins, and uploaded static files.
    Re-initializes PatientProfile (id=1) with clean default fields.
    """
    confirm_val = (req.confirm_text or req.confirm) if req else None
    if not confirm_val or confirm_val.strip().upper() != "DELETE":
        raise HTTPException(status_code=400, detail="Confirmation phrase must be 'DELETE'")

    # 1. Purge all records across relational tables
    db.query(Memory).delete()
    db.query(Person).delete()
    db.query(MedicationLog).delete()
    db.query(Medication).delete()
    db.query(ScheduleReminder).delete()
    db.query(RoutineException).delete()
    db.query(CalendarEvent).delete()
    db.query(DailyRoutine).delete()
    db.query(Geofence).delete()
    db.query(Location).delete()
    db.query(QuizQuestion).delete()
    db.query(QuizSession).delete()
    db.query(MoodCheckIn).delete()
    db.query(PhotoUpload).delete()

    # 2. Completely delete all patient profiles (No Eleanor Vance or placeholder profile)
    db.query(PatientProfile).delete()
    db.commit()

    # 3. Safely clean uploaded static files
    try:
        if UPLOAD_AVATARS_DIR.exists():
            for f in UPLOAD_AVATARS_DIR.iterdir():
                if f.is_file():
                    try:
                        f.unlink()
                    except Exception as fe:
                        print(f"Warning removing upload file {f}: {fe}")
    except Exception as e:
        print(f"Warning cleaning uploads directory: {e}")

    return {
        "success": True,
        "message": "All patient data, profile records, memories, and photos have been permanently deleted.",
    }


