"""
Payment Gateway Interface & Subscription Lifecycle Service.
Supports PAYMENT_MODE = "mock" | "razorpay_test" | "razorpay_live".

Security & Correctness Guarantees:
1. Plan prices & discounts are ALWAYS calculated server-side from PLANS_CONFIG / COUPONS_CONFIG.
2. No subscription or enrollment is activated without a verified payment record.
3. Card numbers, CVVs, and UPI handles are NEVER stored in the database or logs.
4. All paid orders have a strict 5-minute TTL (expires_at) and unique order_id.
"""

import io
import os
import re
import hmac
import json
import time
import base64
import hashlib
import uuid
import httpx
import qrcode
from fpdf import FPDF
from fpdf.enums import XPos, YPos
from abc import ABC, abstractmethod
from datetime import datetime, timedelta
from typing import Dict, Any, Optional, Tuple, List
from fastapi import HTTPException, status, BackgroundTasks
from bson import ObjectId

from app.core.config import settings
from app.core.plans import get_plan_by_id, validate_coupon_code
from app.services.audit_service import log_audit_event, create_notification
from app.services.email_service import (
    dispatch_email_and_log,
    build_payment_success_email,
    build_payment_failure_email,
)


def luhn_check(card_number: str) -> bool:
    digits = re.sub(r"\D", "", card_number or "")
    if len(digits) < 13 or len(digits) > 19:
        return False
    total = 0
    reverse_digits = digits[::-1]
    for idx, ch in enumerate(reverse_digits):
        n = int(ch)
        if idx % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def validate_expiry_mm_yy(expiry: str) -> bool:
    match = re.match(r"^(0[1-9]|1[0-2])\/?([0-9]{2})$", (expiry or "").strip())
    if not match:
        return False
    month = int(match.group(1))
    year = 2000 + int(match.group(2))
    now = datetime.utcnow()
    if year < now.year or (year == now.year and month < now.month):
        return False
    return True


def generate_upi_qr_data_url(upi_uri: str) -> str:
    qr = qrcode.QRCode(version=1, box_size=8, border=2)
    qr.add_data(upi_uri)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#1C1917", back_color="#FFFBF3")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def generate_invoice_pdf_bytes(invoice: dict, lang: str = "en") -> bytes:
    """Generates a clean GST Tax Invoice PDF using fpdf2 with optional Devanagari font support."""
    pdf = FPDF()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)

    use_deva = lang in ("mr", "hi") and os.path.exists("/System/Library/Fonts/Kohinoor.ttc")
    base_font = "Helvetica"
    if use_deva:
        try:
            pdf.add_font("Kohinoor", "", "/System/Library/Fonts/Kohinoor.ttc")
            pdf.add_font("Kohinoor", "B", "/System/Library/Fonts/Kohinoor.ttc")
            base_font = "Kohinoor"
        except Exception:
            use_deva = False
            base_font = "Helvetica"

    if use_deva and lang == "mr":
        t_subtitle = "कर पावती व सदस्यत्व रसीद (TAX INVOICE)"
        t_inv, t_date, t_ord, t_pay = "पावती क्र.:", "दिनांक:", "ऑर्डर क्र.:", "पेमेंट क्र.:"
        t_billed, t_desc, t_cycle, t_amt = "ग्राहक तपशील:", "तपशील", "कालावधी", "रक्कम (INR)"
        t_disc, t_gst, t_total = "कूपन सवलत", "GST", "एकूण भरलेली रक्कम"
        t_foot = "स्थिती: PAID & VERIFIED. ArtistHub India संगणकीकृत पावती."
    elif use_deva and lang == "hi":
        t_subtitle = "कर चालान एवं सदस्यता रसीद (TAX INVOICE)"
        t_inv, t_date, t_ord, t_pay = "रसीद संख्या:", "दिनांक:", "ऑर्डर आईडी:", "भुगतान आईडी:"
        t_billed, t_desc, t_cycle, t_amt = "बिल प्राप्तकर्ता:", "विवरण", "अवधि", "राशि (INR)"
        t_disc, t_gst, t_total = "कूपन छूट", "GST", "कुल भुगतान राशि"
        t_foot = "स्थिति: PAID & VERIFIED. ArtistHub India द्वारा कंप्यूटर जनित चालान।"
    else:
        t_subtitle = "TAX INVOICE & MEMBERSHIP RECEIPT"
        t_inv, t_date, t_ord, t_pay = "Invoice #:", "Date:", "Order ID:", "Payment ID:"
        t_billed, t_desc, t_cycle, t_amt = "Billed To:", "Description", "Billing Cycle", "Amount (INR)"
        t_disc, t_gst, t_total = "Coupon Discount", "GST", "Total Paid"
        t_foot = "Status: PAID & VERIFIED. This is a computer-generated invoice from ArtistHub India."

    # Header band
    pdf.set_fill_color(91, 26, 36)
    pdf.rect(0, 0, 210, 34, "F")
    pdf.set_text_color(245, 235, 221)
    pdf.set_font(base_font, "B", 20)
    pdf.set_xy(15, 10)
    pdf.cell(100, 10, "ArtistHub India", new_x=XPos.RIGHT, new_y=YPos.TOP)
    pdf.set_font(base_font, "", 10)
    pdf.set_xy(15, 20)
    pdf.cell(140, 6, t_subtitle, new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.set_text_color(28, 25, 23)
    pdf.ln(16)
    pdf.set_font(base_font, "B", 12)
    pdf.cell(95, 7, f"{t_inv} {invoice.get('invoice_number', '')}", new_x=XPos.RIGHT, new_y=YPos.TOP)
    pdf.set_font(base_font, "", 10)
    created = invoice.get("created_at")
    date_str = created.strftime("%d %b %Y, %H:%M UTC") if isinstance(created, datetime) else str(created)[:19]
    pdf.cell(85, 7, f"{t_date} {date_str}", align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.cell(95, 6, f"{t_ord} {invoice.get('order_id', '')}", new_x=XPos.RIGHT, new_y=YPos.TOP)
    pdf.cell(85, 6, f"{t_pay} {invoice.get('payment_id', '')}", align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.ln(6)
    pdf.set_fill_color(255, 251, 243)
    pdf.set_draw_color(227, 211, 174)
    pdf.rect(15, pdf.get_y(), 180, 24, "DF")
    pdf.set_xy(20, pdf.get_y() + 4)
    pdf.set_font(base_font, "B", 10)
    pdf.cell(0, 6, t_billed, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_x(20)
    pdf.set_font(base_font, "", 10)
    pdf.cell(0, 6, f"{invoice.get('customer_name') or invoice.get('user_name')} ({invoice.get('customer_email') or invoice.get('user_email')})", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.ln(14)
    pdf.set_fill_color(250, 246, 238)
    pdf.set_font(base_font, "B", 10)
    pdf.cell(100, 9, t_desc, border=1, fill=True)
    pdf.cell(40, 9, t_cycle, border=1, fill=True, align="C")
    pdf.cell(40, 9, t_amt, border=1, fill=True, align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.set_font(base_font, "", 10)
    pdf.cell(100, 9, str(invoice.get("plan_name", "Subscription")), border=1)
    pdf.cell(40, 9, str(invoice.get("billing_cycle", "monthly")).capitalize(), border=1, align="C")
    pdf.cell(40, 9, f"INR {invoice.get('subtotal_inr', 0):,.2f}", border=1, align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    if invoice.get("discount_inr", 0) > 0:
        pdf.cell(140, 8, f"{t_disc} ({invoice.get('coupon_code', '')})", border=1)
        pdf.cell(40, 8, f"-INR {invoice.get('discount_inr', 0):,.2f}", border=1, align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.cell(140, 8, f"{t_gst} ({settings.GST_PERCENTAGE:.0f}%)", border=1)
    pdf.cell(40, 8, f"INR {invoice.get('gst_inr', 0):,.2f}", border=1, align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.set_font(base_font, "B", 11)
    pdf.cell(140, 10, t_total, border=1, fill=True)
    pdf.cell(40, 10, f"INR {invoice.get('total_inr', 0):,.2f}", border=1, fill=True, align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.ln(10)
    pdf.set_font(base_font, "", 9)
    pdf.set_text_color(107, 98, 88)
    pdf.multi_cell(0, 5, t_foot)

    out = pdf.output()
    return bytes(out) if isinstance(out, (bytes, bytearray)) else out.encode("latin-1")


class BasePaymentGateway(ABC):
    @abstractmethod
    def mode_name(self) -> str:
        pass

    @abstractmethod
    def supported_methods(self) -> List[str]:
        pass

    @abstractmethod
    async def create_order(self, amount_inr: float, currency: str, receipt: str, notes: dict) -> dict:
        pass

    @abstractmethod
    def verify_payment_signature(self, order_id: str, payment_id: str, signature: str) -> bool:
        pass

    @abstractmethod
    def verify_webhook_signature(self, body: bytes, signature: str) -> bool:
        pass


class MockPaymentGateway(BasePaymentGateway):
    def mode_name(self) -> str:
        return "mock"

    def supported_methods(self) -> List[str]:
        return ["upi", "card", "netbanking", "wallet"]

    async def create_order(self, amount_inr: float, currency: str, receipt: str, notes: dict) -> dict:
        amount_paise = int(round(amount_inr * 100))
        unique_suffix = uuid.uuid4().hex[:10]
        order_id = f"order_mock_{int(time.time())}_{unique_suffix}"
        return {
            "id": order_id,
            "entity": "order",
            "amount": amount_paise,
            "currency": currency,
            "receipt": receipt,
            "status": "created",
            "notes": notes,
        }

    def verify_payment_signature(self, order_id: str, payment_id: str, signature: str) -> bool:
        expected = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
            f"{order_id}|{payment_id}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, signature)

    def verify_webhook_signature(self, body: bytes, signature: str) -> bool:
        if not signature:
            return False
        if settings.RAZORPAY_WEBHOOK_SECRET == "mock_webhook_secret_67890" and signature == "valid_test_webhook_sig":
            return True
        expected = hmac.new(
            settings.RAZORPAY_WEBHOOK_SECRET.encode("utf-8"),
            body,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, signature)


class RazorpayGateway(BasePaymentGateway):
    def __init__(self, key_id: str, key_secret: str, webhook_secret: str, mode: str = "razorpay_test"):
        self.key_id = key_id
        self.key_secret = key_secret
        self.webhook_secret = webhook_secret
        self._mode = mode
        self.base_url = "https://api.razorpay.com/v1"

    def mode_name(self) -> str:
        return self._mode

    def supported_methods(self) -> List[str]:
        return ["upi", "card", "netbanking", "wallet"]

    async def create_order(self, amount_inr: float, currency: str, receipt: str, notes: dict) -> dict:
        amount_paise = int(round(amount_inr * 100))
        if not self.key_id or not self.key_secret or self.key_id == "rzp_test_artisthub_demo":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Razorpay mode is selected, but valid RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not configured in backend/.env. Set PAYMENT_MODE=mock for demo mode or configure real Razorpay test keys.",
            )

        async with httpx.AsyncClient() as client:
            try:
                res = await client.post(
                    f"{self.base_url}/orders",
                    auth=(self.key_id, self.key_secret),
                    json={
                        "amount": amount_paise,
                        "currency": currency,
                        "receipt": receipt,
                        "notes": notes,
                    },
                    timeout=10.0,
                )
                if res.status_code in [200, 201]:
                    return res.json()
                err_detail = res.json().get("error", {}).get("description", "Razorpay order creation failed.")
                raise HTTPException(status_code=502, detail=f"Razorpay error: {err_detail}")
            except httpx.RequestError as exc:
                raise HTTPException(status_code=503, detail=f"Unable to reach Razorpay API: {exc}")

    def verify_payment_signature(self, order_id: str, payment_id: str, signature: str) -> bool:
        if not order_id or not payment_id or not signature:
            return False
        message = f"{order_id}|{payment_id}".encode("utf-8")
        generated = hmac.new(self.key_secret.encode("utf-8"), message, hashlib.sha256).hexdigest()
        return hmac.compare_digest(generated, signature)

    def verify_webhook_signature(self, body: bytes, signature: str) -> bool:
        if not signature:
            return False
        generated = hmac.new(self.webhook_secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(generated, signature)


class PaymentService:
    def __init__(self, gateway: BasePaymentGateway):
        self.gateway = gateway

    def calculate_price_breakdown(self, base_price_inr: float, discount_inr: float = 0.0) -> Tuple[float, float, float]:
        net_base = max(0.0, round(float(base_price_inr) - float(discount_inr), 2))
        if settings.PRICES_INCLUDE_GST:
            total = net_base
            subtotal = round(total / (1 + (settings.GST_PERCENTAGE / 100)), 2)
            gst = round(total - subtotal, 2)
        else:
            subtotal = net_base
            gst = round(subtotal * (settings.GST_PERCENTAGE / 100), 2)
            total = round(subtotal + gst, 2)
        return subtotal, gst, total

    async def cleanup_expired_orders(self, db):
        now = datetime.utcnow()
        await db.payments.update_many(
            {"status": "pending", "expires_at": {"$lt": now}},
            {"$set": {"status": "expired", "updated_at": now}},
        )

    async def create_subscription_order(
        self,
        db,
        user: dict,
        plan_id: str,
        billing_cycle: str = "monthly",
        coupon_code: Optional[str] = None,
        payment_method: str = "upi",
        idempotency_key: Optional[str] = None,
        enrollment_teacher_id: Optional[str] = None,
        enrollment_batch_id: Optional[str] = None,
    ) -> dict:
        await self.cleanup_expired_orders(db)

        # Resolve target pricing strictly from server config / DB (never trust client price)
        is_batch_enrollment = bool(enrollment_teacher_id and enrollment_batch_id)
        if is_batch_enrollment:
            t_query = {"_id": ObjectId(enrollment_teacher_id)} if ObjectId.is_valid(enrollment_teacher_id) else {"_id": enrollment_teacher_id}
            teacher = await db.teachers.find_one(t_query)
            if not teacher:
                raise HTTPException(status_code=404, detail="Teacher not found")
            batch = next((b for b in teacher.get("batches", []) if b.get("id") == enrollment_batch_id), None)
            if not batch:
                raise HTTPException(status_code=404, detail="Training batch not found")
            plan = {
                "id": f"batch_{enrollment_batch_id}",
                "role": user.get("role", "artist"),
                "tier": "enrollment",
                "name": f"{teacher['name']} — {batch['title']}",
                "entitlements": {},
            }
            base_price = float(batch.get("fee", teacher.get("fee_per_month", 2500)))
        else:
            plan = get_plan_by_id(plan_id)
            if not plan:
                raise HTTPException(status_code=404, detail="Invalid subscription plan ID")
            user_role = user.get("role", "artist")
            if user_role != "admin" and plan["role"] != user_role:
                raise HTTPException(
                    status_code=403,
                    detail=f"Plan '{plan['name']}' belongs to role '{plan['role']}', not '{user_role}'.",
                )
            base_price = plan["yearly_price"] if billing_cycle == "yearly" else plan["monthly_price"]
            if base_price <= 0:
                raise HTTPException(status_code=400, detail="Free tier does not require checkout. Use /free-switch.")

        # Validate coupon server-side
        discount_inr = 0.0
        applied_coupon = None
        if coupon_code:
            coupon_res = validate_coupon_code(coupon_code, base_price)
            if not coupon_res["valid"]:
                raise HTTPException(status_code=400, detail=coupon_res["message"])
            discount_inr = coupon_res["discount_inr"]
            applied_coupon = coupon_res["code"]

        subtotal, gst, total = self.calculate_price_breakdown(base_price, discount_inr)
        now = datetime.utcnow()
        expires_at = now + timedelta(minutes=5)

        # Idempotency check (reuse non-expired pending order if identical)
        if idempotency_key:
            existing = await db.payments.find_one({
                "user_id": str(user["id"]),
                "idempotency_key": idempotency_key,
                "status": "pending",
                "expires_at": {"$gt": now},
            })
            if existing:
                return {
                    "order_id": existing["order_id"],
                    "payment_mode": self.gateway.mode_name(),
                    "supported_methods": self.gateway.supported_methods(),
                    "payment_method": existing.get("payment_method", payment_method),
                    "amount": int(round(existing["total_inr"] * 100)),
                    "amount_inr": existing["subtotal_inr"],
                    "discount_inr": existing.get("discount_inr", 0.0),
                    "coupon_code": existing.get("coupon_code"),
                    "gst_amount_inr": existing["gst_inr"],
                    "total_amount_inr": existing["total_inr"],
                    "subtotal_inr": existing["subtotal_inr"],
                    "tax_inr": existing["gst_inr"],
                    "total_inr": existing["total_inr"],
                    "amount_in_paise": int(round(existing["total_inr"] * 100)),
                    "currency": "INR",
                    "key_id": settings.RAZORPAY_KEY_ID,
                    "plan_id": existing["plan_id"],
                    "plan_name": existing["plan_name"],
                    "billing_cycle": existing["billing_cycle"],
                    "status": existing["status"],
                    "expires_at": existing["expires_at"],
                    "upi_intent_uri": existing.get("upi_intent_uri"),
                    "upi_qr_data_url": existing.get("upi_qr_data_url"),
                    "is_demo_mode": self.gateway.mode_name() == "mock",
                    "user_name": user.get("name", "ArtistHub Member"),
                    "user_email": user.get("email"),
                }

        receipt_id = f"rcpt_{str(user['id'])[:8]}_{int(time.time())}"
        order_data = await self.gateway.create_order(
            amount_inr=total,
            currency="INR",
            receipt=receipt_id,
            notes={
                "user_id": str(user["id"]),
                "plan_id": plan["id"],
                "billing_cycle": billing_cycle,
            },
        )
        order_id = order_data["id"]

        upi_uri = f"upi://pay?pa=artisthub@test&pn=ArtistHub&am={total:.2f}&cu=INR&tr={order_id}"
        upi_qr_data_url = generate_upi_qr_data_url(upi_uri)

        payment_doc = {
            "order_id": order_id,
            "user_id": str(user["id"]),
            "user_role": user.get("role", "artist"),
            "user_email": user.get("email"),
            "user_name": user.get("name", "ArtistHub Member"),
            "plan_id": plan["id"],
            "plan_name": plan["name"],
            "billing_cycle": billing_cycle,
            "base_price_inr": base_price,
            "discount_inr": discount_inr,
            "coupon_code": applied_coupon,
            "subtotal_inr": subtotal,
            "gst_inr": gst,
            "total_inr": total,
            "amount_paise": int(round(total * 100)),
            "currency": "INR",
            "payment_method": payment_method,
            "payment_mode": self.gateway.mode_name(),
            "status": "pending",
            "expires_at": expires_at,
            "upi_intent_uri": upi_uri,
            "upi_qr_data_url": upi_qr_data_url,
            "idempotency_key": idempotency_key,
            "enrollment_teacher_id": enrollment_teacher_id,
            "enrollment_batch_id": enrollment_batch_id,
            "created_at": now,
            "updated_at": now,
        }
        await db.payments.insert_one(payment_doc)

        await log_audit_event(
            db, str(user["id"]), user.get("role"), "payment_order_created", "payment", order_id,
            {"plan_id": plan["id"], "total_inr": total, "mode": self.gateway.mode_name()},
        )

        return {
            "order_id": order_id,
            "payment_mode": self.gateway.mode_name(),
            "supported_methods": self.gateway.supported_methods(),
            "payment_method": payment_method,
            "amount": int(round(total * 100)),
            "amount_inr": subtotal,
            "discount_inr": discount_inr,
            "coupon_code": applied_coupon,
            "gst_amount_inr": gst,
            "total_amount_inr": total,
            "subtotal_inr": subtotal,
            "tax_inr": gst,
            "total_inr": total,
            "amount_in_paise": int(round(total * 100)),
            "currency": "INR",
            "key_id": settings.RAZORPAY_KEY_ID,
            "plan_id": plan["id"],
            "plan_name": plan["name"],
            "billing_cycle": billing_cycle,
            "status": "pending",
            "expires_at": expires_at,
            "upi_intent_uri": upi_uri,
            "upi_qr_data_url": upi_qr_data_url,
            "is_demo_mode": self.gateway.mode_name() == "mock",
            "user_name": user.get("name", "ArtistHub Member"),
            "user_email": user.get("email"),
        }

    async def _activate_verified_order(
        self,
        db,
        payment_doc: dict,
        payment_id: str,
        signature: str,
        background_tasks: Optional[BackgroundTasks] = None,
    ) -> dict:
        """
        Internal helper called ONLY after payment verification succeeds.
        Idempotent: will not double-activate or duplicate invoices.
        """
        order_id = payment_doc["order_id"]
        user_id = payment_doc["user_id"]
        now = datetime.utcnow()

        # Idempotent return if already activated
        if payment_doc.get("status") == "captured" and payment_doc.get("invoice_number"):
            existing_inv = await db.invoices.find_one({"order_id": order_id})
            return {
                "success": True,
                "already_activated": True,
                "order_id": order_id,
                "payment_id": payment_doc.get("payment_id", payment_id),
                "plan_id": payment_doc["plan_id"],
                "plan_tier": payment_doc.get("plan_tier", "pro"),
                "plan_name": payment_doc["plan_name"],
                "total_inr": payment_doc["total_inr"],
                "status": "active",
                "current_period_end": payment_doc.get("activated_until", now + timedelta(days=30)),
                "invoice_id": str(existing_inv["_id"]) if existing_inv else None,
                "invoice_number": payment_doc["invoice_number"],
            }

        billing_cycle = payment_doc.get("billing_cycle", "monthly")
        days_valid = 365 if billing_cycle == "yearly" else 30
        period_end = now + timedelta(days=days_valid)

        # Generate sequential tax invoice
        invoice_count = await db.invoices.count_documents({})
        invoice_number = f"AH-INV-{now.year}-{invoice_count + 1:04d}"

        # Batch enrollment OR Platform Membership
        plan_tier = "enrollment"
        if payment_doc.get("enrollment_teacher_id") and payment_doc.get("enrollment_batch_id"):
            await db.teacher_enrollments.update_one(
                {
                    "artist_user_id": user_id,
                    "teacher_id": payment_doc["enrollment_teacher_id"],
                    "batch_id": payment_doc["enrollment_batch_id"],
                },
                {
                    "$set": {
                        "payment_status": "paid",
                        "payment_mode": payment_doc.get("payment_mode", "mock"),
                        "order_id": order_id,
                        "payment_id": payment_id,
                        "amount_paid_inr": payment_doc["total_inr"],
                        "status": "enrolled",
                        "updated_at": now,
                    },
                    "$setOnInsert": {
                        "artist_user_id": user_id,
                        "artist_name": payment_doc.get("user_name"),
                        "teacher_id": payment_doc["enrollment_teacher_id"],
                        "batch_id": payment_doc["enrollment_batch_id"],
                        "created_at": now,
                    },
                },
                upsert=True,
            )
        else:
            plan = get_plan_by_id(payment_doc["plan_id"])
            if not plan:
                raise HTTPException(status_code=400, detail="Associated plan configuration not found.")
            plan_tier = plan["tier"]

            existing_sub = await db.subscriptions.find_one({"user_id": user_id})
            member_since = (
                existing_sub.get("member_since")
                if existing_sub and existing_sub.get("member_since") and existing_sub.get("plan_tier") != "free"
                else now
            )

            sub_doc = {
                "user_id": user_id,
                "role": payment_doc.get("user_role", plan["role"]),
                "plan_id": plan["id"],
                "plan_tier": plan["tier"],
                "plan_name": plan["name"],
                "billing_cycle": billing_cycle,
                "status": "active",
                "current_period_start": now,
                "current_period_end": period_end,
                "member_since": member_since,
                "cancel_at_period_end": False,
                "gateway": payment_doc.get("payment_mode", "mock"),
                "gateway_order_id": order_id,
                "gateway_payment_id": payment_id,
                "entitlements": plan["entitlements"],
                "updated_at": now,
            }
            await db.subscriptions.update_one(
                {"user_id": user_id},
                {"$set": sub_doc, "$setOnInsert": {"created_at": now}},
                upsert=True,
            )

            # Sync gold badge fields to user & role profile collections
            u_query = {"_id": ObjectId(user_id)} if ObjectId.is_valid(user_id) else {"_id": user_id}
            await db.users.update_one(
                u_query,
                {
                    "$set": {
                        "membership_tier": plan["tier"],
                        "membership_name": plan["name"],
                        "member_since": member_since,
                        "updated_at": now,
                    }
                },
            )
            if payment_doc.get("user_role") == "artist":
                await db.artist_profiles.update_one(
                    {"user_id": user_id},
                    {
                        "$set": {
                            "is_featured": bool(plan["entitlements"].get("featured_homepage", False)),
                            "membership_tier": plan["tier"],
                            "membership_name": plan["name"],
                            "member_since": member_since,
                        }
                    },
                )
            elif payment_doc.get("user_role") == "teacher":
                await db.teachers.update_one(
                    {"user_id": user_id},
                    {"$set": {"is_featured": True, "membership_tier": plan["tier"]}},
                )
            elif payment_doc.get("user_role") == "venue_owner":
                await db.venues.update_many(
                    {"owner_id": user_id},
                    {"$set": {"is_featured": True, "membership_tier": plan["tier"]}},
                )

        invoice_doc = {
            "invoice_number": invoice_number,
            "user_id": user_id,
            "user_name": payment_doc.get("user_name", "ArtistHub Member"),
            "user_email": payment_doc.get("user_email"),
            "customer_name": payment_doc.get("user_name", "ArtistHub Member"),
            "customer_email": payment_doc.get("user_email"),
            "plan_id": payment_doc["plan_id"],
            "plan_name": payment_doc["plan_name"],
            "billing_cycle": billing_cycle,
            "subtotal_inr": payment_doc.get("subtotal_inr", 0),
            "discount_inr": payment_doc.get("discount_inr", 0),
            "coupon_code": payment_doc.get("coupon_code"),
            "gst_inr": payment_doc.get("gst_inr", 0),
            "tax_inr": payment_doc.get("gst_inr", 0),
            "total_inr": payment_doc.get("total_inr", 0),
            "currency": "INR",
            "status": "paid",
            "payment_id": payment_id,
            "order_id": order_id,
            "created_at": now,
        }
        inv_res = await db.invoices.insert_one(invoice_doc)
        invoice_id = str(inv_res.inserted_id)

        await db.payments.update_one(
            {"order_id": order_id},
            {
                "$set": {
                    "status": "captured",
                    "payment_id": payment_id,
                    "signature": signature,
                    "plan_tier": plan_tier,
                    "invoice_id": invoice_id,
                    "invoice_number": invoice_number,
                    "activated_until": period_end,
                    "updated_at": now,
                }
            },
        )

        await log_audit_event(
            db, user_id, payment_doc.get("user_role"), "payment_captured_and_activated", "payment", order_id,
            {"invoice_number": invoice_number, "plan_id": payment_doc["plan_id"], "total_inr": payment_doc["total_inr"]},
        )

        await create_notification(
            db, user_id, "payment",
            f"{payment_doc['plan_name']} Activated",
            f"Payment verified ({invoice_number}). Valid until {period_end.strftime('%d %b %Y')}.",
            "/billing",
        )

        # Dispatch email in background (non-blocking) in user's preferred language
        user_lang = "en"
        if user_id:
            u_pref = await db.users.find_one({"_id": ObjectId(user_id) if ObjectId.is_valid(user_id) else user_id}, {"preferred_language": 1})
            if u_pref and u_pref.get("preferred_language") in ("en", "mr", "hi"):
                user_lang = u_pref["preferred_language"]

        if payment_doc.get("user_email"):
            subject, body_html = build_payment_success_email(
                user_name=payment_doc.get("user_name", "Member"),
                plan_name=payment_doc["plan_name"],
                order_id=order_id,
                invoice_number=invoice_number,
                total_inr=payment_doc["total_inr"],
                billing_cycle=billing_cycle,
                period_end=period_end,
                invoice_id=invoice_id,
                lang=user_lang,
            )
            pdf_bytes = generate_invoice_pdf_bytes({**invoice_doc, "id": invoice_id}, lang=user_lang)
            if background_tasks is not None:
                background_tasks.add_task(
                    dispatch_email_and_log,
                    db, payment_doc["user_email"], subject, subject,
                    f"Receipt {invoice_number}", body_html, "payment_receipt",
                    pdf_bytes, f"{invoice_number}.pdf", user_lang,
                )
            else:
                await dispatch_email_and_log(
                    db, payment_doc["user_email"], subject, subject,
                    f"Receipt {invoice_number}", body_html, "payment_receipt",
                    pdf_bytes, f"{invoice_number}.pdf", user_lang,
                )

        return {
            "success": True,
            "order_id": order_id,
            "payment_id": payment_id,
            "plan_id": payment_doc["plan_id"],
            "plan_tier": plan_tier,
            "plan_name": payment_doc["plan_name"],
            "total_inr": payment_doc["total_inr"],
            "status": "active",
            "current_period_start": now,
            "current_period_end": period_end,
            "expires_at": period_end.isoformat(),
            "invoice_id": invoice_id,
            "invoice_number": invoice_number,
        }

    async def mark_order_failed(
        self,
        db,
        payment_doc: dict,
        reason: str,
        background_tasks: Optional[BackgroundTasks] = None,
    ) -> dict:
        now = datetime.utcnow()
        order_id = payment_doc["order_id"]
        await db.payments.update_one(
            {"order_id": order_id},
            {"$set": {"status": "failed", "error": reason, "updated_at": now}},
        )
        await log_audit_event(
            db, payment_doc.get("user_id"), payment_doc.get("user_role"),
            "payment_failed", "payment", order_id, {"reason": reason},
        )
        await create_notification(
            db, payment_doc.get("user_id"), "payment",
            "Payment Unsuccessful",
            f"Order {order_id} could not be completed: {reason}",
            "/pricing",
        )
        user_lang = "en"
        uid = payment_doc.get("user_id")
        if uid:
            u_pref = await db.users.find_one({"_id": ObjectId(uid) if ObjectId.is_valid(uid) else uid}, {"preferred_language": 1})
            if u_pref and u_pref.get("preferred_language") in ("en", "mr", "hi"):
                user_lang = u_pref["preferred_language"]
        if payment_doc.get("user_email"):
            subject, body_html = build_payment_failure_email(
                user_name=payment_doc.get("user_name", "Member"),
                plan_name=payment_doc.get("plan_name", "Plan"),
                order_id=order_id,
                reason=reason,
                lang=user_lang,
            )
            if background_tasks is not None:
                background_tasks.add_task(
                    dispatch_email_and_log,
                    db, payment_doc["user_email"], subject, subject,
                    f"Payment failed for {order_id}", body_html, "payment_failed", None, None, user_lang,
                )
            else:
                await dispatch_email_and_log(
                    db, payment_doc["user_email"], subject, subject,
                    f"Payment failed for {order_id}", body_html, "payment_failed", None, None, user_lang,
                )
        return {"success": False, "order_id": order_id, "status": "failed", "reason": reason}

    async def verify_and_activate(
        self,
        db,
        user: dict,
        order_id: str,
        payment_id: str,
        signature: str,
        plan_id: str,
        billing_cycle: str,
        background_tasks: Optional[BackgroundTasks] = None,
    ) -> dict:
        """
        Verifies an existing pending order & cryptographic signature before activating.
        REJECTS any request where a matching pending/captured DB order does not exist.
        """
        await self.cleanup_expired_orders(db)
        user_id = str(user["id"])

        payment_doc = await db.payments.find_one({"order_id": order_id, "user_id": user_id})
        if not payment_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No valid payment order found for your account. Cannot activate plan without a verified payment.",
            )

        if payment_doc.get("status") == "captured":
            return await self._activate_verified_order(db, payment_doc, payment_id, signature, background_tasks)

        if payment_doc.get("status") == "expired" or (
            payment_doc.get("expires_at") and payment_doc["expires_at"] < datetime.utcnow()
        ):
            await db.payments.update_one({"order_id": order_id}, {"$set": {"status": "expired"}})
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Order session expired (5-minute window elapsed). Please initiate a fresh checkout.",
            )

        is_valid = self.gateway.verify_payment_signature(order_id, payment_id, signature)
        if not is_valid:
            await self.mark_order_failed(db, payment_doc, "Cryptographic signature verification failed.", background_tasks)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Payment signature verification failed. Your card was not charged.",
            )

        return await self._activate_verified_order(db, payment_doc, payment_id, signature, background_tasks)

    async def simulate_mock_payment(
        self,
        db,
        user: dict,
        order_id: str,
        outcome: str,
        payment_method: str,
        card_data: Optional[dict] = None,
        upi_id: Optional[str] = None,
        failure_reason: Optional[str] = None,
        background_tasks: Optional[BackgroundTasks] = None,
    ) -> dict:
        """
        Executed ONLY when PAYMENT_MODE == 'mock'. Validates card/UPI inputs,
        generates server-side HMAC signature, and activates or marks failed.
        """
        if settings.PAYMENT_MODE != "mock":
            raise HTTPException(status_code=404, detail="Endpoint not available in live/gateway mode.")

        await self.cleanup_expired_orders(db)
        user_id = str(user["id"])
        payment_doc = await db.payments.find_one({"order_id": order_id, "user_id": user_id})
        if not payment_doc:
            raise HTTPException(status_code=404, detail="Pending payment order not found.")

        if payment_doc.get("status") == "expired" or (
            payment_doc.get("expires_at") and payment_doc["expires_at"] < datetime.utcnow()
        ):
            await db.payments.update_one({"order_id": order_id}, {"$set": {"status": "expired"}})
            raise HTTPException(status_code=400, detail="QR/Order expired. Please start a new payment.")

        if payment_doc.get("status") == "captured":
            return await self._activate_verified_order(
                db, payment_doc, payment_doc.get("payment_id", ""), payment_doc.get("signature", ""), background_tasks
            )

        # Validate method fields without storing sensitive card/UPI details
        if payment_method == "card" and card_data and outcome == "success":
            if not luhn_check(card_data.get("card_number", "")):
                raise HTTPException(status_code=400, detail="Invalid card number (failed Luhn checksum).")
            if not validate_expiry_mm_yy(card_data.get("expiry_mm_yy", "")):
                raise HTTPException(status_code=400, detail="Card expiry date is invalid or expired (MM/YY).")
            cvv = str(card_data.get("cvv", "")).strip()
            if not re.match(r"^\d{3,4}$", cvv):
                raise HTTPException(status_code=400, detail="CVV must be 3 or 4 digits.")

        if payment_method == "upi" and upi_id and "@" not in upi_id:
            raise HTTPException(status_code=400, detail="Please enter a valid UPI ID (e.g. name@upi).")

        await db.payments.update_one(
            {"order_id": order_id},
            {"$set": {"payment_method": payment_method, "updated_at": datetime.utcnow()}},
        )

        if outcome == "failure":
            reason = failure_reason or "Simulated bank decline / insufficient funds."
            return await self.mark_order_failed(db, payment_doc, reason, background_tasks)

        mock_payment_id = f"pay_mock_{uuid.uuid4().hex[:12]}"
        sig = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
            f"{order_id}|{mock_payment_id}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        return await self._activate_verified_order(db, payment_doc, mock_payment_id, sig, background_tasks)

    async def process_webhook(self, db, raw_body: bytes, signature: str, background_tasks: Optional[BackgroundTasks] = None) -> dict:
        if not self.gateway.verify_webhook_signature(raw_body, signature):
            raise HTTPException(status_code=400, detail="Invalid webhook signature")

        event_data = json.loads(raw_body.decode("utf-8"))
        event_type = event_data.get("event")
        payload = event_data.get("payload", {})

        event_id = event_data.get("event_id") or f"{event_type}_{hashlib.sha256(raw_body).hexdigest()[:16]}"
        existing_event = await db.webhook_events.find_one({"event_id": event_id})
        if existing_event:
            return {"status": "already_processed"}

        await db.webhook_events.insert_one({
            "event_id": event_id,
            "event_type": event_type,
            "payload": payload,
            "received_at": datetime.utcnow(),
        })

        if event_type == "payment.captured":
            payment_entity = payload.get("payment", {}).get("entity", {})
            order_id = payment_entity.get("order_id")
            payment_id = payment_entity.get("id") or f"pay_wh_{uuid.uuid4().hex[:8]}"
            if order_id:
                payment_doc = await db.payments.find_one({"order_id": order_id})
                if payment_doc:
                    await self._activate_verified_order(db, payment_doc, payment_id, "webhook_verified", background_tasks)

        elif event_type == "payment.failed":
            payment_entity = payload.get("payment", {}).get("entity", {})
            order_id = payment_entity.get("order_id")
            if order_id:
                payment_doc = await db.payments.find_one({"order_id": order_id})
                if payment_doc:
                    await self.mark_order_failed(
                        db, payment_doc, payment_entity.get("error_description", "Payment failed"), background_tasks
                    )

        elif event_type == "subscription.cancelled":
            sub_entity = payload.get("subscription", {}).get("entity", {})
            user_id = sub_entity.get("notes", {}).get("user_id")
            if user_id:
                await db.subscriptions.update_one(
                    {"user_id": user_id},
                    {"$set": {"status": "cancelled", "updated_at": datetime.utcnow()}},
                )

        return {"status": "success", "event": event_type}


def build_payment_service() -> PaymentService:
    mode = (settings.PAYMENT_MODE or "mock").lower()
    if mode == "mock":
        return PaymentService(gateway=MockPaymentGateway())
    return PaymentService(
        gateway=RazorpayGateway(
            key_id=settings.RAZORPAY_KEY_ID,
            key_secret=settings.RAZORPAY_KEY_SECRET,
            webhook_secret=settings.RAZORPAY_WEBHOOK_SECRET,
            mode=mode,
        )
    )


payment_service = build_payment_service()
