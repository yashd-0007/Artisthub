from datetime import datetime
from typing import Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_database
from app.core.entitlements import check_and_enforce_entitlement
from app.api.deps import get_current_user, get_optional_current_user, require_permission
from app.schemas.community import (
    VENUE_CATEGORIES,
    VenueCreate,
    VenueBookingRequestCreate,
    VenueBookingRespondRequest,
)
from app.services.audit_service import create_notification

router = APIRouter()


@router.get("/categories")
async def list_venue_categories():
    return {"categories": VENUE_CATEGORIES}


@router.get("/")
async def list_venues(
    city: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    max_budget: Optional[float] = Query(None),
    amenity: Optional[str] = Query(None),
    date: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(24, ge=1, le=50),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    query: dict = {"is_active": True}
    if city and city != "All":
        query["city"] = {"$regex": city, "$options": "i"}
    if category and category != "All":
        query["category"] = {"$regex": category, "$options": "i"}
    if max_budget is not None:
        query["price_per_day"] = {"$lte": max_budget}
    if amenity and amenity != "All":
        query["amenities"] = {"$regex": amenity, "$options": "i"}
    if date:
        query["blocked_dates"] = {"$ne": date}
    if search:
        rx = {"$regex": search, "$options": "i"}
        query["$or"] = [
            {"name": rx},
            {"area": rx},
            {"description": rx},
            {"category": rx},
            {"suitable_for": rx},
        ]

    total = await db.venues.count_documents(query)
    cursor = (
        db.venues.find(query)
        .sort([("is_featured", -1), ("rating", -1), ("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
    )
    items = []
    async for v in cursor:
        v["id"] = str(v["_id"])
        v.pop("_id", None)
        items.append(v)

    return {"items": items, "total": total, "page": page, "limit": limit}


@router.get("/owner/dashboard")
async def get_venue_owner_dashboard(
    current_user: dict = Depends(require_permission("venue:manage_own_listings")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    listings = []
    listing_ids = []
    async for v in db.venues.find({"owner_id": uid}).sort("created_at", -1):
        vid = str(v["_id"])
        listing_ids.append(vid)
        v["id"] = vid
        v.pop("_id", None)
        listings.append(v)

    bookings = []
    total_earnings = 0.0
    async for b in db.venue_bookings.find({"owner_id": uid}).sort("created_at", -1):
        b["id"] = str(b["_id"])
        b.pop("_id", None)
        if b.get("status") in ["accepted", "completed"]:
            total_earnings += float(b.get("agreed_price_inr") or b.get("quoted_price_inr") or 0)
        bookings.append(b)

    views_count = await db.analytics_events.count_documents({
        "entity_type": "venue",
        "entity_id": {"$in": listing_ids},
    }) if listing_ids else 0

    return {
        "listings": listings,
        "bookings": bookings,
        "stats": {
            "listings_count": len(listings),
            "pending_requests": sum(1 for b in bookings if b.get("status") == "pending"),
            "confirmed_bookings": sum(1 for b in bookings if b.get("status") in ["accepted", "completed"]),
            "total_earnings_inr": total_earnings,
            "views_count": views_count,
        },
    }


@router.get("/bookings/my")
async def list_producer_venue_bookings(
    current_user: dict = Depends(require_permission("venue:book")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    items = []
    async for b in db.venue_bookings.find({"producer_id": uid}).sort("created_at", -1):
        b["id"] = str(b["_id"])
        b.pop("_id", None)
        items.append(b)
    return {"items": items}


@router.get("/saved/my")
async def list_saved_venues(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    items = []
    async for s in db.saved_venues.find({"user_id": uid}).sort("created_at", -1):
        vid = s["venue_id"]
        v = await db.venues.find_one({"_id": ObjectId(vid) if ObjectId.is_valid(vid) else vid})
        if v:
            v["id"] = str(v["_id"])
            v.pop("_id", None)
            items.append(v)
    return {"items": items}


@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_venue_listing(
    payload: VenueCreate,
    current_user: dict = Depends(require_permission("venue:manage_own_listings")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    await check_and_enforce_entitlement(db, current_user, "create_venue")
    now = datetime.utcnow()
    doc = {
        **payload.model_dump(),
        "owner_id": str(current_user["id"]),
        "owner_name": current_user.get("name"),
        "rating": 0.0,
        "reviews_count": 0,
        "is_featured": False,
        "is_sample": False,
        "is_active": True,
        "created_at": now,
        "updated_at": now,
    }
    res = await db.venues.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    return doc


@router.put("/{venue_id}")
async def update_venue_listing(
    venue_id: str,
    payload: VenueCreate,
    current_user: dict = Depends(require_permission("venue:manage_own_listings")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(venue_id)} if ObjectId.is_valid(venue_id) else {"_id": venue_id}
    venue = await db.venues.find_one(q)
    if not venue:
        raise HTTPException(status_code=404, detail="Location not found.")
    if str(venue.get("owner_id")) != str(current_user["id"]) and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Only the venue owner can edit this listing.")

    updates = {**payload.model_dump(), "updated_at": datetime.utcnow()}
    await db.venues.update_one(q, {"$set": updates})
    updated = await db.venues.find_one(q)
    updated["id"] = str(updated["_id"])
    updated.pop("_id", None)
    return updated


@router.get("/{venue_id}")
async def get_venue_detail(
    venue_id: str,
    current_user: Optional[dict] = Depends(get_optional_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(venue_id)} if ObjectId.is_valid(venue_id) else {"_id": venue_id}
    venue = await db.venues.find_one(q)
    if not venue:
        raise HTTPException(status_code=404, detail="Location not found.")

    vid = str(venue["_id"])
    await db.analytics_events.insert_one({
        "entity_type": "venue",
        "entity_id": vid,
        "event_type": "profile_view",
        "actor_id": str(current_user["id"]) if current_user else "visitor",
        "created_at": datetime.utcnow(),
    })

    reviews = []
    async for rv in db.reviews.find({"target_type": "venue", "target_id": vid, "status": "approved"}).sort("created_at", -1):
        reviews.append({
            "id": str(rv["_id"]),
            "reviewer_name": rv.get("reviewer_name", "Producer"),
            "rating": rv.get("rating", 5),
            "comment": rv.get("comment", ""),
            "created_at": rv.get("created_at"),
        })

    is_saved = False
    if current_user:
        is_saved = bool(await db.saved_venues.find_one({"user_id": str(current_user["id"]), "venue_id": vid}))

    venue["id"] = vid
    venue.pop("_id", None)
    venue["reviews"] = reviews
    venue["is_saved"] = is_saved
    return venue


@router.post("/{venue_id}/save")
async def toggle_save_venue(
    venue_id: str,
    current_user: dict = Depends(require_permission("venue:browse_readonly")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    existing = await db.saved_venues.find_one({"user_id": uid, "venue_id": venue_id})
    if existing:
        await db.saved_venues.delete_one({"_id": existing["_id"]})
        return {"saved": False}
    await db.saved_venues.insert_one({"user_id": uid, "venue_id": venue_id, "created_at": datetime.utcnow()})
    return {"saved": True}


@router.post("/{venue_id}/book", status_code=status.HTTP_201_CREATED)
async def request_venue_booking(
    venue_id: str,
    payload: VenueBookingRequestCreate,
    current_user: dict = Depends(require_permission("venue:book")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Producers & Admins ONLY. Artists browsing locations receive 403 Forbidden if attempting to book.
    """
    q = {"_id": ObjectId(venue_id)} if ObjectId.is_valid(venue_id) else {"_id": venue_id}
    venue = await db.venues.find_one(q)
    if not venue:
        raise HTTPException(status_code=404, detail="Shooting location not found.")

    if payload.start_date in venue.get("blocked_dates", []):
        raise HTTPException(status_code=400, detail="Selected start date is unavailable on the venue calendar.")

    now = datetime.utcnow()
    doc = {
        "venue_id": str(venue["_id"]),
        "venue_name": venue.get("name"),
        "owner_id": venue.get("owner_id"),
        "producer_id": str(current_user["id"]),
        "producer_name": current_user.get("name"),
        "start_date": payload.start_date,
        "end_date": payload.end_date,
        "project_name": payload.project_name,
        "shoot_type": payload.shoot_type,
        "crew_size": payload.crew_size,
        "notes": payload.notes or "",
        "quoted_price_inr": venue.get("price_per_day", 0),
        "agreed_price_inr": venue.get("price_per_day", 0),
        "status": "pending",  # pending | accepted | declined | counter_offered | completed
        "created_at": now,
        "updated_at": now,
    }
    res = await db.venue_bookings.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)

    if venue.get("owner_id"):
        await create_notification(
            db,
            venue["owner_id"],
            "venue_booking",
            f"Shoot Booking Request: {venue.get('name')}",
            f"{current_user.get('name')} requested dates {payload.start_date} to {payload.end_date} for {payload.project_name}.",
            "/dashboard/venue",
        )
    return doc


@router.patch("/bookings/{booking_id}/respond")
async def respond_to_venue_booking(
    booking_id: str,
    payload: VenueBookingRespondRequest,
    current_user: dict = Depends(require_permission("venue:manage_bookings_own")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(booking_id)} if ObjectId.is_valid(booking_id) else {"_id": booking_id}
    booking = await db.venue_bookings.find_one(q)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking request not found.")
    if str(booking.get("owner_id")) != str(current_user["id"]) and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Only the venue owner can respond.")

    now = datetime.utcnow()
    updates = {"updated_at": now}
    if payload.action == "accept":
        updates["status"] = "accepted"
        # Block start date on calendar
        v_q = {"_id": ObjectId(booking["venue_id"])} if ObjectId.is_valid(booking["venue_id"]) else {"_id": booking["venue_id"]}
        await db.venues.update_one(v_q, {"$addToSet": {"blocked_dates": booking["start_date"]}})
    elif payload.action == "decline":
        updates["status"] = "declined"
    else:
        if payload.counter_price_inr is None:
            raise HTTPException(status_code=400, detail="Provide counter_price_inr when counter-offering.")
        updates["status"] = "counter_offered"
        updates["agreed_price_inr"] = payload.counter_price_inr

    if payload.note:
        updates["owner_note"] = payload.note

    await db.venue_bookings.update_one(q, {"$set": updates})
    updated = await db.venue_bookings.find_one(q)
    updated["id"] = str(updated["_id"])
    updated.pop("_id", None)

    await create_notification(
        db,
        booking["producer_id"],
        "venue_booking",
        f"Venue Booking {updates['status'].replace('_', ' ').title()}: {booking.get('venue_name')}",
        f"Owner responded regarding {booking.get('project_name')}.",
        "/locations",
    )
    return updated
