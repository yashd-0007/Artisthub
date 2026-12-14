"""
ArtistHub Subscription Plans, Coupons & Entitlements Configuration.
Centralized, editable single source of truth for Artist, Producer, Teacher, and Venue Owner tiers.
Prices in INR (Rupees).
"""

from typing import Dict, Any, List, Optional

PLANS_CONFIG: Dict[str, Dict[str, Any]] = {
    # --------------------------------------------------------------------------
    # ARTIST TIERS
    # --------------------------------------------------------------------------
    "artist_free": {
        "id": "artist_free",
        "role": "artist",
        "tier": "free",
        "name": "Artist Free",
        "tagline": "Essential presence in the regional talent registry",
        "monthly_price": 0,
        "yearly_price": 0,
        "features": [
            "Verified regional profile & portfolio",
            "Up to 5 gallery stills (headshots & stage)",
            "1 video showcase reel",
            "Apply to Casting Calls & AI Skill-Gap Coach",
            "Audition availability calendar",
            "Receive producer audition inquiries",
        ],
        "entitlements": {
            "max_gallery_images": 5,
            "max_video_reels": 1,
            "can_upload_resume": False,
            "profile_views_analytics": False,
            "search_priority": "standard",
            "featured_homepage": False,
            "featured_badge": False,
            "verified_badge_application": False,
        },
    },
    "artist_pro": {
        "id": "artist_pro",
        "role": "artist",
        "tier": "pro",
        "name": "Artist Pro",
        "tagline": "For active stage and screen professionals seeking regular casting calls",
        "monthly_price": 199,
        "yearly_price": 1999,
        "badge": "Most Popular",
        "features": [
            "Everything in Free",
            "Gold 'Pro Member' badge on profile & card",
            "Up to 25 high-resolution gallery images",
            "Up to 5 video reels & audition monologues",
            "Resume / CV PDF upload & viewer",
            "Profile view & search appearance analytics",
            "Priority ranking in producer directory & copilot",
        ],
        "entitlements": {
            "max_gallery_images": 25,
            "max_video_reels": 5,
            "can_upload_resume": True,
            "profile_views_analytics": True,
            "search_priority": "priority",
            "featured_homepage": False,
            "featured_badge": False,
            "verified_badge_application": True,
        },
    },
    "artist_premium": {
        "id": "artist_premium",
        "role": "artist",
        "tier": "premium",
        "name": "Artist Premium",
        "tagline": "Maximum industry visibility, featured showcase & executive curation",
        "monthly_price": 499,
        "yearly_price": 4799,
        "badge": "Spotlight",
        "features": [
            "Everything in Pro",
            "Gold 'Premium Member' & 'Featured Performer' badge",
            "Unlimited gallery stills & scene clips",
            "Unlimited video monologues & reels",
            "Curated Homepage Spotlight placement",
            "Top-tier algorithm boost in AI Casting Copilot",
            "Fast-track Verified Artist badge application",
        ],
        "entitlements": {
            "max_gallery_images": 9999,
            "max_video_reels": 9999,
            "can_upload_resume": True,
            "profile_views_analytics": True,
            "search_priority": "top_boost",
            "featured_homepage": True,
            "featured_badge": True,
            "verified_badge_application": True,
        },
    },

    # --------------------------------------------------------------------------
    # PRODUCER / DIRECTOR TIERS
    # --------------------------------------------------------------------------
    "producer_free": {
        "id": "producer_free",
        "role": "producer",
        "tier": "free",
        "name": "Producer Free",
        "tagline": "Discover regional talent for indie films and local productions",
        "monthly_price": 0,
        "yearly_price": 0,
        "features": [
            "5 Casting Copilot AI searches per day",
            "1 active production project",
            "Up to 5 shortlisted candidates per role",
            "5 direct contact messages per month",
            "Post casting calls & browse venues",
        ],
        "entitlements": {
            "daily_ai_searches": 5,
            "max_active_projects": 1,
            "shortlist_slots_per_role": 5,
            "monthly_messages": 5,
            "saved_artists": False,
            "export_shortlist": False,
            "team_seats": 1,
            "priority_support": False,
        },
    },
    "producer_pro": {
        "id": "producer_pro",
        "role": "producer",
        "tier": "pro",
        "name": "Producer Pro",
        "tagline": "For active film production companies, casting directors & OTT creators",
        "monthly_price": 999,
        "yearly_price": 9999,
        "badge": "Recommended",
        "features": [
            "Gold 'Pro Member' badge",
            "50 Casting Copilot AI searches per day",
            "Unlimited active productions & open roles",
            "Casting Kanban Pipeline (Considering -> Hired)",
            "Up to 50 shortlisted candidates per role",
            "50 direct audition messages per month",
            "Export watermarked talent dossiers (PDF / CSV)",
        ],
        "entitlements": {
            "daily_ai_searches": 50,
            "max_active_projects": 9999,
            "shortlist_slots_per_role": 50,
            "monthly_messages": 50,
            "saved_artists": True,
            "export_shortlist": True,
            "team_seats": 1,
            "priority_support": False,
        },
    },
    "producer_studio": {
        "id": "producer_studio",
        "role": "producer",
        "tier": "studio",
        "name": "Studio Suite",
        "tagline": "Full production house capabilities with multi-seat collaboration",
        "monthly_price": 2499,
        "yearly_price": 24999,
        "badge": "Studio Enterprise",
        "features": [
            "Gold 'Studio Member' badge",
            "Unlimited Casting Copilot natural language queries",
            "Unlimited active productions & casting calls",
            "Unlimited role shortlists & audition kanban stages",
            "Unlimited direct casting outreach messages",
            "5 Collaborative Casting Team Seats",
            "Watermarked PDF / CSV talent dossier exports",
        ],
        "entitlements": {
            "daily_ai_searches": 999999,
            "max_active_projects": 999999,
            "shortlist_slots_per_role": 999999,
            "monthly_messages": 999999,
            "saved_artists": True,
            "export_shortlist": True,
            "team_seats": 5,
            "priority_support": True,
        },
    },

    # --------------------------------------------------------------------------
    # TEACHER / MENTOR TIERS
    # --------------------------------------------------------------------------
    "teacher_free": {
        "id": "teacher_free",
        "role": "teacher",
        "tier": "free",
        "name": "Mentor Free",
        "tagline": "List your academy or classes in the Maharashtra Learn directory",
        "monthly_price": 0,
        "yearly_price": 0,
        "features": [
            "Verified Teacher profile in Learn directory",
            "Up to 2 active class batches",
            "Receive demo class & batch enquiries",
            "Verified student reviews after classes",
        ],
        "entitlements": {
            "max_batches": 2,
            "featured_listing": False,
            "profile_views_analytics": False,
            "search_priority": "standard",
        },
    },
    "teacher_featured": {
        "id": "teacher_featured",
        "role": "teacher",
        "tier": "pro",
        "name": "Featured Mentor",
        "tagline": "Priority placement in Skill-Gap Coach recommendations & Learn directory",
        "monthly_price": 499,
        "yearly_price": 4999,
        "badge": "Featured Mentor",
        "features": [
            "Everything in Mentor Free",
            "Gold 'Featured Mentor' badge across directory",
            "Unlimited training batches & schedules",
            "Priority rank in AI Skill-Gap Coach matches",
            "Detailed profile views & enquiry conversion analytics",
        ],
        "entitlements": {
            "max_batches": 9999,
            "featured_listing": True,
            "profile_views_analytics": True,
            "search_priority": "top_boost",
        },
    },

    # --------------------------------------------------------------------------
    # VENUE OWNER TIERS
    # --------------------------------------------------------------------------
    "venue_free": {
        "id": "venue_free",
        "role": "venue_owner",
        "tier": "free",
        "name": "Venue Free",
        "tagline": "List your heritage wada, studio floor, or theatre for production scouts",
        "monthly_price": 0,
        "yearly_price": 0,
        "features": [
            "List up to 2 shooting locations on map & directory",
            "Receive producer shoot booking requests",
            "Availability calendar & counter-offer tools",
        ],
        "entitlements": {
            "max_listings": 2,
            "featured_listing": False,
            "profile_views_analytics": False,
            "search_priority": "standard",
        },
    },
    "venue_featured": {
        "id": "venue_featured",
        "role": "venue_owner",
        "tier": "pro",
        "name": "Featured Location Partner",
        "tagline": "Top map placement and unlimited shooting locations for film & OTT crews",
        "monthly_price": 799,
        "yearly_price": 7999,
        "badge": "Featured Venue",
        "features": [
            "Everything in Venue Free",
            "Gold 'Featured Partner' badge on map & cards",
            "Unlimited shooting locations & studio floors",
            "Priority listing in Locations search & meetup venues",
            "Booking & views analytics dashboard",
        ],
        "entitlements": {
            "max_listings": 9999,
            "featured_listing": True,
            "profile_views_analytics": True,
            "search_priority": "top_boost",
        },
    },
}

COUPONS_CONFIG: Dict[str, Dict[str, Any]] = {
    "MAHA10": {"code": "MAHA10", "type": "percent", "value": 10, "description": "10% Maharashtra Arts Launch Discount"},
    "ARTIST20": {"code": "ARTIST20", "type": "percent", "value": 20, "description": "20% Performing Craft Scholarship"},
    "FIRST50": {"code": "FIRST50", "type": "flat", "value": 50, "description": "Flat ₹50 off your first membership upgrade"},
    "FESTIVAL15": {"code": "FESTIVAL15", "type": "percent", "value": 15, "description": "15% Theatre & Film Festival Special"},
}


def get_plan_by_id(plan_id: str) -> Optional[Dict[str, Any]]:
    return PLANS_CONFIG.get(plan_id)


def get_plans_for_role(role: str) -> List[Dict[str, Any]]:
    return [p for p in PLANS_CONFIG.values() if p["role"] == role]


def get_default_plan_id(role: str) -> str:
    mapping = {
        "artist": "artist_free",
        "producer": "producer_free",
        "teacher": "teacher_free",
        "venue_owner": "venue_free",
        "admin": "producer_studio",
    }
    return mapping.get(role, "artist_free")


def validate_coupon_code(code: Optional[str], subtotal_inr: float) -> Dict[str, Any]:
    """Server-side coupon validator returning discount calculation."""
    if not code or not code.strip():
        return {"valid": False, "code": None, "discount_inr": 0.0, "message": ""}
    normalized = code.strip().upper()
    coupon = COUPONS_CONFIG.get(normalized)
    if not coupon:
        return {"valid": False, "code": normalized, "discount_inr": 0.0, "message": f"Coupon '{normalized}' is invalid or expired."}
    if subtotal_inr <= 0:
        return {"valid": False, "code": normalized, "discount_inr": 0.0, "message": "Coupons apply only to paid plans."}
    if coupon["type"] == "percent":
        discount = round(subtotal_inr * (coupon["value"] / 100.0), 2)
    else:
        discount = min(float(coupon["value"]), round(subtotal_inr - 1.0, 2) if subtotal_inr > 1 else 0.0)
    return {
        "valid": True,
        "code": normalized,
        "discount_inr": max(0.0, discount),
        "description": coupon["description"],
        "message": f"Applied {normalized}: -₹{discount:,.2f}",
    }
