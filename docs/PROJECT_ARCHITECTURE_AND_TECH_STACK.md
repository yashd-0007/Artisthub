# ArtistHub — Complete Project & Technology Stack Guide

## 1. What Is ArtistHub?
**ArtistHub** is a full-stack, role-based performing arts, film, and casting ecosystem built for Maharashtra's regional theatre, film, OTT, and music industry (Pune, Mumbai, Kolhapur, Nashik). It connects **5 core roles** — **Artists**, **Producers/Directors**, **Teachers/Mentors**, **Venue Owners**, and **Admins** — in a single privacy-first platform.

---

## 2. Core Features
1. **Strict Role-Based Access & Artist Privacy**
   - Logged-out visitors never see artist profiles or artist cards.
   - Artists only see their own profile/studio, Teachers, Venues, Casting Calls, and Meetups — never other artists.
   - Only Producers/Directors and Admins can browse/search artist cards.
2. **AI Casting Copilot & Skill-Gap Coach**
   - Producers search talent using natural language in **English, मराठी, or हिंदी** (e.g., *"पुण्यातील मराठी बोलणारी अभिनेत्री ज्यांना थिएटरचा अनुभव आहे"*).
   - Explains match scores (`0–100%`) strictly from real database fields, with a rule-based keyword fallback if no LLM key is configured.
   - Artists get an **AI Skill-Gap Coach** that compares their profile against casting calls and recommends real Teachers from the directory.
3. **Real-Time Chat & WebRTC Audio/Video Calling**
   - FastAPI WebSocket (`/ws/chat`) with JWT auth, delivery/read ticks, typing indicators, offline message delivery, and block/report controls.
   - WebRTC peer-to-peer audio/video calling behind a swappable `CallService` interface, with STUN/TURN configuration.
4. **Subscription Plans & Payment Gateway**
   - Role-specific Free, Pro, Premium, Studio, and Featured tiers.
   - Swappable `PaymentService` supporting `mock` (UPI QR + simulated checkout), `razorpay_test`, and `razorpay_live` with server-side HMAC SHA256 signature verification, webhooks, PDF invoices, and email receipts.
5. **Multilingual Support (English / मराठी / हिंदी)**
   - Full UI, API error messages, emails, and PDF invoices localized across `en`, `mr`, and `hi`, plus on-demand AI translation (`<TranslatableText />`) for user-written bios and descriptions.
6. **Industry Ecosystem Modules**
   - **Casting Calls Board** & **Kanban Shortlist** (`Considering → Shortlisted → Contacted → Hired`).
   - **Learn & Skills Directory** (Teachers, batches, demo classes, enrollments).
   - **Shooting Locations & Venues** (Interactive OpenStreetMap + Leaflet map, booking requests, counter-offers).
   - **Weekly Meetups** (Public community circles vs. private project table reads, `.ics` calendar export, check-in codes).

---

## 3. Technology Stack & Why Each Was Chosen

| Layer | Technology | Why We Chose It |
|---|---|---|
| **Frontend Framework** | **React 18 + Vite** | Component reusability, fast HMR dev server, and lightweight production bundling (`vite build` in ~1.5s). |
| **Styling & Design System** | **Tailwind CSS + CSS Variables** | Rapid responsive UI development (`360px–1920px`) with centralized design tokens (`--bg`, `--surface`, `--ink`, `--accent`, `--maroon`) for a consistent warm cream/saffron/maroon editorial theme. |
| **Internationalization** | **i18next + react-i18next** | Industry-standard key/namespace management (`en.json`, `mr.json`, `hi.json`), interpolation, pluralization, and zero-flash language switching. |
| **Maps** | **Leaflet + OpenStreetMap** | Free, open-source interactive maps for shooting locations with zero paid Google Maps API key dependency. |
| **Backend Framework** | **FastAPI (Python)** | High-performance async APIs, automatic OpenAPI/Swagger docs, native WebSocket support, and strict **Pydantic** request/response validation. |
| **Database** | **MongoDB + Motor (Async)** | Flexible document schema ideal for rich artist portfolios, nested credits, dynamic casting criteria, and fast indexed queries (`email`, `city`, `professions`, `languages`). |
| **Authentication** | **JWT (PyJWT) + Passlib (bcrypt)** | Stateless, role-embedded authentication (`artist`, `producer`, `teacher`, `venue_owner`, `admin`) with secure password hashing. |
| **Media & Image Optimization** | **Cloudinary** | Automatic face-aware cropping (`g_face`, `c_fill`, `ar_4:5`), responsive `srcset`, `f_auto`/`q_auto` compression, and EXIF stripping. |
| **Payments** | **Razorpay + Custom `PaymentService`** | Native Indian UPI/Card/Netbanking support in INR, plus a swappable `PaymentService` interface with a `mock` mode for zero-cost local testing. |
| **Real-Time Chat & Calls** | **FastAPI WebSockets + WebRTC** | Low-latency bi-directional chat/signaling without external paid SaaS fees, abstracted behind `CallService` so LiveKit/Agora can be plugged in later. |
| **PDF Invoices & Emails** | **ReportLab (`Kohinoor.ttc`) + SMTP / `/dev-outbox`** | Clean Devanagari-capable PDF invoices and HTML email receipts with a local `/dev-outbox` fallback when SMTP is not configured. |
| **Testing & Quality** | **Pytest + `scripts/check_i18n.mjs`** | Automated API/permission/privacy/payment tests (`pytest`) and build-time i18n parity enforcement (`prebuild`). |
