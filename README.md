# Intervexa AI

An end-to-end AI-powered interview preparation and career-readiness platform for engineering, MCA, and management students. It parses resumes, generates company- and role-specific interview questions, evaluates spoken/typed answers in real time, reviews DSA code submissions, and tracks performance over time — with role-based access for candidates and placement-cell admins.

Built as a final-year major project combining a FastAPI backend, a React + TypeScript frontend, MongoDB Atlas, Firebase Authentication, and Google's Gemini API.

## Features

- **Resume Analyzer** — Upload a PDF/DOCX resume, get an ATS compatibility score, missing keywords, and actionable improvement suggestions (Gemini AI).
- **Adaptive Interview Question Generator** — Company-specific, role-based, JD-based, or project-viva question sets across DSA, DBMS, OOP, System Design, and HR categories.
- **Interactive Interview Arena** — Answer via text or voice (Web Speech API), with a live transcript and per-question timer.
- **Real-Time Answer Evaluation** — Scores technical accuracy, communication, and confidence per answer, with an ideal-answer comparison.
- **Coding Assessment Arena** — Monaco-powered code editor with a curated DSA problem bank, an AI code reviewer (complexity, bugs, edge cases, refactor suggestions), and real in-browser test execution for JavaScript submissions.
- **Analytics Dashboard** — Real performance-over-time charts, category-wise score breakdowns, and downloadable PDF interview reports — all computed from actual user data, never mocked.
- **Admin Panel** — Platform-wide analytics and user management for placement-cell staff.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React (TypeScript) + Vite, Tailwind CSS, Monaco Editor, Recharts |
| Backend | FastAPI (Python 3.11+), Motor (async MongoDB driver) |
| Database | MongoDB Atlas |
| Auth | Firebase Authentication (Email/Password + Google OAuth) |
| AI | Google Gemini API |
| Documents | PyMuPDF, python-docx, ReportLab (PDF report generation) |

## Project Structure

```
Intervexa-AI/
├── backend/
│   ├── app/
│   │   ├── api/v1/        # Route handlers (auth, resume, interview, coding, dashboard, admin)
│   │   ├── auth/           # Firebase token verification
│   │   ├── core/           # Config, database connection, security
│   │   ├── data/           # Curated coding problem bank
│   │   ├── models/         # Pydantic/MongoDB document models
│   │   └── services/       # Gemini AI integration, resume/PDF parsing
│   ├── main.py              # FastAPI app entrypoint
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── components/      # Shared layout, route guards, error boundary
    │   ├── context/          # Auth context/provider
    │   ├── pages/             # Dashboard, Resume, Interview, Coding, Analytics, Admin, Auth
    │   ├── routes/             # App route definitions
    │   └── services/            # Axios API client, Firebase client SDK
    └── .env.example
```

## Getting Started

### Prerequisites

- Python 3.11+
- Node.js 18+
- A [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (free tier is enough)
- A [Firebase](https://console.firebase.google.com) project with Email/Password and Google sign-in enabled
- A [Gemini API key](https://aistudio.google.com/apikey)

### Backend setup

```bash
cd backend
python -m venv venv
venv\Scripts\Activate.ps1          # Windows PowerShell
# source venv/bin/activate         # macOS/Linux

pip install -r requirements.txt
cp .env.example .env               # then fill in MongoDB, Firebase, and Gemini credentials
uvicorn main:app --reload --port 8000
```

API docs are available at `http://localhost:8000/docs` once running.

### Frontend setup

```bash
cd frontend
npm install
cp .env.example .env               # then fill in your Firebase web app config
npm run dev
```

Open `http://localhost:5173`.

## Environment Variables

See `backend/.env.example` and `frontend/.env.example` for the full list. Notably:

- `ALLOW_MOCK_AUTH` and `ALLOW_MOCK_DB` must stay `false` in any real deployment — they exist purely for offline local development and are off by default.
- `GEMINI_API_KEY` is required for every AI feature (resume analysis, question generation, answer evaluation, code review) to return real results instead of a clearly-flagged fallback.

## API Overview

All endpoints are versioned under `/api/v1`.

| Prefix | Purpose |
|---|---|
| `/auth` | Registration, current-user profile, role resolution |
| `/resume` | Resume upload, parsing, ATS analysis |
| `/interview` | Question generation, answer submission/evaluation, history, analytics, PDF reports |
| `/coding` | Coding problem bank, AI code review |
| `/dashboard` | Aggregated per-user performance metrics |
| `/admin` | Platform-wide analytics and user management (admin-only) |

## Security Notes

- Firebase service-account credentials are supplied via environment variables (`FIREBASE_CREDENTIALS_JSON` or `FIREBASE_CREDENTIALS_PATH`), never committed to the repo.
- Role-based access control is enforced server-side on every protected route.
- JavaScript code execution in the Coding Arena runs entirely client-side in a sandboxed Web Worker — no user-submitted code ever executes on the server.

## License

This project was built as an academic final-year project. All rights reserved by the author.
