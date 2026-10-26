from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List, Any

# --- Daily Routines Schemas ---

class DailyRoutineBase(BaseModel):
    time_str: str = Field(..., description="Scheduled time, e.g. '08:00 AM' or '08:00'")
    title: str = Field(..., max_length=150)
    description: Optional[str] = None
    duration_minutes: Optional[int] = 30
    category: Optional[str] = "general" # personal_care, meals, exercise, medication, appointments, social, general
    is_enabled: Optional[bool] = True
    reminder_enabled: Optional[bool] = False
    reminder_minutes_before: Optional[int] = 15
    linked_person_id: Optional[int] = None
    linked_medication_id: Optional[int] = None
    linked_memory_id: Optional[int] = None
    created_by: Optional[str] = "caregiver"
    order: Optional[int] = 0

class DailyRoutineCreate(DailyRoutineBase):
    pass

class DailyRoutineUpdate(BaseModel):
    time_str: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    duration_minutes: Optional[int] = None
    category: Optional[str] = None
    is_enabled: Optional[bool] = None
    reminder_enabled: Optional[bool] = None
    reminder_minutes_before: Optional[int] = None
    linked_person_id: Optional[int] = None
    linked_medication_id: Optional[int] = None
    linked_memory_id: Optional[int] = None
    completed: Optional[bool] = None
    order: Optional[int] = None

class DailyRoutineResponse(DailyRoutineBase):
    id: int
    completed: bool
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class DailyRoutineReorderRequest(BaseModel):
    routine_ids: List[int]

class RoutineExceptionCreate(BaseModel):
    action: str = Field(..., description="'skip' or 'override'")
    override_time_str: Optional[str] = None
    override_title: Optional[str] = None
    override_description: Optional[str] = None

class RoutineExceptionResponse(BaseModel):
    id: int
    routine_id: int
    exception_date: str
    action: str
    override_time_str: Optional[str] = None
    override_title: Optional[str] = None
    override_description: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# --- Calendar Events & Notes Schemas ---

class CalendarEventBase(BaseModel):
    title: str = Field(..., max_length=150)
    description: Optional[str] = None
    event_date: str = Field(..., description="Date in YYYY-MM-DD format")
    start_time: Optional[str] = None # e.g. "10:00 AM" or "10:00"
    end_time: Optional[str] = None
    duration_minutes: Optional[int] = 30
    is_all_day: Optional[bool] = False
    is_routine: Optional[bool] = False # True for date-specific routines
    is_note: Optional[bool] = False    # True for date-associated notes
    is_annual: Optional[bool] = False  # True for events that repeat every year
    category: Optional[str] = "appointments"
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    linked_person_id: Optional[int] = None
    reminder_enabled: Optional[bool] = False
    reminder_minutes_before: Optional[int] = 15
    created_by: Optional[str] = "caregiver"

class CalendarEventCreate(CalendarEventBase):
    pass

class CalendarEventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    event_date: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    duration_minutes: Optional[int] = None
    is_all_day: Optional[bool] = None
    is_routine: Optional[bool] = None
    is_note: Optional[bool] = None
    is_annual: Optional[bool] = None
    category: Optional[str] = None
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    linked_person_id: Optional[int] = None
    reminder_enabled: Optional[bool] = None
    reminder_minutes_before: Optional[int] = None

class CalendarEventResponse(CalendarEventBase):
    id: int
    patient_id: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    linked_person_name: Optional[str] = None

    class Config:
        from_attributes = True


# --- Schedule Resolution Models ---

class ScheduleItemResponse(BaseModel):
    id: str # unique frontend key, e.g. "routine-2" or "event-14"
    raw_id: int
    source_id: Optional[int] = None
    item_type: str # "recurring_routine" | "date_event" | "date_routine" | "note"
    is_recurring: bool = False
    is_skipped: bool = False
    title: str
    time_str: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    duration_minutes: Optional[int] = 30
    is_all_day: bool = False
    is_annual: bool = False
    description: Optional[str] = None
    category: str = "general"
    location: Optional[str] = None
    created_by: Optional[str] = "caregiver"
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    completed: bool = False
    is_overridden: bool = False
    original_title: Optional[str] = None
    linked_person_id: Optional[int] = None
    linked_person_name: Optional[str] = None
    has_conflict: bool = False
    conflict_with: List[str] = []

class MergedScheduleResponse(BaseModel):
    date: str # "YYYY-MM-DD"
    date_display: str # e.g. "Thursday, October 22, 2026"
    items: List[ScheduleItemResponse]
    notes: List[ScheduleItemResponse]
    total_items: int
    recurring_count: int
    events_count: int
    conflicts_count: int


# --- Reminders Schemas ---

class ScheduleReminderResponse(BaseModel):
    id: int
    patient_id: Optional[int] = None
    source_type: str
    source_id: int
    reminder_date: str
    reminder_time: Optional[str] = None
    remind_at: datetime
    title: str
    message: Optional[str] = None
    status: str
    delivered_at: Optional[datetime] = None
    dismissed_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True
