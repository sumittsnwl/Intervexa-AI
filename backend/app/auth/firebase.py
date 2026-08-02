import json
import logging
from typing import Dict, Any
import firebase_admin
from firebase_admin import auth, credentials
from fastapi import Depends, HTTPException, status
from app.core.config import settings
from app.core.security import security_scheme

logger = logging.getLogger(__name__)

def initialize_firebase() -> None:
    """Initialize Firebase Admin SDK using inline JSON, a credentials file, or ADC."""
    try:
        # Check if already initialized to avoid ValueError
        firebase_admin.get_app()
        logger.info("Firebase Admin SDK already initialized.")
    except ValueError:
        try:
            if settings.FIREBASE_CREDENTIALS_JSON:
                logger.info("Initializing Firebase Admin with inline JSON credentials from environment.")
                cred_dict = json.loads(settings.FIREBASE_CREDENTIALS_JSON)
                cred = credentials.Certificate(cred_dict)
                firebase_admin.initialize_app(cred)
            elif settings.FIREBASE_CREDENTIALS_PATH:
                logger.info(f"Initializing Firebase Admin with key from: {settings.FIREBASE_CREDENTIALS_PATH}")
                cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
                firebase_admin.initialize_app(cred)
            else:
                logger.info("Initializing Firebase Admin with environment default credentials...")
                if settings.FIREBASE_PROJECT_ID:
                    # Explicitly pass project id if available in environment config
                    options = {"projectId": settings.FIREBASE_PROJECT_ID}
                    firebase_admin.initialize_app(options=options)
                else:
                    firebase_admin.initialize_app()
            logger.info("Firebase Admin SDK initialized successfully.")
        except Exception as e:
            logger.error(f"Failed to initialize Firebase Admin SDK: {e}")
            # If in production, initialization failure is fatal.
            if not settings.is_development:
                raise e

# Run initialization at module load time
initialize_firebase()

async def verify_firebase_token(
    cred: Any = Depends(security_scheme)
) -> Dict[str, Any]:
    """
    FastAPI dependency to verify a Firebase ID Token (JWT).
    Works for Google Sign-In, Email/Password login, and other Firebase authentication providers.
    
    Returns the decoded token containing user identity parameters.
    """
    token = cred.credentials

    # Mock-token bypass: gated behind an EXPLICIT opt-in flag (ALLOW_MOCK_AUTH),
    # never inferred from ENV alone. ENV defaults to "development", so relying on
    # ENV here would leave this bypass open in any deployment that forgot to set
    # ENV=production -- that was the actual cause of the "anyone can log in" bug.
    is_explicit_mock_token = token == "mock-firebase-jwt-token-12345" or (token and (token == "mock-user-token-123" or token.startswith("mock-user-token-")))
    if settings.ALLOW_MOCK_AUTH and is_explicit_mock_token:
        logger.warning("Sandbox Bypass: Returning mock user profile because ALLOW_MOCK_AUTH=true. This must NEVER be true in production.")
        mock_email = "sandbox-user@intervexa.ai"
        if token.startswith("mock-user-token-") and token != "mock-user-token-123":
            mock_email = token.split("mock-user-token-")[-1]
        mock_name = mock_email.split("@")[0].replace(".", " ").title() if "@" in mock_email else "Sandbox Tester"
        return {
            "uid": "mock-firebase-uid-12345",
            "email": mock_email,
            "name": mock_name
        }

    try:
        decoded_token = auth.verify_id_token(token)
        return decoded_token
    except auth.ExpiredIdTokenError as e:
        logger.warning(f"Expired token attempt: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Firebase ID token has expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except auth.InvalidIdTokenError as e:
        logger.warning(f"Invalid token attempt: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Firebase ID token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception as e:
        logger.error(f"Unexpected token verification error: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
