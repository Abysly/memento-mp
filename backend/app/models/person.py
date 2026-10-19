from sqlalchemy import Column, Integer, String, Text, DateTime
from datetime import datetime
from app.core.database import Base

class Person(Base):
    __tablename__ = "people"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), index=True)
    relationship = Column(String(100))                 # e.g. "Your Grandson", "Your Daughter", "Your Primary Doctor"
    bio = Column(Text, nullable=True)                  # Reassuring context about who they are
    key_memories_summary = Column(Text, nullable=True) # "He loves visiting you on weekends to drink tea and discuss flowers."
    phone_number = Column(String(50), nullable=True)   # Emergency or contact phone
    photo_url = Column(Text, nullable=True)            # Photo
    last_seen = Column(String(100), nullable=True)     # e.g. "Yesterday afternoon", "Last Sunday"
    family_role = Column(String(50), nullable=True)   # "child", "grandchild", "nephew", "care_circle"
    related_to = Column(String(100), nullable=True)   # Name of family member they branch from (e.g. "Sarah Vance" or "Eleanor Vance")
    generation = Column(Integer, default=1)           # 0=Eleanor, 1=Children/Nephews, 2=Grandchildren
    created_at = Column(DateTime, default=datetime.utcnow)
