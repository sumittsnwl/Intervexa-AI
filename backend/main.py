import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.database import db_manager
from app.api.v1.router import api_router

# Configure logger
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Context manager to handle database startup and teardown lifecycles."""
    # Startup logic
    try:
        await db_manager.connect_to_database()
        yield
    finally:
        # Shutdown logic
        await db_manager.close_database_connection()

# Initialize FastAPI application
app = FastAPI(
    title="Intervexa AI Backend",
    description="Backend API services for Intervexa AI platform, orchestrating Resume parsing, AI Interview sessions, and Evaluation feedback.",
    version="1.0.0",
    lifespan=lifespan,
)

# Configure CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000"
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Register v1 router endpoints
app.include_router(api_router, prefix="/api/v1")

class HealthStatus(BaseModel):
    status: str = Field(..., description="Overall system health status (healthy / degraded)")
    environment: str = Field(..., description="Active server runtime environment")
    database: str = Field(..., description="MongoDB connection state (healthy / unhealthy)")

@app.get(
    "/health",
    response_model=HealthStatus,
    summary="Retrieve service health status",
    tags=["System"],
    description="Returns the runtime health state of the service and pings the active MongoDB Atlas connection pool."
)
async def health_check(response: Response) -> HealthStatus:
    """Verifies service responsiveness and database client availability."""
    db_status = "unhealthy"
    
    if db_manager.db is not None:
        try:
            # Ping database to confirm connection viability
            await db_manager.db.client.admin.command("ping")
            db_status = "healthy"
        except Exception as e:
            logger.error(f"Database health check failed to ping MongoDB: {e}")
            
    is_healthy = db_status == "healthy"
    
    if not is_healthy:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        
    return HealthStatus(
        status="healthy" if is_healthy else "degraded",
        environment=settings.ENV,
        database=db_status
    )
