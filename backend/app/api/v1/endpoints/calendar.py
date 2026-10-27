from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from datetime import datetime, date
from typing import List, Optional

from app.core.database import get_db
from app.models.orientation import DailyRoutine, PatientProfile
from app.models.calendar import CalendarEvent, RoutineException, ScheduleReminder
from app.models.person import Person
from app.schemas.calendar import (
    DailyRoutineCreate,
    DailyRoutineUpdate,
    DailyRoutineResponse,
    DailyRoutineReorderRequest,
    RoutineExceptionCreate,
    RoutineExceptionResponse,
    CalendarEventCreate,
    CalendarEventUpdate,
    CalendarEventResponse,
    MergedScheduleResponse,
    ScheduleReminderResponse,
)
from app.services.calendar_service import (
    get_merged_schedule,
    sync_event_reminders,
    get_due_reminders,
    ensure_daily_reminders,
    mark_reminder_delivered,
    mark_reminder_dismissed,
)

router = APIRouter(prefix="/calendar", tags=["calendar"])

# ==========================================
# 1. RECURRING DAILY ROUTINES
# ==========================================

@router.get("/routines", response_model=List[DailyRoutineResponse])
def get_routines(db: Session = Depends(get_db)):
    """List all recurring daily routine items ordered by presentation order."""
    return db.query(DailyRoutine).order_by(DailyRoutine.order.asc(), DailyRoutine.id.asc()).all()

@router.post("/routines", response_model=DailyRoutineResponse)
def create_routine(routine_in: DailyRoutineCreate, db: Session = Depends(get_db)):
    """Create a new recurring daily routine item."""
    # Determine next order index
    max_order = db.query(DailyRoutine).count()
    routine = DailyRoutine(
        time_str=routine_in.time_str,
        title=routine_in.title,
        description=routine_in.description,
        duration_minutes=routine_in.duration_minutes or 30,
        category=routine_in.category or "general",
        is_enabled=routine_in.is_enabled if routine_in.is_enabled is not None else True,
        reminder_enabled=routine_in.reminder_enabled or False,
        reminder_minutes_before=routine_in.reminder_minutes_before or 15,
        linked_person_id=routine_in.linked_person_id,
        linked_medication_id=routine_in.linked_medication_id,
        linked_memory_id=routine_in.linked_memory_id,
        created_by=routine_in.created_by or "caregiver",
        order=routine_in.order if routine_in.order is not None and routine_in.order > 0 else max_order,
        completed=False,
    )
    db.add(routine)
    db.commit()
    db.refresh(routine)
    return routine

@router.get("/routines/{routine_id}", response_model=DailyRoutineResponse)
def get_routine(routine_id: int, db: Session = Depends(get_db)):
    routine = db.query(DailyRoutine).filter(DailyRoutine.id == routine_id).first()
    if not routine:
        raise HTTPException(status_code=404, detail="Routine item not found")
    return routine

@router.put("/routines/{routine_id}", response_model=DailyRoutineResponse)
def update_routine(routine_id: int, routine_in: DailyRoutineUpdate, db: Session = Depends(get_db)):
    """Update a recurring daily routine item."""
    routine = db.query(DailyRoutine).filter(DailyRoutine.id == routine_id).first()
    if not routine:
        raise HTTPException(status_code=404, detail="Routine item not found")

    update_data = routine_in.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(routine, field, val)

    db.commit()
    db.refresh(routine)
    return routine

@router.delete("/routines/{routine_id}")
def delete_routine(routine_id: int, db: Session = Depends(get_db)):
    """Delete a recurring routine item and any associated exceptions/reminders."""
    routine = db.query(DailyRoutine).filter(DailyRoutine.id == routine_id).first()
    if not routine:
        raise HTTPException(status_code=404, detail="Routine item not found")

    # Clean up exceptions and reminders
    db.query(RoutineException).filter(RoutineException.routine_id == routine_id).delete()
    db.query(ScheduleReminder).filter(
        ScheduleReminder.source_type == "routine",
        ScheduleReminder.source_id == routine_id
    ).delete()

    db.delete(routine)
    db.commit()
    return {"status": "deleted", "id": routine_id}

@router.post("/routines/reorder")
def reorder_routines(payload: DailyRoutineReorderRequest, db: Session = Depends(get_db)):
    """Update order indices for routine items."""
    for idx, r_id in enumerate(payload.routine_ids):
        db.query(DailyRoutine).filter(DailyRoutine.id == r_id).update({DailyRoutine.order: idx})
    db.commit()
    return {"status": "success", "count": len(payload.routine_ids)}

@router.post("/routines/{routine_id}/toggle-enabled", response_model=DailyRoutineResponse)
def toggle_routine_enabled(routine_id: int, db: Session = Depends(get_db)):
    """Enable or disable a recurring routine item without deleting it."""
    routine = db.query(DailyRoutine).filter(DailyRoutine.id == routine_id).first()
    if not routine:
        raise HTTPException(status_code=404, detail="Routine item not found")

    routine.is_enabled = not routine.is_enabled
    db.commit()
    db.refresh(routine)
    return routine

@router.post("/routines/{routine_id}/exception", response_model=RoutineExceptionResponse)
def create_routine_exception(
    routine_id: int,
    date_str: str = Query(..., description="Date for exception, YYYY-MM-DD"),
    exception_in: RoutineExceptionCreate = ...,
    db: Session = Depends(get_db),
):
    """
    Records a single-date exception (skip or override) for a recurring routine.
    Preserves the recurring routine rule intact for all other dates.
    """
    routine = db.query(DailyRoutine).filter(DailyRoutine.id == routine_id).first()
    if not routine:
        raise HTTPException(status_code=404, detail="Routine item not found")

    # Check if an exception already exists for this routine on this date
    existing = db.query(RoutineException).filter(
        RoutineException.routine_id == routine_id,
        RoutineException.exception_date == date_str,
    ).first()

    if existing:
        existing.action = exception_in.action
        existing.override_time_str = exception_in.override_time_str
        existing.override_title = exception_in.override_title
        existing.override_description = exception_in.override_description
        db.commit()
        db.refresh(existing)
        return existing

    exc = RoutineException(
        routine_id=routine_id,
        exception_date=date_str,
        action=exception_in.action,
        override_time_str=exception_in.override_time_str,
        override_title=exception_in.override_title,
        override_description=exception_in.override_description,
    )
    db.add(exc)
    db.commit()
    db.refresh(exc)
    return exc

@router.delete("/routines/{routine_id}/exception/{date_str}")
def delete_routine_exception(routine_id: int, date_str: str, db: Session = Depends(get_db)):
    """Removes a single-date exception, restoring the normal recurring routine for that date."""
    exc = db.query(RoutineException).filter(
        RoutineException.routine_id == routine_id,
        RoutineException.exception_date == date_str,
    ).first()
    if not exc:
        raise HTTPException(status_code=404, detail="Exception not found for this date")

    db.delete(exc)
    db.commit()
    return {"status": "removed", "routine_id": routine_id, "date": date_str}


# ==========================================
# 2. CALENDAR EVENTS & NOTES
# ==========================================

@router.get("/events", response_model=List[CalendarEventResponse])
def get_events(
    start_date: Optional[str] = Query(None, description="Start date YYYY-MM-DD"),
    end_date: Optional[str] = Query(None, description="End date YYYY-MM-DD"),
    category: Optional[str] = Query(None, description="Category filter"),
    include_notes: bool = Query(True, description="Whether to include notes"),
    db: Session = Depends(get_db),
):
    """List calendar events and notes with optional date-range and category filters."""
    query = db.query(CalendarEvent)
    if category:
        query = query.filter(CalendarEvent.category == category)
    if not include_notes:
        query = query.filter(CalendarEvent.is_note == False)

    try:
        start = date.fromisoformat(start_date) if start_date else None
        end = date.fromisoformat(end_date) if end_date else None
    except ValueError:
        raise HTTPException(status_code=422, detail="Dates must use YYYY-MM-DD format")
    events = []
    for event in query.all():
        try:
            original_date = date.fromisoformat(event.event_date)
        except ValueError:
            continue

        if event.is_annual and start and end:
            month, day = original_date.month, original_date.day
            for year in range(start.year, end.year + 1):
                try:
                    occurrence = date(year, month, day)
                except ValueError:  # Skip Feb. 29 birthdays in non-leap years.
                    continue
                if start <= occurrence <= end:
                    events.append((event, occurrence.isoformat()))
        elif (start is None or original_date >= start) and (end is None or original_date <= end):
            events.append((event, event.event_date))

    # Attach linked person names
    people_map = {p.id: p.name for p in db.query(Person).all()}
    results = []
    for ev, occurrence_date in events:
        resp = CalendarEventResponse.model_validate(ev)
        resp.event_date = occurrence_date
        if ev.linked_person_id and ev.linked_person_id in people_map:
            resp.linked_person_name = people_map[ev.linked_person_id]
        results.append(resp)
    return sorted(results, key=lambda event: (event.event_date, event.start_time or ""))

@router.post("/events", response_model=CalendarEventResponse)
def create_event(event_in: CalendarEventCreate, db: Session = Depends(get_db)):
    """Create a new date-specific event, date-specific routine, or date note."""
    # Find active patient
    active_profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
    patient_id = active_profile.id if active_profile else None

    ev = CalendarEvent(
        patient_id=patient_id,
        title=event_in.title,
        description=event_in.description,
        event_date=event_in.event_date,
        start_time=event_in.start_time,
        end_time=event_in.end_time,
        duration_minutes=event_in.duration_minutes or 30,
        is_all_day=event_in.is_all_day or False,
        is_routine=event_in.is_routine or False,
        is_note=event_in.is_note or False,
        is_annual=event_in.is_annual or False,
        category=event_in.category or ("note" if event_in.is_note else "appointments"),
        location=event_in.location,
        latitude=event_in.latitude,
        longitude=event_in.longitude,
        linked_person_id=event_in.linked_person_id,
        reminder_enabled=event_in.reminder_enabled or False,
        reminder_minutes_before=event_in.reminder_minutes_before or 15,
        created_by=event_in.created_by or "caregiver",
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)

    # Sync reminders
    sync_event_reminders(db, ev)

    resp = CalendarEventResponse.model_validate(ev)
    if ev.linked_person_id:
        p = db.query(Person).filter(Person.id == ev.linked_person_id).first()
        if p:
            resp.linked_person_name = p.name
    return resp

@router.get("/events/{event_id}", response_model=CalendarEventResponse)
def get_event(event_id: int, db: Session = Depends(get_db)):
    ev = db.query(CalendarEvent).filter(CalendarEvent.id == event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    resp = CalendarEventResponse.model_validate(ev)
    if ev.linked_person_id:
        p = db.query(Person).filter(Person.id == ev.linked_person_id).first()
        if p:
            resp.linked_person_name = p.name
    return resp

@router.put("/events/{event_id}", response_model=CalendarEventResponse)
def update_event(event_id: int, event_in: CalendarEventUpdate, db: Session = Depends(get_db)):
    """Update or reschedule an event. Recalculates associated reminders."""
    ev = db.query(CalendarEvent).filter(CalendarEvent.id == event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")

    update_data = event_in.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(ev, field, val)

    db.commit()
    db.refresh(ev)

    # Recalculate reminders upon update/reschedule
    sync_event_reminders(db, ev)

    resp = CalendarEventResponse.model_validate(ev)
    if ev.linked_person_id:
        p = db.query(Person).filter(Person.id == ev.linked_person_id).first()
        if p:
            resp.linked_person_name = p.name
    return resp

@router.delete("/events/{event_id}")
def delete_event(event_id: int, db: Session = Depends(get_db)):
    """Delete an event and its associated pending reminders."""
    ev = db.query(CalendarEvent).filter(CalendarEvent.id == event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")

    # Clean up pending reminders
    db.query(ScheduleReminder).filter(
        ScheduleReminder.source_type == "event",
        ScheduleReminder.source_id == event_id,
    ).delete()

    db.delete(ev)
    db.commit()
    return {"status": "deleted", "id": event_id}


# ==========================================
# 3. SCHEDULE RESOLUTION ENGINE
# ==========================================

@router.get("/schedule", response_model=MergedScheduleResponse)
def get_schedule_for_date(
    date: str = Query(..., description="Target date YYYY-MM-DD"),
    db: Session = Depends(get_db),
):
    """
    Returns the resolved, merged chronological schedule for the selected date:
    combines enabled recurring routines (with date exceptions applied) +
    date-specific events and routines + date-associated notes, with conflict detection.
    """
    return get_merged_schedule(db, date)


# ==========================================
# 4. REMINDERS & NOTIFICATIONS
# ==========================================

@router.get("/reminders/due", response_model=List[ScheduleReminderResponse])
def get_pending_due_reminders(local_now: Optional[str] = Query(None), db: Session = Depends(get_db)):
    """Materialize and return due reminders using the browser's local wall-clock time."""
    if local_now:
        try:
            as_of = datetime.fromisoformat(local_now)
            if as_of.tzinfo is not None:
                as_of = as_of.replace(tzinfo=None)
        except ValueError:
            raise HTTPException(status_code=422, detail="local_now must be an ISO local datetime")
    else:
        as_of = datetime.now()
    ensure_daily_reminders(db, as_of)
    return get_due_reminders(db, as_of)

@router.get("/reminders", response_model=List[ScheduleReminderResponse])
def get_all_reminders(
    status: Optional[str] = Query("pending", description="Filter by status: pending, delivered, dismissed"),
    db: Session = Depends(get_db),
):
    """List reminders with optional status filter."""
    q = db.query(ScheduleReminder)
    if status:
        q = q.filter(ScheduleReminder.status == status)
    return q.order_by(ScheduleReminder.remind_at.asc()).all()

@router.post("/reminders/{reminder_id}/deliver", response_model=ScheduleReminderResponse)
def deliver_reminder(reminder_id: int, db: Session = Depends(get_db)):
    """Marks a reminder as delivered."""
    rem = mark_reminder_delivered(db, reminder_id)
    if not rem:
        raise HTTPException(status_code=404, detail="Reminder not found")
    return rem

@router.post("/reminders/{reminder_id}/dismiss", response_model=ScheduleReminderResponse)
def dismiss_reminder(reminder_id: int, db: Session = Depends(get_db)):
    """Marks a reminder as dismissed."""
    rem = mark_reminder_dismissed(db, reminder_id)
    if not rem:
        raise HTTPException(status_code=404, detail="Reminder not found")
    return rem
