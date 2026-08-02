import logging
from datetime import datetime, timezone
from typing import Any, Dict
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId

from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.services.resume_service import parse_resume_file
from app.services.ai_service import analyze_resume
from app.models.resume import Resume

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/resume", tags=["Resumes"])

@router.post(
    "/upload",
    response_model=Resume,
    status_code=status.HTTP_201_CREATED,
    summary="Upload and parse resume",
    description="Uploads a PDF or DOCX resume, parses the text content, triggers Gemini ATS compatibility analysis, and saves the details to MongoDB."
)
async def upload_resume(
    file: UploadFile = File(..., description="PDF or DOCX file containing the resume"),
    current_user: Any = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> Resume:
    """
    Handles file upload, parses content in-memory, triggers LLM analysis, 
    and persists records under the user's Firebase UID and user ObjectId.
    """
    filename = file.filename
    ext = filename.split(".")[-1].lower() if "." in filename else ""
    
    if ext not in ["pdf", "docx", "doc"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file format. Only PDF and DOCX documents are accepted."
        )

    try:
        # Read binary data directly into memory
        file_bytes = await file.read()
        
        # Extract and clean raw text
        parsed_text = parse_resume_file(filename, file_bytes)
        
        if not parsed_text.strip():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Resume parsing yielded empty text blocks. Please review file content."
            )
            
        # Trigger Gemini AI structured analysis
        analysis_result = await analyze_resume(parsed_text)
        
        # Build storage reference url (mock cloud storage link)
        firebase_uid = current_user.uid
        mock_file_url = f"s3://intervexa-resumes/{firebase_uid}/{filename}"
        
        # Compile skills list for lookup indices
        skills = list(set(analysis_result.strongSkills + analysis_result.weakSkills))
        
        # Instantiate Resume Model
        new_resume = Resume(
            firebase_uid=firebase_uid,
            userId=current_user.id,
            file_name=filename,
            file_url=mock_file_url,
            parsed_text=parsed_text,
            skills=skills,
            experience_years=None,  # Configured as optional default
            structured_data=analysis_result.model_dump(),
            uploaded_at=datetime.now(timezone.utc)
        )
        
        # Convert to dictionary using alias mapping for BSON compatibility (_id)
        resume_dict = new_resume.model_dump(by_alias=True)
        await db["resumes"].insert_one(resume_dict)
        
        logger.info(f"Resume uploaded and parsed successfully for user: {firebase_uid}")
        return new_resume

    except HTTPException as he:
        raise he
    except ValueError as ve:
        logger.warning(f"Validation error parsing uploaded file: {ve}")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
    except Exception as e:
        logger.error(f"Failed to process uploaded resume: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An error occurred during resume processing: {str(e)}"
        )

@router.get(
    "/latest",
    response_model=Resume,
    summary="Get user's latest uploaded resume",
    description="Queries MongoDB for the most recently uploaded resume metadata of the authenticated candidate."
)
async def get_latest_resume(
    current_user: Any = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> Resume:
    """Retrieves the user's most recently parsed resume document from MongoDB."""
    resume_doc = await db["resumes"].find_one(
        {"$or": [{"userId": current_user.id}, {"firebase_uid": current_user.uid}]},
        sort=[("uploaded_at", -1)]
    )
    if not resume_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No resume has been uploaded yet for this user account."
        )
    return Resume.model_validate(resume_doc)

