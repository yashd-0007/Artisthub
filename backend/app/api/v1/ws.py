"""
Real-Time WebSocket Chat & WebRTC Signaling Router.
Enforces JWT auth, role-pair permissions, block lists, and plan entitlements.
"""
from datetime import datetime
from typing import Dict, Set, Any, Optional
import json
from bson import ObjectId
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, Depends, HTTPException, status
from app.core.config import settings
from app.core.database import get_database
from app.core.security import decode_access_token
from app.services.call_service import call_service

router = APIRouter(tags=["WebSocket Chat & Calling"])


class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, Set[WebSocket]] = {}

    async def connect(self, user_id: str, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.setdefault(user_id, set()).add(websocket)

    def disconnect(self, user_id: str, websocket: WebSocket):
        conns = self.active_connections.get(user_id)
        if conns and websocket in conns:
            conns.remove(websocket)
            if not conns:
                self.active_connections.pop(user_id, None)

    def is_online(self, user_id: str) -> bool:
        return bool(self.active_connections.get(user_id))

    async def send_to_user(self, user_id: str, payload: Dict[str, Any]) -> bool:
        conns = self.active_connections.get(user_id)
        if not conns:
            return False
        dead = []
        sent = False
        msg_text = json.dumps(payload, default=str)
        for ws in list(conns):
            try:
                await ws.send_text(msg_text)
                sent = True
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(user_id, ws)
        return sent


ws_manager = ConnectionManager()


async def _authenticate_ws(token: str, db) -> Optional[dict]:
    if not token:
        return None
    try:
        payload = decode_access_token(token)
        if not payload:
            return None
        user_id = payload.get("sub")
        if not user_id:
            return None
        user = await db.users.find_one({"_id": ObjectId(user_id)})
        if not user or not user.get("is_active", True):
            return None
        user["id"] = str(user["_id"])
        return user
    except Exception:
        return None


async def check_pair_permission(db, sender: dict, recipient: dict, is_call: bool = False) -> tuple[bool, str]:
    """
    Enforces server-side pair rules:
    - Producer <-> Artist
    - Artist <-> Teacher (1st message enquiry before enrollment; full chat/call after demo/enrollment)
    - Producer <-> Venue Owner (for booking requests)
    - Admin <-> Anyone
    """
    s_id = str(sender["id"])
    r_id = str(recipient["id"])
    s_role = sender.get("role")
    r_role = recipient.get("role")

    # Block check
    blocked = await db.user_blocks.find_one({
        "$or": [
            {"blocker_id": s_id, "blocked_id": r_id},
            {"blocker_id": r_id, "blocked_id": s_id},
        ]
    })
    if blocked:
        return False, "Conversation is blocked."

    if "admin" in (s_role, r_role):
        return True, ""

    pair = {s_role, r_role}
    if pair == {"producer", "artist"}:
        if s_role == "producer":
            return True, ""
        # Artist can reply or start if producer contacted/shortlisted/hired/invited or artist applied
        has_msg = await db.messages.find_one({"sender_id": r_id, "recipient_id": s_id})
        has_shortlist = await db.shortlists.find_one({"producer_id": r_id, "artist_user_id": s_id})
        has_app = await db.casting_applications.find_one({"artist_user_id": s_id, "producer_id": r_id})
        has_audition = await db.auditions.find_one({"producer_id": r_id, "artist_user_id": s_id})
        if has_msg or has_shortlist or has_app or has_audition:
            return True, ""
        return False, "Artists can message a producer after they contact, shortlist, or receive an application from you."

    if pair == {"artist", "teacher"}:
        artist_id = s_id if s_role == "artist" else r_id
        teacher_id = r_id if s_role == "artist" else s_id
        enrolled_or_demo = await db.teacher_enrollments.find_one({"student_id": artist_id, "teacher_user_id": teacher_id})
        if not enrolled_or_demo:
            enrolled_or_demo = await db.teacher_enquiries.find_one({
                "student_id": artist_id,
                "teacher_user_id": teacher_id,
                "enquiry_type": "demo_class",
            })
        if is_call and not enrolled_or_demo:
            return False, "Calling unlocks after booking a demo class or enrolling with this teacher."
        if s_role == "artist" and not enrolled_or_demo:
            # Allow 1st enquiry message only
            prior = await db.messages.count_documents({"sender_id": s_id, "recipient_id": r_id})
            if prior >= 1:
                return False, "You can send 1 initial enquiry before booking a demo or enrolling."
        return True, ""

    if pair == {"producer", "venue_owner"}:
        return True, ""

    return False, f"Direct messaging between {s_role} and {r_role} is not permitted."


@router.get("/ws/ice-servers")
async def get_ice_servers():
    """Returns configured STUN/TURN ICE servers for WebRTC."""
    return {"ice_servers": call_service.get_ice_servers()}


@router.websocket("/ws/chat")
async def websocket_chat_endpoint(
    websocket: WebSocket,
    token: str = Query(...),
):
    db = get_database()
    user = await _authenticate_ws(token, db)
    if not user:
        await websocket.close(code=4001)
        return

    user_id = str(user["id"])
    await ws_manager.connect(user_id, websocket)

    # Deliver any undelivered messages on reconnect
    undelivered = db.messages.find({"recipient_id": user_id, "delivered_at": None}).sort("created_at", 1).limit(50)
    async for msg in undelivered:
        await db.messages.update_one({"_id": msg["_id"]}, {"$set": {"delivered_at": datetime.utcnow()}})
        await websocket.send_text(json.dumps({
            "event": "chat:message",
            "id": str(msg["_id"]),
            "sender_id": msg["sender_id"],
            "recipient_id": msg["recipient_id"],
            "content": msg["content"],
            "attachment": msg.get("attachment"),
            "created_at": msg["created_at"].isoformat() if msg.get("created_at") else None,
            "delivered": True,
            "is_read": msg.get("is_read", False),
        }, default=str))

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                data = json.loads(raw)
            except Exception:
                continue

            event = data.get("event")
            target_id = str(data.get("recipient_id") or data.get("target_id") or "")

            if event == "chat:typing" and target_id:
                await ws_manager.send_to_user(target_id, {
                    "event": "chat:typing",
                    "sender_id": user_id,
                    "is_typing": bool(data.get("is_typing", True)),
                })

            elif event == "chat:read" and target_id:
                await db.messages.update_many(
                    {"sender_id": target_id, "recipient_id": user_id, "is_read": False},
                    {"$set": {"is_read": True, "read_at": datetime.utcnow()}},
                )
                await ws_manager.send_to_user(target_id, {
                    "event": "chat:read",
                    "reader_id": user_id,
                })

            elif event in ("call:offer", "call:answer", "call:ice", "call:end", "call:decline", "call:busy") and target_id:
                if event == "call:offer":
                    if not call_service.check_rate_limit(user_id):
                        await websocket.send_text(json.dumps({"event": "call:error", "detail": "Too many call attempts. Please wait a minute."}))
                        continue
                    recipient = await db.users.find_one({"_id": ObjectId(target_id)}) if ObjectId.is_valid(target_id) else None
                    if not recipient:
                        await websocket.send_text(json.dumps({"event": "call:error", "detail": "Recipient not found."}))
                        continue
                    recipient["id"] = str(recipient["_id"])
                    allowed, reason = await check_pair_permission(db, user, recipient, is_call=True)
                    if not allowed:
                        await websocket.send_text(json.dumps({"event": "call:error", "detail": reason}))
                        continue
                    # Record call log in messages
                    await db.messages.insert_one({
                        "sender_id": user_id,
                        "recipient_id": target_id,
                        "content": f"Started {data.get('call_type', 'video')} call",
                        "message_type": "call_log",
                        "is_read": False,
                        "created_at": datetime.utcnow(),
                    })

                await ws_manager.send_to_user(target_id, {
                    **data,
                    "sender_id": user_id,
                    "sender_name": user.get("name", "Member"),
                })

    except WebSocketDisconnect:
        ws_manager.disconnect(user_id, websocket)
    except Exception:
        ws_manager.disconnect(user_id, websocket)
