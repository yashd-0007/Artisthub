"""
Idempotent cleanup script for QA / test accounts in ArtistHub.
Marks test accounts with `is_test: True` and removes test artist profiles
that have no photo or were created during automated QA runs.
"""
import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))


def cleanup_test_accounts():
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    db_name = os.getenv("DATABASE_NAME", "artisthub")
    client = MongoClient(uri)
    db = client[db_name]

    test_name_regex = {"$regex": r"^(QA|Test|Payal Artist)", "$options": "i"}
    test_email_regex = {"$regex": r"(qa|test\.|example\.com)", "$options": "i"}

    # Mark matching users as is_test=True (except core demo accounts if needed, but keep demo logins clean)
    user_res = db.users.update_many(
        {"$or": [{"name": test_name_regex}, {"email": {"$regex": r"qa.*@", "$options": "i"}}]},
        {"$set": {"is_test": True}},
    )

    # Mark matching artist_profiles as is_test=True
    prof_res = db.artist_profiles.update_many(
        {"name": test_name_regex},
        {"$set": {"is_test": True, "is_featured": False}},
    )

    # Also mark any artist_profile without an avatar as is_featured=False
    no_photo_res = db.artist_profiles.update_many(
        {"$or": [{"avatar": {"$exists": False}}, {"avatar": None}, {"avatar": ""}]},
        {"$set": {"is_featured": False}},
    )

    print(
        f"Cleanup complete: users_marked={user_res.modified_count}, "
        f"profiles_marked={prof_res.modified_count}, "
        f"unfeatured_no_photo={no_photo_res.modified_count}"
    )


if __name__ == "__main__":
    cleanup_test_accounts()
