# ArtistHub Payment Gateway & Subscription Engine Documentation

## 1. Architecture Overview

ArtistHub integrates **Razorpay** as the primary payment gateway for Indian performing arts subscriptions (INR). The system supports monthly and yearly recurring memberships with automated 18% GST calculation, server-side cryptographic signature verification, idempotent webhook processing, and sequential Indian tax invoice issuance.

### Core Architecture Components:
- **`BasePaymentGateway` Interface & `RazorpayGateway` (`backend/app/services/payment_service.py`):**
  Swappable payment service abstraction. In development/testing environments without live credentials, it supports deterministic simulation modes for orders (`order_rzp_*`), payment capture (`pay_test_*`), and HMAC SHA-256 signatures (`sig_test_*`).
- **Single Source of Truth (`backend/app/core/plans.py`):**
  Editable plan repository with prices (INR), monthly/annual discount rates, and structured quota entitlements.
- **Central Entitlement Engine (`backend/app/core/entitlements.py`):**
  Centralized gatekeeper (`check_and_enforce_entitlement`) evaluating user limits across uploads (images, reels, PDF), AI casting searches (daily rate limits), active projects, and direct talent messages.
- **Cryptographic Security & Verification:**
  - Client-side Razorpay modal triggers `openRazorpayCheckout`.
  - Signature verification takes place strictly server-side (`POST /api/v1/payments/verify`) using HMAC SHA-256 before subscription activation.
  - Inbound webhooks (`POST /api/v1/payments/webhook`) verify `X-Razorpay-Signature` against `RAZORPAY_WEBHOOK_SECRET` and employ idempotent locking in `webhook_events`.

---

## 2. Environment Variables Configuration

Add the following keys to `backend/.env`:

```ini
# ------------------------------------------------------------------------------
# Razorpay Payment Gateway Configuration
# ------------------------------------------------------------------------------
# Obtain test/live API keys from Razorpay Dashboard -> Settings -> API Keys
RAZORPAY_KEY_ID=rzp_test_artisthub_demo
RAZORPAY_KEY_SECRET=mock_secret_key_12345

# Webhook Secret from Razorpay Dashboard -> Settings -> Webhooks
RAZORPAY_WEBHOOK_SECRET=mock_webhook_secret_67890

# GST Tax Compliance
GST_PERCENTAGE=18.0
PRICES_INCLUDE_GST=false
```

---

## 3. Subscription Tiers & Entitlements Matrix

### A. Artist & Performer Plans

| Tier | Monthly Price (INR) | Yearly Price (INR) | Gallery Images | Video Reels | Resume PDF | Directory Ranking Boost | Curated Homepage Spotlight | Verified Golden Badge |
|---|---|---|---|---|---|---|---|---|
| **Free ("Artist Free")** | ₹0 | ₹0 | 5 | 1 | ❌ | Standard | ❌ | ❌ |
| **Pro ("Artist Pro")** | ₹199/mo | ₹1,999/yr | 25 | 5 | ✅ Included | Priority (Top 25) | ❌ | Fast-track Apply |
| **Premium ("Artist Elite")** | ₹499/mo | ₹4,799/yr | Unlimited | Unlimited | ✅ Included | Top Boost (Top 10) | ✅ Featured Band | ✅ Golden Badge |

### B. Producer & Casting Director Plans

| Tier | Monthly Price (INR) | Yearly Price (INR) | Daily AI Searches | Active Projects | Shortlist Slots / Role | Monthly Messages | Shortlist Export (PDF/CSV) | Team Collaboration Seats |
|---|---|---|---|---|---|---|---|---|
| **Free ("Producer Free")** | ₹0 | ₹0 | 5 / day | 1 Project | 5 Candidates | 5 messages | ❌ | 1 Seat |
| **Pro ("Producer Pro")** | ₹999/mo | ₹9,999/yr | 50 / day | Unlimited | 50 Candidates | 50 messages | ✅ Included | 1 Seat |
| **Studio ("Studio Suite")** | ₹2,499/mo | ₹24,999/yr | Unlimited | Unlimited | Unlimited | Unlimited | ✅ Included | 5 Team Seats |

---

## 4. Razorpay Webhook Configuration

### Supported Webhook Events:
1. `payment.captured` — Updates payment status to `captured` and logs the transaction.
2. `payment.failed` — Marks the payment attempt as `failed` with diagnostic error message.
3. `subscription.charged` — Extends subscription period by another billing cycle.
4. `subscription.cancelled` — Flags the subscription for cancellation at cycle end.

### Setting Up Webhooks in Production:
1. Log into your [Razorpay Dashboard](https://dashboard.razorpay.com/).
2. Navigate to **Settings** → **Webhooks** → **Add New Webhook**.
3. Set the **Webhook URL** to:
   ```
   https://api.artisthub.in/api/v1/payments/webhook
   ```
4. Enter your `RAZORPAY_WEBHOOK_SECRET`.
5. Select events:
   - `payment.captured`
   - `payment.failed`
   - `subscription.charged`
   - `subscription.cancelled`
6. Click **Save**.

---

## 5. Testing & Verification

### Running the Payment & Entitlements Test Suite:
Run the comprehensive end-to-end verification suite in terminal:

```bash
cd backend
source venv/bin/activate
python tests/verify_payment_suite.py
```

### Test Card & UPI Simulation:
In sandbox mode, the platform automatically detects test keys and provides an interactive modal for one-click testing of:
- **Instant UPI Payment** (instant success)
- **NetBanking / Credit Card** (instant success)
- **Declined Payment Simulation** (tests failure handling)
