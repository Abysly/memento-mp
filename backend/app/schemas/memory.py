from pydantic import BaseModel
from datetime import datetime
from typing import Optional

class MemoryBase(BaseModel):
    title: str
    description: Optional[str] = None
    ai_story: Optional[str] = None
    date_occurred: Optional[str] = None
    era: Optional[str] = None
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    category: Optional[str] = None
    image_url: Optional[str] = None
    audio_url: Optional[str] = None
    tagged_people: Optional[str] = None
    emotions: Optional[str] = None

class MemoryCreate(MemoryBase):
    pass

class MemoryResponse(MemoryBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True
