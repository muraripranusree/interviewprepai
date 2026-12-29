"""Rule-based Smart Answer Evaluator endpoints."""

import json

from fastapi import APIRouter, HTTPException

from database import get_db, log_activity, utc_now_iso
from evaluator import evaluate_answer
from schemas import EvaluateRequest

router = APIRouter(prefix="/api/evaluator", tags=["Smart Answer Evaluator"])


@router.get("/questions")
def get_evaluator_questions():
    with get_db() as conn:
        tech = conn.execute(
            "SELECT id, title, category, difficulty, concepts_json, keywords_json FROM technical_questions ORDER BY category, id"
        ).fetchall()
        hr = conn.execute(
            "SELECT id, question, category, keywords_json FROM hr_questions ORDER BY id"
        ).fetchall()

    return {
        "technical": [
            {
                "id": r["id"],
                "title": r["title"],
                "category": r["category"],
                "difficulty": r["difficulty"],
                "concepts": json.loads(r["concepts_json"]),
                "keywords": json.loads(r["keywords_json"]),
            }
            for r in tech
        ],
        "hr": [
            {
                "id": r["id"],
                "title": r["question"],
                "category": r["category"],
                "difficulty": "HR",
                "concepts": [],
                "keywords": json.loads(r["keywords_json"]),
            }
            for r in hr
        ],
    }


@router.post("/evaluate")
def run_evaluation(payload: EvaluateRequest):
    if not payload.user_answer.strip():
        raise HTTPException(status_code=400, detail="Please enter an answer before evaluating.")

    with get_db() as conn:
        if payload.question_type == "technical":
            if not payload.question_id:
                raise HTTPException(status_code=400, detail="Select a technical question to evaluate.")
            row = conn.execute(
                "SELECT * FROM technical_questions WHERE id = ?", (payload.question_id,)
            ).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Technical question not found.")
            question_title = row["title"]
            category = row["category"]
            expected_keywords = json.loads(row["keywords_json"])
            expected_concepts = json.loads(row["concepts_json"])
        elif payload.question_type == "hr":
            if not payload.question_id:
                raise HTTPException(status_code=400, detail="Select an HR question to evaluate.")
            row = conn.execute("SELECT * FROM hr_questions WHERE id = ?", (payload.question_id,)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="HR question not found.")
            question_title = row["question"]
            category = "HR Interview"
            expected_keywords = json.loads(row["keywords_json"])
            expected_concepts = []
        else:
            if not payload.custom_question or not payload.custom_question.strip():
                raise HTTPException(status_code=400, detail="Please enter a custom question.")
            question_title = payload.custom_question.strip()
            category = "Custom"
            expected_keywords = [
                k.strip() for k in (payload.custom_keywords or "").split(",") if k.strip()
            ]
            expected_concepts = []

        result = evaluate_answer(
            question_text=question_title,
            user_answer=payload.user_answer,
            expected_keywords=expected_keywords,
            expected_concepts=expected_concepts,
            question_type=payload.question_type,
        )

        now = utc_now_iso()
        cursor = conn.execute(
            """
            INSERT INTO evaluation_history (
                question_type, question_id, question_title, user_answer,
                score, rating, covered_json, missing_json, suggestions_json,
                breakdown_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.question_type,
                payload.question_id,
                question_title,
                payload.user_answer.strip(),
                result["score"],
                result["rating"],
                json.dumps(result["concepts_covered"]),
                json.dumps(result["missing_concepts"]),
                json.dumps(result["suggestions"]),
                json.dumps(result["breakdown"]),
                now,
            ),
        )
        log_activity(
            conn,
            "evaluation",
            f"Evaluated: {question_title[:60]}",
            category,
            score=result["score"],
        )

    return {
        "id": cursor.lastrowid,
        "question_type": payload.question_type,
        "question_id": payload.question_id,
        "question_title": question_title,
        "created_at": now,
        **result,
    }


@router.get("/history")
def get_evaluation_history():
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM evaluation_history ORDER BY created_at DESC, id DESC LIMIT 15"
        ).fetchall()
    return [
        {
            "id": r["id"],
            "question_type": r["question_type"],
            "question_id": r["question_id"],
            "question_title": r["question_title"],
            "user_answer": r["user_answer"],
            "score": r["score"],
            "rating": r["rating"],
            "concepts_covered": json.loads(r["covered_json"]),
            "missing_concepts": json.loads(r["missing_json"]),
            "suggestions": json.loads(r["suggestions_json"]),
            "breakdown": json.loads(r["breakdown_json"]),
            "created_at": r["created_at"],
        }
        for r in rows
    ]
