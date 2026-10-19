from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from typing import List

from app.core.database import get_db
from app.models.medication import Medication, MedicationLog
from app.models.orientation import PatientProfile
from app.schemas.medication import (
    MedicationCreate,
    MedicationResponse,
    TodayMedicationItem,
    TodayMedicationsResponse,
    MedicationTakeResponse,
)

router = APIRouter(prefix="/medications", tags=["medications"])

def get_today_str() -> str:
    return datetime.utcnow().strftime("%Y-%m-%d")

@router.get("/today", response_model=TodayMedicationsResponse)
def get_today_medications(db: Session = Depends(get_db)):
    """
    Returns all scheduled medications for today with live adherence tracking and taken status.
    Designed to reassure patients and remove anxiety about whether pills have been taken.
    """
    today_str = get_today_str()
    medications = (
        db.query(Medication)
        .filter(Medication.is_active == True)
        .order_by(Medication.id.asc())
        .all()
    )

    logs = (
        db.query(MedicationLog)
        .filter(MedicationLog.date_str == today_str)
        .all()
    )
    log_map = {log.medication_id: log for log in logs if log.status == "taken"}

    items = []
    taken_count = 0

    for med in medications:
        log = log_map.get(med.id)
        is_taken = log is not None
        taken_at_display = (
            log.taken_at.strftime("%I:%M %p").lstrip("0") if log and log.taken_at else None
        )
        if is_taken:
            taken_count += 1

        items.append(
            TodayMedicationItem(
                id=med.id,
                name=med.name,
                purpose=med.purpose,
                dosage=med.dosage,
                pill_type=med.pill_type,
                pill_color=med.pill_color,
                time_of_day=med.time_of_day,
                scheduled_time=med.scheduled_time,
                with_food=med.with_food,
                instructions=med.instructions,
                prescribed_by=med.prescribed_by,
                is_active=med.is_active,
                is_taken=is_taken,
                taken_at=taken_at_display,
                logged_by=log.logged_by if log else None,
            )
        )

    total_count = len(items)
    adherence = int((taken_count / total_count * 100)) if total_count > 0 else 100

    profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
    name_greeting = f", {profile.preferred_name}" if (profile and profile.preferred_name) else ""

    if total_count == 0:
        encouragement = "No medications scheduled for today. Rest easy!"
    elif taken_count == total_count:
        encouragement = f"Wonderful{name_greeting}! You have taken all your pills for today. Everything is taken care of."
    elif taken_count == 0:
        encouragement = f"You have {total_count} gentle pill reminders today. Take your time with a warm glass of water."
    else:
        encouragement = f"You're doing great! {taken_count} of {total_count} medications taken today."

    return TodayMedicationsResponse(
        date_str=today_str,
        total_count=total_count,
        taken_count=taken_count,
        adherence_percentage=adherence,
        encouragement=encouragement,
        medications=items,
    )

@router.post("/{medication_id}/take", response_model=MedicationTakeResponse)
def take_medication(medication_id: int, db: Session = Depends(get_db)):
    """
    Records that a medication has been taken today. Returns reassuring feedback.
    """
    med = db.query(Medication).filter(Medication.id == medication_id).first()
    if not med:
        raise HTTPException(status_code=404, detail="Medication not found")

    today_str = get_today_str()
    log = (
        db.query(MedicationLog)
        .filter(
            MedicationLog.medication_id == medication_id,
            MedicationLog.date_str == today_str,
        )
        .first()
    )

    now = datetime.utcnow()
    if not log:
        log = MedicationLog(
            medication_id=medication_id,
            date_str=today_str,
            status="taken",
            taken_at=now,
            logged_by="patient",
        )
        db.add(log)
    else:
        log.status = "taken"
        log.taken_at = now

    db.commit()

    # Recalculate totals
    total_count = db.query(Medication).filter(Medication.is_active == True).count()
    total_taken = (
        db.query(MedicationLog)
        .filter(
            MedicationLog.date_str == today_str,
            MedicationLog.status == "taken",
        )
        .count()
    )

    time_display = now.strftime("%I:%M %p").lstrip("0")
    profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
    name_greeting = f", {profile.preferred_name}" if (profile and profile.preferred_name) else ""
    message = f"Good job{name_greeting}! You've taken your {med.name}. You are doing wonderful."

    return MedicationTakeResponse(
        success=True,
        message=message,
        medication_id=med.id,
        medication_name=med.name,
        taken_at=time_display,
        total_taken=total_taken,
        total_count=total_count,
    )

@router.post("/{medication_id}/undo")
def undo_medication(medication_id: int, db: Session = Depends(get_db)):
    """
    Allows patient or caregiver to uncheck a medication taken accidentally.
    """
    today_str = get_today_str()
    log = (
        db.query(MedicationLog)
        .filter(
            MedicationLog.medication_id == medication_id,
            MedicationLog.date_str == today_str,
        )
        .first()
    )
    if log:
        db.delete(log)
        db.commit()
    return {"status": "reverted", "medication_id": medication_id}

@router.get("/", response_model=List[MedicationResponse])
def get_all_medications(db: Session = Depends(get_db)):
    """Caregiver portal: lists all configured prescriptions."""
    return db.query(Medication).order_by(Medication.id.asc()).all()

@router.post("/", response_model=MedicationResponse)
def create_medication(med_in: MedicationCreate, db: Session = Depends(get_db)):
    """Caregiver portal: add new prescription."""
    med = Medication(
        name=med_in.name,
        purpose=med_in.purpose,
        dosage=med_in.dosage,
        pill_type=med_in.pill_type or "tablet",
        pill_color=med_in.pill_color or "white",
        time_of_day=med_in.time_of_day or "Morning",
        scheduled_time=med_in.scheduled_time or "8:30 AM",
        with_food=med_in.with_food if med_in.with_food is not None else True,
        instructions=med_in.instructions,
        prescribed_by=med_in.prescribed_by,
        is_active=med_in.is_active if med_in.is_active is not None else True,
    )
    db.add(med)
    db.commit()
    db.refresh(med)
    return med

@router.delete("/{medication_id}")
def delete_medication(medication_id: int, db: Session = Depends(get_db)):
    """Caregiver portal: deactivate or remove medication."""
    med = db.query(Medication).filter(Medication.id == medication_id).first()
    if not med:
        raise HTTPException(status_code=404, detail="Medication not found")
    med.is_active = False
    db.commit()
    return {"status": "deactivated", "id": medication_id}
