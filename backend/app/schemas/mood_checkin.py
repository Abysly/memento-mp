from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class MoodCheckInCreate(BaseModel):
    date_str: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    mood: int = Field(..., ge=1, le=5)
    note: Optional[str] = Field(None, max_length=2000)


class MoodCheckInResponse(BaseModel):
    id: int
    patient_id: int
    date_str: str
    mood: int
    note: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
