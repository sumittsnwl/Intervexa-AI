import logging
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from app.auth.firebase import verify_firebase_token
from app.core.database import get_db
from app.core.config import settings
from motor.motor_asyncio import AsyncIOMotorDatabase

router = APIRouter(prefix="/auth", tags=["Authentication"])

class AuthVerifyResponse(BaseModel):
    authenticated: bool = Field(..., description="Indicates if the token is valid")
    id: Optional[str] = Field(default=None, description="MongoDB ObjectId string of the user")
    uid: str = Field(..., description="Firebase Unique User Identifier (UID)")
    email: Optional[str] = Field(default=None, description="Email associated with the token")
    name: Optional[str] = Field(default=None, description="Display name of the user")
    photoURL: Optional[str] = Field(default=None, description="Avatar photo URL")
    role: str = Field(default="user", description="Assigned role in the local database")

class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., description="Email address for password recovery")

@router.post(
    "/forgot-password",
    status_code=status.HTTP_200_OK,
    summary="Request password recovery",
    description="Accepts a user's email and returns a success payload for the password recovery workflow."
)
async def forgot_password(request: ForgotPasswordRequest) -> Dict[str, Any]:
    """Placeholder password recovery endpoint that logs the request and returns a success response."""
    logging.getLogger(__name__).info("Password recovery requested for email: %s", request.email)
    return {
        "message": "If an account exists for this email, recovery instructions will be sent shortly.",
        "email": request.email,
    }

@router.post(
    "/register",
    response_model=AuthVerifyResponse,
    status_code=status.HTTP_200_OK,
    summary="Register or sync the authenticated user's profile",
    description="Verifies the Firebase ID token, creates the user's profile document on first login (or returns the existing one), and returns their role."
)
async def register_user(
    decoded_token: Dict[str, Any] = Depends(verify_firebase_token),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> AuthVerifyResponse:
    """
    Explicit registration endpoint. Behaves identically to /me (which also
    auto-provisions on first call) but gives the frontend a clear, intention-
    revealing call to make right after Firebase sign-up/sign-in completes.
    """
    return await get_current_user(decoded_token=decoded_token, db=db)


@router.get(
    "/me",
    response_model=AuthVerifyResponse,
    status_code=status.HTTP_200_OK,
    summary="Retrieve current user claims",
    description="Verifies the Firebase ID token in the Authorization header, syncs user metadata, and returns user claims."
)
async def get_current_user(
    decoded_token: Dict[str, Any] = Depends(verify_firebase_token),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> AuthVerifyResponse:
    """
    FastAPI endpoint that:
    1. Extracts & verifies token claims using the verify_firebase_token dependency.
    2. Uses database dependency (get_db) to query or check user status.
    """
    uid = decoded_token.get("uid")
    email = decoded_token.get("email")
    name = decoded_token.get("name")
    picture = decoded_token.get("picture")

    # Query the user in MongoDB Atlas
    user_doc = await db["users"].find_one({"firebase_uid": uid})
    
    # Check if the user's email is explicitly listed under administrative emails
    admin_emails = [e.strip().lower() for e in settings.ADMIN_EMAILS.split(",") if e.strip()]
    is_admin = email and email.lower() in admin_emails
    
    role = "user"
    user_id = None
    
    if user_doc:
        role = user_doc.get("role", "user")
        if is_admin:
            role = "admin"
        user_id = str(user_doc["_id"])
    else:
        # If the user doesn't exist, register them automatically
        # with "user" role or "admin" if their email matches.
        try:
            from datetime import datetime, timezone
            role = "admin" if is_admin else "user"
            new_user = {
                "firebase_uid": uid,
                "email": email,
                "display_name": name,
                "photo_url": picture,
                "role": role,
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc)
            }
            res = await db["users"].insert_one(new_user)
            user_id = str(res.inserted_id)
        except Exception as e:
            # Log error but don't crash, return firebase claims
            import logging
            logging.getLogger(__name__).error(f"Failed to auto-sync user to DB: {e}")

    return AuthVerifyResponse(
        authenticated=True,
        id=user_id,
        uid=uid,
        email=email,
        name=name or (user_doc.get("display_name") if user_doc else None),
        photoURL=picture or (user_doc.get("photo_url") if user_doc else None),
        role=role
    )

@router.post(
    "/verify",
    response_model=AuthVerifyResponse,
    status_code=status.HTTP_200_OK,
    summary="Verify Firebase ID token",
    description="Validates a Firebase ID Token passed via Authorization header and returns decoded user profile claims."
)
async def verify_token_explicitly(
    decoded_token: Dict[str, Any] = Depends(verify_firebase_token),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> AuthVerifyResponse:
    """Explicitly verifies the JWT ID Token and returns user identifiers."""
    uid = decoded_token.get("uid")
    email = decoded_token.get("email")
    name = decoded_token.get("name")
    picture = decoded_token.get("picture")
    
    user_doc = await db["users"].find_one({"firebase_uid": uid})
    admin_emails = [e.strip().lower() for e in settings.ADMIN_EMAILS.split(",") if e.strip()]
    is_admin = email and email.lower() in admin_emails
    
    role = "user"
    user_id = None
    if user_doc:
        role = user_doc.get("role", "user")
        if is_admin:
            role = "admin"
        user_id = str(user_doc["_id"])
        
    return AuthVerifyResponse(
        authenticated=True,
        id=user_id,
        uid=uid,
        email=email,
        name=name or (user_doc.get("display_name") if user_doc else None),
        photoURL=picture or (user_doc.get("photo_url") if user_doc else None),
        role=role
    )
