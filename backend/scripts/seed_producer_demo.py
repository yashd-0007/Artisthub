"""
Idempotent Producer Management Demo Data Seeder.
Marks all seeded records with `is_demo: True` for the demo producer account
(`producer@auramotion.in`) so genuine user records are never touched.
"""
import os
from datetime import datetime
from bson import ObjectId
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))


def seed_producer_demo(reset: bool = True):
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    db_name = os.getenv("DATABASE_NAME", "artisthub")
    client = MongoClient(uri)
    db = client[db_name]

    producer = db.users.find_one({"email": "producer@auramotion.in"})
    if not producer:
        raise RuntimeError("Demo producer (producer@auramotion.in) not found in users collection.")
    pid = str(producer["_id"])
    now = datetime.utcnow()

    if reset:
        for coll in [
            "projects", "production_cast", "production_schedules",
            "production_availability", "production_venues",
            "production_expenses", "production_crew",
            "production_tasks", "production_documents",
        ]:
            db[coll].delete_many({"producer_id": pid, "is_demo": True})

    # 1. Productions (2)
    p1_id = str(db.projects.insert_one({
        "title": "Pune Diaries",
        "production_type": "Marathi Feature Film",
        "description": "A coming-of-age drama set across Pune's theatre circles and heritage wadas.",
        "production_house": "Aura Motion Pictures (DEMO)",
        "director_name": "Aditya Deshmukh",
        "start_date": "2026-12-01",
        "expected_completion_date": "2027-02-28",
        "status": "Production",
        "estimated_budget": 2500000.0,
        "location": "Pune, Maharashtra",
        "producer_id": pid,
        "producer_name": producer.get("name", "Rahul Kulkarni"),
        "roles": [{"id": str(ObjectId()), "title": "Lead Actor", "profession": "Actor", "status": "Open"}],
        "is_demo": True,
        "created_at": now,
        "updated_at": now,
    }).inserted_id)
    r1_id = str(db.roles.insert_one({
        "project_id": p1_id, "producer_id": pid, "title": "Lead Actor",
        "profession": "Actor", "requirement_text": "Marathi-speaking lead actor", "status": "Open",
        "is_demo": True, "created_at": now, "updated_at": now,
    }).inserted_id)
    sample_artist = db.artist_profiles.find_one({"visibility": "public", "is_test": {"$ne": True}})
    if sample_artist:
        db.shortlists.insert_one({
            "project_id": p1_id, "role_id": r1_id, "producer_id": pid,
            "artist_id": str(sample_artist["_id"]), "status": "Considering",
            "notes": "Demo shortlist entry", "is_demo": True, "created_at": now, "updated_at": now,
        })

    p2_id = str(db.projects.insert_one({
        "title": "The Last Performance",
        "production_type": "Short Film",
        "description": "An intimate backstage story of a veteran stage actor's final curtain call.",
        "production_house": "Aura Motion Pictures (DEMO)",
        "director_name": "Neha Joshi",
        "start_date": "2027-01-10",
        "expected_completion_date": "2027-02-15",
        "status": "Active Casting",
        "estimated_budget": 500000.0,
        "location": "Mumbai, Maharashtra",
        "producer_id": pid,
        "producer_name": producer.get("name", "Rahul Kulkarni"),
        "roles": [{"id": str(ObjectId()), "title": "Lead Actor", "profession": "Actor", "status": "Open"}],
        "is_demo": True,
        "created_at": now,
        "updated_at": now,
    }).inserted_id)
    db.roles.insert_one({
        "project_id": p2_id, "producer_id": pid, "title": "Veteran Stage Actor",
        "profession": "Actor", "requirement_text": "Senior theatre actor", "status": "Open",
        "is_demo": True, "created_at": now, "updated_at": now,
    })

    # 2. Cast & Partial Payments (8 artists)
    cast_records = [
        {
            "production_id": p1_id, "artist_name": "Aarav Patil", "role_name": "Lead Actor",
            "category": "Actor", "contact": "demo.aarav@artisthub.example", "contract_status": "Signed",
            "agreed_fee": 150000.0, "total_paid": 70000.0, "remaining_balance": 80000.0,
            "payment_due_date": "2026-12-25", "payment_status": "Partially Paid",
            "payment_history": [
                {"tx_id": str(ObjectId()), "amount": 30000.0, "payment_date": "2026-12-01", "payment_method": "Bank Transfer", "reference_id": "DEMO-ADV-001", "notes": "Signing Advance"},
                {"tx_id": str(ObjectId()), "amount": 40000.0, "payment_date": "2026-12-10", "payment_method": "UPI", "reference_id": "DEMO-PAY-002", "notes": "First Schedule Payment"},
            ],
        },
        {
            "production_id": p1_id, "artist_name": "Sneha Kulkarni", "role_name": "Lead Actress",
            "category": "Actor", "contact": "demo.sneha@artisthub.example", "contract_status": "Signed",
            "agreed_fee": 90000.0, "total_paid": 30000.0, "remaining_balance": 60000.0,
            "payment_due_date": "2026-12-28", "payment_status": "Partially Paid",
            "payment_history": [
                {"tx_id": str(ObjectId()), "amount": 30000.0, "payment_date": "2026-12-02", "payment_method": "UPI", "reference_id": "DEMO-ADV-003", "notes": "Advance"},
            ],
        },
        {
            "production_id": p1_id, "artist_name": "Rohan Deshmukh", "role_name": "Antagonist",
            "category": "Actor", "contact": "demo.rohan@artisthub.example", "contract_status": "Signed",
            "agreed_fee": 120000.0, "total_paid": 120000.0, "remaining_balance": 0.0,
            "payment_due_date": "2026-12-05", "payment_status": "Fully Paid",
            "payment_history": [
                {"tx_id": str(ObjectId()), "amount": 120000.0, "payment_date": "2026-12-05", "payment_method": "NEFT", "reference_id": "DEMO-FULL-004", "notes": "Full Settlement"},
            ],
        },
        {
            "production_id": p1_id, "artist_name": "Meera Joshi", "role_name": "Supporting Actor",
            "category": "Actor", "contact": "demo.meera@artisthub.example", "contract_status": "Pending Signature",
            "agreed_fee": 60000.0, "total_paid": 0.0, "remaining_balance": 60000.0,
            "payment_due_date": "2027-01-05", "payment_status": "Unpaid", "payment_history": [],
        },
        {
            "production_id": p1_id, "artist_name": "Vikram Sawant", "role_name": "Character Actor",
            "category": "Actor", "contact": "demo.vikram@artisthub.example", "contract_status": "Signed",
            "agreed_fee": 75000.0, "total_paid": 25000.0, "remaining_balance": 50000.0,
            "payment_due_date": "2027-01-10", "payment_status": "Partially Paid",
            "payment_history": [
                {"tx_id": str(ObjectId()), "amount": 25000.0, "payment_date": "2026-12-06", "payment_method": "UPI", "reference_id": "DEMO-ADV-005", "notes": "Advance"},
            ],
        },
        {
            "production_id": p1_id, "artist_name": "Ananya Gokhale", "role_name": "Playback Singer",
            "category": "Singer", "contact": "demo.ananya@artisthub.example", "contract_status": "Signed",
            "agreed_fee": 45000.0, "total_paid": 45000.0, "remaining_balance": 0.0,
            "payment_due_date": "2026-12-08", "payment_status": "Fully Paid",
            "payment_history": [
                {"tx_id": str(ObjectId()), "amount": 45000.0, "payment_date": "2026-12-08", "payment_method": "Bank Transfer", "reference_id": "DEMO-FULL-006", "notes": "Studio Recording Fee"},
            ],
        },
        {
            "production_id": p2_id, "artist_name": "Kabir Shinde", "role_name": "Veteran Actor",
            "category": "Actor", "contact": "demo.kabir@artisthub.example", "contract_status": "Signed",
            "agreed_fee": 50000.0, "total_paid": 15000.0, "remaining_balance": 35000.0,
            "payment_due_date": "2027-01-15", "payment_status": "Partially Paid",
            "payment_history": [
                {"tx_id": str(ObjectId()), "amount": 15000.0, "payment_date": "2026-12-12", "payment_method": "UPI", "reference_id": "DEMO-ADV-007", "notes": "Token Advance"},
            ],
        },
        {
            "production_id": p2_id, "artist_name": "Priya Patwardhan", "role_name": "Stage Manager",
            "category": "Actor", "contact": "demo.priya@artisthub.example", "contract_status": "Signed",
            "agreed_fee": 35000.0, "total_paid": 0.0, "remaining_balance": 35000.0,
            "payment_due_date": "2027-01-20", "payment_status": "Unpaid", "payment_history": [],
        },
    ]
    for c in cast_records:
        db.production_cast.insert_one({**c, "producer_id": pid, "is_demo": True, "created_at": now})

    # 3. Shooting Schedules (10)
    schedules = [
        (p1_id, "Aarav Patil", "2026-12-05", "07:00", "Pune Film Studio", "Sc 1-3", "Lead Actor", "Completed"),
        (p1_id, "Sneha Kulkarni", "2026-12-06", "07:30", "Pune Film Studio", "Sc 4-5", "Lead Actress", "Completed"),
        (p1_id, "Rohan Deshmukh", "2026-12-18", "08:00", "Heritage Palace Location, Pune", "Sc 8-10", "Antagonist", "Confirmed"),
        (p1_id, "Aarav Patil", "2026-12-20", "06:30", "Heritage Palace Location, Pune", "Sc 11-14", "Lead Actor", "Confirmed"),
        (p1_id, "Sneha Kulkarni", "2026-12-21", "07:00", "Heritage Palace Location, Pune", "Sc 15-16", "Lead Actress", "Confirmed"),
        (p1_id, "Vikram Sawant", "2026-12-23", "09:00", "Outdoor Farmhouse Location, Lonavala", "Sc 19-21", "Character Actor", "Tentative"),
        (p1_id, "Meera Joshi", "2026-12-26", "08:30", "Pune Film Studio", "Sc 22-24", "Supporting Actor", "Confirmed"),
        (p1_id, "Ananya Gokhale", "2026-12-28", "10:00", "Mumbai Film City Studio", "Song 1", "Playback Singer", "Confirmed"),
        (p2_id, "Kabir Shinde", "2027-01-12", "07:30", "Mumbai Film City Studio", "Sc 1-4", "Veteran Actor", "Confirmed"),
        (p2_id, "Priya Patwardhan", "2027-01-14", "08:00", "Mumbai Film City Studio", "Sc 5-7", "Stage Manager", "Tentative"),
    ]
    for prod_id, aname, sdate, ctime, loc, sc, ch, st in schedules:
        db.production_schedules.insert_one({
            "production_id": prod_id, "artist_name": aname, "shoot_date": sdate,
            "reporting_time": ctime, "call_time": ctime, "start_time": "08:30", "end_time": "18:30",
            "location": loc, "scene_numbers": sc, "character": ch, "status": st,
            "producer_id": pid, "is_demo": True, "created_at": now,
        })

    # 4. Venues (4)
    venues = [
        (p1_id, "Pune Film Studio", "Studio", "Kothrud, Pune", "2026-12-05", "2026-12-27", "Confirmed", 180000.0, 90000.0),
        (p1_id, "Heritage Palace Location, Pune", "Heritage", "Kasba Peth, Pune", "2026-12-18", "2026-12-22", "Confirmed", 120000.0, 60000.0),
        (p2_id, "Mumbai Film City Studio", "Studio", "Goregaon East, Mumbai", "2027-01-12", "2027-01-16", "Confirmed", 150000.0, 50000.0),
        (p1_id, "Outdoor Farmhouse Location, Lonavala", "Farmhouse", "Lonavala, Maharashtra", "2026-12-23", "2026-12-24", "Pending", 65000.0, 15000.0),
    ]
    for prod_id, vname, vtype, addr, sdate, edate, bst, tcost, adv in venues:
        db.production_venues.insert_one({
            "production_id": prod_id, "name": vname, "venue_type": vtype, "address": addr,
            "contact_person": "Demo Venue Manager", "phone": "+91 90000 00000 (DEMO)",
            "capacity": 80, "facilities": "Power, Green Room, Parking, Catering Space",
            "booking_start_date": sdate, "booking_end_date": edate, "booking_status": bst,
            "total_cost": tcost, "advance_paid": adv, "remaining_payment": tcost - adv,
            "total_venue_expenditure": tcost, "producer_id": pid, "is_demo": True, "created_at": now,
        })

    # 5. Crew (8)
    crew = [
        (p1_id, "Aditya Deshmukh", "Director", 300000.0, 150000.0),
        (p1_id, "Siddharth Rao", "Assistant Director", 80000.0, 40000.0),
        (p1_id, "Raghavendra Kulkarni", "Cinematographer", 220000.0, 110000.0),
        (p1_id, "Omkar Bhosale", "Camera Operator", 75000.0, 35000.0),
        (p1_id, "Tanmay Joshi", "Editor", 110000.0, 30000.0),
        (p1_id, "Prasad Gokhale", "Sound Engineer", 65000.0, 65000.0),
        (p1_id, "Shruti Kale", "Makeup Artist", 55000.0, 25000.0),
        (p2_id, "Neha Joshi", "Production Manager", 60000.0, 30000.0),
    ]
    for prod_id, cname, crole, cfee, cpaid in crew:
        db.production_crew.insert_one({
            "production_id": prod_id, "name": cname, "role": crole,
            "contact": "demo.crew@artisthub.example", "agreed_fee": cfee,
            "amount_paid": cpaid, "remaining_balance": cfee - cpaid,
            "availability": "Available", "producer_id": pid, "is_demo": True, "created_at": now,
        })

    # 6. Expenses (12)
    expenses = [
        (p1_id, "Equipment rentals", "ARRI Alexa Mini LF Camera Package", 145000.0, "2026-12-04", "Bank Transfer", "CineGear Pune (DEMO)"),
        (p1_id, "Equipment rentals", "Skypanel & HMI Lighting Rig", 68000.0, "2026-12-05", "UPI", "Sahyadri Lights (DEMO)"),
        (p1_id, "Transportation", "Vanity Vans & Crew Tempo Traveller", 42000.0, "2026-12-06", "Bank Transfer", "Deccan Travels (DEMO)"),
        (p1_id, "Accommodation", "Cast & Crew Hotel Stay (Pune)", 85000.0, "2026-12-07", "Card", "Hotel Heritage (DEMO)"),
        (p1_id, "Food and catering", "Unit Catering (45 Crew x 6 Days)", 54000.0, "2026-12-08", "UPI", "Annapurna Caterers (DEMO)"),
        (p1_id, "Costumes and makeup", "Traditional Nauvari & Period Costumes", 48000.0, "2026-12-09", "UPI", "Pune Natya Vastralaya (DEMO)"),
        (p1_id, "Set design and props", "Wada Courtyard Set Dressing", 62000.0, "2026-12-10", "Bank Transfer", "Kala Art Studio (DEMO)"),
        (p1_id, "Post-production expenses", "DI & Color Grading Advance", 50000.0, "2026-12-12", "NEFT", "Prism Post (DEMO)"),
        (p1_id, "Marketing and promotion", "First Look Teaser Poster Design", 22000.0, "2026-12-14", "UPI", "Studio Maratha (DEMO)"),
        (p1_id, "Miscellaneous expenses", "Local Police & Heritage Permits", 18000.0, "2026-12-03", "Cash", "PMC Permits (DEMO)"),
        (p2_id, "Food and catering", "Pre-production Table Read Refreshments", 6500.0, "2026-12-13", "UPI", "Cafe Goodluck (DEMO)"),
        (p2_id, "Costumes and makeup", "Stage Actor Wardrobe Trial", 12000.0, "2026-12-14", "UPI", "Mumbai Costumes (DEMO)"),
    ]
    for prod_id, cat, desc, amt, pdate, pmeth, pto in expenses:
        db.production_expenses.insert_one({
            "production_id": prod_id, "category": cat, "description": desc,
            "amount": amt, "payment_date": pdate, "payment_method": pmeth,
            "paid_to": pto, "reference_id": f"DEMO-EXP-{ObjectId()}",
            "producer_id": pid, "is_demo": True, "created_at": now,
        })

    # 7. Tasks (7)
    tasks = [
        (p1_id, "Confirm lead actor availability for Lonavala", "Aditya Deshmukh", "High", "2026-12-19", "Pending"),
        (p1_id, "Pay remaining advance to Sneha Kulkarni", "Accounts Team", "Urgent", "2026-12-12", "Pending"),  # overdue
        (p1_id, "Complete Lonavala farmhouse booking", "Production Manager", "High", "2026-12-20", "In Progress"),
        (p1_id, "Arrange period costumes for Scene 11-14", "Shruti Kale", "Medium", "2026-12-18", "Completed"),
        (p1_id, "Finalize January shooting schedule", "Siddharth Rao", "High", "2026-12-28", "Pending"),
        (p2_id, "Confirm camera equipment package", "Raghavendra Kulkarni", "Medium", "2027-01-05", "Pending"),
        (p2_id, "Complete Mumbai location permissions", "Neha Joshi", "High", "2027-01-08", "In Progress"),
    ]
    for prod_id, title, assignee, prio, ddate, st in tasks:
        db.production_tasks.insert_one({
            "production_id": prod_id, "title": title, "assigned_to": assignee,
            "priority": prio, "due_date": ddate, "status": st,
            "producer_id": pid, "is_demo": True, "created_at": now,
        })

    # 8. Documents (6)
    docs = [
        (p1_id, "Aarav Patil — Artist Agreement (DEMO)", "Contract", "Aarav Patil"),
        (p1_id, "Pune Film Studio — Booking Agreement (DEMO)", "Agreement", "Pune Film Studio"),
        (p1_id, "ARRI Camera Package — Payment Receipt (DEMO)", "Receipt", "CineGear Pune"),
        (p1_id, "Pune Diaries — Master Production Budget (DEMO)", "Invoice", "Pune Diaries"),
        (p1_id, "Schedule Day 8 Call Sheet — Heritage Palace (DEMO)", "Call Sheet", "Heritage Palace Location, Pune"),
        (p2_id, "Neha Joshi — Crew Agreement (DEMO)", "Contract", "Neha Joshi"),
    ]
    for prod_id, dtitle, dtype, ename in docs:
        db.production_documents.insert_one({
            "production_id": prod_id, "title": dtitle, "doc_type": dtype,
            "entity_name": ename, "file_url": "", "notes": "Sample demo document record",
            "producer_id": pid, "is_demo": True, "created_at": now,
        })

    print(f"Seeded Producer Demo Data for {producer.get('email')}: 2 productions, 8 cast, 10 schedules, 4 venues, 8 crew, 12 expenses, 7 tasks, 6 documents.")


if __name__ == "__main__":
    seed_producer_demo(reset=True)
