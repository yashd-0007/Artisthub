from datetime import datetime
from typing import Optional, Literal, List
from pydantic import BaseModel, EmailStr, Field

UserRole = Literal["artist", "producer", "teacher", "venue_owner", "admin"]
LanguageCode = Literal["en", "mr", "hi"]


class UserBase(BaseModel):
    email: EmailStr
    name: str = Field(..., min_length=2, max_length=100)
    role: UserRole
    city: Optional[str] = "Pune"


class UserCreate(UserBase):
    password: str = Field(..., min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=6, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: Optional[str] = None
    new_password: str = Field(..., min_length=6, max_length=128)


class UserPreferencesUpdate(BaseModel):
    preferred_language: Optional[LanguageCode] = None


class UserResponse(UserBase):
    id: str
    is_active: bool = True
    is_verified: bool = False
    preferred_language: str = "en"
    membership_tier: str = "free"
    membership_name: Optional[str] = None
    member_since: Optional[datetime] = None
    artist_id: Optional[str] = None
    permissions: List[str] = Field(default_factory=list)
    created_at: datetime

    model_config = {"from_attributes": True}


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user: UserResponse
