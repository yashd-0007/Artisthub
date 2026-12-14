from datetime import datetime
from typing import Optional, Literal
from pydantic import BaseModel, Field

ShortlistStatus = Literal["Considering", "Shortlisted", "Contacted", "Hired"]

class ShortlistCreate(BaseModel):
    role_id: str
    artist_id: str
    status: ShortlistStatus = "Considering"
    notes: Optional[str] = ""

class ShortlistUpdate(BaseModel):
    status: Optional[ShortlistStatus] = None
    notes: Optional[str] = None

class ShortlistResponse(BaseModel):
    id: str
    role_id: str
    artist_id: str
    status: ShortlistStatus
    notes: Optional[str] = ""
    artist_name: Optional[str] = None
    artist_city: Optional[str] = None
    artist_avatar: Optional[str] = None
    artist_professions: Optional[list] = None
    created_at: datetime
    updated_at: datetime
