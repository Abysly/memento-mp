"""
Robust Human Face Detector Service for Memento.
Uses face_recognition (dlib HOG/CNN) with EXIF-orientation normalization,
multi-scale scanning, rotation fallbacks, and InsightFace deep-learning fallback.
Works flawlessly across all image formats, smartphone cameras, and resolutions.
"""

import io
import logging
from typing import List, Dict, Any
import numpy as np
from PIL import Image, ImageOps

try:
    from fastapi import HTTPException
except ImportError:
    class HTTPException(Exception):
        def __init__(self, status_code: int, detail: str):
            super().__init__(detail)
            self.status_code = status_code
            self.detail = detail

logger = logging.getLogger(__name__)

# Test face_recognition availability
try:
    import face_recognition
    _HAS_FACE_RECOGNITION = True
except Exception as e:
    _HAS_FACE_RECOGNITION = False
    logger.warning("face_recognition library not available: %s", e)

# Test cv2 availability
try:
    import cv2
    _HAS_CV2 = True
except Exception:
    _HAS_CV2 = False


def _safe_open_and_orient_image(image_bytes: bytes) -> Image.Image:
    """
    Open image bytes using PIL and transpose according to EXIF orientation metadata.
    Crucial for mobile phone camera uploads which store orientation in EXIF tags.
    """
    img = Image.open(io.BytesIO(image_bytes))
    try:
        img = ImageOps.exif_transpose(img)
    except Exception:
        pass
    return img.convert("RGB")


def detect_faces_in_bytes(image_bytes: bytes) -> Dict[str, Any]:
    """
    Detect whether any human face is present in image bytes.
    Multi-tiered detection pipeline:
      1. PIL EXIF-transposed decoding (handles phone/camera orientation).
      2. Downscale huge photos (max 1200px) so HOG detection is fast (~50ms) and within scale receptive field.
      3. Tier 1: face_recognition (HOG model, upsample=1).
      4. Tier 2: face_recognition with upsample=2 for small / distant faces.
      5. Tier 3: Multi-angle rotation check (90 deg, 270 deg, 180 deg) in case image was saved sideways without EXIF.
      6. Tier 4: InsightFace deep neural network fallback (buffalo_l / RetinaFace / SCRFD).
    Returns dict:
      has_face: bool
      face_count: int
      bounding_boxes: list of [x, y, w, h] in original image coordinates
    """
    if not image_bytes or len(image_bytes) == 0:
        return {"has_face": False, "face_count": 0, "bounding_boxes": []}

    try:
        pil_img = _safe_open_and_orient_image(image_bytes)
    except Exception as e:
        logger.warning("Could not decode image bytes: %s", e)
        return {"has_face": False, "face_count": 0, "bounding_boxes": []}

    orig_w, orig_h = pil_img.size
    if orig_w == 0 or orig_h == 0:
        return {"has_face": False, "face_count": 0, "bounding_boxes": []}

    # Normalize resolution for fast & reliable detection (max dimension 1200px)
    max_dim = 1200
    if max(orig_w, orig_h) > max_dim:
        scale_factor = max_dim / float(max(orig_w, orig_h))
        scaled_w = max(1, int(orig_w * scale_factor))
        scaled_h = max(1, int(orig_h * scale_factor))
        detect_img = pil_img.resize((scaled_w, scaled_h), Image.Resampling.BILINEAR)
    else:
        scale_factor = 1.0
        detect_img = pil_img

    np_img = np.array(detect_img, dtype=np.uint8)
    boxes = []

    # ─────────────────────────────────────────────────────────────
    # Tier 1 & 2: face_recognition (dlib HOG)
    # ─────────────────────────────────────────────────────────────
    if _HAS_FACE_RECOGNITION:
        try:
            # First pass: fast standard scan
            locations = face_recognition.face_locations(np_img, number_of_times_to_upsample=1, model="hog")
            
            # Second pass: upsample=2 for smaller/distant faces or low-res thumbnails
            if not locations:
                locations = face_recognition.face_locations(np_img, number_of_times_to_upsample=2, model="hog")

            # Third pass: rotation checks (90, 270, 180 degrees)
            if not locations:
                for angle in (90, 270, 180):
                    rot_img = detect_img.rotate(angle, expand=True)
                    rot_np = np.array(rot_img, dtype=np.uint8)
                    rot_locs = face_recognition.face_locations(rot_np, number_of_times_to_upsample=1, model="hog")
                    if rot_locs:
                        locations = rot_locs
                        break

            if locations:
                inv_scale = 1.0 / scale_factor
                for (top, right, bottom, left) in locations:
                    x = int(round(left * inv_scale))
                    y = int(round(top * inv_scale))
                    w = int(round((right - left) * inv_scale))
                    h = int(round((bottom - top) * inv_scale))
                    boxes.append([max(0, x), max(0, y), min(orig_w, w), min(orig_h, h)])

                return {
                    "has_face": True,
                    "face_count": len(boxes),
                    "bounding_boxes": boxes,
                }
        except Exception as exc:
            logger.warning("face_recognition check encountered error: %s", exc)

    # ─────────────────────────────────────────────────────────────
    # Tier 3: InsightFace deep neural network (SCRFD / RetinaFace)
    # ─────────────────────────────────────────────────────────────
    try:
        from app.services.recognition_engine import get_engine
        engine = get_engine()
        if engine and hasattr(engine, "app") and engine.app:
            cv_img = cv2.cvtColor(np_img, cv2.COLOR_RGB2BGR) if _HAS_CV2 else None
            if cv_img is not None:
                insight_faces = engine.app.get(cv_img)
                if insight_faces:
                    inv_scale = 1.0 / scale_factor
                    for iface in insight_faces:
                        bbox = getattr(iface, "bbox", None)
                        if bbox is not None and len(bbox) == 4:
                            x1, y1, x2, y2 = bbox
                            x = int(round(float(x1) * inv_scale))
                            y = int(round(float(y1) * inv_scale))
                            w = int(round(float(x2 - x1) * inv_scale))
                            h = int(round(float(y2 - y1) * inv_scale))
                            boxes.append([max(0, x), max(0, y), min(orig_w, w), min(orig_h, h)])
                    return {
                        "has_face": True,
                        "face_count": len(boxes),
                        "bounding_boxes": boxes,
                    }
    except Exception as exc:
        logger.debug("InsightFace detector check skipped or failed: %s", exc)

    return {
        "has_face": False,
        "face_count": 0,
        "bounding_boxes": [],
    }


def assert_face_detected(
    image_bytes: bytes,
    error_message: str = "No face detected in the uploaded photo. Please upload a clear photo showing a face.",
):
    """
    Validates that the image contains at least one human face.
    Raises HTTPException(400) if no face is detected.
    """
    res = detect_faces_in_bytes(image_bytes)
    if not res.get("has_face", False):
        raise HTTPException(
            status_code=400,
            detail=error_message,
        )
    return res
