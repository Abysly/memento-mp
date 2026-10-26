from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint

from app.core.database import Base


class MoodCheckIn(Base):
    __tablename__ = "mood_checkins"
    __table_args__ = (UniqueConstraint("patient_id", "date_str", name="uq_mood_checkin_patient_date"),)

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patient_profile.id"), nullable=False, index=True)
    date_str = Column(String(10), nullable=False, index=True)
    mood = Column(Integer, nullable=False)  # 1 (lowest) to 5 (highest)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
