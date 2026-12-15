"""
Producer Management & Production Tracking System API.
Provides production-isolated CRUD, financial calculations, artist scheduling
conflict detection, venue overlap prevention, crew, tasks, documents, calendar,
global quick search, and CSV/PDF report exports.
"""
from datetime import datetime
from typing import Optional, List, Dict, Any
import csv
import io
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel, Field

from app.core.database import get_database
from app.api.deps import require_role

router = APIRouter()

EXPENSE_CATEGORIES = [
    "Artist payments",
    "Director fees",
    "Cinematographer fees",
    "Crew payments",
    "Venue rentals",
    "Equipment rentals",
    "Travel expenses",
    "Accommodation",
    "Food and catering",
    "Costumes and makeup",
    "Set design and props",
    "Transportation",
    "Post-production expenses",
    "Marketing and promotion",
    "Miscellaneous expenses",
]


def _oid(val: str):
    return ObjectId(val) if ObjectId.is_valid(val) else val


def _ser(doc: dict) -> dict:
    if not doc:
        return doc
    out = {**doc, "id": str(doc["_id"])}
    out.pop("_id", None)
    return out


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------

class ProductionCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    production_type: str = "Film"
    description: str = ""
    production_house: str = ""
    director_name: str = ""
    start_date: str = ""
    expected_completion_date: str = ""
    status: str = "Planning"
    estimated_budget: float = Field(0, ge=0)
    location: str = "Mumbai"
    notes: str = ""


class CastMemberCreate(BaseModel):
    production_id: str
    artist_name: str = Field(..., min_length=2)
    artist_id: Optional[str] = None
    avatar: Optional[str] = None
    contact: str = ""
    role_name: str = Field(..., min_length=1)
    category: str = "Actor"
    contract_status: str = "Active"
    agreed_fee: float = Field(0, ge=0)
    payment_due_date: str = ""


class PaymentRecordCreate(BaseModel):
    amount: float = Field(..., gt=0)
    payment_date: str
    payment_method: str = "Bank Transfer"
    reference_id: str = ""
    notes: str = ""


class ScheduleCreate(BaseModel):
    production_id: str
    artist_name: str = Field(..., min_length=2)
    artist_id: Optional[str] = None
    shoot_date: str
    reporting_time: str = "07:00"
    call_time: str = "07:30"
    start_time: str = "08:00"
    end_time: str = "18:00"
    location: str = ""
    scene_numbers: str = ""
    character: str = ""
    status: str = "Scheduled"
    special_instructions: str = ""
    notes: str = ""


class AvailabilityCreate(BaseModel):
    artist_name: str
    artist_id: Optional[str] = None
    date: str
    status: str = "available"  # available | unavailable | confirmed | tentative | leave
    notes: str = ""


class VenueOpsCreate(BaseModel):
    production_id: str
    name: str = Field(..., min_length=2)
    venue_type: str = "Studio"
    address: str = ""
    contact_person: str = ""
    phone: str = ""
    capacity: int = Field(50, ge=1)
    facilities: str = ""
    restrictions: str = ""
    booking_start_date: str = ""
    booking_end_date: str = ""
    booking_status: str = "Pending"  # Pending | Confirmed | Cancelled
    booking_reference: str = ""
    total_cost: float = Field(0, ge=0)
    advance_paid: float = Field(0, ge=0)
    payment_due_date: str = ""
    rental_charges: float = Field(0, ge=0)
    security_deposit: float = Field(0, ge=0)
    electricity_charges: float = Field(0, ge=0)
    equipment_charges: float = Field(0, ge=0)
    cleaning_charges: float = Field(0, ge=0)
    additional_expenses: float = Field(0, ge=0)


class ExpenseCreate(BaseModel):
    production_id: str
    category: str = "Miscellaneous expenses"
    description: str = Field(..., min_length=2)
    amount: float = Field(..., gt=0)
    payment_date: str
    payment_method: str = "UPI"
    paid_to: str = ""
    reference_id: str = ""
    receipt_url: str = ""
    notes: str = ""


class CrewCreate(BaseModel):
    production_id: str
    name: str = Field(..., min_length=2)
    role: str = "Assistant Director"
    contact: str = ""
    responsibilities: str = ""
    agreed_fee: float = Field(0, ge=0)
    amount_paid: float = Field(0, ge=0)
    availability: str = "Available"


class TaskCreate(BaseModel):
    production_id: str
    title: str = Field(..., min_length=2)
    description: str = ""
    assigned_to: str = ""
    priority: str = "Medium"  # Low | Medium | High | Urgent
    due_date: str = ""
    status: str = "Pending"  # Pending | In Progress | Completed


class DocumentCreate(BaseModel):
    production_id: str
    title: str = Field(..., min_length=2)
    doc_type: str = "Contract"
    entity_type: str = "production"
    entity_name: str = ""
    file_url: str = ""
    notes: str = ""


# ---------------------------------------------------------------------------
# Overview & Productions
# ---------------------------------------------------------------------------

@router.get("/overview")
async def get_production_overview(
    production_id: Optional[str] = Query(None),
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    pid = str(current_user["id"])
    prod_q: Dict[str, Any] = {"producer_id": pid}
    if production_id:
        prod_q["_id"] = _oid(production_id)

    productions = [_ser(d) async for d in db.projects.find({"producer_id": pid}).sort("created_at", -1)]

    scope_q: Dict[str, Any] = {"producer_id": pid}
    if production_id:
        scope_q["production_id"] = production_id

    cast_list = [_ser(d) async for d in db.production_cast.find(scope_q)]
    schedules = [_ser(d) async for d in db.production_schedules.find(scope_q).sort("shoot_date", 1)]
    venues = [_ser(d) async for d in db.production_venues.find(scope_q)]
    expenses = [_ser(d) async for d in db.production_expenses.find(scope_q).sort("payment_date", -1)]
    crew = [_ser(d) async for d in db.production_crew.find(scope_q)]
    tasks = [_ser(d) async for d in db.production_tasks.find(scope_q).sort("due_date", 1)]
    documents = [_ser(d) async for d in db.production_documents.find(scope_q).sort("created_at", -1)]

    filtered_prods = [p for p in productions if not production_id or p["id"] == production_id]
    total_budget = sum(float(p.get("estimated_budget") or 0) for p in filtered_prods)
    total_artist_agreed = sum(float(c.get("agreed_fee") or 0) for c in cast_list)
    total_artist_paid = sum(float(c.get("total_paid") or 0) for c in cast_list)
    total_artist_outstanding = sum(float(c.get("remaining_balance") or 0) for c in cast_list)
    total_venue_cost = sum(float(v.get("total_venue_expenditure") or v.get("total_cost") or 0) for v in venues)
    total_venue_paid = sum(float(v.get("advance_paid") or 0) for v in venues)
    total_expenses_only = sum(float(e.get("amount") or 0) for e in expenses)
    total_crew_paid = sum(float(cr.get("amount_paid") or 0) for cr in crew)

    total_expenditure = total_artist_paid + total_venue_paid + total_expenses_only + total_crew_paid
    remaining_budget = total_budget - total_expenditure
    utilization_pct = round((total_expenditure / total_budget * 100), 1) if total_budget > 0 else 0.0

    today_str = datetime.utcnow().strftime("%Y-%m-%d")
    upcoming_shoots = [s for s in schedules if (s.get("shoot_date") or "") >= today_str][:8]
    pending_payments = [c for c in cast_list if float(c.get("remaining_balance") or 0) > 0]
    pending_tasks = [t for t in tasks if t.get("status") != "Completed"]
    upcoming_venues = [v for v in venues if v.get("booking_status") != "Cancelled" and (v.get("booking_end_date") or today_str) >= today_str]

    # Conflict & overdue alerts
    alerts = []
    for t in pending_tasks:
        if t.get("due_date") and t["due_date"] < today_str:
            alerts.append({"type": "overdue_task", "message": f"Overdue task: {t['title']} (due {t['due_date']})", "severity": "high"})
    for c in pending_payments:
        if c.get("payment_due_date") and c["payment_due_date"] <= today_str:
            alerts.append({"type": "payment_due", "message": f"Payment due for {c['artist_name']}: ₹{c['remaining_balance']:,.0f}", "severity": "high"})

    # Expense breakdown by category
    by_category: Dict[str, float] = {}
    for e in expenses:
        cat = e.get("category") or "Miscellaneous expenses"
        by_category[cat] = by_category.get(cat, 0.0) + float(e.get("amount") or 0)
    if total_artist_paid > 0:
        by_category["Artist payments"] = by_category.get("Artist payments", 0.0) + total_artist_paid
    if total_venue_paid > 0:
        by_category["Venue rentals"] = by_category.get("Venue rentals", 0.0) + total_venue_paid
    if total_crew_paid > 0:
        by_category["Crew payments"] = by_category.get("Crew payments", 0.0) + total_crew_paid

    return {
        "summary": {
            "total_active_productions": len([p for p in filtered_prods if p.get("status") != "Completed"]),
            "total_productions": len(filtered_prods),
            "total_cast_members": len(cast_list),
            "total_crew_members": len(crew),
            "total_budget": total_budget,
            "total_amount_paid": total_artist_paid + total_venue_paid + total_crew_paid,
            "total_outstanding_payments": total_artist_outstanding + sum(max(0.0, float(v.get("total_cost") or 0) - float(v.get("advance_paid") or 0)) for v in venues),
            "total_production_expenses": total_expenditure,
            "remaining_budget": remaining_budget,
            "budget_utilization_pct": utilization_pct,
            "upcoming_shoot_dates": len(upcoming_shoots),
            "pending_tasks": len(pending_tasks),
            "upcoming_venue_bookings": len(upcoming_venues),
        },
        "productions": productions,
        "cast": cast_list,
        "schedules": schedules,
        "upcoming_shoots": upcoming_shoots,
        "venues": venues,
        "expenses": expenses,
        "expense_by_category": [{"category": k, "amount": v} for k, v in by_category.items()],
        "crew": crew,
        "tasks": tasks,
        "documents": documents,
        "pending_payments": pending_payments,
        "alerts": alerts,
    }


@router.post("/productions", status_code=status.HTTP_201_CREATED)
async def create_production(
    payload: ProductionCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    now = datetime.utcnow()
    doc = {
        **payload.model_dump(),
        "producer_id": str(current_user["id"]),
        "producer_name": current_user.get("name", "Producer"),
        "roles": [],
        "created_at": now,
        "updated_at": now,
    }
    res = await db.projects.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    return doc


# ---------------------------------------------------------------------------
# Cast & Partial Payments
# ---------------------------------------------------------------------------

@router.post("/cast", status_code=status.HTTP_201_CREATED)
async def add_cast_member(
    payload: CastMemberCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    doc = {
        **payload.model_dump(),
        "producer_id": str(current_user["id"]),
        "total_paid": 0.0,
        "remaining_balance": float(payload.agreed_fee),
        "payment_status": "Unpaid" if payload.agreed_fee > 0 else "Fully Paid",
        "payment_history": [],
        "created_at": datetime.utcnow(),
    }
    res = await db.production_cast.insert_one(doc)
    return _ser({**doc, "_id": res.inserted_id})


@router.post("/cast/{cast_id}/payments")
async def record_cast_payment(
    cast_id: str,
    payload: PaymentRecordCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    pid = str(current_user["id"])
    cast_doc = await db.production_cast.find_one({"_id": _oid(cast_id), "producer_id": pid})
    if not cast_doc:
        raise HTTPException(status_code=404, detail="Cast member not found")

    if payload.reference_id:
        dup = any(p.get("reference_id") == payload.reference_id for p in cast_doc.get("payment_history", []))
        if dup:
            raise HTTPException(status_code=409, detail="Duplicate payment reference ID")

    tx = {
        "tx_id": str(ObjectId()),
        "amount": float(payload.amount),
        "payment_date": payload.payment_date,
        "payment_method": payload.payment_method,
        "reference_id": payload.reference_id,
        "notes": payload.notes,
        "recorded_at": datetime.utcnow().isoformat(),
    }
    history = list(cast_doc.get("payment_history", [])) + [tx]
    total_paid = sum(float(p["amount"]) for p in history)
    agreed = float(cast_doc.get("agreed_fee") or 0)
    remaining = max(0.0, agreed - total_paid)
    p_status = "Fully Paid" if remaining <= 0 and agreed > 0 else ("Partially Paid" if total_paid > 0 else "Unpaid")

    await db.production_cast.update_one(
        {"_id": cast_doc["_id"]},
        {"$set": {
            "payment_history": history,
            "total_paid": total_paid,
            "remaining_balance": remaining,
            "payment_status": p_status,
            "updated_at": datetime.utcnow(),
        }},
    )
    updated = await db.production_cast.find_one({"_id": cast_doc["_id"]})
    return _ser(updated)


# ---------------------------------------------------------------------------
# Shooting Schedules & Conflict Detection
# ---------------------------------------------------------------------------

@router.post("/schedules", status_code=status.HTTP_201_CREATED)
async def create_schedule(
    payload: ScheduleCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    pid = str(current_user["id"])
    # Detect conflict for same artist on same shoot_date
    conflict = await db.production_schedules.find_one({
        "producer_id": pid,
        "shoot_date": payload.shoot_date,
        "status": {"$ne": "Cancelled"},
        "$or": [
            {"artist_name": {"$regex": f"^{payload.artist_name}$", "$options": "i"}},
            *([{"artist_id": payload.artist_id}] if payload.artist_id else []),
        ],
    })
    if conflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Schedule conflict: {payload.artist_name} is already scheduled on {payload.shoot_date} ({conflict.get('start_time')}-{conflict.get('end_time')} at {conflict.get('location') or 'set'}).",
        )

    doc = {
        **payload.model_dump(),
        "producer_id": pid,
        "history": [{"action": "created", "at": datetime.utcnow().isoformat()}],
        "created_at": datetime.utcnow(),
    }
    res = await db.production_schedules.insert_one(doc)
    return _ser({**doc, "_id": res.inserted_id})


@router.post("/availability", status_code=status.HTTP_201_CREATED)
async def set_artist_availability(
    payload: AvailabilityCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    pid = str(current_user["id"])
    doc = {**payload.model_dump(), "producer_id": pid, "updated_at": datetime.utcnow()}
    await db.production_availability.update_one(
        {"producer_id": pid, "artist_name": payload.artist_name, "date": payload.date},
        {"$set": doc},
        upsert=True,
    )
    return doc


@router.get("/availability")
async def list_artist_availability(
    artist_name: Optional[str] = Query(None),
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    q: Dict[str, Any] = {"producer_id": str(current_user["id"])}
    if artist_name:
        q["artist_name"] = {"$regex": artist_name, "$options": "i"}
    return {"items": [_ser(d) async for d in db.production_availability.find(q).sort("date", 1)]}


# ---------------------------------------------------------------------------
# Venues & Overlap Prevention
# ---------------------------------------------------------------------------

@router.post("/venues", status_code=status.HTTP_201_CREATED)
async def create_production_venue(
    payload: VenueOpsCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    pid = str(current_user["id"])
    if payload.booking_start_date and payload.booking_end_date and payload.booking_status != "Cancelled":
        overlap = await db.production_venues.find_one({
            "producer_id": pid,
            "name": {"$regex": f"^{payload.name}$", "$options": "i"},
            "booking_status": "Confirmed",
            "booking_start_date": {"$lte": payload.booking_end_date},
            "booking_end_date": {"$gte": payload.booking_start_date},
        })
        if overlap:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Double booking prevented: {payload.name} already has a confirmed booking overlapping {payload.booking_start_date} to {payload.booking_end_date}.",
            )

    total_exp = (
        float(payload.rental_charges)
        + float(payload.security_deposit)
        + float(payload.electricity_charges)
        + float(payload.equipment_charges)
        + float(payload.cleaning_charges)
        + float(payload.additional_expenses)
    )
    if total_exp == 0:
        total_exp = float(payload.total_cost)
    remaining_venue = max(0.0, float(payload.total_cost or total_exp) - float(payload.advance_paid))

    doc = {
        **payload.model_dump(),
        "producer_id": pid,
        "total_venue_expenditure": total_exp,
        "remaining_payment": remaining_venue,
        "created_at": datetime.utcnow(),
    }
    res = await db.production_venues.insert_one(doc)
    return _ser({**doc, "_id": res.inserted_id})


# ---------------------------------------------------------------------------
# Expenses, Crew, Tasks, Documents
# ---------------------------------------------------------------------------

@router.post("/expenses", status_code=status.HTTP_201_CREATED)
async def add_expense(
    payload: ExpenseCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    doc = {**payload.model_dump(), "producer_id": str(current_user["id"]), "created_at": datetime.utcnow()}
    res = await db.production_expenses.insert_one(doc)
    return _ser({**doc, "_id": res.inserted_id})


@router.post("/crew", status_code=status.HTTP_201_CREATED)
async def add_crew_member(
    payload: CrewCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    remaining = max(0.0, float(payload.agreed_fee) - float(payload.amount_paid))
    doc = {
        **payload.model_dump(),
        "producer_id": str(current_user["id"]),
        "remaining_balance": remaining,
        "created_at": datetime.utcnow(),
    }
    res = await db.production_crew.insert_one(doc)
    return _ser({**doc, "_id": res.inserted_id})


@router.post("/tasks", status_code=status.HTTP_201_CREATED)
async def add_task(
    payload: TaskCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    doc = {**payload.model_dump(), "producer_id": str(current_user["id"]), "created_at": datetime.utcnow()}
    res = await db.production_tasks.insert_one(doc)
    return _ser({**doc, "_id": res.inserted_id})


@router.patch("/tasks/{task_id}")
async def update_task_status(
    task_id: str,
    status_val: str = Query(..., alias="status"),
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    res = await db.production_tasks.update_one(
        {"_id": _oid(task_id), "producer_id": str(current_user["id"])},
        {"$set": {"status": status_val, "updated_at": datetime.utcnow()}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"status": status_val}


@router.post("/documents", status_code=status.HTTP_201_CREATED)
async def add_document(
    payload: DocumentCreate,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    doc = {**payload.model_dump(), "producer_id": str(current_user["id"]), "created_at": datetime.utcnow()}
    res = await db.production_documents.insert_one(doc)
    return _ser({**doc, "_id": res.inserted_id})


# ---------------------------------------------------------------------------
# Unified Calendar, Quick Search & CSV/Excel Report Export
# ---------------------------------------------------------------------------

@router.get("/calendar")
async def get_production_calendar(
    production_id: Optional[str] = Query(None),
    event_type: Optional[str] = Query(None),
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    pid = str(current_user["id"])
    q: Dict[str, Any] = {"producer_id": pid}
    if production_id:
        q["production_id"] = production_id

    events = []
    async for s in db.production_schedules.find(q):
        events.append({
            "id": str(s["_id"]),
            "date": s.get("shoot_date"),
            "title": f"Shoot: {s.get('artist_name')} ({s.get('character') or 'Cast'})",
            "event_type": "shoot",
            "location": s.get("location"),
            "production_id": s.get("production_id"),
        })
    async for v in db.production_venues.find(q):
        if v.get("booking_start_date"):
            events.append({
                "id": str(v["_id"]),
                "date": v.get("booking_start_date"),
                "title": f"Venue: {v.get('name')} ({v.get('booking_status')})",
                "event_type": "venue",
                "location": v.get("address"),
                "production_id": v.get("production_id"),
            })
    async for t in db.production_tasks.find(q):
        if t.get("due_date"):
            events.append({
                "id": str(t["_id"]),
                "date": t.get("due_date"),
                "title": f"Task: {t.get('title')} [{t.get('priority')}]",
                "event_type": "task",
                "production_id": t.get("production_id"),
            })

    if event_type and event_type != "all":
        events = [e for e in events if e["event_type"] == event_type]
    events.sort(key=lambda x: x.get("date") or "")
    return {"events": events}


@router.get("/search")
async def quick_search_production_ops(
    q: str = Query(..., min_length=1),
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    pid = str(current_user["id"])
    rx = {"$regex": q.strip(), "$options": "i"}
    cast_hits = [_ser(d) async for d in db.production_cast.find({"producer_id": pid, "$or": [{"artist_name": rx}, {"role_name": rx}]}).limit(10)]
    venue_hits = [_ser(d) async for d in db.production_venues.find({"producer_id": pid, "name": rx}).limit(10)]
    crew_hits = [_ser(d) async for d in db.production_crew.find({"producer_id": pid, "$or": [{"name": rx}, {"role": rx}]}).limit(10)]
    expense_hits = [_ser(d) async for d in db.production_expenses.find({"producer_id": pid, "$or": [{"description": rx}, {"paid_to": rx}, {"reference_id": rx}]}).limit(10)]
    prod_hits = [_ser(d) async for d in db.projects.find({"producer_id": pid, "title": rx}).limit(10)]
    return {
        "cast": cast_hits,
        "venues": venue_hits,
        "crew": crew_hits,
        "expenses": expense_hits,
        "productions": prod_hits,
    }


@router.get("/reports/export")
async def export_production_report_csv(
    report_type: str = Query("artist_payments"),
    production_id: Optional[str] = Query(None),
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    pid = str(current_user["id"])
    q: Dict[str, Any] = {"producer_id": pid}
    if production_id:
        q["production_id"] = production_id

    buf = io.StringIO()
    writer = csv.writer(buf)

    if report_type == "expenses":
        writer.writerow(["Date", "Category", "Description", "Paid To", "Method", "Reference", "Amount (INR)"])
        async for e in db.production_expenses.find(q).sort("payment_date", -1):
            writer.writerow([e.get("payment_date"), e.get("category"), e.get("description"), e.get("paid_to"), e.get("payment_method"), e.get("reference_id"), e.get("amount")])
    else:
        writer.writerow(["Artist", "Role", "Agreed Fee", "Total Paid", "Remaining Balance", "Due Date", "Status"])
        async for c in db.production_cast.find(q):
            writer.writerow([c.get("artist_name"), c.get("role_name"), c.get("agreed_fee"), c.get("total_paid"), c.get("remaining_balance"), c.get("payment_due_date"), c.get("payment_status")])

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=artisthub_{report_type}_report.csv"},
    )
