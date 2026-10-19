from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List

class LocationBase(BaseModel):
    latitude: float
    longitude: float
    address: Optional[str] = None
    user_id: Optional[str] = "eleanor"
    timestamp: Optional[datetime] = None

class LocationCreate(LocationBase):
    pass

class LocationResponse(LocationBase):
    id: int
    timestamp: datetime

    class Config:
        from_attributes = True

class GeofenceBase(BaseModel):
    center_latitude: float
    center_longitude: float
    radius_meters: float = 500.0
    zone_name: str = "Home - Maplewood Cottage"
    user_id: Optional[str] = "eleanor"
    is_active: bool = True

class GeofenceCreate(GeofenceBase):
    pass

class GeofenceResponse(GeofenceBase):
    id: int

    class Config:
        from_attributes = True

class SafeZoneStatusResponse(BaseModel):
    current_location: Optional[LocationResponse] = None
    home_geofence: Optional[GeofenceResponse] = None
    distance_meters: float
    is_breached: bool
    status_level: str  # "safe" | "warning" | "breach"
    alert_message: str

class ReturnRoutePoint(BaseModel):
    latitude: float
    longitude: float
    step_label: str

class ReturnRouteResponse(BaseModel):
    origin: dict
    destination: dict
    distance_meters: float
    estimated_walk_minutes: int
    waypoints: List[ReturnRoutePoint]
    polyline: List[List[float]]
