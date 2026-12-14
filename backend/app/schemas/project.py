from datetime import datetime
from typing import List, Optional, Literal
from pydantic import BaseModel, Field

class RoleBase(BaseModel):
    title: str = Field(..., min_length=2, max_length=150)
    requirement_text: str = Field(..., min_length=5)
    gender_preference: Optional[str] = None # Only when explicitly requested
    age_min: Optional[int] = None
    age_max: Optional[int] = None
    languages: List[str] = Field(default_factory=list)
    skills: List[str] = Field(default_factory=list)
    locations: List[str] = Field(default_factory=list)
    experience_types: List[str] = Field(default_factory=list)

class RoleCreate(RoleBase):
    pass

class RoleResponse(RoleBase):
    id: str
    project_id: str
    shortlisted_count: int = 0
    created_at: datetime

class ProjectBase(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    type: Literal["Feature Film", "Short Film", "Web Series", "Theatre Production", "Commercial / Ad", "Music Video", "Other"] = "Feature Film"
    description: str = Field(..., min_length=10)
    location: str = "Pune & Mumbai"
    status: Literal["Active Casting", "Shortlisting", "Auditioning", "Production", "Completed"] = "Active Casting"

class ProjectCreate(ProjectBase):
    roles: List[RoleCreate] = Field(default_factory=list)

class ProjectResponse(ProjectBase):
    id: str
    producer_id: str
    producer_name: Optional[str] = ""
    roles: List[RoleResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
