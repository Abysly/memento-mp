
"""
Memento standalone face-recognition engine.

Features:
- Detect multiple faces in each image.
- Match faces against patient-specific, confirmed identities.
- Cluster unknown faces from a batch of photos.
- Let a caregiver confirm or correct suggested matches.
- Persist data separately from the existing experimental registry.

This is a recognition engine, not a medical identification system.
All similarity thresholds are provisional and require validation.
"""

from __future__ import annotations

import json
import uuid
import hashlib
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from insightface.app import FaceAnalysis


# ---------------------------------------------------------
# Configuration
# ---------------------------------------------------------

# Engine file lives at backend/app/services/; store lives at backend/memento_face_store/
_ENGINE_FILE = Path(__file__).resolve()
BASE_DIR = _ENGINE_FILE.parent.parent.parent  # backend/
DATA_DIR = BASE_DIR / "memento_face_store"
STORE_PATH = DATA_DIR / "store.json"

# Uploaded face photos are saved here so detect_faces() can read them
UPLOADS_DIR = BASE_DIR / "uploads" / "face_uploads"

MODEL_NAME = "buffalo_l"
PROVIDERS = ["CPUExecutionProvider"]
DETECTION_SIZE = (640, 640)

# Your existing threshold, retained as a provisional value.
MATCH_THRESHOLD = 0.50

# Experimental starting point only; calibrate independently.
CLUSTER_THRESHOLD = 0.45

SUPPORTED_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tif", ".tiff"
}


# ---------------------------------------------------------
# Storage
# ---------------------------------------------------------

def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:10]}"

def image_sha256(image_path: str | Path) -> str:
    """Return a SHA-256 hash of the image file contents."""

    digest = hashlib.sha256()

    with Path(image_path).open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)

    return digest.hexdigest()


def load_store() -> dict:
    """Load Memento's separate store. Never accesses people.json."""

    DATA_DIR.mkdir(parents=True, exist_ok=True)

    if not STORE_PATH.exists():
        return {
            "people": [],
            "processed_faces": [],
            "pending_clusters": [],
        }

    with STORE_PATH.open("r", encoding="utf-8") as file:
        store = json.load(file)

    store.setdefault("people", [])
    store.setdefault("processed_faces", [])
    store.setdefault("pending_clusters", [])

    return store


def save_store(store: dict) -> None:
    """Atomically save only Memento's own store."""

    DATA_DIR.mkdir(parents=True, exist_ok=True)

    temporary_path = STORE_PATH.with_suffix(".tmp")

    with temporary_path.open("w", encoding="utf-8") as file:
        json.dump(store, file, indent=2, ensure_ascii=False)

    temporary_path.replace(STORE_PATH)


# ---------------------------------------------------------
# Recognition model
# ---------------------------------------------------------

class MementoRecognitionEngine:
    def __init__(
        self,
        match_threshold: float = MATCH_THRESHOLD,
        cluster_threshold: float = CLUSTER_THRESHOLD,
    ):
        if not -1.0 <= match_threshold <= 1.0:
            raise ValueError("match_threshold must be between -1 and 1.")

        if not -1.0 <= cluster_threshold <= 1.0:
            raise ValueError("cluster_threshold must be between -1 and 1.")

        self.match_threshold = match_threshold
        self.cluster_threshold = cluster_threshold

        self.app = FaceAnalysis(
            name=MODEL_NAME,
            providers=PROVIDERS,
        )
        self.app.prepare(ctx_id=-1, det_size=DETECTION_SIZE)

    # -----------------------------------------------------
    # Embeddings and detection
    # -----------------------------------------------------

    @staticmethod
    def cosine_similarity(a, b) -> float:
        a = np.asarray(a, dtype=np.float32).reshape(-1)
        b = np.asarray(b, dtype=np.float32).reshape(-1)

        if a.shape != b.shape:
            raise ValueError("Embedding dimensions do not match.")

        norm_a = np.linalg.norm(a)
        norm_b = np.linalg.norm(b)

        if norm_a == 0 or norm_b == 0:
            raise ValueError("Cannot compare a zero-length embedding.")

        return float(np.dot(a, b) / (norm_a * norm_b))

    def detect_faces(self, image_path: str | Path) -> list[dict]:
        """
        Detect every face in an image.

        Returns one record per detected face, including its bounding box
        and normalized embedding. Does not assign identity names.
        """

        path = Path(image_path).expanduser().resolve()

        if not path.is_file():
            raise FileNotFoundError(f"Image not found: {path}")

        image = cv2.imread(str(path))

        if image is None:
            raise ValueError(f"Could not read image: {path}")

        faces = self.app.get(image)
        results = []

        for index, face in enumerate(faces):
            embedding = np.asarray(
                face.embedding, dtype=np.float32
            ).reshape(-1)

            if not np.isfinite(embedding).all():
                continue

            norm = np.linalg.norm(embedding)

            if norm == 0:
                continue

            embedding = embedding / norm

            bbox = [
                int(round(float(value)))
                for value in face.bbox
            ]

            results.append({
                "face_index": index,
                "bbox": bbox,
                "det_score": float(face.det_score),
                "embedding": embedding.tolist(),
            })

        return results

    # -----------------------------------------------------
    # People and reference photos
    # -----------------------------------------------------

    def _get_person(self, store: dict, person_id: str) -> dict:
        for person in store["people"]:
            if person["id"] == person_id:
                return person

        raise KeyError(f"Person not found: {person_id}")

    def _find_person_by_name(
        self, store: dict, name: str
    ) -> dict | None:
        wanted = name.strip().casefold()

        for person in store["people"]:
            if person["name"].strip().casefold() == wanted:
                return person

        return None

    def _make_reference(self, path, face) -> dict:
        return {
            "image_path": str(Path(path).expanduser().resolve()),
            "bbox": face["bbox"],
            "embedding": face["embedding"],
        }

    def register_person_from_image(
        self,
        name: str,
        image_path: str | Path,
        relationship: str = "",
        is_patient: bool = False,
        face_index: int | None = None,
    ) -> str:
        """
        Register a person using a reference photo.

        If multiple faces are detected, specify face_index (zero-based).
        Returns the new or existing person's ID.
        """

        name = name.strip()

        if not name:
            raise ValueError("A person's name is required.")

        faces = self.detect_faces(image_path)

        if not faces:
            raise ValueError("No usable faces were detected.")

        if face_index is None:
            if len(faces) != 1:
                raise ValueError(
                    f"Detected {len(faces)} faces. "
                    "Specify face_index to select the correct person."
                )
            face_index = 0

        if not 0 <= face_index < len(faces):
            raise IndexError(
                f"face_index must be between 0 and {len(faces) - 1}."
            )

        selected = faces[face_index]
        store = load_store()

        # Do not silently create duplicate people with the same name.
        existing = self._find_person_by_name(store, name)

        if existing is not None:
            raise ValueError(
                f"A person named {name!r} already exists "
                f"(ID: {existing['id']}). "
                "Use add_reference_photo() to add another reference."
            )

        if is_patient and any(
            person.get("is_patient") for person in store["people"]
        ):
            raise ValueError(
                "A patient is already registered in this store. "
                "Use a separate Memento store for another patient."
            )

        person_id = new_id("person")

        store["people"].append({
            "id": person_id,
            "name": name,
            "relationship": relationship.strip(),
            "is_patient": bool(is_patient),
            "embeddings": [
                self._make_reference(image_path, selected)
            ],
        })

        save_store(store)
        return person_id

    def add_reference_photo(
        self,
        person_id: str,
        image_path: str | Path,
        face_index: int | None = None,
    ) -> None:
        """Add a further verified reference photo to a person."""

        faces = self.detect_faces(image_path)

        if not faces:
            raise ValueError("No usable faces were detected.")

        if face_index is None:
            if len(faces) != 1:
                raise ValueError(
                    f"Detected {len(faces)} faces. "
                    "Specify face_index to select the correct person."
                )
            face_index = 0

        if not 0 <= face_index < len(faces):
            raise IndexError("Invalid face_index.")

        store = load_store()
        person = self._get_person(store, person_id)

        person["embeddings"].append(
            self._make_reference(image_path, faces[face_index])
        )

        save_store(store)

    def list_people(self) -> list[dict]:
        """Return identity metadata without exposing embeddings."""

        store = load_store()

        return [
            {
                "id": person["id"],
                "name": person["name"],
                "relationship": person.get("relationship", ""),
                "is_patient": person.get("is_patient", False),
                "reference_count": len(person.get("embeddings", [])),
            }
            for person in store["people"]
        ]

    # -----------------------------------------------------
    # Matching
    # -----------------------------------------------------

    def _match_known_people(
        self, embedding: list[float], store: dict
    ) -> dict | None:
        best_match = None

        for person in store["people"]:
            references = person.get("embeddings", [])

            if not references:
                continue

            score = max(
                self.cosine_similarity(
                    embedding, reference["embedding"]
                )
                for reference in references
            )

            if best_match is None or score > best_match["score"]:
                best_match = {
                    "person_id": person["id"],
                    "name": person["name"],
                    "score": score,
                    "is_patient": person.get("is_patient", False),
                }

        if best_match is None:
            return None

        return best_match

    def _cluster_unknown_faces(
        self, faces: list[dict]
    ) -> list[list[dict]]:
        """
        Conservative greedy complete-linkage clustering.

        A face joins a cluster only when it reaches the clustering
        threshold against EVERY member. This avoids simple
        single-linkage chaining, but clustering remains approximate.
        """

        clusters: list[list[dict]] = []

        for face in faces:
            best_cluster = None
            best_average = -1.0

            for cluster in clusters:
                similarities = [
                    self.cosine_similarity(
                        face["embedding"], member["embedding"]
                    )
                    for member in cluster
                ]

                if min(similarities) < self.cluster_threshold:
                    continue

                average = sum(similarities) / len(similarities)

                if average > best_average:
                    best_average = average
                    best_cluster = cluster

            if best_cluster is None:
                clusters.append([face])
            else:
                best_cluster.append(face)

        return clusters

    # -----------------------------------------------------
    # Batch processing
    # -----------------------------------------------------

    def process_photos(
        self,
        image_paths: list[str | Path],
    ) -> dict:
        """
        Process multiple photos.

        Known matches are suggestions, not automatic confirmations.
        Unknown faces are clustered and stored for later review.
        """

        if not image_paths:
            raise ValueError("Provide at least one image path.")

        store = load_store()
        # Add hashes to older processed-face records.
        for face in store["processed_faces"]:
            if face.get("image_hash"):
                continue

            old_path = Path(face["image_path"])

            if old_path.is_file():
                try:
                    face["image_hash"] = image_sha256(old_path)
                except OSError:
                    pass
        results = []
        unknown_faces = []
        errors = []

        for image_path in image_paths:
            path = Path(image_path).expanduser().resolve()

            if path.suffix.lower() not in SUPPORTED_EXTENSIONS:
                errors.append({
                    "image_path": str(path),
                    "error": "Unsupported image extension",
                })
                continue

            if not path.is_file():
                errors.append({
                    "image_path": str(path),
                    "error": "Image file not found",
                })
                continue

            image_hash = image_sha256(path)

            existing_faces = [
                face for face in store["processed_faces"]
                if face.get("image_hash") == image_hash
            ]

            if existing_faces:
                existing_faces.sort(key=lambda face: face.get("face_index", 0))

                for face in existing_faces:
                    if face.get("ignored"):
                        continue

                    result = {
                        "face_id": face["id"],
                        "image_path": str(path),
                        "bbox": face["bbox"],
                    }

                    review_result = face.get("review_result")

                    if review_result:
                        result.update(review_result)
                    else:
                        # Compatibility with older trial records.
                        confirmed_person_id = face.get("confirmed_person_id")

                        if confirmed_person_id:
                            person = next(
                                (
                                    person for person in store["people"]
                                    if person["id"] == confirmed_person_id
                                ),
                                None,
                            )

                            result["status"] = "confirmed"
                            result["confirmed_person_id"] = confirmed_person_id

                            if person:
                                result["confirmed_name"] = person["name"]
                        else:
                            result["status"] = "needs_review"

                    results.append(result)

                continue


            try:
                faces = self.detect_faces(path)
            except (ValueError, FileNotFoundError) as error:
                errors.append({
                    "image_path": str(path),
                    "error": str(error),
                })
                continue

            if not faces:
                errors.append({
                    "image_path": str(path),
                    "error": "No usable faces detected",
                })
                continue

            for face in faces:
                face_id = new_id("face")

                record = {
                    "id": face_id,
                    "image_path": str(path),
                    "image_hash": image_hash,
                    "face_index": face["face_index"],
                    "bbox": face["bbox"],
                    "det_score": face["det_score"],
                    "embedding": face["embedding"],
                    "review_result": None,
                }

                match = self._match_known_people(
                    face["embedding"], store
                )

                if (
                    match is not None
                    and match["score"] >= self.match_threshold
                ):
                    review_result = {
                        "status": "suggested_match",
                        "suggested_person_id": match["person_id"],
                        "suggested_name": match["name"],
                        "similarity": round(match["score"], 4),
                        "is_patient": match["is_patient"],
                    }
                else:
                    review_result = {
                        "status": "unknown_candidate",
                        "closest_person": match["name"] if match else None,
                        "best_similarity": (
                            round(match["score"], 4) if match else None
                        ),
                    }

                record["review_result"] = review_result
                store["processed_faces"].append(record)

                if (
                    match is not None
                    and match["score"] >= self.match_threshold
                ):
                    results.append({
                        "face_id": face_id,
                        "image_path": str(path),
                        "bbox": face["bbox"],
                        "status": "suggested_match",
                        "suggested_person_id": match["person_id"],
                        "suggested_name": match["name"],
                        "similarity": round(match["score"], 4),
                        "is_patient": match["is_patient"],
                    })
                else:
                    unknown_faces.append({
                        **record,
                        "best_similarity": (
                            round(match["score"], 4)
                            if match is not None else None
                        ),
                        "closest_person": (
                            match["name"]
                            if match is not None else None
                        ),
                    })

        # Cluster only unknown faces from this batch.
        clusters = self._cluster_unknown_faces(unknown_faces)

        for cluster in clusters:
            cluster_id = new_id("cluster")

            pending = {
                "id": cluster_id,
                "status": "pending",
                "faces": cluster,
            }

            store["pending_clusters"].append(pending)
            for face in cluster:
                stored_face = next(
                    (
                        item for item in store["processed_faces"]
                        if item["id"] == face["id"]
                    ),
                    None,
                )

                if stored_face and stored_face.get("review_result"):
                    stored_face["review_result"]["cluster_id"] = cluster_id

            for face in cluster:
                results.append({
                    "face_id": face["id"],
                    "image_path": face["image_path"],
                    "bbox": face["bbox"],
                    "status": "unknown_candidate",
                    "cluster_id": cluster_id,
                    "closest_person": face["closest_person"],
                    "best_similarity": face["best_similarity"],
                })

        save_store(store)

        return {
            "images_requested": len(image_paths),
            "faces_returned": sum(
                1 for result in results
            ),
            "errors": errors,
            "results": results,
            "pending_clusters_created": len(clusters),
        }

    # -----------------------------------------------------
    # Human confirmation
    # -----------------------------------------------------

    
    def confirm_face_match(
        self, face_id: str, person_id: str
    ) -> None:
        """
        Confirm a suggested match and add that face as a reference.

        Only call this after a caregiver has verified the identity.
        A processed face can be confirmed only once.
        """

        store = load_store()
        person = self._get_person(store, person_id)

        face = next(
            (
                item for item in store["processed_faces"]
                if item["id"] == face_id
            ),
            None,
        )

        if face is None:
            raise KeyError(f"Processed face not found: {face_id}")

        # Prevent this processed face from being added twice.
        if face.get("confirmed_person_id") is not None:
            if face["confirmed_person_id"] == person_id:
                return

            raise ValueError(
                "This face has already been confirmed as another person."
            )

        person["embeddings"].append({
            "image_path": face["image_path"],
            "bbox": face["bbox"],
            "embedding": face["embedding"],
        })

        # Record the caregiver's confirmation on the processed face.
        face["confirmed_person_id"] = person_id
        face["review_result"] = {
            "status": "confirmed",
            "confirmed_person_id": person_id,
            "confirmed_name": person["name"],
        }

        # Remove this face from any pending clusters.
        for cluster in store["pending_clusters"]:
            if cluster["status"] != "pending":
                continue

            cluster["faces"] = [
                item for item in cluster["faces"]
                if item["id"] != face_id
            ]

        save_store(store)

    
    def confirm_unknown_face(
        self,
        face_id: str,
        name: str,
        relationship: str = "",
    ) -> str:
        """Assign one caregiver-verified unknown face to a person."""

        name = name.strip()
        if not name:
            raise ValueError("A person's name is required.")

        store = load_store()

        face = next(
            (
                item for item in store["processed_faces"]
                if item["id"] == face_id
            ),
            None,
        )

        if face is None:
            raise KeyError(f"Processed face not found: {face_id}")

        if face.get("confirmed_person_id") is not None:
            raise ValueError("This face has already been confirmed.")

        person = self._find_person_by_name(store, name)

        if person is None:
            person = {
                "id": new_id("person"),
                "name": name,
                "relationship": relationship.strip(),
                "is_patient": False,
                "embeddings": [],
            }
            store["people"].append(person)
        elif relationship.strip() and not person.get("relationship"):
            person["relationship"] = relationship.strip()

        person["embeddings"].append({
            "image_path": face["image_path"],
            "bbox": face["bbox"],
            "embedding": face["embedding"],
        })

        face["confirmed_person_id"] = person["id"]
        face["review_result"] = {
            "status": "confirmed",
            "confirmed_person_id": person["id"],
            "confirmed_name": person["name"],
        }

        # Remove this face from any pending clusters.
        for cluster in store["pending_clusters"]:
            if cluster["status"] != "pending":
                continue

            cluster["faces"] = [
                item for item in cluster["faces"]
                if item["id"] != face_id
            ]

        save_store(store)
        return person["id"]


    def confirm_face_as_patient(self, face_id: str) -> str:
        """Confirm a detected face as the patient after caregiver verification."""

        store = load_store()

        face = next(
            (
                item for item in store["processed_faces"]
                if item["id"] == face_id
            ),
            None,
        )

        if face is None:
            raise KeyError(f"Processed face not found: {face_id}")

        # If this face was already confirmed, don't silently reassign it.
        if face.get("confirmed_person_id"):
            person = self._get_person(store, face["confirmed_person_id"])

            if person and person.get("is_patient"):
                return person["id"]

            raise ValueError("This face has already been confirmed as another person.")

        patients = [
            person for person in store["people"]
            if person.get("is_patient")
        ]

        if len(patients) > 1:
            raise ValueError("Multiple patient profiles exist. Resolve the store first.")

        if patients:
            patient = patients[0]
        else:
            patient = {
                "id": new_id("person"),
                "name": "Patient",
                "relationship": "Self",
                "is_patient": True,
                "embeddings": [],
            }
            store["people"].append(patient)

        patient["embeddings"].append({
            "image_path": face["image_path"],
            "bbox": face["bbox"],
            "embedding": face["embedding"],
        })

        face["confirmed_person_id"] = patient["id"] 
        face["review_result"] = {
            "status": "confirmed",
            "confirmed_person_id": patient["id"],
            "confirmed_name": patient["name"],
            "is_patient": True,
        }

        # Remove the face from pending clusters.
        for cluster in store["pending_clusters"]:
            if cluster["status"] == "pending":
                cluster["faces"] = [
                    item for item in cluster["faces"]
                    if item["id"] != face_id
                ]

        save_store(store)
        return patient["id"]

    def dismiss_face(self, face_id: str) -> None:
        """
        Dismiss / remove an unneeded face so it no longer appears in review.
        Permanently removes it from review listings and from any pending clusters.
        """
        store = load_store()
        face = next(
            (item for item in store["processed_faces"] if item["id"] == face_id),
            None,
        )
        if face is None:
            raise KeyError(f"Processed face not found: {face_id}")

        face["ignored"] = True
        face["review_result"] = {
            "status": "ignored",
        }

        # Remove this face from any pending clusters
        for cluster in store["pending_clusters"]:
            if cluster.get("status") == "pending":
                cluster["faces"] = [
                    item for item in cluster.get("faces", [])
                    if item.get("id") != face_id
                ]

        # Prune empty pending clusters
        store["pending_clusters"] = [
            c for c in store["pending_clusters"]
            if not (c.get("status") == "pending" and len(c.get("faces", [])) == 0)
        ]

        save_store(store)

    def dismiss_all_pending_faces(self) -> int:
        """
        Dismiss all faces currently awaiting review.
        Returns the number of faces dismissed.
        """
        store = load_store()
        dismissed_count = 0

        for face in store["processed_faces"]:
            if not face.get("confirmed_person_id") and not face.get("ignored"):
                face["ignored"] = True
                face["review_result"] = {"status": "ignored"}
                dismissed_count += 1

        # Prune empty pending clusters
        store["pending_clusters"] = [
            c for c in store["pending_clusters"]
            if c.get("status") != "pending"
        ]

        save_store(store)
        return dismissed_count

    def dismiss_cluster(self, cluster_id: str) -> None:
        """
        Dismiss an entire pending cluster and all its unconfirmed faces.
        """
        store = load_store()
        cluster = next(
            (item for item in store["pending_clusters"] if item["id"] == cluster_id),
            None,
        )
        if cluster is None:
            raise KeyError(f"Pending cluster not found: {cluster_id}")

        # Mark all unconfirmed faces in this cluster as ignored
        face_ids = {f["id"] for f in cluster.get("faces", [])}
        for face in store["processed_faces"]:
            if face["id"] in face_ids and not face.get("confirmed_person_id"):
                face["ignored"] = True
                face["review_result"] = {"status": "ignored"}

        # Remove this cluster from pending clusters
        store["pending_clusters"] = [
            c for c in store["pending_clusters"]
            if c["id"] != cluster_id
        ]

        save_store(store)


    
    
    def confirm_cluster_explicitly(
        self,
        cluster_id: str,
        name: str,
        relationship: str = "",
        caregiver_reviewed: bool = False,
    ) -> str:
        """
        Explicitly bulk-confirm a cluster after caregiver review.

        Requires caregiver_reviewed=True.
        Rejects the operation if any face is already confirmed
        as a different person.
        """

        if caregiver_reviewed is not True:
            raise ValueError(
                "Caregiver review is required before bulk confirmation."
            )

        name = name.strip()

        if not name:
            raise ValueError("A person's name is required.")

        store = load_store()

        cluster = next(
            (
                item for item in store["pending_clusters"]
                if item["id"] == cluster_id
                and item["status"] == "pending"
            ),
            None,
        )

        if cluster is None:
            raise KeyError(f"No pending cluster found: {cluster_id}")

        if not cluster["faces"]:
            raise ValueError("This cluster contains no faces.")

        # Validate every face before making any changes.
        stored_faces = []

        for cluster_face in cluster["faces"]:
            stored_face = next(
                (
                    face for face in store["processed_faces"]
                    if face["id"] == cluster_face["id"]
                ),
                None,
            )

            if stored_face is None:
                raise ValueError(
                    f"Processed face is missing: {cluster_face['id']}"
                )

            stored_faces.append(stored_face)

        person = self._find_person_by_name(store, name)

        if person is None:
            person = {
                "id": new_id("person"),
                "name": name,
                "relationship": relationship.strip(),
                "is_patient": False,
                "embeddings": [],
            }
        elif relationship.strip() and not person.get("relationship"):
            person["relationship"] = relationship.strip()

        for face in stored_faces:
            confirmed_id = face.get("confirmed_person_id")

            if confirmed_id and confirmed_id != person["id"]:
                raise ValueError(
                    "Bulk confirmation rejected: a face is already "
                    "confirmed as another person."
                )

        # All faces passed validation; now apply the confirmation.
        if not self._find_person_by_name(store, name):
            store["people"].append(person)

        for face in stored_faces:
            if not face.get("confirmed_person_id"):
                person["embeddings"].append({
                    "image_path": face["image_path"],
                    "bbox": face["bbox"],
                    "embedding": face["embedding"],
                })
                face["confirmed_person_id"] = person["id"]

            face["review_result"] = {
                "status": "confirmed",
                "confirmed_person_id": person["id"],
                "confirmed_name": person["name"],
            }

        cluster["faces"] = []
        cluster["status"] = "confirmed"
        cluster["person_id"] = person["id"]

        save_store(store)
        return person["id"]

    def confirm_cluster(
        self,
        cluster_id: str,
        name: str,
        relationship: str = "",
    ) -> str:
        """
        Confirm the unassigned faces in a pending cluster.

        Faces already confirmed as another person are preserved and skipped.
        The cluster remains pending if any faces still need review.
        """

        name = name.strip()

        if not name:
            raise ValueError("A person's name is required.")

        store = load_store()

        cluster = next(
            (
                item for item in store["pending_clusters"]
                if item["id"] == cluster_id
                and item["status"] == "pending"
            ),
            None,
        )

        if cluster is None:
            raise KeyError(f"No pending cluster found: {cluster_id}")

        if not cluster["faces"]:
            raise ValueError("This cluster contains no faces.")

        # Find the existing person or create one.
        person = self._find_person_by_name(store, name)

        if person is None:
            person = {
                "id": new_id("person"),
                "name": name,
                "relationship": relationship.strip(),
                "is_patient": False,
                "embeddings": [],
            }
            store["people"].append(person)

        elif relationship.strip() and not person.get("relationship"):
            person["relationship"] = relationship.strip()

        remaining_faces = []

        for face in cluster["faces"]:
            stored_face = next(
                (
                    item for item in store["processed_faces"]
                    if item["id"] == face["id"]
                ),
                None,
            )

            # Keep a face pending if its processed-face record is missing.
            if stored_face is None:
                remaining_faces.append(face)
                continue

            confirmed_person_id = stored_face.get("confirmed_person_id")

            # This face already belongs to another person.
            if confirmed_person_id and confirmed_person_id != person["id"]:
                continue

            # Add the reference only if it has not already been confirmed.
            if not confirmed_person_id:
                person["embeddings"].append({
                    "image_path": face["image_path"],
                    "bbox": face["bbox"],
                    "embedding": face["embedding"],
                })

                stored_face["confirmed_person_id"] = person["id"]
                

            # Record the caregiver-confirmed identity for review listings.
            stored_face["review_result"] = {
                "status": "confirmed",
                "confirmed_person_id": person["id"],
                "confirmed_name": person["name"],
            }

        # Remove faces already assigned to another person from this cluster.
        # Missing records remain pending so they are not silently discarded.
        cluster["faces"] = remaining_faces

        if not remaining_faces:
            cluster["status"] = "confirmed"
            cluster["person_id"] = person["id"]
        else:
            cluster["status"] = "pending"
            cluster.pop("person_id", None)

        save_store(store)
        return person["id"]


    def list_pending_clusters(self) -> list[dict]:
        """Return pending clusters without exposing embeddings."""

        store = load_store()

        return [
            {
                "cluster_id": cluster["id"],
                "face_count": len(cluster["faces"]),
                "images": [
                    face["image_path"]
                    for face in cluster["faces"]
                ],
            }
            for cluster in store["pending_clusters"]
            if cluster["status"] == "pending" and len(cluster.get("faces", [])) > 0
        ]
    
    def get_cluster_details(self, cluster_id: str) -> dict:
        """Return individual face details for caregiver cluster review."""

        store = load_store()

        cluster = next(
            (
                item for item in store["pending_clusters"]
                if item["id"] == cluster_id
                and item["status"] == "pending"
            ),
            None,
        )

        if cluster is None:
            raise KeyError(f"No pending cluster found: {cluster_id}")

        faces = []

        for item in cluster["faces"]:
            stored_face = next(
                (
                    face for face in store["processed_faces"]
                    if face["id"] == item["id"]
                ),
                None,
            )

            if stored_face is None:
                continue

            review = stored_face.get("review_result") or {}

            faces.append({
                "face_id": stored_face["id"],
                "image_path": stored_face["image_path"],
                "face_index": stored_face.get("face_index"),
                "bbox": stored_face["bbox"],
                "status": (
                    "confirmed"
                    if stored_face.get("confirmed_person_id")
                    else review.get("status", "needs_review")
                ),
                "confirmed_person_id": stored_face.get(
                    "confirmed_person_id"
                ),
                "suggested_name": (
                    review.get("suggested_name")
                    or review.get("closest_person")
                ),
                "similarity": (
                    review.get("similarity")
                    if review.get("similarity") is not None
                    else review.get("best_similarity")
                ),
            })

        return {
            "cluster_id": cluster["id"],
            "status": cluster["status"],
            "face_count": len(faces),
            "faces": faces,
        }

    
    def list_faces_for_review(self) -> list[dict]:
        """List individual faces awaiting caregiver review."""

        store = load_store()
        results = []

        for face in store["processed_faces"]:
            # Skip faces that have already been confirmed or dismissed/ignored.
            if face.get("confirmed_person_id") or face.get("ignored"):
                continue

            review = face.get("review_result") or {}
            if review.get("status") in ("confirmed", "ignored"):
                continue

            results.append({
                "face_id": face["id"],
                "image_path": face["image_path"],
                "face_index": face.get("face_index"),
                "bbox": face["bbox"],
                "det_score": face.get("det_score"),
                "status": review.get("status", "needs_review"),

                # Support both the newer and older field names.
                "suggested_person_id": (
                    review.get("suggested_person_id")
                ),
                "suggested_name": (
                    review.get("suggested_name")
                    or review.get("closest_person")
                ),
                "similarity": (
                    review.get("similarity")
                    if review.get("similarity") is not None
                    else review.get("best_similarity")
                ),
                "is_patient": review.get("is_patient"),
                "cluster_id": review.get("cluster_id"),
            })

        return results




# ---------------------------------------------------------
# Example usage
# ---------------------------------------------------------

if __name__ == "__main__":
    engine = MementoRecognitionEngine()

    print("Memento recognition engine is ready.")
    print(f"Data store: {STORE_PATH}")
    print(f"Known people: {len(engine.list_people())}")
    print(f"Pending clusters: {len(engine.list_pending_clusters())}")

    print("\nThis file exposes a Python API.")
    print("See the usage examples in the accompanying instructions.")
