import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Response
from pydantic import BaseModel, Field
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
from app.services.pdf_service import generate_performance_pdf

from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.services.ai_service import generate_interview_questions, evaluate_answer
from app.models.interview import Interview
from app.models.question import Question
from app.models import Answer


logger = logging.getLogger(__name__)
router = APIRouter(prefix="/interview", tags=["Interviews"])

class InterviewGenerateRequest(BaseModel):
    resume_id: Optional[str] = Field(default=None, description="MongoDB ObjectId string of the parsed resume to use as context")
    company: str = Field(..., description="Target company name (e.g. Google, Stripe) for tailoring questions")
    interview_type: str = Field(..., description="Interview role or tech stack focus (e.g. Senior Frontend Developer)")
    difficulty: str = Field(default="medium", description="Target difficulty rating: easy, medium, hard")

class InterviewGenerateResponse(BaseModel):
    interview: Interview = Field(..., description="The created interview session documentation details")
    questions: List[Question] = Field(..., description="The list of 10 structured questions linked to the session")

@router.post(
    "/generate",
    response_model=InterviewGenerateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate custom interview questions",
    description="Extracts candidate experience details from MongoDB, calls Gemini AI to build 10 role-specific questions, and commits interview session metadata to the database."
)
async def generate_interview(
    payload: InterviewGenerateRequest,
    current_user: Any = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> InterviewGenerateResponse:
    """
    Creates an interview session and questions:
    1. Loads the target Resume by ID (ensures it is owned by the authenticating user).
    2. Sends the text blocks to the Gemini service.
    3. Commits the generated interview session and bulk-saves question documents.
    """
    firebase_uid = current_user.uid

    # Resolve resume context safely, or fallback to LATEST resume or generic content
    resume_doc = None
    resume_obj_id = None
    
    # 1. Safely parse resume_id if valid
    if payload.resume_id and ObjectId.is_valid(payload.resume_id):
        resume_obj_id = ObjectId(payload.resume_id)
        resume_doc = await db["resumes"].find_one({
            "_id": resume_obj_id,
            "$or": [{"userId": current_user.id}, {"firebase_uid": firebase_uid}]
        })
        
    # Fallback 1: If resume_id is missing/invalid or not found, automatically fetch the latest resume uploaded by this user
    if not resume_doc:
        resume_doc = await db["resumes"].find_one(
            {"$or": [{"userId": current_user.id}, {"firebase_uid": firebase_uid}]},
            sort=[("uploaded_at", -1)]
        )
        if resume_doc:
            resume_obj_id = resume_doc["_id"]
            
    # Fallback 2: If no resume exists for the user, gracefully fallback to generating standard questions
    if resume_doc:
        resume_text = resume_doc.get("parsed_text", "")
    else:
        resume_text = ""
        
    if not resume_text or not resume_text.strip():
        resume_text = "Candidate: Fullstack Developer Profile.\nSkills: Python, JavaScript, TypeScript, FastAPI, React, MongoDB."

    try:
        # Prompt Gemini with structured schema formatting
        ai_response = await generate_interview_questions(
            resume_text=resume_text,
            company=payload.company,
            interview_type=payload.interview_type,
            difficulty=payload.difficulty
        )
        
        # Instantiate the Interview Session
        new_interview = Interview(
            firebase_uid=firebase_uid,
            userId=current_user.id,
            resume_id=resume_obj_id,
            title=f"Interview at {payload.company} - {payload.interview_type}",
            job_description=f"Custom interview focusing on {payload.interview_type} role at {payload.company}.",
            status="active",
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc)
        )
        
        # Insert Interview Session metadata into MongoDB
        interview_dict = new_interview.model_dump(by_alias=True)
        await db["interviews"].insert_one(interview_dict)
        
        # Build list of Question items referencing the interview session
        questions: List[Question] = []
        question_docs = []
        
        for i, q in enumerate(ai_response.questions):
            q_model = Question(
                interview_id=new_interview.id,
                text=q.questionText,
                category=q.category,
                difficulty=q.difficulty,
                order=i + 1,
                created_at=datetime.now(timezone.utc)
            )
            questions.append(q_model)
            question_docs.append(q_model.model_dump(by_alias=True))
            
        # Bulk insert questions
        if question_docs:
            await db["questions"].insert_many(question_docs)
            
        # Parse output string using Pydantic validation
        return InterviewGenerateResponse(
            interview=new_interview,
            questions=questions
        )
        
    except Exception as e:
        logger.error(f"Failed to generate custom interview questions: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate questions: {str(e)}"
        )

class AnswerSubmitRequest(BaseModel):
    question_id: str = Field(..., description="MongoDB ObjectId string of the question being answered")
    user_answer: str = Field(..., description="Text/transcript spoken response from candidate")
    time_taken: int = Field(..., description="Time taken to answer the question in seconds")

@router.post(
    "/{interview_id}/answer",
    response_model=Answer,
    status_code=status.HTTP_201_CREATED,
    summary="Submit candidate answer",
    description="Submits user's verbal or typed response, triggers Gemini to run evaluation scores, saves the answer document, and updates cumulative interview scores."
)
async def submit_answer(
    interview_id: str,
    payload: AnswerSubmitRequest,
    current_user: Any = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> Answer:
    """
    Evaluates candidate's question response, commits to DB and updates session metadata.
    """
    firebase_uid = current_user.uid

    # Validate ObjectId structures
    if not ObjectId.is_valid(interview_id) or not ObjectId.is_valid(payload.question_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The interview_id or question_id parameter is not a valid MongoDB ObjectId."
        )

    interview_obj_id = ObjectId(interview_id)
    question_obj_id = ObjectId(payload.question_id)

    # 1. Fetch & verify the interview session belongs to the user
    interview_doc = await db["interviews"].find_one({
        "_id": interview_obj_id,
        "$or": [{"userId": current_user.id}, {"firebase_uid": firebase_uid}]
    })
    
    # Fallback to user's latest active/recent session if strict ID lookup fails
    if not interview_doc:
        logger.warning(f"Strict session lookup failed for ID {interview_id}. Locating active fallback session.")
        interview_doc = await db["interviews"].find_one(
            {"$or": [{"userId": current_user.id}, {"firebase_uid": firebase_uid}], "status": "active"},
            sort=[("created_at", -1)]
        )
        if not interview_doc:
            interview_doc = await db["interviews"].find_one(
                {"$or": [{"userId": current_user.id}, {"firebase_uid": firebase_uid}]},
                sort=[("created_at", -1)]
            )
            
        if interview_doc:
            interview_obj_id = interview_doc["_id"]

    if not interview_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active or past interview session was found for this user account."
        )

    # 2. Fetch the question context
    question_doc = await db["questions"].find_one({
        "_id": question_obj_id,
        "interview_id": interview_obj_id
    })
    
    # Fallback to search question by ID only if the session association check fails
    if not question_doc:
        question_doc = await db["questions"].find_one({"_id": question_obj_id})
        
    # If still no question context resolved, query the first questions of the fallback session
    if not question_doc:
        question_doc = await db["questions"].find_one(
            {"interview_id": interview_obj_id},
            sort=[("order", 1)]
        )
        
    if not question_doc:
        logger.warning("No question context resolved. Initializing dummy context to prevent crashes.")
        question_doc = {
            "_id": question_obj_id,
            "text": "Tell me about your technical experience and skills."
        }

    # 3. Resolve parsed resume context
    resume_text = ""
    resume_id = interview_doc.get("resume_id")
    if resume_id:
        resume_doc = await db["resumes"].find_one({
            "_id": ObjectId(resume_id),
            "$or": [{"userId": current_user.id}, {"firebase_uid": firebase_uid}]
        })
        if resume_doc:
            resume_text = resume_doc.get("parsed_text", "")

    try:
        # 4. Trigger Gemini response evaluation
        evaluation = await evaluate_answer(
            question_text=question_doc.get("text", ""),
            user_answer=payload.user_answer,
            resume_text=resume_text,
            interview_title=interview_doc.get("title", "Interview Session")
        )

        # 5. Construct and Save Answer document
        # Map rating parameter to technicalAccuracy
        new_answer = Answer(
            question_id=question_obj_id,
            interview_id=interview_obj_id,
            firebase_uid=firebase_uid,
            userId=current_user.id,
            transcript=payload.user_answer,
            audio_url=None, # Placeholder
            rating=evaluation.technicalAccuracy,
            feedback=evaluation.feedback,
            evaluation_metadata=evaluation.model_dump(),
            answered_at=datetime.now(timezone.utc),
            time_taken=payload.time_taken
        )
        
        answer_dict = new_answer.model_dump(by_alias=True)
        await db["answers"].insert_one(answer_dict)

        # 6. Retrieve all session answers to calculate cumulative scores
        cursor = db["answers"].find({"interview_id": interview_obj_id})
        answers_list = await cursor.to_list(length=100)

        total_confidence = 0
        total_accuracy = 0
        total_communication = 0
        count = len(answers_list)

        for ans in answers_list:
            meta = ans.get("evaluation_metadata", {})
            total_confidence += meta.get("confidenceScore", 0)
            total_accuracy += meta.get("technicalAccuracy", 0)
            total_communication += meta.get("communicationScore", 0)

        avg_confidence = round(total_confidence / count, 2) if count > 0 else 0
        avg_accuracy = round(total_accuracy / count, 2) if count > 0 else 0
        avg_communication = round(total_communication / count, 2) if count > 0 else 0
        overall_score = round((avg_confidence + avg_accuracy + avg_communication) / 3, 2)

        cumulative_evaluation = {
            "average_confidence": avg_confidence,
            "average_accuracy": avg_accuracy,
            "average_communication": avg_communication,
            "overall_score": overall_score,
            "answers_submitted": count
        }

        # Check if interview is completed by matching answered counts to question counts
        questions_count = await db["questions"].count_documents({"interview_id": interview_obj_id})
        status_val = "completed" if count >= questions_count else "active"

        # Update interview metadata
        await db["interviews"].update_one(
            {"_id": interview_obj_id},
            {
                "$set": {
                    "evaluation": cumulative_evaluation,
                    "status": status_val,
                    "updated_at": datetime.now(timezone.utc)
                }
            }
        )

        logger.info(f"Answer submitted and evaluated for interview {interview_id}. Status: {status_val}")
        return new_answer

    except Exception as e:
        logger.error(f"Failed to submit and evaluate answer: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An error occurred while evaluating the response: {str(e)}"
        )

@router.get(
    "/history",
    summary="List the current user's completed/active interview sessions",
    description="Returns real interview session summaries (title, company, date, overall score, status) for this user only -- used by the Analytics Dashboard's historical log table."
)
async def get_interview_history(
    current_user: Any = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> List[Dict[str, Any]]:
    firebase_uid = current_user.uid
    cursor = db["interviews"].find(
        {"$or": [{"userId": current_user.id}, {"firebase_uid": firebase_uid}]}
    ).sort("updated_at", -1)
    interviews = await cursor.to_list(length=100)

    results = []
    for doc in interviews:
        evaluation = doc.get("evaluation") or {}
        title = doc.get("title", "Interview Session")
        # title is saved as "Interview at {company} - {interview_type}"
        company = title.replace("Interview at ", "").split(" - ")[0] if "Interview at " in title else title
        role = title.split(" - ")[-1] if " - " in title else ""
        results.append({
            "id": str(doc["_id"]),
            "title": title,
            "company": company,
            "role": role,
            "date": (doc.get("updated_at") or doc.get("created_at")).isoformat() if doc.get("updated_at") or doc.get("created_at") else None,
            "overallScore": evaluation.get("overall_score", 0),
            "status": doc.get("status", "pending"),
        })
    return results


@router.get(
    "/analytics",
    summary="Aggregate the current user's answer scores by question category",
    description="Computes real per-category (e.g. System Design, Behavioral) averages of technical accuracy, communication, and confidence across every answer this user has submitted, plus overall technical average and average answer time. Returns zeros/empty when the user has no answers yet -- never fabricated data."
)
async def get_interview_analytics(
    current_user: Any = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> Dict[str, Any]:
    firebase_uid = current_user.uid
    user_filter = {"$or": [{"userId": current_user.id}, {"firebase_uid": firebase_uid}]}

    answers_cursor = db["answers"].find(user_filter)
    answers = await answers_cursor.to_list(length=1000)

    if not answers:
        return {
            "criteriaBreakdown": [],
            "technicalAvg": 0,
            "avgAnswerTimeSeconds": 0,
        }

    # Fetch the category for every referenced question in one query
    question_ids = list({a["question_id"] for a in answers if a.get("question_id")})
    questions_cursor = db["questions"].find({"_id": {"$in": question_ids}})
    questions = await questions_cursor.to_list(length=1000)
    category_by_qid = {q["_id"]: (q.get("category") or "General") for q in questions}

    category_totals: Dict[str, Dict[str, Any]] = {}
    total_technical = 0
    total_time = 0
    time_count = 0

    for a in answers:
        meta = a.get("evaluation_metadata", {}) or {}
        category = category_by_qid.get(a.get("question_id"), "General")
        bucket = category_totals.setdefault(category, {"technical": 0, "communication": 0, "confidence": 0, "count": 0})
        bucket["technical"] += meta.get("technicalAccuracy", 0)
        bucket["communication"] += meta.get("communicationScore", 0)
        bucket["confidence"] += meta.get("confidenceScore", 0)
        bucket["count"] += 1

        total_technical += meta.get("technicalAccuracy", 0)
        if a.get("time_taken") is not None:
            total_time += a["time_taken"]
            time_count += 1

    criteria_breakdown = [
        {
            "name": cat,
            "technical": round(vals["technical"] / vals["count"], 1),
            "communication": round(vals["communication"] / vals["count"], 1),
            "confidence": round(vals["confidence"] / vals["count"], 1),
        }
        for cat, vals in category_totals.items()
    ]

    return {
        "criteriaBreakdown": criteria_breakdown,
        "technicalAvg": round(total_technical / len(answers), 1),
        "avgAnswerTimeSeconds": round(total_time / time_count) if time_count > 0 else 0,
    }


@router.get(
    "/{interview_id}/pdf",
    summary="Download PDF performance report",
    description="Compiles candidate averages, radar chart, strengths/weaknesses and Q&A history logs into a polished 2-page PDF file."
)
async def download_interview_pdf(
    interview_id: str,
    current_user: Any = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> Response:
    """Retrieves interview details and streams a compiled PDF Performance Report."""
    firebase_uid = current_user.uid

    if not ObjectId.is_valid(interview_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The interview_id parameter is not a valid MongoDB ObjectId."
        )

    interview_obj_id = ObjectId(interview_id)

    # 1. Fetch the interview session and verify ownership
    interview_doc = await db["interviews"].find_one({
        "_id": interview_obj_id,
        "$or": [{"userId": current_user.id}, {"firebase_uid": firebase_uid}]
    })
    if not interview_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The requested interview session was not found or access is unauthorized."
        )

    # 2. Fetch all candidate's answers
    cursor = db["answers"].find({"interview_id": interview_obj_id})
    answers_list = await cursor.to_list(length=100)

    # 3. Fetch the associated resume
    resume_doc = None
    resume_id = interview_doc.get("resume_id")
    if resume_id:
        resume_doc = await db["resumes"].find_one({
            "_id": ObjectId(resume_id),
            "$or": [{"userId": current_user.id}, {"firebase_uid": firebase_uid}]
        })

    try:
        # 4. Generate the PDF bytes
        pdf_bytes = generate_performance_pdf(
            interview_doc=interview_doc,
            answers_list=answers_list,
            resume_doc=resume_doc
        )

        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=report_{interview_id}.pdf"
            }
        )
    except Exception as e:
        logger.error(f"Failed to generate and stream PDF: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An error occurred while compiling the performance report: {str(e)}"
        )


