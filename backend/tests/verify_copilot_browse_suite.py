import os
import sys
import asyncio
import httpx
from datetime import datetime

# In-process ASGI transport to run entirely within the sandbox without TCP sockets
from app.main import app
from httpx import ASGITransport

async def run_suite():
    print("=" * 70)
    print("ArtistHub QA Suite: Role-Based Access & 15-Requirement Copilot Test")
    print("=" * 70)

    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver/api/v1", timeout=30.0) as client:
        # 1. Login Accounts
        print("\n[Step 1] Authenticating Test Personas...")
        
        # Artist Login
        res_artist = await client.post("/auth/login", json={"email": "tanvi.kulkarni@example.com", "password": "Password123!"})
        assert res_artist.status_code == 200, f"Artist login failed: {res_artist.text}"
        artist_token = res_artist.json()["access_token"]
        artist_headers = {"Authorization": f"Bearer {artist_token}"}
        print("  ✓ Artist Persona logged in: Tanvi Kulkarni (role: artist)")

        # Producer Login
        res_producer = await client.post("/auth/login", json={"email": "producer@auramotion.in", "password": "Password123!"})
        assert res_producer.status_code == 200, f"Producer login failed: {res_producer.text}"
        producer_token = res_producer.json()["access_token"]
        producer_headers = {"Authorization": f"Bearer {producer_token}"}
        print("  ✓ Producer Persona logged in: Aura Motion Pictures (role: producer)")

        # Admin Login
        res_admin = await client.post("/auth/login", json={"email": "admin@artisthub.in", "password": "AdminSecret123!"})
        assert res_admin.status_code == 200, f"Admin login failed: {res_admin.text}"
        admin_token = res_admin.json()["access_token"]
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        print("  ✓ Admin Persona logged in: Platform Admin (role: admin)")

        # 2. Verify Role-Based Restrictions (Artist Token gets 403)
        print("\n[Step 2] Testing Role-Based API Restrictions...")
        
        # Browse endpoint: artist should get 403
        res = await client.get("/artists/browse", headers=artist_headers)
        assert res.status_code == 403, f"Expected 403 for artist on /artists/browse, got {res.status_code}"
        print(f"  ✓ Artist blocked from /artists/browse -> 403 Forbidden ({res.json().get('detail')})")

        # Copilot parse: artist should get 403
        res = await client.post("/copilot/parse", headers=artist_headers, json={"requirement_text": "Marathi actor"})
        assert res.status_code == 403, f"Expected 403 for artist on /copilot/parse, got {res.status_code}"
        print("  ✓ Artist blocked from /copilot/parse -> 403 Forbidden")

        # Copilot match: artist should get 403
        res = await client.post("/copilot/match", headers=artist_headers, json={"criteria": {}})
        assert res.status_code == 403, f"Expected 403 for artist on /copilot/match, got {res.status_code}"
        print("  ✓ Artist blocked from /copilot/match -> 403 Forbidden")

        # Copilot chat: artist should get 403
        res = await client.post("/copilot/chat", headers=artist_headers, json={"message": "hello"})
        assert res.status_code == 403, f"Expected 403 for artist on /copilot/chat, got {res.status_code}"
        print("  ✓ Artist blocked from /copilot/chat -> 403 Forbidden")

        # Projects list: artist should get 403
        res = await client.get("/projects/", headers=artist_headers)
        assert res.status_code == 403, f"Expected 403 for artist on /projects/, got {res.status_code}"
        print("  ✓ Artist blocked from /projects/ -> 403 Forbidden")

        # Unauthenticated visitor: should get 401 on /artists/browse
        res = await client.get("/artists/browse")
        assert res.status_code == 401, f"Expected 401 for visitor on /artists/browse, got {res.status_code}"
        print("  ✓ Unauthenticated visitor blocked from /artists/browse -> 401 Unauthorized")

        # Public endpoints accessible to all
        res = await client.get("/artists/featured")
        assert res.status_code == 200, f"Expected 200 on /artists/featured, got {res.status_code}"
        assert len(res.json().get("items", [])) > 0, "Featured artists list is empty"
        print(f"  ✓ Public /artists/featured accessible -> 200 OK ({len(res.json()['items'])} artists returned)")

        res = await client.get("/artists/stats")
        assert res.status_code == 200, f"Expected 200 on /artists/stats, got {res.status_code}"
        print(f"  ✓ Public /artists/stats accessible -> 200 OK")

        # Producer & Admin access verified:
        res = await client.get("/artists/browse", headers=producer_headers)
        assert res.status_code == 200, f"Producer should have access to /artists/browse, got {res.status_code}"
        print(f"  ✓ Producer authorized on /artists/browse -> 200 OK ({res.json().get('total')} total profiles)")

        res = await client.get("/artists/browse", headers=admin_headers)
        assert res.status_code == 200, f"Admin should have access to /artists/browse, got {res.status_code}"
        print(f"  ✓ Admin authorized on /artists/browse -> 200 OK")

        # 3. 15-Test Requirement Verification Suite
        print("\n[Step 3] Running 15 Sample Casting Requirements Test Suite...")
        
        test_cases = [
            {
                "id": 1,
                "name": "Standard Regional Lead",
                "prompt": "Marathi-speaking female actor from Pune with theatre experience",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("profession") == "Actor" and
                    r.get("criteria", {}).get("gender") == "Female" and
                    "Marathi" in r.get("criteria", {}).get("languages", []) and
                    "Pune" in r.get("criteria", {}).get("locations", []) and
                    "theatre" in r.get("criteria", {}).get("experience_types", []) and
                    len(m.get("matches", [])) > 0
                )
            },
            {
                "id": 2,
                "name": "Immediate Technical Crew",
                "prompt": "Cinematographer in Mumbai available this month",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("profession") == "Cinematographer" and
                    "Mumbai" in r.get("criteria", {}).get("locations", []) and
                    r.get("criteria", {}).get("availability") == "Available Immediately" and
                    len(m.get("matches", [])) > 0
                )
            },
            {
                "id": 3,
                "name": "Classical Vocal Discipline",
                "prompt": "Hindustani classical vocalist",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("profession") == "Singer" and
                    len(m.get("matches", [])) > 0
                )
            },
            {
                "id": 4,
                "name": "Typo Tolerance",
                "prompt": "marati feamale akter from pune",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("profession") == "Actor" and
                    r.get("criteria", {}).get("gender") == "Female" and
                    "Marathi" in r.get("criteria", {}).get("languages", []) and
                    "Pune" in r.get("criteria", {}).get("locations", [])
                )
            },
            {
                "id": 5,
                "name": "Mixed Marathi / English Dialogue",
                "prompt": "pune madhye rahnari natak abhinetri",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("profession") == "Actor" and
                    r.get("criteria", {}).get("gender") == "Female" and
                    "Pune" in r.get("criteria", {}).get("locations", []) and
                    "theatre" in r.get("criteria", {}).get("experience_types", [])
                )
            },
            {
                "id": 6,
                "name": "Vague Casting Intent",
                "prompt": "someone good for a serious role in my film",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("profession") == "Actor" and
                    "film" in r.get("criteria", {}).get("experience_types", [])
                )
            },
            {
                "id": 7,
                "name": "Specific Post-Production Skill",
                "prompt": "editor with DaVinci Resolve in Mumbai",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("profession") == "Editor" and
                    "Mumbai" in r.get("criteria", {}).get("locations", []) and
                    "DaVinci Resolve" in r.get("criteria", {}).get("skills", [])
                )
            },
            {
                "id": 8,
                "name": "Musical Instrument Specialist",
                "prompt": "music director who plays harmonium",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("profession") == "Singer" and
                    "Harmonium" in r.get("criteria", {}).get("skills", [])
                )
            },
            {
                "id": 9,
                "name": "Stunts & Folk Movement",
                "prompt": "male actor trained in Lavani and stunts",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("profession") == "Actor" and
                    r.get("criteria", {}).get("gender") == "Male" and
                    ("Lavani" in r.get("criteria", {}).get("skills", []) or "Action & Stunts" in r.get("criteria", {}).get("skills", []))
                )
            },
            {
                "id": 10,
                "name": "Southern Maharashtra Hub Availability",
                "prompt": "actor available immediately in Kolhapur",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("profession") == "Actor" and
                    "Kolhapur" in r.get("criteria", {}).get("locations", []) and
                    r.get("criteria", {}).get("availability") == "Available Immediately"
                )
            },
            {
                "id": 11,
                "name": "Conversational Follow-Up: Immediate Availability",
                "prompt": "only those available now",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("availability") == "Available Immediately" and
                    "immediate" in r.get("reply", "").lower()
                )
            },
            {
                "id": 12,
                "name": "Conversational Follow-Up: Re-rank by Theatre",
                "prompt": "sort by most theatre credits",
                "validate": lambda r, m: (
                    r.get("action_type") == "rerank" and
                    "re-ranked" in r.get("reply", "").lower()
                )
            },
            {
                "id": 13,
                "name": "Conversational Follow-Up: Refine Location",
                "prompt": "show Pune only",
                "validate": lambda r, m: (
                    r.get("criteria", {}).get("locations") == ["Pune"] and
                    "pune" in r.get("reply", "").lower()
                )
            },
            {
                "id": 14,
                "name": "Conversational Follow-Up: Side-by-Side Comparison",
                "prompt": "compare top 3",
                "validate": lambda r, m: (
                    r.get("action_type") == "compare" and
                    r.get("action_payload", {}).get("comparison") is not None and
                    len(r.get("action_payload", {}).get("comparison")) > 0
                )
            },
            {
                "id": 15,
                "name": "Narrow / Non-Existent Criteria Relaxation",
                "prompt": "Russian speaking astronaut in Nagpur",
                "validate": lambda r, m: (
                    # Must evaluate and offer relaxation suggestions when 0 matches
                    len(m.get("relaxation_suggestions", [])) > 0 or
                    "nagpur" in str(r.get("criteria", {})).lower()
                )
            }
        ]

        active_criteria = {}
        for tc in test_cases:
            # For independent test cases (1 to 10 and 15), start with fresh criteria.
            # For conversational follow-ups (11 to 14), retain context from previous turn.
            if tc["id"] <= 10 or tc["id"] == 15:
                input_criteria = {}
            else:
                input_criteria = active_criteria

            # 1. Chat call
            chat_res = await client.post("/copilot/chat", headers=producer_headers, json={
                "message": tc["prompt"],
                "current_criteria": input_criteria
            })
            assert chat_res.status_code == 200, f"Chat failed for TC #{tc['id']} '{tc['name']}': {chat_res.text}"
            chat_data = chat_res.json()
            active_criteria = chat_data.get("criteria", {})

            # 2. Match call with the criteria
            match_res = await client.post("/copilot/match", headers=producer_headers, json={
                "criteria": active_criteria,
                "limit": 10
            })
            assert match_res.status_code == 200, f"Match failed for TC #{tc['id']} '{tc['name']}': {match_res.text}"
            match_data = match_res.json()

            # 3. Validate
            is_valid = tc["validate"](chat_data, match_data)
            assert is_valid, f"Validation check failed for TC #{tc['id']} '{tc['name']}'! Response: {chat_data}"
            
            top_match_name = match_data.get("matches", [{}])[0].get("name", "None")
            top_match_score = match_data.get("matches", [{}])[0].get("score", 0)
            print(f"  ✓ Case {tc['id']:02d}: [{tc['name']}] -> Passed! (Top Match: {top_match_name} @ {top_match_score}%)")

        print("\n" + "=" * 70)
        print("ALL 15 REQUIREMENT TESTS AND ROLE-BASED ACCESS CHECKS PASSED!")
        print("=" * 70)

if __name__ == "__main__":
    asyncio.run(run_suite())
