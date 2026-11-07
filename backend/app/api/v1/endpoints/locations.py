import math
from datetime import datetime, timedelta
from typing import List, Optional
from urllib.error import URLError
from urllib.parse import quote
from urllib.request import urlopen
import json
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.core.database import get_db
from app.models.location import Location, Geofence
from app.models.calendar import CalendarEvent
from app.models.memory import Memory
from app.schemas.location import (
    LocationCreate,
    LocationResponse,
    GeofenceCreate,
    GeofenceResponse,
    SafeZoneStatusResponse,
    ReturnRouteResponse,
    ReturnRoutePoint,
)

router = APIRouter(prefix="/locations", tags=["locations"])

@router.get("/markers")
def get_saved_markers(db: Session = Depends(get_db)):
    """Return map pins attached to calendar events and memories."""
    markers = []
    for event in db.query(CalendarEvent).filter(CalendarEvent.latitude.isnot(None), CalendarEvent.longitude.isnot(None)).all():
        markers.append({"source_type": "event", "id": event.id, "title": event.title, "location": event.location, "latitude": event.latitude, "longitude": event.longitude, "event_date": event.event_date})
    for memory in db.query(Memory).filter(Memory.latitude.isnot(None), Memory.longitude.isnot(None)).all():
        markers.append({"source_type": "memory", "id": memory.id, "title": memory.title, "location": memory.location, "latitude": memory.latitude, "longitude": memory.longitude, "date_occurred": memory.date_occurred})
    return markers

@router.delete("/markers/{source_type}/{source_id}")
def delete_saved_marker(source_type: str, source_id: int, db: Session = Depends(get_db)):
    """Remove a map pin while keeping its event or memory."""
    model = CalendarEvent if source_type == "event" else Memory if source_type == "memory" else None
    if model is None:
        raise HTTPException(status_code=400, detail="Marker type must be event or memory")
    record = db.query(model).filter(model.id == source_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Linked record not found")
    record.latitude = None
    record.longitude = None
    db.commit()
    return {"status": "deleted", "source_type": source_type, "id": source_id}

# Default Home coordinates: Maplewood Cottage, Seattle, WA
DEFAULT_HOME_LAT = 47.6205
DEFAULT_HOME_LNG = -122.3493
DEFAULT_RADIUS = 600.0  # 600 meters (~0.37 miles) safe-zone

def haversine_distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculates great-circle distance between two GPS points in meters."""
    R = 6371000.0  # Earth radius in meters
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = math.sin(d_phi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return R * c

def get_home_geofence(db: Session, user_id: str = "eleanor") -> Optional[Geofence]:
    """Retrieves active Safe-Zone Geofence perimeter settings without creating fake records."""
    return db.query(Geofence).filter(Geofence.user_id == user_id, Geofence.is_active == True).first()

@router.post("/log", response_model=LocationResponse)
def log_location(loc_in: LocationCreate, db: Session = Depends(get_db)):
    """Logs current GPS coordinates with timestamp and place address."""
    new_loc = Location(
        user_id=loc_in.user_id or "eleanor",
        latitude=loc_in.latitude,
        longitude=loc_in.longitude,
        address=loc_in.address or "Location Pin",
        timestamp=loc_in.timestamp or datetime.utcnow(),
    )
    db.add(new_loc)
    db.commit()
    db.refresh(new_loc)
    return new_loc

@router.get("/current", response_model=SafeZoneStatusResponse)
def get_current_location_and_status(user_id: str = "eleanor", db: Session = Depends(get_db)):
    """
    Returns latest GPS location, distance from Home geofence,
    and safe-zone breach alert status for caregivers.
    """
    home = get_home_geofence(db, user_id)
    latest_loc = (
        db.query(Location)
        .filter(Location.user_id == user_id)
        .order_by(Location.timestamp.desc(), Location.id.desc())
        .first()
    )

    if not home:
        return SafeZoneStatusResponse(
            current_location=LocationResponse.model_validate(latest_loc) if latest_loc else None,
            home_geofence=None,
            distance_meters=0.0,
            is_breached=False,
            status_level="safe",
            alert_message="No current location or safe-zone perimeter is configured yet." if not latest_loc else f"Current position logged at {latest_loc.address or 'coordinates'}.",
        )

    if not latest_loc:
        return SafeZoneStatusResponse(
            current_location=None,
            home_geofence=GeofenceResponse.model_validate(home),
            distance_meters=0.0,
            is_breached=False,
            status_level="safe",
            alert_message=f"Safe zone centered at {home.zone_name}. No current GPS coordinates recorded yet.",
        )

    dist = haversine_distance_meters(
        latest_loc.latitude, latest_loc.longitude,
        home.center_latitude, home.center_longitude
    )

    is_breached = dist > home.radius_meters
    if is_breached:
        excess = int(dist - home.radius_meters)
        status_level = "breach"
        alert_message = f"⚠️ PERIMETER BREACH: Patient is {int(dist)}m from home ({excess}m outside {home.zone_name} perimeter)!"
    elif dist > (home.radius_meters * 0.8):
        status_level = "warning"
        alert_message = f"Approaching perimeter edge ({int(dist)}m from home center)."
    else:
        status_level = "safe"
        alert_message = f"Safe inside {home.zone_name} ({int(dist)}m from center)."

    return SafeZoneStatusResponse(
        current_location=LocationResponse.model_validate(latest_loc),
        home_geofence=GeofenceResponse.model_validate(home),
        distance_meters=round(dist, 1),
        is_breached=is_breached,
        status_level=status_level,
        alert_message=alert_message,
    )

@router.get("/history", response_model=List[LocationResponse])
def get_location_history(
    date: Optional[str] = Query("today", description="'today', 'yesterday', 'all', or YYYY-MM-DD"),
    user_id: str = "eleanor",
    db: Session = Depends(get_db)
):
    """
    Returns historical locations in chronological order for date-based journey mapping.
    Enables Eleanor or caregivers to see 'Where was I yesterday?'.
    """
    query = db.query(Location).filter(Location.user_id == user_id)

    today = datetime.utcnow().date()

    if date == "today":
        start_dt = datetime.combine(today, datetime.min.time())
        end_dt = datetime.combine(today, datetime.max.time())
        query = query.filter(Location.timestamp >= start_dt, Location.timestamp <= end_dt)
    elif date == "yesterday":
        yest = today - timedelta(days=1)
        start_dt = datetime.combine(yest, datetime.min.time())
        end_dt = datetime.combine(yest, datetime.max.time())
        query = query.filter(Location.timestamp >= start_dt, Location.timestamp <= end_dt)
    elif date and date != "all":
        try:
            target_date = datetime.strptime(date, "%Y-%m-%d").date()
            start_dt = datetime.combine(target_date, datetime.min.time())
            end_dt = datetime.combine(target_date, datetime.max.time())
            query = query.filter(Location.timestamp >= start_dt, Location.timestamp <= end_dt)
        except ValueError:
            pass  # return all if unparseable

    results = query.order_by(Location.timestamp.asc(), Location.id.asc()).all()
    return results

@router.delete("/history")
def clear_location_history(
    date: Optional[str] = Query("today", description="'today', 'all', or YYYY-MM-DD"),
    user_id: str = "eleanor",
    db: Session = Depends(get_db)
):
    """
    Clears historical location points for a fresh live tracking session.
    """
    query = db.query(Location).filter(Location.user_id == user_id)
    today = datetime.utcnow().date()

    if date == "today":
        start_dt = datetime.combine(today, datetime.min.time())
        end_dt = datetime.combine(today, datetime.max.time())
        query = query.filter(Location.timestamp >= start_dt, Location.timestamp <= end_dt)
    elif date != "all":
        try:
            target_date = datetime.strptime(date, "%Y-%m-%d").date()
            start_dt = datetime.combine(target_date, datetime.min.time())
            end_dt = datetime.combine(target_date, datetime.max.time())
            query = query.filter(Location.timestamp >= start_dt, Location.timestamp <= end_dt)
        except ValueError:
            pass

    deleted_count = query.delete(synchronize_session=False)
    db.commit()
    return {"status": "cleared", "deleted_count": deleted_count, "date": date}

@router.get("/geofence", response_model=Optional[GeofenceResponse])
def get_geofence(user_id: str = "eleanor", db: Session = Depends(get_db)):
    """Retrieves active Safe-Zone Geofence perimeter settings."""
    return get_home_geofence(db, user_id)

@router.post("/geofence", response_model=GeofenceResponse)
def update_geofence(geo_in: GeofenceCreate, db: Session = Depends(get_db)):
    """Updates Safe-Zone Geofence center point and radius."""
    user_id = geo_in.user_id or "eleanor"
    geofence = get_home_geofence(db, user_id)
    if not geofence:
        geofence = Geofence(
            user_id=user_id,
            center_latitude=geo_in.center_latitude,
            center_longitude=geo_in.center_longitude,
            radius_meters=geo_in.radius_meters,
            zone_name=geo_in.zone_name or "Home",
            is_active=geo_in.is_active if geo_in.is_active is not None else True,
        )
        db.add(geofence)
    else:
        geofence.center_latitude = geo_in.center_latitude
        geofence.center_longitude = geo_in.center_longitude
        geofence.radius_meters = geo_in.radius_meters
        if geo_in.zone_name:
            geofence.zone_name = geo_in.zone_name
        if geo_in.is_active is not None:
            geofence.is_active = geo_in.is_active
    db.commit()
    db.refresh(geofence)
    return geofence

@router.get("/return-route", response_model=ReturnRouteResponse)
def get_return_home_route(
    user_id: str = "eleanor",
    origin_latitude: Optional[float] = Query(None, ge=-90, le=90),
    origin_longitude: Optional[float] = Query(None, ge=-180, le=180),
    db: Session = Depends(get_db),
):
    """
    Instant Visual Return-Home Navigation:
    Generates a real walking route and visual guidance
    from current position back to Home.
    """
    home = get_home_geofence(db, user_id)
    if not home:
        raise HTTPException(
            status_code=404,
            detail="No home safe-zone geofence configured yet.",
        )
    if (origin_latitude is None) != (origin_longitude is None):
        raise HTTPException(status_code=400, detail="Provide both origin latitude and longitude.")
    if origin_latitude is not None:
        cur_lat, cur_lng = origin_latitude, origin_longitude
        cur_addr = "Debug Route Start"
    else:
        latest_loc = (
            db.query(Location)
            .filter(Location.user_id == user_id)
            .order_by(Location.timestamp.desc(), Location.id.desc())
            .first()
        )
        if not latest_loc:
            raise HTTPException(status_code=404, detail="No current location recorded yet.")
        cur_lat, cur_lng = latest_loc.latitude, latest_loc.longitude
        cur_addr = latest_loc.address or "Current Location"

    home_lat, home_lng = home.center_latitude, home.center_longitude
    coordinates = quote(f"{cur_lng},{cur_lat};{home_lng},{home_lat}", safe=",;")
    route_url = (
        "https://routing.openstreetmap.de/routed-foot/route/v1/foot/"
        f"{coordinates}?overview=full&geometries=geojson&steps=true"
    )
    try:
        with urlopen(route_url, timeout=8) as response:
            route_result = json.loads(response.read().decode("utf-8"))
    except (URLError, TimeoutError, ValueError) as exc:
        raise HTTPException(status_code=502, detail="The walking route service is unavailable. Please try again.") from exc
    if route_result.get("code") != "Ok" or not route_result.get("routes"):
        raise HTTPException(status_code=502, detail="No walking route could be found between this point and home.")

    route = route_result["routes"][0]
    polyline = [[point[1], point[0]] for point in route["geometry"]["coordinates"]]
    snapped_start = route_result.get("waypoints", [{}])[0].get("location", [cur_lng, cur_lat])
    cur_lng, cur_lat = snapped_start
    waypoints = [
        ReturnRoutePoint(
            latitude=cur_lat,
            longitude=cur_lng,
            step_label=f"Start: You are at {cur_addr}",
        )
    ]
    for leg in route.get("legs", []):
        for step in leg.get("steps", []):
            maneuver = step.get("maneuver", {})
            location = maneuver.get("location")
            action = str(maneuver.get("type", "Continue")).replace("_", " ").capitalize()
            modifier = maneuver.get("modifier")
            if modifier:
                action += f" {modifier}"
            street = step.get("name") or "the path"
            distance = step.get("distance", 0)
            distance_label = f" for {round(distance)} meters" if distance >= 20 else ""
            label = f"{action} onto {street}{distance_label}"
            if location:
                waypoints.append(ReturnRoutePoint(latitude=location[1], longitude=location[0], step_label=label))
    waypoints.append(
        ReturnRoutePoint(
            latitude=home_lat,
            longitude=home_lng,
            step_label=f"Destination: {home.zone_name} (You are safe at home!)",
        )
    )

    return ReturnRouteResponse(
        origin={"latitude": cur_lat, "longitude": cur_lng, "address": cur_addr},
        destination={"latitude": home_lat, "longitude": home_lng, "address": home.zone_name},
        distance_meters=round(route["distance"], 1),
        estimated_walk_minutes=max(1, round(route["duration"] / 60)),
        waypoints=waypoints,
        polyline=polyline,
    )
