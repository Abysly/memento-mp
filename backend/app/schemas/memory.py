from pydantic import BaseModel
from datetime import datetime

class MemoryBase(BaseModel):
    title: str
    description: str | None = None

class MemoryCreate(MemoryBase):
    pass

class MemoryResponse(MemoryBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True