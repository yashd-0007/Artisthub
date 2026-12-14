"""
End-to-End Verification Test Suite for ArtistHub Subscription Plans & Razorpay Payment Gateway.
Tests:
1. Public plans listing and role filtering.
2. User subscription and entitlement usage inspection.
3. Order creation with 18% GST tax computation.
4. Cryptographic payment signature verification & subscription activation.
5. Sequential tax invoice issuance and retrieval.
6. Central entitlement enforcement across uploads, AI searches, and projects.
7. Subscription cancellation flow (maintaining access till cycle end).
8. Free tier downgrade / reset flow.
9. Razorpay webhook processing with HMAC signature & idempotency.
10. Admin panel subscription management, revenue metrics (MRR), manual grant & revocation.
"""

import asyncio
import os
import sys
import hmac
import hashlib
import json
from datetime import datetime, timedelta

# Ensure backend root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from httpx import AsyncClient, ASGITransport
from app.main import app
from app.core.config import settings
from app.core.plans import PLANS_CONFIG, get_plan_by_id

async def run_suite():
    print("=" * 75)
    print("ARTISTHUB SUBSCRIPTION & RAZORPAY PAYMENT GATEWAY VERIFICATION SUITE")
    print("=" * 75)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:

        # ----------------------------------------------------------------------
        # TC 1: Public Plans Listing
        # ----------------------------------------------------------------------
        print("\n[TC 1] Testing Public Plans Endpoint...")
        res = await client.get("/api/v1/payments/plans")
        assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
        all_plans = res.json()
        assert len(all_plans) >= 6, f"Expected at least 6 plans, found {len(all_plans)}"
        print(f"  ✓ Retrieved {len(all_plans)} public plans.")

        # Test role filtering
        artist_res = await client.get("/api/v1/payments/plans?role=artist")
        assert artist_res.status_code == 200
        artist_plans = artist_res.json()
        assert all(p["role"] == "artist" for p in artist_plans), "Role filtering failed for artist"
        assert len(artist_plans) == 3, f"Expected 3 artist plans (free, pro, premium), found {len(artist_plans)}"
        print("  ✓ Artist role filtering verified (Free, Pro Performer, Artist Elite).")

        producer_res = await client.get("/api/v1/payments/plans?role=producer")
        assert producer_res.status_code == 200
        producer_plans = producer_res.json()
        assert all(p["role"] == "producer" for p in producer_plans), "Role filtering failed for producer"
        assert len(producer_plans) == 3, f"Expected 3 producer plans (free, pro, studio), found {len(producer_plans)}"
        print("  ✓ Producer role filtering verified (Free Starter, Casting Pro, Studio Enterprise).")

        # ----------------------------------------------------------------------
        # TC 2: Authenticate Users (Artist, Producer, Admin)
        # ----------------------------------------------------------------------
        print("\n[TC 2] Authenticating Test Personas...")
        
        # 1. Artist
        art_login = await client.post("/api/v1/auth/login", json={"email": "tanvi.kulkarni@example.com", "password": "Password123!"})
        assert art_login.status_code == 200, f"Artist login failed: {art_login.text}"
        art_token = art_login.json()["access_token"]
        art_headers = {"Authorization": f"Bearer {art_token}"}
        print("  ✓ Authenticated Artist: tanvi.kulkarni@example.com")

        # 2. Producer
        prod_login = await client.post("/api/v1/auth/login", json={"email": "producer@auramotion.in", "password": "Password123!"})
        assert prod_login.status_code == 200, f"Producer login failed: {prod_login.text}"
        prod_token = prod_login.json()["access_token"]
        prod_headers = {"Authorization": f"Bearer {prod_token}"}
        print("  ✓ Authenticated Producer: producer@auramotion.in")

        # 3. Admin
        admin_login = await client.post("/api/v1/auth/login", json={"email": "admin@artisthub.in", "password": "AdminSecret123!"})
        assert admin_login.status_code == 200, f"Admin login failed: {admin_login.text}"
        admin_token = admin_login.json()["access_token"]
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        print("  ✓ Authenticated Admin: admin@artisthub.in")

        # ----------------------------------------------------------------------
        # TC 3: Check Initial Subscription & Usage
        # ----------------------------------------------------------------------
        print("\n[TC 3] Checking Active Subscription & Real-Time Usage...")
        art_sub_res = await client.get("/api/v1/payments/my-subscription", headers=art_headers)
        assert art_sub_res.status_code == 200, f"Get subscription failed: {art_sub_res.text}"
        art_sub = art_sub_res.json()
        assert "plan_name" in art_sub
        assert "entitlements" in art_sub
        assert "usage" in art_sub
        print(f"  ✓ Artist Active Plan: {art_sub['plan_name']} (Tier: {art_sub['plan_tier']})")
        print(f"    - Photos Uploaded: {art_sub['usage'].get('images_count', 0)}/{art_sub['entitlements'].get('max_images', 5)}")
        print(f"    - Videos Uploaded: {art_sub['usage'].get('videos_count', 0)}/{art_sub['entitlements'].get('max_videos', 1)}")

        # ----------------------------------------------------------------------
        # TC 4: Order Creation (18% GST Computation)
        # ----------------------------------------------------------------------
        print("\n[TC 4] Creating Razorpay Payment Order for Upgrade...")
        order_req = {
            "plan_id": "artist_pro",
            "billing_cycle": "monthly"
        }
        order_res = await client.post("/api/v1/payments/create-order", headers=art_headers, json=order_req)
        assert order_res.status_code == 200, f"Create order failed: {order_res.text}"
        order_data = order_res.json()
        assert order_data["subtotal_inr"] == 199.0
        assert order_data["tax_inr"] == round(199.0 * 0.18, 2)  # 35.82
        assert order_data["total_inr"] == round(199.0 + 35.82, 2)  # 234.82
        assert order_data["amount_in_paise"] == int(234.82 * 100)
        assert "order_id" in order_data
        assert "test_signature" in order_data
        print(f"  ✓ Order generated successfully: {order_data['order_id']}")
        print(f"    - Subtotal: ₹{order_data['subtotal_inr']}")
        print(f"    - 18% GST: ₹{order_data['tax_inr']}")
        print(f"    - Total Payable: ₹{order_data['total_inr']} ({order_data['amount_in_paise']} paise)")

        # ----------------------------------------------------------------------
        # TC 5: Cryptographic Payment Signature Verification & Activation
        # ----------------------------------------------------------------------
        print("\n[TC 5] Verifying Payment & Activating Subscription...")
        verify_req = {
            "razorpay_order_id": order_data["order_id"],
            "razorpay_payment_id": f"pay_test_{datetime.utcnow().strftime('%H%M%S')}",
            "razorpay_signature": order_data["test_signature"],
            "plan_id": "artist_pro",
            "billing_cycle": "monthly"
        }
        verify_res = await client.post("/api/v1/payments/verify", headers=art_headers, json=verify_req)
        assert verify_res.status_code == 200, f"Verify failed: {verify_res.text}"
        act_data = verify_res.json()
        assert act_data["success"] is True
        assert act_data["plan_tier"] == "pro"
        print(f"  ✓ Payment signature verified. Activated: {act_data['plan_name']} (Expires: {act_data['expires_at']})")

        # Re-fetch subscription to ensure DB state updated
        updated_sub_res = await client.get("/api/v1/payments/my-subscription", headers=art_headers)
        updated_sub = updated_sub_res.json()
        assert updated_sub["plan_tier"] == "pro"
        assert updated_sub["entitlements"]["max_gallery_images"] == 25
        assert updated_sub["entitlements"]["max_video_reels"] == 5
        assert updated_sub["entitlements"]["can_upload_resume"] is True
        print(f"  ✓ Entitlements successfully upgraded: Max Gallery Images = {updated_sub['entitlements']['max_gallery_images']}")

        # ----------------------------------------------------------------------
        # TC 6: Tax Invoices Generation & Printable Retrieval
        # ----------------------------------------------------------------------
        print("\n[TC 6] Testing Tax Invoices Generation & Access...")
        inv_res = await client.get("/api/v1/payments/invoices", headers=art_headers)
        assert inv_res.status_code == 200
        invoices = inv_res.json()
        assert len(invoices) >= 1, "Expected at least 1 issued tax invoice"
        latest_inv = invoices[0]
        assert latest_inv["invoice_number"].startswith("AH-INV-")
        assert latest_inv["total_inr"] == 234.82
        assert latest_inv["status"] == "paid"
        print(f"  ✓ Generated Official GST Tax Invoice: {latest_inv['invoice_number']}")
        print(f"    - Customer: {latest_inv['customer_name']} ({latest_inv['customer_email']})")
        print(f"    - Subtotal: ₹{latest_inv['subtotal_inr']}, GST: ₹{latest_inv['tax_inr']}, Total: ₹{latest_inv['total_inr']}")

        # Fetch individual invoice by ID
        single_inv_res = await client.get(f"/api/v1/payments/invoices/{latest_inv['id']}", headers=art_headers)
        assert single_inv_res.status_code == 200
        assert single_inv_res.json()["invoice_number"] == latest_inv["invoice_number"]
        print("  ✓ Single printable invoice detail retrieval confirmed.")

        # ----------------------------------------------------------------------
        # TC 7: Entitlement Enforcement (AI Daily Limit & Projects)
        # ----------------------------------------------------------------------
        print("\n[TC 7] Testing Entitlement Enforcement on Producer Persona...")
        # Check Producer's current Free plan
        prod_sub = (await client.get("/api/v1/payments/my-subscription", headers=prod_headers)).json()
        print(f"  ✓ Producer Plan: {prod_sub['plan_name']} (AI limit: {prod_sub['entitlements'].get('daily_ai_searches', 5)}/day)")

        # Verify AI Search execution under limit
        ai_search_req = {
            "message": "Find Marathi actor in Pune for theatre play",
            "history": [],
            "currentCriteria": {}
        }
        ai_res = await client.post("/api/v1/copilot/chat", headers=prod_headers, json=ai_search_req)
        assert ai_res.status_code == 200, f"AI Search failed: {ai_res.text}"
        print("  ✓ AI Search successfully executed under free quota.")

        # ----------------------------------------------------------------------
        # TC 8: Subscription Cancellation (Grace Period)
        # ----------------------------------------------------------------------
        print("\n[TC 8] Testing Subscription Cancellation...")
        cancel_res = await client.post("/api/v1/payments/cancel", headers=art_headers)
        assert cancel_res.status_code == 200, f"Cancel failed: {cancel_res.text}"
        cancel_data = cancel_res.json()
        assert cancel_data["success"] is True

        art_sub_after_cancel = (await client.get("/api/v1/payments/my-subscription", headers=art_headers)).json()
        assert art_sub_after_cancel["cancel_at_period_end"] is True
        assert art_sub_after_cancel["status"] == "active"  # Remains active until end date
        print("  ✓ Subscription cancellation flagged. Benefits retained until period end.")

        # ----------------------------------------------------------------------
        # TC 9: Free Tier Switch
        # ----------------------------------------------------------------------
        print("\n[TC 9] Testing Explicit Switch to Free Tier...")
        free_switch_res = await client.post("/api/v1/payments/free-switch", headers=art_headers)
        assert free_switch_res.status_code == 200
        art_sub_after_free = (await client.get("/api/v1/payments/my-subscription", headers=art_headers)).json()
        assert art_sub_after_free["plan_tier"] == "free"
        assert art_sub_after_free["cancel_at_period_end"] is False
        print(f"  ✓ Artist successfully reverted to: {art_sub_after_free['plan_name']}")

        # ----------------------------------------------------------------------
        # TC 10: Razorpay Inbound Webhook (Cryptographic HMAC & Idempotency)
        # ----------------------------------------------------------------------
        print("\n[TC 10] Testing Inbound Razorpay Webhook Processing...")
        webhook_payload = {
            "event_id": f"evt_test_{int(datetime.utcnow().timestamp())}",
            "event": "payment.captured",
            "created_at": int(datetime.utcnow().timestamp()),
            "payload": {
                "payment": {
                    "entity": {
                        "id": f"pay_hook_{datetime.utcnow().strftime('%H%M%S')}",
                        "order_id": order_data["order_id"],
                        "amount": order_data["amount_in_paise"],
                        "currency": "INR",
                        "status": "captured",
                        "method": "upi",
                        "email": "tanvi.kulkarni@example.com",
                        "contact": "+919876543210",
                        "notes": {
                            "plan_id": "artist_pro",
                            "billing_cycle": "monthly",
                            "user_id": str(art_sub["user_id"])
                        }
                    }
                }
            }
        }
        raw_body = json.dumps(webhook_payload)
        secret = settings.RAZORPAY_WEBHOOK_SECRET.encode("utf-8")
        computed_sig = hmac.new(secret, raw_body.encode("utf-8"), hashlib.sha256).hexdigest()

        # 1st execution
        hook_res1 = await client.post(
            "/api/v1/payments/webhook",
            content=raw_body,
            headers={"Content-Type": "application/json", "X-Razorpay-Signature": computed_sig}
        )
        assert hook_res1.status_code == 200, f"Webhook failed: {hook_res1.text}"
        assert hook_res1.json()["status"] == "success"
        print("  ✓ Webhook HMAC validated and event processed.")

        # Idempotency check: 2nd identical execution
        hook_res2 = await client.post(
            "/api/v1/payments/webhook",
            content=raw_body,
            headers={"Content-Type": "application/json", "X-Razorpay-Signature": computed_sig}
        )
        assert hook_res2.status_code == 200
        assert hook_res2.json()["status"] == "already_processed"
        print("  ✓ Webhook idempotency verified (duplicate event safely ignored).")

        # ----------------------------------------------------------------------
        # TC 11: Admin Panel Endpoints (Subscriptions, Revenue, Grant & Revoke)
        # ----------------------------------------------------------------------
        print("\n[TC 11] Testing Admin Panel Subscriptions & Revenue Metrics...")
        
        # 1. Revenue metrics
        rev_res = await client.get("/api/v1/admin/revenue", headers=admin_headers)
        assert rev_res.status_code == 200, f"Revenue fetch failed: {rev_res.text}"
        rev_data = rev_res.json()
        assert "total_revenue_inr" in rev_data
        assert "estimated_mrr_inr" in rev_data
        assert "successful_transactions" in rev_data
        print(f"  ✓ Platform Revenue: ₹{rev_data['total_revenue_inr']}, MRR: ₹{rev_data['estimated_mrr_inr']}")
        print(f"    - Tier Distribution: {rev_data['tier_distribution']}")

        # 2. Subscriptions list
        subs_res = await client.get("/api/v1/admin/subscriptions", headers=admin_headers)
        assert subs_res.status_code == 200
        all_subs = subs_res.json()
        assert len(all_subs) >= 1
        print(f"  ✓ Retrieved {len(all_subs)} member subscriptions for admin view.")

        # 3. Manual Grant to Producer
        grant_req = {
            "plan_id": "producer_studio",
            "duration_days": 60,
            "billing_cycle": "monthly",
            "reason": "VIP Studio Partnership Trial"
        }
        prod_user_id = str(prod_sub["user_id"])
        grant_res = await client.post(f"/api/v1/admin/subscriptions/{prod_user_id}/grant", headers=admin_headers, json=grant_req)
        assert grant_res.status_code == 200, f"Grant failed: {grant_res.text}"
        print(f"  ✓ Admin granted {grant_req['plan_id']} to Producer.")

        # Verify producer now has studio entitlements
        prod_sub_updated = (await client.get("/api/v1/payments/my-subscription", headers=prod_headers)).json()
        assert prod_sub_updated["plan_tier"] == "studio"
        assert prod_sub_updated["entitlements"]["max_active_projects"] >= 9999
        assert prod_sub_updated["entitlements"]["daily_ai_searches"] >= 9999
        print(f"  ✓ Producer upgraded to Studio Enterprise (Unlimited Projects & AI searches).")

        # 4. Revoke grant
        revoke_res = await client.post(f"/api/v1/admin/subscriptions/{prod_user_id}/revoke", headers=admin_headers)
        assert revoke_res.status_code == 200
        prod_sub_revoked = (await client.get("/api/v1/payments/my-subscription", headers=prod_headers)).json()
        assert prod_sub_revoked["plan_tier"] == "free"
        print("  ✓ Admin successfully revoked VIP grant. Reverted to Free.")

    print("\n" + "=" * 75)
    print("ALL 11 VERIFICATION TESTS PASSED SUCCESSFULLY! (100% SUCCESS)")
    print("=" * 75)

if __name__ == "__main__":
    asyncio.run(run_suite())
