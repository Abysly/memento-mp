from sqlalchemy import Column, Integer, String, Text, DateTime, Float
from datetime import datetime
from app.core.database import Base

class Memory(Base):
    __tablename__ = "memories"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), index=True)
    description = Column(Text, nullable=True)
    ai_story = Column(Text, nullable=True)          # Compassionate, therapeutic narrative retelling
    date_occurred = Column(String(100), nullable=True) # e.g. "Summer 1984", "October 14, 2021"
    era = Column(String(100), nullable=True)           # e.g. "Early Childhood", "Youth & College", "Family Years", "Recent"
    location = Column(String(255), nullable=True)      # e.g. "Seattle Garden", "Munnar, Kerala"
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    category = Column(String(100), nullable=True)      # e.g. "Family", "Milestones", "Travel", "Daily Joy"
    image_url = Column(Text, nullable=True)            # Photo URL or static asset path
    audio_url = Column(Text, nullable=True)            # Voice recording URL or static audio asset path
    tagged_people = Column(String(255), nullable=True) # e.g. "Sarah, Abhijith, Hari"
    emotions = Column(String(100), nullable=True)       # e.g. "Joyful, Peaceful, Proud"
    created_at = Column(DateTime, default=datetime.utcnow)
