import io
import json
import urllib.request
import urllib.parse
from datetime import datetime
from PIL import Image, ExifTags

def _convert_rational_to_float(val):
    """Safely converts a rational tuple or IFDRational to float."""
    if val is None:
        return 0.0
    if hasattr(val, 'numerator') and hasattr(val, 'denominator'):
        return float(val.numerator) / float(val.denominator) if val.denominator != 0 else 0.0
    if isinstance(val, (tuple, list)) and len(val) == 2:
        return float(val[0]) / float(val[1]) if val[1] != 0 else float(val[0])
    try:
        return float(val)
    except (TypeError, ValueError):
        return 0.0

def _dms_to_decimal(dms_values, ref):
    """Converts (degrees, minutes, seconds) to decimal degrees with sign based on reference."""
    if not dms_values or len(dms_values) < 3:
        return None
    deg = _convert_rational_to_float(dms_values[0])
    minutes = _convert_rational_to_float(dms_values[1])
    sec = _convert_rational_to_float(dms_values[2])

    decimal = deg + (minutes / 60.0) + (sec / 3600.0)
    if ref in ['S', 'W', 's', 'w']:
        decimal = -decimal
    return round(decimal, 6)

def _get_era_for_year(year: int) -> str:
    """Maps a photo year to one of Memento's senior-comfort time eras."""
    if year >= 2025:
        return "This Week & Recent Days"
    elif year >= 2010:
        return "Golden Years"
    elif year >= 1980:
        return "Family Years"
    elif year >= 1960:
        return "Youth & Independence"
    else:
        return "Early Childhood"

def _reverse_geocode_coords(lat: float, lon: float) -> str:
    """
    Attempts a gentle reverse-geocode using OpenStreetMap Nominatim with a short timeout.
    Falls back gracefully to formatted coordinates if network or rate limit fails.
    """
    try:
        url = f"https://nominatim.openstreetmap.org/reverse?lat={lat}&lon={lon}&format=json&zoom=10"
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "MementoCognitiveCareApp/1.0 (memento-memory-care)"}
        )
        with urllib.request.urlopen(req, timeout=2.0) as resp:
            if resp.status == 200:
                data = json.loads(resp.read().decode("utf-8"))
                address = data.get("address", {})
                parts = []
                # Extract most meaningful neighborhood / city / state
                city = address.get("city") or address.get("town") or address.get("village") or address.get("county")
                state = address.get("state")
                country = address.get("country")
                if city:
                    parts.append(city)
                if state and state != city:
                    parts.append(state)
                elif country:
                    parts.append(country)

                if parts:
                    return ", ".join(parts)
    except Exception:
        pass

    # Fallback to readable coordinates
    lat_dir = "N" if lat >= 0 else "S"
    lon_dir = "E" if lon >= 0 else "W"
    return f"{abs(lat):.3f}° {lat_dir}, {abs(lon):.3f}° {lon_dir}"

class ExifService:
    @staticmethod
    def extract_exif_metadata(image_bytes: bytes) -> dict:
        """
        Extracts timestamp, era, GPS coordinates, and camera info from image bytes.
        Returns a rich metadata dictionary for caregivers and memory preservation.
        """
        result = {
            "has_exif": False,
            "date_occurred": None,
            "year": None,
            "era": None,
            "location": None,
            "latitude": None,
            "longitude": None,
            "camera_model": None,
            "raw_timestamp": None,
        }

        try:
            image = Image.open(io.BytesIO(image_bytes))
            exif_obj = image.getexif()
            if not exif_obj:
                return result

            # Read EXIF sub-IFDs if available
            exif_ifd = {}
            gps_ifd = {}

            # Attempt to retrieve Exif IFD and GPS IFD (supported in modern Pillow)
            try:
                exif_ifd = exif_obj.get_ifd(ExifTags.IFD.Exif)
            except Exception:
                # Fallback tag 0x8769
                exif_ifd = exif_obj.get(0x8769, {})

            try:
                gps_ifd = exif_obj.get_ifd(ExifTags.IFD.GPSInfo)
            except Exception:
                # Fallback tag 0x8825
                gps_ifd = exif_obj.get(0x8825, {})

            # 1. Camera Details
            make = exif_obj.get(271)  # Make
            model = exif_obj.get(272) # Model
            if make or model:
                camera_parts = []
                if make:
                    camera_parts.append(str(make).strip())
                if model and str(model).strip() not in (make or ""):
                    camera_parts.append(str(model).strip())
                result["camera_model"] = " ".join(camera_parts)

            # 2. Date Extraction (DateTimeOriginal, DateTimeDigitized, or top-level DateTime)
            date_raw = (
                exif_ifd.get(36867) or  # DateTimeOriginal
                exif_ifd.get(36868) or  # DateTimeDigitized
                exif_obj.get(306)       # DateTime
            )

            if date_raw:
                date_str = str(date_raw).strip()
                parsed_dt = None
                # Standard EXIF format is 'YYYY:MM:DD HH:MM:SS'
                for fmt in ("%Y:%m:%d %H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y:%m:%d", "%Y-%m-%d"):
                    try:
                        parsed_dt = datetime.strptime(date_str[:19], fmt)
                        break
                    except ValueError:
                        continue

                if parsed_dt:
                    result["has_exif"] = True
                    result["raw_timestamp"] = parsed_dt.isoformat()
                    result["year"] = parsed_dt.year
                    result["era"] = _get_era_for_year(parsed_dt.year)
                    # Pretty human-readable date for Eleanor e.g. "October 14, 1994"
                    result["date_occurred"] = parsed_dt.strftime("%B %d, %Y")

            # 3. GPS Coordinates & Location Extraction
            if gps_ifd:
                # GPS Latitude and Longitude tags:
                # 1: GPSLatitudeRef, 2: GPSLatitude, 3: GPSLongitudeRef, 4: GPSLongitude
                lat_ref = gps_ifd.get(1) or gps_ifd.get("GPSLatitudeRef")
                lat_val = gps_ifd.get(2) or gps_ifd.get("GPSLatitude")
                lon_ref = gps_ifd.get(3) or gps_ifd.get("GPSLongitudeRef")
                lon_val = gps_ifd.get(4) or gps_ifd.get("GPSLongitude")

                if lat_val and lon_val:
                    lat = _dms_to_decimal(lat_val, lat_ref)
                    lon = _dms_to_decimal(lon_val, lon_ref)

                    if lat is not None and lon is not None:
                        result["has_exif"] = True
                        result["latitude"] = lat
                        result["longitude"] = lon
                        result["location"] = _reverse_geocode_coords(lat, lon)

        except Exception as e:
            print(f"EXIF extraction error (handled gracefully): {e}")

        return result

exif_service = ExifService()
