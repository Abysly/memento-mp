"""
Clear Demo Data Utility for Memento.
Deletes all patient and demo records across all application tables within a safe transaction
while preserving the database schema, tables, indexes, and migrations.
"""

import os
import sys

# Ensure backend root is in Python sys.path
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.abspath(os.path.join(CURRENT_DIR, ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from sqlalchemy import text
from app.core.database import SessionLocal, engine
from app.models.medication import MedicationLog, Medication
from app.models.orientation import DailyRoutine, PatientProfile
from app.models.location import Location, Geofence
from app.models.memory import Memory
from app.models.person import Person

# Ordered deletion to respect foreign key constraints
TABLE_ORDER = [
    ("medication_logs", MedicationLog),
    ("medications", Medication),
    ("daily_routines", DailyRoutine),
    ("locations", Location),
    ("geofences", Geofence),
    ("memories", Memory),
    ("people", Person),
    ("patient_profile", PatientProfile),
]

def get_row_counts(db) -> dict:
    counts = {}
    for table_name, model_cls in TABLE_ORDER:
        try:
            cnt = db.query(model_cls).count()
        except Exception:
            cnt = db.execute(text(f"SELECT COUNT(*) FROM {table_name}")).scalar()
        counts[table_name] = cnt
    return counts

def clear_demo_data(dry_run: bool = False):
    db = SessionLocal()
    print("=" * 60)
    print("Memento - Clear Demo Data Utility")
    print(f"Target Database: {engine.url}")
    print("=" * 60)

    try:
        initial_counts = get_row_counts(db)
        print("\nCurrent Table Row Counts Before Clearing:")
        for tbl, cnt in initial_counts.items():
            print(f"  - {tbl:<20}: {cnt} rows")

        total_rows = sum(initial_counts.values())
        if total_rows == 0:
            print("\nDatabase is already completely empty. No records to delete.")
            return

        if dry_run:
            print("\n[DRY RUN] No records were deleted.")
            return

        print("\nDeleting demo records in safe foreign-key dependency order...")
        deleted_summary = {}

        # Begin transactional deletion
        for tbl_name, model_cls in TABLE_ORDER:
            del_count = db.query(model_cls).delete(synchronize_session=False)
            deleted_summary[tbl_name] = del_count
            print(f"  -> Deleted {del_count} rows from {tbl_name}")

        # Commit transaction
        db.commit()
        print("\nTransaction committed successfully.")

        # Verify post-deletion counts
        final_counts = get_row_counts(db)
        print("\nTable Row Counts After Clearing:")
        for tbl, cnt in final_counts.items():
            print(f"  - {tbl:<20}: {cnt} rows")

        assert all(cnt == 0 for cnt in final_counts.values()), "Error: Some tables still contain data!"
        print("\n[SUCCESS] All demo data cleared. Database schema and tables remain intact.")

    except Exception as e:
        db.rollback()
        print(f"\n[ERROR] Failed to clear demo data: {e}. Transaction rolled back.")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    is_dry = "--dry-run" in sys.argv
    clear_demo_data(dry_run=is_dry)
