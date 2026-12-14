from datetime import datetime
from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field


PaymentMethod = Literal["upi", "card", "netbanking", "wallet"]


class PlanResponse(BaseModel):
    id: str
    role: Literal["artist", "producer", "teacher", "venue_owner"]
    tier: Literal["free", "pro", "premium", "studio"]
    name: str
    tagline: str
    monthly_price: int
    yearly_price: int
    badge: Optional[str] = None
    features: List[str]
    entitlements: Dict[str, Any]


class CouponValidateRequest(BaseModel):
    plan_id: str
    billing_cycle: Literal["monthly", "yearly"] = "monthly"
    coupon_code: str = Field(..., min_length=1, max_length=40)


class CreateOrderRequest(BaseModel):
    plan_id: str
    billing_cycle: Literal["monthly", "yearly"] = "monthly"
    coupon_code: Optional[str] = None
    payment_method: PaymentMethod = "upi"
    accepted_terms: bool = True
    idempotency_key: Optional[str] = None
    # Optional context when paying for teacher batch enrollment instead of platform plan
    enrollment_teacher_id: Optional[str] = None
    enrollment_batch_id: Optional[str] = None


class CreateOrderResponse(BaseModel):
    order_id: str
    payment_mode: str  # mock | razorpay_test | razorpay_live
    supported_methods: List[str]
    payment_method: str
    amount: int  # in paise
    amount_inr: float
    discount_inr: float = 0.0
    coupon_code: Optional[str] = None
    gst_amount_inr: float
    total_amount_inr: float
    subtotal_inr: Optional[float] = None
    tax_inr: Optional[float] = None
    total_inr: Optional[float] = None
    amount_in_paise: Optional[int] = None
    currency: str = "INR"
    key_id: str
    plan_id: str
    plan_name: str
    billing_cycle: str
    status: str = "pending"
    expires_at: datetime
    upi_intent_uri: Optional[str] = None
    upi_qr_data_url: Optional[str] = None
    is_demo_mode: bool = False
    user_name: str
    user_email: str


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    plan_id: str
    billing_cycle: Literal["monthly", "yearly"] = "monthly"


class MockCardDetails(BaseModel):
    card_number: str
    expiry_mm_yy: str
    cvv: str
    cardholder_name: Optional[str] = None


class MockSimulatePaymentRequest(BaseModel):
    order_id: str
    outcome: Literal["success", "failure"] = "success"
    payment_method: PaymentMethod = "upi"
    upi_id: Optional[str] = None
    card: Optional[MockCardDetails] = None
    bank_code: Optional[str] = None
    wallet_name: Optional[str] = None
    failure_reason: Optional[str] = None


class SubscriptionResponse(BaseModel):
    id: str
    user_id: str
    role: str
    plan_id: str
    plan_tier: str
    plan_name: str
    billing_cycle: str
    status: Literal["active", "cancelled", "past_due", "expired"]
    current_period_start: datetime
    current_period_end: datetime
    cancel_at_period_end: bool = False
    gateway: str
    member_since: Optional[datetime] = None
    entitlements: Dict[str, Any]
    usage: Dict[str, Any] = Field(default_factory=dict)


class InvoiceResponse(BaseModel):
    id: str
    invoice_number: str
    user_id: str
    user_name: str
    user_email: str
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    plan_name: str
    billing_cycle: str
    subtotal_inr: float
    discount_inr: float = 0.0
    coupon_code: Optional[str] = None
    gst_inr: float
    tax_inr: Optional[float] = None
    total_inr: float
    currency: str = "INR"
    status: str
    payment_id: str
    order_id: str
    created_at: datetime


class ManualGrantRequest(BaseModel):
    plan_id: str
    billing_cycle: Literal["monthly", "yearly"] = "monthly"
    duration_days: int = 30
    reason: Optional[str] = "Manual administrative grant"
