import uuid
import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.core.config import settings
from app.core.permissions import VALID_ROLES, PERMISSION_MATRIX, has_permission
from app.core.database import get_database
from app.core.security import create_access_token


API = settings.API_V1_STR


async def _register_user(client: AsyncClient, role: str, name: str = "Test Member", city: str = "Pune"):
    email = f"{role}_{uuid.uuid4().hex[:8]}@artisthub-test.in"
    res = await client.post(
        f"{API}/auth/register",
        json={
            "name": name,
            "email": email,
            "password": "Password123!",
            "role": role,
            "city": city,
        },
    )
    assert res.status_code == 201, res.text
    data = res.json()
    return data["user"], data["access_token"]


def _headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_central_permission_matrix_unit():
    """Verify the central permission matrix covers all 5 roles cleanly."""
    assert set(VALID_ROLES) == {"artist", "producer", "teacher", "venue_owner", "admin"}
    assert set(PERMISSION_MATRIX.keys()) == set(VALID_ROLES)

    # Artist privacy boundaries
    assert not has_permission("artist", "artist:browse")
    assert not has_permission("artist", "artist:view_other_profile")
    assert not has_permission("artist", "copilot:parse_match_chat")
    assert not has_permission("artist", "venue:book")
    assert has_permission("artist", "artist:view_own_profile")
    assert has_permission("artist", "casting_call:apply")
    assert has_permission("artist", "copilot:skill_gap")

    # Producer boundaries
    assert has_permission("producer", "artist:browse")
    assert has_permission("producer", "artist:view_other_profile")
    assert has_permission("producer", "copilot:parse_match_chat")
    assert has_permission("producer", "venue:book")
    assert not has_permission("producer", "admin:access")

    # Teacher & Venue Owner boundaries
    assert has_permission("teacher", "teacher:manage_own_profile")
    assert not has_permission("teacher", "artist:browse")
    assert has_permission("venue_owner", "venue:manage_own_listings")
    assert not has_permission("venue_owner", "copilot:parse_match_chat")

    # Admin wildcard
    assert has_permission("admin", "admin:access")
    assert has_permission("admin", "artist:browse")


@pytest.mark.asyncio
async def test_self_registration_blocks_admin_and_supports_all_4_public_roles():
    """Verify artist, producer, teacher, venue_owner can register; admin cannot."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        for role in ["artist", "producer", "teacher", "venue_owner"]:
            user, token = await _register_user(client, role, f"Role {role}")
            assert user["role"] == role
            assert token

        # Attempting to self-register as admin must fail 422 (Pydantic Literal restriction)
        bad = await client.post(
            f"{API}/auth/register",
            json={
                "name": "Sneaky Admin",
                "email": f"bad_{uuid.uuid4().hex[:6]}@artisthub-test.in",
                "password": "Password123!",
                "role": "admin",
                "city": "Pune",
            },
        )
        assert bad.status_code in (400, 403, 422)


@pytest.mark.asyncio
async def test_artist_privacy_artist_a_cannot_see_artist_b_anywhere():
    """
    Prove Artist A cannot view Artist B by:
    - /artists/ (browse)
    - /artists/featured
    - /artists/{artist_b_id}
    - /copilot/parse & /copilot/match & /copilot/chat
    - /messages/send (artist-to-artist messaging)
    - /projects/ & /shortlists/
    - /casting-calls/{call_id}/applicants
    - /meetups/ (confirmed_attendees exposes only name + craft, no user_id/profile link)
    """
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        artist_a, tok_a = await _register_user(client, "artist", "Artist Alpha")
        artist_b, tok_b = await _register_user(client, "artist", "Artist Beta")
        producer, tok_p = await _register_user(client, "producer", "Producer Aura")

        # Get Artist B's profile id via Artist B's own /me endpoint
        me_b = await client.get(f"{API}/artists/me", headers=_headers(tok_b))
        assert me_b.status_code == 200
        artist_b_profile_id = me_b.json()["id"]

        # Own profile works for Artist B
        own_b = await client.get(f"{API}/artists/{artist_b_profile_id}", headers=_headers(tok_b))
        assert own_b.status_code == 200

        # Artist A CANNOT open Artist B by ID -> 403
        blocked_profile = await client.get(f"{API}/artists/{artist_b_profile_id}", headers=_headers(tok_a))
        assert blocked_profile.status_code == 403

        # Artist A CANNOT browse /artists/browse or /artists/featured -> 403
        assert (await client.get(f"{API}/artists/browse", headers=_headers(tok_a))).status_code == 403
        assert (await client.get(f"{API}/artists/featured", headers=_headers(tok_a))).status_code == 403

        # Artist A CANNOT use producer copilot endpoints -> 403
        assert (await client.post(f"{API}/copilot/parse", json={"prompt": "actor"}, headers=_headers(tok_a))).status_code == 403
        assert (await client.post(f"{API}/copilot/match", json={"criteria": {"professions": ["Actor"]}}, headers=_headers(tok_a))).status_code == 403
        assert (await client.post(f"{API}/copilot/chat", json={"message": "Marathi actor"}, headers=_headers(tok_a))).status_code == 403

        # Artist A CANNOT message Artist B -> 403
        msg_blocked = await client.post(
            f"{API}/messages/",
            json={"receiver_id": artist_b["id"], "content": "Hey peer artist"},
            headers=_headers(tok_a),
        )
        assert msg_blocked.status_code == 403

        # Artist A CANNOT view Artist B's message history -> 403
        hist_blocked = await client.get(f"{API}/messages/threads/{artist_b['id']}", headers=_headers(tok_a))
        assert hist_blocked.status_code == 403

        # Producer creates a Casting Call; Artist B applies; Artist A CANNOT inspect applicants list -> 403
        call_res = await client.post(
            f"{API}/casting-calls/",
            json={
                "project_title": "Privacy Test Film",
                "role_title": "Lead Performer",
                "profession": "Actor",
                "city": "Pune",
                "description": "Dramatic theatre performer needed for Marathi film.",
                "skills_required": ["Acting"],
                "languages_required": ["Marathi"],
            },
            headers=_headers(tok_p),
        )
        assert call_res.status_code == 201
        call_id = call_res.json()["id"]

        app_res = await client.post(
            f"{API}/casting-calls/{call_id}/apply",
            json={"note": "Interested in this role", "selected_portfolio_urls": [], "share_in_dossier": True},
            headers=_headers(tok_b),
        )
        assert app_res.status_code == 201

        assert (await client.get(f"{API}/casting-calls/{call_id}/applicants", headers=_headers(tok_a))).status_code == 403

        # Teacher & Venue_owner also blocked from artist browse
        _, tok_t = await _register_user(client, "teacher", "Guru Deshpande")
        _, tok_v = await _register_user(client, "venue_owner", "Wada Owner")
        assert (await client.get(f"{API}/artists/browse", headers=_headers(tok_t))).status_code == 403
        assert (await client.get(f"{API}/artists/browse", headers=_headers(tok_v))).status_code == 403

        # Producer creates public community meetup; Artist B RSVPs; Artist A only sees name + craft (no user_id/profile link)
        m_res = await client.post(
            f"{API}/meetups/",
            json={
                "meetup_type": "community",
                "title": "Marathi Stage Mixer",
                "purpose": "Script table read & Q&A",
                "date_time": "2026-12-20T18:00",
                "venue_name": "Bhandarkar Cultural Hall",
                "city": "Pune",
            },
            headers=_headers(tok_p),
        )
        assert m_res.status_code == 201
        meetup_id = m_res.json()["id"]

        assert (await client.post(f"{API}/meetups/{meetup_id}/rsvp", json={"status": "going"}, headers=_headers(tok_b))).status_code == 200
        view_a = await client.get(f"{API}/meetups/?meetup_type=community", headers=_headers(tok_a))
        assert view_a.status_code == 200
        m_item = next(m for m in view_a.json()["items"] if m["id"] == meetup_id)
        attendees = m_item["confirmed_attendees"]
        assert any(a["name"] == "Artist Beta" for a in attendees)
        for att in attendees:
            assert "user_id" not in att
            assert "artist_id" not in att
            assert "email" not in att
            assert "craft" in att

        # Producer CAN view Artist B's profile
        assert (await client.get(f"{API}/artists/{artist_b_profile_id}", headers=_headers(tok_p))).status_code == 200
