import logging
from datetime import datetime, timezone
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.core.database import get_db
from app.api.v1.auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get(
    "",
    status_code=status.HTTP_200_OK,
    summary="Get user-specific dashboard metrics",
    description="Calculates user-specific metrics dynamically: Average ATS score, average interview score, total completed interviews, real performance-over-time chart data, real trend deltas, and a real recent-activity feed. Nothing here is hardcoded -- an account with no history gets zeros and empty lists."
)
async def get_dashboard_metrics(
    current_user: Any = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
) -> Dict[str, Any]:
    """
    Retrieves dynamic dashboard analytics filtered strictly by the current user.
    """
    user_filter = {"$or": [{"userId": current_user.id}, {"firebase_uid": current_user.uid}]}

    # --- Resumes (for ATS average + trend + recent activity) ---
    resume_cursor = db["resumes"].find(user_filter).sort("uploaded_at", 1)
    resumes = await resume_cursor.to_list(length=200)

    ats_scores: List[Dict[str, Any]] = []
    for r in resumes:
        s_data = r.get("structured_data") or {}
        ats = s_data.get("atsScore")
        if ats is not None:
            ats_scores.append({
                "score": ats,
                "filename": r.get("file_name", "resume.pdf"),
                "uploaded_at": r.get("uploaded_at"),
            })

    avg_ats = round(sum(x["score"] for x in ats_scores) / len(ats_scores)) if ats_scores else 0
    ats_trend = None
    if len(ats_scores) >= 2:
        ats_trend = round(ats_scores[-1]["score"] - ats_scores[-2]["score"], 1)

    # --- Interviews (for average score, performance chart, trend, recent activity) ---
    interview_cursor = db["interviews"].find(
        {"$or": [{"userId": current_user.id}, {"firebase_uid": current_user.uid}], "status": "completed"}
    ).sort("updated_at", 1)
    interviews = await interview_cursor.to_list(length=200)

    interview_scores: List[Dict[str, Any]] = []
    for i in interviews:
        eval_data = i.get("evaluation") or {}
        score = eval_data.get("overall_score")
        if score is not None:
            interview_scores.append({
                "score": score,
                "title": i.get("title", "Interview Session"),
                "date": i.get("updated_at") or i.get("created_at"),
            })

    avg_interview = round(sum(x["score"] for x in interview_scores) / len(interview_scores), 1) if interview_scores else 0.0
    total_completed = len(interviews)

    interview_trend = None
    if len(interview_scores) >= 2:
        interview_trend = round(interview_scores[-1]["score"] - interview_scores[-2]["score"], 1)

    performance_progression = [
        {"name": f"Session {idx + 1}", "score": item["score"]}
        for idx, item in enumerate(interview_scores)
    ]

    # --- Code reviews (for recent activity) ---
    code_review_cursor = db["code_reviews"].find(user_filter).sort("created_at", -1)
    code_reviews = await code_review_cursor.to_list(length=20)

    # --- Merge everything into one real recent-activity feed ---
    activity_items: List[Dict[str, Any]] = []

    for r in resumes[-10:]:
        s_data = r.get("structured_data") or {}
        ats = s_data.get("atsScore")
        if ats is None or not r.get("uploaded_at"):
            continue
        activity_items.append({
            "type": "resume",
            "title": f"Parsed Resume: {r.get('file_name', 'resume.pdf')}",
            "subtitle": f"ATS Compatibility evaluated at {ats}%",
            "score": f"{ats}%",
            "date": r["uploaded_at"],
        })

    for i in interviews[-10:]:
        eval_data = i.get("evaluation") or {}
        score = eval_data.get("overall_score")
        ts = i.get("updated_at") or i.get("created_at")
        if score is None or not ts:
            continue
        activity_items.append({
            "type": "interview",
            "title": f"Completed: {i.get('title', 'Interview Session')}",
            "subtitle": f"{eval_data.get('answers_submitted', 0)} question(s) evaluated",
            "score": f"{score} / 10",
            "date": ts,
        })

    for c in code_reviews[:10]:
        ts = c.get("created_at")
        if not ts:
            continue
        activity_items.append({
            "type": "coding",
            "title": f"Code Assessment Review: {c.get('problem_title', 'Coding Assessment')}",
            "subtitle": f"{c.get('language', 'code').capitalize()} submission analyzed",
            "score": c.get("timeComplexity", "—"),
            "date": ts,
        })

    activity_items.sort(key=lambda x: x["date"], reverse=True)
    recent_activity = []
    for item in activity_items[:5]:
        item = dict(item)
        item["date"] = item["date"].isoformat() if isinstance(item["date"], datetime) else item["date"]
        recent_activity.append(item)

    return {
        "atsScore": avg_ats,
        "avgInterviewScore": avg_interview,
        "totalCompletedInterviews": total_completed,
        "atsScoreTrend": ats_trend,
        "interviewScoreTrend": interview_trend,
        "performanceProgression": performance_progression,
        "recentActivity": recent_activity,
    }
