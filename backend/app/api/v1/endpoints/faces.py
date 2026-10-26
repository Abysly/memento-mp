import os
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.services.face_service import face_service, TEST_IMAGES_DIR

from app.services.face_detector import assert_face_detected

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
    image_bytes = None

    if file and file.filename:
        image_bytes = await file.read()
        assert_face_detected(
            image_bytes,
            error_message="No face detected in the uploaded photo. Please upload a clear photo showing a face."
        )
    elif sample_filename:
        sample_path = os.path.join(TEST_IMAGES_DIR, sample_filename)
        if not os.path.exists(sample_path):
            raise HTTPException(status_code=404, detail=f"Sample file {sample_filename} not found.")
        with open(sample_path, "rb") as f:
            image_bytes = f.read()
        assert_face_detected(
            image_bytes,
            error_message="No face detected in this sample photo."
        )
    else:
        raise HTTPException(status_code=400, detail="Must provide either an uploaded file or sample_filename.")

    try:
        results = face_service.recognize_faces(image_bytes, db=db)
        if results.get("total_faces", 0) == 0:
            raise HTTPException(
                status_code=400,
                detail="No face detected in the uploaded photo. Please upload a clear photo showing a face."
            )
        return results
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Face recognition error: {str(e)}")

