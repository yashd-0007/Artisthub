from typing import List, Callable, Optional
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import settings
from app.core.security import decode_access_token
from app.core.database import get_database
from app.core.permissions import has_permission

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/login",
    auto_error=True,
)

oauth2_scheme_optional = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/login",
    auto_error=False,
)


async def _resolve_user_from_token(token: Optional[str], db: AsyncIOMotorDatabase) -> Optional[dict]:
    if not token or db is None:
        return None
    payload = decode_access_token(token)
    if payload is None:
        return None
    user_id: Optional[str] = payload.get("sub")
    if not user_id:
        return None
    try:
        query = {"_id": ObjectId(user_id)} if ObjectId.is_valid(user_id) else {"_id": user_id}
        user = await db.users.find_one(query)
    except Exception:
        user = await db.users.find_one({"_id": user_id})
    if not user:
        return None
    user["id"] = str(user["_id"])
    return user


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncIOMotorDatabase = Depends(get_database),
) -> dict:
    """
    Decodes the JWT bearer token, checks signature, and retrieves the
    corresponding active user from the database.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate authentication credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is not initialized",
        )

    user = await _resolve_user_from_token(token, db)
    if user is None:
        raise credentials_exception

    if not user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account has been deactivated",
        )

    return user


async def get_optional_current_user(
    token: Optional[str] = Depends(oauth2_scheme_optional),
    db: AsyncIOMotorDatabase = Depends(get_database),
) -> Optional[dict]:
    """Returns the active user if a valid Bearer token is present, else None."""
    user = await _resolve_user_from_token(token, db)
    if user and not user.get("is_active", True):
        return None
    return user


def require_role(allowed_roles: List[str]) -> Callable:
    """
    Factory dependency to enforce role-based access control (RBAC).
    """
    async def role_checker(current_user: dict = Depends(get_current_user)) -> dict:
        user_role = current_user.get("role")
        if user_role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access forbidden: requires one of {allowed_roles} roles. Your role is '{user_role}'.",
            )
        return current_user

    return role_checker


def require_permission(permission: str) -> Callable:
    """
    Factory dependency enforcing the central PERMISSION_MATRIX.
    """
    async def permission_checker(current_user: dict = Depends(get_current_user)) -> dict:
        user_role = current_user.get("role")
        if not has_permission(user_role, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access forbidden: missing permission '{permission}' for role '{user_role}'.",
            )
        return current_user

    return permission_checker
