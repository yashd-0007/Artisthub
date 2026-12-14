import os
import sys

# Script to generate backend/scripts/seed_data.py with rich high-res photos and 4-8 gallery images per artist
script_content = '''import os
import sys
import asyncio
from datetime import datetime, timedelta
from motor.motor_asyncio import AsyncIOMotorClient
import bcrypt

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from app.schemas.artist_profile import calculate_completeness
from app.core.config import settings

def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode('utf-8')[:72], bcrypt.gensalt()).decode('utf-8')

MONGODB_URL = os.getenv("MONGODB_URL", settings.MONGODB_URL if hasattr(settings, "MONGODB_URL") else "mongodb://127.0.0.1:27017")
DATABASE_NAME = os.getenv("DATABASE_NAME", settings.DATABASE_NAME if hasattr(settings, "DATABASE_NAME") else "artisthub_db")

CLOUDINARY_CLOUD_NAME = getattr(settings, "CLOUDINARY_CLOUD_NAME", "") or os.getenv("CLOUDINARY_CLOUD_NAME", "")
CLOUDINARY_API_KEY = getattr(settings, "CLOUDINARY_API_KEY", "") or os.getenv("CLOUDINARY_API_KEY", "")
CLOUDINARY_API_SECRET = getattr(settings, "CLOUDINARY_API_SECRET", "") or os.getenv("CLOUDINARY_API_SECRET", "")

def upload_image_sync(image_url: str, public_id_prefix: str, title: str) -> dict:
    if CLOUDINARY_CLOUD_NAME and CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET:
        try:
            import cloudinary
            import cloudinary.uploader
            cloudinary.config(
                cloud_name=CLOUDINARY_CLOUD_NAME,
                api_key=CLOUDINARY_API_KEY,
                api_secret=CLOUDINARY_API_SECRET,
                secure=True
            )
            res = cloudinary.uploader.upload(
                image_url,
                folder=f"artisthub/seed/{public_id_prefix}",
                resource_type="image"
            )
            return {
                "type": "image",
                "url": res.get("secure_url", image_url),
                "title": title,
                "public_id": res.get("public_id"),
                "created_at": datetime.utcnow()
            }
        except Exception as e:
            print(f"Cloudinary upload skipped ({e}); using direct high-res URL.")

    return {
        "type": "image",
        "url": image_url,
        "title": title,
        "public_id": None,
        "created_at": datetime.utcnow()
    }

ARTIST_CATALOG = [
    {
        "name": "Tanvi Kulkarni",
        "gender": "Female",
        "city": "Pune",
        "professions": ["Actor", "Theatre Artist"],
        "headline": "Experimental Marathi theatre actor & screen performer",
        "bio": "Over 8 years of intensive stagecraft across Pune's Natak repertory and independent Marathi cinema. Trained in physical theatre, vocal projection, and subtle on-camera character studies.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Classical Monologue", "Improvisation", "Vocal Modulations", "Physical Theatre", "Dialect Coaching"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Studio Portrait - Editorial Headshot"),
            ("https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80", "Dramatic Monologue Study - Wada Chirebandi"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Live Theatrical Lighting Performance"),
            ("https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=1200&q=80", "Full-Length Character Costume - Traditional Saree"),
            ("https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1200&q=80", "Golden Hour Outdoor Profile - PIFF Feature Still"),
            ("https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=1200&q=80", "Intense Micro-Expression Screen Test")
        ],
        "experiences": [
            {"type": "theatre", "title": "Wada Chirebandi", "year": "2023", "role": "Lead - Vahini", "location": "Bharat Natya Mandir, Pune"},
            {"type": "film", "title": "Ghaat (Indie Feature)", "year": "2022", "role": "Supporting - Sunita", "location": "PIFF Official Selection"},
            {"type": "web", "title": "Kothrud Files (Planet Marathi)", "year": "2024", "role": "Recurring - Ananya", "location": "Streaming"}
        ]
    },
    {
        "name": "Sarang Deshpande",
        "gender": "Male",
        "city": "Mumbai",
        "professions": ["Cinematographer"],
        "headline": "Visual storyteller specializing in naturalistic lighting & anamorphic frames",
        "bio": "FTII Pune alumnus with 10 feature and web projects. Known for nuanced low-light compositions that honor Mumbai's raw textures and Maharashtra's rural landscapes.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["ARRI Alexa Mini LF", "Steadicam", "Vintage Lenses", "Color Grading (DaVinci)", "Guerilla Lighting"],
        "availability": "Booking for Q2",
        "avatar": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Director of Photography Profile"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Location Scouting in Western Ghats"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Low-Light Anamorphic Camera Setup"),
            ("https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=1200&q=80", "Steadicam Rigging & Balancing"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Color Timing & DaVinci Grading Suite")
        ],
        "experiences": [
            {"type": "film", "title": "Kasav Express", "year": "2024", "role": "Director of Photography", "location": "National Film Award Nominee"},
            {"type": "web", "title": "Bhendi Bazaar Noir", "year": "2023", "role": "Cinematographer (6 Episodes)", "location": "Major OTT"}
        ]
    },
    {
        "name": "Radhika Joshi",
        "gender": "Female",
        "city": "Pune",
        "professions": ["Singer", "Music Director"],
        "headline": "Hindustani classical vocalist & contemporary score composer",
        "bio": "Kirana Gharana disciple blending Natyasangeet traditions with atmospheric contemporary synth scores. Composer for award-winning Marathi short films.",
        "languages": ["Marathi", "Hindi"],
        "skills": ["Natyasangeet", "Hindustani Classical", "Logic Pro", "Harmonium", "Acoustic Arranging"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Classical Vocalist Official Portrait"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Vocal Booth Mic Check - Logic Pro Session"),
            ("https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1200&q=80", "Live Natyasangeet Recital - Tilak Smarak"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Harmonium Arrangement & Composition"),
            ("https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80", "Acoustic Score Production Session"),
            ("https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=1200&q=80", "MAMI Film Festival Premiere Concert")
        ],
        "experiences": [
            {"type": "theatre", "title": "Sangeet Devbabhali Reprise", "year": "2023", "role": "Music Director & Lead Vocalist", "location": "Tilak Smarak Mandir, Pune"},
            {"type": "film", "title": "Kevada (Short)", "year": "2024", "role": "Original Score & Vocals", "location": "MAMI Film Festival"}
        ]
    },
    {
        "name": "Omkar Shinde",
        "gender": "Male",
        "city": "Mumbai",
        "professions": ["Actor", "Dancer"],
        "headline": "High-energy screen actor trained in Lavani, Folk & Martial Arts",
        "bio": "Experienced in commercial cinema, television drama, and live theatrical dance productions. Adept at intense physical character roles.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Traditional Folk Dance", "Lavani", "Action & Stunts", "Koli Dialect", "Stage Combat"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "High-Energy Screen Headshot"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Traditional Folk Dance Stance"),
            ("https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=1200&q=80", "Stage Stunt & Combat Demonstration"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Theatrical Costume - Rani Phadachi"),
            ("https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=1200&q=80", "Live Folk Performance Still")
        ],
        "experiences": [
            {"type": "film", "title": "Rani Phadachi", "year": "2023", "role": "Supporting Lead - Tukaram", "location": "Theatrical Release"},
            {"type": "theatre", "title": "Moruchi Mavshi Revived", "year": "2022", "role": "Bandya", "location": "Shivaji Mandir, Dadar"}
        ]
    },
    {
        "name": "Pooja Sawant-Bhave",
        "gender": "Female",
        "city": "Pune",
        "professions": ["Writer", "Editor"],
        "headline": "Screenwriter & dramatic script editor for regional cinema",
        "bio": "Specializing in character-driven narratives highlighting contemporary family dynamics, historical dramas, and realistic rural-urban migration stories.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Script Doctoring", "Dialogue Writing", "Premiere Pro", "Subtitling", "Story Outlining"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=1200&q=80", "Screenwriter Editorial Portrait"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Table Read & Dialogue Revisions"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Editing Suite Narrative Assembly"),
            ("https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80", "Award Gala - Paoolwaat Recognition"),
            ("https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1200&q=80", "Writers' Masterclass in Kothrud")
        ],
        "experiences": [
            {"type": "film", "title": "Paoolwaat (Feature)", "year": "2023", "role": "Screenplay & Dialogues", "location": "State Award Winner"}
        ]
    },
    {
        "name": "Vikram Gaikwad",
        "gender": "Male",
        "city": "Kolhapur",
        "professions": ["Actor"],
        "headline": "Veteran character actor with 15+ years of intense regional theatre",
        "bio": "Known for gritty, authoritative, and layered characters across Marathi cinema and state drama competitions. Deep cultural dialect fluency.",
        "languages": ["Marathi", "Hindi"],
        "skills": ["Baritone Voice Acting", "Malvani/Kolhapuri Accents", "Period Dramas", "Method Acting"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Veteran Character Headshot"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Stage Transformation - Khan Saheb"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Authoritative Screen Close-Up"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Repertory Green Room Portrait"),
            ("https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=1200&q=80", "Kolhapuri Royal Court Still")
        ],
        "experiences": [
            {"type": "theatre", "title": "Kattyar Kaljat Ghusli", "year": "2021", "role": "Khan Saheb (Touring)", "location": "Multiple Cities"}
        ]
    },
    {
        "name": "Gauri Patwardhan",
        "gender": "Female",
        "city": "Pune",
        "professions": ["Actor", "Theatre Artist"],
        "headline": "Physical theatre exponent & voice artist for documentaries",
        "bio": "Alumna of Lalit Kala Kendra (Pune University). Extensive training in Kathakali eye gestures and naturalistic Marathi speech modulations.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Voice Acting", "Physical Theatre", "Kathak", "Contemporary Drama"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80", "Physical Theatre Performer Headshot"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Kathakali Mudra & Eye Gesture Study"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Bal Gandharva Stage Performance - Sakharam Binder"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Dramatic Expression in Low-Key Shadow"),
            ("https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=1200&q=80", "Full-Length Experimental Dance Posture"),
            ("https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1200&q=80", "Lalit Kala Kendra Rehearsal Space")
        ],
        "experiences": [
            {"type": "theatre", "title": "Sakharam Binder", "year": "2024", "role": "Champa", "location": "Bal Gandharva Ranga Mandir"}
        ]
    },
    {
        "name": "Aniket Mahajan",
        "gender": "Male",
        "city": "Nashik",
        "professions": ["Cinematographer"],
        "headline": "Documentary & indie narrative cinematographer",
        "bio": "Focuses on rural Maharashtra stories with organic handheld cinematography and sensitive natural lighting.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Sony FX6", "Gimbal Operation", "Documentary Camera", "Low Light Lighting"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=1200&q=80", "Cinematographer Headshot"),
            ("https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=1200&q=80", "Documentary Camera Rig on Field"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Godavari River Sunrise Shot"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Handheld Sony FX6 Operation"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Festival Screening Panel - PIFF")
        ],
        "experiences": [
            {"type": "film", "title": "Godavari Kinare", "year": "2023", "role": "DoP", "location": "PIFF Showcase"}
        ]
    },
    {
        "name": "Shilpa Chitnis",
        "gender": "Female",
        "city": "Mumbai",
        "professions": ["Singer", "Actor"],
        "headline": "Semi-classical singer & musical theatre lead",
        "bio": "Performs across Mumbai theatrical revivals. Trained in light classical Natyasangeet and western cabaret vocals.",
        "languages": ["Marathi", "Hindi", "English", "Gujarati"],
        "skills": ["Natyasangeet", "Soprano Vocals", "Sight Reading", "Harmonium"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=1200&q=80", "Musical Theatre Lead Headshot"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Prithvi Theatre Stage Recital - Ekach Pyala"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Soprano Vocal Recording"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Classical Raag Rehearsal Still"),
            ("https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80", "Costumed Theatrical Portrait"),
            ("https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1200&q=80", "Backstage Musical Score Review")
        ],
        "experiences": [
            {"type": "theatre", "title": "Ekach Pyala Revived", "year": "2023", "role": "Sindhu", "location": "Prithvi Theatre, Juhu"}
        ]
    },
    {
        "name": "Makarand Tambe",
        "gender": "Male",
        "city": "Pune",
        "professions": ["Writer", "Theatre Artist"],
        "headline": "Satirical playwright and comedy screenwriter",
        "bio": "Winner of state Purushottam Karandak drama trophies. Writes witty, poignant dialogue rooted in Pune's urban subculture.",
        "languages": ["Marathi", "English"],
        "skills": ["Satire", "Dialogue Writing", "Playwriting", "Story Editing"],
        "availability": "Booking for Q2",
        "avatar": "https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?auto=format&fit=crop&w=1200&q=80", "Playwright & Satirist Portrait"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Play Rehearsal Direction - Cyber Natak"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Tilak Smarak Mandir Backstage"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Writing Desk & Puneri Satire Manuscripts"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Purushottam Karandak Award Stage")
        ],
        "experiences": [
            {"type": "theatre", "title": "Cyber Natak", "year": "2024", "role": "Playwright & Director", "location": "Tilak Smarak Mandir"}
        ]
    },
    {
        "name": "Sayali Sanzgiri",
        "gender": "Female",
        "city": "Mumbai",
        "professions": ["Actor"],
        "headline": "Nuanced screen actor adept in urban drama and television miniseries",
        "bio": "Graduate of Mumbai Academy of Moving Image workshop. 5 years of steady supporting and lead work in streaming productions.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Emotional Recall", "Camera Subtle Acting", "Voice Modulations"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1548142813-c348350df52b?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1548142813-c348350df52b?auto=format&fit=crop&w=1200&q=80", "Urban Drama Headshot"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Streaming Series Close-Up - Dadar Central"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Subtle Emotional Transition Shot"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Evening Studio Lighting Setup"),
            ("https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=1200&q=80", "Character Outfit - Corporate Investigator")
        ],
        "experiences": [{"type": "web", "title": "Dadar Central", "year": "2023", "role": "Lead - Meera", "location": "Zee5"}]
    },
    {
        "name": "Amol Deshmukh",
        "gender": "Male",
        "city": "Pune",
        "professions": ["Editor"],
        "headline": "Feature film & documentary editor with rhythmic pacing expertise",
        "bio": "Edited 4 independent feature films showcased at IFFI and PIFF. Expert in pacing dialogue-heavy regional narratives.",
        "languages": ["Marathi", "English", "Hindi"],
        "skills": ["DaVinci Resolve", "Avid Media Composer", "Sound Design Sync", "Multi-Cam Editing"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=1200&q=80", "Film Editor Headshot"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Post-Production Suite Console"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "DaVinci Resolve Timeline Review"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Director-Editor Sync Session"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "IFFI Feature Cut Screening")
        ],
        "experiences": [{"type": "film", "title": "Shantata", "year": "2023", "role": "Chief Editor", "location": "Theatrical"}]
    },
    {
        "name": "Ketaki Mategaonkar-Joshi",
        "gender": "Female",
        "city": "Pune",
        "professions": ["Singer", "Actor"],
        "headline": "Playback vocalist & musical theatre lead with classical roots",
        "bio": "Recorded over 30 regional film tracks. Versatile across semi-classical, folk abhangs, and contemporary indie pop.",
        "languages": ["Marathi", "Hindi"],
        "skills": ["Abhang", "Studio Recording", "Sight Reading", "Harmony Arranging"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=1200&q=80", "Playback Singer Portrait"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Recording Studio Mic Setup"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Stage Abhang Recital - Alandi Yatra"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Musical Theatre Rehearsal Still"),
            ("https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80", "Acoustic Folk Performance"),
            ("https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1200&q=80", "Single Launch Media Event")
        ],
        "experiences": [{"type": "film", "title": "Bhavgeet Anand", "year": "2024", "role": "Playback Singer", "location": "Studio Release"}]
    },
    {
        "name": "Kedar Shirodkar",
        "gender": "Male",
        "city": "Kolhapur",
        "professions": ["Music Director"],
        "headline": "Acoustic folk and orchestral background score specialist",
        "bio": "Infuses traditional Dhangari dhol and tutari into cinematic orchestral arrangements. Master of emotional Leitmotifs.",
        "languages": ["Marathi", "Hindi"],
        "skills": ["Cubase", "Live Percussion Arranging", "Orchestration", "Folk Fusion"],
        "availability": "Booking for Q2",
        "avatar": "https://images.unsplash.com/photo-1521119989659-a83eee488004?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1521119989659-a83eee488004?auto=format&fit=crop&w=1200&q=80", "Composer Studio Profile"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Orchestral Scoring Stage"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Live Percussion Recording"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Folk Instrument Arranging"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Film Premiere Score Review")
        ],
        "experiences": [{"type": "film", "title": "Sahyadri Veer", "year": "2023", "role": "Composer", "location": "Regional Release"}]
    },
    {
        "name": "Madhura Velankar-Sathe",
        "gender": "Female",
        "city": "Mumbai",
        "professions": ["Actor", "Theatre Artist"],
        "headline": "Celebrated stage and television performer with 12+ years experience",
        "bio": "Recognized for strong dramatic portrayals of complex women in Marathi classics and contemporary experimental pieces.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Dramatic Monologues", "Stage Command", "Script Interpretation"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=1200&q=80", "Distinguished Performer Headshot"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Stage Classic - Aamhi Doghi"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Dramatic Climax Monologue"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Dadar Ranga Mandir Green Room"),
            ("https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=1200&q=80", "Character Still - Social Drama")
        ],
        "experiences": [{"type": "theatre", "title": "Aamhi Doghi", "year": "2022", "role": "Lead - Rohini", "location": "Dadar Ranga Mandir"}]
    },
    {
        "name": "Sumeet Raghunath",
        "gender": "Male",
        "city": "Pune",
        "professions": ["Actor"],
        "headline": "Charismatic character actor known for comic timing and emotional range",
        "bio": "Experienced across stage, web series, and television. Trained in commedia dell'arte and authentic Puneri dialogue delivery.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Comic Timing", "Puneri Accent", "Improvisation", "Character Voices"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&w=1200&q=80", "Comedic & Character Headshot"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Web Comedy Shoot - Kaka Mala Vachva"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Improvisational Comedy Showcase"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Puneri Wada On-Location Still"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Character Expression Switch Study")
        ],
        "experiences": [{"type": "web", "title": "Kaka Mala Vachva", "year": "2024", "role": "Main Lead", "location": "YouTube Web Series"}]
    },
    {
        "name": "Aishwarya Narkar-Bendre",
        "gender": "Female",
        "city": "Satara",
        "professions": ["Dancer", "Actor"],
        "headline": "Traditional Lavani exponent and historical drama performer",
        "bio": "Trained under legendary Gurus in Sangli and Kolhapur. Brings poise, rhythmic precision, and authentic regional Bhavna.",
        "languages": ["Marathi", "Hindi"],
        "skills": ["Traditional Lavani", "Adakari", "Ghungroo Control", "Koli Dance"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1519699047748-de8e457a634e?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1519699047748-de8e457a634e?auto=format&fit=crop&w=1200&q=80", "Lavani Exponent Classical Headshot"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Stage Soloist in Nauvari Saree"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Adakari & Facial Expression Nuance"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Ghungroo Footwork & Dynamic Stance"),
            ("https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80", "Folk Heritage Tour Performance"),
            ("https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1200&q=80", "Traditional Stage Lighting Portrait")
        ],
        "experiences": [{"type": "theatre", "title": "Lavani Mahotsav", "year": "2023", "role": "Principal Soloist", "location": "State Cultural Tour"}]
    },
    {
        "name": "Chinmay Khedekar",
        "gender": "Male",
        "city": "Nashik",
        "professions": ["Writer"],
        "headline": "Dialogue writer and historical researcher for screen and stage",
        "bio": "Deep knowledge of 17th-century Maratha history, Modi script idioms, and rural agricultural dialects. Writes evocative period dialogue.",
        "languages": ["Marathi", "Hindi"],
        "skills": ["Period Dialogue", "Historical Research", "Archival Analysis", "Screenwriting"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=1200&q=80", "Historical Researcher Portrait"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Archival Document Translation Desk"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Fort Raigad Historical Location Study"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Period Drama Table Read"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Dialogue Masterclass - Nashik Natak")
        ],
        "experiences": [{"type": "film", "title": "Gadh Aani Killa", "year": "2023", "role": "Dialogue Writer", "location": "Independent Release"}]
    },
    {
        "name": "Snehal Pendse",
        "gender": "Female",
        "city": "Pune",
        "professions": ["Cinematographer"],
        "headline": "Indie documentary and commercials cinematographer",
        "bio": "Focuses on female-centered narratives, sensitive camera movement, and daylight exterior lighting across rural Maharashtra.",
        "languages": ["Marathi", "English", "Hindi"],
        "skills": ["RED Komodo", "Lighting Rigs", "Handheld Precision", "Documentary Framing"],
        "availability": "Booking for Q2",
        "avatar": "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=1200&q=80", "Cinematographer Studio Headshot"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "RED Komodo Handheld Rig Operation"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Natural Light Exterior Setup in Saswad"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Docu Fest Best Cinematography Award"),
            ("https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80", "On-Set Lighting Gaffer Direction")
        ],
        "experiences": [{"type": "film", "title": "Mati Che Hath", "year": "2024", "role": "Director of Photography", "location": "Docu Fest"}]
    },
    {
        "name": "Prasad Oak-Kulkarni",
        "gender": "Male",
        "city": "Mumbai",
        "professions": ["Actor", "Theatre Artist"],
        "headline": "Method actor specializing in intense, brooding antagonist roles",
        "bio": "14 years of state-level theatrical productions. Adept at physical transformation and intense psychological depth.",
        "languages": ["Marathi", "Hindi"],
        "skills": ["Intense Characterization", "Baritone Diction", "Physicality", "Stage Presence"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=1200&q=80", "Method Character Headshot"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Appasaheb Belvalkar Monologue - Natsamrat"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Psychological Drama Screen Test"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Prithvi Theatre Rehearsal Hall"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Shadow Silhouette Monologue")
        ],
        "experiences": [{"type": "theatre", "title": "Natsamrat Reprise", "year": "2022", "role": "Appasaheb Belvalkar", "location": "Prithvi Theatre"}]
    },
    {
        "name": "Rutuja Bagwe",
        "gender": "Female",
        "city": "Mumbai",
        "professions": ["Actor"],
        "headline": "Leading Marathi stage and television actor with fierce emotional command",
        "bio": "Recipient of Zee Natya Gaurav Award. Known for portraying bold, progressive female leads with quiet resilience.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["High-Emotion Scenes", "Live Theatre Discipline", "Micro-Expressions"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1524638431109-93d95c968f03?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1524638431109-93d95c968f03?auto=format&fit=crop&w=1200&q=80", "Dramatic Stage Star Headshot"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Ananya Live Production Still - Act II"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "High Emotional Pitch Monologue"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Zee Natya Gaurav Acceptance Stage"),
            ("https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80", "Studio Portrait in Indian Formal Attire"),
            ("https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1200&q=80", "State Tour 100th Show Celebration")
        ],
        "experiences": [{"type": "theatre", "title": "Ananya Live", "year": "2023", "role": "Lead - Ananya", "location": "Maharashtra Tour (100+ shows)"}]
    },
    {
        "name": "Nikhil Ratnaparkhi-Patil",
        "gender": "Male",
        "city": "Pune",
        "professions": ["Actor"],
        "headline": "Subtle comedic and deadpan character performer",
        "bio": "Known for effortless understatements and relatable middle-class characters in both commercial films and art-house shorts.",
        "languages": ["Marathi", "Hindi"],
        "skills": ["Deadpan Comedy", "Subtle Reactions", "Everyman Appeal"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=1200&q=80", "Deadpan Character Actor Headshot"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Middle-Class Family Drama Scene"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Screen Comedy Still - Chashma"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Understated Facial Reaction Study"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Outdoor Street Candid - Pune")
        ],
        "experiences": [{"type": "film", "title": "Chashma", "year": "2024", "role": "Lead - Shrikant", "location": "Streaming"}]
    },
    {
        "name": "Tejaswini Pandit-Jadhav",
        "gender": "Female",
        "city": "Kolhapur",
        "professions": ["Actor", "Theatre Artist"],
        "headline": "Dramatic powerhouse experienced in historical epics and modern noir",
        "bio": "Over a decade of leading roles in acclaimed Marathi cinema. Deep understanding of Southern Maharashtra dialects.",
        "languages": ["Marathi", "Hindi"],
        "skills": ["Kolhapuri Marathi", "Period Acting", "Horse Riding", "Sword Stunts"],
        "availability": "Booking for Q2",
        "avatar": "https://images.unsplash.com/photo-1517365830460-955ce3ccd263?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1517365830460-955ce3ccd263?auto=format&fit=crop&w=1200&q=80", "Regal Dramatic Performer Portrait"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Historical Epic Still - Ranrani"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Intense Confrontation Scene"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Traditional Royal Attire & Armor"),
            ("https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=1200&q=80", "Kolhapur Mahalaxmi Temple Premiere")
        ],
        "experiences": [{"type": "film", "title": "Ranrani", "year": "2023", "role": "Title Role", "location": "National Award Showcase"}]
    },
    {
        "name": "Aditya Sarpotdar-Shroff",
        "gender": "Male",
        "city": "Mumbai",
        "professions": ["Editor", "Writer"],
        "headline": "Genre fiction screenwriter and fast-paced horror/thriller editor",
        "bio": "Specializes in suspense construction, jump-cut pacing, and supernatural folklore adaptations from Konkan and Western Ghats.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Horror Screenwriting", "Sound-Driven Editing", "Final Cut Pro X", "Plot Twisting"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=1200&q=80", "Genre Screenwriter & Editor Headshot"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Thriller Cutting Room Workspace"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Konkan Folklore Script Notes"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Sound Effect Timing in Post-Production"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Box Office Celebration Still")
        ],
        "experiences": [{"type": "film", "title": "Ratricha Khel", "year": "2024", "role": "Editor & Co-Writer", "location": "Box Office Hit"}]
    },
    {
        "name": "Shruti Marathe-Pawar",
        "gender": "Female",
        "city": "Pune",
        "professions": ["Actor", "Dancer"],
        "headline": "Screen performer skilled in classical Bharatanatyam and modern drama",
        "bio": "Balanced career across South Indian regional productions and Marathi mainstage theatre. Highly camera-fluent.",
        "languages": ["Marathi", "Tamil", "Hindi", "English"],
        "skills": ["Bharatanatyam", "South/West Crossover", "Voice Modulation"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1531427186611-ecfd6d936c79?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1531427186611-ecfd6d936c79?auto=format&fit=crop&w=1200&q=80", "Classical & Modern Actor Headshot"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Bharatanatyam Arangetram Stance"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Bilingual Feature Still - Kaveri Theertha"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Expressive Eye Abhinaya"),
            ("https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80", "Stage Recital Costume Silhouette"),
            ("https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1200&q=80", "Studio Lighting Monologue")
        ],
        "experiences": [{"type": "film", "title": "Kaveri Theertha", "year": "2023", "role": "Parallel Lead", "location": "Bi-lingual Release"}]
    },
    {
        "name": "Swapnil Joshi-Gore",
        "gender": "Male",
        "city": "Mumbai",
        "professions": ["Actor"],
        "headline": "Romantic lead and television anchor with high audience affinity",
        "bio": "One of regional television's most recognized faces. Seamless transition from stage to screen with warm, empathetic charm.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Romantic Lead", "Hosting / Anchoring", "Voice Over", "Dialogue Polish"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Leading Man Screen Headshot"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Commercial Feature Shoot - Premrang"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Television Anchor Stage Setup"),
            ("https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=1200&q=80", "Warm Editorial Smile Portrait"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Outdoor Pune Cafe Interview")
        ],
        "experiences": [{"type": "film", "title": "Premrang", "year": "2023", "role": "Lead - Kabir", "location": "Commercial Run"}]
    },
    {
        "name": "Neha Shitole-More",
        "gender": "Female",
        "city": "Pune",
        "professions": ["Writer", "Actor"],
        "headline": "Witty feminist columnist, dialogue writer and character performer",
        "bio": "Known for sharp sociopolitical commentary and raw, authentic characterizations in modern urban Marathi slice-of-life narratives.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Satirical Writing", "Character Realism", "Standup Comedy", "Dialect Adaptation"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=1200&q=80", "Writer-Performer Editorial Headshot"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "Stage Production - Aamhi Savitri"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Bal Gandharva Dialogue Delivery"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Satirical Standup Monologue"),
            ("https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=1200&q=80", "Writing Desk & Literary Panel")
        ],
        "experiences": [{"type": "theatre", "title": "Aamhi Savitri", "year": "2024", "role": "Writer & Performer", "location": "Bal Gandharva"}]
    },
    {
        "name": "Rohit Phalke-Gupte",
        "gender": "Male",
        "city": "Pune",
        "professions": ["Actor", "Singer"],
        "headline": "Youth prodigy turned mature screen actor and indie acoustic singer",
        "bio": "Starred in iconic coming-of-age Marathi features as a youth. Now performing mature dramatic and musical theatre roles.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Acoustic Guitar", "Youth Narratives", "Natural Acting", "Vocals"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=1200&q=80", "Screen Actor & Musician Headshot"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Acoustic Guitar Stage Jam"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Campus Pune Series Shoot"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Coming-of-Age Dramatic Monologue"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Indie Music Video Release Still")
        ],
        "experiences": [{"type": "web", "title": "Campus Pune", "year": "2023", "role": "Lead - Dev", "location": "SonyLIV"}]
    },
    {
        "name": "Swati Chitnis-Apte",
        "gender": "Female",
        "city": "Mumbai",
        "professions": ["Actor"],
        "headline": "Esteemed veteran matriarch performer across television and feature films",
        "bio": "Over 25 years of memorable roles in prime-time Indian and Marathi television. Impeccable dignity and emotional resonance.",
        "languages": ["Marathi", "Hindi"],
        "skills": ["Matriarch Portrayal", "Gravitas", "Traditional Costuming", "Emotional Depth"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1534751516642-a1714f5a546c?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1534751516642-a1714f5a546c?auto=format&fit=crop&w=1200&q=80", "Veteran Matriarch Headshot"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "State Award Feature - Aaji"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Dignified Emotional Climax"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Traditional Paithani Saree Costume"),
            ("https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=1200&q=80", "Film Set Blessing Ceremony")
        ],
        "experiences": [{"type": "film", "title": "Aaji", "year": "2022", "role": "Title Role", "location": "State Award"}]
    },
    {
        "name": "Sachin Khedekar-Patil",
        "gender": "Male",
        "city": "Nagpur",
        "professions": ["Actor"],
        "headline": "Authoritative screen and theatre presence with deep Vidarbha roots",
        "bio": "Versatile across biopics, political thrillers, and legal dramas. Fluent in Varhadi and standard Marathi registers.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["Varhadi Dialect", "Oratory", "Legal / Political Dramas", "Method Acting"],
        "availability": "Booking for Q2",
        "avatar": "https://images.unsplash.com/photo-1528892952291-009c663ce843?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1528892952291-009c663ce843?auto=format&fit=crop&w=1200&q=80", "Authoritative Screen Actor Headshot"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Courtroom Drama Stance - Nagpur Files"),
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Political Press Conference Still"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Intense Close-Up Monologue"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Vidarbha Regional Cinema Showcase")
        ],
        "experiences": [{"type": "film", "title": "Nagpur Files", "year": "2023", "role": "Advocate Deshmukh", "location": "Theatrical"}]
    },
    {
        "name": "Ananya Joshi-Tambe",
        "gender": "Female",
        "city": "Nashik",
        "professions": ["Cinematographer"],
        "headline": "Aerial and handheld camera operator with sensitive visual sensibility",
        "bio": "Specialized in outdoor landscape cinematography, sunrise/sunset golden hour captures, and festival documentary shoots.",
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["DJI Ronin 4D", "Drone Cinematography", "Natural Light", "Color Timing"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1545167622-3a6ac756afa4?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1545167622-3a6ac756afa4?auto=format&fit=crop&w=1200&q=80", "Outdoor Cinematographer Headshot"),
            ("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80", "DJI Ronin 4D Handheld Operation"),
            ("https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80", "Trimbakeshwar Sunrise Landscape Shot"),
            ("https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1200&q=80", "Drone Flight Controller Setup"),
            ("https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=1200&q=80", "Pilgrimage Parikrama Documentary Still")
        ],
        "experiences": [{"type": "film", "title": "Trimbak Parikrama", "year": "2024", "role": "DoP", "location": "Docu Series"}]
    },
    {
        "name": "Mahesh Manjrekar-Kadam",
        "gender": "Male",
        "city": "Mumbai",
        "professions": ["Actor", "Writer"],
        "headline": "Gritty crime thriller actor and dialogue writer",
        "bio": "Known for hard-hitting Mumbai underworld dialect, intense confrontational scenes, and atmospheric narrative pacing.",
        "languages": ["Marathi", "Hindi"],
        "skills": ["Bambaiya Marathi", "Action Choreography Direction", "Crime Scripting"],
        "availability": "Available Immediately",
        "avatar": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80",
        "cover_image": "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
        "gallery": [
            ("https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=80", "Gritty Crime Actor Headshot"),
            ("https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=80", "Mumbai Noir Street Shoot - Bhai Gali"),
            ("https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1200&q=80", "Police Station Confrontation Scene"),
            ("https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=1200&q=80", "Underworld Dialogue Revisions"),
            ("https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=1200&q=80", "Streaming Premiere Red Carpet")
        ],
        "experiences": [{"type": "web", "title": "Bhai Gali", "year": "2023", "role": "Anna / Screenplay", "location": "Hotstar"}]
    }
]

async def seed():
    print(f"Connecting to MongoDB at {MONGODB_URL}...")
    client = AsyncIOMotorClient(MONGODB_URL, serverSelectionTimeoutMS=3000)
    db = client[DATABASE_NAME]

    print("Clearing existing collections...")
    await db.users.delete_many({})
    await db.artist_profiles.delete_many({})
    await db.projects.delete_many({})
    await db.roles.delete_many({})
    await db.shortlists.delete_many({})
    await db.messages.delete_many({})
    await db.reports.delete_many({})

    # Cloudinary status
    if CLOUDINARY_CLOUD_NAME and CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET:
        print(f"[INFO] Cloudinary configured: '{CLOUDINARY_CLOUD_NAME}'. Media uploads will sync to Cloudinary.")
    else:
        print("[INFO] Cloudinary credentials not configured in backend/.env; using curated license-safe high-resolution image URLs (>= 1200px) with public_id=None. To upload directly to Cloudinary, set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env and re-run.")

    # 1. SEED 3 DISTINCT PRODUCERS + 1 ADMIN + PRIMARY ARTIST (TANVI)
    print("Seeding core accounts (3 Producers, 1 Admin, 1 Primary Artist)...")
    
    # Primary Demo Artist: Tanvi Kulkarni
    tanvi_pw = hash_pw("Password123!")
    tanvi_user_doc = {
        "email": "tanvi.kulkarni@example.com",
        "name": "Tanvi Kulkarni",
        "role": "artist",
        "city": "Pune",
        "avatar": ARTIST_CATALOG[0]["avatar"],
        "password_hash": tanvi_pw,
        "is_active": True,
        "is_verified": True,
        "created_at": datetime.utcnow() - timedelta(days=60),
        "updated_at": datetime.utcnow()
    }
    t_res = await db.users.insert_one(tanvi_user_doc)
    tanvi_user_id = str(t_res.inserted_id)

    # Alias user account artist@artisthub.in so either email logs in seamlessly
    await db.users.insert_one({
        "email": "artist@artisthub.in",
        "name": "Tanvi Kulkarni (Primary)",
        "role": "artist",
        "city": "Pune",
        "avatar": ARTIST_CATALOG[0]["avatar"],
        "password_hash": tanvi_pw,
        "is_active": True,
        "is_verified": True,
        "created_at": datetime.utcnow() - timedelta(days=60),
        "updated_at": datetime.utcnow()
    })

    # Producer 1: Aura Motion Pictures (Pune)
    prod1_doc = {
        "email": "producer@auramotion.in",
        "name": "Aura Motion Pictures",
        "role": "producer",
        "city": "Pune",
        "password_hash": hash_pw("Password123!"),
        "is_active": True,
        "is_verified": True,
        "created_at": datetime.utcnow() - timedelta(days=90),
        "updated_at": datetime.utcnow()
    }
    p1_res = await db.users.insert_one(prod1_doc)
    prod1_uid = str(p1_res.inserted_id)

    # Producer 2: Sahyadri Motion Pictures (Mumbai)
    prod2_doc = {
        "email": "chitnis.films@example.com",
        "name": "Sahyadri Motion Pictures",
        "role": "producer",
        "city": "Mumbai",
        "password_hash": hash_pw("Password123!"),
        "is_active": True,
        "is_verified": True,
        "created_at": datetime.utcnow() - timedelta(days=80),
        "updated_at": datetime.utcnow()
    }
    p2_res = await db.users.insert_one(prod2_doc)
    prod2_uid = str(p2_res.inserted_id)

    # Producer 3: Kolhapur Chitra Mandir (Kolhapur)
    prod3_doc = {
        "email": "kolhapur.chitra@example.com",
        "name": "Kolhapur Chitra Mandir",
        "role": "producer",
        "city": "Kolhapur",
        "password_hash": hash_pw("Password123!"),
        "is_active": True,
        "is_verified": True,
        "created_at": datetime.utcnow() - timedelta(days=70),
        "updated_at": datetime.utcnow()
    }
    p3_res = await db.users.insert_one(prod3_doc)
    prod3_uid = str(p3_res.inserted_id)

    # Platform Admin
    admin_doc = {
        "email": "admin@artisthub.in",
        "name": "ArtistHub Trust & Safety",
        "role": "admin",
        "city": "Mumbai",
        "password_hash": hash_pw("AdminSecret123!"),
        "is_active": True,
        "is_verified": True,
        "created_at": datetime.utcnow() - timedelta(days=120),
        "updated_at": datetime.utcnow()
    }
    adm_res = await db.users.insert_one(admin_doc)
    admin_uid = str(adm_res.inserted_id)

    # 2. SEED 32 ARTIST PROFILES WITH RICH MEDIA GALLERIES
    print(f"Seeding {len(ARTIST_CATALOG)} regional artist profiles with rich gallery stills...")
    artist_profile_ids = []
    artist_user_ids = []

    for idx, a_data in enumerate(ARTIST_CATALOG):
        if idx == 0:
            uid = tanvi_user_id
        else:
            clean_email = a_data["name"].lower().replace(" ", ".").replace("-", ".") + f"{idx}@example.com"
            u_doc = {
                "email": clean_email,
                "name": a_data["name"],
                "role": "artist",
                "city": a_data["city"],
                "avatar": a_data["avatar"],
                "password_hash": hash_pw("Password123!"),
                "is_active": True,
                "is_verified": idx < 12,
                "created_at": datetime.utcnow() - timedelta(days=50 - idx),
                "updated_at": datetime.utcnow()
            }
            res_u = await db.users.insert_one(u_doc)
            uid = str(res_u.inserted_id)
        
        artist_user_ids.append(uid)

        # Build media gallery (4-8 images per artist + video + resume)
        media_list = []
        for g_idx, (img_url, img_title) in enumerate(a_data.get("gallery", [])):
            media_item = upload_image_sync(img_url, f"artist_{idx}", img_title)
            media_list.append(media_item)

        # Showreel video and resume dummy
        media_list.append({
            "type": "video",
            "url": "https://www.w3schools.com/html/mov_bbb.mp4",
            "title": f"{a_data['name']} - Showreel / Monologue",
            "public_id": None,
            "created_at": datetime.utcnow()
        })
        media_list.append({
            "type": "resume",
            "url": "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
            "title": "Curriculum Vitae",
            "public_id": None,
            "created_at": datetime.utcnow()
        })

        prof_doc = {
            "user_id": uid,
            "name": a_data["name"],
            "headline": a_data["headline"],
            "bio": a_data["bio"],
            "professions": a_data["professions"],
            "skills": a_data["skills"],
            "languages": a_data["languages"],
            "gender": a_data.get("gender"),
            "city": a_data["city"],
            "experiences": a_data["experiences"],
            "avatar": a_data["avatar"],
            "cover_image": a_data.get("cover_image", "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80"),
            "media": media_list,
            "availability": a_data["availability"],
            "visibility": "public",
            "created_at": datetime.utcnow() - timedelta(days=50 - idx),
            "updated_at": datetime.utcnow()
        }
        prof_doc["completeness"] = calculate_completeness(prof_doc)

        res_p = await db.artist_profiles.insert_one(prof_doc)
        artist_profile_ids.append(str(res_p.inserted_id))

    # 3. SEED 3 PRODUCTIONS & ROLES FOR PRODUCERS
    print("Seeding productions and casting roles...")

    # Production 1: Sarangicha Sur (Aura Motion Pictures, Pune)
    p1_project = {
        "producer_id": prod1_uid,
        "producer_name": "Aura Motion Pictures",
        "title": "Sarangicha Sur (सारंगीचा सूर)",
        "type": "Feature Film",
        "description": "A sensitive period drama about an estranged family of Hindustani classical musicians reuniting in an ancestral Wada in Konkan.",
        "location": "Pune & Konkan",
        "status": "Active Casting",
        "created_at": datetime.utcnow() - timedelta(days=20),
        "updated_at": datetime.utcnow()
    }
    res_p1 = await db.projects.insert_one(p1_project)
    p1_id = str(res_p1.inserted_id)

    role_1 = {
        "project_id": p1_id,
        "title": "Anandi (Female, 24-30)",
        "requirement_text": "Marathi-speaking female actor with theatre experience and vocal clarity for lead dramatic character.",
        "gender_preference": "Female",
        "age_min": 24,
        "age_max": 30,
        "languages": ["Marathi"],
        "skills": ["Classical Monologue", "Singing"],
        "locations": ["Pune", "Mumbai"],
        "experience_types": ["theatre", "film"],
        "shortlisted_count": 2,
        "created_at": datetime.utcnow() - timedelta(days=19)
    }
    r1_res = await db.roles.insert_one(role_1)
    role_1_id = str(r1_res.inserted_id)

    role_2 = {
        "project_id": p1_id,
        "title": "Kaka (Male, 45-60)",
        "requirement_text": "Veteran character actor with commanding voice and period drama experience.",
        "gender_preference": "Male",
        "age_min": 45,
        "age_max": 60,
        "languages": ["Marathi", "Hindi"],
        "skills": ["Period Dramas", "Baritone Voice Acting"],
        "locations": ["Pune", "Kolhapur"],
        "experience_types": ["theatre"],
        "shortlisted_count": 1,
        "created_at": datetime.utcnow() - timedelta(days=18)
    }
    r2_res = await db.roles.insert_one(role_2)
    role_2_id = str(r2_res.inserted_id)

    # Production 2: Ghatkopar Junction (Sahyadri Motion Pictures, Mumbai)
    p2_project = {
        "producer_id": prod2_uid,
        "producer_name": "Sahyadri Motion Pictures",
        "title": "Ghatkopar Junction (घाटकोपर जंक्शन)",
        "type": "Web Series",
        "description": "An intense 8-episode crime noir web series capturing the railway underbelly and police precinct politics in central Mumbai.",
        "location": "Mumbai",
        "status": "Active Casting",
        "created_at": datetime.utcnow() - timedelta(days=15),
        "updated_at": datetime.utcnow()
    }
    res_p2 = await db.projects.insert_one(p2_project)
    p2_id = str(res_p2.inserted_id)

    role_3 = {
        "project_id": p2_id,
        "title": "Inspector Shinde (Male, 35-48)",
        "requirement_text": "Grit, physical presence, authentic Mumbai Marathi dialect for police investigator.",
        "gender_preference": "Male",
        "age_min": 35,
        "age_max": 48,
        "languages": ["Marathi", "Hindi"],
        "skills": ["Action & Stunts", "Method Acting"],
        "locations": ["Mumbai"],
        "experience_types": ["web", "film"],
        "shortlisted_count": 2,
        "created_at": datetime.utcnow() - timedelta(days=14)
    }
    r3_res = await db.roles.insert_one(role_3)
    role_3_id = str(r3_res.inserted_id)

    role_4 = {
        "project_id": p2_id,
        "title": "Director of Photography / Cinematographer",
        "requirement_text": "Experienced cinematographer with low-light night-shoot and handheld camera fluency.",
        "gender_preference": None,
        "age_min": None,
        "age_max": None,
        "languages": ["Marathi", "Hindi", "English"],
        "skills": ["ARRI Alexa Mini LF", "Steadicam", "Color Grading (DaVinci)"],
        "locations": ["Mumbai", "Pune"],
        "experience_types": ["film", "web"],
        "shortlisted_count": 1,
        "created_at": datetime.utcnow() - timedelta(days=12)
    }
    r4_res = await db.roles.insert_one(role_4)
    role_4_id = str(r4_res.inserted_id)

    # Production 3: Lavani Samrajya (Kolhapur Chitra Mandir, Kolhapur)
    p3_project = {
        "producer_id": prod3_uid,
        "producer_name": "Kolhapur Chitra Mandir",
        "title": "Lavani Samrajya (लावणी साम्राज्य)",
        "type": "Musical Feature",
        "description": "Celebrating the folk dance dynasties of western Maharashtra, their rivalries, and the preservation of tamasha traditions.",
        "location": "Kolhapur & Sangli",
        "status": "In Development",
        "created_at": datetime.utcnow() - timedelta(days=10),
        "updated_at": datetime.utcnow()
    }
    res_p3 = await db.projects.insert_one(p3_project)
    p3_id = str(res_p3.inserted_id)

    role_5 = {
        "project_id": p3_id,
        "title": "Principal Solo Dancer (Female, 20-30)",
        "requirement_text": "Trained classical or folk Lavani performer with expressive adakari.",
        "gender_preference": "Female",
        "age_min": 20,
        "age_max": 30,
        "languages": ["Marathi"],
        "skills": ["Traditional Folk Dance", "Lavani"],
        "locations": ["Kolhapur", "Pune", "Satara"],
        "experience_types": ["theatre", "film"],
        "shortlisted_count": 1,
        "created_at": datetime.utcnow() - timedelta(days=8)
    }
    r5_res = await db.roles.insert_one(role_5)
    role_5_id = str(r5_res.inserted_id)

    # 4. SEED SHORTLIST ENTRIES ACROSS ALL 4 KANBAN STAGES
    print("Seeding shortlists across all 4 Kanban pipeline stages...")
    shortlists_to_insert = [
        # Role 1 (Anandi)
        {
            "role_id": role_1_id,
            "artist_id": artist_profile_ids[0], # Tanvi Kulkarni
            "status": "Shortlisted",
            "notes": "Superb stage presence in Wada Chirebandi; ideal tone for Anandi's emotional scenes.",
            "created_at": datetime.utcnow() - timedelta(days=7),
            "updated_at": datetime.utcnow() - timedelta(days=6)
        },
        {
            "role_id": role_1_id,
            "artist_id": artist_profile_ids[2], # Radhika Joshi
            "status": "Considering",
            "notes": "Exceptional singing credentials. Need to review recent theatre audition video.",
            "created_at": datetime.utcnow() - timedelta(days=5),
            "updated_at": datetime.utcnow() - timedelta(days=5)
        },
        # Role 2 (Kaka)
        {
            "role_id": role_2_id,
            "artist_id": artist_profile_ids[5], # Vikram Gaikwad
            "status": "Hired",
            "notes": "Signed for Kaka's role! Contract finalized for Konkan schedule in October.",
            "created_at": datetime.utcnow() - timedelta(days=10),
            "updated_at": datetime.utcnow() - timedelta(days=2)
        },
        # Role 3 (Inspector Shinde)
        {
            "role_id": role_3_id,
            "artist_id": artist_profile_ids[3], # Omkar Shinde
            "status": "Contacted",
            "notes": "Shared pilot script sides. Audition test scheduled at Dadar studio.",
            "created_at": datetime.utcnow() - timedelta(days=6),
            "updated_at": datetime.utcnow() - timedelta(days=3)
        },
        {
            "role_id": role_3_id,
            "artist_id": artist_profile_ids[9], # Makarand Tambe
            "status": "Considering",
            "notes": "Good dialogue timing, considering for parallel crime reporter role.",
            "created_at": datetime.utcnow() - timedelta(days=4),
            "updated_at": datetime.utcnow() - timedelta(days=4)
        },
        # Role 4 (DoP)
        {
            "role_id": role_4_id,
            "artist_id": artist_profile_ids[1], # Sarang Deshpande
            "status": "Contacted",
            "notes": "Discussed anamorphic visual treatment for night shoots. Rates aligned.",
            "created_at": datetime.utcnow() - timedelta(days=5),
            "updated_at": datetime.utcnow() - timedelta(days=1)
        },
        # Role 5 (Dancer)
        {
            "role_id": role_5_id,
            "artist_id": artist_profile_ids[16], # Aishwarya Narkar-Bendre
            "status": "Shortlisted",
            "notes": "Trained under legendary Sangli Gurus; extraordinary footwork and expression.",
            "created_at": datetime.utcnow() - timedelta(days=3),
            "updated_at": datetime.utcnow() - timedelta(days=1)
        }
    ]
    await db.shortlists.insert_many(shortlists_to_insert)

    # 5. SEED MESSAGING THREADS WITH REALISTIC REGIONAL EXCHANGES
    print("Seeding active message exchanges between producers and artists...")
    now = datetime.utcnow()
    messages_to_insert = [
        # Thread 1: Aura Motion Pictures <-> Tanvi Kulkarni
        {
            "sender_id": prod1_uid,
            "receiver_id": tanvi_user_id,
            "content": "Namaskar Tanvi, we loved your stage work in 'Wada Chirebandi'. Would you be interested in auditioning for the role of Anandi in our upcoming feature 'Sarangicha Sur'?",
            "project_id": p1_id,
            "role_id": role_1_id,
            "is_read": True,
            "created_at": now - timedelta(days=4, hours=2)
        },
        {
            "sender_id": tanvi_user_id,
            "receiver_id": prod1_uid,
            "content": "Namaskar! Thank you so much. I would be deeply honored to read for Anandi. Could you share the character sides and audition schedule?",
            "project_id": p1_id,
            "role_id": role_1_id,
            "is_read": True,
            "created_at": now - timedelta(days=3, hours=20)
        },
        {
            "sender_id": prod1_uid,
            "receiver_id": tanvi_user_id,
            "content": "We have scheduled closed readings at Bal Gandharva Ranga Mandir next Tuesday at 11 AM. I have attached the scene breakdown to your profile.",
            "project_id": p1_id,
            "role_id": role_1_id,
            "is_read": False,
            "created_at": now - timedelta(hours=14)
        },
        # Thread 2: Sahyadri Motion Pictures <-> Sarang Deshpande
        {
            "sender_id": prod2_uid,
            "receiver_id": artist_user_ids[1],
            "content": "Hi Sarang, your low-light cinematography in 'Kasav Express' was world-class. Are you available for an 8-episode thriller shooting in Mumbai this June?",
            "project_id": p2_id,
            "role_id": role_4_id,
            "is_read": True,
            "created_at": now - timedelta(days=2, hours=8)
        },
        {
            "sender_id": artist_user_ids[1],
            "receiver_id": prod2_uid,
            "content": "Namaskar Abhishek, thank you! Yes, I am currently reserving dates for Q2/Q3. Would love to read the pilot script and discuss your lens palette.",
            "project_id": p2_id,
            "role_id": role_4_id,
            "is_read": True,
            "created_at": now - timedelta(days=1, hours=18)
        },
        # Thread 3: Kolhapur Chitra Mandir <-> Vikram Gaikwad
        {
            "sender_id": prod3_uid,
            "receiver_id": artist_user_ids[5],
            "content": "Namaskar Vikram ji, confirming your dates for the October Konkan schedule. The contract draft has been emailed to you.",
            "project_id": p1_id,
            "role_id": role_2_id,
            "is_read": True,
            "created_at": now - timedelta(days=1, hours=4)
        },
        {
            "sender_id": artist_user_ids[5],
            "receiver_id": prod3_uid,
            "content": "Aabhar! Received and confirmed. Looking forward to reuniting with the Wada ensemble.",
            "project_id": p1_id,
            "role_id": role_2_id,
            "is_read": True,
            "created_at": now - timedelta(hours=6)
        }
    ]
    await db.messages.insert_many(messages_to_insert)

    # 6. SEED PLATFORM SAFETY & REPORTS (For Admin Moderation Panel)
    print("Seeding sample safety reports for Admin moderation panel...")
    reports_to_insert = [
        {
            "reporter_id": prod1_uid,
            "reported_entity_type": "artist",
            "reported_entity_id": artist_profile_ids[15],
            "reason": "Duplicate headshot image file detected; user appears to have uploaded placeholder graphic.",
            "status": "pending",
            "admin_notes": "",
            "created_at": now - timedelta(days=2),
            "updated_at": now - timedelta(days=2)
        },
        {
            "reporter_id": tanvi_user_id,
            "reported_entity_type": "project",
            "reported_entity_id": p3_id,
            "reason": "Inquiry regarding audition safety guidelines and rehearsal timing standards.",
            "status": "resolved",
            "admin_notes": "Reviewed and verified producer credentials; safety compliance checklist provided.",
            "created_at": now - timedelta(days=5),
            "updated_at": now - timedelta(days=1)
        }
    ]
    await db.reports.insert_many(reports_to_insert)

    print("\\n=======================================================")
    print("SUCCESS: ArtistHub Production Seed Completed!")
    print("• 3 Producers seeded: producer@auramotion.in, chitnis.films@example.com, kolhapur.chitra@example.com")
    print("• 1 Admin seeded: admin@artisthub.in")
    print("• 1 Primary Artist: tanvi.kulkarni@example.com (alias artist@artisthub.in)")
    print(f"• {len(ARTIST_CATALOG)} Regional Artist profiles inserted with high-res photos and 4-8 gallery stills")
    print("• 3 Productions created (Sarangicha Sur, Ghatkopar Junction, Lavani Samrajya)")
    print("• 5 Casting Roles with criteria")
    print(f"• {len(shortlists_to_insert)} Shortlists across all 4 stages (Considering, Shortlisted, Contacted, Hired)")
    print(f"• {len(messages_to_insert)} Real conversation messages in 3 active threads")
    print(f"• {len(reports_to_insert)} Safety reports for Admin moderation")
    print("=======================================================\\n")
    client.close()

if __name__ == "__main__":
    asyncio.run(seed())
'''

with open("/Users/yash/Desktop/artisthub/backend/scripts/seed_data.py", "w") as f:
    f.write(script_content)

print("backend/scripts/seed_data.py updated successfully!")
