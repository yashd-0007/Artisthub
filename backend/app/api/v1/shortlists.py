import csv
import io
from datetime import datetime
from typing import List
from fpdf import FPDF
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_database
from app.schemas.shortlist import ShortlistCreate, ShortlistUpdate, ShortlistResponse
from app.api.deps import require_permission
from app.core.entitlements import check_and_enforce_entitlement, get_user_subscription

router = APIRouter()


@router.post("/", response_model=ShortlistResponse, status_code=status.HTTP_201_CREATED)
async def add_artist_to_shortlist(
    shortlist_in: ShortlistCreate,
    current_user: dict = Depends(require_permission("shortlist:manage_own")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    await check_and_enforce_entitlement(db, current_user, "add_shortlist", extra={"role_id": shortlist_in.role_id})

    a_query = {"_id": ObjectId(shortlist_in.artist_id)} if ObjectId.is_valid(shortlist_in.artist_id) else {"_id": shortlist_in.artist_id}
    artist = await db.artist_profiles.find_one(a_query)
    if not artist:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artist profile not found")

    now = datetime.utcnow()
    shortlist_dict = {
        "role_id": shortlist_in.role_id,
        "artist_id": shortlist_in.artist_id,
        "status": shortlist_in.status,
        "notes": shortlist_in.notes or "",
        "created_at": now,
        "updated_at": now,
    }

    await db.shortlists.update_one(
        {"role_id": shortlist_in.role_id, "artist_id": shortlist_in.artist_id},
        {"$set": shortlist_dict},
        upsert=True,
    )

    count = await db.shortlists.count_documents({"role_id": shortlist_in.role_id})
    r_query = {"_id": ObjectId(shortlist_in.role_id)} if ObjectId.is_valid(shortlist_in.role_id) else {"_id": shortlist_in.role_id}
    await db.roles.update_one(r_query, {"$set": {"shortlisted_count": count}})

    record = await db.shortlists.find_one({"role_id": shortlist_in.role_id, "artist_id": shortlist_in.artist_id})
    record["id"] = str(record["_id"])
    record["artist_name"] = artist.get("name")
    record["artist_city"] = artist.get("city")
    record["artist_avatar"] = artist.get("avatar") or (artist.get("media", [{}])[0].get("url") if artist.get("media") else None)
    record["artist_professions"] = artist.get("professions", [])

    return ShortlistResponse(**record)


@router.get("/roles/{role_id}", response_model=List[ShortlistResponse])
async def get_role_shortlists(
    role_id: str,
    current_user: dict = Depends(require_permission("shortlist:manage_own")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    cursor = db.shortlists.find({"role_id": role_id}).sort("updated_at", -1)
    results = []

    async for item in cursor:
        item["id"] = str(item["_id"])
        a_query = {"_id": ObjectId(item["artist_id"])} if ObjectId.is_valid(item["artist_id"]) else {"_id": item["artist_id"]}
        artist = await db.artist_profiles.find_one(a_query)
        if artist:
            item["artist_name"] = artist.get("name")
            item["artist_city"] = artist.get("city")
            item["artist_avatar"] = artist.get("avatar") or (artist.get("media", [{}])[0].get("url") if artist.get("media") else None)
            item["artist_professions"] = artist.get("professions", [])
        results.append(ShortlistResponse(**item))

    return results


@router.get("/roles/{role_id}/dossier")
async def export_role_talent_dossier(
    role_id: str,
    format: str = Query("pdf", pattern="^(pdf|csv)$"),
    current_user: dict = Depends(require_permission("shortlist:export_dossier")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Exports a Producer Talent Dossier (PDF/CSV) of shortlisted artists for a role.
    Watermarked with the production name. Includes ONLY artists who consented (allow_dossier_export=True).
    """
    user_id = str(current_user["id"])
    if current_user.get("role") == "producer":
        sub = await get_user_subscription(db, user_id, "producer")
        if not sub.get("entitlements", {}).get("export_shortlist", False):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Talent Dossier export is available on Producer Pro and Studio Suite plans.",
            )

    r_query = {"_id": ObjectId(role_id)} if ObjectId.is_valid(role_id) else {"_id": role_id}
    role_doc = await db.roles.find_one(r_query)
    role_title = role_doc.get("title", "Casting Role") if role_doc else "Casting Role"
    project_title = "ArtistHub Production"
    if role_doc and role_doc.get("project_id"):
        p_id = role_doc["project_id"]
        p_doc = await db.projects.find_one({"_id": ObjectId(p_id) if ObjectId.is_valid(p_id) else p_id})
        if p_doc:
            project_title = p_doc.get("title", project_title)

    cursor = db.shortlists.find({"role_id": role_id}).sort("updated_at", -1)
    rows = []
    skipped_opt_out = 0
    async for item in cursor:
        a_query = {"_id": ObjectId(item["artist_id"])} if ObjectId.is_valid(item["artist_id"]) else {"_id": item["artist_id"]}
        artist = await db.artist_profiles.find_one(a_query)
        if not artist:
            continue
        if not artist.get("allow_dossier_export", True):
            skipped_opt_out += 1
            continue
        rows.append({
            "name": artist.get("name", ""),
            "stage": item.get("status", "Considering"),
            "city": artist.get("city", ""),
            "professions": ", ".join(artist.get("professions", [])),
            "languages": ", ".join(artist.get("languages", [])),
            "skills": ", ".join(artist.get("skills", [])[:6]),
            "availability": artist.get("availability", ""),
            "notes": item.get("notes", ""),
        })

    watermark = f"CONFIDENTIAL CASTING DOSSIER - {project_title.upper()} ({role_title})"

    if format == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([f"# {watermark}"])
        writer.writerow(["Name", "Stage", "City", "Professions", "Languages", "Skills", "Availability", "Casting Notes"])
        for r in rows:
            writer.writerow([r["name"], r["stage"], r["city"], r["professions"], r["languages"], r["skills"], r["availability"], r["notes"]])
        return Response(
            content=buf.getvalue().encode("utf-8"),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="dossier_{role_id}.csv"'},
        )

    # PDF generation with diagonal/header watermark
    pdf = FPDF()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)

    # Watermark banner
    pdf.set_fill_color(91, 26, 36)
    pdf.rect(0, 0, 210, 28, "F")
    pdf.set_text_color(245, 235, 221)
    pdf.set_font("Helvetica", "B", 15)
    pdf.set_xy(14, 7)
    pdf.cell(0, 8, f"ArtistHub Talent Dossier: {project_title}", ln=True)
    pdf.set_font("Helvetica", "", 9)
    pdf.set_x(14)
    pdf.cell(0, 6, f"Role: {role_title}  |  Watermarked for {current_user.get('name')}  |  Consented Candidates Only", ln=True)

    pdf.ln(12)
    pdf.set_text_color(180, 95, 10)
    pdf.set_font("Helvetica", "B", 9)
    pdf.cell(0, 6, watermark, ln=True)
    if skipped_opt_out:
        pdf.set_text_color(107, 98, 88)
        pdf.set_font("Helvetica", "I", 8)
        pdf.cell(0, 5, f"Note: {skipped_opt_out} shortlisted artist(s) opted out of dossier exports and were excluded.", ln=True)
    pdf.ln(4)

    if not rows:
        pdf.set_text_color(28, 25, 23)
        pdf.set_font("Helvetica", "", 11)
        pdf.cell(0, 10, "No consented shortlisted artists found for this role yet.", ln=True)
    else:
        for idx, r in enumerate(rows, 1):
            pdf.set_fill_color(255, 251, 243)
            pdf.set_draw_color(227, 211, 174)
            pdf.set_text_color(28, 25, 23)
            pdf.set_font("Helvetica", "B", 11)
            pdf.cell(0, 8, f"{idx}. {r['name']}  [{r['stage']}]  -  {r['city']}", border="TLR", fill=True, ln=True)
            pdf.set_font("Helvetica", "", 9)
            pdf.set_text_color(107, 98, 88)
            pdf.multi_cell(0, 5, f"Craft: {r['professions']}  |  Languages: {r['languages']}\nSkills: {r['skills']}\nAvailability: {r['availability']}\nNotes: {r['notes'] or 'None'}", border="BLR")
            pdf.ln(3)

    out = pdf.output()
    pdf_bytes = bytes(out) if isinstance(out, (bytes, bytearray)) else out.encode("latin-1")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="dossier_{role_id}.pdf"'},
    )


@router.patch("/{shortlist_id}", response_model=ShortlistResponse)
async def update_shortlist_item(
    shortlist_id: str,
    update_in: ShortlistUpdate,
    current_user: dict = Depends(require_permission("shortlist:manage_own")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    s_query = {"_id": ObjectId(shortlist_id)} if ObjectId.is_valid(shortlist_id) else {"_id": shortlist_id}
    item = await db.shortlists.find_one(s_query)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shortlist record not found")

    update_fields = {"updated_at": datetime.utcnow()}
    if update_in.status is not None:
        update_fields["status"] = update_in.status
    if update_in.notes is not None:
        update_fields["notes"] = update_in.notes

    await db.shortlists.update_one(s_query, {"$set": update_fields})
    updated = await db.shortlists.find_one(s_query)
    updated["id"] = str(updated["_id"])

    a_query = {"_id": ObjectId(updated["artist_id"])} if ObjectId.is_valid(updated["artist_id"]) else {"_id": updated["artist_id"]}
    artist = await db.artist_profiles.find_one(a_query)
    if artist:
        updated["artist_name"] = artist.get("name")
        updated["artist_city"] = artist.get("city")
        updated["artist_avatar"] = artist.get("media", [{}])[0].get("url") if artist.get("media") else None
        updated["artist_professions"] = artist.get("professions", [])

    return ShortlistResponse(**updated)


@router.delete("/{shortlist_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_shortlist_item(
    shortlist_id: str,
    current_user: dict = Depends(require_permission("shortlist:manage_own")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    s_query = {"_id": ObjectId(shortlist_id)} if ObjectId.is_valid(shortlist_id) else {"_id": shortlist_id}
    item = await db.shortlists.find_one(s_query)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shortlist record not found")

    role_id = item["role_id"]
    await db.shortlists.delete_one(s_query)

    count = await db.shortlists.count_documents({"role_id": role_id})
    r_query = {"_id": ObjectId(role_id)} if ObjectId.is_valid(role_id) else {"_id": role_id}
    await db.roles.update_one(r_query, {"$set": {"shortlisted_count": count}})
