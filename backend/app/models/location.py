from sqlalchemy import Column, Integer, Float, String, DateTime, Boolean
from datetime import datetime
from app.core.database import Base

class Location(Base):
    __tablename__ = "locations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(50), default="eleanor", index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    address = Column(String(255), nullable=True)

class Geofence(Base):
    __tablename__ = "geofences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(50), default="eleanor", index=True)
    center_latitude = Column(Float, nullable=False)
    center_longitude = Column(Float, nullable=False)
    radius_meters = Column(Float, default=500.0)
    zone_name = Column(String(100), default="Home - Maplewood Cottage")
    is_active = Column(Boolean, default=True)
