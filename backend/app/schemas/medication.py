from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List

class MedicationBase(BaseModel):
    name: str
    purpose: Optional[str] = "Health & Wellness"
    dosage: str
    pill_type: Optional[str] = "tablet"
    pill_color: Optional[str] = None
    time_of_day: Optional[str] = "Morning"
    scheduled_time: Optional[str] = "8:30 AM"
    with_food: Optional[bool] = True
    instructions: Optional[str] = None
    prescribed_by: Optional[str] = None
    is_active: Optional[bool] = True

class MedicationCreate(MedicationBase):
    pass

class MedicationResponse(MedicationBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

class TodayMedicationItem(MedicationBase):
    id: int
    is_taken: bool = False
    status: Optional[str] = None
    date_str: Optional[str] = None
    taken_at: Optional[str] = None
    logged_at: Optional[str] = None
    logged_by: Optional[str] = None

    class Config:
        from_attributes = True

class TodayMedicationsResponse(BaseModel):
    date_str: str
    total_count: int
    taken_count: int
    adherence_percentage: int
    encouragement: str
    medications: List[TodayMedicationItem]

class MedicationHistoryItem(BaseModel):
    medication_id: int
    medication_name: str
    dosage: Optional[str] = None
    date_str: str
    status: str
    logged_by: Optional[str] = None

    class Config:
        from_attributes = True

class MedicationTakeResponse(BaseModel):
    success: bool
    message: str
    medication_id: int
    medication_name: str
    taken_at: str
    total_taken: int
    total_count: int
