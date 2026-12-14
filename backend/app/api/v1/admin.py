from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from bson import ObjectId
from app.core.database import get_database
from app.core.plans import get_plan_by_id, get_default_plan_id, PLANS_CONFIG
from app.schemas.user import UserResponse
from app.schemas.report import ReportResponse
from app.schemas.subscription import ManualGrantRequest
from app.api.deps import require_role
from app.services.audit_service import log_audit_event, create_notification
from motor.motor_asyncio import AsyncIOMotorDatabase

router = APIRouter()

@router.get("/users")
async def list_users(
    role: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Admin panel: View all platform accounts with optional role filtering.
    """
    query = {}
    if role and role != "All":
        query["role"] = role

    total = await db.users.count_documents(query)
    cursor = db.users.find(query).sort("created_at", -1).skip((page - 1) * limit).limit(limit)

    users = []
    async for u in cursor:
        users.append({
            "id": str(u["_id"]),
            "email": u.get("email"),
            "name": u.get("name"),
            "role": u.get("role"),
            "city": u.get("city", "Pune"),
            "is_active": u.get("is_active", True),
            "is_verified": u.get("is_verified", False),
            "created_at": u.get("created_at", datetime.utcnow())
        })

    return {
        "items": users,
        "total": total,
        "page": page,
        "limit": limit
    }

@router.patch("/users/{user_id}/status")
async def toggle_user_status(
    user_id: str,
    is_active: Optional[bool] = None,
    is_verified: Optional[bool] = None,
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Admin panel: Deactivate abusive accounts or verify reputable talent and productions.
    """
    query = {"_id": ObjectId(user_id)} if ObjectId.is_valid(user_id) else {"_id": user_id}
    user = await db.users.find_one(query)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    update_fields = {"updated_at": datetime.utcnow()}
    if is_active is not None:
        update_fields["is_active"] = is_active
    if is_verified is not None:
        update_fields["is_verified"] = is_verified

    await db.users.update_one(query, {"$set": update_fields})
    return {"status": "success", "message": "User status updated."}

@router.get("/reports", response_model=List[ReportResponse])
async def list_reports(
    status: Optional[str] = Query(None),
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Admin panel: Review reported profiles, roles, or suspicious inquiries.
    """
    query = {}
    if status and status != "All":
        query["status"] = status

    cursor = db.reports.find(query).sort("created_at", -1)
    reports = []
    async for r in cursor:
        r["id"] = str(r["_id"])
        reports.append(ReportResponse(**r))
    return reports

@router.patch("/reports/{report_id}")
async def resolve_report(
    report_id: str,
    status_update: str = Query(..., pattern="^(resolved|dismissed)$"),
    admin_notes: Optional[str] = None,
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Admin panel: Resolve or dismiss moderation tickets.
    """
    query = {"_id": ObjectId(report_id)} if ObjectId.is_valid(report_id) else {"_id": report_id}
    report = await db.reports.find_one(query)
    if not report:
        raise HTTPException(status_code=404, detail="Report ticket not found")

    await db.reports.update_one(
        query,
        {"$set": {
            "status": status_update,
            "admin_notes": admin_notes or "Reviewed by administrator",
            "updated_at": datetime.utcnow()
        }}
    )
    return {"status": "success", "message": f"Report marked as {status_update}."}

# ------------------------------------------------------------------------------
# Subscription & Revenue Management
# ------------------------------------------------------------------------------

@router.get("/subscriptions")
async def list_subscriptions(
    role: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Admin: Lists all subscriber accounts with tier, billing cycle, renewal date, and payment status.
    """
    query = {}
    if role and role != "All":
        query["role"] = role
    if status and status != "All":
        query["status"] = status

    cursor = db.subscriptions.find(query).sort("updated_at", -1)
    subs = []
    async for s in cursor:
        s["_id"] = str(s["_id"])
        s["id"] = s["_id"]
        # Fetch user details
        u_query = {"_id": ObjectId(s["user_id"])} if ObjectId.is_valid(s["user_id"]) else {"_id": s["user_id"]}
        u = await db.users.find_one(u_query)
        if u:
            s["user_name"] = u.get("name", "Unknown")
            s["user_email"] = u.get("email", "")
        else:
            s["user_name"] = "Member"
            s["user_email"] = ""
        subs.append(s)

    return subs

@router.get("/revenue")
async def get_revenue_summary(
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Admin: Computes revenue metrics including Total Revenue Collected,
    Estimated Monthly Recurring Revenue (MRR), and plan distributions.
    """
    # 1. Total revenue collected from captured payments
    pipeline = [
        {"$match": {"status": "captured"}},
        {"$group": {"_id": None, "total": {"$sum": "$total_inr"}, "count": {"$sum": 1}}}
    ]
    pay_res = await db.payments.aggregate(pipeline).to_list(1)
    total_revenue = pay_res[0]["total"] if pay_res else 0.0
    successful_payments_count = pay_res[0]["count"] if pay_res else 0

    # 2. Compute MRR from active subscriptions
    active_subs_cursor = db.subscriptions.find({"status": "active"})
    mrr = 0.0
    tier_counts = {"free": 0, "pro": 0, "premium": 0, "studio": 0}
    artist_paid = 0
    producer_paid = 0

    async for sub in active_subs_cursor:
        tier = sub.get("plan_tier", "free")
        tier_counts[tier] = tier_counts.get(tier, 0) + 1
        plan = get_plan_by_id(sub.get("plan_id", ""))
        
        if plan and plan.get("monthly_price", 0) > 0:
            if sub.get("billing_cycle") == "yearly":
                mrr += round(plan["yearly_price"] / 12, 2)
            else:
                mrr += plan["monthly_price"]

            if sub.get("role") == "artist":
                artist_paid += 1
            else:
                producer_paid += 1

    return {
        "total_revenue_inr": round(total_revenue, 2),
        "estimated_mrr_inr": round(mrr, 2),
        "successful_transactions": successful_payments_count,
        "active_paid_subscriptions": artist_paid + producer_paid,
        "artist_paid_subscribers": artist_paid,
        "producer_paid_subscribers": producer_paid,
        "tier_distribution": tier_counts
    }

@router.post("/subscriptions/{user_id}/grant")
async def grant_plan_to_user(
    user_id: str,
    request: ManualGrantRequest,
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Admin: Manually grant an upgraded plan to a user with custom duration (e.g. VIP, press, trial).
    """
    plan = get_plan_by_id(request.plan_id)
    if not plan:
        raise HTTPException(status_code=400, detail="Invalid plan ID")

    u_query = {"_id": ObjectId(user_id)} if ObjectId.is_valid(user_id) else {"_id": user_id}
    target_user = await db.users.find_one(u_query)
    if not target_user:
        raise HTTPException(status_code=404, detail="Target user not found")

    now = datetime.utcnow()
    period_end = now + timedelta(days=request.duration_days)

    sub_doc = {
        "user_id": str(target_user["_id"]),
        "role": target_user.get("role", plan["role"]),
        "plan_id": request.plan_id,
        "plan_tier": plan["tier"],
        "plan_name": plan["name"],
        "billing_cycle": request.billing_cycle,
        "status": "active",
        "current_period_start": now,
        "current_period_end": period_end,
        "cancel_at_period_end": False,
        "gateway": "manual_admin_grant",
        "notes": request.reason,
        "entitlements": plan["entitlements"],
        "updated_at": now
    }

    await db.subscriptions.update_one(
        {"user_id": str(target_user["_id"])},
        {"$set": {**sub_doc, "member_since": now}, "$setOnInsert": {"created_at": now}},
        upsert=True
    )
    await db.users.update_one(u_query, {"$set": {"membership_tier": plan["tier"], "membership_name": plan["name"], "member_since": now}})

    if target_user.get("role") == "artist":
        featured_val = plan["entitlements"].get("featured_homepage", False)
        await db.artist_profiles.update_one(
            {"user_id": str(target_user["_id"])},
            {"$set": {"is_featured": featured_val, "membership_tier": plan["tier"], "membership_name": plan["name"], "member_since": now}}
        )
    elif target_user.get("role") == "teacher":
        await db.teachers.update_one({"user_id": str(target_user["_id"])}, {"$set": {"is_featured": True, "membership_tier": plan["tier"]}})
    elif target_user.get("role") == "venue_owner":
        await db.venues.update_many({"owner_id": str(target_user["_id"])}, {"$set": {"is_featured": True, "membership_tier": plan["tier"]}})

    await log_audit_event(db, str(current_user["id"]), "admin", "manual_plan_grant", "subscription", str(target_user["_id"]), {"plan_id": request.plan_id})

    return {
        "status": "success", 
        "message": f"Successfully granted {plan['name']} to {target_user.get('name')} until {period_end.strftime('%d %b %Y')}."
    }

@router.post("/subscriptions/{user_id}/revoke")
async def revoke_plan_to_free(
    user_id: str,
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Admin: Immediately resets a user's subscription back to the Free tier.
    """
    u_query = {"_id": ObjectId(user_id)} if ObjectId.is_valid(user_id) else {"_id": user_id}
    target_user = await db.users.find_one(u_query)
    if not target_user:
        raise HTTPException(status_code=404, detail="Target user not found")

    role = target_user.get("role", "artist")
    default_id = get_default_plan_id(role)
    default_plan = get_plan_by_id(default_id)
    now = datetime.utcnow()

    await db.subscriptions.update_one(
        {"user_id": str(target_user["_id"])},
        {"$set": {
            "plan_id": default_id,
            "plan_tier": "free",
            "plan_name": default_plan["name"],
            "status": "active",
            "gateway": "free",
            "current_period_start": now,
            "current_period_end": now + timedelta(days=3650),
            "cancel_at_period_end": False,
            "entitlements": default_plan["entitlements"],
            "updated_at": now
        }},
        upsert=True
    )
    await db.users.update_one(u_query, {"$set": {"membership_tier": "free", "membership_name": None}})

    if role == "artist":
        await db.artist_profiles.update_one(
            {"user_id": str(target_user["_id"])},
            {"$set": {"is_featured": False, "membership_tier": "free", "membership_name": None}}
        )
    elif role == "teacher":
        await db.teachers.update_one({"user_id": str(target_user["_id"])}, {"$set": {"is_featured": False, "membership_tier": "free"}})
    elif role == "venue_owner":
        await db.venues.update_many({"owner_id": str(target_user["_id"])}, {"$set": {"is_featured": False, "membership_tier": "free"}})

    await log_audit_event(db, str(current_user["id"]), "admin", "manual_plan_revoke", "subscription", str(target_user["_id"]), {})

    return {
        "status": "success",
        "message": f"Subscription reverted to {default_plan['name']}."
    }


# ------------------------------------------------------------------------------
# Verified Badge Workflow, Sent Emails, Community Moderation & Audit Logs
# ------------------------------------------------------------------------------

@router.get("/verifications")
async def list_verification_requests(
    status_filter: Optional[str] = Query(None, alias="status"),
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    query = {}
    if status_filter and status_filter != "All":
        query["status"] = status_filter
    items = []
    async for doc in db.verifications.find(query).sort("created_at", -1):
        doc["id"] = str(doc["_id"])
        doc.pop("_id", None)
        items.append(doc)
    return items


@router.patch("/verifications/{verif_id}")
async def review_verification_request(
    verif_id: str,
    decision: str = Query(..., pattern="^(verified|rejected)$"),
    notes: Optional[str] = Query(None),
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(verif_id)} if ObjectId.is_valid(verif_id) else {"_id": verif_id}
    doc = await db.verifications.find_one(q)
    if not doc:
        raise HTTPException(status_code=404, detail="Verification ticket not found.")
    now = datetime.utcnow()
    await db.verifications.update_one(q, {"$set": {"status": decision, "admin_notes": notes or "", "updated_at": now}})

    uid = doc["user_id"]
    is_ver = decision == "verified"
    await db.users.update_one({"_id": ObjectId(uid) if ObjectId.is_valid(uid) else uid}, {"$set": {"is_verified": is_ver}})
    await db.artist_profiles.update_one({"user_id": uid}, {"$set": {"is_verified": is_ver, "verification_status": decision}})

    await create_notification(
        db, uid, "verification",
        f"Verification {decision.title()}",
        f"Your ArtistHub Verified Badge application was {decision}.",
        "/dashboard/artist",
    )
    await log_audit_event(db, str(current_user["id"]), "admin", f"verification_{decision}", "user", uid, {"verif_id": verif_id})
    return {"success": True, "status": decision}


@router.get("/emails")
async def list_sent_emails(
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    items = []
    async for e in db.sent_emails.find({}).sort("created_at", -1).limit(60):
        e["id"] = str(e["_id"])
        e.pop("_id", None)
        items.append(e)
    return items


@router.get("/teachers")
async def admin_list_teachers(
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    items = []
    async for t in db.teachers.find({}).sort("created_at", -1):
        t["id"] = str(t["_id"])
        t.pop("_id", None)
        items.append(t)
    return items


@router.patch("/teachers/{teacher_id}")
async def admin_moderate_teacher(
    teacher_id: str,
    is_active: Optional[bool] = Query(None),
    is_featured: Optional[bool] = Query(None),
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(teacher_id)} if ObjectId.is_valid(teacher_id) else {"_id": teacher_id}
    updates = {"updated_at": datetime.utcnow()}
    if is_active is not None:
        updates["is_active"] = is_active
    if is_featured is not None:
        updates["is_featured"] = is_featured
    await db.teachers.update_one(q, {"$set": updates})
    await log_audit_event(db, str(current_user["id"]), "admin", "moderate_teacher", "teacher", teacher_id, updates)
    return {"success": True}


@router.get("/venues")
async def admin_list_venues(
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    items = []
    async for v in db.venues.find({}).sort("created_at", -1):
        v["id"] = str(v["_id"])
        v.pop("_id", None)
        items.append(v)
    return items


@router.patch("/venues/{venue_id}")
async def admin_moderate_venue(
    venue_id: str,
    is_active: Optional[bool] = Query(None),
    is_featured: Optional[bool] = Query(None),
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(venue_id)} if ObjectId.is_valid(venue_id) else {"_id": venue_id}
    updates = {"updated_at": datetime.utcnow()}
    if is_active is not None:
        updates["is_active"] = is_active
    if is_featured is not None:
        updates["is_featured"] = is_featured
    await db.venues.update_one(q, {"$set": updates})
    await log_audit_event(db, str(current_user["id"]), "admin", "moderate_venue", "venue", venue_id, updates)
    return {"success": True}


@router.get("/casting-calls")
async def admin_list_casting_calls(
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    items = []
    async for c in db.casting_calls.find({}).sort("created_at", -1):
        c["id"] = str(c["_id"])
        c.pop("_id", None)
        items.append(c)
    return items


@router.patch("/casting-calls/{call_id}")
async def admin_moderate_casting_call(
    call_id: str,
    status_val: str = Query(..., pattern="^(open|closed)$"),
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(call_id)} if ObjectId.is_valid(call_id) else {"_id": call_id}
    await db.casting_calls.update_one(q, {"$set": {"status": status_val, "updated_at": datetime.utcnow()}})
    await log_audit_event(db, str(current_user["id"]), "admin", "moderate_casting_call", "casting_call", call_id, {"status": status_val})
    return {"success": True}


@router.get("/meetups")
async def admin_list_meetups(
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    items = []
    async for m in db.meetups.find({}).sort("created_at", -1):
        m["id"] = str(m["_id"])
        m.pop("_id", None)
        items.append(m)
    return items


@router.delete("/meetups/{meetup_id}")
async def admin_remove_meetup(
    meetup_id: str,
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(meetup_id)} if ObjectId.is_valid(meetup_id) else {"_id": meetup_id}
    await db.meetups.delete_one(q)
    await log_audit_event(db, str(current_user["id"]), "admin", "delete_meetup", "meetup", meetup_id, {})
    return {"success": True}


@router.get("/reviews")
async def admin_list_reviews(
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    items = []
    async for r in db.reviews.find({}).sort("created_at", -1):
        r["id"] = str(r["_id"])
        r.pop("_id", None)
        items.append(r)
    return items


@router.patch("/reviews/{review_id}")
async def admin_moderate_review(
    review_id: str,
    status_val: str = Query(..., pattern="^(approved|hidden)$"),
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(review_id)} if ObjectId.is_valid(review_id) else {"_id": review_id}
    await db.reviews.update_one(q, {"$set": {"status": status_val}})
    await log_audit_event(db, str(current_user["id"]), "admin", "moderate_review", "review", review_id, {"status": status_val})
    return {"success": True}


@router.get("/audit-logs")
async def admin_list_audit_logs(
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    items = []
    async for log in db.audit_logs.find({}).sort("created_at", -1).limit(80):
        log["id"] = str(log["_id"])
        log.pop("_id", None)
        items.append(log)
    return items
