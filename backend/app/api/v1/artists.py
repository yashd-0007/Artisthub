from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_database
from app.core.entitlements import get_user_subscription
from app.schemas.artist_profile import (
    ArtistProfileUpdate,
    ArtistProfileResponse,
    VerificationSubmission,
    calculate_completeness,
    get_completeness_breakdown,
)
from app.api.deps import get_current_user, get_optional_current_user, require_permission

router = APIRouter()


async def _enrich_artist_doc(db: AsyncIOMotorDatabase, doc: dict) -> dict:
    doc["id"] = str(doc["_id"])
    doc["_id"] = str(doc["_id"])
    if not doc.get("avatar") and doc.get("media"):
        first_img = next(
            (m.get("url") for m in doc["media"] if isinstance(m, dict) and m.get("type") == "image"),
            None,
        )
        if first_img:
            doc["avatar"] = first_img
    doc["completeness"] = calculate_completeness(doc)

    # Sync verification & membership status from users & subscriptions
    uid = str(doc.get("user_id", ""))
    if uid:
        u_query = {"_id": ObjectId(uid)} if ObjectId.is_valid(uid) else {"_id": uid}
        user_doc = await db.users.find_one(u_query, {"is_verified": 1})
        if user_doc:
            doc["is_verified"] = bool(user_doc.get("is_verified", doc.get("is_verified", False)))
        sub = await get_user_subscription(db, uid, "artist")
        if sub and sub.get("status") == "active" and sub.get("plan_tier") != "free":
            doc["membership_tier"] = sub.get("plan_tier", "free")
            doc["membership_name"] = sub.get("plan_name")
            doc["member_since"] = sub.get("member_since") or sub.get("current_period_start")
        else:
            doc["membership_tier"] = "free"
            doc["membership_name"] = None
            doc["member_since"] = None
    return doc


@router.get("/me", response_model=ArtistProfileResponse)
async def get_my_artist_profile(
    current_user: dict = Depends(require_permission("artist:view_own_profile")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Retrieves the authenticated artist's own profile."""
    user_id = str(current_user["id"])
    profile = await db.artist_profiles.find_one({"user_id": user_id})
    if not profile:
        now = datetime.utcnow()
        profile = {
            "user_id": user_id,
            "name": current_user["name"],
            "headline": f"Regional {current_user.get('city', 'Pune')} Artist",
            "bio": "",
            "professions": ["Actor"],
            "skills": [],
            "languages": ["Marathi", "Hindi"],
            "gender": None,
            "city": current_user.get("city", "Pune"),
            "experiences": [],
            "media": [],
            "availability": "Available Immediately",
            "visibility": "public",
            "allow_dossier_export": True,
            "allow_teacher_contact_share": True,
            "avatar": None,
            "cover_image": None,
            "completeness": 35,
            "is_verified": bool(current_user.get("is_verified", False)),
            "verification_status": "verified" if current_user.get("is_verified") else "unverified",
            "created_at": now,
            "updated_at": now,
        }
        res = await db.artist_profiles.insert_one(profile)
        profile["_id"] = res.inserted_id

    enriched = await _enrich_artist_doc(db, profile)
    return ArtistProfileResponse(**enriched)


@router.get("/me/completeness")
async def get_my_completeness_breakdown(
    current_user: dict = Depends(require_permission("artist:view_own_profile")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Returns Profile Strength score, checklist, and actionable tips."""
    user_id = str(current_user["id"])
    profile = await db.artist_profiles.find_one({"user_id": user_id}) or {}
    return get_completeness_breakdown(profile)


@router.get("/me/analytics")
async def get_my_analytics(
    current_user: dict = Depends(require_permission("artist:view_own_analytics")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Returns artist's own profile views, shortlists, and search appearance analytics."""
    user_id = str(current_user["id"])
    profile = await db.artist_profiles.find_one({"user_id": user_id})
    profile_id = str(profile["_id"]) if profile else user_id

    profile_views = await db.analytics_events.count_documents({
        "entity_type": "artist",
        "entity_id": {"$in": [profile_id, user_id]},
        "event_type": "profile_view",
    })
    search_appearances = await db.analytics_events.count_documents({
        "entity_type": "artist",
        "entity_id": {"$in": [profile_id, user_id]},
        "event_type": "search_appearance",
    })
    shortlist_count = await db.shortlists.count_documents({
        "artist_id": {"$in": [profile_id, user_id]}
    })
    applications_count = await db.casting_applications.count_documents({"artist_user_id": user_id})

    sub = await get_user_subscription(db, user_id, "artist")
    has_full_analytics = bool(sub.get("entitlements", {}).get("profile_views_analytics", False))

    return {
        "profile_views": profile_views,
        "search_appearances": search_appearances,
        "shortlist_count": shortlist_count,
        "applications_count": applications_count,
        "has_detailed_analytics": has_full_analytics,
        "plan_tier": sub.get("plan_tier", "free"),
    }


@router.post("/me/verification")
async def submit_verification_request(
    req: VerificationSubmission,
    current_user: dict = Depends(require_permission("artist:submit_verification")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Artist submits proof for Admin Verified Badge review."""
    user_id = str(current_user["id"])
    now = datetime.utcnow()

    existing = await db.verifications.find_one({"user_id": user_id, "status": "pending"})
    if existing:
        raise HTTPException(status_code=400, detail="You already have a verification request pending admin review.")

    doc = {
        "user_id": user_id,
        "user_name": current_user.get("name"),
        "user_email": current_user.get("email"),
        "role": "artist",
        "id_proof_type": req.id_proof_type,
        "proof_url": req.proof_url,
        "notes": req.notes or "",
        "status": "pending",
        "is_sample": False,
        "created_at": now,
        "updated_at": now,
    }
    res = await db.verifications.insert_one(doc)
    await db.artist_profiles.update_one(
        {"user_id": user_id},
        {"$set": {"verification_status": "pending", "updated_at": now}},
    )
    return {"id": str(res.inserted_id), "status": "pending", "message": "Verification proof submitted for admin review."}


@router.put("/me", response_model=ArtistProfileResponse)
async def update_my_artist_profile(
    profile_update: ArtistProfileUpdate,
    current_user: dict = Depends(require_permission("artist:edit_own_profile")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    update_data = {k: v for k, v in profile_update.model_dump(exclude_unset=True).items()}
    update_data["updated_at"] = datetime.utcnow()

    if "experiences" in update_data and update_data["experiences"]:
        update_data["experiences"] = [exp if isinstance(exp, dict) else exp.dict() for exp in update_data["experiences"]]
    if "media" in update_data and update_data["media"]:
        update_data["media"] = [m if isinstance(m, dict) else m.dict() for m in update_data["media"]]

    existing = await db.artist_profiles.find_one({"user_id": user_id})
    if not existing:
        merged = {**update_data, "user_id": user_id, "created_at": datetime.utcnow()}
    else:
        merged = {**existing, **update_data}

    update_data["completeness"] = calculate_completeness(merged)
    await db.artist_profiles.update_one({"user_id": user_id}, {"$set": update_data}, upsert=True)

    updated_profile = await db.artist_profiles.find_one({"user_id": user_id})
    enriched = await _enrich_artist_doc(db, updated_profile)
    return ArtistProfileResponse(**enriched)


_DISCOVERABLE_ARTIST_FILTER = {
    "visibility": "public",
    "is_test": {"$ne": True},
    "avatar": {"$nin": [None, ""]},
    "experiences.0": {"$exists": True},
}


@router.get("/featured")
async def get_featured_artists(
    profession: Optional[str] = Query(None, description="Filter by craft"),
    limit: int = Query(8, ge=1, le=24),
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Featured artists showcase for producers and admin ONLY.
    Anonymous visitors get 401; artists, teachers, and venue owners get 403.
    """
    if current_user.get("role") not in ("producer", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only producers and admins can view artist cards.",
        )

    query: dict = {**_DISCOVERABLE_ARTIST_FILTER}
    if profession and profession != "All":
        query["professions"] = {"$regex": profession, "$options": "i"}

    cursor = db.artist_profiles.find(query).sort([("is_featured", -1), ("completeness", -1), ("created_at", -1)]).limit(limit)
    profiles = []
    async for doc in cursor:
        profiles.append(await _enrich_artist_doc(db, doc))
    return {"items": profiles, "total": len(profiles)}


@router.get("/browse")
async def browse_artists(
    profession: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
    language: Optional[str] = Query(None),
    skill: Optional[str] = Query(None),
    experience_type: Optional[str] = Query(None),
    availability: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    sort_by: str = Query("completeness", pattern="^(completeness|recent|experiences)$"),
    page: int = Query(1, ge=1),
    limit: int = Query(12, ge=1, le=50),
    current_user: dict = Depends(require_permission("artist:browse")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Talent discovery directory restricted to Producer and Admin roles (403 for Artists)."""
    query: dict = {**_DISCOVERABLE_ARTIST_FILTER}

    if profession and profession != "All":
        query["professions"] = {"$regex": profession, "$options": "i"}
    if city and city != "All":
        query["city"] = {"$regex": city, "$options": "i"}
    if language and language != "All":
        query["languages"] = {"$regex": language, "$options": "i"}
    if skill:
        query["skills"] = {"$regex": skill, "$options": "i"}
    if availability and availability != "All":
        query["availability"] = availability
    if experience_type and experience_type != "All":
        query["experiences.type"] = experience_type

    if search:
        search_regex = {"$regex": search, "$options": "i"}
        query["$or"] = [
            {"name": search_regex},
            {"headline": search_regex},
            {"bio": search_regex},
            {"skills": search_regex},
        ]

    sort_criteria = [("is_featured", -1), ("completeness", -1)]
    if sort_by == "recent":
        sort_criteria = [("created_at", -1)]

    skip = (page - 1) * limit
    total = await db.artist_profiles.count_documents(query)
    cursor = db.artist_profiles.find(query).sort(sort_criteria).skip(skip).limit(limit)

    profiles = []
    now = datetime.utcnow()
    async for doc in cursor:
        enriched = await _enrich_artist_doc(db, doc)
        profiles.append(enriched)
        # Track search appearance analytics
        await db.analytics_events.insert_one({
            "entity_type": "artist",
            "entity_id": enriched["id"],
            "event_type": "search_appearance",
            "actor_id": str(current_user["id"]),
            "created_at": now,
        })

    return {
        "items": profiles,
        "total": total,
        "page": page,
        "limit": limit,
        "total_pages": (total + limit - 1) // limit if limit else 1,
    }


@router.get("/stats")
async def get_platform_stats(db: AsyncIOMotorDatabase = Depends(get_database)):
    artists_count = await db.artist_profiles.count_documents(_DISCOVERABLE_ARTIST_FILTER)
    productions_count = await db.projects.count_documents({})
    roles_count = await db.roles.count_documents({})
    shortlists_count = await db.shortlists.count_documents({})
    teachers_count = await db.teachers.count_documents({"is_active": True})
    venues_count = await db.venues.count_documents({"is_active": True})

    return {
        "active_artists": artists_count,
        "regional_productions": productions_count,
        "roles_open": roles_count,
        "castings_completed": shortlists_count,
        "teachers_count": teachers_count,
        "venues_count": venues_count,
        "hubs": ["Pune", "Mumbai", "Kolhapur", "Nashik"],
    }


@router.get("/{artist_id}", response_model=ArtistProfileResponse)
async def get_artist_by_id(
    artist_id: str,
    current_user: Optional[dict] = Depends(get_optional_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Retrieves profile details for a specific artist.
    STRICT PRIVACY RULE:
    - If caller is an authenticated artist, they can open ONLY their own profile.
      Requesting any other artist's ID returns 403 Forbidden.
    - Private profiles are hidden from everyone except the owner and admins.
    """
    query = {"_id": ObjectId(artist_id)} if ObjectId.is_valid(artist_id) else {"_id": artist_id}
    profile = await db.artist_profiles.find_one(query)
    if not profile:
        profile = await db.artist_profiles.find_one({"user_id": artist_id})

    if not profile:
        # Even if nonexistent, block artist tokens from probing IDs
        if current_user and current_user.get("role") == "artist":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Artists can only view their own profile.",
            )
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artist profile not found")

    is_owner = current_user and str(current_user["id"]) == str(profile.get("user_id"))

    if current_user:
        role = current_user.get("role")
        if role == "artist" and not is_owner:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Privacy rule: artists can only view their own profile.",
            )
        if role in ["teacher", "venue_owner"] and not is_owner:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access forbidden: you do not have permission to view artist portfolios.",
            )

    if profile.get("visibility") == "private" and not is_owner and (not current_user or current_user.get("role") != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artist profile is private")

    # Record profile view event if viewed by producer
    if current_user and current_user.get("role") == "producer" and not is_owner:
        await db.analytics_events.insert_one({
            "entity_type": "artist",
            "entity_id": str(profile["_id"]),
            "event_type": "profile_view",
            "actor_id": str(current_user["id"]),
            "created_at": datetime.utcnow(),
        })

    enriched = await _enrich_artist_doc(db, profile)
    return ArtistProfileResponse(**enriched)
