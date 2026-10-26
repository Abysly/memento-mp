import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional, List
from app.core.database import get_db
from app.models.memory import Memory
from app.schemas.memory import MemoryCreate, MemoryResponse
from app.services.companion_service import companion_service
from app.services.face_service import BASE_DIR
from app.services.recognition_engine import get_engine
from app.services.memento_recognition import load_store
from app.services.exif_service import exif_service

router = APIRouter(prefix="/memories", tags=["memories"])

UPLOADS_DIR = os.path.join(BASE_DIR, "ai_tests", "uploads")
os.makedirs(UPLOADS_DIR, exist_ok=True)

class StoryGenerateRequest(BaseModel):
    title: str
    tagged_people: Optional[str] = None
    location: Optional[str] = None
    date_occurred: Optional[str] = None
    category: Optional[str] = "Family"
    anecdote: Optional[str] = None

class StoryGenerateResponse(BaseModel):
    story: str

@router.get("/", response_model=List[MemoryResponse])
def get_memories(
    category: Optional[str] = Query(None),
    era: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(Memory)
    if category and category != "All":
        query = query.filter(Memory.category.ilike(f"%{category}%"))
    if era and era != "All":
        query = query.filter(Memory.era.ilike(f"%{era}%"))
    if search:
        search_pattern = f"%{search}%"
        query = query.filter(
            (Memory.title.ilike(search_pattern)) |
            (Memory.description.ilike(search_pattern)) |
            (Memory.location.ilike(search_pattern)) |
            (Memory.tagged_people.ilike(search_pattern)) |
            (Memory.ai_story.ilike(search_pattern))
        )
    return query.order_by(Memory.id.desc()).all()

@router.get("/{memory_id}", response_model=MemoryResponse)
def get_memory_detail(memory_id: int, db: Session = Depends(get_db)):
    mem = db.query(Memory).filter(Memory.id == memory_id).first()
    if not mem:
        raise HTTPException(status_code=404, detail="Memory not found")
    return mem

@router.post("/", response_model=MemoryResponse)
def create_memory(memory: MemoryCreate, db: Session = Depends(get_db)):
    # If story is not supplied, automatically generate therapeutic narrative
    story = memory.ai_story
    if not story or len(story.strip()) < 10:
        story = companion_service.generate_narrative_story(
            title=memory.title,
            tagged_people=memory.tagged_people,
            location=memory.location,
            date_occurred=memory.date_occurred,
            category=memory.category or "Family",
            anecdote=memory.description
        )

    db_memory = Memory(
        title=memory.title,
        description=memory.description,
        ai_story=story,
        date_occurred=memory.date_occurred,
        era=memory.era,
        location=memory.location,
        latitude=memory.latitude,
        longitude=memory.longitude,
        category=memory.category,
        image_url=memory.image_url,
        audio_url=memory.audio_url,
        tagged_people=memory.tagged_people,
        emotions=memory.emotions
    )
    db.add(db_memory)
    db.commit()
    db.refresh(db_memory)
    return db_memory


@router.put("/{memory_id}", response_model=MemoryResponse)
def update_memory(memory_id: int, memory: MemoryCreate, db: Session = Depends(get_db)):
    db_memory = db.query(Memory).filter(Memory.id == memory_id).first()
    if not db_memory:
        raise HTTPException(status_code=404, detail="Memory not found")
    for field, value in memory.model_dump().items():
        setattr(db_memory, field, value)
    db.commit()
    db.refresh(db_memory)
    return db_memory

@router.delete("/{memory_id}")
def delete_memory(memory_id: int, db: Session = Depends(get_db)):
    mem = db.query(Memory).filter(Memory.id == memory_id).first()
    if not mem:
        raise HTTPException(status_code=404, detail="Memory not found")
    db.delete(mem)
    db.commit()
    return {"status": "deleted", "id": memory_id}

@router.post("/upload")
async def upload_memory_photo(file: UploadFile = File(...)):
    """
    Caregiver portal photo upload: saves photo to media storage,
    runs face recognition to automatically discover and tag people in the photo!
    """
    content = await file.read()
    ext = os.path.splitext(file.filename)[1] or ".jpg"
    safe_filename = f"upload_{uuid.uuid4().hex[:10]}{ext}"
    dest_path = os.path.join(UPLOADS_DIR, safe_filename)

    with open(dest_path, "wb") as f:
        f.write(content)

    image_url = f"/static/uploads/{safe_filename}"

    # Use the same confirmed face references used by Face Recognition Scanner.
    detected_people = []
    try:
        engine = get_engine()
        known_faces = engine.detect_faces(dest_path)
        store = load_store()
        for face in known_faces:
            match = engine._match_known_people(face["embedding"], store)
            if not match or match["score"] < engine.match_threshold:
                continue
            if match.get("is_patient"):
                continue
            person = next(
                (entry for entry in store.get("people", []) if entry["id"] == match["person_id"]),
                {},
            )
            rel = person.get("relationship", "")
            label = f"{match['name']} ({rel})" if rel else match["name"]
            if label.casefold() not in {existing.casefold() for existing in detected_people}:
                detected_people.append(label)
    except Exception as e:
        print(f"Face auto-tagging error: {e}")

    # Automatic EXIF photo timestamp & GPS extraction
    exif_data = exif_service.extract_exif_metadata(content)

    return {
        "image_url": image_url,
        "filename": safe_filename,
        "detected_people": detected_people,
        "detected_people_str": ", ".join(detected_people),
        "exif": exif_data
    }

@router.post("/generate-story", response_model=StoryGenerateResponse)
def generate_story(req: StoryGenerateRequest):
    """
    Contextual Narrative Prompting: generates warm, soothing AI storytelling
    for personal memories to guide memory recall.
    """
    narrative = companion_service.generate_narrative_story(
        title=req.title,
        tagged_people=req.tagged_people,
        location=req.location,
        date_occurred=req.date_occurred,
        category=req.category or "Family",
        anecdote=req.anecdote
    )
    return {"story": narrative}

def transcribe_audio_file(file_path: str) -> str:
    """
    Attempt to transcribe an audio file using speech_recognition.
    Supports WAV natively; gracefully handles conversions if pydub/ffmpeg is available.
    """
    try:
        import speech_recognition as sr
        r = sr.Recognizer()
        ext = os.path.splitext(file_path)[1].lower()

        # If it's a WAV file, speech_recognition reads it directly via stdlib wave
        if ext == ".wav":
            with sr.AudioFile(file_path) as source:
                audio_data = r.record(source)
                return r.recognize_google(audio_data)

        # If not WAV, try converting via pydub if possible
        try:
            from pydub import AudioSegment
            temp_wav = file_path + ".temp.wav"
            sound = AudioSegment.from_file(file_path)
            sound.export(temp_wav, format="wav")
            try:
                with sr.AudioFile(temp_wav) as source:
                    audio_data = r.record(source)
                    return r.recognize_google(audio_data)
            finally:
                if os.path.exists(temp_wav):
                    os.remove(temp_wav)
        except Exception as e:
            print(f"Non-wav conversion note: {e}")
            return ""
    except Exception as e:
        print(f"Audio transcription error: {e}")
        return ""

@router.post("/upload-audio")
async def upload_memory_audio(file: UploadFile = File(...)):
    """
    Upload an audio recording (.wav, .mp3, .m4a, .webm) for a memory,
    save it to media storage, and automatically transcribe speech to text.
    """
    content = await file.read()
    ext = os.path.splitext(file.filename)[1] or ".webm"
    safe_filename = f"audio_{uuid.uuid4().hex[:10]}{ext}"
    dest_path = os.path.join(UPLOADS_DIR, safe_filename)

    with open(dest_path, "wb") as f:
        f.write(content)

    audio_url = f"/static/uploads/{safe_filename}"
    transcription = transcribe_audio_file(dest_path)

    return {
        "audio_url": audio_url,
        "filename": safe_filename,
        "transcription": transcription,
        "success": True
    }
