import os
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.core.config import settings
from app.core.database import get_database
from app.core.entitlements import check_and_enforce_entitlement
from app.api.deps import get_current_user

router = APIRouter()

# Max file sizes in bytes
MAX_IMAGE_SIZE = 10 * 1024 * 1024       # 10MB
MAX_VIDEO_SIZE = 100 * 1024 * 1024      # 100MB
MAX_DOC_SIZE = 10 * 1024 * 1024         # 10MB

ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]
ALLOWED_VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"]
ALLOWED_DOC_TYPES = ["application/pdf"]

# Local uploads fallback directory
LOCAL_UPLOADS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../uploads"))
os.makedirs(LOCAL_UPLOADS_DIR, exist_ok=True)

@router.post("/upload")
async def upload_media_file(
    file: UploadFile = File(...),
    media_type: str = Form("image"), # "image", "video", "resume"
    title: Optional[str] = Form(""),
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Validates file format, checks subscription plan quotas, and uploads to Cloudinary or local disk.
    """
    # 0. Enforce subscription plan entitlements
    if media_type == "image":
        await check_and_enforce_entitlement(db, current_user, "upload_image")
    elif media_type == "video":
        await check_and_enforce_entitlement(db, current_user, "upload_video")
    elif media_type == "resume":
        await check_and_enforce_entitlement(db, current_user, "upload_resume")

    content_type = file.content_type
    
    # 1. Type validation
    if media_type == "image":
        if content_type not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid image format '{content_type}'. Allowed: JPEG, PNG, WEBP."
            )
        max_size = MAX_IMAGE_SIZE
    elif media_type == "video":
        if content_type not in ALLOWED_VIDEO_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid video format '{content_type}'. Allowed: MP4, MOV, WEBM."
            )
        max_size = MAX_VIDEO_SIZE
    elif media_type == "resume":
        if content_type not in ALLOWED_DOC_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid document format '{content_type}'. Resumes must be in PDF format."
            )
        max_size = MAX_DOC_SIZE
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported media_type: '{media_type}'"
        )

    # Read and check size
    file_bytes = await file.read()
    if len(file_bytes) > max_size:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {max_size // (1024 * 1024)}MB."
        )

    # 2. Upload to Cloudinary if configured
    if settings.CLOUDINARY_CLOUD_NAME and settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET:
        try:
            import cloudinary
            import cloudinary.uploader
            cloudinary.config(
                cloud_name=settings.CLOUDINARY_CLOUD_NAME,
                api_key=settings.CLOUDINARY_API_KEY,
                api_secret=settings.CLOUDINARY_API_SECRET,
                secure=True
            )
            upload_resource_type = "video" if media_type == "video" else ("raw" if media_type == "resume" else "image")
            result = cloudinary.uploader.upload(
                file_bytes,
                folder=f"artisthub/{current_user['id']}/{media_type}",
                resource_type=upload_resource_type
            )
            return {
                "url": result.get("secure_url"),
                "thumbnail_url": result.get("secure_url") if media_type == "image" else None,
                "public_id": result.get("public_id"),
                "type": media_type,
                "title": title or file.filename,
                "format": result.get("format"),
                "bytes": len(file_bytes)
            }
        except Exception as e:
            # If Cloudinary fails, log and fallback to local file serving
            pass

    # 3. Fallback to local storage
    ext = os.path.splitext(file.filename)[1] or (".pdf" if media_type == "resume" else ".jpg")
    unique_filename = f"{uuid.uuid4()}{ext}"
    target_path = os.path.join(LOCAL_UPLOADS_DIR, unique_filename)
    
    with open(target_path, "wb") as f:
        f.write(file_bytes)

    # Generate accessible local URL
    local_url = f"/uploads/{unique_filename}"
    return {
        "url": local_url,
        "thumbnail_url": local_url if media_type == "image" else None,
        "public_id": unique_filename,
        "type": media_type,
        "title": title or file.filename,
        "bytes": len(file_bytes)
    }
