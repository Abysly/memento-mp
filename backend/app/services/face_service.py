import os
import io
import base64
import logging
from PIL import Image, ImageDraw, ImageFont, ImageOps
import numpy as np
import face_recognition
from sqlalchemy.orm import Session
from app.models.person import Person

logger = logging.getLogger(__name__)

# Locate base directories reliably
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KNOWN_FACES_DIR = os.path.join(BASE_DIR, "ai_tests", "known_faces")
TEST_IMAGES_DIR = os.path.join(BASE_DIR, "ai_tests", "test_images")

class FaceService:
    def __init__(self):
        self.known_encodings = []
        self.known_names = []
        self.is_initialized = False

    def initialize(self):
        """Preload face encodings for known familiar people."""
        self.known_encodings = []
        self.known_names = []

        if not os.path.exists(KNOWN_FACES_DIR):
            logger.warning(f"Known faces dir not found at {KNOWN_FACES_DIR}")
            return

        for filename in os.listdir(KNOWN_FACES_DIR):
            if filename.lower().endswith((".jpg", ".jpeg", ".png")):
                name = os.path.splitext(filename)[0].capitalize()
                filepath = os.path.join(KNOWN_FACES_DIR, filename)
                try:
                    pil_image = Image.open(filepath).convert("RGB")
                    pil_image.thumbnail((1000, 1000))
                    image = np.array(pil_image, dtype=np.uint8)
                    height, width, _ = image.shape

                    encodings = face_recognition.face_encodings(image)
                    if not encodings:
                        forced_box = [(int(height * 0.1), int(width * 0.9), int(height * 0.9), int(width * 0.1))]
                        encodings = face_recognition.face_encodings(image, forced_box)

                    if encodings:
                        clean_name = name.split("_")[0]
                        self.known_encodings.append(encodings[0])
                        self.known_names.append(clean_name)
                        logger.info(f"Loaded face reference: {clean_name}")
                except Exception as e:
                    logger.error(f"Error loading reference face {filename}: {e}")

        self.is_initialized = True

    def get_sample_images(self):
        """Returns filenames of available test images for instant one-click testing."""
        if not os.path.exists(TEST_IMAGES_DIR):
            return []
        return [
            f for f in os.listdir(TEST_IMAGES_DIR)
            if f.lower().endswith((".jpg", ".jpeg", ".png"))
        ]

    def recognize_faces(self, image_bytes: bytes, db: Session = None):
        """Detect and recognize faces in the provided image bytes."""
        if not self.is_initialized:
            self.initialize()

        pil_image = Image.open(io.BytesIO(image_bytes))
        try:
            pil_image = ImageOps.exif_transpose(pil_image)
        except Exception:
            pass
        pil_image = pil_image.convert("RGB")
        img_width, img_height = pil_image.size

        # Resize for fast processing while maintaining aspect ratio
        max_dim = 1200
        if max(img_width, img_height) > max_dim:
            pil_image.thumbnail((max_dim, max_dim))
            img_width, img_height = pil_image.size

        np_image = np.array(pil_image, dtype=np.uint8)

        # Detect face locations (using hog for speed, fallback to cnn if available)
        face_locations = face_recognition.face_locations(np_image, number_of_times_to_upsample=1, model="hog")
        if not face_locations and len(np_image) > 0:
            # Try once with upsampling
            face_locations = face_recognition.face_locations(np_image, number_of_times_to_upsample=2, model="hog")

        # Fallback rotation check if still not detected
        if not face_locations and len(np_image) > 0:
            for angle in (90, 270, 180):
                rot_pil = pil_image.rotate(angle, expand=True)
                rot_np = np.array(rot_pil, dtype=np.uint8)
                rot_locs = face_recognition.face_locations(rot_np, number_of_times_to_upsample=1, model="hog")
                if rot_locs:
                    pil_image = rot_pil
                    np_image = rot_np
                    img_width, img_height = pil_image.size
                    face_locations = rot_locs
                    break

        face_encodings = face_recognition.face_encodings(np_image, face_locations)

        draw_image = pil_image.copy()
        draw = ImageDraw.Draw(draw_image)

        try:
            font = ImageFont.truetype("arial.ttf", size=max(18, int(img_width * 0.025)))
        except Exception:
            font = ImageFont.load_default()

        detected = []

        for i, face_encoding in enumerate(face_encodings):
            name = "Unknown"
            confidence = 0.0

            if self.known_encodings:
                face_distances = face_recognition.face_distance(self.known_encodings, face_encoding)
                best_match_index = int(np.argmin(face_distances))
                distance = float(face_distances[best_match_index])

                if distance < 0.60:
                    name = self.known_names[best_match_index]
                    confidence = round(max(0.0, min(1.0, 1.0 - distance)), 2)

            top, right, bottom, left = face_locations[i]

            # Box coordinates normalized for responsive frontend highlighting
            box_normalized = {
                "top": round((top / img_height) * 100, 2),
                "right": round((right / img_width) * 100, 2),
                "bottom": round((bottom / img_height) * 100, 2),
                "left": round((left / img_width) * 100, 2),
            }

            # Query person details from database if available
            person_info = None
            if db and name != "Unknown":
                person = db.query(Person).filter(Person.name.ilike(f"%{name}%")).first()
                if person:
                    person_info = {
                        "id": person.id,
                        "name": person.name,
                        "relationship": person.relationship,
                        "bio": person.bio,
                        "key_memories_summary": person.key_memories_summary,
                        "phone_number": person.phone_number,
                        "last_seen": person.last_seen,
                    }

            # If not in DB or unknown, give friendly supportive fallback context
            if not person_info and name != "Unknown":
                person_info = {
                    "name": name,
                    "relationship": "Family Member / Dear Friend",
                    "bio": f"A familiar loved one ({name}). They care for you deeply.",
                    "key_memories_summary": "Spent joyful time together at family gatherings and celebrations.",
                }

            # Formulate clear relationship role tag
            relationship_tag = person_info.get("relationship", "Loved One") if person_info else "New Face"
            if name != "Unknown":
                label = f"{name} • {relationship_tag}"
            else:
                label = "Unidentified Face"

            # Draw visual highlight on output preview image
            color = (16, 185, 129) if name != "Unknown" else (239, 68, 68) # Emerald vs Red
            draw.rectangle([left, top, right, bottom], outline=color, width=5)
            bbox = draw.textbbox((left, max(0, top - 28)), label, font=font)
            draw.rectangle([bbox[0] - 6, bbox[1] - 6, bbox[2] + 6, bbox[3] + 6], fill=color)
            draw.text((left, max(0, top - 28)), label, fill=(255, 255, 255), font=font)

            detected.append({
                "face_index": i + 1,
                "name": name,
                "relationship": relationship_tag if name != "Unknown" else "Unidentified Face",
                "confidence": confidence,
                "box": {"top": top, "right": right, "bottom": bottom, "left": left},
                "box_percent": box_normalized,
                "person": person_info
            })

        # Generate base64 preview of drawn image
        buffered = io.BytesIO()
        draw_image.save(buffered, format="JPEG", quality=85)
        img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")

        return {
            "total_faces": len(detected),
            "detected_faces": detected,
            "annotated_image": f"data:image/jpeg;base64,{img_str}",
            "width": img_width,
            "height": img_height
        }

face_service = FaceService()
