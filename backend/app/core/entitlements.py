"""
Central Entitlements & Subscription Limits Engine.
Enforces plan quotas across all core API operations and provides
live usage metrics and automatic expiry fallback to Free.
"""

from datetime import datetime, timedelta
from typing import Dict, Any, Optional
from fastapi import HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.core.plans import get_plan_by_id, get_default_plan_id


async def get_user_subscription(db: AsyncIOMotorDatabase, user_id: str, role: str) -> Dict[str, Any]:
    """
    Retrieves the user's active subscription.
    If no record exists or if current period has lapsed, falls back gracefully to Free tier.
    """
    sub = await db.subscriptions.find_one({"user_id": str(user_id)})
    now = datetime.utcnow()

    if not sub:
        default_id = get_default_plan_id(role)
        default_plan = get_plan_by_id(default_id)
        return {
            "id": f"sub_free_{user_id}",
            "user_id": str(user_id),
            "role": role,
            "plan_id": default_id,
            "plan_tier": default_plan["tier"],
            "plan_name": default_plan["name"],
            "billing_cycle": "monthly",
            "status": "active",
            "current_period_start": now,
            "current_period_end": now + timedelta(days=3650),
            "cancel_at_period_end": False,
            "gateway": "free",
            "member_since": None,
            "entitlements": default_plan["entitlements"],
        }

    # Check for expiration of paid plan
    if sub.get("status") == "active" and sub.get("plan_tier") != "free":
        period_end = sub.get("current_period_end")
        if period_end and period_end < now:
            await db.subscriptions.update_one(
                {"_id": sub["_id"]},
                {"$set": {"status": "expired", "updated_at": now}},
            )
            await db.users.update_one(
                {"_id": sub["user_id"]} if not isinstance(sub["user_id"], str) else {"_id": sub["user_id"]},
                {"$set": {"membership_tier": "free", "membership_name": None}},
            )
            await db.artist_profiles.update_one(
                {"user_id": str(user_id)},
                {"$set": {"is_featured": False, "membership_tier": "free", "membership_name": None}},
            )
            await db.teachers.update_one(
                {"user_id": str(user_id)},
                {"$set": {"is_featured": False, "membership_tier": "free"}},
            )
            await db.venues.update_one(
                {"owner_id": str(user_id)},
                {"$set": {"is_featured": False, "membership_tier": "free"}},
            )
            default_id = get_default_plan_id(role)
            default_plan = get_plan_by_id(default_id)
            return {
                "id": str(sub["_id"]),
                "user_id": str(user_id),
                "role": role,
                "plan_id": default_id,
                "plan_tier": "free",
                "plan_name": default_plan["name"],
                "billing_cycle": "monthly",
                "status": "expired",
                "current_period_start": sub.get("current_period_start", now),
                "current_period_end": period_end,
                "cancel_at_period_end": False,
                "gateway": sub.get("gateway", "razorpay"),
                "member_since": sub.get("member_since"),
                "entitlements": default_plan["entitlements"],
            }

    sub["id"] = str(sub["_id"])
    plan = get_plan_by_id(sub.get("plan_id", ""))
    if plan:
        sub["entitlements"] = plan["entitlements"]
        sub["plan_name"] = plan["name"]
        sub["plan_tier"] = plan["tier"]
    return sub


async def get_user_usage(db: AsyncIOMotorDatabase, user_id: str, role: str) -> Dict[str, Any]:
    """Computes real-time usage statistics against quotas for the user."""
    now = datetime.utcnow()
    usage: Dict[str, Any] = {}

    if role == "artist":
        profile = await db.artist_profiles.find_one({"user_id": str(user_id)}) or {}
        media = profile.get("media", [])
        images_count = sum(1 for m in media if isinstance(m, dict) and (m.get("type") == "image" or not m.get("type")))
        videos_count = sum(1 for m in media if isinstance(m, dict) and m.get("type") == "video")
        has_resume = any(isinstance(m, dict) and m.get("type") == "resume" for m in media)
        usage["gallery_images"] = images_count
        usage["images_count"] = images_count
        usage["video_reels"] = videos_count
        usage["videos_count"] = videos_count
        usage["has_resume"] = has_resume

    elif role in ["producer", "admin"]:
        start_of_day = datetime(now.year, now.month, now.day)
        ai_searches_today = await db.ai_search_logs.count_documents({
            "user_id": str(user_id),
            "created_at": {"$gte": start_of_day},
        })
        usage["daily_ai_searches"] = ai_searches_today
        usage["ai_searches_today"] = ai_searches_today

        projects_count = await db.projects.count_documents({"producer_id": str(user_id)})
        usage["active_projects"] = projects_count
        usage["active_projects_count"] = projects_count

        start_of_month = datetime(now.year, now.month, 1)
        messages_this_month = await db.messages.count_documents({
            "sender_id": str(user_id),
            "created_at": {"$gte": start_of_month},
        })
        usage["monthly_messages"] = messages_this_month
        usage["messages_sent_this_month"] = messages_this_month

    elif role == "teacher":
        teacher_doc = await db.teachers.find_one({"user_id": str(user_id)}) or {}
        usage["batches_count"] = len(teacher_doc.get("batches", []))

    elif role == "venue_owner":
        listings_count = await db.venues.count_documents({"owner_id": str(user_id)})
        usage["listings_count"] = listings_count

    return usage


async def check_and_enforce_entitlement(
    db: AsyncIOMotorDatabase,
    user: dict,
    action: str,
    extra: Optional[Dict[str, Any]] = None,
):
    """Validates whether the user's active plan permits the requested operation."""
    user_id = str(user["id"])
    role = user.get("role", "artist")

    if role == "admin":
        return

    sub = await get_user_subscription(db, user_id, role)
    entitlements = sub.get("entitlements", {})
    plan_name = sub.get("plan_name", "Free")

    if action == "upload_image" and role == "artist":
        max_imgs = entitlements.get("max_gallery_images", 5)
        profile = await db.artist_profiles.find_one({"user_id": user_id}) or {}
        media = profile.get("media", [])
        current_imgs = sum(1 for m in media if isinstance(m, dict) and m.get("type") == "image")
        if current_imgs >= max_imgs:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Photo gallery limit reached ({current_imgs} of {max_imgs} used on {plan_name}). Upgrade to Artist Pro for up to 25 photos.",
            )

    elif action == "upload_video" and role == "artist":
        max_videos = entitlements.get("max_video_reels", 1)
        profile = await db.artist_profiles.find_one({"user_id": user_id}) or {}
        media = profile.get("media", [])
        current_videos = sum(1 for m in media if isinstance(m, dict) and m.get("type") == "video")
        if current_videos >= max_videos:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Video reel limit reached ({current_videos} of {max_videos} on {plan_name}). Upgrade to Artist Pro to add up to 5 reels.",
            )

    elif action == "upload_resume" and role == "artist":
        if not entitlements.get("can_upload_resume", False):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Resume / CV PDF upload is available on Artist Pro and Artist Premium plans.",
            )

    elif action == "ai_search" and role == "producer":
        max_searches = entitlements.get("daily_ai_searches", 5)
        now = datetime.utcnow()
        start_of_day = datetime(now.year, now.month, now.day)
        searches_today = await db.ai_search_logs.count_documents({
            "user_id": user_id,
            "created_at": {"$gte": start_of_day},
        })
        if searches_today >= max_searches:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Daily AI Casting Copilot limit reached ({searches_today} of {max_searches} on {plan_name}). Upgrade to Producer Pro.",
            )
        await db.ai_search_logs.insert_one({"user_id": user_id, "created_at": now})

    elif action == "create_project" and role == "producer":
        max_projects = entitlements.get("max_active_projects", 1)
        projects_count = await db.projects.count_documents({"producer_id": user_id})
        if projects_count >= max_projects:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Project limit reached ({projects_count} of {max_projects} allowed on {plan_name}). Upgrade to Producer Pro.",
            )

    elif action == "send_message" and role == "producer":
        max_msgs = entitlements.get("monthly_messages", 5)
        now = datetime.utcnow()
        start_of_month = datetime(now.year, now.month, 1)
        msgs_this_month = await db.messages.count_documents({
            "sender_id": user_id,
            "created_at": {"$gte": start_of_month},
        })
        if msgs_this_month >= max_msgs:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Monthly casting inquiry limit reached ({msgs_this_month} of {max_msgs} on {plan_name}). Upgrade to Producer Pro.",
            )

    elif action == "add_shortlist" and role == "producer":
        max_shortlist = entitlements.get("shortlist_slots_per_role", 5)
        role_id = (extra or {}).get("role_id")
        if role_id:
            count = await db.shortlists.count_documents({"role_id": role_id})
            if count >= max_shortlist:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Role shortlist slot limit reached ({count} of {max_shortlist} on {plan_name}). Upgrade to Producer Pro.",
                )

    elif action == "create_batch" and role == "teacher":
        max_batches = entitlements.get("max_batches", 2)
        teacher_doc = await db.teachers.find_one({"user_id": user_id}) or {}
        if len(teacher_doc.get("batches", [])) >= max_batches:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Batch limit reached ({max_batches} allowed on {plan_name}). Upgrade to Featured Mentor for unlimited batches.",
            )

    elif action == "create_venue" and role == "venue_owner":
        max_listings = entitlements.get("max_listings", 2)
        count = await db.venues.count_documents({"owner_id": user_id})
        if count >= max_listings:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Location listing limit reached ({max_listings} allowed on {plan_name}). Upgrade to Featured Location Partner for unlimited listings.",
            )
