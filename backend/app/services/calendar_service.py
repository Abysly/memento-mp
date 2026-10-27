import re
from datetime import datetime, date, timedelta
from typing import List, Optional, Dict, Any, Tuple
from sqlalchemy.orm import Session

from app.models.orientation import DailyRoutine, PatientProfile
from app.models.calendar import CalendarEvent, RoutineException, ScheduleReminder
from app.models.person import Person
from app.models.medication import Medication, MedicationLog
from app.schemas.calendar import (
    ScheduleItemResponse,
    MergedScheduleResponse,
)

def parse_time_to_minutes(time_str: Optional[str]) -> Optional[int]:
    """
    Parses various human time strings into minutes from midnight (0..1439).
    Handles: "9:00 AM", "09:00 AM", "9:00", "14:30", "2:30 PM", "8 PM", "9am".
    Returns None if unparseable or all-day.
    """
    if not time_str:
        return None
    s = time_str.strip().upper()
    if s in ("ALL DAY", "ALL-DAY", "NONE", ""):
        return None

    # Check 12-hour format with AM/PM
    match_12 = re.match(r"^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$", s)
    if match_12:
        hour = int(match_12.group(1))
        minute = int(match_12.group(2) or 0)
        ampm = match_12.group(3)
        if ampm == "PM" and hour < 12:
            hour += 12
        elif ampm == "AM" and hour == 12:
            hour = 0
        return hour * 60 + minute

    # Check 24-hour format "HH:MM"
    match_24 = re.match(r"^(\d{1,2}):(\d{2})$", s)
    if match_24:
        hour = int(match_24.group(1))
        minute = int(match_24.group(2))
        if 0 <= hour <= 23 and 0 <= minute <= 59:
            return hour * 60 + minute

    # Fallback to single hour without minutes, e.g. "9 AM"
    match_single = re.match(r"^(\d{1,2})\s*(AM|PM)$", s)
    if match_single:
        hour = int(match_single.group(1))
        ampm = match_single.group(2)
        if ampm == "PM" and hour < 12:
            hour += 12
        elif ampm == "AM" and hour == 12:
            hour = 0
        return hour * 60

    return None

def format_minutes_to_time_str(minutes: int) -> str:
    """Formats minutes from midnight to friendly '9:00 AM' format."""
    hours = (minutes // 60) % 24
    mins = minutes % 60
    ampm = "AM" if hours < 12 else "PM"
    display_hour = hours % 12
    if display_hour == 0:
        display_hour = 12
    return f"{display_hour}:{mins:02d} {ampm}"

def detect_conflicts(items: List[ScheduleItemResponse]) -> None:
    """
    Detects overlapping timed activities on the same day without deleting or hiding either.
    Attaches conflict flags and descriptions in place.
    """
    timed_items = []
    for item in items:
        if item.is_all_day or item.item_type == "note":
            continue
        start_min = parse_time_to_minutes(item.start_time or item.time_str)
        if start_min is not None:
            duration = item.duration_minutes if item.duration_minutes and item.duration_minutes > 0 else 30
            end_min = start_min + duration
            timed_items.append((item, start_min, end_min))

    for i in range(len(timed_items)):
        item_a, start_a, end_a = timed_items[i]
        for j in range(i + 1, len(timed_items)):
            item_b, start_b, end_b = timed_items[j]
            # Check overlap: start_a < end_b and start_b < end_a
            if start_a < end_b and start_b < end_a:
                item_a.has_conflict = True
                if item_b.title not in item_a.conflict_with:
                    item_a.conflict_with.append(f"{item_b.title} ({item_b.time_str or item_b.start_time})")

                item_b.has_conflict = True
                if item_a.title not in item_b.conflict_with:
                    item_b.conflict_with.append(f"{item_a.title} ({item_a.time_str or item_a.start_time})")

def get_merged_schedule(db: Session, date_str: str, patient_id: Optional[int] = None) -> MergedScheduleResponse:
    """
    Core schedule resolution engine:
    1. Retrieves enabled recurring daily routines.
    2. Applies date-specific routine exceptions (skip or override) without altering the recurring rule.
    3. Retrieves date-specific events and routines for date_str.
    4. Retrieves date-associated notes.
    5. Merges into a single chronological timeline, identifying conflicts.
    """
    try:
        parsed_date = datetime.strptime(date_str, "%Y-%m-%d").date()
    except ValueError:
        parsed_date = date.today()
        date_str = parsed_date.strftime("%Y-%m-%d")

    date_display = parsed_date.strftime("%A, %B %d, %Y")

    # Fetch people map for quick name resolution
    people = db.query(Person).all()
    people_map = {p.id: p.name for p in people}

    # 1. Fetch recurring routines
    routines = db.query(DailyRoutine).filter(DailyRoutine.is_enabled == True).order_by(DailyRoutine.order.asc()).all()

    # 2. Fetch exceptions for this date
    exceptions = db.query(RoutineException).filter(RoutineException.exception_date == date_str).all()
    exception_map = {e.routine_id: e for e in exceptions}

    merged_items: List[ScheduleItemResponse] = []
    notes_list: List[ScheduleItemResponse] = []

    # Process recurring routines
    for r in routines:
        exc = exception_map.get(r.id)
        if exc and exc.action == "skip":
            # Explicitly skipped for this date; do not show in schedule
            continue

        item_title = exc.override_title if (exc and exc.override_title) else r.title
        item_time = exc.override_time_str if (exc and exc.override_time_str) else r.time_str
        item_desc = exc.override_description if (exc and exc.override_description) else r.description

        merged_items.append(
            ScheduleItemResponse(
                id=f"routine-{r.id}",
                raw_id=r.id,
                source_id=r.id,
                item_type="recurring_routine",
                is_recurring=True,
                is_skipped=False,
                title=item_title,
                time_str=item_time,
                start_time=item_time,
                end_time=None,
                duration_minutes=r.duration_minutes or 30,
                is_all_day=False,
                description=item_desc,
                category=r.category or "general",
                created_by=r.created_by or "caregiver",
                completed=r.completed,
                is_overridden=(exc is not None and exc.action == "override"),
                original_title=r.title if (exc and exc.action == "override") else None,
                linked_person_id=r.linked_person_id,
                linked_person_name=people_map.get(r.linked_person_id) if r.linked_person_id else None,
                has_conflict=False,
                conflict_with=[],
            )
        )

    # 3. Fetch date-specific events, routines, and notes
    events_query = db.query(CalendarEvent).filter(CalendarEvent.event_date == date_str)
    if patient_id:
        events_query = events_query.filter((CalendarEvent.patient_id == patient_id) | (CalendarEvent.patient_id == None))
    events = events_query.all()
    event_ids = {event.id for event in events}
    annual_events_query = db.query(CalendarEvent).filter(CalendarEvent.is_annual == True)
    if patient_id:
        annual_events_query = annual_events_query.filter(
            (CalendarEvent.patient_id == patient_id) | (CalendarEvent.patient_id == None)
        )
    events.extend(
        event
        for event in annual_events_query.all()
        if event.id not in event_ids and event.event_date[5:10] == date_str[5:10]
    )

    recurring_count = len(merged_items)
    events_count = 0

    for ev in events:
        if ev.is_note:
            notes_list.append(
                ScheduleItemResponse(
                    id=f"event-{ev.id}",
                    raw_id=ev.id,
                    source_id=ev.id,
                    item_type="note",
                    is_recurring=False,
                    is_skipped=False,
                    title=ev.title,
                    time_str=ev.start_time,
                    start_time=ev.start_time,
                    end_time=ev.end_time,
                    duration_minutes=ev.duration_minutes or 0,
                    is_all_day=ev.is_all_day,
                    is_annual=ev.is_annual,
                    description=ev.description,
                    category=ev.category or "note",
                    location=ev.location,
                    created_by=ev.created_by or "caregiver",
                    latitude=ev.latitude,
                    longitude=ev.longitude,
                    completed=False,
                    is_overridden=False,
                    original_title=None,
                    linked_person_id=ev.linked_person_id,
                    linked_person_name=people_map.get(ev.linked_person_id) if ev.linked_person_id else None,
                    has_conflict=False,
                    conflict_with=[],
                )
            )
        else:
            events_count += 1
            item_type = "date_routine" if ev.is_routine else "date_event"
            merged_items.append(
                ScheduleItemResponse(
                    id=f"event-{ev.id}",
                    raw_id=ev.id,
                    source_id=ev.id,
                    item_type=item_type,
                    is_recurring=False,
                    is_skipped=False,
                    title=ev.title,
                    time_str=ev.start_time or ("All Day" if ev.is_all_day else None),
                    start_time=ev.start_time,
                    end_time=ev.end_time,
                    duration_minutes=ev.duration_minutes or 30,
                    is_all_day=ev.is_all_day,
                    is_annual=ev.is_annual,
                    description=ev.description,
                    category=ev.category or "appointments",
                    location=ev.location,
                    created_by=ev.created_by or "caregiver",
                    latitude=ev.latitude,
                    longitude=ev.longitude,
                    completed=False,
                    is_overridden=False,
                    original_title=None,
                    linked_person_id=ev.linked_person_id,
                    linked_person_name=people_map.get(ev.linked_person_id) if ev.linked_person_id else None,
                    has_conflict=False,
                    conflict_with=[],
                )
            )

    # 4. Chronological sorting
    def sort_key(item: ScheduleItemResponse) -> Tuple[int, int]:
        if item.is_all_day:
            return (0, 0)
        t = parse_time_to_minutes(item.start_time or item.time_str)
        if t is not None:
            return (1, t)
        return (2, 9999)

    merged_items.sort(key=sort_key)

    # 5. Detect and mark overlapping conflicts
    detect_conflicts(merged_items)
    conflicts_count = sum(1 for item in merged_items if item.has_conflict)

    return MergedScheduleResponse(
        date=date_str,
        date_display=date_display,
        items=merged_items,
        notes=notes_list,
        total_items=len(merged_items) + len(notes_list),
        recurring_count=recurring_count,
        events_count=events_count,
        conflicts_count=conflicts_count,
    )

def sync_event_reminders(db: Session, event: CalendarEvent) -> None:
    """
    Maintains persistent database reminder records for a calendar event.
    Calculates trigger datetime = (event_date + start_time) - reminder_minutes_before.
    """
    # Clean up existing pending reminders for this event
    db.query(ScheduleReminder).filter(
        ScheduleReminder.source_type == "event",
        ScheduleReminder.source_id == event.id,
        ScheduleReminder.status == "pending"
    ).delete()

    if not event.reminder_enabled or not event.event_date or not event.start_time:
        db.commit()
        return

    minutes = parse_time_to_minutes(event.start_time)
    if minutes is None:
        db.commit()
        return

    try:
        ev_date = datetime.strptime(event.event_date, "%Y-%m-%d").date()
        ev_dt = datetime.combine(ev_date, datetime.min.time()) + timedelta(minutes=minutes)
        offset = event.reminder_minutes_before or 15
        remind_at = ev_dt - timedelta(minutes=offset)

        reminder = ScheduleReminder(
            patient_id=event.patient_id,
            source_type="event",
            source_id=event.id,
            reminder_date=event.event_date,
            reminder_time=event.start_time,
            remind_at=remind_at,
            title=f"Reminder: {event.title}",
            message=f"Upcoming at {event.start_time}" + (f" ({event.location})" if event.location else ""),
            status="pending"
        )
        db.add(reminder)
        db.commit()
    except Exception as e:
        db.rollback()
        print(f"Warning: Failed to schedule reminder for event {event.id}: {e}")

def _upsert_daily_reminder(
    db: Session,
    *,
    patient_id: Optional[int],
    source_type: str,
    source_id: int,
    reminder_date: str,
    reminder_time: Optional[str],
    remind_at: datetime,
    title: str,
    message: Optional[str],
) -> None:
    existing = db.query(ScheduleReminder).filter(
        ScheduleReminder.source_type == source_type,
        ScheduleReminder.source_id == source_id,
        ScheduleReminder.reminder_date == reminder_date,
    ).order_by(ScheduleReminder.id.desc()).first()
    if existing:
        if existing.status == "pending":
            existing.patient_id = patient_id
            existing.reminder_time = reminder_time
            existing.remind_at = remind_at
            existing.title = title
            existing.message = message
        return

    db.add(ScheduleReminder(
        patient_id=patient_id,
        source_type=source_type,
        source_id=source_id,
        reminder_date=reminder_date,
        reminder_time=reminder_time,
        remind_at=remind_at,
        title=title,
        message=message,
        status="pending",
    ))

def _dismiss_pending_daily_reminder(
    db: Session,
    source_type: str,
    source_id: int,
    reminder_date: str,
    local_now: datetime,
) -> None:
    db.query(ScheduleReminder).filter(
        ScheduleReminder.source_type == source_type,
        ScheduleReminder.source_id == source_id,
        ScheduleReminder.reminder_date == reminder_date,
        ScheduleReminder.status == "pending",
    ).update({
        ScheduleReminder.status: "dismissed",
        ScheduleReminder.dismissed_at: local_now,
    })

def ensure_daily_reminders(db: Session, local_now: datetime) -> None:
    """Materialize today's event, recurring routine, and medication reminders.

    Calendar and medication times are entered as local wall-clock times, so the
    caller supplies its local timestamp rather than relying on the API host's timezone.
    """
    date_str = local_now.strftime("%Y-%m-%d")
    db.query(ScheduleReminder).filter(
        ScheduleReminder.status == "pending",
        ScheduleReminder.reminder_date < date_str,
    ).update({
        ScheduleReminder.status: "dismissed",
        ScheduleReminder.dismissed_at: local_now,
    })
    patient = db.query(PatientProfile).filter(PatientProfile.is_active == True).first()
    patient_id = patient.id if patient else None

    event_query = db.query(CalendarEvent).filter(
        CalendarEvent.reminder_enabled == True,
        CalendarEvent.is_note == False,
    )
    if patient_id:
        event_query = event_query.filter(
            (CalendarEvent.patient_id == patient_id) | (CalendarEvent.patient_id == None)
        )
    events = event_query.all()
    for event in events:
        if event.event_date != date_str and not (
            event.is_annual and event.event_date and event.event_date[5:10] == date_str[5:10]
        ):
            continue
        minutes = parse_time_to_minutes(event.start_time)
        if minutes is None:
            continue
        scheduled = datetime.combine(local_now.date(), datetime.min.time()) + timedelta(minutes=minutes)
        offset = event.reminder_minutes_before if event.reminder_minutes_before is not None else 15
        _upsert_daily_reminder(
            db,
            patient_id=event.patient_id or patient_id,
            source_type="event",
            source_id=event.id,
            reminder_date=date_str,
            reminder_time=event.start_time,
            remind_at=scheduled - timedelta(minutes=max(0, offset)),
            title=f"Reminder: {event.title}",
            message=f"Upcoming at {event.start_time}" + (f" ({event.location})" if event.location else ""),
        )

    routines = db.query(DailyRoutine).all()
    exceptions = db.query(RoutineException).filter(RoutineException.exception_date == date_str).all()
    exception_map = {exception.routine_id: exception for exception in exceptions}
    for routine in routines:
        if not routine.is_enabled or not routine.reminder_enabled:
            _dismiss_pending_daily_reminder(db, "routine", routine.id, date_str, local_now)
            continue
        exception = exception_map.get(routine.id)
        if exception and exception.action == "skip":
            _dismiss_pending_daily_reminder(db, "routine", routine.id, date_str, local_now)
            continue
        time_str = exception.override_time_str if exception and exception.override_time_str else routine.time_str
        title = exception.override_title if exception and exception.override_title else routine.title
        minutes = parse_time_to_minutes(time_str)
        if minutes is None:
            _dismiss_pending_daily_reminder(db, "routine", routine.id, date_str, local_now)
            continue
        scheduled = datetime.combine(local_now.date(), datetime.min.time()) + timedelta(minutes=minutes)
        offset = routine.reminder_minutes_before if routine.reminder_minutes_before is not None else 15
        _upsert_daily_reminder(
            db,
            patient_id=patient_id,
            source_type="routine",
            source_id=routine.id,
            reminder_date=date_str,
            reminder_time=time_str,
            remind_at=scheduled - timedelta(minutes=max(0, offset)),
            title=f"Time for {title}",
            message=(exception.override_description if exception and exception.override_description else routine.description),
        )

    medications = db.query(Medication).all()
    logs = db.query(MedicationLog).filter(MedicationLog.date_str == date_str).all()
    log_map = {log.medication_id: log for log in logs}
    for medication in medications:
        if not medication.is_active:
            _dismiss_pending_daily_reminder(db, "medication", medication.id, date_str, local_now)
            continue
        minutes = parse_time_to_minutes(medication.scheduled_time)
        if minutes is None:
            _dismiss_pending_daily_reminder(db, "medication", medication.id, date_str, local_now)
            continue
        scheduled = datetime.combine(local_now.date(), datetime.min.time()) + timedelta(minutes=minutes)
        log = log_map.get(medication.id)
        existing = db.query(ScheduleReminder).filter(
            ScheduleReminder.source_type == "medication",
            ScheduleReminder.source_id == medication.id,
            ScheduleReminder.reminder_date == date_str,
        ).first()
        if log and log.status in ("taken", "skipped"):
            if existing and existing.status == "pending":
                existing.status = "dismissed"
                existing.dismissed_at = local_now
            continue
        dosage = f" ({medication.dosage})" if medication.dosage else ""
        _upsert_daily_reminder(
            db,
            patient_id=medication.patient_id or patient_id,
            source_type="medication",
            source_id=medication.id,
            reminder_date=date_str,
            reminder_time=medication.scheduled_time,
            remind_at=scheduled - timedelta(minutes=5),
            title=f"Medication reminder: {medication.name}",
            message=f"Due at {medication.scheduled_time}{dosage}. Check the medication list before taking it.",
        )
    db.commit()

def get_due_reminders(db: Session, as_of: Optional[datetime] = None) -> List[ScheduleReminder]:
    """Retrieves all pending reminders whose scheduled trigger time is due."""
    if as_of is None:
        as_of = datetime.now()
    return db.query(ScheduleReminder).filter(
        ScheduleReminder.status == "pending",
        ScheduleReminder.remind_at <= as_of
    ).order_by(ScheduleReminder.remind_at.asc()).all()

def mark_reminder_delivered(db: Session, reminder_id: int) -> Optional[ScheduleReminder]:
    rem = db.query(ScheduleReminder).filter(ScheduleReminder.id == reminder_id).first()
    if rem:
        rem.status = "delivered"
        rem.delivered_at = datetime.utcnow()
        db.commit()
        db.refresh(rem)
    return rem

def mark_reminder_dismissed(db: Session, reminder_id: int) -> Optional[ScheduleReminder]:
    rem = db.query(ScheduleReminder).filter(ScheduleReminder.id == reminder_id).first()
    if rem:
        rem.status = "dismissed"
        rem.dismissed_at = datetime.utcnow()
        db.commit()
        db.refresh(rem)
    return rem
