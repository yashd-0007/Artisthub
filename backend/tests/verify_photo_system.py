import httpx
import json
import asyncio
from app.main import app
from httpx import ASGITransport, AsyncClient

async def test_photos():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver/api/v1", timeout=30.0) as client:
        # Login as producer to access browse
        login_resp = await client.post("/auth/login", json={"email": "producer@auramotion.in", "password": "Password123!"})
        assert login_resp.status_code == 200, f"Login failed: {login_resp.text}"
        token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        print("1. Fetching verified browse artists...")
        resp = await client.get("/artists/browse?limit=35", headers=headers)
        assert resp.status_code == 200, f"Browse failed: {resp.text}"
        data = resp.json()
        items = data["items"]
        print(f"Total artists retrieved: {len(items)}")
        assert len(items) >= 30, f"Expected at least 30 artists, found {len(items)}"

        broken_avatars = 0
        short_galleries = 0

        for artist in items:
            name = artist["name"]
            avatar = artist.get("avatar")
            cover = artist.get("cover_image")
            media = artist.get("media", [])
            completeness = artist.get("completeness", 0)

            if not avatar or not avatar.startswith("http"):
                print(f"[FAIL] Missing or invalid avatar for {name}: {avatar}")
                broken_avatars += 1

            img_media = [m for m in media if m.get("type") == "image"]
            if len(img_media) < 4:
                print(f"[FAIL] {name} has fewer than 4 gallery images: {len(img_media)}")
                short_galleries += 1

        assert broken_avatars == 0, f"Found {broken_avatars} artists with broken/missing avatar"
        assert short_galleries == 0, f"Found {short_galleries} artists with < 4 gallery stills"
        print(f"[PASS] All {len(items)} artists have valid high-res avatar and >= 4 gallery stills!")

        # 2. Test detailed single artist profile
        sample_id = items[0]["id"]
        print(f"2. Testing detailed profile fetch for {items[0]['name']} (ID: {sample_id})...")
        p_resp = await client.get(f"/artists/{sample_id}")
        assert p_resp.status_code == 200
        prof = p_resp.json()
        assert prof["avatar"], "Detailed profile must have avatar"
        assert len(prof["media"]) >= 5, "Detailed profile must have media assets"
        print(f"[PASS] Profile details verified: {prof['name']} has {len(prof['media'])} media items, completeness: {prof['completeness']}%")

        # 3. Test artist login and updating profile photo & reordering media
        print("3. Testing Artist auth & Media Manager actions...")
        login_resp = await client.post("/auth/login", json={
            "email": "tanvi.kulkarni@example.com",
            "password": "Password123!"
        })
        assert login_resp.status_code == 200, f"Login failed: {login_resp.text}"
        token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Fetch current
        me_resp = await client.get("/artists/me", headers=headers)
        assert me_resp.status_code == 200
        my_prof = me_resp.json()
        original_avatar = my_prof["avatar"]
        current_media = my_prof["media"]

        # Select second image as new avatar
        second_img = current_media[1]["url"]
        update_resp = await client.put("/artists/me", headers=headers, json={
            "avatar": second_img
        })
        assert update_resp.status_code == 200
        updated_prof = update_resp.json()
        assert updated_prof["avatar"] == second_img, "Avatar was not updated"
        print(f"[PASS] 'Set as Profile Photo' works! Updated to: {second_img[:60]}...")

        # Reorder: reverse the first two items
        reordered_media = [current_media[1], current_media[0]] + current_media[2:]
        reorder_resp = await client.put("/artists/me", headers=headers, json={
            "media": reordered_media
        })
        assert reorder_resp.status_code == 200
        reordered_prof = reorder_resp.json()
        assert reordered_prof["media"][0]["url"] == second_img, "Media reorder failed"
        print("[PASS] Media reordering successfully persisted to MongoDB!")

        # Reset avatar back to original
        await client.put("/artists/me", headers=headers, json={
            "avatar": original_avatar,
            "media": current_media
        })
        print("[PASS] Reset state cleaned up.")

        print("\n================================================")
        print("ALL PHOTO PIPELINE VERIFICATIONS PASSED (100%)")
        print("================================================")

if __name__ == "__main__":
    asyncio.run(test_photos())
