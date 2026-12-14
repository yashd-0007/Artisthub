"""
Audit logging & In-App Notification Helper (with recipient preferred_language support).
"""

from datetime import datetime
from typing import Optional, Dict, Any
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase


def _localize_notification(notif_type: str, title: str, body: str, lang: str) -> tuple:
    if lang not in ("mr", "hi"):
        return title, body

    if title.startswith("Audition Invite:"):
        item = title.split(":", 1)[1].strip()
        return (
            f"ऑडिशन निमंत्रण: {item}" if lang == "mr" else f"ऑडिशन निमंत्रण: {item}",
            body,
        )
    if title.startswith("Verification "):
        status_word = title.split(" ", 1)[1].strip().lower()
        if lang == "mr":
            st = "मंजूर" if status_word == "verified" else "नाकारली"
            return f"पडताळणी {st}", f"तुमचा प्रमाणित कलावंत बॅज अर्ज {st} झाला आहे."
        else:
            st = "स्वीकृत" if status_word == "verified" else "अस्वीकृत"
            return f"सत्यापन {st}", f"आपका सत्यापित कलाकार बैज आवेदन {st} हुआ है।"
    if title == "Payment Unsuccessful":
        return (
            ("पेमेंट अयशस्वी", body)
            if lang == "mr"
            else ("भुगतान असफल", body)
        )
    if title.endswith("Activated"):
        plan = title.replace("Activated", "").strip()
        return (
            (f"{plan} सक्रिय झाले", body)
            if lang == "mr"
            else (f"{plan} सक्रिय हुआ", body)
        )
    if title.startswith("New Message from "):
        sender = title.replace("New Message from ", "").strip()
        return (
            (f"{sender} कडून नवा संदेश", body)
            if lang == "mr"
            else (f"{sender} से नया संदेश", body)
        )
    if title.startswith("New Batch Enrollment:"):
        b = title.split(":", 1)[1].strip()
        return (
            (f"नवी बॅच नोंदणी: {b}", body)
            if lang == "mr"
            else (f"नया बैच नामांकन: {b}", body)
        )
    if title.startswith("Shoot Booking Request:"):
        v = title.split(":", 1)[1].strip()
        return (
            (f"नवीन शूट बुकिंग विनंती: {v}", body)
            if lang == "mr"
            else (f"नई शूट बुकिंग अनुरोध: {v}", body)
        )
    if title.startswith("Venue Booking "):
        return (
            (title.replace("Venue Booking", "स्थळ बुकिंग"), body)
            if lang == "mr"
            else (title.replace("Venue Booking", "लोकेशन बुकिंग"), body)
        )
    if title.startswith("Project Meetup Invite:"):
        m = title.split(":", 1)[1].strip()
        return (
            (f"प्रकल्प मीटअप निमंत्रण: {m}", body)
            if lang == "mr"
            else (f"प्रोजेक्ट मीटअप निमंत्रण: {m}", body)
        )
    return title, body


async def log_audit_event(
    db: AsyncIOMotorDatabase,
    actor_id: Optional[str],
    actor_role: Optional[str],
    action: str,
    entity_type: str,
    entity_id: Optional[str],
    details: Optional[Dict[str, Any]] = None,
):
    if db is None:
        return
    try:
        await db.audit_logs.insert_one({
            "actor_id": actor_id,
            "actor_role": actor_role,
            "action": action,
            "entity_type": entity_type,
            "entity_id": entity_id,
            "details": details or {},
            "created_at": datetime.utcnow(),
        })
    except Exception:
        pass


async def create_notification(
    db: AsyncIOMotorDatabase,
    user_id: str,
    notif_type: str,
    title: str,
    body: str,
    link: str = "/notifications",
):
    if db is None or not user_id:
        return
    try:
        lang = "en"
        u_q = {"_id": ObjectId(user_id)} if ObjectId.is_valid(str(user_id)) else {"_id": str(user_id)}
        user_doc = await db.users.find_one(u_q, {"preferred_language": 1})
        if user_doc and user_doc.get("preferred_language") in ("en", "mr", "hi"):
            lang = user_doc["preferred_language"]

        loc_title, loc_body = _localize_notification(notif_type, title, body, lang)
        await db.notifications.insert_one({
            "user_id": str(user_id),
            "type": notif_type,
            "title": loc_title,
            "body": loc_body,
            "link": link,
            "is_read": False,
            "created_at": datetime.utcnow(),
        })
    except Exception:
        pass
