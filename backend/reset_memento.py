"""
Memento Full Reset Script
Wipes SQLite database tables, resets face recognition store, and clears photo uploads.
Usage:
    python reset_memento.py          # Full reset & re-seed clean starter data
    python reset_memento.py --blank  # Full reset with completely blank database (0 rows)
"""

import sys
import json
import shutil
from pathlib import Path

# Paths
BACKEND_DIR = Path(__file__).resolve().parent
FACE_STORE_DIR = BACKEND_DIR / "memento_face_store"
FACE_STORE_FILE = FACE_STORE_DIR / "store.json"
FACE_UPLOADS_DIR = BACKEND_DIR / "uploads" / "face_uploads"
MEDIA_UPLOADS_DIR = BACKEND_DIR / "ai_tests" / "uploads"

def reset_database(seed_clean=True):
    print("-> Resetting SQLite database tables...")
    from app.core.database import engine, Base, SessionLocal
    import app.models  # Register all models

    # Drop all tables and recreate clean schema
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    if seed_clean:
        print("-> Seeding fresh default patient profile and initial setup...")
        from app.seed_data import seed_database
        db = SessionLocal()
        try:
            seed_database(db)
        finally:
            db.close()
        print("   Database initialized with fresh default profile.")
    else:
        print("   Database initialized with 0 rows (completely blank).")


def reset_face_store():
    print("-> Resetting Face Recognition Store...")
    FACE_STORE_DIR.mkdir(parents=True, exist_ok=True)
    clean_store = {
        "people": [],
        "processed_faces": [],
        "pending_clusters": [],
    }
    with FACE_STORE_FILE.open("w", encoding="utf-8") as f:
        json.dump(clean_store, f, indent=2)
    print("   store.json reset to empty registry.")


def clear_uploaded_photos():
    print("-> Clearing uploaded photo caches...")
    count = 0
    # Clear face_uploads
    if FACE_UPLOADS_DIR.exists():
        for item in FACE_UPLOADS_DIR.glob("*"):
            if item.is_file():
                try:
                    item.unlink()
                    count += 1
                except Exception as e:
                    print(f"   Warning: could not delete {item.name}: {e}")

    # Clear media uploads
    if MEDIA_UPLOADS_DIR.exists():
        for item in MEDIA_UPLOADS_DIR.glob("*"):
            if item.is_file():
                try:
                    item.unlink()
                    count += 1
                except Exception as e:
                    print(f"   Warning: could not delete {item.name}: {e}")

    print(f"   Deleted {count} uploaded photo files.")


def main():
    blank = "--blank" in sys.argv
    print("=" * 55)
    print(" MEMENTO SYSTEM RESET")
    print(" Mode:", "Completely Blank (0 rows)" if blank else "Clean Starter State")
    print("=" * 55)

    reset_database(seed_clean=not blank)
    reset_face_store()
    clear_uploaded_photos()

    print("=" * 55)
    print(" Reset complete! Memento is now completely clean.")
    print("=" * 55)


if __name__ == "__main__":
    main()
