from datetime import datetime
from typing import List, Optional, Literal
from pydantic import BaseModel, Field


class ExperienceItem(BaseModel):
    type: Literal["theatre", "film", "web", "commercial", "audio", "other"] = "theatre"
    title: str = Field(..., min_length=1, max_length=200)
    year: str = Field(..., min_length=4, max_length=10)
    role: str = Field(..., min_length=1, max_length=200)
    location: Optional[str] = ""


class MediaItem(BaseModel):
    type: Literal["image", "video", "resume"] = "image"
    url: str
    title: Optional[str] = ""
    public_id: Optional[str] = None
    created_at: Optional[datetime] = None


class ArtistProfileBase(BaseModel):
    name: str
    headline: Optional[str] = ""
    bio: Optional[str] = ""
    professions: List[str] = Field(default_factory=list)
    skills: List[str] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    gender: Optional[str] = None
    city: str = "Pune"
    experiences: List[ExperienceItem] = Field(default_factory=list)
    media: List[MediaItem] = Field(default_factory=list)
    availability: str = "Available Immediately"
    visibility: Literal["public", "private"] = "public"
    allow_dossier_export: bool = True
    allow_teacher_contact_share: bool = True
    avatar: Optional[str] = None
    cover_image: Optional[str] = None


class ArtistProfileCreate(ArtistProfileBase):
    pass


class ArtistProfileUpdate(BaseModel):
    name: Optional[str] = None
    headline: Optional[str] = None
    bio: Optional[str] = None
    professions: Optional[List[str]] = None
    skills: Optional[List[str]] = None
    languages: Optional[List[str]] = None
    gender: Optional[str] = None
    city: Optional[str] = None
    experiences: Optional[List[ExperienceItem]] = None
    media: Optional[List[MediaItem]] = None
    availability: Optional[str] = None
    visibility: Optional[Literal["public", "private"]] = None
    allow_dossier_export: Optional[bool] = None
    allow_teacher_contact_share: Optional[bool] = None
    avatar: Optional[str] = None
    cover_image: Optional[str] = None


class ArtistProfileResponse(ArtistProfileBase):
    id: str
    user_id: str
    completeness: int = 0
    is_verified: bool = False
    verification_status: str = "unverified"  # unverified | pending | verified | rejected
    membership_tier: str = "free"
    membership_name: Optional[str] = None
    member_since: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class VerificationSubmission(BaseModel):
    id_proof_type: Literal["Aadhaar/PAN Masked", "CINTAA/Guild Card", "IMDB/Credit Link", "Theatre Program"] = "IMDB/Credit Link"
    proof_url: str = Field(..., min_length=5, max_length=500)
    notes: Optional[str] = ""


def calculate_completeness(profile: dict) -> int:
    """
    Computes profile completeness score (0-100):
    - Name & City: 10%
    - Headline & Bio: 15%
    - Professions (>=1): 15%
    - Languages (>=1): 10%
    - Skills (>=2): 10%
    - Experience credits (>=2): 15%
    - Profile Photo (avatar): 10%
    - Gallery Images (>=3 in media): 15%
    """
    score = 0
    if profile.get("name") and profile.get("city"):
        score += 10
    if profile.get("headline") and len(profile.get("bio", "")) > 30:
        score += 15
    elif profile.get("headline") or profile.get("bio"):
        score += 8

    professions = profile.get("professions", [])
    if professions and len(professions) >= 1:
        score += 15

    languages = profile.get("languages", [])
    if languages and len(languages) >= 1:
        score += 10

    skills = profile.get("skills", [])
    if skills and len(skills) >= 2:
        score += 10
    elif skills and len(skills) >= 1:
        score += 5

    experiences = profile.get("experiences", [])
    if experiences and len(experiences) >= 2:
        score += 15
    elif experiences and len(experiences) >= 1:
        score += 8

    media = profile.get("media", [])
    image_count = sum(1 for m in media if isinstance(m, dict) and m.get("type") == "image")

    if profile.get("avatar") or image_count >= 1:
        score += 10

    if image_count >= 3:
        score += 15
    elif image_count >= 1:
        score += 5

    return min(100, score)


def get_completeness_breakdown(profile: dict) -> dict:
    """Returns score, checklist items with tips for Profile Strength UI."""
    score = calculate_completeness(profile)
    media = profile.get("media", [])
    image_count = sum(1 for m in media if isinstance(m, dict) and m.get("type") == "image")
    video_count = sum(1 for m in media if isinstance(m, dict) and m.get("type") == "video")
    checklist = [
        {
            "key": "photo",
            "label": "High-resolution portrait photo",
            "completed": bool(profile.get("avatar") or image_count >= 1),
            "tip": "Upload a well-lit headshot (min 800x1000) with plain background.",
        },
        {
            "key": "gallery",
            "label": f"Gallery portfolio ({image_count}/3 photos)",
            "completed": image_count >= 3,
            "tip": "Add at least 3 photos: headshot, full-body, and on-stage/on-set still.",
        },
        {
            "key": "reel",
            "label": "Showreel / audition clip",
            "completed": video_count >= 1,
            "tip": "Add a 60–90 second monologue or performance reel link.",
        },
        {
            "key": "credits",
            "label": f"Stage & screen credits ({len(profile.get('experiences', []))}/2)",
            "completed": len(profile.get("experiences", [])) >= 2,
            "tip": "List natak, short film, or commercial credits with year and role.",
        },
        {
            "key": "skills",
            "label": f"Craft skills & languages ({len(profile.get('skills', []))} skills)",
            "completed": len(profile.get("skills", [])) >= 2 and len(profile.get("languages", [])) >= 1,
            "tip": "Tag accents, dance forms, or instruments so casting calls match you.",
        },
        {
            "key": "availability",
            "label": "Bio & current availability status",
            "completed": len(profile.get("bio", "")) > 30 and bool(profile.get("availability")),
            "tip": "Write a 2–3 sentence bio and confirm your shooting schedule.",
        },
    ]
    return {"score": score, "checklist": checklist}
