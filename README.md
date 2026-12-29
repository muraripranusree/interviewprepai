# InterviewPrep AI

A full-stack placement and interview preparation platform for college students and freshers — built with **React + Vite + Recharts** on the frontend and **FastAPI + SQLite** on the backend.

> **Zero Paid APIs Required:** Every feature runs 100% locally with no API keys or external AI services. The Smart Answer Evaluator uses a transparent, deterministic **rule-based Python keyword and structure analyzer**.

---

## Features

1. **Dashboard** — Live KPIs (questions attempted, mock tests completed, average score, overall progress), daily preparation chart, topic-wise completion chart, module snapshot, and recent activity feed.
2. **Technical Interview Preparation** — **81 curated questions** (9 each across Python, Java, C and C++, Data Structures & Algorithms, DBMS, SQL, Operating Systems, Computer Networks, and Object-Oriented Programming) with search, category/difficulty filters, completion tracking, bookmarks, and important concepts.
3. **HR Interview Preparation** — **10 classic HR/behavioral questions** with answer tips, expandable sample answers, SQLite draft saving, and instant rule-based suggestions.
4. **Mock Tests** — **45 MCQs** across all 9 categories and 3 difficulties with configurable quiz length, countdown timer, question palette navigator, Next/Previous controls, auto-scoring, detailed answer review with explanations, and saved attempt history.
5. **Smart Answer Evaluator (Rule-Based)** — Scores technical, HR, or custom answers out of 100 using keyword/concept coverage (50 pts), question relevance (20 pts), answer length/depth (15 pts), and structure/clarity markers (15 pts). Clearly labeled as rule-based — never pretends to be generative AI.
6. **Coding Practice** — **12 beginner-friendly Python problems** with problem descriptions, constraints, sample I/O, hints/approach, textarea code editor (saved drafts in SQLite), solution reveal with time/space complexity, and completion toggles. *No unsafe backend code execution.*
7. **Progress Analytics** — Recharts visualizations for mock test score trend, weekly stacked activity, category completion vs quiz accuracy, answer accuracy pie chart, module progress, and difficulty breakdown.
8. **Study Roadmap** — **6-week placement plan** (30 actionable tasks) from Programming Fundamentals through Mock Interviews & HR Prep, persisted in SQLite with deep links directly into each app module.

**Profile & Reset:** Click the student profile pill at the bottom of the sidebar (or top-right button) to update your display name, target role, and daily goal, or reset all starter progress to start fresh.

---

## Project Structure

```text
interviewprepAI/
├── backend/
│   ├── main.py              # FastAPI entry point, CORS, health check, startup seeding
│   ├── database.py          # SQLite connection, schema init, activity logging
│   ├── seed_data.py         # Idempotent seeding + starter demo progress
│   ├── data_technical.py    # 81 technical Q&As (9 per category)
│   ├── data_content.py      # 10 HR Qs, 45 MCQs, 12 coding problems, 30 roadmap tasks
│   ├── evaluator.py         # Transparent rule-based answer evaluator
│   ├── schemas.py           # Pydantic request validation models
│   ├── routers/             # Clean modular REST API route handlers
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/client.js    # Centralized fetch client using VITE_API_URL
│   │   ├── components/      # Sidebar, ProfileModal, shared UI primitives
│   │   ├── pages/           # All 8 application pages
│   │   ├── styles/global.css
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── netlify.toml         # SPA routing redirect rule for Netlify
│   ├── vite.config.js
│   ├── package.json
│   └── .env.example
├── .env.example
├── .gitignore
├── package.json
├── requirements.txt
└── README.md
```

---

## Run Locally

### 1. Start the Backend (FastAPI + SQLite)

Using standard Python:
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Or using [`uv`](https://docs.astral.sh/uv/) (if installed):
```bash
cd backend
uv venv
uv pip install -r requirements.txt
.\.venv\Scripts\uvicorn main:app --reload --port 8000
```

- API base URL: `http://localhost:8000`
- Interactive Swagger docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`

The SQLite database (`backend/interviewprep.db`) is created and seeded automatically on first startup.

### 2. Start the Frontend (React + Vite)

Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```

- App URL: `http://localhost:5173`
- By default, `frontend/src/api/client.js` calls `http://localhost:8000`. To customize, copy `frontend/.env.example` to `frontend/.env` and update `VITE_API_URL`.

---

## Deploy to Render (Backend) & Netlify (Frontend)

### Deploy Backend on Render
1. Push this repository to GitHub.
2. In Render, click **New + → Web Service** and connect your repo.
3. Configure the service:
   - **Root Directory:** `backend`
   - **Runtime:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/health`
4. Add Environment Variables:
   - `ALLOWED_ORIGINS` = `https://your-site.netlify.app` *(exact Netlify URL, no trailing slash)*
   - *(Optional with persistent disk)* `DATABASE_PATH` = `/var/data/interviewprep.db`
5. Deploy and copy your live Render backend URL (e.g., `https://interviewprep-ai-api.onrender.com`).

> **Important Note on SQLite Persistence:** Render's free web service filesystem is ephemeral — data stored in a local SQLite file resets whenever the service restarts or redeploys. For persistent production user data on Render, attach a **Render Persistent Disk** (and set `DATABASE_PATH` to a path inside the mount, e.g., `/var/data/interviewprep.db`) or migrate `database.py` to **PostgreSQL** (such as Render Postgres, Neon, or Supabase).

### Deploy Frontend on Netlify
1. In Netlify, click **Add new site → Import an existing project** and select your GitHub repo.
2. Configure build settings (also included in `frontend/netlify.toml`):
   - **Base directory:** `frontend`
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
3. Add Environment Variable:
   - `VITE_API_URL` = `https://interviewprep-ai-api.onrender.com` *(no trailing slash)*
4. Deploy. `frontend/netlify.toml` ensures React Router routes (`/technical`, `/mock-tests`, etc.) resolve correctly on page refresh.
5. Go back to Render and confirm `ALLOWED_ORIGINS` matches your live Netlify URL.

---

## Key REST API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Render health check & DB status |
| `GET` | `/api/dashboard` | Summary KPIs, topic stats, 7-day progress, recent activity |
| `GET` | `/api/analytics` | Detailed Recharts datasets & accuracy breakdown |
| `GET` / `PUT` | `/api/profile` | Fetch or update student profile |
| `POST` | `/api/profile/reset-progress` | Clear user progress while keeping seeded content |
| `GET` | `/api/technical/categories` | Category list with completion & bookmark counts |
| `GET` | `/api/technical/questions` | Filterable/searchable technical questions |
| `PATCH` | `/api/technical/questions/{id}/complete` | Toggle question completion |
| `PATCH` | `/api/technical/questions/{id}/bookmark` | Toggle bookmark |
| `GET` | `/api/hr/questions` | HR questions with saved answers & feedback |
| `PUT` | `/api/hr/questions/{id}/answer` | Save HR answer & run rule-based analysis |
| `GET` | `/api/mock-tests/meta` | MCQ counts by category and difficulty |
| `GET` | `/api/mock-tests/start` | Generate randomized MCQ session |
| `POST` | `/api/mock-tests/submit` | Grade test, save attempt, return full review |
| `GET` | `/api/mock-tests/history` | List past mock test attempts |
| `GET` | `/api/evaluator/questions` | Questions available for answer evaluation |
| `POST` | `/api/evaluator/evaluate` | Score & critique answer (rule-based) |
| `GET` | `/api/coding/problems` | Python coding problems & saved drafts |
| `PUT` | `/api/coding/problems/{id}/draft` | Save code draft |
| `PATCH` | `/api/coding/problems/{id}/complete` | Toggle coding problem completion |
| `GET` | `/api/roadmap` | 6-week roadmap tasks & completion progress |
| `PATCH` | `/api/roadmap/tasks/{id}/toggle` | Toggle roadmap task completion |
