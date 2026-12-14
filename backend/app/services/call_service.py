"""
CallService interface and WebRTC signaling implementation.
Designed so the signaling/media layer can be swapped to LiveKit, Agora, or Daily later.
"""
from abc import ABC, abstractmethod
from datetime import datetime
from typing import Dict, Any, List, Optional
import os
import uuid
import time


class CallService(ABC):
    @abstractmethod
    def get_ice_servers(self) -> List[Dict[str, Any]]:
        """Return STUN/TURN ICE server configuration."""
        pass

    @abstractmethod
    def create_call_session(self, caller_id: str, callee_id: str, call_type: str) -> Dict[str, Any]:
        """Create a new call session metadata object."""
        pass


class WebRTCSignalingService(CallService):
    def __init__(self):
        self._rate_limits: Dict[str, List[float]] = {}

    def get_ice_servers(self) -> List[Dict[str, Any]]:
        stun_raw = os.getenv("WEBRTC_STUN_SERVERS", "stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302")
        servers: List[Dict[str, Any]] = [
            {"urls": [u.strip() for u in stun_raw.split(",") if u.strip()]}
        ]
        turn_url = os.getenv("WEBRTC_TURN_URL")
        turn_user = os.getenv("WEBRTC_TURN_USER")
        turn_cred = os.getenv("WEBRTC_TURN_CREDENTIAL")
        if turn_url:
            turn_cfg: Dict[str, Any] = {"urls": turn_url}
            if turn_user:
                turn_cfg["username"] = turn_user
            if turn_cred:
                turn_cfg["credential"] = turn_cred
            servers.append(turn_cfg)
        return servers

    def check_rate_limit(self, user_id: str, max_calls_per_minute: int = 10) -> bool:
        now = time.time()
        window = [t for t in self._rate_limits.get(user_id, []) if now - t < 60]
        if len(window) >= max_calls_per_minute:
            return False
        window.append(now)
        self._rate_limits[user_id] = window
        return True

    def create_call_session(self, caller_id: str, callee_id: str, call_type: str = "video") -> Dict[str, Any]:
        return {
            "call_id": str(uuid.uuid4()),
            "caller_id": caller_id,
            "callee_id": callee_id,
            "call_type": call_type if call_type in ("audio", "video") else "video",
            "status": "ringing",
            "started_at": datetime.utcnow().isoformat(),
        }


call_service = WebRTCSignalingService()
