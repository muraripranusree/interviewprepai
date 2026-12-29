"""HR interview preparation endpoints."""

import json

from fastapi import APIRouter, HTTPException

from database import get_db, log_activity, utc_now_iso
from evaluator import evaluate_answer
from schemas import HRAnswerUpdate

router = APIRouter(prefix="/api/hr", tags=["HR Preparation"])


def _serialize_hr(row) -> dict:
    keywords = json.loads(row["keywords_json"])
    tips = json.loads(row["tips_json"])
    user_answer = row["user_answer"] or ""
    feedback = None
    if user_answer.strip():
        feedback = evaluate_answer(
            question_text=row["question"],
            user_answer=user_answer,
            expected_keywords=keywords,
            question_type="hr",
        )
    return {
        "id": row["id"],
        "question": row["question"],
        "category": row["category"],
        "tips": tips,
        "sample_answer": row["sample_answer"],
        "keywords": keywords,
        "user_answer": user_answer,
        "last_score": row["last_score"],
        "updated_at": row["updated_at"],
        "feedback": feedback,
    }


@router.get("/questions")
def list_hr_questions():
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM hr_questions ORDER BY id").fetchall()
    return [_serialize_hr(r) for r in rows]


@router.put("/questions/{question_id}/answer")
def save_hr_answer(question_id: int, payload: HRAnswerUpdate):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM hr_questions WHERE id = ?", (question_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="HR question not found.")

        trimmed = payload.user_answer.strip()
        keywords = json.loads(row["keywords_json"])
        score = None
        if trimmed:
            result = evaluate_answer(
                question_text=row["question"],
                user_answer=trimmed,
                expected_keywords=keywords,
                question_type="hr",
            )
            score = result["score"]
            log_activity(conn, "hr_saved", f"Saved HR answer: {row['question']}", "HR Interview", score=score)

        now = utc_now_iso()
        conn.execute(
            "UPDATE hr_questions SET user_answer = ?, last_score = ?, updated_at = ? WHERE id = ?",
            (trimmed, score, now if trimmed else None, question_id),
        )
        updated = conn.execute("SELECT * FROM hr_questions WHERE id = ?", (question_id,)).fetchone()
    return _serialize_hr(updated)
