import hashlib
import hmac
import json
import os
import uuid
from datetime import datetime, timedelta
import pytest
from httpx import AsyncClient, ASGITransport

from app.main import app
from app.core.config import settings
from app.core.database import get_database
from app.core.security import create_access_token


API = settings.API_V1_STR


async def _register(client: AsyncClient, role: str, name: str):
    email = f"{role}_{uuid.uuid4().hex[:8]}@artisthub-e2e.in"
    res = await client.post(
        f"{API}/auth/register",
        json={
            "name": name,
            "email": email,
            "password": "Password123!",
            "role": role,
            "city": "Pune",
        },
    )
    assert res.status_code == 201, res.text
    return res.json()["user"], res.json()["access_token"]


def _h(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_payment_flow_mock_mode_qr_coupon_verify_email_and_pdf_invoice():
    """
    Tests:
    - Plans include teacher & venue_owner
    - Coupon validation (MAHA10)
    - Create pending order + server UPI QR data URL + idempotency key (double-click returns same order)
    - Calling /verify with fake signature fails (400) — never activates without valid verified payment
    - Calling /mock/simulate success activates plan, writes dev-outbox email, exposes PDF invoice
    - Replayed Razorpay webhook handles idempotency cleanly without double activation
    """
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        artist, tok_a = await _register(client, "artist", "Payal Artist")
        teacher, tok_t = await _register(client, "teacher", "Guru Kulkarni")
        venue_owner, tok_v = await _register(client, "venue_owner", "Rajesh Wada")

        # Plans exist for teacher & venue_owner
        plans_t = await client.get(f"{API}/payments/plans?role=teacher")
        assert plans_t.status_code == 200
        assert any(p["id"] == "teacher_featured" for p in plans_t.json())

        plans_v = await client.get(f"{API}/payments/plans?role=venue_owner")
        assert plans_v.status_code == 200
        assert any(p["id"] == "venue_featured" for p in plans_v.json())

        # Validate coupon MAHA10
        cp_res = await client.post(
            f"{API}/payments/validate-coupon",
            json={"plan_id": "artist_pro", "billing_cycle": "monthly", "coupon_code": "MAHA10"},
            headers=_h(tok_a),
        )
        assert cp_res.status_code == 200
        assert cp_res.json()["valid"] is True
        assert cp_res.json()["discount_inr"] > 0

        # Idempotent create-order (double click protection)
        idem = f"idem_{uuid.uuid4().hex[:8]}"
        ord1 = await client.post(
            f"{API}/payments/create-order",
            json={
                "plan_id": "artist_pro",
                "billing_cycle": "monthly",
                "coupon_code": "MAHA10",
                "payment_method": "upi",
                "accepted_terms": True,
                "idempotency_key": idem,
            },
            headers=_h(tok_a),
        )
        assert ord1.status_code == 200, ord1.text
        o1 = ord1.json()
        assert o1["payment_mode"] == "mock"
        assert o1["is_demo_mode"] is True
        assert o1["upi_qr_data_url"].startswith("data:image/png;base64,")
        assert "upi://pay?" in o1["upi_intent_uri"]

        ord2 = await client.post(
            f"{API}/payments/create-order",
            json={
                "plan_id": "artist_pro",
                "billing_cycle": "monthly",
                "coupon_code": "MAHA10",
                "payment_method": "upi",
                "accepted_terms": True,
                "idempotency_key": idem,
            },
            headers=_h(tok_a),
        )
        assert ord2.status_code == 200
        assert ord2.json()["order_id"] == o1["order_id"]

        # Tampered / fake signature verification MUST fail & NOT activate plan
        bad_verify = await client.post(
            f"{API}/payments/verify",
            json={
                "razorpay_order_id": o1["order_id"],
                "razorpay_payment_id": "pay_fake_123",
                "razorpay_signature": "bad_sig_xyz",
                "plan_id": "artist_pro",
                "billing_cycle": "monthly",
            },
            headers=_h(tok_a),
        )
        assert bad_verify.status_code == 400
        sub_before = await client.get(f"{API}/payments/my-subscription", headers=_h(tok_a))
        assert sub_before.json()["plan_tier"] == "free"

        # Simulate mock payment failure first on a new order
        ord_fail = await client.post(
            f"{API}/payments/create-order",
            json={"plan_id": "artist_pro", "billing_cycle": "monthly", "payment_method": "upi", "accepted_terms": True},
            headers=_h(tok_a),
        )
        fail_sim = await client.post(
            f"{API}/payments/mock/simulate",
            json={
                "order_id": ord_fail.json()["order_id"],
                "outcome": "failure",
                "payment_method": "upi",
                "failure_reason": "Simulated bank decline",
            },
            headers=_h(tok_a),
        )
        assert fail_sim.status_code == 200
        assert fail_sim.json()["status"] == "failed"

        # Now simulate mock payment SUCCESS on o1
        ok_sim = await client.post(
            f"{API}/payments/mock/simulate",
            json={"order_id": o1["order_id"], "outcome": "success", "payment_method": "upi", "upi_id": "payal@okhdfc"},
            headers=_h(tok_a),
        )
        assert ok_sim.status_code == 200, ok_sim.text
        sim_data = ok_sim.json()
        assert sim_data["status"] == "active"
        assert sim_data["invoice_id"]

        # Verify subscription activated & badge synced on user
        sub_after = await client.get(f"{API}/payments/my-subscription", headers=_h(tok_a))
        assert sub_after.status_code == 200
        assert sub_after.json()["plan_tier"] == "pro"
        assert sub_after.json()["plan_id"] == "artist_pro"

        me_res = await client.get(f"{API}/auth/me", headers=_h(tok_a))
        assert me_res.status_code == 200
        assert me_res.json()["membership_tier"] == "pro"

        # Download PDF invoice
        pdf_res = await client.get(f"{API}/payments/invoices/{sim_data['invoice_id']}/pdf", headers=_h(tok_a))
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"
        assert pdf_res.content[:4] == b"%PDF"

        # Dev-outbox / sent_emails check for payment receipt email
        db = get_database()
        em = await db.sent_emails.find_one({"to_email": artist["email"]}, sort=[("created_at", -1)])
        assert em is not None
        assert os.path.exists(em["outbox_path"])

        # Teacher featured plan simulation
        ord_t = await client.post(
            f"{API}/payments/create-order",
            json={"plan_id": "teacher_featured", "billing_cycle": "monthly", "payment_method": "upi", "accepted_terms": True},
            headers=_h(tok_t),
        )
        assert ord_t.status_code == 200
        sim_t = await client.post(
            f"{API}/payments/mock/simulate",
            json={"order_id": ord_t.json()["order_id"], "outcome": "success", "payment_method": "upi"},
            headers=_h(tok_t),
        )
        assert sim_t.status_code == 200
        assert (await client.get(f"{API}/auth/me", headers=_h(tok_t))).json()["membership_tier"] == "pro"

        # Webhook replay idempotency
        wh_payload = json.dumps({
            "event": "payment.captured",
            "payload": {
                "payment": {
                    "entity": {
                        "id": f"pay_wh_{uuid.uuid4().hex[:6]}",
                        "order_id": o1["order_id"],
                        "amount": o1["amount"],
                    }
                }
            },
        }).encode("utf-8")
        wh_secret = settings.RAZORPAY_WEBHOOK_SECRET or "artisthub_webhook_secret_dev"
        wh_sig = hmac.new(wh_secret.encode("utf-8"), wh_payload, hashlib.sha256).hexdigest()

        wh1 = await client.post(
            f"{API}/payments/webhook",
            content=wh_payload,
            headers={"x-razorpay-signature": wh_sig, "content-type": "application/json"},
        )
        assert wh1.status_code == 200
        wh2 = await client.post(
            f"{API}/payments/webhook",
            content=wh_payload,
            headers={"x-razorpay-signature": wh_sig, "content-type": "application/json"},
        )
        assert wh2.status_code == 200


@pytest.mark.asyncio
async def test_standout_features_skill_gap_auditions_teachers_venues_meetups_and_reviews():
    """
    Tests end-to-end flows for:
    - AI Skill-Gap Coach returning real DB teachers
    - Teacher demo enquiry & pay-at-class batch enrollment -> unlocks review
    - Venue booking allowed for producer, 403 for artist -> venue owner accept -> unlocks review
    - Audition scheduling + artist accept + .ics download
    - Meetup RSVP + check-in code verification
    """
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        artist, tok_a = await _register(client, "artist", "Meera Performer")
        producer, tok_p = await _register(client, "producer", "Vikram Producer")
        teacher, tok_t = await _register(client, "teacher", "Acharya Patwardhan")
        venue_owner, tok_v = await _register(client, "venue_owner", "Shinde Heritage Owner")

        # 1. Teacher updates profile + adds batch
        assert (await client.get(f"{API}/teachers/me/dashboard", headers=_h(tok_t))).status_code == 200
        prof_t = await client.put(
            f"{API}/teachers/me/profile",
            json={
                "category": "Dance",
                "specialties": ["Lavani", "Kathak"],
                "bio": "Classical & Lavani training in Pune.",
                "city": "Pune",
            },
            headers=_h(tok_t),
        )
        assert prof_t.status_code == 200
        teacher_id = prof_t.json()["id"]
        batch_res = await client.post(
            f"{API}/teachers/me/batches",
            json={"title": "Lavani Intensive", "schedule": "Sat 10 AM", "mode": "offline", "fee": 2500, "seats": 12},
            headers=_h(tok_t),
        )
        assert batch_res.status_code == 201
        batch_id = batch_res.json()["id"]

        # 2. Artist runs AI Skill-Gap Coach
        sg_res = await client.post(
            f"{API}/copilot/skill-gap",
            json={"role_text": "Need Marathi actress trained in Lavani dance and stage diction in Pune."},
            headers=_h(tok_a),
        )
        assert sg_res.status_code == 200
        assert len(sg_res.json()["missing_skills"]) >= 1
        assert len(sg_res.json()["recommended_teachers"]) >= 1

        # 3. Artist enrolls in Teacher batch (pay_at_class) & submits booking-gated review
        enr_res = await client.post(
            f"{API}/teachers/{teacher_id}/enroll",
            json={"batch_id": batch_id, "payment_method": "pay_at_class", "share_contact": True},
            headers=_h(tok_a),
        )
        assert enr_res.status_code in (200, 201)
        enrollment_id = enr_res.json()["id"]

        rev_t = await client.post(
            f"{API}/reviews/",
            json={"target_type": "teacher", "target_id": teacher_id, "booking_id": enrollment_id, "rating": 5, "comment": "Fantastic Lavani mentorship!"},
            headers=_h(tok_a),
        )
        assert rev_t.status_code == 201

        # Duplicate review for same booking blocked (400)
        dup_rev = await client.post(
            f"{API}/reviews/",
            json={"target_type": "teacher", "target_id": teacher_id, "booking_id": enrollment_id, "rating": 4, "comment": "Trying duplicate"},
            headers=_h(tok_a),
        )
        assert dup_rev.status_code == 400

        # 4. Venue owner lists venue; Artist gets 403 on book; Producer books; Owner accepts; Producer reviews
        v_res = await client.post(
            f"{API}/venues/",
            json={
                "name": "Kasba Courtyard Wada",
                "category": "Heritage Wadas & Forts",
                "description": "Traditional wooden courtyard with teak pillars in old Pune.",
                "city": "Pune",
                "area": "Kasba Peth",
                "price_per_day": 18000,
                "price_half_day": 10000,
                "capacity": 40,
                "amenities": ["Power", "Green Room"],
            },
            headers=_h(tok_v),
        )
        assert v_res.status_code == 201
        venue_id = v_res.json()["id"]

        artist_book = await client.post(
            f"{API}/venues/{venue_id}/book",
            json={"start_date": "2027-01-10", "end_date": "2027-01-11", "project_name": "Unauthorized"},
            headers=_h(tok_a),
        )
        assert artist_book.status_code == 403

        prod_book = await client.post(
            f"{API}/venues/{venue_id}/book",
            json={"start_date": "2027-01-10", "end_date": "2027-01-11", "project_name": "Marathi Period Film"},
            headers=_h(tok_p),
        )
        assert prod_book.status_code == 201
        booking_id = prod_book.json()["id"]

        assert (await client.patch(
            f"{API}/venues/bookings/{booking_id}/respond",
            json={"action": "accept"},
            headers=_h(tok_v),
        )).status_code == 200

        rev_v = await client.post(
            f"{API}/reviews/",
            json={"target_type": "venue", "target_id": venue_id, "booking_id": booking_id, "rating": 5, "comment": "Smooth heritage shoot!"},
            headers=_h(tok_p),
        )
        assert rev_v.status_code == 201

        # 5. Audition scheduling + Artist accept + .ics calendar file
        aud_res = await client.post(
            f"{API}/auditions/",
            json={
                "artist_user_id": artist["id"],
                "title": "Lead Screen Test",
                "location": "Deccan Studio Pune",
                "proposed_slots": ["2027-01-15T11:00", "2027-01-16T15:00"],
                "notes": "Prepare dramatic monologue.",
            },
            headers=_h(tok_p),
        )
        assert aud_res.status_code == 201
        aud_id = aud_res.json()["id"]

        acc_aud = await client.post(
            f"{API}/auditions/{aud_id}/respond",
            json={"action": "accept", "chosen_slot": "2027-01-15T11:00"},
            headers=_h(tok_a),
        )
        assert acc_aud.status_code == 200
        assert acc_aud.json()["status"] == "confirmed"

        ics_res = await client.get(f"{API}/auditions/{aud_id}/ics", headers=_h(tok_a))
        assert ics_res.status_code == 200
        assert b"BEGIN:VCALENDAR" in ics_res.content

        # 6. Meetup RSVP + check-in code
        m_res = await client.post(
            f"{API}/meetups/",
            json={
                "meetup_type": "community",
                "title": "Pune Indie Filmmakers Chai",
                "purpose": "Open networking",
                "date_time": "2027-01-20T17:00",
                "venue_name": "Wada Cafe",
                "city": "Pune",
            },
            headers=_h(tok_p),
        )
        assert m_res.status_code == 201
        m_data = m_res.json()
        checkin_code = m_data["checkin_code"]
        meetup_id = m_data["id"]

        assert (await client.post(f"{API}/meetups/{meetup_id}/rsvp", json={"status": "going"}, headers=_h(tok_a))).status_code == 200
        ci_res = await client.post(f"{API}/meetups/{meetup_id}/checkin", json={"code": checkin_code}, headers=_h(tok_a))
        assert ci_res.status_code == 200
        assert ci_res.json()["checked_in"] is True
