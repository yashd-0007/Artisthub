from datetime import datetime
from typing import List, Optional, Literal, Dict, Any
from pydantic import BaseModel, Field


# ==============================================================================
# CASTING CALLS
# ==============================================================================

class CastingCallCreate(BaseModel):
    project_id: Optional[str] = None
    project_title: str = Field(..., min_length=2, max_length=200)
    role_title: str = Field(..., min_length=2, max_length=200)
    profession: str = "Actor"
    description: str = Field(..., min_length=10, max_length=3000)
    requirements: List[str] = Field(default_factory=list)
    skills_required: List[str] = Field(default_factory=list)
    languages_required: List[str] = Field(default_factory=list)
    city: str = "Pune"
    shoot_dates: Optional[str] = ""
    budget: Optional[str] = ""
    deadline: Optional[str] = None


class CastingCallApplicationCreate(BaseModel):
    note: str = Field(..., min_length=5, max_length=1500)
    portfolio_media_urls: List[str] = Field(default_factory=list)


# ==============================================================================
# AUDITION SCHEDULING
# ==============================================================================

class AuditionSlotCreate(BaseModel):
    artist_user_id: str
    role_id: Optional[str] = None
    casting_call_id: Optional[str] = None
    title: str = Field(..., min_length=2, max_length=200)
    location: str = "Online Video Audition"
    proposed_slots: List[str] = Field(..., min_length=1)  # ISO datetime strings
    notes: Optional[str] = ""


class AuditionRespondRequest(BaseModel):
    action: Literal["accept", "decline", "counter"]
    chosen_slot: Optional[str] = None
    counter_slots: List[str] = Field(default_factory=list)
    note: Optional[str] = ""


# ==============================================================================
# LEARN & TEACHERS DIRECTORY
# ==============================================================================

TEACHER_CATEGORIES = [
    "Dance",
    "Music",
    "Acting & Theatre",
    "Voice & Diction",
    "Dialect Coaching",
    "Camera & Screen Acting",
    "Stunts & Martial Arts",
    "Fitness",
    "Improvisation",
    "Script Writing",
    "Directing Basics",
]


class TeacherBatchCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    schedule: str = Field(..., min_length=3, max_length=200)  # e.g. "Tue & Thu • 6:30 PM - 8:00 PM"
    mode: Literal["online", "offline", "hybrid"] = "hybrid"
    fee: float = Field(..., ge=0)
    seats: int = Field(default=15, ge=1, le=200)
    start_date: Optional[str] = None


class TeacherProfileUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    specialties: Optional[List[str]] = None
    bio: Optional[str] = None
    experience_years: Optional[int] = Field(default=None, ge=0, le=70)
    credentials: Optional[List[str]] = None
    languages: Optional[List[str]] = None
    city: Optional[str] = None
    mode: Optional[Literal["online", "offline", "hybrid"]] = None
    fee_per_class: Optional[float] = Field(default=None, ge=0)
    fee_per_month: Optional[float] = Field(default=None, ge=0)
    demo_video_url: Optional[str] = None
    avatar: Optional[str] = None
    gallery: Optional[List[str]] = None


class TeacherEnquiryCreate(BaseModel):
    message: str = Field(..., min_length=5, max_length=1500)
    enquiry_type: Literal["enquiry", "demo_class"] = "enquiry"
    preferred_date: Optional[str] = None
    share_contact: bool = True


class TeacherBatchEnrollRequest(BaseModel):
    batch_id: str
    payment_method: Literal["pay_at_class", "online_checkout"] = "pay_at_class"
    share_contact: bool = True


# ==============================================================================
# SHOOTING LOCATIONS & VENUES
# ==============================================================================

VENUE_CATEGORIES = [
    "Heritage Wadas & Forts",
    "Bungalows",
    "Studios & Floors",
    "Villages & Farms",
    "Beaches",
    "Hills & Ghats",
    "Theatres & Auditoriums",
    "Cafes & Restaurants",
    "Offices",
    "Schools & Colleges",
    "Temples & Ghats",
    "Vintage & Retro Sets",
]


class VenueCreate(BaseModel):
    name: str = Field(..., min_length=3, max_length=200)
    category: str
    description: str = Field(..., min_length=10, max_length=3000)
    city: str = "Pune"
    area: str = ""
    address: str = ""
    latitude: float = 18.5204
    longitude: float = 73.8567
    capacity: int = Field(default=40, ge=1)
    price_per_day: float = Field(..., ge=0)
    price_half_day: float = Field(..., ge=0)
    amenities: List[str] = Field(default_factory=list)
    rules: Optional[str] = ""
    suitable_for: List[str] = Field(default_factory=list)
    blocked_dates: List[str] = Field(default_factory=list)
    gallery: List[str] = Field(default_factory=list)
    contact_info: Optional[str] = ""


class VenueBookingRequestCreate(BaseModel):
    start_date: str
    end_date: str
    project_name: str = Field(..., min_length=2, max_length=200)
    shoot_type: str = "Film / Web Series"
    crew_size: int = Field(default=20, ge=1)
    notes: Optional[str] = ""


class VenueBookingRespondRequest(BaseModel):
    action: Literal["accept", "decline", "counter_offer"]
    counter_price_inr: Optional[float] = Field(default=None, ge=0)
    note: Optional[str] = ""


# ==============================================================================
# WEEKLY MEETUPS
# ==============================================================================

class MeetupCreate(BaseModel):
    meetup_type: Literal["project", "community"] = "community"
    project_id: Optional[str] = None
    title: str = Field(..., min_length=3, max_length=200)
    purpose: str = Field(..., min_length=3, max_length=300)
    date_time: str  # ISO string
    recurring_weekly: bool = False
    recurring_weekday: Optional[str] = None
    recurring_end_date: Optional[str] = None
    venue_id: Optional[str] = None
    venue_name: str = Field(..., min_length=2, max_length=200)
    address: str = ""
    latitude: Optional[float] = 18.5204
    longitude: Optional[float] = 73.8567
    city: str = "Pune"
    agenda: Optional[str] = ""
    dress_code: Optional[str] = "Smart Casual"
    max_capacity: int = Field(default=30, ge=2, le=500)


class MeetupRsvpRequest(BaseModel):
    status: Literal["going", "maybe", "cant"]


class MeetupCheckinRequest(BaseModel):
    code: str = Field(..., min_length=3, max_length=20)


# ==============================================================================
# REVIEWS & SKILL GAP COACH
# ==============================================================================

class ReviewCreate(BaseModel):
    target_type: Literal["teacher", "venue", "producer"]
    target_id: str
    booking_id: str
    rating: int = Field(..., ge=1, le=5)
    comment: str = Field(..., min_length=5, max_length=1500)


class SkillGapRequest(BaseModel):
    casting_call_id: Optional[str] = None
    role_text: Optional[str] = None
