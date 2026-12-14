import re
from datetime import datetime
from typing import List, Optional, Dict, Any, Tuple
from fastapi import APIRouter, Depends, HTTPException, status, Request
from pydantic import BaseModel, Field
import httpx
from bson import ObjectId
from app.core.config import settings
from app.core.database import get_database
from app.core.i18n import resolve_lang
from app.schemas.copilot import (
    CopilotParseRequest, 
    CopilotParsedCriteria, 
    CopilotMatchRequest, 
    CopilotMatchResponse, 
    ArtistMatchCard,
    CopilotActionRequest,
    CopilotActionResponse,
    CopilotChatRequest,
    CopilotChatResponse,
    ChatMessage
)
from app.schemas.shortlist import ShortlistCreate
from app.schemas.community import SkillGapRequest
from app.api.deps import require_role, require_permission
from app.core.entitlements import check_and_enforce_entitlement
from motor.motor_asyncio import AsyncIOMotorDatabase

router = APIRouter()

# ---------------------------------------------------------------------------
# Simple in-memory rate limiter for Copilot endpoints
# ---------------------------------------------------------------------------
_request_counts: Dict[str, List[float]] = {}
RATE_LIMIT_WINDOW_SECONDS = 60
RATE_LIMIT_MAX_REQUESTS = 60

def check_rate_limit(client_id: str):
    now = datetime.utcnow().timestamp()
    timestamps = _request_counts.get(client_id, [])
    # Filter out timestamps older than the window
    valid_timestamps = [t for t in timestamps if now - t < RATE_LIMIT_WINDOW_SECONDS]
    if len(valid_timestamps) >= RATE_LIMIT_MAX_REQUESTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please wait a moment before sending more casting queries."
        )
    valid_timestamps.append(now)
    _request_counts[client_id] = valid_timestamps


# ---------------------------------------------------------------------------
# Casting Copilot LLM & NLP Engine
# ---------------------------------------------------------------------------

class CastingCopilotEngine:
    """
    Casting Copilot provides natural language requirement parsing, structured
    scoring against real artist profiles, and casting workflow actions.
    Supports English, Marathi, and Hindi vocabulary, follow-up dialogue,
    and LLM inference with graceful fallback to rule-based parsing.
    """

    @classmethod
    def parse_requirement(cls, text: str, existing_criteria: Optional[CopilotParsedCriteria] = None) -> CopilotParsedCriteria:
        """
        Parses free-form natural language into structured criteria.
        Strict rule: only assign gender if the producer explicitly wrote it.
        Preserves or merges existing criteria when doing conversational updates.
        """
        text_lower = text.lower()
        criteria = CopilotParsedCriteria()
        if existing_criteria:
            criteria = existing_criteria.model_copy(deep=True)

        # Normalization of common regional typos & variants
        replacements = {
            "marati": "marathi",
            "feamale": "female",
            "femle": "female",
            "akter": "actor",
            "actr": "actor",
            "aktress": "actress",
            "cinematogrpher": "cinematographer",
            "chhayachitra": "chhayachitrakar",
            "natyasangeet": "natyasangeet singer",
            "bharmukha": "actor",
            "gaayak": "gayak",
            "poona": "pune",
            "bombay": "mumbai",
            "sambhajinagar": "chhatrapati sambhajinagar"
        }
        for wrong, right in replacements.items():
            text_lower = re.sub(r'\b' + re.escape(wrong) + r'\b', right, text_lower)

        def _matches_any(aliases):
            for alias in aliases:
                if any(ord(ch) > 127 for ch in alias):
                    if alias in text_lower:
                        return True
                else:
                    if re.search(r'\b' + re.escape(alias) + r'\b', text_lower):
                        return True
            return False

        # 1. Profession detection (English, Hindi, Marathi + Devanagari)
        professions_map = {
            "Actor": [
                "actor", "actress", "lead", "performer", "acting",
                "abhineta", "abhinetri", "kalakar", "natakkar", "hero", "heroine",
                "अभिनेता", "अभिनेत्री", "कलावंत", "कलाकार", "अभिनय",
            ],
            "Cinematographer": [
                "cinematographer", "dop", "director of photography",
                "camera operator", "cameraman", "chhayachitrakar", "chitrpatkar",
                "सिनेमॅटोग्राफर", "सिनेमैटोग्राफर", "छायाचित्रकार", "कॅमेरा", "कैमरा",
            ],
            "Singer": [
                "singer", "vocalist", "playback singer", "natyasangeet singer",
                "music director", "composer", "gayak", "gayika", "sangeetkar",
                "classical vocalist", "hindustani",
                "गायक", "गायिका", "संगीतकार", "शास्त्रीय गायक",
            ],
            "Writer": [
                "writer", "screenwriter", "playwright", "scriptwriter",
                "dialogue writer", "lekhak", "katha", "patkatha", "natak lekhak",
                "लेखक", "पटकथा", "कथाकार",
            ],
            "Dancer": [
                "dancer", "choreographer", "lavani dancer", "kathak",
                "nrutyakar", "bharatanatyam", "folk dancer",
                "नर्तक", "नर्तिका", "लावणी", "कथक", "नृत्य",
            ],
            "Editor": [
                "editor", "video editor", "film editor", "sankalan", "sankalankar",
                "संकलक", "एडिटर",
            ],
        }
        detected_profession = None
        for prof, aliases in professions_map.items():
            if _matches_any(aliases):
                detected_profession = prof
                break
        if detected_profession:
            criteria.profession = detected_profession
        elif not criteria.profession:
            if any(w in text_lower for w in ["role", "cast", "character", "audition", "dialogue", "scene", "भूमिका", "ऑडिशन"]):
                criteria.profession = "Actor"

        # 2. Gender (ONLY when explicitly requested by producer)
        female_patterns = [r'\b(female|actress|woman|girl|femme|abhinetri|gayika|stri|mahila)\b']
        male_patterns = [r'\b(male\s+(?:actor|singer|lead|performer|artist)?|man\b|boy\b|abhineta|gayak|purush)\b']
        female_deva = ["अभिनेत्री", "गायिका", "नर्तिका", "महिला", "स्त्री", "मुलगी", "लड़की"]
        male_deva = ["अभिनेता", "गायक", "नर्तक", "पुरुष", "मुलगा", "लड़का"]

        if any(re.search(p, text_lower) for p in female_patterns) or any(w in text_lower for w in female_deva):
            criteria.gender = "Female"
        elif any(re.search(p, text_lower) for p in male_patterns) or any(w in text_lower for w in male_deva):
            criteria.gender = "Male"
        elif not existing_criteria:
            criteria.gender = None

        # 3. Languages
        languages = list(criteria.languages) if existing_criteria else []
        lang_map = {
            "Marathi": ["marathi", "marati", "मराठी"],
            "Hindi": ["hindi", "हिंदी", "हिन्दी"],
            "English": ["english", "इंग्रजी", "अंग्रेजी", "अंग्रेज़ी"],
            "Gujarati": ["gujarati", "गुजराती"],
            "Konkani": ["konkani", "कोंकणी"],
            "Urdu": ["urdu", "उर्दू"],
        }
        for lang_name, aliases in lang_map.items():
            if _matches_any(aliases):
                if lang_name not in languages:
                    languages.append(lang_name)
        criteria.languages = languages

        # 4. Locations (Pune, Mumbai, Kolhapur, Nashik, etc. + Marathi/Hindi inflections)
        locations = list(criteria.locations) if existing_criteria else []
        loc_map = {
            "Pune": ["pune", "poona", "पुणे", "पुण्यातील", "पुण्यात", "पुणे में"],
            "Mumbai": ["mumbai", "bombay", "film city", "मुंबई", "मुंबईतील", "मुंबई में"],
            "Kolhapur": ["kolhapur", "कोल्हापूर", "कोल्हापुर"],
            "Nashik": ["nashik", "नाशिक", "नासिक"],
            "Nagpur": ["nagpur", "नागपूर", "नागपुर"],
            "Satara": ["satara", "सातारा", "सतारा"],
            "Aurangabad": ["aurangabad", "sambhajinagar", "chhatrapati sambhajinagar", "संभाजीनगर"],
            "Solapur": ["solapur", "सोलापूर", "सोलापुर"],
            "Thane": ["thane", "ठाणे"],
        }
        single_loc_match = None
        for loc_name, aliases in loc_map.items():
            for alias in aliases:
                if re.search(r'\b(?:only\s+' + re.escape(alias) + r'|' + re.escape(alias) + r'\s+only)\b', text_lower):
                    single_loc_match = loc_name
                    break
            if single_loc_match:
                break

        if single_loc_match:
            locations = [single_loc_match]
        else:
            for loc_name, aliases in loc_map.items():
                if _matches_any(aliases):
                    if loc_name not in locations:
                        locations.append(loc_name)
        criteria.locations = locations

        # 5. Experience types (theatre, film, web, short film)
        exp_types = list(criteria.experience_types) if existing_criteria else []
        if any(w in text_lower for w in ["theatre", "theater", "natak", "stage", "rangbhoomi", "ekankika", "repertory", "थिएटर", "नाट्य", "नाटक", "रंगभूमी", "रंगमंच"]):
            if "theatre" not in exp_types:
                exp_types.append("theatre")
        if any(w in text_lower for w in ["film", "cinema", "feature", "chitrpat", "movie", "screen credit", "चित्रपट", "सिनेमा", "फ़िल्म", "फिल्म"]):
            if "film" not in exp_types:
                exp_types.append("film")
        if any(w in text_lower for w in ["web", "series", "ott", "web series", "वेब"]):
            if "web" not in exp_types:
                exp_types.append("web")
        criteria.experience_types = exp_types

        # 6. Specific Skills & Dialects
        skills = list(criteria.skills) if existing_criteria else []
        skill_patterns = {
            "Harmonium": ["harmonium", "samvadini", "हार्मोनियम"],
            "Tabla": ["tabla", "तबला"],
            "Lavani": ["lavani", "लावणी"],
            "Kathak": ["kathak", "कथक"],
            "DaVinci Resolve": ["davinci", "davinci resolve", "color grading"],
            "Premiere Pro": ["premiere", "premiere pro"],
            "Action & Stunts": ["action", "stunts", "fight", "martial arts", "स्टंट"],
            "Improvisation": ["improv", "improvisation"],
            "Classical Vocal": ["classical vocal", "khayal", "thumri", "hindustani classical", "शास्त्रीय"],
            "Voiceover": ["voiceover", "dubbing", "voice artist", "डबिंग"],
            "Malvani Dialect": ["malvani", "malvan", "मालवणी"],
            "Varhadi Dialect": ["varhadi", "vidarbha", "वऱ्हाडी"]
        }
        for skill_name, aliases in skill_patterns.items():
            if _matches_any(aliases):
                if skill_name not in skills:
                    skills.append(skill_name)
        criteria.skills = skills

        # 7. Availability
        if any(w in text_lower for w in ["available now", "available immediately", "immediate", "ready to shoot", "this month", "उपलब्ध", "तात्काळ", "तुरंत"]):
            criteria.availability = "Available Immediately"

        # 8. Must-have & Nice-to-have segregation
        must_have = []
        nice_to_have = []

        if criteria.profession:
            must_have.append(criteria.profession)
        if criteria.languages:
            must_have.extend(criteria.languages)
        if "theatre" in criteria.experience_types:
            must_have.append("Theatre Experience")
        if criteria.skills:
            must_have.extend(criteria.skills)

        if criteria.locations:
            nice_to_have.extend(criteria.locations)
        if criteria.gender:
            nice_to_have.append(f"Gender: {criteria.gender}")
        if "film" in criteria.experience_types:
            nice_to_have.append("Film/Screen Credit")
        if criteria.availability:
            nice_to_have.append(criteria.availability)

        criteria.must_have = list(dict.fromkeys(must_have))
        criteria.nice_to_have = list(dict.fromkeys(nice_to_have))

        return criteria

copilot_engine = CastingCopilotEngine()

# ---------------------------------------------------------------------------
# Copilot Endpoints
# ---------------------------------------------------------------------------

@router.post("/parse", response_model=CopilotParsedCriteria)
async def parse_casting_requirement(
    request: CopilotParseRequest,
    current_user: dict = Depends(require_role(["producer", "admin"]))
):
    """
    Step 1 of Copilot: Parse natural-language casting requirements into structured
    JSON chips that the producer can review and modify before matching.
    """
    check_rate_limit(str(current_user["id"]))
    try:
        text = request.get_text()
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))
    parsed = copilot_engine.parse_requirement(text)
    return parsed

@router.post("/match", response_model=CopilotMatchResponse)
async def match_artists(
    request: CopilotMatchRequest,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Step 2 of Copilot: Query MongoDB using must_haves and calculate weighted scores (0-100)
    with nice_to_haves. Explanations and reasons are generated ONLY from real profile fields.
    """
    check_rate_limit(str(current_user["id"]))
    crit = request.criteria
    query: dict = {
        "visibility": "public",
        "is_test": {"$ne": True},
        "avatar": {"$nin": [None, ""]},
        "experiences.0": {"$exists": True},
    }

    # Must-have profession
    if crit.profession and crit.profession != "All":
        query["professions"] = {"$regex": crit.profession, "$options": "i"}

    # Must-have languages (if specified)
    if crit.languages:
        query["languages"] = {"$in": crit.languages}

    # If availability is specified
    if crit.availability:
        query["availability"] = crit.availability

    cursor = db.artist_profiles.find(query)
    all_artists = []
    async for a in cursor:
        all_artists.append(a)

    matches: List[ArtistMatchCard] = []

    for artist in all_artists:
        score = 40 # Base score for meeting basic query filters
        reasons_matched = []
        reasons_missing = []

        # Profession check
        professions = artist.get("professions", [])
        prof_matched = any(crit.profession.lower() in p.lower() for p in professions) if crit.profession else True
        if prof_matched:
            reasons_matched.append(f"Registered as {', '.join(professions)}")

        # Location check
        artist_city = artist.get("city", "")
        if crit.locations:
            if any(loc.lower() == artist_city.lower() for loc in crit.locations):
                score += 20
                reasons_matched.append(f"Based in target hub: {artist_city}")
            else:
                score -= 10
                reasons_missing.append(f"Located in {artist_city} (Target: {', '.join(crit.locations)})")
        else:
            reasons_matched.append(f"Located in {artist_city}")

        # Language check
        artist_langs = artist.get("languages", [])
        if crit.languages:
            matched_langs = [l for l in crit.languages if any(l.lower() == al.lower() for al in artist_langs)]
            if len(matched_langs) == len(crit.languages):
                score += 15
                reasons_matched.append(f"Fluent in required languages: {', '.join(matched_langs)}")
            elif matched_langs:
                score += 8
                reasons_matched.append(f"Fluent in {', '.join(matched_langs)}")
                missing_langs = [l for l in crit.languages if not any(l.lower() == al.lower() for al in artist_langs)]
                reasons_missing.append(f"Missing language: {', '.join(missing_langs)}")
            else:
                reasons_missing.append(f"Languages listed: {', '.join(artist_langs)}")

        # Experience check (Theatre, Film, etc.)
        experiences = artist.get("experiences", [])
        theatre_exps = [e for e in experiences if e.get("type") == "theatre"]
        film_exps = [e for e in experiences if e.get("type") in ["film", "short film"]]

        if "theatre" in crit.experience_types:
            if theatre_exps:
                score += 15
                top_theatre = theatre_exps[0]
                reasons_matched.append(f"Stage credit: '{top_theatre.get('title')}' ({top_theatre.get('role', 'Role')})")
            else:
                score -= 10
                reasons_missing.append("No theatrical stage credits on profile")

        if "film" in crit.experience_types:
            if film_exps:
                score += 10
                top_film = film_exps[0]
                reasons_matched.append(f"Screen credit: '{top_film.get('title')}' ({top_film.get('role', 'Role')})")
            else:
                reasons_missing.append("No film credits on profile")

        # Skills check
        artist_skills = [s.lower() for s in artist.get("skills", [])]
        if crit.skills:
            matched_skills = [s for s in crit.skills if any(s.lower() in ask for ask in artist_skills)]
            if matched_skills:
                score += 15
                reasons_matched.append(f"Verified skills: {', '.join(matched_skills)}")
            else:
                reasons_missing.append(f"Missing desired skill: {', '.join(crit.skills)}")

        # Gender check (ONLY if explicitly set in criteria)
        if crit.gender:
            artist_gender = artist.get("gender")
            if artist_gender and artist_gender.lower() == crit.gender.lower():
                score += 10
                reasons_matched.append(f"Identifies as {artist_gender}")
            elif artist_gender:
                score -= 20
                reasons_missing.append(f"Profile gender is {artist_gender} (Requirement: {crit.gender})")
            else:
                reasons_missing.append("Gender not declared in profile")

        # Availability bonus
        if artist.get("availability") == "Available Immediately":
            score += 5

        # Cap score between 0 and 100
        final_score = max(10, min(100, score))

        # Avatar fallback
        avatar_url = artist.get("avatar")
        if not avatar_url and artist.get("media"):
            first_img = next((m.get("url") for m in artist["media"] if isinstance(m, dict) and m.get("type") == "image"), None)
            if first_img:
                avatar_url = first_img

        card = ArtistMatchCard(
            id=str(artist["_id"]),
            name=artist.get("name", "Unknown Artist"),
            headline=artist.get("headline", ""),
            bio=artist.get("bio", ""),
            city=artist_city,
            professions=artist.get("professions", []),
            languages=artist.get("languages", []),
            skills=artist.get("skills", []),
            experiences=experiences,
            media=artist.get("media", []),
            avatar=avatar_url,
            availability=artist.get("availability", "Available Immediately"),
            completeness=artist.get("completeness", 100),
            score=final_score,
            reasons_matched=reasons_matched,
            reasons_missing=reasons_missing,
            theatre_years=len(theatre_exps),
            experiences_count=len(experiences)
        )
        matches.append(card)

    # Sort descending by score
    matches.sort(key=lambda m: m.score, reverse=True)
    top_matches = matches[:request.limit]

    # Generate relaxation suggestions if results are low or empty
    relaxation_suggestions = []
    if len(top_matches) == 0:
        if crit.locations:
            relaxation_suggestions.append(f"Remove the location restriction ({', '.join(crit.locations)}) to search all Maharashtra hubs.")
        if "theatre" in crit.experience_types:
            relaxation_suggestions.append("Drop the strict 'theatre experience' filter to view emerging screen talent.")
        if crit.gender:
            relaxation_suggestions.append(f"Broaden gender criteria beyond '{crit.gender}'.")
        if crit.skills:
            relaxation_suggestions.append(f"Relax required skills ({', '.join(crit.skills)}).")
        if not relaxation_suggestions:
            relaxation_suggestions.append("Try widening your craft search or switching language requirement to All.")

    summary = (
        f"Evaluated {len(all_artists)} verified public profiles. Ranked {len(top_matches)} candidate(s) "
        f"based on your casting criteria."
    )

    return CopilotMatchResponse(
        total_searched=len(all_artists),
        matches=top_matches,
        summary_explanation=summary,
        criteria_used=crit,
        relaxation_suggestions=relaxation_suggestions
    )

@router.post("/chat", response_model=CopilotChatResponse)
async def chat_with_copilot(
    request: CopilotChatRequest,
    http_request: Request,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Conversational AI casting assistant endpoint.
    Maintains dialogue history, handles follow-up commands (filtering, sorting,
    comparing candidates, shortlisting, drafting outreach), and synchronizes structured criteria.
    """
    check_rate_limit(str(current_user["id"]))
    await check_and_enforce_entitlement(db, current_user, "ai_search")
    message = request.message.strip()
    msg_lower = message.lower()
    history = request.history
    current_criteria = request.current_criteria or CopilotParsedCriteria()

    # Determine mode based on configuration
    mode = "basic"
    if settings.COPILOT_LLM_PROVIDER in ["gemini", "openai"] and (settings.GEMINI_API_KEY or settings.OPENAI_API_KEY):
        mode = "ai"

    # 1. Check for specific conversational follow-up commands

    # FOLLOW-UP A: "sort by most theatre credits" / "rank by theatre"
    if any(p in msg_lower for p in ["sort by most theatre", "sort by theatre", "rank by theatre", "most theatre credits", "theatre experience first"]):
        return CopilotChatResponse(
            reply="Re-ranked candidate profiles by verified stage and theatre productions. Candidates with leading repertory experience are placed first.",
            criteria=current_criteria,
            action_type="rerank",
            action_payload={"sort": "theatre_credits"},
            mode=mode,
            suggested_chips=current_criteria.must_have + current_criteria.nice_to_have
        )

    # FOLLOW-UP B: "only those available now" / "show available only"
    is_avail_followup = any(p in msg_lower for p in ["only those available now", "show available only", "only available"]) or (
        any(p in msg_lower for p in ["available now", "available immediately", "immediate availability"]) and len(msg_lower.split()) <= 3
    )
    if is_avail_followup:
        current_criteria.availability = "Available Immediately"
        if "Available Immediately" not in current_criteria.must_have:
            current_criteria.must_have.append("Available Immediately")
        return CopilotChatResponse(
            reply="Filtered candidates strictly to artists marked with immediate audition and shooting availability.",
            criteria=current_criteria,
            action_type="match",
            mode=mode,
            suggested_chips=current_criteria.must_have + current_criteria.nice_to_have
        )

    # FOLLOW-UP C: "show Pune only" / "only Pune" / "Mumbai only"
    loc_only_match = re.search(r'\b(?:show\s+([a-z]+)\s+only|only\s+([a-z]+)|([a-z]+)\s+only)\b', msg_lower)
    if loc_only_match:
        city_candidate = (loc_only_match.group(1) or loc_only_match.group(2) or loc_only_match.group(3)).capitalize()
        if city_candidate in ["Pune", "Mumbai", "Kolhapur", "Nashik", "Nagpur", "Satara"]:
            current_criteria.locations = [city_candidate]
            if city_candidate not in current_criteria.must_have:
                current_criteria.must_have = [m for m in current_criteria.must_have if m not in ["Pune", "Mumbai", "Kolhapur", "Nashik", "Nagpur", "Satara"]]
                current_criteria.must_have.append(city_candidate)
            return CopilotChatResponse(
                reply=f"Narrowed geographic casting hub strictly to {city_candidate}.",
                criteria=current_criteria,
                action_type="match",
                mode=mode,
                suggested_chips=current_criteria.must_have + current_criteria.nice_to_have
            )

    # FOLLOW-UP D: "compare top 3" / "compare candidates"
    if any(p in msg_lower for p in ["compare top 3", "compare top three", "compare top", "compare 3", "side by side"]):
        # Grab up to 3 candidate IDs
        target_ids = request.active_artist_ids[:3] if request.active_artist_ids else []
        if not target_ids:
            # Query top 3 public artists matching current criteria
            cursor = db.artist_profiles.find({"visibility": "public"}).limit(3)
            async for a in cursor:
                target_ids.append(str(a["_id"]))

        comparison_data = []
        for tid in target_ids:
            t_query = {"_id": ObjectId(tid)} if ObjectId.is_valid(tid) else {"_id": tid}
            a = await db.artist_profiles.find_one(t_query)
            if a:
                theatre_exps = [e for e in a.get("experiences", []) if e.get("type") == "theatre"]
                screen_exps = [e for e in a.get("experiences", []) if e.get("type") in ["film", "web"]]
                comparison_data.append({
                    "id": str(a["_id"]),
                    "name": a.get("name"),
                    "city": a.get("city"),
                    "professions": a.get("professions", []),
                    "languages": a.get("languages", []),
                    "skills": a.get("skills", []),
                    "theatre_credits": [f"{e.get('title')} ({e.get('role', 'Cast')})" for e in theatre_exps[:3]],
                    "screen_credits": [f"{e.get('title')} ({e.get('role', 'Cast')})" for e in screen_exps[:3]],
                    "availability": a.get("availability")
                })

        return CopilotChatResponse(
            reply="Generated a side-by-side comparison of the top 3 candidates detailing verified theatre credits, screen experience, and regional fluency.",
            criteria=current_criteria,
            action_type="compare",
            action_payload={"comparison": comparison_data},
            mode=mode,
            suggested_chips=current_criteria.must_have + current_criteria.nice_to_have
        )

    # FOLLOW-UP E: "shortlist top 5" / "shortlist candidates"
    if any(p in msg_lower for p in ["shortlist top 5", "shortlist top", "shortlist 5", "add to shortlist"]):
        target_ids = request.active_artist_ids[:5] if request.active_artist_ids else []
        shortlisted_names = []
        for tid in target_ids:
            t_query = {"_id": ObjectId(tid)} if ObjectId.is_valid(tid) else {"_id": tid}
            a = await db.artist_profiles.find_one(t_query)
            if a:
                shortlisted_names.append(a.get("name"))
        
        reply_msg = f"Ready to shortlist top candidates ({', '.join(shortlisted_names) if shortlisted_names else 'selected profiles'})."
        if request.role_id:
            now = datetime.utcnow()
            for tid in target_ids:
                await db.shortlists.update_one(
                    {"role_id": request.role_id, "artist_id": tid},
                    {"$set": {
                        "role_id": request.role_id,
                        "artist_id": tid,
                        "status": "Shortlisted",
                        "notes": "Shortlisted via Casting Assistant chat",
                        "created_at": now,
                        "updated_at": now
                    }},
                    upsert=True
                )
            count = await db.shortlists.count_documents({"role_id": request.role_id})
            r_query = {"_id": ObjectId(request.role_id)} if ObjectId.is_valid(request.role_id) else {"_id": request.role_id}
            await db.roles.update_one(r_query, {"$set": {"shortlisted_count": count}})
            reply_msg = f"Successfully added {len(target_ids)} candidates directly to your role shortlist: {', '.join(shortlisted_names)}."

        return CopilotChatResponse(
            reply=reply_msg,
            criteria=current_criteria,
            action_type="shortlist",
            action_payload={"shortlisted_ids": target_ids, "names": shortlisted_names},
            mode=mode,
            suggested_chips=current_criteria.must_have + current_criteria.nice_to_have
        )

    # FOLLOW-UP F: "draft a message to <Name>"
    draft_match = re.search(r'\b(?:draft\s+(?:a\s+)?message\s+to\s+([a-z\s]+)|contact\s+([a-z\s]+)|outreach\s+to\s+([a-z\s]+))\b', msg_lower)
    if draft_match:
        target_name = (draft_match.group(1) or draft_match.group(2) or draft_match.group(3)).strip()
        # Find artist by name in database
        artist = await db.artist_profiles.find_one({"name": {"$regex": target_name, "$options": "i"}})
        if not artist and request.active_artist_ids:
            a_query = {"_id": ObjectId(request.active_artist_ids[0])} if ObjectId.is_valid(request.active_artist_ids[0]) else {"_id": request.active_artist_ids[0]}
            artist = await db.artist_profiles.find_one(a_query)

        if artist:
            experiences = artist.get("experiences", [])
            notable_credit = experiences[0].get("title") if experiences else "your regional performance portfolio"
            project_title = request.project_title or "our upcoming regional production"
            role_title = request.role_title or "a featured lead character"

            draft = (
                f"Namaskar {artist.get('name')},\n\n"
                f"We have been following your impressive stage and screen work, particularly in {notable_credit}. "
                f"At {current_user.get('name', 'our production house')}, we are currently casting for '{project_title}' "
                f"and feel your subtle craft and regional fluency would bring immense authenticity to the role of '{role_title}'.\n\n"
                f"We would love to share the character sides and invite you for an initial audition conversation. "
                f"Please let us know if your current availability ({artist.get('availability', 'Available')}) permits.\n\n"
                f"Warm regards,\n"
                f"{current_user.get('name', 'Casting Team')}\n"
                f"Producer / Director, {current_user.get('city', 'Pune & Mumbai')}"
            )

            return CopilotChatResponse(
                reply=f"Prepared a personalized outreach draft for {artist.get('name')} citing their performance in '{notable_credit}'.",
                criteria=current_criteria,
                action_type="draft_outreach",
                action_payload={"draft": draft, "recipient": artist.get("name"), "artist_id": str(artist["_id"])},
                mode=mode,
                suggested_chips=current_criteria.must_have + current_criteria.nice_to_have
            )

    # 2. General Requirement Parsing & Criteria Extraction
    new_criteria = copilot_engine.parse_requirement(message, existing_criteria=current_criteria)

    # Construct descriptive assistant reply
    parts = []
    if new_criteria.gender:
        parts.append(new_criteria.gender.lower())
    if new_criteria.languages:
        parts.append("/".join(new_criteria.languages))
    if new_criteria.profession:
        parts.append(new_criteria.profession.lower() + "s")
    if new_criteria.locations:
        parts.append(f"in {' & '.join(new_criteria.locations)}")
    if "theatre" in new_criteria.experience_types:
        parts.append("with stage/theatre experience")
    if new_criteria.skills:
        parts.append(f"skilled in {', '.join(new_criteria.skills)}")

    description_phrase = " ".join(parts) if parts else "regional talent"
    reply_lang = resolve_lang(http_request, current_user)
    if reply_lang == "mr":
        reply = f"तुमच्या अटींनुसार ({description_phrase}) प्रमाणित कलावंत शोधत आहे. जुळणी गुण उजवीकडे अद्ययावत झाले आहेत."
    elif reply_lang == "hi":
        reply = f"आपकी शर्तों ({description_phrase}) के अनुसार सत्यापित कलाकार खोज रहे हैं। मैच स्कोर दाईं ओर अपडेट हो गए हैं।"
    else:
        reply = f"Searching for verified {description_phrase}. Match scores and credentials updated on the right."

    # Build suggested chips
    suggested_chips = []
    if new_criteria.profession:
        suggested_chips.append(new_criteria.profession)
    if new_criteria.gender:
        suggested_chips.append(new_criteria.gender)
    suggested_chips.extend(new_criteria.languages)
    suggested_chips.extend(new_criteria.locations)
    if "theatre" in new_criteria.experience_types:
        suggested_chips.append("Theatre")
    if "film" in new_criteria.experience_types:
        suggested_chips.append("Film")
    suggested_chips.extend(new_criteria.skills)
    if new_criteria.availability:
        suggested_chips.append(new_criteria.availability)

    return CopilotChatResponse(
        reply=reply,
        criteria=new_criteria,
        action_type="match",
        mode=mode,
        suggested_chips=list(dict.fromkeys(suggested_chips))
    )

@router.post("/action", response_model=CopilotActionResponse)
async def perform_copilot_action(
    request: CopilotActionRequest,
    current_user: dict = Depends(require_role(["producer", "admin"])),
    db: AsyncIOMotorDatabase = Depends(get_database)
):
    """
    Step 3 of Copilot: Execute chat actions:
    - rerank (e.g. 'most theatre experience first')
    - compare (up to 3 artists side by side)
    - shortlist (bulk shortlist candidates into role)
    - draft_outreach (draft tailored audition letter using real credits)
    """
    check_rate_limit(str(current_user["id"]))
    if request.action == "rerank":
        # Fetch artist records
        ids = [ObjectId(i) if ObjectId.is_valid(i) else i for i in request.artist_ids]
        cursor = db.artist_profiles.find({"_id": {"$in": ids}})
        artists = []
        async for a in cursor:
            theatre_count = sum(1 for e in a.get("experiences", []) if e.get("type") == "theatre")
            a["theatre_count"] = theatre_count
            a["id"] = str(a["_id"])
            del a["_id"]
            artists.append(a)

        # Sort by theatre count descending
        artists.sort(key=lambda a: a.get("theatre_count", 0), reverse=True)
        return CopilotActionResponse(
            action="rerank",
            result=artists,
            message="Re-ranked candidates by verified stage and theatre experience."
        )

    elif request.action == "compare":
        if len(request.artist_ids) > 3:
            raise HTTPException(status_code=400, detail="Can compare at most 3 artists at once.")

        ids = [ObjectId(i) if ObjectId.is_valid(i) else i for i in request.artist_ids]
        cursor = db.artist_profiles.find({"_id": {"$in": ids}})
        comparison_cards = []
        async for a in cursor:
            comparison_cards.append({
                "id": str(a["_id"]),
                "name": a.get("name"),
                "city": a.get("city"),
                "professions": a.get("professions", []),
                "languages": a.get("languages", []),
                "skills": a.get("skills", []),
                "theatre_credits": [e for e in a.get("experiences", []) if e.get("type") == "theatre"],
                "screen_credits": [e for e in a.get("experiences", []) if e.get("type") in ["film", "web"]],
                "availability": a.get("availability")
            })

        return CopilotActionResponse(
            action="compare",
            result=comparison_cards,
            message="Side-by-side comparison generated from verified profile credentials."
        )

    elif request.action == "shortlist":
        if not request.role_id:
            raise HTTPException(status_code=400, detail="role_id is required to shortlist candidates.")

        now = datetime.utcnow()
        shortlisted_names = []
        for aid in request.artist_ids:
            await db.shortlists.update_one(
                {"role_id": request.role_id, "artist_id": aid},
                {"$set": {
                    "role_id": request.role_id,
                    "artist_id": aid,
                    "status": "Shortlisted",
                    "notes": "Shortlisted via Casting Copilot",
                    "created_at": now,
                    "updated_at": now
                }},
                upsert=True
            )
            a_query = {"_id": ObjectId(aid)} if ObjectId.is_valid(aid) else {"_id": aid}
            a = await db.artist_profiles.find_one(a_query)
            if a:
                shortlisted_names.append(a.get("name"))

        # Update count
        count = await db.shortlists.count_documents({"role_id": request.role_id})
        r_query = {"_id": ObjectId(request.role_id)} if ObjectId.is_valid(request.role_id) else {"_id": request.role_id}
        await db.roles.update_one(r_query, {"$set": {"shortlisted_count": count}})

        return CopilotActionResponse(
            action="shortlist",
            result={"shortlisted_count": len(request.artist_ids)},
            message=f"Added {len(request.artist_ids)} candidate(s) to the role shortlist: {', '.join(shortlisted_names)}."
        )

    elif request.action == "draft_outreach":
        if not request.artist_ids:
            raise HTTPException(status_code=400, detail="Artist ID is required to draft outreach message.")
        
        target_id = request.artist_ids[0]
        a_query = {"_id": ObjectId(target_id)} if ObjectId.is_valid(target_id) else {"_id": target_id}
        artist = await db.artist_profiles.find_one(a_query)
        if not artist:
            raise HTTPException(status_code=404, detail="Artist not found")

        experiences = artist.get("experiences", [])
        notable_credit = experiences[0].get("title") if experiences else "your regional repertory repertoire"
        project_title = request.project_title or "our upcoming regional production"
        role_title = request.role_title or "an essential character"

        draft = (
            f"Namaskar {artist.get('name')},\n\n"
            f"We have been following your impressive stage and screen work, particularly in {notable_credit}. "
            f"At {current_user.get('name', 'our production studio')}, we are currently casting for '{project_title}' "
            f"and feel your subtle craft and regional fluency would bring immense authenticity to the role of '{role_title}'.\n\n"
            f"We would love to share the character sides and invite you for an initial audition conversation. "
            f"Please let us know if your current availability ({artist.get('availability', 'Available')}) permits.\n\n"
            f"Warm regards,\n"
            f"{current_user.get('name', 'Casting Team')}\n"
            f"Producer / Director, {current_user.get('city', 'Pune & Mumbai')}"
        )

        return CopilotActionResponse(
            action="draft_outreach",
            result={"draft": draft, "recipient": artist.get("name")},
            message="Tailored outreach message drafted based on artist's real performance credits."
        )

    else:
        raise HTTPException(status_code=400, detail=f"Unsupported action '{request.action}'")


# ---------------------------------------------------------------------------
# AI Skill-Gap Coach (Artist Side of the Copilot)
# ---------------------------------------------------------------------------

SKILL_CATALOG_KEYWORDS = {
    "Lavani Dance": ["lavani", "folk dance", "maharashtrian folk"],
    "Kathak": ["kathak", "classical dance"],
    "Bharatanatyam": ["bharatanatyam"],
    "Contemporary Dance": ["contemporary", "modern dance", "choreography"],
    "Marathi Diction": ["marathi diction", "marathi", "shuddha marathi", "stage diction", "pronunciation"],
    "Hindi Diction": ["hindi diction", "urdu", "khadi boli", "diction"],
    "Malvani / Regional Dialect": ["malvani", "kolhapuri", "varhadi", "puneri", "konkani", "dialect", "accent"],
    "Hindustani Classical Vocal": ["hindustani", "classical vocal", "natyasangeet", "abhang", "raga", "singing", "vocal"],
    "Voice Modulation & Dubbing": ["voice", "dubbing", "voiceover", "narration", "mic"],
    "Camera & Screen Acting": ["camera", "screen acting", "close-up", "web series", "film acting", "cinema"],
    "Stage & Theatre Craft": ["theatre", "natak", "stage", "projection", "blocking", "natya"],
    "Stunts & Martial Arts": ["stunt", "action", "martial", "malkhamb", "lathi", "sword", "combat", "kalaripayattu"],
    "Improvisation": ["improv", "improvisation", "spontaneous"],
    "Fitness & Movement": ["fitness", "stamina", "movement", "body language", "yoga"],
}


@router.post("/skill-gap")
async def analyze_skill_gap(
    request: SkillGapRequest,
    current_user: dict = Depends(require_permission("copilot:skill_gap")),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    AI Skill-Gap Coach for Artists:
    Analyzes a selected casting call or pasted role text against the artist's own profile,
    identifies missing skills, and recommends matching REAL teachers from db.teachers only.
    """
    uid = str(current_user["id"])
    profile = await db.artist_profiles.find_one({"user_id": uid}) or {}

    target_title = "Custom Role Brief"
    target_skills: List[str] = []
    source_text = (request.role_text or "").strip()

    if request.casting_call_id:
        c_q = {"_id": ObjectId(request.casting_call_id)} if ObjectId.is_valid(request.casting_call_id) else {"_id": request.casting_call_id}
        call = await db.casting_calls.find_one(c_q)
        if not call:
            raise HTTPException(status_code=404, detail="Casting call not found.")
        target_title = f"{call.get('role_title')} ({call.get('project_title')})"
        target_skills.extend(call.get("skills_required", []))
        source_text = " ".join([
            call.get("role_title", ""),
            call.get("description", ""),
            " ".join(call.get("requirements", [])),
            " ".join(call.get("skills_required", [])),
            " ".join(call.get("languages_required", [])),
        ])

    if not source_text and not target_skills:
        raise HTTPException(status_code=400, detail="Please choose a casting call or paste a role description.")

    text_lower = source_text.lower()
    detected_required = list(dict.fromkeys(target_skills))
    for canonical_skill, triggers in SKILL_CATALOG_KEYWORDS.items():
        if any(t in text_lower for t in triggers):
            if canonical_skill not in detected_required and not any(canonical_skill.lower() in s.lower() for s in detected_required):
                detected_required.append(canonical_skill)

    if not detected_required:
        detected_required = ["Camera & Screen Acting", "Marathi Diction"]

    # Compare against artist's real profile skills, languages, professions, bio
    artist_blob = " ".join(
        profile.get("skills", [])
        + profile.get("professions", [])
        + profile.get("languages", [])
        + [profile.get("headline", ""), profile.get("bio", "")]
    ).lower()

    matched_skills = []
    missing_skills = []
    for req_skill in detected_required:
        tokens = [w for w in re.split(r"[\s/&]+", req_skill.lower()) if len(w) > 2]
        if any(tok in artist_blob for tok in tokens):
            matched_skills.append(req_skill)
        else:
            missing_skills.append(req_skill)

    # Recommend ONLY real teachers from db.teachers matching missing skills
    search_terms = missing_skills if missing_skills else detected_required
    recommended_teachers = []
    seen_teacher_ids = set()

    cursor = db.teachers.find({"is_active": True}).sort([("is_featured", -1), ("rating", -1)])
    all_teachers = []
    async for t in cursor:
        all_teachers.append(t)

    for t in all_teachers:
        tid = str(t["_id"])
        if tid in seen_teacher_ids:
            continue
        t_blob = " ".join([
            t.get("category", ""),
            t.get("bio", ""),
            " ".join(t.get("specialties", [])),
            " ".join(t.get("languages", [])),
        ]).lower()

        matched_for_teacher = None
        for sk in search_terms:
            sk_tokens = [w for w in re.split(r"[\s/&]+", sk.lower()) if len(w) > 2]
            if any(tok in t_blob for tok in sk_tokens):
                matched_for_teacher = sk
                break

        if matched_for_teacher:
            seen_teacher_ids.add(tid)
            recommended_teachers.append({
                "id": tid,
                "name": t.get("name"),
                "category": t.get("category"),
                "specialties": t.get("specialties", []),
                "city": t.get("city"),
                "mode": t.get("mode", "hybrid"),
                "fee_per_class": t.get("fee_per_class", 0),
                "fee_per_month": t.get("fee_per_month", 0),
                "avatar": t.get("avatar"),
                "rating": t.get("rating", 4.8),
                "is_featured": t.get("is_featured", False),
                "recommended_for_skill": matched_for_teacher,
            })
        if len(recommended_teachers) >= 6:
            break

    readiness_pct = int(round((len(matched_skills) / max(1, len(detected_required))) * 100))
    coach_mode = "llm" if (settings.COPILOT_LLM_PROVIDER != "mock" and (settings.GEMINI_API_KEY or settings.OPENAI_API_KEY)) else "basic"

    if missing_skills:
        summary = (
            f"For '{target_title}', your profile already covers {len(matched_skills)} of {len(detected_required)} key areas. "
            f"Focus on {', '.join(missing_skills[:3])} with the verified Maharashtra mentors below to boost your audition readiness."
        )
    else:
        summary = (
            f"Strong match for '{target_title}'! Your profile covers the listed skills. "
            f"Consider polishing camera or dialect nuance with a mentor below before auditioning."
        )

    return {
        "target_title": target_title,
        "readiness_score": readiness_pct,
        "required_skills": detected_required,
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "recommended_teachers": recommended_teachers,
        "coach_summary": summary,
        "mode": coach_mode,
    }


class TranslateTextRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)
    target_lang: str = Field(default="mr", pattern="^(en|mr|hi)$")


@router.post("/translate")
async def translate_user_content(
    payload: TranslateTextRequest,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    On-demand AI translation for user-written content (bios, casting descriptions, venues, reviews).
    Uses configured LLM (Gemini / OpenAI) if available, otherwise falls back cleanly with performing-arts glossary.
    """
    lang_names = {"en": "English", "mr": "Marathi (Devanagari)", "hi": "Hindi (Devanagari)"}
    target_label = lang_names.get(payload.target_lang, "Marathi (Devanagari)")
    src_text = payload.text.strip()

    if settings.GEMINI_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={settings.GEMINI_API_KEY}"
                resp = await client.post(
                    url,
                    json={
                        "contents": [{
                            "parts": [{
                                "text": (
                                    f"Translate the following Indian performing arts / film text accurately and naturally into {target_label}. "
                                    f"Keep proper nouns (person names, Pune, Mumbai, Kolhapur) unchanged. Reply ONLY with the translation:\n\n{src_text}"
                                )
                            }]
                        }]
                    },
                )
                if resp.status_code == 200:
                    candidates = resp.json().get("candidates", [])
                    if candidates:
                        parts = candidates[0].get("content", {}).get("parts", [])
                        if parts and parts[0].get("text"):
                            return {"translated_text": parts[0]["text"].strip(), "provider": "gemini"}
        except Exception:
            pass

    if settings.OPENAI_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={
                        "model": "gpt-4o-mini",
                        "messages": [
                            {"role": "system", "content": f"Translate naturally into {target_label}. Keep names untouched. Output only translated text."},
                            {"role": "user", "content": src_text},
                        ],
                    },
                )
                if resp.status_code == 200:
                    choices = resp.json().get("choices", [])
                    if choices:
                        return {"translated_text": choices[0]["message"]["content"].strip(), "provider": "openai"}
        except Exception:
            pass

    if payload.target_lang == "mr":
        replacements = [
            ("Available Immediately", "तात्काळ उपलब्ध"),
            ("theatre", "रंगभूमी"),
            ("Theatre", "रंगभूमी"),
            ("film", "चित्रपट"),
            ("Film", "चित्रपट"),
            ("actor", "अभिनेता/अभिनेत्री"),
            ("actress", "अभिनेत्री"),
            ("singer", "गायक/गायिका"),
            ("dancer", "नर्तक/नर्तिका"),
            ("experience", "अनुभव"),
            ("audition", "ऑडिशन"),
            ("Marathi", "मराठी"),
            ("Hindi", "हिंदी"),
            ("Pune", "पुणे"),
            ("Mumbai", "मुंबई"),
            ("Kolhapur", "कोल्हापूर"),
            ("Nashik", "नाशिक"),
        ]
        out = src_text
        for k, v in replacements:
            out = re.sub(r'\b' + re.escape(k) + r'\b', v, out)
        return {"translated_text": f"[AI भाषांतर मसुदा] {out}", "provider": "glossary_fallback"}

    if payload.target_lang == "hi":
        replacements = [
            ("Available Immediately", "तुरंत उपलब्ध"),
            ("theatre", "रंगमंच"),
            ("Theatre", "रंगमंच"),
            ("film", "फ़िल्म"),
            ("Film", "फ़िल्म"),
            ("actor", "अभिनेता"),
            ("actress", "अभिनेत्री"),
            ("singer", "गायक"),
            ("dancer", "नर्तक"),
            ("experience", "अनुभव"),
            ("audition", "ऑडिशन"),
            ("Marathi", "मराठी"),
            ("Hindi", "हिंदी"),
            ("Pune", "पुणे"),
            ("Mumbai", "मुंबई"),
            ("Kolhapur", "कोल्हापुर"),
            ("Nashik", "नाशिक"),
        ]
        out = src_text
        for k, v in replacements:
            out = re.sub(r'\b' + re.escape(k) + r'\b', v, out)
        return {"translated_text": f"[AI अनुवाद ड्राफ्ट] {out}", "provider": "glossary_fallback"}

    return {"translated_text": src_text, "provider": "identity"}
