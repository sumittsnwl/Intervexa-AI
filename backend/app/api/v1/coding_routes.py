import logging
import random
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.services.ai_service import review_code, CodingReviewResult
from app.data.coding_problems import CODING_PROBLEMS, get_problem_by_id

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/coding", tags=["Coding Assessment"])


@router.get(
    "/problems/random",
    summary="Fetch a random coding problem",
    description="Returns one problem from the curated bank, optionally excluding the problem the candidate is currently on so 'Next Question' never repeats the same one twice in a row."
)
async def get_random_problem(exclude_id: Optional[str] = None) -> Dict[str, Any]:
    candidates = [p for p in CODING_PROBLEMS if p["id"] != exclude_id] or CODING_PROBLEMS
    return random.choice(candidates)


@router.get(
    "/problems",
    summary="List all coding problems in the bank",
    description="Returns every available problem's id/title/difficulty (without full description) -- used to let the candidate pick a specific problem."
)
async def list_problems() -> List[Dict[str, Any]]:
    return [{"id": p["id"], "title": p["title"], "difficulty": p["difficulty"]} for p in CODING_PROBLEMS]


class CodingReviewRequest(BaseModel):
    code_snippet: str = Field(..., description="The code snippet written by the candidate")
    language: str = Field(..., description="Programming language (e.g. Python, Java, C++, JavaScript)")
    problem_statement: str = Field(..., description="The coding question or problem details")
    problem_id: Optional[str] = Field(default=None, description="Id of the problem from the curated bank, if any")
    problem_title: Optional[str] = Field(default=None, description="Human-readable problem title, for display in Recent Activity")

@router.post(
    "/review",
    response_model=CodingReviewResult,
    status_code=status.HTTP_200_OK,
    summary="Assess candidate code snippet",
    description="Submits a candidate's code along with the target problem context to Gemini AI, returns space/time complexity details, bugs list, boundary edge-cases, and refactored code. The submission is also saved so it shows up in the candidate's real Recent Activity / dashboard."
)
async def review_candidate_code(
    payload: CodingReviewRequest,
    current_user: Any = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> CodingReviewResult:
    """
    Triggers code analysis using Gemini model configurations, then persists
    the submission (language, problem, resulting complexity) so it can be
    shown as real activity on the dashboard instead of being discarded.
    """
    try:
        result = await review_code(
            code_snippet=payload.code_snippet,
            language=payload.language,
            problem_statement=payload.problem_statement
        )

        try:
            await db["code_reviews"].insert_one({
                "firebase_uid": current_user.uid,
                "userId": current_user.id,
                "problem_id": payload.problem_id,
                "problem_title": payload.problem_title or "Coding Assessment",
                "language": payload.language,
                "timeComplexity": result.timeComplexity,
                "isFallback": result.isFallback,
                "created_at": datetime.now(timezone.utc),
            })
        except Exception as persist_err:
            # Never fail the actual review response just because logging the
            # activity record failed.
            logger.error(f"Failed to persist code review activity record: {persist_err}")

        return result
    except Exception as e:
        logger.error(f"Failed to evaluate candidate code: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An error occurred during code analysis: {str(e)}"
        )
