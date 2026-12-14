import uuid
from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from fastapi.responses import Response
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_database
from app.api.deps import get_current_user, get_optional_current_user, require_permission
from app.schemas.community import MeetupCreate, MeetupRsvpRequest, MeetupCheckinRequest
from app.services.audit_service import create_notification
from app.services.email_service import dispatch_email_and_log

router = APIRouter()


async def _sanitize_meetup(db, doc: dict, current_user: Optional[dict]) -> dict:
    mid = str(doc["_id"])
    uid = str(current_user["id"]) if current_user else None
    role = current_user.get("role") if current_user else None

    rsvps = doc.get("rsvps", {})
    my_rsvp = rsvps.get(uid) if uid else None
    confirmed_attendees = []
    for attendee_uid, info in rsvps.items():
        if info.get("status") == "going":
            # STRICT ARTIST PRIVACY: Only show name + craft, NO user_id / artist_id profile links!
            confirmed_attendees.append({
                "name": info.get("name", "Member"),
                "craft": info.get("craft", "Performing Arts"),
                "checked_in": bool(info.get("checked_in", False)),
            })

    lat = doc.get("latitude", 18.5204)
    lng = doc.get("longitude", 73.8567)
    directions_url = f"https://www.openstreetmap.org/?mlat={lat}&mlon={lng}#map=16/{lat}/{lng}"

    result = {
        "id": mid,
        "meetup_type": doc.get("meetup_type", "community"),
        "project_id": doc.get("project_id"),
        "project_title": doc.get("project_title"),
        "title": doc.get("title"),
        "purpose": doc.get("purpose"),
        "date_time": doc.get("date_time"),
        "recurring_weekly": doc.get("recurring_weekly", False),
        "recurring_weekday": doc.get("recurring_weekday"),
        "recurring_end_date": doc.get("recurring_end_date"),
        "venue_id": doc.get("venue_id"),
        "venue_name": doc.get("venue_name"),
        "address": doc.get("address", ""),
        "latitude": lat,
        "longitude": lng,
        "city": doc.get("city", "Pune"),
        "agenda": doc.get("agenda", ""),
        "dress_code": doc.get("dress_code", "Smart Casual"),
        "max_capacity": doc.get("max_capacity", 30),
        "organizer_id": doc.get("organizer_id"),
        "organizer_name": doc.get("organizer_name"),
        "organizer_role": doc.get("organizer_role"),
        "status": doc.get("status", "scheduled"),
        "post_notes": doc.get("post_notes", ""),
        "post_photos": doc.get("post_photos", []),
        "going_count": len(confirmed_attendees),
        "confirmed_attendees": confirmed_attendees,
        "my_rsvp": my_rsvp.get("status") if isinstance(my_rsvp, dict) else None,
        "checked_in": bool(my_rsvp.get("checked_in")) if isinstance(my_rsvp, dict) else False,
        "directions_url": directions_url,
        "is_sample": doc.get("is_sample", False),
        "created_at": doc.get("created_at"),
    }

    # Show check-in code ONLY to the organizer or admin
    if uid and (uid == str(doc.get("organizer_id")) or role == "admin"):
        result["checkin_code"] = doc.get("checkin_code")
        result["invited_count"] = len(doc.get("invited_user_ids", []))
    return result


@router.get("/")
async def list_meetups(
    meetup_type: Optional[str] = Query(None, pattern="^(project|community)$"),
    city: Optional[str] = Query(None),
    current_user: Optional[dict] = Depends(get_optional_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    uid = str(current_user["id"]) if current_user else None
    role = current_user.get("role") if current_user else None

    if meetup_type == "project":
        if not current_user:
            raise HTTPException(status_code=401, detail="Login required to view project meetups.")
        if role == "admin":
            query: dict = {"meetup_type": "project"}
        else:
            query = {
                "meetup_type": "project",
                "$or": [{"organizer_id": uid}, {"invited_user_ids": uid}],
            }
    elif meetup_type == "community":
        query = {"meetup_type": "community"}
    else:
        if not current_user:
            query = {"meetup_type": "community"}
        elif role == "admin":
            query = {}
        else:
            query = {
                "$or": [
                    {"meetup_type": "community"},
                    {"meetup_type": "project", "organizer_id": uid},
                    {"meetup_type": "project", "invited_user_ids": uid},
                ]
            }

    if city and city != "All":
        query["city"] = {"$regex": city, "$options": "i"}

    cursor = db.meetups.find(query).sort("date_time", 1).limit(50)
    items = []
    async for doc in cursor:
        items.append(await _sanitize_meetup(db, doc, current_user))
    return {"items": items, "total": len(items)}


@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_meetup(
    payload: MeetupCreate,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    role = current_user.get("role")
    if payload.meetup_type == "project" and role not in ["producer", "admin"]:
        raise HTTPException(status_code=403, detail="Only producers and admins can create private project meetups.")
    if payload.meetup_type == "community" and role not in ["producer", "teacher", "admin"]:
        raise HTTPException(status_code=403, detail="Only producers, teachers, or admins can create community meetups.")

    uid = str(current_user["id"])
    project_title = None
    invited_user_ids = []
    invited_emails = []

    if payload.meetup_type == "project":
        if not payload.project_id:
            raise HTTPException(status_code=400, detail="project_id is required for a project meetup.")
        p_q = {"_id": ObjectId(payload.project_id)} if ObjectId.is_valid(payload.project_id) else {"_id": payload.project_id}
        proj = await db.projects.find_one(p_q)
        if not proj:
            raise HTTPException(status_code=404, detail="Project not found.")
        project_title = proj.get("title")

        # Invite all shortlisted/hired artists linked to this project's roles
        role_ids = [str(r["_id"]) async for r in db.roles.find({"project_id": payload.project_id}, {"_id": 1})]
        if role_ids:
            async for sl in db.shortlists.find({"role_id": {"$in": role_ids}}):
                aid = sl.get("artist_id")
                a_prof = await db.artist_profiles.find_one(
                    {"_id": ObjectId(aid) if ObjectId.is_valid(aid) else aid},
                    {"user_id": 1},
                )
                if a_prof and a_prof.get("user_id"):
                    auid = str(a_prof["user_id"])
                    if auid not in invited_user_ids:
                        invited_user_ids.append(auid)
                        u_doc = await db.users.find_one(
                            {"_id": ObjectId(auid) if ObjectId.is_valid(auid) else auid},
                            {"email": 1, "preferred_language": 1},
                        )
                        if u_doc and u_doc.get("email"):
                            invited_emails.append((u_doc["email"], u_doc.get("preferred_language", "en")))

    now = datetime.utcnow()
    checkin_code = uuid.uuid4().hex[:6].upper()
    doc = {
        **payload.model_dump(),
        "project_title": project_title,
        "organizer_id": uid,
        "organizer_name": current_user.get("name"),
        "organizer_role": role,
        "invited_user_ids": invited_user_ids,
        "rsvps": {},
        "checkin_code": checkin_code,
        "status": "scheduled",
        "post_notes": "",
        "post_photos": [],
        "is_sample": False,
        "created_at": now,
        "updated_at": now,
    }
    res = await db.meetups.insert_one(doc)
    mid = str(res.inserted_id)

    for inv_uid in invited_user_ids:
        await create_notification(
            db, inv_uid, "meetup_invite",
            f"Project Meetup Invite: {payload.title}",
            f"{current_user.get('name')} invited you to {payload.venue_name} on {payload.date_time}.",
            "/meetups",
        )
    for inv_email, inv_lang in invited_emails:
        if inv_lang == "mr":
            m_subj = f"मीटअप निमंत्रण: {payload.title}"
            m_body = f"<p>तुम्हाला <strong>{payload.title}</strong> ({project_title}) साठी <strong>{payload.venue_name}</strong> ({payload.date_time}) येथे आमंत्रित केले आहे.</p>"
        elif inv_lang == "hi":
            m_subj = f"मीटअप निमंत्रण: {payload.title}"
            m_body = f"<p>आपको <strong>{payload.title}</strong> ({project_title}) के लिए <strong>{payload.venue_name}</strong> ({payload.date_time}) पर आमंत्रित किया गया है।</p>"
        else:
            m_subj = f"Meetup Invite: {payload.title}"
            m_body = f"<p>You are invited to <strong>{payload.title}</strong> ({project_title}) at <strong>{payload.venue_name}</strong> on {payload.date_time}.</p>"
        background_tasks.add_task(
            dispatch_email_and_log, db, inv_email,
            m_subj, m_subj,
            payload.title,
            m_body,
            "meetup_reminder", None, None, inv_lang,
        )

    created = await db.meetups.find_one({"_id": res.inserted_id})
    return await _sanitize_meetup(db, created, current_user)


@router.post("/{meetup_id}/rsvp")
async def rsvp_meetup(
    meetup_id: str,
    payload: MeetupRsvpRequest,
    current_user: dict = Depends(require_permission("meetup:rsvp")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(meetup_id)} if ObjectId.is_valid(meetup_id) else {"_id": meetup_id}
    doc = await db.meetups.find_one(q)
    if not doc:
        raise HTTPException(status_code=404, detail="Meetup not found.")

    uid = str(current_user["id"])
    if doc.get("meetup_type") == "project":
        if uid != str(doc.get("organizer_id")) and uid not in doc.get("invited_user_ids", []) and current_user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="You are not invited to this private project meetup.")

    craft = current_user.get("role", "member").replace("_", " ").title()
    if current_user.get("role") == "artist":
        prof = await db.artist_profiles.find_one({"user_id": uid}, {"professions": 1})
        if prof and prof.get("professions"):
            craft = ", ".join(prof["professions"][:2])

    existing_checkin = doc.get("rsvps", {}).get(uid, {}).get("checked_in", False)
    await db.meetups.update_one(
        q,
        {
            "$set": {
                f"rsvps.{uid}": {
                    "status": payload.status,
                    "name": current_user.get("name"),
                    "craft": craft,
                    "checked_in": existing_checkin,
                    "updated_at": datetime.utcnow(),
                }
            }
        },
    )
    updated = await db.meetups.find_one(q)
    return await _sanitize_meetup(db, updated, current_user)


@router.post("/{meetup_id}/checkin")
async def checkin_meetup(
    meetup_id: str,
    payload: MeetupCheckinRequest,
    current_user: dict = Depends(require_permission("meetup:checkin")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(meetup_id)} if ObjectId.is_valid(meetup_id) else {"_id": meetup_id}
    doc = await db.meetups.find_one(q)
    if not doc:
        raise HTTPException(status_code=404, detail="Meetup not found.")

    if payload.code.strip().upper() != str(doc.get("checkin_code", "")).upper():
        raise HTTPException(status_code=400, detail="Invalid attendance check-in code.")

    uid = str(current_user["id"])
    await db.meetups.update_one(q, {"$set": {f"rsvps.{uid}.checked_in": True, f"rsvps.{uid}.status": "going", f"rsvps.{uid}.name": current_user.get("name")}})
    updated = await db.meetups.find_one(q)
    return await _sanitize_meetup(db, updated, current_user)


@router.patch("/{meetup_id}/status")
async def update_meetup_status(
    meetup_id: str,
    status_val: str = Query(..., pattern="^(scheduled|cancelled|rescheduled|completed)$"),
    new_date_time: Optional[str] = Query(None),
    post_notes: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(meetup_id)} if ObjectId.is_valid(meetup_id) else {"_id": meetup_id}
    doc = await db.meetups.find_one(q)
    if not doc:
        raise HTTPException(status_code=404, detail="Meetup not found.")
    if str(doc.get("organizer_id")) != str(current_user["id"]) and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Only organizer or admin can update meetup status.")

    updates = {"status": status_val, "updated_at": datetime.utcnow()}
    if new_date_time:
        updates["date_time"] = new_date_time
    if post_notes is not None:
        updates["post_notes"] = post_notes
    await db.meetups.update_one(q, {"$set": updates})

    for uid in doc.get("invited_user_ids", []):
        await create_notification(
            db, uid, "meetup_update",
            f"Meetup {status_val.title()}: {doc['title']}",
            f"Organizer updated '{doc['title']}' status to {status_val}.",
            "/meetups",
        )
    updated = await db.meetups.find_one(q)
    return await _sanitize_meetup(db, updated, current_user)


@router.get("/{meetup_id}/ics")
async def download_meetup_ics(
    meetup_id: str,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q = {"_id": ObjectId(meetup_id)} if ObjectId.is_valid(meetup_id) else {"_id": meetup_id}
    doc = await db.meetups.find_one(q)
    if not doc:
        raise HTTPException(status_code=404, detail="Meetup not found.")

    try:
        dt = datetime.fromisoformat(str(doc.get("date_time", "")).replace("Z", "+00:00")).replace(tzinfo=None)
    except Exception:
        dt = datetime.utcnow() + timedelta(days=3)

    dt_start = dt.strftime("%Y%m%dT%H%M%S")
    dt_end = (dt + timedelta(hours=2)).strftime("%Y%m%dT%H%M%S")
    rrule = "\r\nRRULE:FREQ=WEEKLY;COUNT=8" if doc.get("recurring_weekly") else ""
    ics_content = (
        "BEGIN:VCALENDAR\r\n"
        "VERSION:2.0\r\n"
        "PRODID:-//ArtistHub India//Meetups//EN\r\n"
        "BEGIN:VEVENT\r\n"
        f"UID:meetup-{meetup_id}@artisthub.in\r\n"
        f"DTSTAMP:{datetime.utcnow().strftime('%Y%m%dT%H%M%SZ')}\r\n"
        f"DTSTART:{dt_start}\r\n"
        f"DTEND:{dt_end}{rrule}\r\n"
        f"SUMMARY:{doc.get('title')}\r\n"
        f"LOCATION:{doc.get('venue_name')} - {doc.get('address', doc.get('city', 'Pune'))}\r\n"
        f"DESCRIPTION:{doc.get('purpose', '')} | Agenda: {doc.get('agenda', '')}\r\n"
        "END:VEVENT\r\n"
        "END:VCALENDAR\r\n"
    )
    return Response(
        content=ics_content.encode("utf-8"),
        media_type="text/calendar",
        headers={"Content-Disposition": f'attachment; filename="meetup_{meetup_id}.ics"'},
    )
