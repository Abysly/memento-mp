from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.memory import Memory
from app.schemas.memory import MemoryCreate, MemoryResponse

router = APIRouter(prefix="/memories", tags=["memories"])

@router.get("/", response_model=list[MemoryResponse])
def get_memories(db: Session = Depends(get_db)):
    # Correct query syntax:
    return db.query(Memory).all()

@router.post("/", response_model=MemoryResponse)
def create_memory(memory: MemoryCreate, db: Session = Depends(get_db)):
    db_memory = Memory(title=memory.title, description=memory.description)
    db.add(db_memory)
    db.commit()
    db.refresh(db_memory)
    return db_memory