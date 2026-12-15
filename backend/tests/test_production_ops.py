import uuid
import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app


@pytest.mark.asyncio
async def test_complete_producer_production_ops_workflow():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        p1_email = f"prod_ops_{uuid.uuid4().hex[:8]}@artisthub-test.in"
        p2_email = f"prod_ops2_{uuid.uuid4().hex[:8]}@artisthub-test.in"

        # Register Producer 1 & Producer 2
        r1 = await client.post("/api/v1/auth/register", json={
            "name": "Producer One", "email": p1_email, "password": "Password123!", "role": "producer", "city": "Pune"
        })
        assert r1.status_code == 201
        h1 = {"Authorization": f"Bearer {r1.json()['access_token']}"}

        r2 = await client.post("/api/v1/auth/register", json={
            "name": "Producer Two", "email": p2_email, "password": "Password123!", "role": "producer", "city": "Mumbai"
        })
        assert r2.status_code == 201
        h2 = {"Authorization": f"Bearer {r2.json()['access_token']}"}

        # 1. Create Production
        pr = await client.post("/api/v1/production-ops/productions", headers=h1, json={
            "title": "Sahyadri Chronicles",
            "production_type": "Film",
            "director_name": "Vikramaditya",
            "estimated_budget": 1000000,
            "location": "Pune",
            "status": "Shooting",
        })
        assert pr.status_code == 201
        prod_id = pr.json()["id"]

        # 2. Add Cast Member (Rahul Patil, Agreed Fee ₹1,50,000)
        ca = await client.post("/api/v1/production-ops/cast", headers=h1, json={
            "production_id": prod_id,
            "artist_name": "Rahul Patil",
            "role_name": "Lead Actor",
            "category": "Actor",
            "agreed_fee": 150000,
            "payment_due_date": "2027-01-15",
        })
        assert ca.status_code == 201
        cast_id = ca.json()["id"]
        assert ca.json()["remaining_balance"] == 150000

        # 3. Record Advance (₹30,000) + Second Payment (₹40,000) -> Remaining = ₹80,000
        p_adv = await client.post(f"/api/v1/production-ops/cast/{cast_id}/payments", headers=h1, json={
            "amount": 30000, "payment_date": "2026-12-01", "payment_method": "UPI", "reference_id": f"ADV-{uuid.uuid4().hex[:6]}"
        })
        assert p_adv.status_code == 200
        assert p_adv.json()["total_paid"] == 30000
        assert p_adv.json()["remaining_balance"] == 120000

        p_sec = await client.post(f"/api/v1/production-ops/cast/{cast_id}/payments", headers=h1, json={
            "amount": 40000, "payment_date": "2026-12-10", "payment_method": "Bank Transfer", "reference_id": f"SEC-{uuid.uuid4().hex[:6]}"
        })
        assert p_sec.status_code == 200
        assert p_sec.json()["total_paid"] == 70000
        assert p_sec.json()["remaining_balance"] == 80000
        assert p_sec.json()["payment_status"] == "Partially Paid"
        assert len(p_sec.json()["payment_history"]) == 2

        # 4. Shooting Schedule + Conflict Detection
        sc1 = await client.post("/api/v1/production-ops/schedules", headers=h1, json={
            "production_id": prod_id, "artist_name": "Rahul Patil", "shoot_date": "2027-01-20", "location": "Film City"
        })
        assert sc1.status_code == 201
        sc_conflict = await client.post("/api/v1/production-ops/schedules", headers=h1, json={
            "production_id": prod_id, "artist_name": "Rahul Patil", "shoot_date": "2027-01-20", "location": "Studio B"
        })
        assert sc_conflict.status_code == 409

        # 5. Venue Booking + Double Booking Prevention
        vn1 = await client.post("/api/v1/production-ops/venues", headers=h1, json={
            "production_id": prod_id, "name": "Wada Heritage Set", "booking_start_date": "2027-01-20",
            "booking_end_date": "2027-01-22", "booking_status": "Confirmed", "total_cost": 60000, "advance_paid": 20000
        })
        assert vn1.status_code == 201
        assert vn1.json()["remaining_payment"] == 40000
        vn_overlap = await client.post("/api/v1/production-ops/venues", headers=h1, json={
            "production_id": prod_id, "name": "Wada Heritage Set", "booking_start_date": "2027-01-21",
            "booking_end_date": "2027-01-23", "booking_status": "Confirmed", "total_cost": 30000, "advance_paid": 0
        })
        assert vn_overlap.status_code == 409

        # 6. Crew, Expenses, Tasks, Documents & Overview
        await client.post("/api/v1/production-ops/crew", headers=h1, json={
            "production_id": prod_id, "name": "Suresh DOP", "role": "Cinematographer", "agreed_fee": 100000, "amount_paid": 25000
        })
        await client.post("/api/v1/production-ops/expenses", headers=h1, json={
            "production_id": prod_id, "category": "Food and catering", "description": "Day 1 Catering", "amount": 15000, "payment_date": "2026-12-15"
        })
        ov = await client.get(f"/api/v1/production-ops/overview?production_id={prod_id}", headers=h1)
        assert ov.status_code == 200
        summary = ov.json()["summary"]
        assert summary["total_cast_members"] == 1
        assert summary["total_crew_members"] == 1
        assert summary["total_production_expenses"] == 130000  # 70k cast + 20k venue + 25k crew + 15k catering

        # 7. Cross-producer isolation: Producer 2 cannot see Producer 1's cast/production
        ov2 = await client.get("/api/v1/production-ops/overview", headers=h2)
        assert ov2.status_code == 200
        assert ov2.json()["summary"]["total_cast_members"] == 0
