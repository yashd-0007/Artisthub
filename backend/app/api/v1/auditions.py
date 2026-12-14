from datetime import datetime, timedelta
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from fastapi.responses import Response
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_database
from app.api.deps import get_current_user, require_permission
from app.schemas.community import AuditionSlotCreate, AuditionRespondRequest
from app.services.audit_service import create_notification
from app.services.email_service import dispatch_email_and_log

router = APIRouter()


@router.get("/my")
async def list_my_auditions(
    current_user: dict = Depends(require_permission("audition:view_own")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"])
    role = current_user.get("role")
    query = {"producer_id": uid} if role == "producer" else {"artist_user_id": uid}
    if role == "admin":
        query = {}

    cursor = db.auditions.find(query).sort("created_at", -1).limit(50)
    items = []
    async for doc in cursor:
        doc["id"] = str(doc["_id"])
        doc.pop("_id", None)
        # Never leak artist profile links to another artist (already scoped to own uid)
        items.append(doc)
    return {"items": items, "total": len(items)}


@router.post("/", status_code=status.HTTP_201_CREATED)
async def propose_audition_slots(
    payload: AuditionSlotCreate,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(require_permission("audition:schedule")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    a_query = {"_id": ObjectId(payload.artist_user_id)} if ObjectId.is_valid(payload.artist_user_id) else {"_id": payload.artist_user_id}
    target_user = await db.users.find_one(a_query)
    if not target_user:
        prof = await db.artist_profiles.find_one(a_query)
        if prof:
            target_uid = prof["user_id"]
            target_user = await db.users.find_one({"_id": ObjectId(target_uid) if ObjectId.is_valid(target_uid) else target_uid})
    if not target_user:
        raise HTTPException(status_code=404, detail="Target artist not found.")

    now = datetime.utcnow()
    doc = {
        "producer_id": str(current_user["id"]),
        "producer_name": current_user.get("name"),
        "artist_user_id": str(target_user["_id"]),
        "artist_name": target_user.get("name"),
        "role_id": payload.role_id,
        "casting_call_id": payload.casting_call_id,
        "title": payload.title,
        "location": payload.location,
        "proposed_slots": payload.proposed_slots,
        "confirmed_slot": None,
        "status": "proposed",  # proposed | confirmed | declined | counter_proposed
        "notes": payload.notes or "",
        "created_at": now,
        "updated_at": now,
    }
    res = await db.auditions.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)

    await create_notification(
        db,
        str(target_user["_id"]),
        "audition",
        f"Audition Invite: {payload.title}",
        f"{current_user.get('name')} proposed {len(payload.proposed_slots)} audition slot(s).",
        "/auditions",
    )

    if target_user.get("email"):
        u_lang = target_user.get("preferred_language", "en")
        if u_lang == "mr":
            subj = f"ऑडिशन निमंत्रण: {payload.title}"
            body = f"""
              <h2 style="font-family:'Noto Serif Devanagari',Georgia,serif;">ऑडिशन निमंत्रण</h2>
              <p><strong>{current_user.get('name')}</strong> यांनी तुम्हाला <strong>{payload.title}</strong> ({payload.location}) साठी आमंत्रित केले आहे.</p>
              <p>प्रस्तावित वेळा: {', '.join(payload.proposed_slots)}</p>
            """
        elif u_lang == "hi":
            subj = f"ऑडिशन निमंत्रण: {payload.title}"
            body = f"""
              <h2 style="font-family:'Noto Serif Devanagari',Georgia,serif;">ऑडिशन स्लॉट निमंत्रण</h2>
              <p><strong>{current_user.get('name')}</strong> ने आपको <strong>{payload.title}</strong> ({payload.location}) के ऑडिशन के लिए आमंत्रित किया है।</p>
              <p>प्रस्तावित समय: {', '.join(payload.proposed_slots)}</p>
            """
        else:
            subj = f"Audition Invite: {payload.title}"
            body = f"""
              <h2 style="font-family:Georgia,serif;">Audition Slot Invitation</h2>
              <p><strong>{current_user.get('name')}</strong> invited you to audition for <strong>{payload.title}</strong> ({payload.location}).</p>
              <p>Proposed times: {', '.join(payload.proposed_slots)}</p>
            """
        background_tasks.add_task(
            dispatch_email_and_log, db, target_user["email"],
            subj, subj,
            payload.title, body, "audition_reminder", None, None, u_lang
        )

    return doc


@router.post("/{audition_id}/respond")
async def respond_to_audition(
    audition_id: str,
    payload: AuditionRespondRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(require_permission("audition:respond")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(audition_id)} if ObjectId.is_valid(audition_id) else {"_id": audition_id}
    doc = await db.auditions.find_one(q)
    if not doc:
        raise HTTPException(status_code=404, detail="Audition invite not found.")
    if str(doc["artist_user_id"]) != str(current_user["id"]) and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Only the invited artist can respond.")

    now = datetime.utcnow()
    update_fields = {"updated_at": now}
    if payload.action == "accept":
        slot = payload.chosen_slot or (doc["proposed_slots"][0] if doc.get("proposed_slots") else None)
        update_fields["status"] = "confirmed"
        update_fields["confirmed_slot"] = slot
    elif payload.action == "decline":
        update_fields["status"] = "declined"
    else:
        if not payload.counter_slots:
            raise HTTPException(status_code=400, detail="Provide counter_slots when proposing another time.")
        update_fields["status"] = "counter_proposed"
        update_fields["proposed_slots"] = payload.counter_slots

    if payload.note:
        update_fields["artist_note"] = payload.note

    await db.auditions.update_one(q, {"$set": update_fields})
    updated = await db.auditions.find_one(q)
    updated["id"] = str(updated["_id"])
    updated.pop("_id", None)

    await create_notification(
        db,
        doc["producer_id"],
        "audition",
        f"Audition {update_fields['status'].replace('_', ' ').title()}: {doc['title']}",
        f"{current_user.get('name')} responded ({update_fields['status']}).",
        "/auditions",
    )
    return updated


@router.get("/{audition_id}/ics")
async def download_audition_ics(
    audition_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(audition_id)} if ObjectId.is_valid(audition_id) else {"_id": audition_id}
    doc = await db.auditions.find_one(q)
    if not doc:
        raise HTTPException(status_code=404, detail="Audition not found.")
    uid = str(current_user["id"])
    if uid not in [str(doc.get("producer_id")), str(doc.get("artist_user_id"))] and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Unauthorized.")

    slot_str = doc.get("confirmed_slot") or (doc.get("proposed_slots") or ["2026-12-20T11:00:00"])[0]
    try:
        dt = datetime.fromisoformat(slot_str.replace("Z", "+00:00")).replace(tzinfo=None)
    except Exception:
        dt = datetime.utcnow() + timedelta(days=2)

    dt_start = dt.strftime("%Y%m%dT%H%M%S")
    dt_end = (dt + timedelta(hours=1)).strftime("%Y%m%dT%H%M%S")
    ics_content = (
        "BEGIN:VCALENDAR\r\n"
        "VERSION:2.0\r\n"
        "PRODID:-//ArtistHub India//Auditions//EN\r\n"
        "BEGIN:VEVENT\r\n"
        f"UID:audition-{audition_id}@artisthub.in\r\n"
        f"DTSTAMP:{datetime.utcnow().strftime('%Y%m%dT%H%M%SZ')}\r\n"
        f"DTSTART:{dt_start}\r\n"
        f"DTEND:{dt_end}\r\n"
        f"SUMMARY:Audition - {doc.get('title')}\r\n"
        f"LOCATION:{doc.get('location', 'ArtistHub Studio')}\r\n"
        f"DESCRIPTION:Producer: {doc.get('producer_name')} | Notes: {doc.get('notes', '')}\r\n"
        "END:VEVENT\r\n"
        "END:VCALENDAR\r\n"
    )
    return Response(
        content=ics_content.encode("utf-8"),
        media_type="text/calendar",
        headers={"Content-Disposition": f'attachment; filename="audition_{audition_id}.ics"'},
    )
