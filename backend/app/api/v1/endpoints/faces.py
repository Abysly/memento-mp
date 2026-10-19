import os
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.services.face_service import face_service, TEST_IMAGES_DIR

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
    """
    image_bytes = None

    if file and file.filename:
        image_bytes = await file.read()
    elif sample_filename:
        sample_path = os.path.join(TEST_IMAGES_DIR, sample_filename)
        if not os.path.exists(sample_path):
            raise HTTPException(status_code=404, detail=f"Sample file {sample_filename} not found.")
        with open(sample_path, "rb") as f:
            image_bytes = f.read()
    else:
        raise HTTPException(status_code=400, detail="Must provide either an uploaded file or sample_filename.")

    try:
        results = face_service.recognize_faces(image_bytes, db=db)
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Face recognition error: {str(e)}")
