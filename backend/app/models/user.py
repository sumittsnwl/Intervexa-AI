from datetime import datetime, timezone
from typing import Optional
from pydantic import EmailStr, Field
from app.models.base import MongoBaseModel, PyObjectId
from bson import ObjectId

class User(MongoBaseModel):
    id: PyObjectId = Field(default_factory=ObjectId, alias="_id")
    
    # Firebase UID acts as the primary reference key for authenticated users.
    firebase_uid: str = Field(..., description="Unique Firebase User Identifier")
    email: EmailStr = Field(..., description="Email address associated with the account")
    display_name: Optional[str] = Field(default=None, description="Display name of the user")
    photo_url: Optional[str] = Field(default=None, description="Profile picture URL")
    role: str = Field(default="user", description="Access level or role (e.g. user, admin)")
    
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="Timestamp when the user was created"
    )
    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="Timestamp when the user profile was last updated"
    )
