from datetime import datetime
from typing import Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_database
from app.api.deps import get_optional_current_user, require_permission
from app.schemas.community import CastingCallCreate, CastingCallApplicationCreate
from app.services.audit_service import create_notification

router = APIRouter()


def _compute_call_match(artist: dict, call: dict) -> dict:
    """Computes match percentage & missing skills strictly from real artist profile vs call."""
    if not artist:
        return {"match_score": 0, "matched_reasons": [], "missing_skills": call.get("skills_required", [])}

    score = 20  # base
    matched = []
    missing = []

    req_prof = (call.get("profession") or "").lower()
    artist_profs = [p.lower() for p in artist.get("professions", [])]
    if req_prof and any(req_prof in p or p in req_prof for p in artist_profs):
        score += 25
        matched.append(call.get("profession"))

    req_city = (call.get("city") or "").lower()
    if req_city and req_city == (artist.get("city") or "").lower():
        score += 15
        matched.append(call.get("city"))

    req_langs = [l.lower() for l in call.get("languages_required", [])]
    artist_langs = [l.lower() for l in artist.get("languages", [])]
    if req_langs:
        lang_hits = [l for l in call.get("languages_required", []) if l.lower() in artist_langs]
        if lang_hits:
            score += min(15, 15 * len(lang_hits) // len(req_langs))
            matched.extend(lang_hits)

    req_skills = call.get("skills_required", [])
    artist_skills_blob = " ".join(artist.get("skills", []) + artist.get("professions", []) + [artist.get("bio", ""), artist.get("headline", "")]).lower()
    if req_skills:
        hit_count = 0
        for sk in req_skills:
            if sk.lower() in artist_skills_blob:
                hit_count += 1
                matched.append(sk)
            else:
                missing.append(sk)
        score += int(25 * (hit_count / len(req_skills)))
    else:
        score += 25

    return {
        "match_score": min(99, max(15, score)),
        "matched_reasons": matched,
        "missing_skills": missing,
    }


@router.get("/")
async def list_casting_calls(
    city: Optional[str] = Query(None),
    profession: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    mine_only: bool = Query(False),
    current_user: Optional[dict] = Depends(get_optional_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    query: dict = {"status": {"$ne": "closed"}}
    if city and city != "All":
        query["city"] = {"$regex": city, "$options": "i"}
    if profession and profession != "All":
        query["profession"] = {"$regex": profession, "$options": "i"}
    if search:
        rx = {"$regex": search, "$options": "i"}
        query["$or"] = [{"role_title": rx}, {"project_title": rx}, {"description": rx}, {"skills_required": rx}]
    if mine_only and current_user and current_user.get("role") == "producer":
        query["producer_id"] = str(current_user["id"])

    artist_profile = None
    applied_call_ids = set()
    user_role = current_user.get("role") if current_user else None
    if current_user and user_role == "artist":
        uid = str(current_user["id"])
        artist_profile = await db.artist_profiles.find_one({"user_id": uid})
        async for app in db.casting_applications.find({"artist_user_id": uid}, {"casting_call_id": 1}):
            applied_call_ids.add(app["casting_call_id"])

    cursor = db.casting_calls.find(query).sort("created_at", -1).limit(50)
    items = []
    async for c in cursor:
        cid = str(c["_id"])
        item = {
            "id": cid,
            "project_id": c.get("project_id"),
            "project_title": c.get("project_title"),
            "role_title": c.get("role_title"),
            "profession": c.get("profession", "Actor"),
            "description": c.get("description", ""),
            "requirements": c.get("requirements", []),
            "skills_required": c.get("skills_required", []),
            "languages_required": c.get("languages_required", []),
            "city": c.get("city", "Pune"),
            "shoot_dates": c.get("shoot_dates", ""),
            "budget": c.get("budget", ""),
            "deadline": c.get("deadline"),
            "producer_id": c.get("producer_id"),
            "producer_name": c.get("producer_name", "Production House"),
            "status": c.get("status", "open"),
            "is_sample": c.get("is_sample", False),
            "created_at": c.get("created_at"),
        }
        # Privacy: do NOT expose applicant counts or other applicants to artists
        if user_role in ["producer", "admin"] and (user_role == "admin" or str(c.get("producer_id")) == str(current_user.get("id"))):
            item["applicants_count"] = await db.casting_applications.count_documents({"casting_call_id": cid})
        if user_role == "artist":
            match = _compute_call_match(artist_profile, c)
            item.update(match)
            item["has_applied"] = cid in applied_call_ids
        items.append(item)

    if user_role == "artist":
        items.sort(key=lambda x: x.get("match_score", 0), reverse=True)
    return {"items": items, "total": len(items)}


@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_casting_call(
    payload: CastingCallCreate,
    current_user: dict = Depends(require_permission("casting_call:create_manage")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    now = datetime.utcnow()
    doc = {
        **payload.model_dump(),
        "producer_id": str(current_user["id"]),
        "producer_name": current_user.get("name"),
        "status": "open",
        "is_sample": False,
        "created_at": now,
        "updated_at": now,
    }
    res = await db.casting_calls.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    return doc


@router.post("/{call_id}/apply", status_code=status.HTTP_201_CREATED)
async def apply_to_casting_call(
    call_id: str,
    payload: CastingCallApplicationCreate,
    current_user: dict = Depends(require_permission("casting_call:apply")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    c_query = {"_id": ObjectId(call_id)} if ObjectId.is_valid(call_id) else {"_id": call_id}
    call = await db.casting_calls.find_one(c_query)
    if not call:
        raise HTTPException(status_code=404, detail="Casting call not found.")

    uid = str(current_user["id"])
    existing = await db.casting_applications.find_one({"casting_call_id": call_id, "artist_user_id": uid})
    if existing:
        raise HTTPException(status_code=400, detail="You have already applied to this casting call.")

    artist = await db.artist_profiles.find_one({"user_id": uid})
    if not artist:
        raise HTTPException(status_code=400, detail="Please complete your artist profile before applying.")

    match = _compute_call_match(artist, call)
    now = datetime.utcnow()
    app_doc = {
        "casting_call_id": call_id,
        "producer_id": call.get("producer_id"),
        "artist_user_id": uid,
        "artist_profile_id": str(artist["_id"]),
        "artist_name": artist.get("name", current_user.get("name")),
        "artist_city": artist.get("city", "Pune"),
        "artist_professions": artist.get("professions", []),
        "artist_avatar": artist.get("avatar"),
        "note": payload.note,
        "portfolio_media_urls": payload.portfolio_media_urls,
        "match_score": match["match_score"],
        "status": "applied",
        "created_at": now,
        "updated_at": now,
    }
    res = await db.casting_applications.insert_one(app_doc)
    app_doc["id"] = str(res.inserted_id)
    app_doc.pop("_id", None)

    await create_notification(
        db,
        call.get("producer_id"),
        "casting_application",
        f"New Application: {call.get('role_title')}",
        f"{artist.get('name')} applied for {call.get('role_title')} ({match['match_score']}% match).",
        "/casting-calls",
    )
    return app_doc


@router.get("/{call_id}/applicants")
async def list_casting_call_applicants(
    call_id: str,
    current_user: dict = Depends(require_permission("casting_call:view_applicants")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Producers & Admins ONLY. Artists get 403 Forbidden (applicants never see each other).
    """
    c_query = {"_id": ObjectId(call_id)} if ObjectId.is_valid(call_id) else {"_id": call_id}
    call = await db.casting_calls.find_one(c_query)
    if not call:
        raise HTTPException(status_code=404, detail="Casting call not found.")
    if current_user.get("role") != "admin" and str(call.get("producer_id")) != str(current_user["id"]):
        raise HTTPException(status_code=403, detail="Only the owning producer can view applicants.")

    cursor = db.casting_applications.find({"casting_call_id": call_id}).sort("match_score", -1)
    applicants = []
    async for app in cursor:
        app["id"] = str(app["_id"])
        app.pop("_id", None)
        applicants.append(app)
    return {"items": applicants, "total": len(applicants)}


@router.post("/{call_id}/applicants/{app_id}/shortlist")
async def shortlist_applicant_to_kanban(
    call_id: str,
    app_id: str,
    role_id: Optional[str] = Query(None),
    current_user: dict = Depends(require_permission("shortlist:manage_own")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    a_query = {"_id": ObjectId(app_id)} if ObjectId.is_valid(app_id) else {"_id": app_id}
    app_doc = await db.casting_applications.find_one(a_query)
    if not app_doc or app_doc.get("casting_call_id") != call_id:
        raise HTTPException(status_code=404, detail="Application not found.")

    c_query = {"_id": ObjectId(call_id)} if ObjectId.is_valid(call_id) else {"_id": call_id}
    call = await db.casting_calls.find_one(c_query)
    if not call:
        raise HTTPException(status_code=404, detail="Casting call not found.")

    target_role_id = role_id or call.get("role_id")
    if not target_role_id:
        # Ensure a linked project & role exist for Kanban management
        now = datetime.utcnow()
        proj_id = call.get("project_id")
        if not proj_id:
            p_res = await db.projects.insert_one({
                "producer_id": str(current_user["id"]),
                "title": call.get("project_title", "Casting Call Production"),
                "type": "Feature Film",
                "city": call.get("city", "Pune"),
                "status": "casting",
                "description": call.get("description", ""),
                "created_at": now,
                "updated_at": now,
            })
            proj_id = str(p_res.inserted_id)
        r_res = await db.roles.insert_one({
            "project_id": proj_id,
            "title": call.get("role_title"),
            "profession": call.get("profession", "Actor"),
            "city": call.get("city", "Pune"),
            "languages": call.get("languages_required", []),
            "description": call.get("description", ""),
            "status": "open",
            "shortlisted_count": 0,
            "created_at": now,
        })
        target_role_id = str(r_res.inserted_id)
        await db.casting_calls.update_one(c_query, {"$set": {"project_id": proj_id, "role_id": target_role_id}})

    now = datetime.utcnow()
    await db.shortlists.update_one(
        {"role_id": target_role_id, "artist_id": app_doc["artist_profile_id"]},
        {
            "$set": {
                "role_id": target_role_id,
                "artist_id": app_doc["artist_profile_id"],
                "status": "Shortlisted",
                "notes": f"Applied via Casting Call: {app_doc.get('note', '')[:200]}",
                "updated_at": now,
            },
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
    )
    await db.casting_applications.update_one(a_query, {"$set": {"status": "shortlisted", "updated_at": now}})
    count = await db.shortlists.count_documents({"role_id": target_role_id})
    await db.roles.update_one(
        {"_id": ObjectId(target_role_id) if ObjectId.is_valid(target_role_id) else target_role_id},
        {"$set": {"shortlisted_count": count}},
    )
    await create_notification(
        db,
        app_doc["artist_user_id"],
        "shortlisted",
        f"Shortlisted for {call.get('role_title')}",
        f"{call.get('producer_name')} moved your application into the casting shortlist.",
        "/casting-calls",
    )
    return {"success": True, "role_id": target_role_id, "project_id": call.get("project_id")}
