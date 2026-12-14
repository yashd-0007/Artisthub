"""
Centralized Role-Based Access Control (RBAC) & Privacy Permission Matrix.
Single source of truth for all 5 roles across ArtistHub:
  - artist
  - producer
  - teacher
  - venue_owner
  - admin
"""

from typing import Dict, Set, List

VALID_ROLES: List[str] = ["artist", "producer", "teacher", "venue_owner", "admin"]

PERMISSION_MATRIX: Dict[str, Set[str]] = {
    "artist": {
        "artist:view_own_profile",
        "artist:edit_own_profile",
        "artist:view_own_analytics",
        "artist:submit_verification",
        "casting_call:read",
        "casting_call:apply",
        "copilot:skill_gap",
        "audition:view_own",
        "audition:respond",
        "teacher:browse",
        "teacher:enquire",
        "teacher:enroll",
        "teacher:review",
        "venue:browse_readonly",
        "meetup:view_own_and_public",
        "meetup:rsvp",
        "meetup:checkin",
        "message:artist_allowed",
        "notification:read",
        "billing:manage_own",
        "search:role_scoped",
    },
    "producer": {
        "artist:browse",
        "artist:view_other_profile",
        "artist:featured_read",
        "copilot:parse_match_chat",
        "project:manage_own",
        "shortlist:manage_own",
        "shortlist:export_dossier",
        "casting_call:read",
        "casting_call:create_manage",
        "casting_call:view_applicants",
        "audition:schedule",
        "audition:view_own",
        "teacher:browse",
        "teacher:enquire",
        "venue:browse_readonly",
        "venue:book",
        "venue:review",
        "meetup:create_project",
        "meetup:create_public",
        "meetup:view_own_and_public",
        "meetup:rsvp",
        "meetup:checkin",
        "message:send_any",
        "notification:read",
        "billing:manage_own",
        "search:role_scoped",
    },
    "teacher": {
        "teacher:browse",
        "teacher:manage_own_profile",
        "teacher:manage_batches",
        "teacher:view_enquiries_own",
        "teacher:view_analytics",
        "venue:browse_readonly",
        "meetup:create_public",
        "meetup:view_own_and_public",
        "meetup:rsvp",
        "meetup:checkin",
        "message:send_non_artist_browse",
        "notification:read",
        "billing:manage_own",
        "search:role_scoped",
    },
    "venue_owner": {
        "venue:browse_readonly",
        "venue:manage_own_listings",
        "venue:manage_bookings_own",
        "venue:view_analytics",
        "teacher:browse",
        "meetup:view_own_and_public",
        "meetup:rsvp",
        "meetup:checkin",
        "message:send_non_artist_browse",
        "notification:read",
        "billing:manage_own",
        "search:role_scoped",
    },
    "admin": {
        "artist:browse",
        "artist:view_other_profile",
        "artist:featured_read",
        "artist:view_own_profile",
        "copilot:parse_match_chat",
        "copilot:skill_gap",
        "project:manage_own",
        "shortlist:manage_own",
        "shortlist:export_dossier",
        "casting_call:read",
        "casting_call:create_manage",
        "casting_call:view_applicants",
        "audition:schedule",
        "audition:view_own",
        "teacher:browse",
        "teacher:manage_own_profile",
        "venue:browse_readonly",
        "venue:book",
        "meetup:create_project",
        "meetup:create_public",
        "meetup:view_own_and_public",
        "meetup:rsvp",
        "meetup:checkin",
        "message:send_any",
        "notification:read",
        "billing:manage_own",
        "search:role_scoped",
        "admin:all",
    },
}


def has_permission(role: str, permission: str) -> bool:
    if not role:
        return False
    perms = PERMISSION_MATRIX.get(role, set())
    if "admin:all" in perms:
        return True
    return permission in perms


def get_role_permissions(role: str) -> List[str]:
    return sorted(PERMISSION_MATRIX.get(role, set()))
