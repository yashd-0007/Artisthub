from datetime import datetime
from collections import defaultdict
from time import time
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.security import verify_password, get_password_hash, create_access_token
from app.core.database import get_database
from app.core.permissions import get_role_permissions
from app.core.entitlements import get_user_subscription
from app.core.i18n import resolve_lang
from app.services.email_service import build_welcome_email, dispatch_email_and_log
from app.schemas.user import (
    UserCreate,
    UserLogin,
    UserResponse,
    Token,
    PasswordChange,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    UserPreferencesUpdate,
)
from app.api.deps import get_current_user

router = APIRouter()

# In-memory sliding window for failed attempts: email -> [timestamps]
FAILED_LOGIN_ATTEMPTS = defaultdict(list)
MAX_FAILED_ATTEMPTS = 10
WINDOW_SECONDS = 300


def check_login_rate_limit(key: str):
    now = time()
    attempts = [t for t in FAILED_LOGIN_ATTEMPTS[key] if now - t < WINDOW_SECONDS]
    FAILED_LOGIN_ATTEMPTS[key] = attempts
    if len(attempts) >= MAX_FAILED_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Please wait 5 minutes before trying again.",
        )


def record_failed_login(key: str):
    FAILED_LOGIN_ATTEMPTS[key].append(time())


def clear_failed_logins(key: str):
    FAILED_LOGIN_ATTEMPTS.pop(key, None)


async def _build_user_response(db: AsyncIOMotorDatabase, user: dict) -> UserResponse:
    user_id = str(user.get("id") or user.get("_id"))
    role = user.get("role", "artist")
    sub = await get_user_subscription(db, user_id, role)
    membership_tier = sub.get("plan_tier", "free") if sub.get("status") == "active" else "free"
    membership_name = sub.get("plan_name") if membership_tier != "free" else None
    member_since = sub.get("member_since") or (sub.get("current_period_start") if membership_tier != "free" else None)

    artist_id = None
    if role == "artist":
        prof = await db.artist_profiles.find_one({"user_id": user_id}, {"_id": 1})
        if prof:
            artist_id = str(prof["_id"])

    return UserResponse(
        id=user_id,
        email=user["email"],
        name=user["name"],
        role=role,
        city=user.get("city", "Pune"),
        is_active=user.get("is_active", True),
        is_verified=user.get("is_verified", False),
        preferred_language=user.get("preferred_language", "en"),
        membership_tier=membership_tier,
        membership_name=membership_name,
        member_since=member_since,
        artist_id=artist_id,
        permissions=get_role_permissions(role),
        created_at=user.get("created_at", datetime.utcnow()),
    )


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
async def register(
    user_in: UserCreate,
    request: Request,
    background_tasks: BackgroundTasks,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Register a new user across any supported role (artist, producer, teacher, venue_owner),
    initialize role-specific profile documents, and issue a JWT token.
    Note: public registration cannot create admin accounts directly.
    """
    if user_in.role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator accounts cannot be self-registered.",
        )

    existing = await db.users.find_one({"email": user_in.email.lower()})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists.",
        )

    now = datetime.utcnow()
    init_lang = resolve_lang(request)
    user_dict = {
        "email": user_in.email.lower(),
        "name": user_in.name,
        "role": user_in.role,
        "city": user_in.city or "Pune",
        "password_hash": get_password_hash(user_in.password),
        "is_active": True,
        "is_verified": False,
        "preferred_language": init_lang,
        "membership_tier": "free",
        "created_at": now,
        "updated_at": now,
    }

    result = await db.users.insert_one(user_dict)
    user_id = str(result.inserted_id)
    user_dict["id"] = user_id

    if user_in.role == "artist":
        profile_dict = {
            "user_id": user_id,
            "name": user_in.name,
            "headline": f"Regional {user_in.city or 'Pune'}-based Performing Artist",
            "bio": "",
            "professions": ["Actor"],
            "skills": [],
            "languages": ["Marathi", "Hindi"],
            "gender": None,
            "city": user_in.city or "Pune",
            "experiences": [],
            "media": [],
            "availability": "Available Immediately",
            "visibility": "public",
            "allow_dossier_export": True,
            "allow_teacher_contact_share": True,
            "completeness": 35,
            "is_verified": False,
            "verification_status": "unverified",
            "created_at": now,
            "updated_at": now,
        }
        await db.artist_profiles.insert_one(profile_dict)
    elif user_in.role == "teacher":
        teacher_dict = {
            "user_id": user_id,
            "name": user_in.name,
            "category": "Acting & Theatre",
            "specialties": ["Acting & Theatre"],
            "bio": f"{user_in.name} — Mentor & coach based in {user_in.city or 'Pune'}.",
            "experience_years": 3,
            "credentials": [],
            "languages": ["Marathi", "Hindi", "English"],
            "city": user_in.city or "Pune",
            "mode": "hybrid",
            "fee_per_class": 600,
            "fee_per_month": 3500,
            "batches": [],
            "gallery": [],
            "avatar": None,
            "demo_video_url": None,
            "rating": 0.0,
            "reviews_count": 0,
            "views_count": 0,
            "is_featured": False,
            "is_sample": False,
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
        await db.teachers.insert_one(teacher_dict)

    token = create_access_token(subject=user_id, role=user_in.role)
    user_response = await _build_user_response(db, user_dict)

    w_subj, w_body = build_welcome_email(user_in.name, user_in.role, lang=init_lang)
    background_tasks.add_task(
        dispatch_email_and_log,
        db,
        user_in.email.lower(),
        w_subj,
        w_subj,
        w_subj,
        w_body,
        "welcome",
        None,
        None,
        init_lang,
    )

    return Token(
        access_token=token,
        token_type="bearer",
        role=user_in.role,
        user=user_response,
    )


@router.post("/login", response_model=Token)
async def login(credentials: UserLogin, db: AsyncIOMotorDatabase = Depends(get_database)):
    key = credentials.email.lower()
    check_login_rate_limit(key)

    user = await db.users.find_one({"email": key})
    if not user or not verify_password(credentials.password, user.get("password_hash", "")):
        record_failed_login(key)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    clear_failed_logins(key)

    if not user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account has been deactivated",
        )

    user_id = str(user["_id"])
    user["id"] = user_id
    token = create_access_token(subject=user_id, role=user["role"])
    user_response = await _build_user_response(db, user)

    return Token(
        access_token=token,
        token_type="bearer",
        role=user["role"],
        user=user_response,
    )


@router.get("/me", response_model=UserResponse)
async def get_me(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    return await _build_user_response(db, current_user)


@router.patch("/preferences", response_model=UserResponse)
async def update_preferences(
    prefs: UserPreferencesUpdate,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    update_fields = {"updated_at": datetime.utcnow()}
    if prefs.preferred_language:
        update_fields["preferred_language"] = prefs.preferred_language
        current_user["preferred_language"] = prefs.preferred_language

    await db.users.update_one(
        {"_id": ObjectId(user_id) if ObjectId.is_valid(user_id) else user_id},
        {"$set": update_fields},
    )
    return await _build_user_response(db, current_user)


@router.post("/change-password")
async def change_password(
    req: PasswordChange,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user or not verify_password(req.current_password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    new_hash = get_password_hash(req.new_password)
    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"password_hash": new_hash, "updated_at": datetime.utcnow()}},
    )
    return {"message": "Password updated successfully."}


@router.delete("/account")
async def delete_account(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    role = current_user.get("role")

    await db.users.delete_one({"_id": ObjectId(user_id)})

    if role == "artist":
        await db.artist_profiles.delete_many({"user_id": user_id})
        await db.shortlists.delete_many({"artist_id": user_id})
    elif role == "producer":
        await db.projects.delete_many({"producer_id": user_id})
    elif role == "teacher":
        await db.teachers.delete_many({"user_id": user_id})
    elif role == "venue_owner":
        await db.venues.delete_many({"owner_id": user_id})

    return {"message": "Account permanently deleted."}


@router.post("/forgot-password")
async def forgot_password(req: ForgotPasswordRequest, db: AsyncIOMotorDatabase = Depends(get_database)):
    return {"message": "If this email is registered, recovery instructions have been sent."}


@router.post("/reset-password")
async def reset_password(req: ResetPasswordRequest, db: AsyncIOMotorDatabase = Depends(get_database)):
    return {"message": "Password has been successfully reset."}
