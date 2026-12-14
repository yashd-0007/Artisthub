from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Query
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_database
from app.api.deps import get_current_user, get_optional_current_user

router = APIRouter()


@router.get("/notifications")
async def list_my_notifications(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    items = []
    unread = 0
    async for n in db.notifications.find({"user_id": uid}).sort("created_at", -1).limit(50):
        is_read = bool(n.get("is_read", False))
        if not is_read:
            unread += 1
        items.append({
            "id": str(n["_id"]),
            "type": n.get("type", "system"),
            "title": n.get("title"),
            "body": n.get("body"),
            "link": n.get("link", "/notifications"),
            "is_read": is_read,
            "created_at": n.get("created_at"),
        })
    return {"items": items, "unread_count": unread}


@router.patch("/notifications/{notif_id}/read")
async def mark_notification_read(
    notif_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(notif_id)} if ObjectId.is_valid(notif_id) else {"_id": notif_id}
    await db.notifications.update_one({**q, "user_id": str(current_user["id"])}, {"$set": {"is_read": True}})
    return {"success": True}


@router.post("/notifications/read-all")
async def mark_all_notifications_read(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    await db.notifications.update_many({"user_id": str(current_user["id"]), "is_read": False}, {"$set": {"is_read": True}})
    return {"success": True}


@router.get("/search")
async def global_role_scoped_search(
    q: str = Query(..., min_length=1, max_length=100),
    current_user: Optional[dict] = Depends(get_optional_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Global search strictly scoped by role permissions:
    - Artists NEVER see other artists in search results (returns only teachers, venues, casting calls, community meetups).
    - Producers & Admins also see matching public artists.
    """
    rx = {"$regex": q, "$options": "i"}
    role = current_user.get("role") if current_user else None

    teachers = []
    async for t in db.teachers.find({"is_active": True, "$or": [{"name": rx}, {"category": rx}, {"specialties": rx}, {"city": rx}]}).limit(6):
        teachers.append({"id": str(t["_id"]), "name": t["name"], "category": t.get("category"), "city": t.get("city"), "link": f"/learn/{t['_id']}"})

    venues = []
    async for v in db.venues.find({"is_active": True, "$or": [{"name": rx}, {"category": rx}, {"city": rx}, {"area": rx}]}).limit(6):
        venues.append({"id": str(v["_id"]), "name": v["name"], "category": v.get("category"), "city": v.get("city"), "link": f"/locations/{v['_id']}"})

    casting_calls = []
    async for c in db.casting_calls.find({"status": "open", "$or": [{"role_title": rx}, {"project_title": rx}, {"city": rx}, {"profession": rx}]}).limit(6):
        casting_calls.append({"id": str(c["_id"]), "title": c["role_title"], "project": c.get("project_title"), "city": c.get("city"), "link": "/casting-calls"})

    meetups = []
    async for m in db.meetups.find({"meetup_type": "community", "$or": [{"title": rx}, {"purpose": rx}, {"city": rx}]}).limit(6):
        meetups.append({"id": str(m["_id"]), "title": m["title"], "city": m.get("city"), "date_time": m.get("date_time"), "link": "/meetups"})

    artists = []
    if role in ["producer", "admin"]:
        async for a in db.artist_profiles.find({"visibility": "public", "$or": [{"name": rx}, {"headline": rx}, {"skills": rx}, {"city": rx}]}).limit(6):
            artists.append({"id": str(a["_id"]), "name": a["name"], "professions": a.get("professions", []), "city": a.get("city"), "link": f"/artists/{a['_id']}"})

    return {
        "teachers": teachers,
        "venues": venues,
        "casting_calls": casting_calls,
        "meetups": meetups,
        "artists": artists,
    }


@router.get("/community/updates")
async def get_community_updates(
    current_user: Optional[dict] = Depends(get_optional_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Returns community feed items (new casting calls, workshops/teachers, upcoming community meetups)."""
    updates = []

    async for c in db.casting_calls.find({"status": "open"}).sort("created_at", -1).limit(4):
        updates.append({
            "id": f"call_{c['_id']}",
            "kind": "casting_call",
            "title": f"Casting Call: {c.get('role_title')}",
            "subtitle": f"{c.get('project_title')} • {c.get('city')}",
            "link": "/casting-calls",
            "created_at": c.get("created_at", datetime.utcnow()),
        })

    async for m in db.meetups.find({"meetup_type": "community", "status": "scheduled"}).sort("created_at", -1).limit(4):
        updates.append({
            "id": f"meetup_{m['_id']}",
            "kind": "meetup",
            "title": f"Community Meetup: {m.get('title')}",
            "subtitle": f"{m.get('venue_name')} • {m.get('city')}",
            "link": "/meetups",
            "created_at": m.get("created_at", datetime.utcnow()),
        })

    async for t in db.teachers.find({"is_active": True, "is_featured": True}).sort("created_at", -1).limit(3):
        updates.append({
            "id": f"teacher_{t['_id']}",
            "kind": "workshop",
            "title": f"Mentor Spotlight: {t.get('name')}",
            "subtitle": f"{t.get('category')} • {t.get('city')}",
            "link": f"/learn/{t['_id']}",
            "created_at": t.get("created_at", datetime.utcnow()),
        })

    updates.sort(key=lambda x: str(x.get("created_at", "")), reverse=True)
    return {"items": updates[:8]}
