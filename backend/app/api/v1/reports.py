from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.database import get_database
from app.schemas.report import ReportCreate, ReportResponse
from app.api.deps import get_current_user
from motor.motor_asyncio import AsyncIOMotorDatabase

router = APIRouter()

@router.post("/", response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
async def submit_report(
    report_in: ReportCreate,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Submits a community safety or authenticity report on an artist profile,
    project listing, or inappropriate message.
    """
    reporter_id = str(current_user["id"])
    now = datetime.utcnow()

    report_dict = {
        "reporter_id": reporter_id,
        "reported_entity_type": report_in.reported_entity_type,
        "reported_entity_id": report_in.reported_entity_id,
        "reason": report_in.reason,
        "status": "pending",
        "admin_notes": "",
        "created_at": now,
        "updated_at": now
    }

    res = await db.reports.insert_one(report_dict)
    report_dict["id"] = str(res.inserted_id)

    return ReportResponse(**report_dict)
