from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field

class CopilotParseRequest(BaseModel):
    requirement_text: Optional[str] = None
    prompt: Optional[str] = None

    def get_text(self) -> str:
        text = self.requirement_text or self.prompt or ""
        if len(text.strip()) < 3:
            raise ValueError("Casting requirement text must be provided.")
        return text.strip()

class CopilotParsedCriteria(BaseModel):
    profession: Optional[str] = None
    gender: Optional[str] = None  # Populated ONLY when explicitly declared by producer
    languages: List[str] = Field(default_factory=list)
    locations: List[str] = Field(default_factory=list)
    experience_types: List[str] = Field(default_factory=list)
    skills: List[str] = Field(default_factory=list)
    availability: Optional[str] = None
    must_have: List[str] = Field(default_factory=list)
    nice_to_have: List[str] = Field(default_factory=list)

class CopilotMatchRequest(BaseModel):
    criteria: CopilotParsedCriteria
    limit: int = 24
    role_id: Optional[str] = None

class ArtistMatchCard(BaseModel):
    id: str
    name: str
    headline: Optional[str] = ""
    bio: Optional[str] = ""
    city: str
    professions: List[str] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    skills: List[str] = Field(default_factory=list)
    experiences: List[Dict[str, Any]] = Field(default_factory=list)
    media: List[Dict[str, Any]] = Field(default_factory=list)
    avatar: Optional[str] = None
    availability: Optional[str] = "Available Immediately"
    completeness: int = 100
    score: int = Field(..., ge=0, le=100)
    reasons_matched: List[str] = Field(default_factory=list)
    reasons_missing: List[str] = Field(default_factory=list)
    theatre_years: int = 0
    experiences_count: int = 0

class CopilotMatchResponse(BaseModel):
    total_searched: int
    matches: List[ArtistMatchCard]
    summary_explanation: str
    criteria_used: Optional[CopilotParsedCriteria] = None
    relaxation_suggestions: List[str] = Field(default_factory=list)

class ChatMessage(BaseModel):
    role: Literal["user", "assistant", "system"]
    content: str
    criteria: Optional[CopilotParsedCriteria] = None

class CopilotChatRequest(BaseModel):
    message: str
    history: List[ChatMessage] = Field(default_factory=list)
    current_criteria: Optional[CopilotParsedCriteria] = None
    active_artist_ids: List[str] = Field(default_factory=list)
    role_id: Optional[str] = None
    project_title: Optional[str] = None
    role_title: Optional[str] = None

class CopilotChatResponse(BaseModel):
    reply: str
    criteria: CopilotParsedCriteria
    action_type: Literal["match", "rerank", "compare", "shortlist", "draft_outreach", "relax_criteria", "info"] = "match"
    action_payload: Optional[Any] = None
    mode: Literal["ai", "basic"] = "basic"
    suggested_chips: List[str] = Field(default_factory=list)
    relaxation_suggestions: List[str] = Field(default_factory=list)

class CopilotActionRequest(BaseModel):
    action: Literal["rerank", "compare", "shortlist", "draft_outreach"]
    role_id: Optional[str] = None
    artist_ids: List[str] = Field(default_factory=list)
    instruction: Optional[str] = None # e.g. "most theatre experience first"
    project_title: Optional[str] = None
    role_title: Optional[str] = None

class CopilotActionResponse(BaseModel):
    action: str
    result: Any
    message: Optional[str] = None
