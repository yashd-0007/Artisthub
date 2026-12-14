from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Header, Request, status
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId

from app.core.config import settings
from app.core.database import get_database
from app.core.plans import (
    PLANS_CONFIG,
    get_plan_by_id,
    get_plans_for_role,
    get_default_plan_id,
    validate_coupon_code,
)
from app.core.entitlements import get_user_subscription, get_user_usage
from app.core.i18n import resolve_lang
from app.services.payment_service import payment_service, generate_invoice_pdf_bytes
from app.api.deps import get_current_user
from app.schemas.subscription import (
    PlanResponse,
    CouponValidateRequest,
    CreateOrderRequest,
    CreateOrderResponse,
    VerifyPaymentRequest,
    MockSimulatePaymentRequest,
    SubscriptionResponse,
    InvoiceResponse,
)

router = APIRouter()


@router.get("/config")
async def get_payment_config():
    """Returns active payment mode and gateway capabilities (safe public metadata)."""
    mode = (settings.PAYMENT_MODE or "mock").lower()
    return {
        "payment_mode": mode,
        "is_demo_mode": mode == "mock",
        "supported_methods": payment_service.gateway.supported_methods(),
        "gst_percentage": settings.GST_PERCENTAGE,
        "prices_include_gst": settings.PRICES_INCLUDE_GST,
        "currency": "INR",
    }


@router.get("/plans", response_model=List[PlanResponse])
async def list_plans(role: Optional[str] = None):
    """Public plans endpoint supporting artist, producer, teacher, venue_owner."""
    if role:
        plans = get_plans_for_role(role)
    else:
        plans = list(PLANS_CONFIG.values())
    return [PlanResponse(**p) for p in plans]


@router.post("/validate-coupon")
async def validate_coupon(
    req: CouponValidateRequest,
    current_user: dict = Depends(get_current_user),
):
    plan = get_plan_by_id(req.plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found.")
    base_price = plan["yearly_price"] if req.billing_cycle == "yearly" else plan["monthly_price"]
    coupon_res = validate_coupon_code(req.coupon_code, base_price)
    if not coupon_res["valid"]:
        raise HTTPException(status_code=400, detail=coupon_res["message"])
    subtotal, gst, total = payment_service.calculate_price_breakdown(base_price, coupon_res["discount_inr"])
    return {
        **coupon_res,
        "base_price_inr": base_price,
        "subtotal_inr": subtotal,
        "gst_inr": gst,
        "total_inr": total,
    }


@router.get("/my-subscription", response_model=SubscriptionResponse)
async def get_my_subscription(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    role = current_user.get("role", "artist")
    sub = await get_user_subscription(db, user_id, role)
    usage = await get_user_usage(db, user_id, role)
    sub["usage"] = usage
    return SubscriptionResponse(**sub)


@router.get("/history")
async def get_payment_history(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    await payment_service.cleanup_expired_orders(db)
    user_id = str(current_user["id"])
    cursor = db.payments.find({"user_id": user_id}).sort("created_at", -1).limit(50)
    items = []
    async for p in cursor:
        items.append({
            "id": str(p["_id"]),
            "order_id": p["order_id"],
            "payment_id": p.get("payment_id"),
            "plan_id": p["plan_id"],
            "plan_name": p.get("plan_name"),
            "billing_cycle": p.get("billing_cycle"),
            "subtotal_inr": p.get("subtotal_inr", 0),
            "discount_inr": p.get("discount_inr", 0),
            "gst_inr": p.get("gst_inr", 0),
            "total_inr": p.get("total_inr", 0),
            "payment_method": p.get("payment_method", "upi"),
            "payment_mode": p.get("payment_mode", settings.PAYMENT_MODE),
            "status": p.get("status"),
            "error": p.get("error"),
            "invoice_number": p.get("invoice_number"),
            "created_at": p.get("created_at"),
        })
    return items


@router.post("/create-order", response_model=CreateOrderResponse)
async def create_payment_order(
    request: CreateOrderRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Creates a pending payment order with server-computed price, GST, coupon, and UPI QR."""
    if not request.accepted_terms:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must accept the Terms of Service and Refund/Cancellation Policy to proceed.",
        )

    order_data = await payment_service.create_subscription_order(
        db=db,
        user=current_user,
        plan_id=request.plan_id,
        billing_cycle=request.billing_cycle,
        coupon_code=request.coupon_code,
        payment_method=request.payment_method,
        idempotency_key=request.idempotency_key,
        enrollment_teacher_id=request.enrollment_teacher_id,
        enrollment_batch_id=request.enrollment_batch_id,
    )
    return CreateOrderResponse(**order_data)


@router.get("/orders/{order_id}/status")
async def get_order_status(
    order_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Refresh-safe pending order lookup & live status polling."""
    await payment_service.cleanup_expired_orders(db)
    user_id = str(current_user["id"])
    doc = await db.payments.find_one({"order_id": order_id, "user_id": user_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found.")

    remaining_seconds = 0
    if doc.get("expires_at"):
        remaining_seconds = max(0, int((doc["expires_at"] - datetime.utcnow()).total_seconds()))

    return {
        "order_id": doc["order_id"],
        "status": doc["status"],
        "plan_id": doc["plan_id"],
        "plan_name": doc["plan_name"],
        "billing_cycle": doc["billing_cycle"],
        "subtotal_inr": doc.get("subtotal_inr", 0),
        "discount_inr": doc.get("discount_inr", 0),
        "coupon_code": doc.get("coupon_code"),
        "gst_inr": doc.get("gst_inr", 0),
        "total_inr": doc.get("total_inr", 0),
        "amount": doc.get("amount_paise", int(round(doc.get("total_inr", 0) * 100))),
        "currency": "INR",
        "key_id": settings.RAZORPAY_KEY_ID,
        "payment_method": doc.get("payment_method", "upi"),
        "payment_mode": doc.get("payment_mode", settings.PAYMENT_MODE),
        "is_demo_mode": doc.get("payment_mode", settings.PAYMENT_MODE) == "mock",
        "upi_intent_uri": doc.get("upi_intent_uri"),
        "upi_qr_data_url": doc.get("upi_qr_data_url"),
        "expires_at": doc.get("expires_at"),
        "remaining_seconds": remaining_seconds,
        "invoice_id": doc.get("invoice_id"),
        "invoice_number": doc.get("invoice_number"),
        "activated_until": doc.get("activated_until"),
        "error": doc.get("error"),
        "user_name": current_user.get("name"),
        "user_email": current_user.get("email"),
    }


@router.post("/verify")
async def verify_payment(
    request: VerifyPaymentRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Server-side cryptographic verification of gateway payment signature."""
    return await payment_service.verify_and_activate(
        db=db,
        user=current_user,
        order_id=request.razorpay_order_id,
        payment_id=request.razorpay_payment_id,
        signature=request.razorpay_signature,
        plan_id=request.plan_id,
        billing_cycle=request.billing_cycle,
        background_tasks=background_tasks,
    )


if (settings.PAYMENT_MODE or "mock").lower() == "mock":
    @router.post("/mock/simulate")
    async def mock_simulate_payment(
        request: MockSimulatePaymentRequest,
        background_tasks: BackgroundTasks,
        current_user: dict = Depends(get_current_user),
        db: AsyncIOMotorDatabase = Depends(get_database),
    ):
        """
        Demo/Mock-only payment completion endpoint.
        Mounted ONLY when PAYMENT_MODE=mock. Never exposed in live/razorpay modes.
        """
        return await payment_service.simulate_mock_payment(
            db=db,
            user=current_user,
            order_id=request.order_id,
            outcome=request.outcome,
            payment_method=request.payment_method,
            card_data=request.card.model_dump() if request.card else None,
            upi_id=request.upi_id,
            failure_reason=request.failure_reason,
            background_tasks=background_tasks,
        )


@router.post("/free-switch")
async def switch_to_free_tier(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Reverts cleanly to the role's Free tier while retaining existing user data."""
    user_id = str(current_user["id"])
    role = current_user.get("role", "artist")
    default_id = get_default_plan_id(role)
    default_plan = get_plan_by_id(default_id)
    now = datetime.utcnow()

    await db.subscriptions.update_one(
        {"user_id": user_id},
        {
            "$set": {
                "user_id": user_id,
                "role": role,
                "plan_id": default_id,
                "plan_tier": "free",
                "plan_name": default_plan["name"],
                "billing_cycle": "monthly",
                "status": "active",
                "current_period_start": now,
                "current_period_end": now + timedelta(days=3650),
                "cancel_at_period_end": False,
                "gateway": "free",
                "entitlements": default_plan["entitlements"],
                "updated_at": now,
            }
        },
        upsert=True,
    )

    u_query = {"_id": ObjectId(user_id)} if ObjectId.is_valid(user_id) else {"_id": user_id}
    await db.users.update_one(u_query, {"$set": {"membership_tier": "free", "membership_name": None}})
    if role == "artist":
        await db.artist_profiles.update_one(
            {"user_id": user_id},
            {"$set": {"is_featured": False, "membership_tier": "free", "membership_name": None}},
        )
    elif role == "teacher":
        await db.teachers.update_one({"user_id": user_id}, {"$set": {"is_featured": False, "membership_tier": "free"}})
    elif role == "venue_owner":
        await db.venues.update_many({"owner_id": user_id}, {"$set": {"is_featured": False, "membership_tier": "free"}})

    return {"success": True, "message": f"Active plan switched to {default_plan['name']}."}


@router.post("/cancel")
async def cancel_subscription(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    now = datetime.utcnow()

    sub = await db.subscriptions.find_one({"user_id": user_id})
    if not sub or sub.get("plan_tier") == "free":
        raise HTTPException(status_code=400, detail="No active paid subscription to cancel.")

    await db.subscriptions.update_one(
        {"user_id": user_id},
        {"$set": {"cancel_at_period_end": True, "updated_at": now}},
    )

    return {
        "success": True,
        "message": f"Your subscription will cancel at the end of the current billing cycle ({sub.get('current_period_end')}).",
    }


@router.get("/invoices", response_model=List[InvoiceResponse])
async def list_user_invoices(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    cursor = db.invoices.find({"user_id": user_id}).sort("created_at", -1)
    invoices = []
    async for inv in cursor:
        inv["id"] = str(inv["_id"])
        inv["customer_name"] = inv.get("customer_name") or inv.get("user_name")
        inv["customer_email"] = inv.get("customer_email") or inv.get("user_email")
        inv["tax_inr"] = inv.get("tax_inr") or inv.get("gst_inr", 0)
        invoices.append(InvoiceResponse(**inv))
    return invoices


@router.get("/invoices/{invoice_id}", response_model=InvoiceResponse)
async def get_invoice_detail(
    invoice_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    query = {"_id": ObjectId(invoice_id)} if ObjectId.is_valid(invoice_id) else {"_id": invoice_id}
    invoice = await db.invoices.find_one(query)
    if not invoice:
        invoice = await db.invoices.find_one({"invoice_number": invoice_id})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    if invoice["user_id"] != str(current_user["id"]) and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Unauthorized to view this invoice.")

    invoice["id"] = str(invoice["_id"])
    invoice["customer_name"] = invoice.get("customer_name") or invoice.get("user_name")
    invoice["customer_email"] = invoice.get("customer_email") or invoice.get("user_email")
    invoice["tax_inr"] = invoice.get("tax_inr") or invoice.get("gst_inr", 0)
    return InvoiceResponse(**invoice)


@router.get("/invoices/{invoice_id}/pdf")
async def download_invoice_pdf(
    invoice_id: str,
    request: Request,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    query = {"_id": ObjectId(invoice_id)} if ObjectId.is_valid(invoice_id) else {"_id": invoice_id}
    invoice = await db.invoices.find_one(query)
    if not invoice:
        invoice = await db.invoices.find_one({"invoice_number": invoice_id})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    if invoice["user_id"] != str(current_user["id"]) and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Unauthorized to download this invoice.")

    lang = resolve_lang(request, current_user)
    pdf_bytes = generate_invoice_pdf_bytes(invoice, lang=lang)
    filename = f"{invoice.get('invoice_number', 'invoice')}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
    x_razorpay_signature: Optional[str] = Header(None),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    if not x_razorpay_signature:
        raise HTTPException(status_code=400, detail="Missing X-Razorpay-Signature header")

    raw_body = await request.body()
    return await payment_service.process_webhook(db, raw_body, x_razorpay_signature, background_tasks)
