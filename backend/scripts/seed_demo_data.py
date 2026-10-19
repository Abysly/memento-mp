"""
Explicit Demo Data Seeder for Memento.
Populates the database with demonstration records when intentionally invoked.
Run via:
    python scripts/seed_demo_data.py
or:
    python -m backend.scripts.seed_demo_data
"""

import os
import sys

# Ensure backend root is in Python sys.path
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.abspath(os.path.join(CURRENT_DIR, ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app.core.database import SessionLocal, engine
from app.seed_data import seed_database
from scripts.clear_demo_data import get_row_counts

def seed_demo_data():
    db = SessionLocal()
    print("=" * 60)
    print("Memento - Explicit Demo Data Seeder")
    print(f"Target Database: {engine.url}")
    print("=" * 60)

    try:
        print("\nSeeding demonstration records...")
        seed_database(db)
        print("Seeding completed successfully.")

        counts = get_row_counts(db)
        print("\nPopulated Table Row Counts:")
        for tbl, cnt in counts.items():
            print(f"  - {tbl:<20}: {cnt} rows")

    except Exception as e:
        db.rollback()
        print(f"\n[ERROR] Seeding failed: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    seed_demo_data()
