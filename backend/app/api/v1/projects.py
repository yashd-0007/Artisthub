from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from bson import ObjectId
from app.core.database import get_database
from app.schemas.project import ProjectCreate, ProjectResponse, RoleCreate, RoleResponse
from app.api.deps import require_role
from app.core.entitlements import check_and_enforce_entitlement
from motor.motor_asyncio import AsyncIOMotorDatabase

router = APIRouter()

@router.post("/", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    project_in: ProjectCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Creates a new regional film/theatre production project and optional embedded roles.
    Enforces subscription project quota for producers.
    """
    await check_and_enforce_entitlement(db, current_user, "create_project")
    producer_id = str(current_user["id"])
    now = datetime.utcnow()
    
    project_dict = {
        "producer_id": producer_id,
        "producer_name": current_user.get("name", ""),
        "title": project_in.title,
        "type": project_in.type,
        "description": project_in.description,
        "location": project_in.location,
        "status": project_in.status,
        "roles": [],
        "created_at": now,
        "updated_at": now
    }

    res = await db.projects.insert_one(project_dict)
    project_id = str(res.inserted_id)

    # Create associated roles
    created_roles = []
    for r in project_in.roles:
        role_dict = r.model_dump()
        role_dict["project_id"] = project_id
        role_dict["shortlisted_count"] = 0
        role_dict["created_at"] = now
        r_res = await db.roles.insert_one(role_dict)
        role_dict["id"] = str(r_res.inserted_id)
        created_roles.append(RoleResponse(**role_dict))

    project_dict["id"] = project_id
    project_dict["roles"] = created_roles
    return ProjectResponse(**project_dict)

@router.get("/", response_model=List[ProjectResponse])
async def list_producer_projects(
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Lists all productions created by the currently authenticated producer.
    """
    producer_id = str(current_user["id"])
    projects = []
    
    cursor = db.projects.find({"producer_id": producer_id}).sort("created_at", -1)
    async for p in cursor:
        p["id"] = str(p["_id"])
        
        # Load roles
        roles = []
        r_cursor = db.roles.find({"project_id": p["id"]})
        async for r in r_cursor:
            r["id"] = str(r["_id"])
            roles.append(RoleResponse(**r))
            
        p["roles"] = roles
        projects.append(ProjectResponse(**p))

    return projects

@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project_detail(
    project_id: str,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Returns full project details and structured casting roles.
    """
    query = {"_id": ObjectId(project_id)} if ObjectId.is_valid(project_id) else {"_id": project_id}
    project = await db.projects.find_one(query)
    
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    project["id"] = str(project["_id"])
    roles = []
    r_cursor = db.roles.find({"project_id": project["id"]})
    async for r in r_cursor:
        r["id"] = str(r["_id"])
        roles.append(RoleResponse(**r))
    project["roles"] = roles

    return ProjectResponse(**project)

@router.post("/{project_id}/roles", response_model=RoleResponse, status_code=status.HTTP_201_CREATED)
async def add_role_to_project(
    project_id: str,
    role_in: RoleCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Adds a new audition/casting role specification to an existing project.
    """
    p_query = {"_id": ObjectId(project_id)} if ObjectId.is_valid(project_id) else {"_id": project_id}
    project = await db.projects.find_one(p_query)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    role_dict = role_in.dict()
    role_dict["project_id"] = project_id
    role_dict["shortlisted_count"] = 0
    role_dict["created_at"] = datetime.utcnow()

    res = await db.roles.insert_one(role_dict)
    role_dict["id"] = str(res.inserted_id)
    return RoleResponse(**role_dict)
