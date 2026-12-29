"""Mock test generation, submission, scoring, and history endpoints."""

import json
import random
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from database import get_db, log_activity, utc_now_iso
from schemas import MockTestSubmit

router = APIRouter(prefix="/api/mock-tests", tags=["Mock Tests"])


@router.get("/meta")
def get_mock_test_meta():
    with get_db() as conn:
        total = conn.execute("SELECT COUNT(*) AS c FROM mcq_questions").fetchone()["c"]
        cat_rows = conn.execute(
            "SELECT category, COUNT(*) AS count FROM mcq_questions GROUP BY category ORDER BY category"
        ).fetchall()
        diff_rows = conn.execute(
            "SELECT difficulty, COUNT(*) AS count FROM mcq_questions GROUP BY difficulty"
        ).fetchall()
    return {
        "total_mcqs": total,
        "categories": [dict(r) for r in cat_rows],
        "difficulties": [dict(r) for r in diff_rows],
    }


@router.get("/start")
def start_mock_test(
    category: Optional[str] = Query(default="All"),
    difficulty: Optional[str] = Query(default="All"),
    count: int = Query(default=10, ge=1, le=45),
):
    clauses = []
    params = []
    if category and category != "All":
        clauses.append("category = ?")
        params.append(category)
    if difficulty and difficulty != "All":
        clauses.append("difficulty = ?")
        params.append(difficulty)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_db() as conn:
        rows = conn.execute(f"SELECT * FROM mcq_questions {where_sql}", params).fetchall()

    if not rows:
        raise HTTPException(status_code=404, detail="No MCQs match the selected category and difficulty.")

    selected = list(rows)
    random.shuffle(selected)
    selected = selected[:count]

    questions = [
        {
            "id": r["id"],
            "question": r["question"],
            "category": r["category"],
            "difficulty": r["difficulty"],
            "options": json.loads(r["options_json"]),
        }
        for r in selected
    ]
    return {
        "category": category or "All",
        "difficulty": difficulty or "All",
        "total_questions": len(questions),
        "duration_seconds": len(questions) * 60,
        "questions": questions,
    }


@router.post("/submit")
def submit_mock_test(payload: MockTestSubmit):
    ids = [a.question_id for a in payload.answers]
    placeholders = ",".join("?" for _ in ids)

    with get_db() as conn:
        rows = conn.execute(
            f"SELECT * FROM mcq_questions WHERE id IN ({placeholders})", ids
        ).fetchall()
        question_map = {r["id"]: r for r in rows}

        if not question_map:
            raise HTTPException(status_code=400, detail="No valid MCQ IDs were submitted.")

        review = []
        correct = 0
        wrong = 0
        unanswered = 0

        for item in payload.answers:
            q = question_map.get(item.question_id)
            if not q:
                continue
            options = json.loads(q["options_json"])
            is_correct = item.selected_index == q["correct_index"]
            if item.selected_index is None:
                unanswered += 1
            elif is_correct:
                correct += 1
            else:
                wrong += 1

            review.append(
                {
                    "question_id": q["id"],
                    "question": q["question"],
                    "category": q["category"],
                    "difficulty": q["difficulty"],
                    "options": options,
                    "selected_index": item.selected_index,
                    "correct_index": q["correct_index"],
                    "is_correct": is_correct,
                    "explanation": q["explanation"],
                }
            )

        total = len(review)
        score_percent = round((correct / total) * 100, 1) if total else 0.0
        now = utc_now_iso()

        cursor = conn.execute(
            """
            INSERT INTO mock_test_attempts (
                category, difficulty, total_questions, correct_answers, wrong_answers,
                unanswered, score_percent, time_taken_seconds, answers_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.category,
                payload.difficulty,
                total,
                correct,
                wrong,
                unanswered,
                score_percent,
                payload.time_taken_seconds,
                json.dumps(review),
                now,
            ),
        )
        attempt_id = cursor.lastrowid
        log_activity(
            conn,
            "mock_test",
            f"Mock Test: {payload.category} ({payload.difficulty})",
            payload.category,
            score=score_percent,
        )

    return {
        "id": attempt_id,
        "category": payload.category,
        "difficulty": payload.difficulty,
        "total_questions": total,
        "correct_answers": correct,
        "wrong_answers": wrong,
        "unanswered": unanswered,
        "score_percent": score_percent,
        "time_taken_seconds": payload.time_taken_seconds,
        "created_at": now,
        "review": review,
    }


@router.get("/history")
def get_mock_test_history():
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT id, category, difficulty, total_questions, correct_answers, wrong_answers,
                   unanswered, score_percent, time_taken_seconds, created_at
            FROM mock_test_attempts
            ORDER BY created_at DESC, id DESC
            LIMIT 25
            """
        ).fetchall()
    return [dict(r) for r in rows]


@router.get("/history/{attempt_id}")
def get_mock_test_detail(attempt_id: int):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM mock_test_attempts WHERE id = ?", (attempt_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Mock test attempt not found.")
    return {
        "id": row["id"],
        "category": row["category"],
        "difficulty": row["difficulty"],
        "total_questions": row["total_questions"],
        "correct_answers": row["correct_answers"],
        "wrong_answers": row["wrong_answers"],
        "unanswered": row["unanswered"],
        "score_percent": row["score_percent"],
        "time_taken_seconds": row["time_taken_seconds"],
        "created_at": row["created_at"],
        "review": json.loads(row["answers_json"]),
    }
