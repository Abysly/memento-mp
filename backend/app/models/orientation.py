from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime
from datetime import datetime
from app.core.database import Base

class PatientProfile(Base):
    __tablename__ = "patient_profile"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), default="Eleanor Vance")
    preferred_name = Column(String(100), default="Eleanor")
    home_address = Column(String(255), default="Maplewood Cottage, Room 14B, Seattle, WA")
    room_details = Column(String(255), default="Corner room overlooking the maple tree and bird feeder")
    emergency_contact_name = Column(String(100), default="Sarah Vance (Daughter)")
    emergency_contact_phone = Column(String(50), default="(555) 234-5678")
    emergency_contact_relation = Column(String(100), default="Daughter")
    caregiver_note = Column(Text, default="Good morning Eleanor! Today is a bright and beautiful day. Sarah is coming to visit at 2:00 PM with your favorite chamomile tea. You are safe, loved, and at home.")
    avatar_url = Column(String(500), default="https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80")
    diagnosis_stage = Column(String(100), default="Mild Cognitive Impairment")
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
