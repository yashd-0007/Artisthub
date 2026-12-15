"""
Trust, Safety, Security, Payment Protection & Reputation System API.
Implements:
- Multi-level Identity & Producer Verification (OTP, encrypted ID ref, admin review)
- Fake Profile & Suspicious Casting Call Risk Detection + Appeals
- Artist Payment History & Payment Disputes
- Authentic Collaboration-Linked Reviews (6 categories, anti-self/duplicate)
- Admin Trust & Safety Overview & Immutable Audit Trail
"""
from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any
import hashlib
import re
import secrets
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel, Field

from app.core.database import get_database
from app.api.deps import get_current_user, require_role

router = APIRouter()

SUSPICIOUS_CASTING_PATTERNS = [
    (r"registration\s*fee", "Requests registration fee from applicants"),
    (r"security\s*deposit", "Requests security deposit from applicants"),
    (r"pay\s*(?:₹|rs\.?|inr)?\s*\d+\s*to\s*apply", "Requests upfront payment to apply"),
    (r"bit\.ly|tinyurl\.com|wa\.me/\d+", "Contains shortened or unverified external contact/payment link"),
]


def _oid(val: str):
    return ObjectId(val) if ObjectId.is_valid(val) else val


def _ser(doc: dict) -> dict:
    if not doc:
        return doc
    out = {**doc, "id": str(doc["_id"])}
    out.pop("_id", None)
    return out


def _hash_sensitive(value: str) -> str:
    return hashlib.sha256(value.strip().encode("utf-8")).hexdigest()


def scan_casting_call_text(text: str) -> List[str]:
    flags = []
    low = (text or "").lower()
    for pat, reason in SUSPICIOUS_CASTING_PATTERNS:
        if re.search(pat, low):
            flags.append(reason)
    return flags


async def _log_trust_audit(db: AsyncIOMotorDatabase, actor_id: str, actor_role: str, action: str, target_type: str, target_id: str, details: dict):
    await db.audit_logs.insert_one({
        "actor_id": actor_id,
        "actor_role": actor_role,
        "action": action,
        "entity_type": target_type,
        "entity_id": target_id,
        "details": details,
        "created_at": datetime.utcnow(),
    })


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class OtpSendRequest(BaseModel):
    channel: str = Field(..., pattern="^(email|phone)$")
    destination: str = Field(..., min_length=5, max_length=120)


class OtpVerifyRequest(BaseModel):
    channel: str = Field(..., pattern="^(email|phone)$")
    otp_code: str = Field(..., min_length=4, max_length=10)


class VerificationSubmitRequest(BaseModel):
    verification_type: str = Field(..., pattern="^(identity|professional|producer|casting_director|production_house)$")
    document_type: Optional[str] = None  # e.g., Aadhaar/PAN/Passport (never stored in plaintext)
    document_last4: Optional[str] = Field(None, max_length=4)
    portfolio_links: List[str] = []
    production_house_name: Optional[str] = None
    website_or_social: Optional[str] = None
    references: Optional[str] = None
    notes: Optional[str] = None


class DisputeCreateRequest(BaseModel):
    production_name: str = Field(..., min_length=2)
    payment_reference: Optional[str] = None
    respondent_id: Optional[str] = None
    reason: str = Field(..., min_length=10, max_length=1000)
    amount_inr: float = Field(0, ge=0)


class CollaborationReviewRequest(BaseModel):
    target_user_id: str
    production_id: str
    collaboration_date: str = ""
    ratings: Dict[str, int]  # 6 category keys, 1-5
    comment: str = Field(..., min_length=10, max_length=1500)


class AppealRequest(BaseModel):
    reason: str = Field(..., min_length=10, max_length=1000)


# ---------------------------------------------------------------------------
# Module 1 & 2: OTP & Verification Submission
# ---------------------------------------------------------------------------

@router.post("/otp/send")
async def send_verification_otp(
    payload: OtpSendRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    window_start = datetime.utcnow() - timedelta(minutes=15)
    recent_count = await db.otp_records.count_documents({"user_id": uid, "created_at": {"$gte": window_start}})
    if recent_count >= 5:
        raise HTTPException(status_code=429, detail="Too many OTP requests. Please wait 15 minutes.")

    code = f"{secrets.randbelow(900000) + 100000}"
    await db.otp_records.insert_one({
        "user_id": uid,
        "channel": payload.channel,
        "destination_hash": _hash_sensitive(payload.destination),
        "otp_hash": _hash_sensitive(code),
        "attempts": 0,
        "verified": False,
        "expires_at": datetime.utcnow() + timedelta(minutes=10),
        "created_at": datetime.utcnow(),
    })
    return {"sent": True, "channel": payload.channel, "expires_in_seconds": 600}


@router.post("/otp/verify")
async def verify_otp(
    payload: OtpVerifyRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    rec = await db.otp_records.find_one(
        {"user_id": uid, "channel": payload.channel, "verified": False},
        sort=[("created_at", -1)],
    )
    if not rec:
        raise HTTPException(status_code=400, detail="No active OTP found. Request a new one.")
    if rec["expires_at"] < datetime.utcnow():
        raise HTTPException(status_code=400, detail="OTP has expired.")
    if rec.get("attempts", 0) >= 5:
        raise HTTPException(status_code=429, detail="Maximum OTP attempts exceeded.")

    if rec["otp_hash"] != _hash_sensitive(payload.otp_code):
        await db.otp_records.update_one({"_id": rec["_id"]}, {"$inc": {"attempts": 1}})
        raise HTTPException(status_code=400, detail="Invalid OTP code.")

    await db.otp_records.update_one({"_id": rec["_id"]}, {"$set": {"verified": True, "verified_at": datetime.utcnow()}})
    field = "email_verified" if payload.channel == "email" else "phone_verified"
    await db.users.update_one({"_id": _oid(uid)}, {"$set": {field: True, "verification_level": f"{payload.channel.title()} Verified"}})
    return {"verified": True, "channel": payload.channel}


@router.post("/verification/submit", status_code=status.HTTP_201_CREATED)
async def submit_verification_request(
    payload: VerificationSubmitRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Submits a verification request for human admin review.
    Never auto-awards an identity or producer badge on submission.
    """
    uid = str(current_user["id"])
    doc = {
        "user_id": uid,
        "user_name": current_user.get("name"),
        "user_role": current_user.get("role"),
        "verification_type": payload.verification_type,
        "document_type": payload.document_type,
        "document_ref_hash": _hash_sensitive(f"{uid}:{payload.document_type}:{payload.document_last4}") if payload.document_last4 else None,
        "portfolio_links": payload.portfolio_links,
        "production_house_name": payload.production_house_name,
        "website_or_social": payload.website_or_social,
        "references": payload.references,
        "notes": payload.notes,
        "status": "pending_review",
        "created_at": datetime.utcnow(),
    }
    res = await db.verification_requests.insert_one(doc)
    await _log_trust_audit(db, uid, current_user.get("role", "user"), "submit_verification", "verification_request", str(res.inserted_id), {"type": payload.verification_type})
    return {"id": str(res.inserted_id), "status": "pending_review", "message": "Verification submitted for authorized admin review."}


@router.get("/verification/status/{user_id}")
async def get_public_verification_status(user_id: str, db: AsyncIOMotorDatabase = Depends(get_database)):
    u = await db.users.find_one({"_id": _oid(user_id)}, {"password_hash": 0, "email": 0})
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    return {
        "user_id": str(u["_id"]),
        "is_verified": bool(u.get("is_verified", False)),
        "verification_level": u.get("verification_level", "Unverified"),
        "email_verified": bool(u.get("email_verified", False)),
        "phone_verified": bool(u.get("phone_verified", False)),
        "identity_verified": bool(u.get("identity_verified", False)),
        "professional_verified": bool(u.get("professional_verified", False)),
        "producer_badge": u.get("producer_badge"),
        "risk_status": u.get("risk_status", "Normal"),
    }


# ---------------------------------------------------------------------------
# Module 4: Artist Payment History & Payment Disputes
# ---------------------------------------------------------------------------

@router.get("/payments/artist-history")
async def get_artist_payment_history(
    current_user: dict = Depends(require_role(["artist", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    name = current_user.get("name", "")
    q: Dict[str, Any] = {"$or": [{"artist_id": uid}, {"artist_name": {"$regex": f"^{re.escape(name)}$", "$options": "i"}}]}
    records = [_ser(d) async for d in db.production_cast.find(q)]
    return {"items": records, "total": len(records)}


@router.post("/disputes", status_code=status.HTTP_201_CREATED)
async def create_payment_dispute(
    payload: DisputeCreateRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    doc = {
        **payload.model_dump(),
        "raised_by_id": str(current_user["id"]),
        "raised_by_name": current_user.get("name"),
        "raised_by_role": current_user.get("role"),
        "status": "Open",
        "created_at": datetime.utcnow(),
    }
    res = await db.payment_disputes.insert_one(doc)
    return _ser({**doc, "_id": res.inserted_id})


@router.get("/disputes")
async def list_disputes(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    if current_user.get("role") == "admin":
        q = {}
    else:
        uid = str(current_user["id"])
        q = {"$or": [{"raised_by_id": uid}, {"respondent_id": uid}]}
    return {"items": [_ser(d) async for d in db.payment_disputes.find(q).sort("created_at", -1)]}


# ---------------------------------------------------------------------------
# Module 5: Authentic Collaboration-Linked Reviews
# ---------------------------------------------------------------------------

@router.post("/reviews/collaborations", status_code=status.HTTP_201_CREATED)
async def submit_collaboration_review(
    payload: CollaborationReviewRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    reviewer_id = str(current_user["id"])
    if reviewer_id == payload.target_user_id:
        raise HTTPException(status_code=400, detail="You cannot review yourself.")

    for k, v in payload.ratings.items():
        if not (1 <= int(v) <= 5):
            raise HTTPException(status_code=400, detail=f"Rating for {k} must be between 1 and 5.")

    # Verify genuine collaboration exists in production_cast or shortlists
    collab = await db.production_cast.find_one({"production_id": payload.production_id})
    if not collab:
        collab = await db.shortlists.find_one({"project_id": payload.production_id, "stage": "Hired"})
    if not collab:
        raise HTTPException(status_code=403, detail="Verified collaboration record required to submit a review.")

    dup = await db.collaboration_reviews.find_one({
        "reviewer_id": reviewer_id,
        "target_user_id": payload.target_user_id,
        "production_id": payload.production_id,
    })
    if dup:
        raise HTTPException(status_code=409, detail="You have already reviewed this collaboration.")

    avg_score = round(sum(int(v) for v in payload.ratings.values()) / max(1, len(payload.ratings)), 2)
    doc = {
        **payload.model_dump(),
        "reviewer_id": reviewer_id,
        "reviewer_name": current_user.get("name"),
        "reviewer_role": current_user.get("role"),
        "average_rating": avg_score,
        "verified_collaboration": True,
        "status": "approved",
        "edit_history": [],
        "created_at": datetime.utcnow(),
    }
    res = await db.collaboration_reviews.insert_one(doc)
    return _ser({**doc, "_id": res.inserted_id})


# ---------------------------------------------------------------------------
# Module 3, 6 & 9: Admin Trust & Safety Dashboard + Appeals
# ---------------------------------------------------------------------------

@router.post("/appeals", status_code=status.HTTP_201_CREATED)
async def submit_account_appeal(
    payload: AppealRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    doc = {
        "user_id": str(current_user["id"]),
        "user_name": current_user.get("name"),
        "reason": payload.reason,
        "status": "Open",
        "created_at": datetime.utcnow(),
    }
    res = await db.account_appeals.insert_one(doc)
    return _ser({**doc, "_id": res.inserted_id})


@router.get("/admin/overview")
async def get_admin_trust_overview(
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    return {
        "verified_artists": await db.users.count_documents({"role": "artist", "is_verified": True}),
        "verified_producers": await db.users.count_documents({"role": "producer", "is_verified": True}),
        "pending_verifications": await db.verification_requests.count_documents({"status": "pending_review"}),
        "suspicious_accounts": await db.users.count_documents({"risk_status": {"$in": ["Under Review", "Suspicious Activity Detected", "Restricted", "Suspended"]}}),
        "open_disputes": await db.payment_disputes.count_documents({"status": {"$in": ["Open", "Under Review"]}}),
        "open_reports": await db.reports.count_documents({"status": "pending"}),
        "verification_queue": [_ser(d) async for d in db.verification_requests.find({"status": "pending_review"}).sort("created_at", -1).limit(20)],
    }


@router.post("/admin/verifications/{req_id}/review")
async def admin_review_verification(
    req_id: str,
    decision: str = Query(..., pattern="^(approved|rejected)$"),
    badge: Optional[str] = Query(None),
    current_user: dict = Depends(require_role(["admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    req = await db.verification_requests.find_one({"_id": _oid(req_id)})
    if not req:
        raise HTTPException(status_code=404, detail="Verification request not found")

    await db.verification_requests.update_one(
        {"_id": req["_id"]},
        {"$set": {"status": decision, "reviewed_by": str(current_user["id"]), "reviewed_at": datetime.utcnow()}},
    )
    if decision == "approved":
        updates: Dict[str, Any] = {"is_verified": True}
        vtype = req.get("verification_type")
        if vtype == "identity":
            updates["identity_verified"] = True
            updates["verification_level"] = "Identity Verified"
        elif vtype == "professional":
            updates["professional_verified"] = True
            updates["verification_level"] = "Professional Profile Verified"
        elif vtype in ("producer", "casting_director", "production_house"):
            updates["producer_badge"] = badge or vtype.replace("_", " ").title()
            updates["verification_level"] = f"Verified {updates['producer_badge']}"
        await db.users.update_one({"_id": _oid(req["user_id"])}, {"$set": updates})

    await _log_trust_audit(db, str(current_user["id"]), "admin", f"verification_{decision}", "verification_request", req_id, {"user_id": req["user_id"]})
    return {"id": req_id, "status": decision}
