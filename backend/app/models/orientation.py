from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime
from datetime import datetime
from app.core.database import Base

class PatientProfile(Base):
    __tablename__ = "patient_profile"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), nullable=True)
    preferred_name = Column(String(100), nullable=True)
    gender = Column(String(50), nullable=True)          # e.g. "Male", "Female", "Non-Binary", "Other"
    date_of_birth = Column(String(50), nullable=True)   # e.g. "2004-05-14"
    age = Column(Integer, nullable=True)                # e.g. 22
    home_address = Column(String(255), nullable=True)
    room_details = Column(String(255), nullable=True)
    emergency_contact_name = Column(String(100), nullable=True)
    emergency_contact_phone = Column(String(50), nullable=True)
    emergency_contact_relation = Column(String(100), nullable=True)
    caregiver_note = Column(Text, nullable=True)
    avatar_url = Column(String(500), nullable=True)
    diagnosis_stage = Column(String(100), nullable=True, default="Cognitive Support")
    is_active = Column(Boolean, default=True)
    enabled_features = Column(Text, default='{"today":true,"memories":true,"people":true,"journey":true,"scanner":true,"companion":true,"games":true,"addMemory":true,"voice":true,"reassurance":true}')
    created_at = Column(DateTime, default=datetime.utcnow)

class DailyRoutine(Base):
    __tablename__ = "daily_routines"

    id = Column(Integer, primary_key=True, index=True)
    time_str = Column(String(50))   # e.g. "9:00 AM"
    title = Column(String(150))     # e.g. "Morning Breakfast & Heart Medication"
    description = Column(String(255), nullable=True) # e.g. "Warm oatmeal with blueberries at the dining table"
    completed = Column(Boolean, default=False)
    order = Column(Integer, default=0)
