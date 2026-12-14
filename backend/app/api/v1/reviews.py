from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query, status
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_database
from app.api.deps import get_current_user
from app.schemas.community import ReviewCreate

router = APIRouter()


@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_verified_review(
    payload: ReviewCreate,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Booking-gated reviews & ratings:
    - Teachers: requires an enrollment in db.teacher_enrollments for this user & teacher.
    - Venues: requires an accepted/completed booking in db.venue_bookings for this producer & venue.
    - Producers: requires a shortlist/audition interaction for this artist & producer.
    Only ONE review per booking_id.
    """
    uid = str(current_user["id"])

    dup = await db.reviews.find_one({"booking_id": payload.booking_id, "reviewer_user_id": uid})
    if dup:
        raise HTTPException(status_code=400, detail="You have already submitted a review for this booking.")

    if payload.target_type == "teacher":
        b_q = {"_id": ObjectId(payload.booking_id)} if ObjectId.is_valid(payload.booking_id) else {"_id": payload.booking_id}
        enr = await db.teacher_enrollments.find_one(b_q)
        if not enr or str(enr.get("artist_user_id")) != uid:
            raise HTTPException(status_code=403, detail="You can review a teacher only after enrolling in a class/batch.")
    elif payload.target_type == "venue":
        b_q = {"_id": ObjectId(payload.booking_id)} if ObjectId.is_valid(payload.booking_id) else {"_id": payload.booking_id}
        vb = await db.venue_bookings.find_one(b_q)
        if not vb or str(vb.get("producer_id")) != uid or vb.get("status") not in ["accepted", "completed"]:
            raise HTTPException(status_code=403, detail="You can review a venue only after an accepted/completed shoot booking.")
    elif payload.target_type == "producer":
        aud = await db.auditions.find_one({
            "_id": ObjectId(payload.booking_id) if ObjectId.is_valid(payload.booking_id) else payload.booking_id,
            "artist_user_id": uid,
        })
        if not aud:
            raise HTTPException(status_code=403, detail="You can review a producer only after an audition or shoot engagement.")

    now = datetime.utcnow()
    doc = {
        "target_type": payload.target_type,
        "target_id": payload.target_id,
        "booking_id": payload.booking_id,
        "reviewer_user_id": uid,
        "reviewer_name": current_user.get("name"),
        "rating": payload.rating,
        "comment": payload.comment,
        "status": "approved",
        "created_at": now,
    }
    res = await db.reviews.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)

    # Recalculate average rating on teacher or venue
    all_revs = [r["rating"] async for r in db.reviews.find({"target_type": payload.target_type, "target_id": payload.target_id, "status": "approved"})]
    if all_revs:
        avg = round(sum(all_revs) / len(all_revs), 1)
        if payload.target_type == "teacher":
            t_q = {"_id": ObjectId(payload.target_id)} if ObjectId.is_valid(payload.target_id) else {"_id": payload.target_id}
            await db.teachers.update_one(t_q, {"$set": {"rating": avg, "reviews_count": len(all_revs)}})
        elif payload.target_type == "venue":
            v_q = {"_id": ObjectId(payload.target_id)} if ObjectId.is_valid(payload.target_id) else {"_id": payload.target_id}
            await db.venues.update_one(v_q, {"$set": {"rating": avg, "reviews_count": len(all_revs)}})

    return doc


@router.get("/")
async def list_reviews(
    target_type: str = Query(..., pattern="^(teacher|venue|producer)$"),
    target_id: str = Query(...),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    items = []
    async for r in db.reviews.find({"target_type": target_type, "target_id": target_id, "status": "approved"}).sort("created_at", -1):
        items.append({
            "id": str(r["_id"]),
            "rating": r.get("rating"),
            "comment": r.get("comment"),
            "reviewer_name": r.get("reviewer_name"),
            "created_at": r.get("created_at"),
        })
    return {"items": items, "total": len(items)}
