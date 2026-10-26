import os
import base64
import io
import tempfile
from pathlib import Path
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from sqlalchemy.orm import Session
from PIL import Image, ImageDraw, ImageFont, ImageOps
from app.core.database import get_db
from app.services.face_service import face_service, TEST_IMAGES_DIR
from app.services.memento_recognition import UPLOADS_DIR, load_store
from app.services.recognition_engine import get_engine
from app.models.person import Person
from app.models.orientation import PatientProfile

router = APIRouter(prefix="/faces", tags=["faces"])

@router.get("/sample-images")
def list_sample_images():
    """Returns sample photos from ai_tests that can be analyzed in one click."""
    images = face_service.get_sample_images()
    return [{"filename": img, "url": f"/static/test_images/{img}"} for img in images]

@router.post("/recognize")
async def recognize_face(
    file: UploadFile = File(None),
    sample_filename: str = Form(None),
    db: Session = Depends(get_db)
):
    """
    Process an uploaded photo OR a selected sample photo, run face detection & recognition,
    and return bounding boxes, labels, confidence, and person information.
    Rejects with HTTP 400 if no face is detected in the uploaded photo.
    """
    temporary_path = None
    if file and file.filename:
        image_bytes = await file.read()
    elif sample_filename:
        sample_path = os.path.join(TEST_IMAGES_DIR, os.path.basename(sample_filename))
        if not os.path.exists(sample_path):
            raise HTTPException(status_code=404, detail=f"Sample file {sample_filename} not found.")
        with open(sample_path, "rb") as f:
            image_bytes = f.read()
    else:
        raise HTTPException(status_code=400, detail="Must provide either an uploaded file or sample_filename.")

    try:
        image = ImageOps.exif_transpose(Image.open(io.BytesIO(image_bytes))).convert("RGB")
        UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(suffix=".jpg", dir=UPLOADS_DIR, delete=False) as temp_file:
            temporary_path = Path(temp_file.name)
        image.save(temporary_path, format="JPEG", quality=95)

        engine = get_engine()
        detected = engine.detect_faces(temporary_path)
        if not detected:
            raise HTTPException(
                status_code=400,
                detail="No face detected in the uploaded photo. Please upload a clear photo showing a face."
            )

        store = load_store()
        draw = ImageDraw.Draw(image)
        width, height = image.size
        try:
            font = ImageFont.truetype("arial.ttf", size=max(18, int(width * 0.025)))
        except Exception:
            font = ImageFont.load_default()

        detected_faces = []
        patient_profile = db.query(PatientProfile).filter(PatientProfile.is_active == True).first() if db else None
        for index, face in enumerate(detected):
            match = engine._match_known_people(face["embedding"], store)
            is_match = bool(match and match["score"] >= engine.match_threshold)
            name = match["name"] if is_match else "Unknown"
            relationship = "Unidentified Face"
            person_info = None

            if is_match:
                stored_person = next((person for person in store.get("people", []) if person["id"] == match["person_id"]), {})
                if match.get("is_patient"):
                    name = (
                        (patient_profile.preferred_name if patient_profile else None)
                        or (patient_profile.full_name if patient_profile and patient_profile.full_name else None)
                        or match["name"]
                    )
                    relationship = "Self"
                else:
                    relationship = stored_person.get("relationship") or "Loved One"
                person = db.query(Person).filter(Person.name.ilike(name)).first() if db else None
                person_info = {
                    "id": person.id if person else match["person_id"],
                    "name": name,
                    "relationship": "Self" if match.get("is_patient") else (person.relationship if person and person.relationship else relationship),
                    "bio": person.bio if person else f"A familiar loved one ({name}). They care for you deeply.",
                    "key_memories_summary": person.key_memories_summary if person else "",
                    "phone_number": person.phone_number if person else None,
                    "last_seen": person.last_seen if person else None,
                }
                relationship = person_info["relationship"]

            left, top, right, bottom = face["bbox"]
            color = (16, 185, 129) if is_match else (239, 68, 68)
            label = f"{name} • {relationship}" if is_match else "Unidentified Face"
            draw.rectangle([left, top, right, bottom], outline=color, width=5)
            text_box = draw.textbbox((left, max(0, top - 28)), label, font=font)
            draw.rectangle([text_box[0] - 6, text_box[1] - 6, text_box[2] + 6, text_box[3] + 6], fill=color)
            draw.text((left, max(0, top - 28)), label, fill=(255, 255, 255), font=font)

            detected_faces.append({
                "face_index": index + 1,
                "name": name,
                "relationship": relationship,
                "confidence": round(float(match["score"]), 2) if is_match else 0.0,
                "similarity": round(float(match["score"]), 4) if is_match else None,
                "box": {"top": top, "right": right, "bottom": bottom, "left": left},
                "person": person_info,
            })

        output = io.BytesIO()
        image.save(output, format="JPEG", quality=85)
        return {
            "total_faces": len(detected_faces),
            "detected_faces": detected_faces,
            "annotated_image": f"data:image/jpeg;base64,{base64.b64encode(output.getvalue()).decode('utf-8')}",
            "width": width,
            "height": height,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Face recognition error: {str(e)}")
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink(missing_ok=True)

