import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.core.config import settings
from app.core.database import connect_to_mongo, close_mongo_connection
from app.core.i18n import resolve_lang, translate_api_detail, t_msg
from app.api.v1.api import api_router

def validate_razorpay_configuration():
    """
    Validates PAYMENT_MODE, Razorpay credentials, and Email configuration at startup.
    """
    mode = (settings.PAYMENT_MODE or "mock").lower()
    key_id = settings.RAZORPAY_KEY_ID
    key_secret = settings.RAZORPAY_KEY_SECRET
    env_mode = (settings.APP_ENV or "development").lower()

    def mask(val: str) -> str:
        if not val:
            return "<EMPTY>"
        return f"{val[:6]}***{val[-4:]}" if len(val) > 10 else f"{val[:3]}***"

    print("=" * 65)
    print("  ARTISTHUB PAYMENT & EMAIL CONFIGURATION STARTUP CHECK")
    print("=" * 65)
    print(f"  • Environment:  {env_mode.upper()}")
    print(f"  • Payment Mode: {mode.upper()}")
    print(f"  • Key ID:       {mask(key_id)}")
    print(f"  • Email Outbox: {'SMTP (' + settings.EMAIL_HOST + ')' if settings.EMAIL_HOST else 'DEV OUTBOX (' + settings.DEV_OUTBOX_DIR + ')'}")

    if mode != "mock" and (not key_id or not key_secret or key_id == "rzp_test_artisthub_demo"):
        print("  ⚠️  WARNING: PAYMENT_MODE is gateway mode, but valid Razorpay keys are not set!")
    if env_mode in ["development", "dev", "test"] and key_id.startswith("rzp_live_"):
        print("  ⚠️  CRITICAL WARNING: Live Razorpay key detected in development environment!")
    print("=" * 65)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup checks
    validate_razorpay_configuration()
    # Connect to MongoDB
    await connect_to_mongo()
    yield
    # Shutdown: Close MongoDB connection
    await close_mongo_connection()

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="ArtistHub - Talent Discovery & Casting Suite for Indian Performing Arts & Regional Cinema",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Local static uploads directory
uploads_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../uploads"))
os.makedirs(uploads_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")

# Mount API V1 routes
app.include_router(api_router, prefix=settings.API_V1_STR)

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response
from app.api.v1.ws import router as ws_router
app.include_router(ws_router, prefix=settings.API_V1_STR)
app.include_router(ws_router)


@app.exception_handler(HTTPException)
async def localized_http_exception_handler(request: Request, exc: HTTPException):
    lang = resolve_lang(request)
    detail = translate_api_detail(exc.detail, lang)
    return JSONResponse(status_code=exc.status_code, content={"detail": detail}, headers=exc.headers)


@app.exception_handler(RequestValidationError)
async def localized_validation_exception_handler(request: Request, exc: RequestValidationError):
    lang = resolve_lang(request)
    errors = exc.errors()
    summary = t_msg("validation.required", lang)
    if errors:
        first = errors[0]
        msg = str(first.get("msg", ""))
        loc = ".".join(str(x) for x in first.get("loc", []) if x != "body")
        if lang in ("mr", "hi"):
            if "at least" in msg.lower():
                summary = f"{loc}: {t_msg('validation.minChars', lang, count=3)}"
            elif "email" in msg.lower():
                summary = t_msg("validation.invalidEmail", lang)
            elif "required" in msg.lower() or "missing" in msg.lower():
                summary = f"{loc}: {t_msg('validation.required', lang)}"
            else:
                summary = f"{loc}: {msg}" if loc else msg
        else:
            summary = f"{loc}: {msg}" if loc else msg
    return JSONResponse(status_code=422, content={"detail": summary, "errors": errors})

@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "region_focus": "Pune & Mumbai",
        "environment": "development"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
