"""
Backend i18n Loader & Translator.
Shares the same canonical /locales/{en,mr,hi}.json files as the frontend so
API error responses, Pydantic validation errors, emails, PDF invoices,
notifications, and AI Copilot replies stay 100% consistent.
"""

import json
import os
from typing import Optional
from fastapi import Request

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
LOCALES_DIR = os.path.join(ROOT_DIR, "locales")
SUPPORTED_LANGS = ("en", "mr", "hi")

_LOCALE_CACHE: dict = {}


def _load_locale(lang: str) -> dict:
    code = lang if lang in SUPPORTED_LANGS else "en"
    if code not in _LOCALE_CACHE:
        path = os.path.join(LOCALES_DIR, f"{code}.json")
        try:
            with open(path, "r", encoding="utf-8") as f:
                _LOCALE_CACHE[code] = json.load(f)
        except Exception:
            _LOCALE_CACHE[code] = {}
    return _LOCALE_CACHE[code]


def parse_accept_language(header: Optional[str]) -> str:
    if not header:
        return "en"
    for part in header.split(","):
        code = part.split(";")[0].strip().lower()
        if code.startswith("mr"):
            return "mr"
        if code.startswith("hi"):
            return "hi"
        if code.startswith("en"):
            return "en"
    return "en"


def resolve_lang(request: Optional[Request] = None, user: Optional[dict] = None) -> str:
    if request is not None:
        al = request.headers.get("accept-language")
        if al:
            return parse_accept_language(al)
    if user and user.get("preferred_language") in SUPPORTED_LANGS:
        return user["preferred_language"]
    return "en"


def t_msg(key: str, lang: str = "en", **kwargs) -> str:
    parts = key.split(".")
    for candidate_lang in (lang if lang in SUPPORTED_LANGS else "en", "en"):
        cur = _load_locale(candidate_lang)
        found = True
        for p in parts:
            if isinstance(cur, dict) and p in cur:
                cur = cur[p]
            else:
                found = False
                break
        if found and isinstance(cur, str):
            for k, v in kwargs.items():
                cur = cur.replace(f"{{{{{k}}}}}", str(v))
            return cur
    return key


# Map common API error detail strings -> localized Marathi & Hindi equivalents
_API_DETAIL_TRANSLATIONS = {
    "Invalid email or password": {
        "mr": "ईमेल किंवा पासवर्ड चुकीचा आहे.",
        "hi": "ईमेल या पासवर्ड गलत है।",
    },
    "Incorrect email or password": {
        "mr": "ईमेल किंवा पासवर्ड चुकीचा आहे.",
        "hi": "ईमेल या पासवर्ड गलत है।",
    },
    "Not authenticated": {
        "mr": "कृपया पुढे जाण्यासाठी लॉगिन करा.",
        "hi": "कृपया आगे बढ़ने के लिए साइन इन करें।",
    },
    "Could not validate credentials": {
        "mr": "तुमचे लॉगिन सत्र अवैध किंवा कालबाह्य झाले आहे.",
        "hi": "आपका लॉगिन सत्र अमान्य या समाप्त हो गया है।",
    },
    "Artists cannot browse other artist profiles.": {
        "mr": "गोपनीयतेसाठी कलावंत इतर कलावंतांची प्रोफाइल पाहू शकत नाहीत.",
        "hi": "गोपनीयता के लिए कलाकार अन्य कलाकारों की प्रोफ़ाइल नहीं देख सकते।",
    },
    "Artists can only view their own profile.": {
        "mr": "गोपनीयतेसाठी कलावंत फक्त स्वतःचेच प्रोफाइल पाहू शकतात.",
        "hi": "गोपनीयता के लिए कलाकार केवल अपनी ही प्रोफ़ाइल देख सकते हैं।",
    },
    "Privacy rule: artists cannot message or view other artists.": {
        "mr": "गोपनीयता नियम: कलावंत इतर कलावंतांना संदेश पाठवू किंवा पाहू शकत नाहीत.",
        "hi": "गोपनीयता नियम: कलाकार अन्य कलाकारों को संदेश नहीं भेज सकते।",
    },
    "Artist profile not found": {
        "mr": "कलावंत प्रोफाइल आढळले नाही.",
        "hi": "कलाकार प्रोफ़ाइल नहीं मिली।",
    },
    "Teacher not found.": {
        "mr": "प्रशिक्षक आढळले नाहीत.",
        "hi": "शिक्षक नहीं मिले।",
    },
    "Location not found.": {
        "mr": "शूटिंग स्थळ आढळले नाही.",
        "hi": "शूटिंग लोकेशन नहीं मिली।",
    },
    "You have already submitted a review for this booking.": {
        "mr": "तुम्ही या बुकिंगसाठी आधीच अभिप्राय नोंदवला आहे.",
        "hi": "आप इस बुकिंग के लिए पहले ही समीक्षा सबमिट कर चुके हैं।",
    },
    "You can review a teacher only after enrolling in a class/batch.": {
        "mr": "बॅचमध्ये प्रवेश घेतल्यानंतरच प्रशिक्षकावर अभिप्राय देता येतो.",
        "hi": "बैच में नामांकन के बाद ही आप शिक्षक की समीक्षा लिख सकते हैं।",
    },
    "You can review a venue only after an accepted/completed shoot booking.": {
        "mr": "निश्चित झालेल्या शूट बुकिंगनंतरच स्थळावर अभिप्राय देता येतो.",
        "hi": "स्वीकृत शूट बुकिंग के बाद ही आप लोकेशन की समीक्षा लिख सकते हैं।",
    },
    "You have already applied for this casting call.": {
        "mr": "तुम्ही या कास्टिंग कॉलसाठी आधीच अर्ज केला आहे.",
        "hi": "आप इस कास्टिंग कॉल के लिए पहले ही आवेदन कर चुके हैं।",
    },
}


def translate_api_detail(detail, lang: str = "en"):
    if not lang or lang == "en" or not detail:
        return detail
    if isinstance(detail, str):
        mapped = _API_DETAIL_TRANSLATIONS.get(detail)
        if mapped and lang in mapped:
            return mapped[lang]
        # Handle prefix matches for permission / validation details
        if detail.startswith("Permission denied"):
            return (
                "परवानगी नाकारली: तुमच्या खात्याला ही कृती करण्याची परवानगी नाही."
                if lang == "mr"
                else "अनुमति अस्वीकृत: आपके खाते को इस कार्रवाई की अनुमति नहीं है।"
            )
        if "expired" in detail.lower() and "order" in detail.lower():
            return t_msg("payment.orderExpired", lang)
        if "coupon" in detail.lower() and "invalid" in detail.lower():
            return (
                "अवैध किंवा कालबाह्य कूपन कोड."
                if lang == "mr"
                else "अमान्य या समाप्त कूपन कोड।"
            )
    return detail
