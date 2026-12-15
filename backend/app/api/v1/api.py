from fastapi import APIRouter
from app.api.v1 import (
    auth,
    artists,
    uploads,
    projects,
    shortlists,
    copilot,
    messages,
    admin,
    reports,
    payments,
    casting_calls,
    auditions,
    teachers,
    venues,
    meetups,
    reviews,
    notifications,
    production_ops,
    trust_safety,
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(artists.router, prefix="/artists", tags=["Artists & Profiles"])
api_router.include_router(uploads.router, prefix="/uploads", tags=["Media Uploads"])
api_router.include_router(projects.router, prefix="/projects", tags=["Projects & Roles"])
api_router.include_router(shortlists.router, prefix="/shortlists", tags=["Casting Shortlists & Kanban"])
api_router.include_router(copilot.router, prefix="/copilot", tags=["Casting Copilot & Skill-Gap Coach"])
api_router.include_router(messages.router, prefix="/messages", tags=["Messaging & Auditions"])
api_router.include_router(reports.router, prefix="/reports", tags=["Safety & Reports"])
api_router.include_router(payments.router, prefix="/payments", tags=["Subscriptions & Payments"])
api_router.include_router(casting_calls.router, prefix="/casting-calls", tags=["Casting Calls Board"])
api_router.include_router(auditions.router, prefix="/auditions", tags=["Audition Scheduling"])
api_router.include_router(teachers.router, prefix="/teachers", tags=["Learn & Teachers Directory"])
api_router.include_router(venues.router, prefix="/venues", tags=["Shooting Locations & Venues"])
api_router.include_router(meetups.router, prefix="/meetups", tags=["Weekly & Community Meetups"])
api_router.include_router(reviews.router, prefix="/reviews", tags=["Verified Reviews & Ratings"])
api_router.include_router(notifications.router, tags=["Notifications, Global Search & Community Updates"])
api_router.include_router(production_ops.router, prefix="/production-ops", tags=["Producer Management & Production Ops"])
api_router.include_router(trust_safety.router, prefix="/trust", tags=["Trust, Safety & Verification"])
api_router.include_router(admin.router, prefix="/admin", tags=["Admin Panel"])
