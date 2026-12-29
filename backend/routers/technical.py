"""Technical interview questions endpoints."""

import json
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from database import get_db, log_activity, utc_now_iso

router = APIRouter(prefix="/api/technical", tags=["Technical Preparation"])


def _serialize_question(row) -> dict:
    return {
        "id": row["id"],
        "title": row["title"],
        "category": row["category"],
        "difficulty": row["difficulty"],
        "answer": row["answer"],
        "concepts": json.loads(row["concepts_json"]),
        "keywords": json.loads(row["keywords_json"]),
        "is_completed": bool(row["is_completed"]),
        "is_bookmarked": bool(row["is_bookmarked"]),
        "completed_at": row["completed_at"],
    }


@router.get("/categories")
def list_categories():
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT category, COUNT(*) AS total,
                   SUM(is_completed) AS completed,
                   SUM(is_bookmarked) AS bookmarked
            FROM technical_questions
            GROUP BY category
            ORDER BY category
            """
        ).fetchall()
    return [
        {
            "name": r["category"],
            "total": r["total"],
            "completed": r["completed"] or 0,
            "bookmarked": r["bookmarked"] or 0,
        }
        for r in rows
    ]


@router.get("/questions")
def list_questions(
    category: Optional[str] = Query(default=None),
    difficulty: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    bookmarked_only: bool = Query(default=False),
    completed_only: bool = Query(default=False),
):
    clauses = []
    params = []

    if category and category != "All":
        clauses.append("category = ?")
        params.append(category)
    if difficulty and difficulty != "All":
        clauses.append("difficulty = ?")
        params.append(difficulty)
    if bookmarked_only:
        clauses.append("is_bookmarked = 1")
    if completed_only:
        clauses.append("is_completed = 1")
    if search and search.strip():
        q = f"%{search.strip()}%"
        clauses.append("(title LIKE ? OR answer LIKE ? OR concepts_json LIKE ?)")
        params.extend([q, q, q])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    sql = f"SELECT * FROM technical_questions {where_sql} ORDER BY category, id"

    with get_db() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [_serialize_question(r) for r in rows]


@router.patch("/questions/{question_id}/complete")
def toggle_complete(question_id: int):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM technical_questions WHERE id = ?", (question_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Technical question not found.")
        new_val = 0 if row["is_completed"] else 1
        completed_at = utc_now_iso() if new_val else None
        conn.execute(
            "UPDATE technical_questions SET is_completed = ?, completed_at = ? WHERE id = ?",
            (new_val, completed_at, question_id),
        )
        if new_val == 1:
            log_activity(conn, "technical_completed", f"Completed: {row['title']}", row["category"])
        updated = conn.execute("SELECT * FROM technical_questions WHERE id = ?", (question_id,)).fetchone()
    return _serialize_question(updated)


@router.patch("/questions/{question_id}/bookmark")
def toggle_bookmark(question_id: int):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM technical_questions WHERE id = ?", (question_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Technical question not found.")
        new_val = 0 if row["is_bookmarked"] else 1
        conn.execute(
            "UPDATE technical_questions SET is_bookmarked = ? WHERE id = ?",
            (new_val, question_id),
        )
        updated = conn.execute("SELECT * FROM technical_questions WHERE id = ?", (question_id,)).fetchone()
    return _serialize_question(updated)
