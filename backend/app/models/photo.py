from datetime import datetime

from sqlalchemy import Column, DateTime, Integer, String

from app.core.database import Base


class PhotoUpload(Base):
    __tablename__ = "photo_uploads"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False, unique=True)
    album = Column(String(50), nullable=False, default="Uploads")
    captured_at = Column(String(30), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
