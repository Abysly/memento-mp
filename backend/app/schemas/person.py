from pydantic import BaseModel
from datetime import datetime
from typing import Optional

class PersonBase(BaseModel):
    name: str
    relationship: str
    gender: Optional[str] = None
    date_of_birth: Optional[str] = None
    age: Optional[int] = None
    bio: Optional[str] = None
    key_memories_summary: Optional[str] = None
    phone_number: Optional[str] = None
    photo_url: Optional[str] = None
    last_seen: Optional[str] = None
    family_role: Optional[str] = "family"
    related_to: Optional[str] = None
    generation: Optional[int] = 1

class PersonCreate(PersonBase):
    pass

class PersonResponse(PersonBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

class FamilyTreeNode(BaseModel):
    id: str
    name: str
    relationship: str
    gender: Optional[str] = None
    date_of_birth: Optional[str] = None
    age: Optional[int] = None
    bio: Optional[str] = None
    key_memories_summary: Optional[str] = None
    photo_url: Optional[str] = None
    phone_number: Optional[str] = None
    last_seen: Optional[str] = None
    family_role: Optional[str] = "family"
    generation: int
    is_patient: bool = False
    x: float = 0.0
    y: float = 0.0

class FamilyTreeEdge(BaseModel):
    id: str
    source: str
    target: str
    label: str
    relationship_type: str  # "parent_child", "grandparent_grandchild", "extended", "care_circle"

class FamilyTreeResponse(BaseModel):
    patient_name: Optional[str] = None
    nodes: list[FamilyTreeNode]
    edges: list[FamilyTreeEdge]
