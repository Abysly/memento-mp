import uuid
from datetime import date, datetime
from pathlib import Path

import cv2
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.calendar import CalendarEvent
from app.models.memory import Memory
from app.models.person import Person
from app.models.photo import PhotoUpload
from app.services.face_service import BASE_DIR
from app.services.memento_recognition import UPLOADS_DIR as FACE_UPLOADS_DIR, load_store

router = APIRouter(prefix="/photos", tags=["photos"])
PHOTO_UPLOADS_DIR = Path(BASE_DIR) / "ai_tests" / "uploads"
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


def _date_value(value):
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if not value:
        return None
    text = str(value).strip()
    try:
        return datetime.fromisoformat(text.replace("Z", "+00:00")).date().isoformat()
    except ValueError:
        try:
            return date.fromisoformat(text[:10]).isoformat()
        except ValueError:
            return None


def _photo(key, url, source, title, happened_at=None, uploaded_at=None, album=None):
    return {
        "id": key,
        "url": url,
        "source": source,
        "title": title or "Photo",
        "date": _date_value(happened_at) or _date_value(uploaded_at),
        "album": album or source,
    }


@router.get("/")
def list_photos(db: Session = Depends(get_db)):
    photos = []
    seen = set()

    def add(item):
        if not item["url"] or item["url"] in seen:
            return
        seen.add(item["url"])
        photos.append(item)

    for person in db.query(Person).all():
        if person.photo_url:
            add(_photo(f"person-{person.id}", person.photo_url, "loved_one", person.name, person.created_at, album="Loved ones"))

    for memory in db.query(Memory).all():
        if memory.image_url:
            add(_photo(f"memory-{memory.id}", memory.image_url, "memory", memory.title, memory.date_occurred, memory.created_at, album=memory.category or "Memories"))

    for upload in db.query(PhotoUpload).all():
        filename = Path(upload.filename or "").name
        upload_path = (PHOTO_UPLOADS_DIR / filename).resolve()
        if (
            not filename
            or filename != upload.filename
            or upload_path.parent != PHOTO_UPLOADS_DIR.resolve()
            or not upload_path.is_file()
        ):
            # A deleted profile or removed media file can leave an upload row behind.
            # Do not surface that orphan as a broken thumbnail in the photo library.
            continue

        photo = _photo(f"upload-{upload.id}", f"/static/uploads/{filename}", "upload", filename, upload.captured_at, upload.created_at, upload.album)
        photo["upload_id"] = upload.id
        add(photo)

    store = load_store()
    identities = {entry.get("id"): entry for entry in store.get("people", [])}
    scanner_photos = {}
    for face in store.get("processed_faces", []):
        image_path = Path(face.get("image_path", ""))
        filename = image_path.name
        resolved = (FACE_UPLOADS_DIR / filename).resolve()
        if not filename or resolved.parent != FACE_UPLOADS_DIR.resolve() or not resolved.is_file():
            continue
        try:
            uploaded_at = datetime.fromtimestamp(resolved.stat().st_mtime)
        except OSError:
            uploaded_at = None
        url = f"/api/v1/recognition/images/{filename}"
        item = scanner_photos.get(url)
        if item is None:
            image = cv2.imread(str(resolved))
            height, width = image.shape[:2] if image is not None else (None, None)
            item = _photo(f"scan-{filename}", url, "face_scan", "Face scanner photo", uploaded_at=uploaded_at, album="Face scanner")
            item.update({"faces": [], "image_width": width, "image_height": height})
            add(item)
            scanner_photos[url] = item

        review = face.get("review_result") or {}
        recognition_id = face.get("confirmed_person_id") or review.get("confirmed_person_id") or review.get("suggested_person_id")
        identity = identities.get(recognition_id) or {}
        if review.get("is_patient") or identity.get("is_patient"):
            name = "You"
        elif review.get("status") == "confirmed" or face.get("confirmed_person_id"):
            name = review.get("confirmed_name") or identity.get("name") or "Confirmed"
        elif review.get("status") == "suggested_match":
            name = f"Suggested: {review.get('suggested_name') or identity.get('name') or 'Match'}"
        else:
            name = "Unidentified"
        bbox = face.get("bbox")
        if isinstance(bbox, (list, tuple)) and len(bbox) == 4 and item.get("image_width") and item.get("image_height"):
            x1, y1, x2, y2 = bbox
            item["faces"].append({
                "name": name,
                "bbox": [x1, y1, x2, y2],
                "is_confirmed": bool(face.get("confirmed_person_id") or review.get("status") == "confirmed"),
            })

    # Birthday moments include memories tagged by name/category and photos taken
    # on the date of a recorded birthday event (annual events match month/day).
    birthday_dates = []
    for event in db.query(CalendarEvent).all():
        if "birthday" in f"{event.title or ''} {event.category or ''}".casefold():
            birthday = _date_value(event.event_date)
            if birthday:
                birthday_dates.append((birthday[5:], birthday))
    for item in photos:
        birthday_text = f"{item['title']} {item['album']}".casefold()
        photo_date = item.get("date")
        if "birthday" in birthday_text or (photo_date and any(
            photo_date == full_date or (month_day == photo_date[5:] and month_day)
            for month_day, full_date in birthday_dates
        )):
            item["is_birthday"] = True

    photos.sort(key=lambda item: item.get("date") or "0000-00-00", reverse=True)
    return {"photos": photos}


@router.post("/upload")
async def upload_photos(
    files: list[UploadFile] = File(...),
    album: str = Form("Uploads"),
    captured_at: str | None = Form(None),
    db: Session = Depends(get_db),
):
    if not files:
        raise HTTPException(status_code=400, detail="Choose at least one photo to upload.")
    if captured_at:
        try:
            date.fromisoformat(captured_at)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Photo date must use YYYY-MM-DD format.") from exc
    unsupported = [
        Path(upload.filename or "photo.jpg").suffix.lower()
        for upload in files
        if Path(upload.filename or "photo.jpg").suffix.lower() not in ALLOWED_EXTENSIONS
    ]
    if unsupported:
        raise HTTPException(status_code=415, detail=f"Unsupported photo type: {unsupported[0] or 'unknown'}")

    PHOTO_UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    clean_album = album.strip()[:50] or "Uploads"
    created = []
    for upload in files:
        suffix = Path(upload.filename or "photo.jpg").suffix.lower()
        filename = f"gallery_{uuid.uuid4().hex}{suffix}"
        destination = PHOTO_UPLOADS_DIR / filename
        try:
            with destination.open("wb") as output:
                while chunk := await upload.read(1024 * 1024):
                    output.write(chunk)
        except Exception:
            destination.unlink(missing_ok=True)
            raise
        record = PhotoUpload(filename=filename, album=clean_album, captured_at=captured_at)
        db.add(record)
        created.append(record)

    db.commit()
    for record in created:
        db.refresh(record)
    return {"uploaded": len(created), "album": clean_album}


@router.delete("/{photo_id}")
def delete_uploaded_photo(photo_id: int, db: Session = Depends(get_db)):
    """Delete only a photo uploaded directly into the Photo Library."""
    record = db.query(PhotoUpload).filter(PhotoUpload.id == photo_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Uploaded photo not found.")

    filename = Path(record.filename).name
    photo_path = (PHOTO_UPLOADS_DIR / filename).resolve()
    if filename != record.filename or photo_path.parent != PHOTO_UPLOADS_DIR.resolve():
        raise HTTPException(status_code=400, detail="Invalid uploaded photo path.")
    try:
        if photo_path.exists():
            photo_path.unlink()
    except OSError as exc:
        raise HTTPException(status_code=500, detail="Could not delete the uploaded photo file.") from exc

    db.delete(record)
    db.commit()
    return {"status": "deleted", "id": photo_id}
