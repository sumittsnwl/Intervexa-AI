from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.resume_routes import router as resume_router
from app.api.v1.interview_routes import router as interview_router
from app.api.v1.coding_routes import router as coding_router
from app.api.v1.admin_routes import router as admin_router
from app.api.v1.dashboard_routes import router as dashboard_router

# Base API Router for version 1 endpoints
api_router = APIRouter()

# Include endpoints
api_router.include_router(auth_router)
api_router.include_router(resume_router)
api_router.include_router(interview_router)
api_router.include_router(coding_router)
api_router.include_router(admin_router)
api_router.include_router(dashboard_router)



