from datetime import datetime, timezone
from typing import Optional
from pydantic import Field
from app.models.base import MongoBaseModel, PyObjectId
from bson import ObjectId

class Interview(MongoBaseModel):
    id: PyObjectId = Field(default_factory=ObjectId, alias="_id")
    
    # Association fields
    firebase_uid: str = Field(..., description="Firebase UID of the candidate")
    userId: Optional[str] = Field(default=None, description="MongoDB ObjectId string of the creator")
    resume_id: Optional[PyObjectId] = Field(
        default=None, 
        description="Associated resume ObjectId used to tailor the interview"
    )
    
    # Interview configuration
    title: str = Field(..., description="Title/Role name of the interview session")
    job_description: Optional[str] = Field(
        default=None, 
        description="Job description used to customize the questions asked"
    )
    
    # Status lifecycle: pending, active, completed, failed, processing
    status: str = Field(default="pending", description="Current status of the interview session")
    
    # Cumulative scores metadata (calculated on answer submit)
    evaluation: Optional[dict] = Field(
        default=None, 
        description="Calculated cumulative scores metrics for the interview"
    )
    
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="Timestamp when the interview session was created"
    )
    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="Timestamp when the interview was updated"
    )
