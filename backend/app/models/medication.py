from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey
from datetime import datetime
from app.core.database import Base

class Medication(Base):
    __tablename__ = "medications"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patient_profile.id"), nullable=True, index=True)
    user_id = Column(String(50), nullable=True, default=None, index=True)
    name = Column(String(120), index=True)              # e.g. "Donepezil (Aricept)"
    purpose = Column(String(150), nullable=True)        # e.g. "Memory & Cognitive Clarity"
    dosage = Column(String(50), nullable=True)          # e.g. "10 mg"
    pill_type = Column(String(50), default="tablet")    # "tablet", "capsule", "liquid", "drops"
    pill_color = Column(String(50), nullable=True)      # "blue", "white", "yellow", "pink", "orange"
    time_of_day = Column(String(50), default="Morning") # "Morning", "Afternoon", "Evening", "Bedtime"
    scheduled_time = Column(String(50), default="8:30 AM")
    with_food = Column(Boolean, default=True)           # e.g. True: "Take with meal"
    instructions = Column(Text, nullable=True)          # e.g. "Take 1 blue tablet with a full glass of water after breakfast."
    prescribed_by = Column(String(100), nullable=True, default=None)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class MedicationLog(Base):
    __tablename__ = "medication_logs"

    id = Column(Integer, primary_key=True, index=True)
    medication_id = Column(Integer, ForeignKey("medications.id"), index=True)
    date_str = Column(String(20), index=True)           # e.g. "2026-09-10"
    status = Column(String(50), default="taken")        # "taken", "skipped", "pending"
    taken_at = Column(DateTime, default=datetime.utcnow)
    logged_by = Column(String(50), default="patient")   # "patient", "caregiver"
