from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.companion import CompanionChatRequest, CompanionChatResponse, KnowledgeTagsResponse
from app.services.companion_service import companion_service

router = APIRouter(prefix="/companion", tags=["companion"])

@router.post("/chat", response_model=CompanionChatResponse)
def chat_with_companion(req: CompanionChatRequest, db: Session = Depends(get_db)):
    result = companion_service.answer_query(req.message, db)
    return result

@router.get("/tags", response_model=KnowledgeTagsResponse)
def get_linked_knowledge_tags(db: Session = Depends(get_db)):
    """Returns all interlinked knowledge tags structured across domains for Gemini grounding."""
    return companion_service.get_knowledge_tags(db)
