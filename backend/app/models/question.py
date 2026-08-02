from datetime import datetime, timezone
from typing import Optional
from pydantic import Field
from app.models.base import MongoBaseModel, PyObjectId
from bson import ObjectId

class Question(MongoBaseModel):
    id: PyObjectId = Field(default_factory=ObjectId, alias="_id")
    
    # Association field
    interview_id: PyObjectId = Field(
        ..., 
        description="ObjectId of the associated Interview session"
    )
    
    # Question text and attributes
    text: str = Field(..., description="The actual question text presented to the candidate")
    category: Optional[str] = Field(
        default=None, 
        description="Question category (e.g. System Design, Coding, Behavioral)"
    )
    difficulty: Optional[str] = Field(
        default=None, 
        description="Difficulty rating (e.g. easy, medium, hard)"
    )
    suggested_answer: Optional[str] = Field(
        default=None, 
        description="Expected keywords or reference answers for evaluation"
    )
    
    # Sequence order
    order: int = Field(
        default=0, 
        description="The chronological order of this question in the interview"
    )
    
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="Timestamp when the question was generated"
    )
