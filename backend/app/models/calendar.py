from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey, Index, Float
from datetime import datetime
from app.core.database import Base

class CalendarEvent(Base):
    """
    Date-specific calendar events, appointments, date-specific routines, and notes.
    """
    __tablename__ = "calendar_events"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patient_profile.id"), nullable=True, index=True)
    title = Column(String(150), nullable=False)
    description = Column(Text, nullable=True)
    event_date = Column(String(10), nullable=False, index=True)  # "YYYY-MM-DD"
    start_time = Column(String(20), nullable=True)                # "10:00 AM" or "10:00"
    end_time = Column(String(20), nullable=True)                  # "11:00 AM" or "11:00"
    duration_minutes = Column(Integer, nullable=True, default=30)
    is_all_day = Column(Boolean, default=False)
    is_routine = Column(Boolean, default=False)                   # True if date-specific routine activity
    is_note = Column(Boolean, default=False)                      # True if date-associated note
    is_annual = Column(Boolean, default=False)                    # True if this event repeats yearly (e.g. birthday)
    category = Column(String(50), default="appointments")         # appointments, family, personal, health, social, note, routine, general
    location = Column(String(255), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    linked_person_id = Column(Integer, ForeignKey("people.id"), nullable=True)
    reminder_enabled = Column(Boolean, default=False)
    reminder_minutes_before = Column(Integer, default=15)
    created_by = Column(String(50), default="caregiver")          # "patient", "caregiver"
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        Index("idx_calendar_events_date_time", "event_date", "start_time"),
    )


class RoutineException(Base):
    """
    Date-specific exceptions for recurring daily routines (e.g. skip or override for a single day).
    Does NOT permanently modify or overwrite the underlying recurring routine rule.
    """
    __tablename__ = "routine_exceptions"

    id = Column(Integer, primary_key=True, index=True)
    routine_id = Column(Integer, ForeignKey("daily_routines.id"), nullable=False, index=True)
    exception_date = Column(String(10), nullable=False, index=True)  # "YYYY-MM-DD"
    action = Column(String(20), nullable=False)                      # "skip", "override"
    override_time_str = Column(String(50), nullable=True)
    override_title = Column(String(150), nullable=True)
    override_description = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        Index("idx_routine_exception_lookup", "routine_id", "exception_date"),
    )


class ScheduleReminder(Base):
    """
    Persistent reminder records for events and routines.
    Tracks scheduled delivery datetime and state to prevent duplicate alerts across reloads.
    """
    __tablename__ = "schedule_reminders"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patient_profile.id"), nullable=True, index=True)
    source_type = Column(String(20), nullable=False, index=True)      # "event", "routine", "medication"
    source_id = Column(Integer, nullable=False, index=True)           # ID in calendar_events or daily_routines
    reminder_date = Column(String(10), nullable=False, index=True)    # "YYYY-MM-DD"
    reminder_time = Column(String(20), nullable=True)
    remind_at = Column(DateTime, nullable=False, index=True)          # Scheduled trigger datetime (UTC/normalized)
    title = Column(String(150), nullable=False)
    message = Column(String(255), nullable=True)
    status = Column(String(20), default="pending", index=True)        # "pending", "delivered", "dismissed"
    delivered_at = Column(DateTime, nullable=True)
    dismissed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
