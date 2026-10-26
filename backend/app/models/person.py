from sqlalchemy import Column, Integer, String, Text, DateTime
from datetime import datetime
from app.core.database import Base

class Person(Base):
    __tablename__ = "people"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), index=True)
    relationship = Column(String(100))                 # e.g. "Your Mother", "Your Father", "Your Sister", "Your Doctor"
    gender = Column(String(50), nullable=True)          # "Male", "Female", "Non-Binary", etc.
    date_of_birth = Column(String(50), nullable=True)   # "1975-08-20"
    age = Column(Integer, nullable=True)                # 51
    bio = Column(Text, nullable=True)                  # Reassuring context about who they are
    key_memories_summary = Column(Text, nullable=True) # Loved memories with this person
    phone_number = Column(String(50), nullable=True)   # Emergency or contact phone
    photo_url = Column(Text, nullable=True)            # Photo
    last_seen = Column(String(100), nullable=True)     # e.g. "Yesterday afternoon", "Last Sunday"
    family_role = Column(String(50), nullable=True)   # "parent", "child", "grandparent", "grandchild", "sibling", "care_circle", "family"
    related_to = Column(String(100), nullable=True)   # Name of family member they branch from
    generation = Column(Integer, default=1)           # 0=Patient, 1=Immediate, 2=Extended
    created_at = Column(DateTime, default=datetime.utcnow)
    recognition_person_id = Column(String(100), nullable=True, unique=True)
