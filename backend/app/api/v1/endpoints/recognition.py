"""
Face-recognition API endpoints.

All routes live under /api/v1/recognition/.
Uploaded images are written to disk so the engine can read them as files.
Raw embeddings are never returned to the frontend.
"""

from __future__ import annotations

import hashlib
import io
import logging
import shutil
import uuid
from pathlib import Path

import cv2
import numpy as np
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session
from PIL import Image

from app.services.memento_recognition import SUPPORTED_EXTENSIONS, UPLOADS_DIR, load_store, save_store
from app.services.recognition_engine import get_engine
from app.services.face_detector import assert_face_detected
from app.core.database import get_db
from app.models.person import Person

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/recognition", tags=["face-recognition"])


# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────

def _save_upload(upload: UploadFile) -> Path:
    """
    Validate and persist an uploaded image to the uploads directory.
    Returns the saved file path.
    """
    suffix = Path(upload.filename or "photo.jpg").suffix.lower()
    if suffix not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported image type: {suffix!r}. "
            f"Allowed: {', '.join(sorted(SUPPORTED_EXTENSIONS))}",
        )

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    dest = UPLOADS_DIR / f"{uuid.uuid4().hex}{suffix}"

    with dest.open("wb") as fh:
        shutil.copyfileobj(upload.file, fh)

    return dest


def _face_crop_jpeg(image_path: str | Path, bbox: list[int]) -> bytes | None:
    """
    Return a tight JPEG crop of the face region (with 20 % padding).
    Returns None if the image cannot be opened.
    """
    try:
        img = cv2.imread(str(image_path))
        if img is None:
            return None

        h, w = img.shape[:2]
        x1, y1, x2, y2 = bbox
        pad_x = max(0, int((x2 - x1) * 0.20))
        pad_y = max(0, int((y2 - y1) * 0.20))
        x1 = max(0, x1 - pad_x)
        y1 = max(0, y1 - pad_y)
        x2 = min(w, x2 + pad_x)
        y2 = min(h, y2 + pad_y)

        crop = img[y1:y2, x1:x2]
        success, buf = cv2.imencode(".jpg", crop, [cv2.IMWRITE_JPEG_QUALITY, 85])
        if not success:
            return None
        return bytes(buf)
    except Exception as exc:
        logger.warning("face crop failed: %s", exc)
        return None


def _engine_or_503():
    """Return the engine or raise 503 if unavailable."""
    try:
        return get_engine()
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


# ─────────────────────────────────────────────
# Photo upload & processing
# ─────────────────────────────────────────────

@router.post("/upload")
async def upload_and_process(files: list[UploadFile] = File(...)):
    """
    Upload one or more photographs, detect faces, match against known
    identities, and cluster unknowns.  Returns per-face review items.

    Uploaded files are saved to the server; the engine reads them from disk.
    """
    if not files:
        raise HTTPException(status_code=400, detail="No files provided.")

    engine = _engine_or_503()
    saved_paths: list[Path] = []

    for upload in files:
        try:
            content = await upload.read()
            assert_face_detected(
                content,
                error_message=f"No face detected in '{upload.filename or 'uploaded photo'}'. Please upload photos with visible faces."
            )
            await upload.seek(0)
            path = _save_upload(upload)
            saved_paths.append(path)
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    if not saved_paths:
        raise HTTPException(status_code=400, detail="No valid files were saved.")

    try:
        result = engine.process_photos(saved_paths)
    except Exception as exc:
        logger.exception("process_photos failed")
        raise HTTPException(status_code=500, detail=f"Processing error: {exc}") from exc

    # Strip absolute paths from results — return only the filename.
    for item in result.get("results", []):
        item["image_filename"] = Path(item.get("image_path", "")).name
        item.pop("image_path", None)
        item.pop("embedding", None)

    for err in result.get("errors", []):
        err["image_filename"] = Path(err.get("image_path", "")).name
        err.pop("image_path", None)

    return result


# ─────────────────────────────────────────────
# Face review list & face crop
# ─────────────────────────────────────────────

@router.get("/faces/pending")
def list_pending_faces():
    """List all faces awaiting caregiver review (no embeddings exposed)."""
    engine = _engine_or_503()
    try:
        faces = engine.list_faces_for_review()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    # Strip absolute paths
    for face in faces:
        face["image_filename"] = Path(face.get("image_path", "")).name
        face.pop("image_path", None)

    return faces


@router.get("/faces/{face_id}/crop")
def get_face_crop(face_id: str):
    """
    Return a tight JPEG crop of a specific face for display in the React UI.
    Embeddings are never included.
    """
    engine = _engine_or_503()

    from app.services.memento_recognition import load_store
    store = load_store()

    face = next(
        (f for f in store["processed_faces"] if f["id"] == face_id), None
    )
    if face is None:
        raise HTTPException(status_code=404, detail="Face not found.")

    jpeg = _face_crop_jpeg(face["image_path"], face["bbox"])
    if jpeg is None:
        raise HTTPException(status_code=404, detail="Face image unavailable.")

    return Response(content=jpeg, media_type="image/jpeg")


# ─────────────────────────────────────────────
# Known people list
# ─────────────────────────────────────────────

@router.get("/people")
def list_known_people():
    """Return all registered identities (no embeddings)."""
    engine = _engine_or_503()
    try:
        return engine.list_people()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.delete("/store")
def reset_recognition_store(db: Session = Depends(get_db)):
    """Clear face identities and scanned-photo history, preserving loved-one profiles."""
    store = load_store()
    faces_cleared = len(store.get("processed_faces", []))
    identities_cleared = len(store.get("people", []))
    linked_ids = [person.get("id") for person in store.get("people", []) if person.get("id")]
    linked_profiles = db.query(Person).filter(Person.recognition_person_id.in_(linked_ids)).all() if linked_ids else []
    for profile in linked_profiles:
        profile.recognition_person_id = None
        if (profile.photo_url or "").startswith("/api/v1/recognition/images/"):
            profile.photo_url = None
    store["processed_faces"] = []
    store["pending_clusters"] = []
    store["people"] = []
    save_store(store)
    db.commit()

    photos_deleted = 0
    if UPLOADS_DIR.exists():
        for path in UPLOADS_DIR.iterdir():
            if path.is_file() and path.suffix.lower() in SUPPORTED_EXTENSIONS:
                try:
                    path.unlink()
                    photos_deleted += 1
                except OSError as exc:
                    logger.warning("Could not delete scanned photo %s: %s", path.name, exc)

    return {
        "status": "reset",
        "photos_deleted": photos_deleted,
        "faces_cleared": faces_cleared,
        "identities_cleared": identities_cleared,
        "loved_one_profiles_preserved": True,
    }


# ─────────────────────────────────────────────
# Confirm / assign identity actions
# ─────────────────────────────────────────────

@router.post("/faces/{face_id}/confirm-match")
def confirm_match(face_id: str, person_id: str = Form(...), db: Session = Depends(get_db)):
    """
    Confirm a suggested identity for a face after caregiver review.
    Never called automatically — requires explicit caregiver action.
    """
    engine = _engine_or_503()
    try:
        engine.confirm_face_match(face_id, person_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    _link_recognition_person_to_loved_one(engine, person_id, db)
    return {"status": "confirmed", "face_id": face_id, "person_id": person_id}


@router.post("/faces/{face_id}/confirm-unknown")
def confirm_unknown(
    face_id: str,
    name: str = Form(...),
    relationship: str = Form(""),
    loved_one_id: int | None = Form(None),
    create_loved_one: bool = Form(False),
    db: Session = Depends(get_db),
):
    """
    Name an unknown face, creating a new person record if needed.
    Requires explicit caregiver input.
    """
    engine = _engine_or_503()
    loved_one = db.query(Person).filter(Person.id == loved_one_id).first() if loved_one_id else None
    if loved_one_id and not loved_one:
        raise HTTPException(status_code=404, detail="Loved one not found.")
    canonical_name = loved_one.name if loved_one else name
    canonical_relationship = loved_one.relationship if loved_one else relationship
    if create_loved_one and not loved_one and len(_loved_ones_by_name(db, canonical_name)) > 1:
        raise HTTPException(status_code=409, detail="More than one loved one has this name. Select the correct loved one to link this face.")
    try:
        person_id = engine.confirm_unknown_face(face_id, canonical_name, canonical_relationship)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    if loved_one:
        loved_one.recognition_person_id = person_id
        db.commit()
    else:
        match = _find_loved_one_by_name(db, canonical_name)
        if match:
            match.recognition_person_id = person_id
            db.commit()
        elif create_loved_one:
            store = load_store()
            confirmed_face = next((item for item in store.get("processed_faces", []) if item.get("id") == face_id), None)
            filename = Path(confirmed_face.get("image_path", "")).name if confirmed_face else ""
            person = Person(
                name=canonical_name.strip(),
                relationship=canonical_relationship.strip() or "Loved one",
                family_role="family",
                generation=1,
                photo_url=f"/api/v1/recognition/images/{filename}" if filename else None,
                recognition_person_id=person_id,
            )
            db.add(person)
            db.commit()
    return {"status": "confirmed", "face_id": face_id, "person_id": person_id, "name": canonical_name}


def _find_loved_one_by_name(db: Session, name: str):
    matches = _loved_ones_by_name(db, name)
    return matches[0] if len(matches) == 1 else None


def _loved_ones_by_name(db: Session, name: str):
    normalized = " ".join((name or "").split()).casefold()
    if not normalized:
        return []
    matches = db.query(Person).all()
    return [p for p in matches if " ".join((p.name or "").split()).casefold() == normalized]


def _link_recognition_person_to_loved_one(engine, person_id: str, db: Session | None = None):
    """Attach an existing scanner identity to a unique same-name loved one."""
    if db is None:
        return
    identity = next((p for p in engine.list_people() if p.get("id") == person_id), None)
    if identity:
        loved_one = _find_loved_one_by_name(db, identity.get("name", ""))
        if loved_one:
            loved_one.recognition_person_id = person_id
            db.commit()


@router.get("/images/{filename}")
def get_processed_image(filename: str):
    safe_name = Path(filename).name
    if safe_name != filename or Path(safe_name).suffix.lower() not in SUPPORTED_EXTENSIONS:
        raise HTTPException(status_code=404, detail="Image not found.")
    image_path = (UPLOADS_DIR / safe_name).resolve()
    if image_path.parent != UPLOADS_DIR.resolve() or not image_path.is_file():
        raise HTTPException(status_code=404, detail="Image not found.")
    return FileResponse(image_path)


@router.post("/faces/{face_id}/confirm-patient")
def confirm_as_patient(face_id: str):
    """
    Explicitly mark a face as the patient.
    Requires explicit caregiver action.
    """
    engine = _engine_or_503()
    try:
        patient_id = engine.confirm_face_as_patient(face_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return {"status": "confirmed_as_patient", "face_id": face_id, "patient_id": patient_id}


# ─────────────────────────────────────────────
# Cluster review & bulk confirmation
# ─────────────────────────────────────────────

@router.get("/clusters")
def list_clusters():
    """Return pending cluster summaries (no embeddings)."""
    engine = _engine_or_503()
    try:
        clusters = engine.list_pending_clusters()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    # Strip absolute image paths
    for cluster in clusters:
        cluster["image_filenames"] = [
            Path(p).name for p in cluster.get("images", [])
        ]
        cluster.pop("images", None)

    return clusters


@router.get("/clusters/{cluster_id}")
def get_cluster(cluster_id: str):
    """Return face details for caregiver cluster inspection."""
    engine = _engine_or_503()
    try:
        details = engine.get_cluster_details(cluster_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    for face in details.get("faces", []):
        face["image_filename"] = Path(face.get("image_path", "")).name
        face.pop("image_path", None)

    return details


@router.post("/clusters/{cluster_id}/confirm")
def confirm_cluster(
    cluster_id: str,
    name: str = Form(...),
    relationship: str = Form(""),
    caregiver_reviewed: bool = Form(...),
):
    """
    Bulk-confirm a pending cluster after explicit caregiver review.

    `caregiver_reviewed` must be `true`.
    Rejected if any face in the cluster is already confirmed as a different person.
    """
    if not caregiver_reviewed:
        raise HTTPException(
            status_code=400,
            detail="caregiver_reviewed must be true to confirm a cluster.",
        )

    engine = _engine_or_503()
    try:
        person_id = engine.confirm_cluster_explicitly(
            cluster_id,
            name=name,
            relationship=relationship,
            caregiver_reviewed=True,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        # Covers conflict (face already confirmed as another person) and
        # missing-name / empty-cluster errors.
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return {
        "status": "confirmed",
        "cluster_id": cluster_id,
        "person_id": person_id,
        "name": name,
    }


# ─────────────────────────────────────────────
# Dismiss / Remove unneeded faces & clusters
# ─────────────────────────────────────────────

@router.delete("/faces/{face_id}")
@router.post("/faces/{face_id}/dismiss")
def dismiss_face(face_id: str):
    """
    Dismiss / remove an unneeded face so it no longer appears in review.
    Permanently removes it from the review queue and pending clusters.
    """
    engine = _engine_or_503()
    try:
        engine.dismiss_face(face_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return {"status": "dismissed", "face_id": face_id}


@router.post("/faces/dismiss-all")
def dismiss_all_faces():
    """
    Dismiss all faces currently awaiting review.
    """
    engine = _engine_or_503()
    try:
        count = engine.dismiss_all_pending_faces()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return {"status": "dismissed_all", "count": count}


@router.delete("/clusters/{cluster_id}")
@router.post("/clusters/{cluster_id}/dismiss")
def dismiss_cluster(cluster_id: str):
    """
    Dismiss an entire pending cluster and all its unconfirmed faces.
    """
    engine = _engine_or_503()
    try:
        engine.dismiss_cluster(cluster_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return {"status": "dismissed", "cluster_id": cluster_id}

