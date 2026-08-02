from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import Field
from app.models.base import MongoBaseModel, PyObjectId
from bson import ObjectId

class Resume(MongoBaseModel):
    id: PyObjectId = Field(default_factory=ObjectId, alias="_id")
    
    # Linked to the Firebase user who owns this resume
    firebase_uid: str = Field(..., description="Firebase UID of the resume owner")
    userId: Optional[str] = Field(default=None, description="MongoDB ObjectId string of the creator")
    file_name: str = Field(..., description="Original name of the uploaded file")
    file_url: str = Field(..., description="Cloud storage URL or local path of the file")
    
    # AI Parsed Resume Fields
    parsed_text: Optional[str] = Field(default=None, description="Extracted raw text content")
    skills: List[str] = Field(default_factory=list, description="Extracted list of skills")
    experience_years: Optional[float] = Field(default=None, description="Calculated years of professional experience")
    
    # Dynamic structured data fields (e.g. education history, projects, companies)
    structured_data: Dict[str, Any] = Field(
        default_factory=dict, 
        description="Structured parsed resume sections (education, employment history, etc.)"
    )
    
    uploaded_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="Timestamp when the resume was uploaded"
    )
