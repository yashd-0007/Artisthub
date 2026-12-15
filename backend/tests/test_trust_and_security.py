import uuid
import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app


@pytest.mark.asyncio
async def test_trust_safety_verification_disputes_reviews_and_security_headers():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Security headers check
        hc = await client.get("/health")
        assert hc.headers.get("x-content-type-options") == "nosniff"
        assert hc.headers.get("x-frame-options") == "DENY"

        # Register artist & producer
        a_email = f"trust_art_{uuid.uuid4().hex[:8]}@artisthub-test.in"
        p_email = f"trust_prod_{uuid.uuid4().hex[:8]}@artisthub-test.in"
        ra = await client.post("/api/v1/auth/register", json={"name": "Trust Artist", "email": a_email, "password": "Password123!", "role": "artist", "city": "Pune"})
        rp = await client.post("/api/v1/auth/register", json={"name": "Trust Producer", "email": p_email, "password": "Password123!", "role": "producer", "city": "Mumbai"})
        ha = {"Authorization": f"Bearer {ra.json()['access_token']}"}
        hp = {"Authorization": f"Bearer {rp.json()['access_token']}"}
        artist_id = ra.json()["user"]["id"]

        # 1. Submitting identity verification does NOT auto-award badge
        sub = await client.post("/api/v1/trust/verification/submit", headers=ha, json={
            "verification_type": "identity", "document_type": "Aadhaar", "document_last4": "4321"
        })
        assert sub.status_code == 201
        assert sub.json()["status"] == "pending_review"
        st = await client.get(f"/api/v1/trust/verification/status/{artist_id}")
        assert st.json()["identity_verified"] is False

        # 2. Non-admin cannot access admin trust overview
        adm_deny = await client.get("/api/v1/trust/admin/overview", headers=ha)
        assert adm_deny.status_code == 403

        # 3. Payment dispute creation
        disp = await client.post("/api/v1/trust/disputes", headers=ha, json={
            "production_name": "Pune Diaries", "reason": "Balance overdue beyond 15 days", "amount_inr": 25000
        })
        assert disp.status_code == 201
        assert disp.json()["status"] == "Open"

        # 4. Self-review blocked & review without collaboration blocked
        self_rev = await client.post("/api/v1/trust/reviews/collaborations", headers=ha, json={
            "target_user_id": artist_id, "production_id": "fake_prod", "ratings": {"professionalism": 5}, "comment": "Self review attempt"
        })
        assert self_rev.status_code == 400
        no_collab = await client.post("/api/v1/trust/reviews/collaborations", headers=hp, json={
            "target_user_id": artist_id, "production_id": "nonexistent_prod", "ratings": {"professionalism": 5}, "comment": "Great actor to work with!"
        })
        assert no_collab.status_code == 403
