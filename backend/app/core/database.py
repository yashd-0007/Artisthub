from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from app.core.config import settings
import logging

logger = logging.getLogger("artisthub.database")

class Database:
    client: AsyncIOMotorClient = None
    db: AsyncIOMotorDatabase = None

db_manager = Database()

async def connect_to_mongo():
    """Initializes Motor connection and creates database indexes."""
    logger.info("Connecting to MongoDB at %s", settings.MONGODB_URL)
    db_manager.client = AsyncIOMotorClient(
        settings.MONGODB_URL,
        serverSelectionTimeoutMS=3000
    )
    db_manager.db = db_manager.client[settings.DATABASE_NAME]
    
    # Try creating indexes in background
    try:
        await create_indexes()
        logger.info("MongoDB indexes verified successfully.")
    except Exception as e:
        logger.warning("Index creation notice: %s", e)

async def close_mongo_connection():
    """Closes Motor client connection on shutdown."""
    if db_manager.client:
        db_manager.client.close()
        logger.info("MongoDB connection closed.")

import asyncio

def get_database() -> AsyncIOMotorDatabase:
    """Dependency helper to retrieve the active MongoDB database, auto-connecting to the current event loop."""
    try:
        current_loop = asyncio.get_running_loop()
    except RuntimeError:
        current_loop = None

    if db_manager.client is None or getattr(db_manager, "_loop", None) != current_loop:
        db_manager.client = AsyncIOMotorClient(
            settings.MONGODB_URL,
            serverSelectionTimeoutMS=3000
        )
        db_manager.db = db_manager.client[settings.DATABASE_NAME]
        db_manager._loop = current_loop

    return db_manager.db

async def create_indexes():
    """Ensures necessary performance and unique constraints exist in MongoDB."""
    if db_manager.db is None:
        return
    
    # Users unique email index
    await db_manager.db.users.create_index("email", unique=True)
    await db_manager.db.users.create_index("role")
    await db_manager.db.users.create_index("is_active")
    
    # Artist profiles
    await db_manager.db.artist_profiles.create_index("user_id", unique=True)
    await db_manager.db.artist_profiles.create_index("city")
    await db_manager.db.artist_profiles.create_index("professions")
    await db_manager.db.artist_profiles.create_index("languages")
    await db_manager.db.artist_profiles.create_index("skills")
    await db_manager.db.artist_profiles.create_index("visibility")
    await db_manager.db.artist_profiles.create_index("completeness")
    await db_manager.db.artist_profiles.create_index([("visibility", 1), ("completeness", -1)])
    await db_manager.db.artist_profiles.create_index([("city", 1), ("visibility", 1)])
    
    # Projects & Roles
    await db_manager.db.projects.create_index([("producer_id", 1), ("created_at", -1)])
    await db_manager.db.roles.create_index("project_id")
    
    # Shortlists
    await db_manager.db.shortlists.create_index([("role_id", 1), ("artist_id", 1)], unique=True)
    await db_manager.db.shortlists.create_index([("role_id", 1), ("status", 1)])
    
    # Messages
    await db_manager.db.messages.create_index([("sender_id", 1), ("receiver_id", 1), ("created_at", -1)])
    await db_manager.db.messages.create_index("created_at")
    await db_manager.db.messages.create_index([("receiver_id", 1), ("is_read", 1)])
    
    # Reports
    await db_manager.db.reports.create_index([("status", 1), ("created_at", -1)])
    await db_manager.db.reports.create_index("reported_entity_type")

    # Payments & Subscriptions
    await db_manager.db.payments.create_index("order_id", unique=True)
    await db_manager.db.payments.create_index([("user_id", 1), ("created_at", -1)])
    await db_manager.db.subscriptions.create_index("user_id", unique=True)
    await db_manager.db.invoices.create_index("invoice_number", unique=True)

    # Casting Calls, Auditions, Teachers, Venues, Meetups, Notifications
    await db_manager.db.casting_calls.create_index([("status", 1), ("created_at", -1)])
    await db_manager.db.casting_calls.create_index("city")
    await db_manager.db.casting_applications.create_index([("casting_call_id", 1), ("artist_user_id", 1)], unique=True)
    await db_manager.db.auditions.create_index([("artist_user_id", 1), ("created_at", -1)])
    await db_manager.db.auditions.create_index([("producer_id", 1), ("created_at", -1)])
    await db_manager.db.teachers.create_index([("category", 1), ("city", 1)])
    await db_manager.db.teachers.create_index("user_id")
    await db_manager.db.venues.create_index([("category", 1), ("city", 1)])
    await db_manager.db.venues.create_index("owner_id")
    await db_manager.db.venue_bookings.create_index([("venue_id", 1), ("producer_id", 1)])
    await db_manager.db.meetups.create_index([("meetup_type", 1), ("date_time", 1)])
    await db_manager.db.reviews.create_index([("target_type", 1), ("target_id", 1)])
    await db_manager.db.notifications.create_index([("user_id", 1), ("created_at", -1)])
    await db_manager.db.analytics_events.create_index([("entity_type", 1), ("entity_id", 1), ("event_type", 1)])
    await db_manager.db.audit_logs.create_index("created_at")
