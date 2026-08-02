import logging
import re
import json
from typing import List
from pydantic import BaseModel, Field
import google.generativeai as genai
from app.core.config import settings

logger = logging.getLogger(__name__)

# Configure Google Generative AI SDK
if settings.GEMINI_API_KEY:
    genai.configure(api_key=settings.GEMINI_API_KEY)
else:
    logger.error(
        "=" * 78 + "\n"
        "GEMINI_API_KEY IS NOT SET. Every resume analysis, interview question set,\n"
        "answer evaluation, and code review will silently return the SAME static\n"
        "fallback data until this is fixed. Set GEMINI_API_KEY in your environment\n"
        "or .env file and restart the backend.\n" + "=" * 78
    )

# --- Available Models for Fallback Resolution Sequence ---
# NOTE (updated): gemini-2.0-flash and the gemini-1.5.x line have been fully
# retired by Google (404 on generateContent). gemini-2.5-flash's free tier
# is capped at 20 requests/day, which is easy to exhaust while testing.
# gemini-2.5-flash-lite has a separate, higher free-tier quota pool, so it's
# placed first as a cheaper/higher-headroom option, with 2.5-flash as a
# quality fallback and the newer 3.x line as a last resort.
# IMPORTANT: gemini-2.5-flash/-pro/-flash-lite are scheduled to shut down in
# October 2026 -- plan to migrate this list to the 3.x line before then.
AVAILABLE_MODELS = ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"]

# --- Pydantic Schemas for Structured JSON Outputs ---
class ResumeAnalysisResult(BaseModel):
    isFallback: bool = Field(
        default=False,
        description="True if this result is a static fallback (Gemini call failed/unconfigured) rather than a real AI analysis"
    )
    atsScore: int = Field(
        ..., 
        description="ATS compatibility and formatting score from 0 to 100"
    )
    grammarScore: int = Field(
        ..., 
        description="Grammar, spelling, and text structure score from 0 to 100"
    )
    missingKeywords: List[str] = Field(
        ..., 
        description="Critical keywords or technical terms missing from the resume based on industry standards"
    )
    weakSkills: List[str] = Field(
        ..., 
        description="Skills listed but lacking sufficient project context, depth, or credentials"
    )
    strongSkills: List[str] = Field(
        ..., 
        description="Standout technical or core skills with solid context or experience details"
    )
    actionableSuggestions: List[str] = Field(
        ..., 
        description="Actionable recommendations on how the candidate can improve layout, structure, or content"
    )

class InterviewQuestionSchema(BaseModel):
    category: str = Field(
        ..., 
        description="Question domain (e.g. System Design, Coding, Behavioral, Scenario)"
    )
    difficulty: str = Field(
        ..., 
        description="Difficulty level of the question (e.g. easy, medium, hard)"
    )
    questionText: str = Field(
        ..., 
        description="The actual interview question query text"
    )

class InterviewQuestionsList(BaseModel):
    isFallback: bool = Field(default=False, description="True if these are static fallback questions rather than AI-generated ones")
    questions: List[InterviewQuestionSchema] = Field(
        ..., 
        description="Strictly list of 10 structured interview questions generated based on candidates' skills"
    )

class AnswerEvaluationResult(BaseModel):
    isFallback: bool = Field(default=False, description="True if this is a static fallback evaluation rather than a real AI evaluation")
    confidenceScore: int = Field(
        ..., 
        description="Confidence level displayed by candidate from 0 to 10"
    )
    technicalAccuracy: int = Field(
        ..., 
        description="Technical accuracy and correctness of the answer from 0 to 10"
    )
    communicationScore: int = Field(
        ..., 
        description="Candidate's communication style, articulation, and vocabulary quality from 0 to 10"
    )
    strengths: List[str] = Field(
        ..., 
        description="Standout strengths, clear examples, or accurate terms highlighted by the candidate"
    )
    weaknesses: List[str] = Field(
        ..., 
        description="Inaccuracies, missing information, or incorrect concepts in the user's answer"
    )
    idealAnswer: str = Field(
        ..., 
        description="A model exemplar response showing how the question should be answered correctly given the context"
    )
    feedback: str = Field(
        ..., 
        description="Direct qualitative feedback summarizing user response performance and correctness"
    )

class CodingReviewResult(BaseModel):
    isFallback: bool = Field(default=False, description="True if this is a static fallback review rather than a real AI code review")
    timeComplexity: str = Field(
        ..., 
        description="Big-O time complexity notation (e.g. O(N)) with explanation of bottlenecks"
    )
    spaceComplexity: str = Field(
        ..., 
        description="Big-O space complexity notation (e.g. O(1)) with explanation of auxiliary memory"
    )
    bugs: List[str] = Field(
        ..., 
        description="List of detected syntax, logic, runtime errors or anti-patterns in the code"
    )
    edgeCases: List[str] = Field(
        ..., 
        description="Evaluation of scenarios where this code may fail (null bounds, duplicates, empty array, overflow)"
    )
    suggestions: List[str] = Field(
        ..., 
        description="Refactoring recommendations for performance, readability, naming conventions, or style"
    )
    optimizedCode: str = Field(
        ..., 
        description="Clean, debugged, and optimized version of the candidate's code"
    )


# --- Helper Utilities for Parsing & Model Fallback Sequence ---
def clean_json_response(raw_text: str) -> str:
    """Strips markdown code block fences (e.g. ```json ... ```) from a JSON string."""
    text = raw_text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```[a-zA-Z]*\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()

async def generate_content_with_fallback(prompt: str) -> str:
    """
    Tries to generate content using the available model sequence.
    Cycles models to handle version or deployment mismatches.
    """
    if not settings.GEMINI_API_KEY:
        raise ValueError("Missing GEMINI_API_KEY. Defaulting directly to mock models.")

    last_error = None
    for model_name in AVAILABLE_MODELS:
        try:
            logger.info(f"Attempting content generation using: {model_name}...")
            model = genai.GenerativeModel(model_name)
            response = model.generate_content(
                prompt,
                generation_config=genai.GenerationConfig(
                    response_mime_type="application/json"
                )
            )
            if response and response.text:
                logger.info(f"Successful generation using: {model_name}")
                return response.text
        except Exception as e:
            logger.warning(f"Generation failed for model '{model_name}': {e}")
            last_error = e

    raise last_error or RuntimeError("All Gemini models in fallback sequence failed to respond.")


# --- Primary AI Service Implementations ---
async def analyze_resume(resume_text: str) -> ResumeAnalysisResult:
    """
    Sends raw resume text to Gemini for ATS compatibility, grammar check, and skills analysis.
    """
    prompt = (
        "You are an expert resume parser and ATS evaluation engine.\n"
        "Analyze the following resume text to compute compatibility score, grammar health, "
        "identify missing skills/keywords, extract weak vs strong skills, and suggest improvements.\n\n"
        "Return ONLY a raw valid JSON object without any markdown syntax matching this structure:\n"
        "{\n"
        '  "atsScore": 85,\n'
        '  "grammarScore": 90,\n'
        '  "missingKeywords": ["Python", "Docker"],\n'
        '  "weakSkills": ["CSS"],\n'
        '  "strongSkills": ["React", "FastAPI"],\n'
        '  "actionableSuggestions": ["Add a certification block."]\n'
        "}\n\n"
        f"RESUME TEXT:\n{resume_text}"
    )

    try:
        response_text = await generate_content_with_fallback(prompt)
        cleaned_text = clean_json_response(response_text)
        json_data = json.loads(cleaned_text)
        return ResumeAnalysisResult.model_validate(json_data)
    except Exception as e:
        logger.error(f"Failed to analyze resume with Gemini AI (fallback triggered): [{type(e).__name__}] {e}")
        # Robust fallback mock profile -- flagged as such so it is never mistaken for a real result
        return ResumeAnalysisResult(
            isFallback=True,
            atsScore=82,
            grammarScore=88,
            missingKeywords=["Docker", "Redis", "CI/CD"],
            weakSkills=["Cloud Infrastructure"],
            strongSkills=["React", "FastAPI", "Python", "TypeScript"],
            actionableSuggestions=[
                "Quantify achievements under professional experience section.",
                "Incorporate more keyword matches relating to backend API architectures.",
                "Detail containerization workflows (e.g. Docker) to address missing stacks."
            ]
        )

async def generate_interview_questions(
    resume_text: str,
    company: str,
    interview_type: str,
    difficulty: str
) -> InterviewQuestionsList:
    """
    Generates customized interview questions using candidate's resume context,
    tailored to a specific company, interview role type, and difficulty target.
    """
    prompt = (
        "You are a professional technical recruiter and engineering manager.\n"
        f"Generate exactly 10 interview questions for a candidate with the resume text listed below "
        f"for a role at '{company}'.\n"
        f"Interview Type / Role: {interview_type}\n"
        f"Target Difficulty: {difficulty}\n\n"
        "Return ONLY a raw valid JSON object containing a questions array matching this schema structure:\n"
        "{\n"
        '  "questions": [\n'
        '    {"category": "Technical", "difficulty": "medium", "questionText": "Example question text?"}\n'
        "  ]\n"
        "}\n\n"
        f"RESUME TEXT:\n{resume_text}"
    )

    try:
        response_text = await generate_content_with_fallback(prompt)
        cleaned_text = clean_json_response(response_text)
        json_data = json.loads(cleaned_text)
        return InterviewQuestionsList.model_validate(json_data)
    except Exception as e:
        logger.error(f"Failed to generate questions with Gemini AI (fallback triggered): [{type(e).__name__}] {e}")
        # Robust fallback questions list -- flagged as such so it is never mistaken for a real result
        return InterviewQuestionsList(
            isFallback=True,
            questions=[
                InterviewQuestionSchema(
                    category="Technical",
                    difficulty=difficulty,
                    questionText=f"Can you explain your experience with the tech stack mentioned in your resume relative to {interview_type}?"
                ),
                InterviewQuestionSchema(
                    category="System Design",
                    difficulty=difficulty,
                    questionText="How would you design a scalable, rate-limited background worker pool for email deliveries?"
                ),
                InterviewQuestionSchema(
                    category="Behavioral",
                    difficulty=difficulty,
                    questionText=f"Tell me about a challenging technical hurdle you solved while working at your previous role."
                ),
                InterviewQuestionSchema(
                    category="Coding",
                    difficulty=difficulty,
                    questionText="Describe the differences in time and space complexity between merge sort and quick sort."
                ),
                InterviewQuestionSchema(
                    category="Technical",
                    difficulty=difficulty,
                    questionText="What is your process for conducting code reviews and ensuring code safety in production?"
                ),
                InterviewQuestionSchema(
                    category="Technical",
                    difficulty=difficulty,
                    questionText="Explain how CORS middleware protects resources and how you configure it in FastAPI."
                ),
                InterviewQuestionSchema(
                    category="Behavioral",
                    difficulty=difficulty,
                    questionText="Describe a scenario where you had a design disagreement with a peer. How did you resolve it?"
                ),
                InterviewQuestionSchema(
                    category="System Design",
                    difficulty=difficulty,
                    questionText="How do you handle database migration dependencies in a team container layout environment?"
                ),
                InterviewQuestionSchema(
                    category="Coding",
                    difficulty=difficulty,
                    questionText="How would you optimize recursive Fibonacci algorithms to achieve linear O(N) time complexity?"
                ),
                InterviewQuestionSchema(
                    category="Scenario",
                    difficulty=difficulty,
                    questionText=f"How would you address a sudden high-latency spike under load for a candidate role at {company}?"
                )
            ]
        )

async def evaluate_answer(
    question_text: str,
    user_answer: str,
    resume_text: str,
    interview_title: str
) -> AnswerEvaluationResult:
    """
    Evaluates a candidate's answer text relative to the question asked, their resume context,
    and standard interview expectations.
    """
    prompt = (
        "You are a professional technical interviewer and subject matter expert.\n"
        f"Evaluate the candidate's answer below for the question: '{question_text}'\n"
        f"Context: Part of an interview titled '{interview_title}'.\n"
        f"Candidate Resume (for background/context): \n{resume_text}\n\n"
        f"CANDIDATE ANSWER TO EVALUATE:\n{user_answer}\n\n"
        "Evaluate scores from 0 to 10. Return ONLY a raw valid JSON object matching this structure:\n"
        "{\n"
        '  "confidenceScore": 8,\n'
        '  "technicalAccuracy": 9,\n'
        '  "communicationScore": 8,\n'
        '  "strengths": ["Clear description of the core concepts."],\n'
        '  "weaknesses": ["Missed explaining database transaction boundaries."],\n'
        '  "idealAnswer": "Ideal exemplar answer detailing setup...",\n'
        '  "feedback": "Qualitative feedback text summary..."\n'
        "}"
    )

    try:
        response_text = await generate_content_with_fallback(prompt)
        cleaned_text = clean_json_response(response_text)
        json_data = json.loads(cleaned_text)
        return AnswerEvaluationResult.model_validate(json_data)
    except Exception as e:
        logger.error(f"Failed to evaluate answer with Gemini AI (fallback triggered): [{type(e).__name__}] {e}")
        # Robust fallback evaluation -- flagged as such so it is never mistaken for a real result
        return AnswerEvaluationResult(
            isFallback=True,
            confidenceScore=8,
            technicalAccuracy=8,
            communicationScore=8,
            strengths=[
                "Clear articulation of the fundamental components.",
                "Good technical terms coverage relating to the requested context."
            ],
            weaknesses=[
                "Missing details on edge-cases handling.",
                "Could expand more on testing or validation steps."
            ],
            idealAnswer="A model answer should define the terminology, describe workflow mechanics, and state runtime performance optimizations.",
            feedback="Strong, clear response covering the baseline concepts. Consider refining the quantitative parameters."
        )

async def review_code(
    code_snippet: str,
    language: str,
    problem_statement: str
) -> CodingReviewResult:
    """
    Analyzes code snippet for time/space complexity, bugs, edge cases, and provides
    a fully optimized solution matching the CodingReviewResult schema.
    """
    prompt = (
        "You are an expert software engineer and code reviewer.\n"
        f"Analyze the following code written in {language}.\n"
        f"Problem Statement:\n{problem_statement}\n\n"
        f"CODE SNIPPET TO REVIEW:\n{code_snippet}\n\n"
        "Perform a deep review. Return ONLY a raw valid JSON object matching this structure:\n"
        "{\n"
        '  "timeComplexity": "O(N log N)",\n'
        '  "spaceComplexity": "O(N)",\n'
        '  "bugs": ["Bugs descriptions..."],\n'
        '  "edgeCases": ["Boundary cases..."],\n'
        '  "suggestions": ["Refactoring suggestions..."],\n'
        '  "optimizedCode": "def optimized(): pass"\n'
        "}"
    )

    try:
        response_text = await generate_content_with_fallback(prompt)
        cleaned_text = clean_json_response(response_text)
        json_data = json.loads(cleaned_text)
        return CodingReviewResult.model_validate(json_data)
    except Exception as e:
        logger.error(f"Failed to review code with Gemini AI (fallback triggered): [{type(e).__name__}] {e}")
        # Robust fallback code review -- flagged as such so it is never mistaken for a real result
        return CodingReviewResult(
            isFallback=True,
            timeComplexity="O(N log N)",
            spaceComplexity="O(N)",
            bugs=[
                "Edge-cases check is missing: raises Index/Null Reference exception if the input list is empty."
            ],
            edgeCases=[
                "Empty array or null references entrance boundaries.",
                "Elements containing overlapping indexes."
            ],
            suggestions=[
                "Add an input validation check at the top: 'if not intervals: return []'.",
                "Ensure references are not mutated in-place if side-effects are a concern."
            ],
            optimizedCode=f"# Refactored optimized solution in {language}\n{code_snippet}"
        )
