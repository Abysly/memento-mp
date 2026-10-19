from pydantic import BaseModel
from typing import Optional, List, Dict, Any

class CompanionChatRequest(BaseModel):
    message: str

class CompanionChatResponse(BaseModel):
    reply: str
    tone: str # "comforting", "reassuring", "celebratory", "guiding"
    suggested_questions: List[str]
    related_memory_id: Optional[int] = None
    related_person_id: Optional[int] = None
    related_medication_id: Optional[int] = None
    related_location_name: Optional[str] = None
    tags: Optional[List[str]] = []

    @property
    def response(self) -> str:
        return self.reply


class KnowledgeTagsResponse(BaseModel):
    patient_name: Optional[str] = None
    total_tags: int
    categories: Dict[str, List[Dict[str, Any]]]
    all_tags: List[str]
    xml_context_preview: str
