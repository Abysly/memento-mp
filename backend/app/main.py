import os
from dotenv import load_dotenv

load_dotenv()
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from sqlalchemy import text
from app.core.database import engine, Base, SessionLocal
import app.models # Register all SQLAlchemy models
from app.seed_data import seed_database
from app.services.face_service import face_service
from app.api.v1.endpoints import memories, people, faces, orientation, companion, locations, medications, calendar, quiz, recognition, mood_checkins, photos

def run_migrations():
    """Ensures newly added columns are present in existing SQLite tables."""
    with engine.connect() as conn:
        try:
            cursor = conn.connection.cursor()
            # Migrate people columns
            cursor.execute("PRAGMA table_info(people)")
            res = cursor.fetchall()
            existing_cols = [row[1] for row in res]
            if existing_cols and "family_role" not in existing_cols:
                cursor.execute("ALTER TABLE people ADD COLUMN family_role VARCHAR(50)")
            if existing_cols and "related_to" not in existing_cols:
                cursor.execute("ALTER TABLE people ADD COLUMN related_to VARCHAR(100)")
            if existing_cols and "generation" not in existing_cols:
                cursor.execute("ALTER TABLE people ADD COLUMN generation INTEGER DEFAULT 1")
            if existing_cols and "gender" not in existing_cols:
                cursor.execute("ALTER TABLE people ADD COLUMN gender VARCHAR(50)")
            if existing_cols and "date_of_birth" not in existing_cols:
                cursor.execute("ALTER TABLE people ADD COLUMN date_of_birth VARCHAR(50)")
            if existing_cols and "age" not in existing_cols:
                cursor.execute("ALTER TABLE people ADD COLUMN age INTEGER")
            if existing_cols and "recognition_person_id" not in existing_cols:
                cursor.execute("ALTER TABLE people ADD COLUMN recognition_person_id VARCHAR(100)")
            if existing_cols:
                cursor.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_people_recognition_person_id ON people (recognition_person_id)")

            # Migrate patient_profile columns
            cursor.execute("PRAGMA table_info(patient_profile)")
            profile_res = cursor.fetchall()
            profile_cols = [row[1] for row in profile_res]
            if profile_cols:
                if "gender" not in profile_cols:
                    cursor.execute("ALTER TABLE patient_profile ADD COLUMN gender VARCHAR(50)")
                if "date_of_birth" not in profile_cols:
                    cursor.execute("ALTER TABLE patient_profile ADD COLUMN date_of_birth VARCHAR(50)")
                if "age" not in profile_cols:
                    cursor.execute("ALTER TABLE patient_profile ADD COLUMN age INTEGER")
                if "emergency_contact_relation" not in profile_cols:
                    cursor.execute("ALTER TABLE patient_profile ADD COLUMN emergency_contact_relation VARCHAR(100)")
                if "avatar_url" not in profile_cols:
                    cursor.execute("ALTER TABLE patient_profile ADD COLUMN avatar_url VARCHAR(500)")
                if "diagnosis_stage" not in profile_cols:
                    cursor.execute("ALTER TABLE patient_profile ADD COLUMN diagnosis_stage VARCHAR(100) DEFAULT 'Cognitive Support'")
                if "is_active" not in profile_cols:
                    cursor.execute("ALTER TABLE patient_profile ADD COLUMN is_active BOOLEAN DEFAULT 1")
                if "enabled_features" not in profile_cols:
                    cursor.execute("ALTER TABLE patient_profile ADD COLUMN enabled_features TEXT DEFAULT '{\"today\":true,\"memories\":true,\"people\":true,\"journey\":true,\"scanner\":true,\"companion\":true,\"games\":true,\"addMemory\":true,\"voice\":true,\"reassurance\":true}'")
                if "caregiver_pin_salt" not in profile_cols:
                    cursor.execute("ALTER TABLE patient_profile ADD COLUMN caregiver_pin_salt VARCHAR(64)")
                if "caregiver_pin_hash" not in profile_cols:
                    cursor.execute("ALTER TABLE patient_profile ADD COLUMN caregiver_pin_hash VARCHAR(128)")

            # Migrate calendar event columns
            cursor.execute("PRAGMA table_info(calendar_events)")
            calendar_cols = [row[1] for row in cursor.fetchall()]
            if calendar_cols and "is_annual" not in calendar_cols:
                cursor.execute("ALTER TABLE calendar_events ADD COLUMN is_annual BOOLEAN DEFAULT 0")
            if calendar_cols and "latitude" not in calendar_cols:
                cursor.execute("ALTER TABLE calendar_events ADD COLUMN latitude FLOAT")
            if calendar_cols and "longitude" not in calendar_cols:
                cursor.execute("ALTER TABLE calendar_events ADD COLUMN longitude FLOAT")
            if calendar_cols and "created_by" not in calendar_cols:
                cursor.execute("ALTER TABLE calendar_events ADD COLUMN created_by VARCHAR(50) DEFAULT 'caregiver'")

            cursor.execute("PRAGMA table_info(memories)")
            memory_cols = [row[1] for row in cursor.fetchall()]
            if memory_cols and "latitude" not in memory_cols:
                cursor.execute("ALTER TABLE memories ADD COLUMN latitude FLOAT")
            if memory_cols and "longitude" not in memory_cols:
                cursor.execute("ALTER TABLE memories ADD COLUMN longitude FLOAT")

            # Migrate medications columns
            cursor.execute("PRAGMA table_info(medications)")
            med_res = cursor.fetchall()
            med_cols = [row[1] for row in med_res]
            if med_cols:
                if "patient_id" not in med_cols:
                    cursor.execute("ALTER TABLE medications ADD COLUMN patient_id INTEGER")
                if "user_id" not in med_cols:
                    cursor.execute("ALTER TABLE medications ADD COLUMN user_id VARCHAR(50) DEFAULT 'eleanor'")

            # Migrate daily_routines columns
            cursor.execute("PRAGMA table_info(daily_routines)")
            routine_res = cursor.fetchall()
            routine_cols = [row[1] for row in routine_res]
            if routine_cols:
                if "duration_minutes" not in routine_cols:
                    cursor.execute("ALTER TABLE daily_routines ADD COLUMN duration_minutes INTEGER DEFAULT 30")
                if "category" not in routine_cols:
                    cursor.execute("ALTER TABLE daily_routines ADD COLUMN category VARCHAR(50) DEFAULT 'general'")
                if "is_enabled" not in routine_cols:
                    cursor.execute("ALTER TABLE daily_routines ADD COLUMN is_enabled BOOLEAN DEFAULT 1")
                if "reminder_enabled" not in routine_cols:
                    cursor.execute("ALTER TABLE daily_routines ADD COLUMN reminder_enabled BOOLEAN DEFAULT 0")
                if "reminder_minutes_before" not in routine_cols:
                    cursor.execute("ALTER TABLE daily_routines ADD COLUMN reminder_minutes_before INTEGER DEFAULT 15")
                if "linked_person_id" not in routine_cols:
                    cursor.execute("ALTER TABLE daily_routines ADD COLUMN linked_person_id INTEGER")
                if "linked_medication_id" not in routine_cols:
                    cursor.execute("ALTER TABLE daily_routines ADD COLUMN linked_medication_id INTEGER")
                if "linked_memory_id" not in routine_cols:
                    cursor.execute("ALTER TABLE daily_routines ADD COLUMN linked_memory_id INTEGER")
                if "created_by" not in routine_cols:
                    cursor.execute("ALTER TABLE daily_routines ADD COLUMN created_by VARCHAR(50) DEFAULT 'caregiver'")
                if "created_at" not in routine_cols:
                    cursor.execute("ALTER TABLE daily_routines ADD COLUMN created_at DATETIME")
                if "updated_at" not in routine_cols:
                    cursor.execute("ALTER TABLE daily_routines ADD COLUMN updated_at DATETIME")

            conn.connection.commit()
        except Exception as e:
            print(f"Schema migration warning: {e}")

run_migrations()
Base.metadata.create_all(bind=engine)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize DB session and conditionally seed demo data if explicitly opted-in
    db = SessionLocal()
    try:
        if os.getenv("SEED_DEMO_DATA", "false").lower() in ("true", "1", "yes"):
            print("[INFO] SEED_DEMO_DATA enabled. Populating initial demo data...")
            seed_database(db)
        else:
            print("[INFO] Automatic demo data seeding disabled. Preserving database state.")
    finally:
        db.close()

    try:
        face_service.initialize()
    except Exception as e:
        print(f"Warning: Face service initialization deferred: {e}")

    yield

app = FastAPI(title="Memento API", version="1.0.0", lifespan=lifespan)

# Enable CORS for React frontend
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}):5173$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static media directory for known faces, test images, and assets
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AI_TESTS_DIR = os.path.join(BASE_DIR, "ai_tests")
if os.path.exists(AI_TESTS_DIR):
    app.mount("/static", StaticFiles(directory=AI_TESTS_DIR), name="static")

# Include API routers
app.include_router(memories.router, prefix="/api/v1")
app.include_router(people.router, prefix="/api/v1")
app.include_router(faces.router, prefix="/api/v1")
app.include_router(orientation.router, prefix="/api/v1")
app.include_router(companion.router, prefix="/api/v1")
app.include_router(locations.router, prefix="/api/v1")
app.include_router(medications.router, prefix="/api/v1")
app.include_router(calendar.router, prefix="/api/v1")
app.include_router(quiz.router, prefix="/api/v1")
app.include_router(recognition.router, prefix="/api/v1")
app.include_router(mood_checkins.router, prefix="/api/v1")
app.include_router(photos.router, prefix="/api/v1")

@app.get("/")
def read_root():
    return {"message": "Welcome to the Memento Cognitive Companion API!"}

@app.get("/health")
def health_check():
    return {"status": "healthy"}
