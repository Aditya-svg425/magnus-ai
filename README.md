# MAGNUS AI

An adaptive Science tutor built for students from **1st Standard to Graduation (B.Sc./B.Tech)**, covering Physics, Chemistry, Mathematics, Biology, Computer Science, and Astronomy & Earth.

## Features
- **Level-Adaptive Explanations:** Switches vocabulary, depth, and examples from Primary (Grades 1–5) all the way to Graduation.
- **6 Science Subjects:** Physics, Chemistry, Mathematics, Biology, Computer Science, and Astronomy & Earth.
- **Live LaTeX Math Rendering:** Clean equations, integrals, and chemical formulas powered by KaTeX and Markdown.
- **Multimodal & Multilingual:** Supports text, photo question uploads (up to 8 MB), browser voice input, and TTS read-aloud in English, हिंदी, and मराठी.
- **Persistent SQLite History & Student Profiles:** Separate solved history and stats per student profile.
- **Warm Terracotta Editorial React UI:** Modular Vite + React + Tailwind CSS frontend ready for Vercel deployment.

## Tech Stack
- **AI Backend:** Python, FastAPI, Google GenAI SDK (`gemini-3.5-flash-lite`)
- **Database:** SQLite (`database/magnus.db`)
- **Frontend:** React 19, Vite, Tailwind CSS v4, Marked, KaTeX

## Local Development
1. Install backend dependencies and configure `backend/.env`:

       pip install -r backend/requirements.txt
       # backend/.env -> GEMINI_API_KEY=your_api_key_here

2. Run the FastAPI server:

       uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000

3. Install frontend dependencies and start Vite dev server (proxies `/api/*` to `http://127.0.0.1:8000`):

       cd frontend
       npm install
       npm run dev

4. Open `http://localhost:5173` in your browser. (Running `npm run build` inside `frontend/` also lets FastAPI serve the built bundle directly at `http://localhost:8000`.)

## Deploying Backend & Frontend to Vercel

### 1. Deploy Backend (`backend/`) on Vercel
1. Create a PostgreSQL database (e.g. **Neon**, **Vercel Postgres**, or **Supabase**).
2. In Vercel, import the repository as a project and set **Root Directory** to `backend`.
3. Add Environment Variables:
   - `GEMINI_API_KEY` — your Google Gemini API key
   - `DATABASE_URL` — PostgreSQL connection string (`postgresql://...?sslmode=require`)
   - `ALLOWED_ORIGINS` — `*` (or your Vercel frontend URL once deployed)
   - `GEMINI_MODEL_ID` *(optional)* — defaults to `gemini-3.5-flash-lite`
4. Deploy (`backend/vercel.json` uses Vercel's native `fastapi` preset with `backend/main.py`).

### 2. Deploy Frontend (`frontend/`) on Vercel
1. Import the same repository as a second Vercel project and set **Root Directory** to `frontend`.
2. Add Environment Variable:
   - `VITE_API_BASE_URL` — your deployed backend URL (e.g. `https://magnus-backend.vercel.app`, no trailing slash)
3. Deploy (`npm run build` → `dist`).

## Project Structure
- `backend/main.py` — FastAPI server, Gemini integration, and SQLite API routes
- `frontend/src/api/magnusApi.js` — Typed API client configured via `VITE_API_BASE_URL`
- `frontend/src/constants/curriculum.js` — Subjects, grade levels, languages, starter prompts
- `frontend/src/utils/` — Markdown/KaTeX math rendering, syntax highlighting, date grouping, Web Speech helpers
- `frontend/src/components/` — Modular React components (`Sidebar`, `TopBar`, `WelcomeView`, `MessageThread`, `UserTurn`, `AssistantTurn`, `Composer`, `ProfileModal`, `Icons`)
- `frontend/vercel.json` — Vercel Vite build & SPA rewrite config
- `database/magnus.db` — Local SQLite database
