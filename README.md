# ArtistHub (कलाकार हब)

A full-stack regional performing arts, casting, mentorship, and production location ecosystem connecting performing artists, producers/directors, teachers/mentors, and shooting venue owners across Maharashtra (Pune, Mumbai, Kolhapur, Nashik, Konkan).

## Tech Stack
- **Frontend:** React 18 (Vite) + Tailwind CSS + Leaflet (OpenStreetMap) + Lucide Icons + PWA (`manifest.json`, `sw.js`) + English / मराठी / हिंदी language toggle
- **Backend:** FastAPI + MongoDB (Motor async driver) + Pydantic v2 + JWT Auth + `qrcode` (UPI QR generation) + `fpdf2` (PDF tax invoices & watermarked dossiers)
- **Design System:** Light editorial cream (`#FAF6EE`), white surfaces (`#FFFFFF`), ink (`#1C1917`), saffron accents (`#E8A33D` / `#B45F0A`), deep maroon (`#5B1A24`), gold hairlines (`#E3D3AE`), Fraunces + Inter typography, and retro golden-age cinema animated hero background.

---

## Demo Accounts (All 5 Roles)

Seeded via `backend/scripts/seed_data.py` & `backend/scripts/seed_community.py`:

| Role | Email | Password | Primary Area |
| :--- | :--- | :--- | :--- |
| **Artist** | `tanvi.kulkarni@example.com` (alias: `artist@artisthub.in`) | `Password123!` | Studio, Profile Strength, Skill-Gap Coach, Casting Calls, Learn, Meetups |
| **Producer** | `producer@auramotion.in` | `Password123!` | Browse Talent + AI Copilot, Productions & Kanban, Dossier Export, Venue Booking, Meetups |
| **Teacher / Mentor** | `teacher@artisthub.in` | `Password123!` | Mentor Studio (`/dashboard/teacher`), Batches, Demo Enquiries, Enrolled Students |
| **Venue Owner** | `venue@artisthub.in` | `Password123!` | Venue Studio (`/dashboard/venue`), Shooting Locations CRUD, Shoot Booking Requests |
| **Admin** | `admin@artisthub.in` | `AdminSecret123!` | Trust & Safety, User/Teacher/Venue/Review Moderation, Verifications, Sent Emails & Audit Logs |

---

## Running the Application Locally

### 1. Prerequisites
- Python 3.9+ (`backend/venv` already configured)
- Node.js 18+
- MongoDB running locally on `mongodb://localhost:27017`

### 2. Backend Setup & Seed

```bash
cd backend
source venv/bin/activate
pip install -r requirements.txt

# Seed artists, producers, admin, projects, messages
python scripts/seed_data.py

# Seed teachers (12), venues (15), casting calls (10), meetups (3), teacher & venue owner accounts
python scripts/seed_community.py

# Start FastAPI server (port 8000)
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

---

## Environment Variables (`backend/.env` & `frontend/.env`)

### `backend/.env`
- `MONGODB_URL=mongodb://localhost:27017`
- `DATABASE_NAME=artisthub_db`
- `SECRET_KEY=<your-jwt-secret>`
- `PAYMENT_MODE=mock` — options:
  - `mock`: Enables server-side UPI QR generation (`qrcode`), Luhn-validated demo card checkout, 5-minute pending order TTL, and `/api/v1/payments/mock/simulate` endpoint (automatically hidden when `PAYMENT_MODE != mock`).
  - `razorpay_test`: Uses Razorpay Checkout with `rzp_test_...` keys and HMAC SHA256 signature verification.
  - `razorpay_live`: Uses Razorpay Checkout with live keys; disables all mock simulation routes.
- `RAZORPAY_KEY_ID=` / `RAZORPAY_KEY_SECRET=` / `RAZORPAY_WEBHOOK_SECRET=`
- `EMAIL_HOST=` / `EMAIL_PORT=587` / `EMAIL_USER=` / `EMAIL_PASS=` / `EMAIL_FROM=noreply@artisthub.in`
  - **Dev-Outbox Fallback:** If SMTP credentials (`EMAIL_HOST` / `EMAIL_USER`) are omitted, branded HTML receipts, failure alerts, and audition notifications are automatically saved to `backend/dev-outbox/` and visible in **Admin → Sent Emails**.
- `CLOUDINARY_CLOUD_NAME=` / `CLOUDINARY_API_KEY=` / `CLOUDINARY_API_SECRET=` (optional for live media uploads)
- `LLM_API_KEY=` / `GEMINI_API_KEY=` / `OPENAI_API_KEY=` (optional for AI Copilot; deterministic keyword + DB parser fallback works out of the box when no key is configured).

### `frontend/.env`
- `VITE_API_URL=http://localhost:8000/api/v1`
- `VITE_RAZORPAY_KEY_ID=` (only needed in `razorpay_test` / `razorpay_live` mode)

---

## Running Tests & Verification

```bash
# Backend automated test suite (permissions matrix, artist privacy, payments/QR/emails/PDF, standout features)
PYTHONPATH=backend backend/venv/bin/pytest backend/tests/test_permissions_and_privacy.py backend/tests/test_payment_and_features.py backend/tests/test_artisthub.py -v

# Frontend production build verification
npm --prefix frontend run build
```

Sample coupons for checkout testing: `MAHA10` (10% off), `ARTIST20` (20% off), `FESTIVAL15` (15% off), `FIRST50` (₹50 off).
