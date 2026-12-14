import uuid
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_database
from app.core.entitlements import check_and_enforce_entitlement
from app.api.deps import get_current_user, get_optional_current_user, require_permission
from app.schemas.community import (
    TEACHER_CATEGORIES,
    TeacherProfileUpdate,
    TeacherBatchCreate,
    TeacherEnquiryCreate,
    TeacherBatchEnrollRequest,
)
from app.services.audit_service import create_notification

router = APIRouter()


@router.get("/categories")
async def list_teacher_categories():
    return {"categories": TEACHER_CATEGORIES}


@router.get("/")
async def list_teachers(
    category: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
    mode: Optional[str] = Query(None),
    language: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    max_fee: Optional[float] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=50),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    query: dict = {"is_active": True}
    if category and category != "All":
        query["$or"] = [
            {"category": {"$regex": category, "$options": "i"}},
            {"specialties": {"$regex": category, "$options": "i"}},
        ]
    if city and city != "All":
        query["city"] = {"$regex": city, "$options": "i"}
    if mode and mode != "All":
        query["mode"] = mode
    if language and language != "All":
        query["languages"] = {"$regex": language, "$options": "i"}
    if max_fee is not None:
        query["fee_per_month"] = {"$lte": max_fee}
    if search:
        rx = {"$regex": search, "$options": "i"}
        search_cond = {"$or": [{"name": rx}, {"bio": rx}, {"category": rx}, {"specialties": rx}]}
        if "$or" in query:
            query = {"$and": [query, search_cond]}
        else:
            query.update(search_cond)

    total = await db.teachers.count_documents(query)
    cursor = (
        db.teachers.find(query)
        .sort([("is_featured", -1), ("rating", -1), ("created_at", -1)])
        .skip((page - 1) * limit)
        .limit(limit)
    )
    items = []
    async for t in cursor:
        t["id"] = str(t["_id"])
        t.pop("_id", None)
        items.append(t)

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
        "total_pages": (total + limit - 1) // limit if limit else 1,
    }


@router.get("/me/dashboard")
async def get_teacher_dashboard(
    current_user: dict = Depends(require_permission("teacher:manage_own_profile")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Teacher Dashboard: profile, batches, views analytics, and ONLY artists who enquired/enrolled
    (showing ONLY name + craft + consented contact, never exposing other artist profiles).
    """
    uid = str(current_user["id"])
    teacher = await db.teachers.find_one({"user_id": uid})
    if not teacher:
        now = datetime.utcnow()
        teacher = {
            "user_id": uid,
            "name": current_user.get("name"),
            "category": "Acting & Theatre",
            "specialties": ["Acting & Theatre"],
            "bio": "",
            "experience_years": 3,
            "credentials": [],
            "languages": ["Marathi", "Hindi"],
            "city": current_user.get("city", "Pune"),
            "mode": "hybrid",
            "fee_per_class": 600,
            "fee_per_month": 3500,
            "batches": [],
            "gallery": [],
            "rating": 0.0,
            "reviews_count": 0,
            "views_count": 0,
            "is_featured": False,
            "is_sample": False,
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
        res = await db.teachers.insert_one(teacher)
        teacher["_id"] = res.inserted_id

    tid = str(teacher["_id"])
    teacher["id"] = tid
    teacher.pop("_id", None)

    enquiries = []
    async for e in db.teacher_enquiries.find({"teacher_id": tid}).sort("created_at", -1):
        enquiries.append({
            "id": str(e["_id"]),
            "student_name": e.get("student_name"),
            "student_craft": e.get("student_craft", "Artist"),
            "contact_email": e.get("student_email") if e.get("share_contact", True) else "Withheld by student",
            "enquiry_type": e.get("enquiry_type", "enquiry"),
            "preferred_date": e.get("preferred_date"),
            "message": e.get("message"),
            "status": e.get("status", "pending"),
            "created_at": e.get("created_at"),
        })

    enrollments = []
    async for en in db.teacher_enrollments.find({"teacher_id": tid}).sort("created_at", -1):
        enrollments.append({
            "id": str(en["_id"]),
            "student_name": en.get("artist_name") or en.get("student_name"),
            "student_craft": en.get("student_craft", "Artist"),
            "contact_email": en.get("student_email") if en.get("share_contact", True) else "Withheld by student",
            "batch_id": en.get("batch_id"),
            "batch_title": en.get("batch_title", "Batch"),
            "payment_method": en.get("payment_method"),
            "payment_status": en.get("payment_status"),
            "status": en.get("status", "enrolled"),
            "created_at": en.get("created_at"),
        })

    views_count = await db.analytics_events.count_documents({"entity_type": "teacher", "entity_id": tid})
    return {
        "profile": teacher,
        "enquiries": enquiries,
        "enrollments": enrollments,
        "stats": {
            "students_count": len(enrollments),
            "enquiries_count": len(enquiries),
            "views_count": max(views_count, teacher.get("views_count", 0)),
            "batches_count": len(teacher.get("batches", [])),
        },
    }


@router.put("/me/profile")
async def update_my_teacher_profile(
    payload: TeacherProfileUpdate,
    current_user: dict = Depends(require_permission("teacher:manage_own_profile")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
    updates["updated_at"] = datetime.utcnow()
    await db.teachers.update_one({"user_id": uid}, {"$set": updates}, upsert=True)
    doc = await db.teachers.find_one({"user_id": uid})
    doc["id"] = str(doc["_id"])
    doc.pop("_id", None)
    return doc


@router.post("/me/batches", status_code=status.HTTP_201_CREATED)
async def add_teacher_batch(
    payload: TeacherBatchCreate,
    current_user: dict = Depends(require_permission("teacher:manage_batches")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    await check_and_enforce_entitlement(db, current_user, "create_batch")
    uid = str(current_user["id"])
    batch = {
        "id": f"batch_{uuid.uuid4().hex[:8]}",
        **payload.model_dump(),
        "enrolled_count": 0,
        "created_at": datetime.utcnow().isoformat(),
    }
    await db.teachers.update_one({"user_id": uid}, {"$push": {"batches": batch}})
    return batch


@router.delete("/me/batches/{batch_id}")
async def delete_teacher_batch(
    batch_id: str,
    current_user: dict = Depends(require_permission("teacher:manage_batches")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    await db.teachers.update_one({"user_id": uid}, {"$pull": {"batches": {"id": batch_id}}})
    return {"success": True}


@router.get("/saved/my")
async def list_saved_teachers(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    items = []
    async for s in db.saved_teachers.find({"user_id": uid}).sort("created_at", -1):
        tid = s["teacher_id"]
        t = await db.teachers.find_one({"_id": ObjectId(tid) if ObjectId.is_valid(tid) else tid})
        if t:
            t["id"] = str(t["_id"])
            t.pop("_id", None)
            items.append(t)
    return {"items": items}


@router.get("/enrollments/my")
async def list_my_enrollments(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    items = []
    async for en in db.teacher_enrollments.find({"artist_user_id": uid}).sort("created_at", -1):
        en["id"] = str(en["_id"])
        en.pop("_id", None)
        items.append(en)
    return {"items": items}


@router.get("/{teacher_id}")
async def get_teacher_detail(
    teacher_id: str,
    current_user: Optional[dict] = Depends(get_optional_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(teacher_id)} if ObjectId.is_valid(teacher_id) else {"_id": teacher_id}
    teacher = await db.teachers.find_one(q)
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher not found.")

    tid = str(teacher["_id"])
    await db.analytics_events.insert_one({
        "entity_type": "teacher",
        "entity_id": tid,
        "event_type": "profile_view",
        "actor_id": str(current_user["id"]) if current_user else "visitor",
        "created_at": datetime.utcnow(),
    })

    # Load verified reviews (no artist links exposed)
    reviews = []
    async for rv in db.reviews.find({"target_type": "teacher", "target_id": tid, "status": "approved"}).sort("created_at", -1):
        reviews.append({
            "id": str(rv["_id"]),
            "reviewer_name": rv.get("reviewer_name", "Student"),
            "rating": rv.get("rating", 5),
            "comment": rv.get("comment", ""),
            "created_at": rv.get("created_at"),
        })

    is_saved = False
    my_enrollments = []
    if current_user:
        uid = str(current_user["id"])
        is_saved = bool(await db.saved_teachers.find_one({"user_id": uid, "teacher_id": tid}))
        async for en in db.teacher_enrollments.find({"artist_user_id": uid, "teacher_id": tid}):
            my_enrollments.append({
                "id": str(en["_id"]),
                "batch_id": en.get("batch_id"),
                "batch_title": en.get("batch_title"),
                "status": en.get("status"),
                "payment_status": en.get("payment_status"),
            })

    teacher["id"] = tid
    teacher.pop("_id", None)
    teacher["reviews"] = reviews
    teacher["is_saved"] = is_saved
    teacher["my_enrollments"] = my_enrollments
    return teacher


@router.post("/{teacher_id}/save")
async def toggle_save_teacher(
    teacher_id: str,
    current_user: dict = Depends(require_permission("teacher:browse")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    existing = await db.saved_teachers.find_one({"user_id": uid, "teacher_id": teacher_id})
    if existing:
        await db.saved_teachers.delete_one({"_id": existing["_id"]})
        return {"saved": False}
    await db.saved_teachers.insert_one({
        "user_id": uid,
        "teacher_id": teacher_id,
        "created_at": datetime.utcnow(),
    })
    return {"saved": True}


@router.post("/{teacher_id}/enquire", status_code=status.HTTP_201_CREATED)
async def send_teacher_enquiry(
    teacher_id: str,
    payload: TeacherEnquiryCreate,
    current_user: dict = Depends(require_permission("teacher:enquire")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(teacher_id)} if ObjectId.is_valid(teacher_id) else {"_id": teacher_id}
    teacher = await db.teachers.find_one(q)
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher not found.")

    uid = str(current_user["id"])
    craft = current_user.get("role", "artist").capitalize()
    if current_user.get("role") == "artist":
        prof = await db.artist_profiles.find_one({"user_id": uid}, {"professions": 1, "allow_teacher_contact_share": 1})
        if prof and prof.get("professions"):
            craft = ", ".join(prof["professions"][:2])

    now = datetime.utcnow()
    doc = {
        "teacher_id": str(teacher["_id"]),
        "teacher_user_id": teacher.get("user_id"),
        "student_user_id": uid,
        "student_name": current_user.get("name"),
        "student_craft": craft,
        "student_email": current_user.get("email"),
        "share_contact": payload.share_contact,
        "enquiry_type": payload.enquiry_type,
        "preferred_date": payload.preferred_date,
        "message": payload.message,
        "status": "pending",
        "created_at": now,
    }
    res = await db.teacher_enquiries.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)

    if teacher.get("user_id"):
        await create_notification(
            db,
            teacher["user_id"],
            "teacher_enquiry",
            f"New {payload.enquiry_type.replace('_', ' ').title()}: {current_user.get('name')}",
            payload.message[:120],
            "/dashboard/teacher",
        )
    return doc


@router.post("/{teacher_id}/enroll", status_code=status.HTTP_201_CREATED)
async def enroll_in_teacher_batch(
    teacher_id: str,
    payload: TeacherBatchEnrollRequest,
    current_user: dict = Depends(require_permission("teacher:enroll")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(teacher_id)} if ObjectId.is_valid(teacher_id) else {"_id": teacher_id}
    teacher = await db.teachers.find_one(q)
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher not found.")

    batch = next((b for b in teacher.get("batches", []) if b.get("id") == payload.batch_id), None)
    if not batch:
        raise HTTPException(status_code=404, detail="Selected training batch not found.")

    uid = str(current_user["id"])
    craft = "Artist"
    prof = await db.artist_profiles.find_one({"user_id": uid}, {"professions": 1})
    if prof and prof.get("professions"):
        craft = ", ".join(prof["professions"][:2])

    now = datetime.utcnow()
    if payload.payment_method == "online_checkout":
        # Returns intent context so frontend opens the Checkout Stepper without activating until paid!
        return {
            "requires_checkout": True,
            "teacher_id": str(teacher["_id"]),
            "batch_id": batch["id"],
            "batch_title": batch["title"],
            "fee_inr": batch.get("fee", 0),
        }

    # Pay-at-class reservation
    doc = {
        "teacher_id": str(teacher["_id"]),
        "teacher_name": teacher.get("name"),
        "artist_user_id": uid,
        "artist_name": current_user.get("name"),
        "student_craft": craft,
        "student_email": current_user.get("email"),
        "share_contact": payload.share_contact,
        "batch_id": batch["id"],
        "batch_title": batch["title"],
        "fee_inr": batch.get("fee", 0),
        "payment_method": "pay_at_class",
        "payment_status": "pay_at_class",
        "status": "enrolled",
        "created_at": now,
        "updated_at": now,
    }
    res = await db.teacher_enrollments.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)

    if teacher.get("user_id"):
        await create_notification(
            db,
            teacher["user_id"],
            "enrollment",
            f"New Batch Enrollment: {batch['title']}",
            f"{current_user.get('name')} ({craft}) enrolled (Pay at Class).",
            "/dashboard/teacher",
        )
    return doc
