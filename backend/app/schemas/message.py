from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field

class MessageCreate(BaseModel):
    receiver_id: str
    content: str = Field(..., min_length=1, max_length=5000)
    project_id: Optional[str] = None
    role_id: Optional[str] = None

class MessageResponse(BaseModel):
    id: str
    sender_id: str
    receiver_id: str
    sender_name: Optional[str] = None
    receiver_name: Optional[str] = None
    content: str
    project_id: Optional[str] = None
    role_id: Optional[str] = None
    is_read: bool = False
    created_at: datetime

class ThreadSummary(BaseModel):
    contact_id: str
    contact_name: str
    contact_role: str
    contact_avatar: Optional[str] = None
    last_message: str
    last_message_at: datetime
    unread_count: int = 0
