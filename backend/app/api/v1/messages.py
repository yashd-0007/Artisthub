from datetime import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_database
from app.schemas.message import MessageCreate, MessageResponse, ThreadSummary
from app.api.deps import get_current_user
from app.core.entitlements import check_and_enforce_entitlement
from app.api.v1.ws import check_pair_permission, ws_manager

router = APIRouter()


@router.post("/", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def send_message(
    message_in: MessageCreate,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Sends a message between users.
    ARTIST PRIVACY: Artists cannot message other artists (403 Forbidden).
    """
    await check_and_enforce_entitlement(db, current_user, "send_message")
    sender_id = str(current_user["id"])
    sender_role = current_user.get("role", "artist")
    receiver_id = message_in.receiver_id

    r_query = {"_id": ObjectId(receiver_id)} if ObjectId.is_valid(receiver_id) else {"_id": receiver_id}
    receiver = await db.users.find_one(r_query)
    if not receiver:
        receiver_prof = await db.artist_profiles.find_one(r_query)
        if receiver_prof:
            receiver_id = receiver_prof.get("user_id")
            receiver = await db.users.find_one(
                {"_id": ObjectId(receiver_id) if ObjectId.is_valid(receiver_id) else receiver_id}
            )
        else:
            teacher_prof = await db.teachers.find_one(r_query)
            if teacher_prof:
                receiver_id = teacher_prof.get("user_id")
                receiver = await db.users.find_one(
                    {"_id": ObjectId(receiver_id) if ObjectId.is_valid(receiver_id) else receiver_id}
                )

    if not receiver:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipient not found")

    receiver["id"] = str(receiver["_id"])
    allowed, reason = await check_pair_permission(db, current_user, receiver, is_call=False)
    if not allowed:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=reason)

    now = datetime.utcnow()
    msg_dict = {
        "sender_id": sender_id,
        "receiver_id": str(receiver["_id"]),
        "sender_name": current_user.get("name"),
        "receiver_name": receiver.get("name"),
        "content": message_in.content,
        "project_id": message_in.project_id,
        "role_id": message_in.role_id,
        "is_read": False,
        "created_at": now,
    }

    res = await db.messages.insert_one(msg_dict)
    msg_dict["id"] = str(res.inserted_id)

    # Create in-app notification for recipient
    await db.notifications.insert_one({
        "user_id": str(receiver["_id"]),
        "type": "message",
        "title": f"New message from {current_user.get('name')}",
        "body": message_in.content[:140],
        "link": "/messages",
        "is_read": False,
        "created_at": now,
    })

    return MessageResponse(**msg_dict)


@router.get("/threads", response_model=List[ThreadSummary])
async def list_message_threads(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Returns unique conversations with latest message preview and unread counters.
    For artists: excludes any threads with other artists.
    """
    user_id = str(current_user["id"])
    my_role = current_user.get("role", "artist")

    cursor = db.messages.find({
        "$or": [{"sender_id": user_id}, {"receiver_id": user_id}]
    }).sort("created_at", -1)

    threads_map = {}
    async for msg in cursor:
        other_id = msg["receiver_id"] if msg["sender_id"] == user_id else msg["sender_id"]

        if other_id not in threads_map:
            o_query = {"_id": ObjectId(other_id)} if ObjectId.is_valid(other_id) else {"_id": other_id}
            other_user = await db.users.find_one(o_query)
            other_role = other_user.get("role", "artist") if other_user else "producer"

            # Privacy filter: artist cannot view threads with another artist
            if my_role == "artist" and other_role == "artist":
                continue

            other_name = other_user.get("name", "Unknown Contact") if other_user else "Contact"
            avatar = None
            if other_role == "artist" and my_role in ["producer", "admin"]:
                prof = await db.artist_profiles.find_one({"user_id": other_id})
                if prof:
                    avatar = prof.get("avatar") or (prof["media"][0].get("url") if prof.get("media") else None)
            elif other_role == "teacher":
                t_doc = await db.teachers.find_one({"user_id": other_id})
                if t_doc:
                    avatar = t_doc.get("avatar")

            threads_map[other_id] = {
                "contact_id": other_id,
                "contact_name": other_name,
                "contact_role": other_role,
                "contact_avatar": avatar,
                "last_message": msg["content"],
                "last_message_at": msg["created_at"],
                "unread_count": 0,
            }

        if other_id in threads_map and msg["receiver_id"] == user_id and not msg.get("is_read", False):
            threads_map[other_id]["unread_count"] += 1

    return [ThreadSummary(**t) for t in threads_map.values()]


@router.get("/threads/{contact_id}", response_model=List[MessageResponse])
async def get_thread_messages(
    contact_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    my_role = current_user.get("role", "artist")

    if my_role == "artist":
        o_query = {"_id": ObjectId(contact_id)} if ObjectId.is_valid(contact_id) else {"_id": contact_id}
        other_user = await db.users.find_one(o_query)
        if other_user and other_user.get("role") == "artist":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Privacy rule: artists cannot view threads with other artists.",
            )

    await db.messages.update_many(
        {"sender_id": contact_id, "receiver_id": user_id, "is_read": False},
        {"$set": {"is_read": True}},
    )

    cursor = db.messages.find({
        "$or": [
            {"sender_id": user_id, "receiver_id": contact_id},
            {"sender_id": contact_id, "receiver_id": user_id},
        ]
    }).sort("created_at", 1)

    messages = []
    async for msg in cursor:
        msg["id"] = str(msg["_id"])
        messages.append(MessageResponse(**msg))

    return messages


@router.get("/unread-count")
async def get_unread_count(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    count = await db.messages.count_documents({
        "receiver_id": user_id,
        "is_read": False,
    })
    return {"unread_count": count}


@router.post("/block/{target_id}")
async def block_user(
    target_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    await db.user_blocks.update_one(
        {"blocker_id": str(current_user["id"]), "blocked_id": target_id},
        {"$set": {"created_at": datetime.utcnow()}},
        upsert=True,
    )
    return {"blocked": True}


@router.post("/unblock/{target_id}")
async def unblock_user(
    target_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    await db.user_blocks.delete_one({"blocker_id": str(current_user["id"]), "blocked_id": target_id})
    return {"blocked": False}
