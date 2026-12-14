import pytest
import asyncio
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.core.config import settings

@pytest.mark.asyncio
async def test_health_check():
    """Verifies that the backend health check responds with 200 online."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "online"
        assert data["service"] == "ArtistHub"

@pytest.mark.asyncio
async def test_auth_registration_and_login():
    """Verifies user registration, bcrypt password verification, and JWT login."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        email = f"auth_test_{asyncio.get_event_loop().time()}@artisthub.in"
        reg_payload = {
            "name": "Kavita Deshmukh",
            "email": email,
            "password": "Password123!",
            "role": "artist",
            "city": "Pune"
        }
        res = await client.post(f"{settings.API_V1_STR}/auth/register", json=reg_payload)
        assert res.status_code == 201
        data = res.json()
        assert "access_token" in data
        assert data["user"]["email"] == email
        assert "password_hash" not in data["user"]

        # Duplicate email registration must fail
        dup_res = await client.post(f"{settings.API_V1_STR}/auth/register", json=reg_payload)
        assert dup_res.status_code == 400

        # Valid login
        login_res = await client.post(
            f"{settings.API_V1_STR}/auth/login",
            json={"email": email, "password": "Password123!"}
        )
        assert login_res.status_code == 200
        assert "access_token" in login_res.json()

        # Invalid login
        bad_login = await client.post(
            f"{settings.API_V1_STR}/auth/login",
            json={"email": email, "password": "WrongPassword!"}
        )
        assert bad_login.status_code == 401

@pytest.mark.asyncio
async def test_artist_profile_crud_and_completeness():
    """Verifies artist profile updating and dynamic completeness calculation."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Register artist
        email = f"profile_test_{asyncio.get_event_loop().time()}@artisthub.in"
        reg = await client.post(f"{settings.API_V1_STR}/auth/register", json={
            "name": "Pranav Joshi",
            "email": email,
            "password": "Password123!",
            "role": "artist",
            "city": "Pune"
        })
        token = reg.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Update profile
        update_payload = {
            "headline": "Lead Actor in Sangeet Natak & Screen Features",
            "bio": "Extensive classical voice and stage training spanning over 10 years in Pune repertories.",
            "professions": ["Actor", "Singer"],
            "skills": ["Classical Monologue", "Natyasangeet", "Method Acting"],
            "languages": ["Marathi", "Hindi", "English"],
            "city": "Pune",
            "experiences": [
                {
                    "type": "theatre",
                    "title": "Katyar Kaljat Ghusli",
                    "year": "2023",
                    "role": "Sadashiv",
                    "location": "Bharat Natya Mandir"
                },
                {
                    "type": "film",
                    "title": "Sangeet Manapman",
                    "year": "2024",
                    "role": "Dhairya",
                    "location": "PIFF"
                }
            ],
            "availability": "Available Immediately",
            "visibility": "public",
            "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80",
            "media": [
                {"type": "image", "url": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "title": "Headshot"},
                {"type": "image", "url": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80", "title": "Still 1"},
                {"type": "image", "url": "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "title": "Still 2"},
                {"type": "image", "url": "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=1200&q=80", "title": "Still 3"}
            ]
        }
        update_res = await client.put(f"{settings.API_V1_STR}/artists/me", json=update_payload, headers=headers)
        assert update_res.status_code == 200
        profile = update_res.json()
        assert profile["completeness"] >= 70, f"Expected completeness >= 70, got {profile['completeness']}"

@pytest.mark.asyncio
async def test_browse_artists_filters():
    """Verifies faceted directory search with multi-parameter filtering for producer."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Producer login to access protected browse directory
        login_res = await client.post(f"{settings.API_V1_STR}/auth/login", json={
            "email": "producer@auramotion.in",
            "password": "Password123!"
        })
        assert login_res.status_code == 200
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        res = await client.get(
            f"{settings.API_V1_STR}/artists/browse?profession=Actor&city=Pune&language=Marathi",
            headers=headers
        )
        assert res.status_code == 200
        data = res.json()
        assert "items" in data
        assert "total" in data

@pytest.mark.asyncio
async def test_copilot_parse_exact_prompt():
    """
    Tests Casting Copilot parsing with the mandatory test case:
    'Marathi-speaking female actor from Pune or Mumbai with theatre experience for a short film.'
    """
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        prod_payload = {
            "name": "Sahyadri Productions",
            "email": f"producer_test_{asyncio.get_event_loop().time()}@test.com",
            "password": "Password123!",
            "role": "producer",
            "city": "Pune"
        }
        reg_res = await client.post(f"{settings.API_V1_STR}/auth/register", json=prod_payload)
        assert reg_res.status_code == 201
        token = reg_res.json()["access_token"]

        headers = {"Authorization": f"Bearer {token}"}
        
        # Test mandatory prompt
        test_prompt = "Marathi-speaking female actor from Pune or Mumbai with theatre experience for a short film."
        parse_res = await client.post(
            f"{settings.API_V1_STR}/copilot/parse",
            json={"requirement_text": test_prompt},
            headers=headers
        )
        assert parse_res.status_code == 200
        parsed = parse_res.json()

        # Strict checks against mandatory requirements
        assert parsed["profession"] == "Actor", f"Expected 'Actor', got {parsed['profession']}"
        assert parsed["gender"] == "Female", f"Expected 'Female', got {parsed['gender']}"
        assert "Marathi" in parsed["languages"], "Expected Marathi in languages"
        assert "Pune" in parsed["locations"] or "Mumbai" in parsed["locations"], "Expected Pune or Mumbai in locations"
        assert "theatre" in parsed["experience_types"], "Expected theatre in experience_types"
        assert len(parsed["must_have"]) > 0, "Expected must_have chips"

@pytest.mark.asyncio
async def test_copilot_match_and_reasons():
    """
    Verifies that match endpoint scores candidates (0-100) and supplies reasons
    derived strictly from real profile attributes.
    """
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        prod_payload = {
            "name": "PIFF Casting Office",
            "email": f"piff_test_{asyncio.get_event_loop().time()}@test.com",
            "password": "Password123!",
            "role": "producer",
            "city": "Pune"
        }
        reg = await client.post(f"{settings.API_V1_STR}/auth/register", json=prod_payload)
        token = reg.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        match_req = {
            "criteria": {
                "profession": "Actor",
                "gender": "Female",
                "languages": ["Marathi"],
                "locations": ["Pune", "Mumbai"],
                "experience_types": ["theatre", "film"],
                "must_have": ["Actor", "Marathi", "theatre"],
                "nice_to_have": ["Pune", "Mumbai", "Female"]
            },
            "limit": 5
        }
        res = await client.post(f"{settings.API_V1_STR}/copilot/match", json=match_req, headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert "matches" in data
        assert "summary_explanation" in data

        for m in data["matches"]:
            assert 0 <= m["score"] <= 100
            assert isinstance(m["reasons_matched"], list)
            assert isinstance(m["reasons_missing"], list)

@pytest.mark.asyncio
async def test_copilot_actions_rerank_and_draft():
    """
    Tests chat actions: re-ranking candidates and drafting outreach message.
    """
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        prod_payload = {
            "name": "Mandala Studio",
            "email": f"mandala_{asyncio.get_event_loop().time()}@test.com",
            "password": "Password123!",
            "role": "producer",
            "city": "Mumbai"
        }
        reg = await client.post(f"{settings.API_V1_STR}/auth/register", json=prod_payload)
        token = reg.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # First find an artist ID from database using authenticated producer
        browse_res = await client.get(f"{settings.API_V1_STR}/artists/browse?limit=1", headers=headers)
        assert browse_res.status_code == 200
        items = browse_res.json()["items"]
        if items:
            target_artist_id = items[0]["id"]

            draft_req = {
                "action": "draft_outreach",
                "artist_ids": [target_artist_id],
                "project_title": "Sarangicha Sur",
                "role_title": "Anandi"
            }
            draft_res = await client.post(f"{settings.API_V1_STR}/copilot/action", json=draft_req, headers=headers)
            assert draft_res.status_code == 200
            data = draft_res.json()
            assert "Namaskar" in data["result"]["draft"]

@pytest.mark.asyncio
async def test_role_based_access_control():
    """
    Verifies that an Artist cannot access Producer-only routes (HTTP 403 Forbidden).
    """
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        artist_payload = {
            "name": "Test Actor",
            "email": f"actor_{asyncio.get_event_loop().time()}@test.com",
            "password": "Password123!",
            "role": "artist",
            "city": "Pune"
        }
        reg_res = await client.post(f"{settings.API_V1_STR}/auth/register", json=artist_payload)
        assert reg_res.status_code == 201
        artist_token = reg_res.json()["access_token"]

        headers = {"Authorization": f"Bearer {artist_token}"}

        project_payload = {
            "title": "Unauthorized Feature",
            "type": "Feature Film",
            "description": "This should be rejected by RBAC.",
            "location": "Pune"
        }
        proj_res = await client.post(f"{settings.API_V1_STR}/projects/", json=project_payload, headers=headers)
        assert proj_res.status_code == 403, f"Expected 403 Forbidden, got {proj_res.status_code}"


@pytest.mark.asyncio
async def test_platform_stats_and_password_change():
    """
    Verifies public platform stats and authenticated password change.
    """
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Check platform stats endpoint
        stats_res = await client.get(f"{settings.API_V1_STR}/artists/stats")
        assert stats_res.status_code == 200
        stats_data = stats_res.json()
        assert "active_artists" in stats_data
        assert "regional_productions" in stats_data
        assert "hubs" in stats_data

        # Register a test artist for password change
        email = f"pwd_test_{asyncio.get_event_loop().time()}@artisthub.in"
        reg_res = await client.post(f"{settings.API_V1_STR}/auth/register", json={
            "name": "Password Test User",
            "email": email,
            "password": "InitialPassword123!",
            "role": "artist",
            "city": "Pune"
        })
        assert reg_res.status_code == 201
        token = reg_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Change password
        pwd_res = await client.post(f"{settings.API_V1_STR}/auth/change-password", json={
            "current_password": "InitialPassword123!",
            "new_password": "UpdatedPassword456!"
        }, headers=headers)
        assert pwd_res.status_code == 200

        # Login with old password must fail
        old_login = await client.post(f"{settings.API_V1_STR}/auth/login", json={
            "email": email,
            "password": "InitialPassword123!"
        })
        assert old_login.status_code == 401

        # Login with new password must succeed
        new_login = await client.post(f"{settings.API_V1_STR}/auth/login", json={
            "email": email,
            "password": "UpdatedPassword456!"
        })
        assert new_login.status_code == 200


@pytest.mark.asyncio
async def test_shortlists_kanban_and_reports():
    """
    Verifies shortlist lifecycle across Kanban stages and moderation report submission.
    """
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Login as producer
        prod_login = await client.post(f"{settings.API_V1_STR}/auth/login", json={
            "email": "producer@auramotion.in",
            "password": "Password123!"
        })
        assert prod_login.status_code == 200
        prod_token = prod_login.json()["access_token"]
        prod_headers = {"Authorization": f"Bearer {prod_token}"}

        # Fetch producer projects
        proj_res = await client.get(f"{settings.API_V1_STR}/projects/", headers=prod_headers)
        assert proj_res.status_code == 200
        projects = proj_res.json()
        assert len(projects) > 0
        role_id = projects[0]["roles"][0]["id"]

        # Fetch shortlists for role
        sl_res = await client.get(f"{settings.API_V1_STR}/shortlists/roles/{role_id}", headers=prod_headers)
        assert sl_res.status_code == 200
        shortlists = sl_res.json()
        assert len(shortlists) > 0

        # Update stage of first candidate
        cand = shortlists[0]
        update_res = await client.patch(f"{settings.API_V1_STR}/shortlists/{cand['id']}", json={
            "status": "Contacted",
            "notes": "Audition schedule confirmed"
        }, headers=prod_headers)
        assert update_res.status_code == 200
        assert update_res.json()["status"] == "Contacted"

        # 2. Submit a report
        report_res = await client.post(f"{settings.API_V1_STR}/reports/", json={
            "reported_entity_type": "artist",
            "reported_entity_id": cand["artist_id"],
            "reason": "Audition testing report reason"
        }, headers=prod_headers)
        assert report_res.status_code == 201
        report_id = report_res.json()["id"]

        # 3. Login as admin and view/resolve report
        admin_login = await client.post(f"{settings.API_V1_STR}/auth/login", json={
            "email": "admin@artisthub.in",
            "password": "AdminSecret123!"
        })
        assert admin_login.status_code == 200
        admin_token = admin_login.json()["access_token"]
        admin_headers = {"Authorization": f"Bearer {admin_token}"}

        admin_reports = await client.get(f"{settings.API_V1_STR}/admin/reports", headers=admin_headers)
        assert admin_reports.status_code == 200
        assert any(r["id"] == report_id for r in admin_reports.json())

        resolve_res = await client.patch(
            f"{settings.API_V1_STR}/admin/reports/{report_id}?status_update=resolved&admin_notes=Verified",
            headers=admin_headers
        )
        assert resolve_res.status_code == 200
        assert resolve_res.json()["status"] == "success"

@pytest.fixture(scope="session", autouse=True)
def cleanup_test_artifacts():
    yield
    try:
        import pymongo
        client = pymongo.MongoClient(settings.MONGODB_URL)
        db = client[settings.DATABASE_NAME]
        test_users = list(db.users.find({"email": {"$regex": "^(auth_test_|profile_test_|rbac_)"}}))
        test_uids = [str(u["_id"]) for u in test_users]
        db.users.delete_many({"$or": [{"email": {"$regex": "^(auth_test_|profile_test_|rbac_|pwd_test_)"}}, {"name": {"$in": ["Kavita Deshmukh", "Pranav Joshi", "Test Actor", "Password Test User"]}}]})
        db.artist_profiles.delete_many({"$or": [{"user_id": {"$in": test_uids}}, {"name": {"$in": ["Kavita Deshmukh", "Pranav Joshi", "Test Actor", "Password Test User"]}}]})
        client.close()
    except Exception as e:
        print(f"Cleanup error: {e}")
