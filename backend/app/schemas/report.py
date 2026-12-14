from datetime import datetime
from typing import Optional, Literal
from pydantic import BaseModel, Field

ReportStatus = Literal["pending", "resolved", "dismissed"]

class ReportCreate(BaseModel):
    reported_entity_type: Literal["artist", "project", "message"]
    reported_entity_id: str
    reason: str = Field(..., min_length=5, max_length=1000)

class ReportResponse(BaseModel):
    id: str
    reporter_id: str
    reported_entity_type: str
    reported_entity_id: str
    reason: str
    status: ReportStatus = "pending"
    admin_notes: Optional[str] = ""
    created_at: datetime
    updated_at: datetime
