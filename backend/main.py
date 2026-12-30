import base64
import os
import time
from datetime import datetime
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from google import genai
from google.genai import types
from pydantic import BaseModel

try:
    from backend.db import (
        db_execute,
        db_query_all,
        db_query_one,
        ensure_db,
        get_storage_mode,
    )
except ImportError:
    from db import (
        db_execute,
        db_query_all,
        db_query_one,
        ensure_db,
        get_storage_mode,
    )

# Paths
BACKEND_DIR = Path(__file__).resolve().parent
BASE_DIR = BACKEND_DIR.parent
FRONTEND_DIST_DIR = BASE_DIR / "frontend" / "dist"

# Load local .env if present (Vercel injects env vars directly into process env)
load_dotenv(BACKEND_DIR / ".env")
load_dotenv(BASE_DIR / ".env")

MODEL_ID = os.getenv("GEMINI_MODEL_ID", "gemini-3.5-flash-lite")
DEFAULT_FALLBACK_MODELS = "gemini-3.8-flash,gemini-2.5-flash-lite"
MAX_IMAGE_BYTES = int(os.getenv("MAX_IMAGE_BYTES", str(8 * 1024 * 1024)))


def get_model_candidates() -> list[str]:
    primary = (os.getenv("GEMINI_MODEL_ID") or MODEL_ID).strip()
    raw_fallbacks = os.getenv("GEMINI_FALLBACK_MODELS", DEFAULT_FALLBACK_MODELS)
    candidates = [primary] if primary else []
    for item in raw_fallbacks.split(","):
        model_name = item.strip()
        if model_name and model_name not in candidates:
            candidates.append(model_name)
    return candidates


def is_transient_ai_error(exc: Exception) -> bool:
    msg = str(exc).upper()
    return any(
        token in msg
        for token in (
            "503",
            "UNAVAILABLE",
            "429",
            "RESOURCE_EXHAUSTED",
            "HIGH DEMAND",
            "OVERLOADED",
            "DEADLINE_EXCEEDED",
        )
    )


def is_model_not_found_error(exc: Exception) -> bool:
    msg = str(exc).upper()
    return "404" in msg or "NOT_FOUND" in msg


def generate_with_fallback(
    client: genai.Client, contents: list, system_prompt: str
) -> str:
    """Try primary Gemini model with brief retry, then fall back on 503/429 spikes."""
    candidates = get_model_candidates()
    last_exc: Optional[Exception] = None

    for idx, model_name in enumerate(candidates):
        max_attempts = 2 if idx == 0 else 1
        for attempt in range(max_attempts):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        temperature=0.4,
                    ),
                )
                return response.text or "Sorry, I couldn't generate an answer for that."
            except Exception as exc:
                last_exc = exc
                if is_transient_ai_error(exc):
                    if attempt + 1 < max_attempts:
                        time.sleep(0.8)
                    continue
                if is_model_not_found_error(exc) and idx + 1 < len(candidates):
                    break
                raise HTTPException(status_code=500, detail=f"AI error: {exc}") from exc

    if last_exc and is_transient_ai_error(last_exc):
        raise HTTPException(
            status_code=503,
            detail="The AI service is temporarily experiencing high demand. Please retry in a few seconds.",
        ) from last_exc
    raise HTTPException(status_code=500, detail=f"AI error: {last_exc}")


def get_allowed_origins() -> list[str]:
    raw = (os.getenv("ALLOWED_ORIGINS") or "*").strip()
    if raw == "*":
        return ["*"]
    return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]


def get_genai_client() -> genai.Client:
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="GEMINI_API_KEY is not configured on the backend server.",
        )
    return genai.Client(api_key=api_key)


app = FastAPI(title="MAGNUS AI", version="2.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
)


class AskRequest(BaseModel):
    question: str = ""
    grade_level: str = "High School (Grades 9-10)"
    subject: str = "Physics"
    language: str = "English"
    user_id: int = 1
    image_base64: Optional[str] = None
    image_mime_type: Optional[str] = None


class ProfileRequest(BaseModel):
    id: Optional[int] = None
    name: str
    grade_level: str = "High School (Grades 9-10)"
    preferred_language: str = "English"


def build_profile_with_stats(user_row: dict) -> dict:
    user = dict(user_row)
    user_id = user["id"]

    total_row = db_query_one(
        "SELECT COUNT(*) AS cnt FROM conversations WHERE user_id = ?", (user_id,)
    )
    top_row = db_query_one(
        """
        SELECT subject, COUNT(*) AS cnt
        FROM conversations
        WHERE user_id = ?
        GROUP BY subject
        ORDER BY cnt DESC
        LIMIT 1
        """,
        (user_id,),
    )
    subjects_row = db_query_one(
        "SELECT COUNT(DISTINCT subject) AS cnt FROM conversations WHERE user_id = ?",
        (user_id,),
    )

    user["stats"] = {
        "questions_solved": total_row["cnt"] if total_row else 0,
        "top_subject": top_row["subject"] if top_row else "None yet",
        "subjects_explored": subjects_row["cnt"] if subjects_row else 0,
    }
    return user


@app.get("/api/health")
def health():
    db_ok = True
    db_error = None
    try:
        ensure_db()
    except Exception as exc:
        db_ok = False
        db_error = str(exc)

    payload = {
        "status": "ok" if db_ok else "degraded",
        "model": "MAGNUS AI",
        "engine": MODEL_ID,
        "storage": get_storage_mode(),
        "gemini_configured": bool((os.getenv("GEMINI_API_KEY") or "").strip()),
    }
    if db_error:
        payload["db_error"] = db_error
    return payload


@app.get("/api/profiles")
def list_profiles():
    return db_query_all(
        "SELECT id, name, grade_level, preferred_language, created_at FROM users ORDER BY id ASC"
    )


@app.get("/api/profile/{user_id}")
def get_profile(user_id: int):
    row = db_query_one(
        "SELECT id, name, grade_level, preferred_language, created_at FROM users WHERE id = ?",
        (user_id,),
    )
    if not row:
        raise HTTPException(status_code=404, detail="Profile not found.")
    return build_profile_with_stats(row)


@app.post("/api/profile")
def save_profile(req: ProfileRequest):
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Please enter a student name.")

    if req.id:
        existing = db_query_one("SELECT id FROM users WHERE id = ?", (req.id,))
        if not existing:
            raise HTTPException(status_code=404, detail="Profile not found.")
        db_execute(
            """
            UPDATE users
            SET name = ?, grade_level = ?, preferred_language = ?
            WHERE id = ?
            """,
            (name, req.grade_level, req.preferred_language, req.id),
        )
        user_id = req.id
    else:
        user_id = db_execute(
            """
            INSERT INTO users (name, grade_level, preferred_language, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (
                name,
                req.grade_level,
                req.preferred_language,
                datetime.now().strftime("%Y-%m-%d %H:%M"),
            ),
            returning_id=True,
        )

    row = db_query_one(
        "SELECT id, name, grade_level, preferred_language, created_at FROM users WHERE id = ?",
        (user_id,),
    )
    if not row:
        raise HTTPException(status_code=500, detail="Failed to load saved profile.")
    return build_profile_with_stats(row)


@app.post("/api/ask")
def ask_magnus(req: AskRequest):
    question = req.question.strip()
    has_image = bool(req.image_base64 and req.image_mime_type)
    if not question and not has_image:
        raise HTTPException(
            status_code=400,
            detail="Please type a question, use voice, or attach a photo.",
        )

    allowed_languages = {
        "English": "English",
        "Hindi": "Hindi (Devanagari script, हिंदी)",
        "Marathi": "Marathi (Devanagari script, मराठी)",
    }
    lang_label = allowed_languages.get(req.language, "English")

    system_prompt = (
        f"You are MAGNUS AI, a sharp, friendly science tutor built for students from "
        f"1st Standard to Graduation (B.Sc./B.Tech level).\n"
        f"Current student level: {req.grade_level}\n"
        f"Selected subject: {req.subject}\n"
        f"Response language: {lang_label}\n\n"
        "Guidelines:\n"
        f"- Write your entire explanation clearly and naturally in {lang_label}. "
        "Keep scientific symbols, SI units, and mathematical equations in standard LaTeX ($...$ for inline, $$...$$ for display).\n"
        "- If an image is attached, carefully read every number, diagram, circuit, chemical structure, or equation in it before solving.\n"
        "- Match your vocabulary, depth, and examples strictly to the student's level:\n"
        "  * Grades 1-5: playful, simple analogies, everyday examples, short sentences.\n"
        "  * Grades 6-10: clear concepts, definitions, step-by-step reasoning, exam tips.\n"
        "  * Grades 11-12: rigorous formulas, derivations, units, numerical examples.\n"
        "  * Graduation: advanced theory, mathematical rigor, proofs, real-world applications.\n"
        "- Use structured headings, bullet points, and bold key terms so answers are easy to scan.\n"
        "- If a question is outside science/STEM, politely steer the user back to science topics."
    )

    contents = []
    if has_image:
        try:
            image_bytes = base64.b64decode(req.image_base64)
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid image data.") from exc
        if len(image_bytes) > MAX_IMAGE_BYTES:
            raise HTTPException(
                status_code=400,
                detail=f"Image must be under {MAX_IMAGE_BYTES // (1024 * 1024)} MB.",
            )
        contents.append(
            types.Part.from_bytes(data=image_bytes, mime_type=req.image_mime_type)
        )

    prompt_text = (
        question
        if question
        else "Please read, solve, and explain everything shown in this image step by step."
    )
    contents.append(prompt_text)

    client = get_genai_client()
    answer = generate_with_fallback(client, contents, system_prompt)

    saved_question = question if question else "[Photo Question]"
    created_at = datetime.now().strftime("%Y-%m-%d %H:%M")

    row_id = db_execute(
        """
        INSERT INTO conversations (user_id, question, answer, grade_level, subject, language, has_image, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            req.user_id,
            saved_question,
            answer,
            req.grade_level,
            req.subject,
            req.language,
            1 if has_image else 0,
            created_at,
        ),
        returning_id=True,
    )

    return {
        "id": row_id,
        "user_id": req.user_id,
        "question": saved_question,
        "answer": answer,
        "grade_level": req.grade_level,
        "subject": req.subject,
        "language": req.language,
        "has_image": has_image,
        "created_at": created_at,
    }


@app.get("/api/history")
def get_history(user_id: int = 1, limit: int = 30):
    return db_query_all(
        "SELECT id, user_id, question, answer, grade_level, subject, language, has_image, created_at "
        "FROM conversations WHERE user_id = ? ORDER BY id DESC LIMIT ?",
        (user_id, limit),
    )


@app.delete("/api/history/{item_id}")
def delete_history_item(item_id: int):
    db_execute("DELETE FROM conversations WHERE id = ?", (item_id,))
    return {"deleted": item_id}


@app.delete("/api/history")
def clear_history(user_id: Optional[int] = None):
    if user_id is not None:
        db_execute("DELETE FROM conversations WHERE user_id = ?", (user_id,))
    else:
        db_execute("DELETE FROM conversations")
    return {"cleared": True}


# Serve built React frontend locally when available
if (FRONTEND_DIST_DIR / "assets").exists():
    app.mount(
        "/assets",
        StaticFiles(directory=FRONTEND_DIST_DIR / "assets"),
        name="assets",
    )


@app.get("/")
def serve_home():
    dist_index = FRONTEND_DIST_DIR / "index.html"
    if dist_index.exists():
        return FileResponse(dist_index)
    return {
        "service": "MAGNUS AI Backend",
        "docs": "/docs",
        "health": "/api/health",
    }
