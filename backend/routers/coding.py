"""Coding practice endpoints (no unsafe backend code execution)."""

import json
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from database import get_db, log_activity, utc_now_iso
from schemas import CodingDraftUpdate

router = APIRouter(prefix="/api/coding", tags=["Coding Practice"])


def _serialize_problem(row) -> dict:
    return {
        "id": row["id"],
        "title": row["title"],
        "difficulty": row["difficulty"],
        "topic": row["topic"],
        "description": row["description"],
        "constraints": row["constraints"],
        "examples": json.loads(row["examples_json"]),
        "hints": json.loads(row["hints_json"]),
        "approach": row["approach"],
        "starter_code": row["starter_code"],
        "solution_code": row["solution_code"],
        "complexity": row["complexity"],
        "user_code": row["user_code"] if row["user_code"] else row["starter_code"],
        "is_completed": bool(row["is_completed"]),
        "completed_at": row["completed_at"],
    }


@router.get("/problems")
def list_problems(
    difficulty: Optional[str] = Query(default=None),
    topic: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
):
    clauses = []
    params = []
    if difficulty and difficulty != "All":
        clauses.append("difficulty = ?")
        params.append(difficulty)
    if topic and topic != "All":
        clauses.append("topic = ?")
        params.append(topic)
    if search and search.strip():
        q = f"%{search.strip()}%"
        clauses.append("(title LIKE ? OR description LIKE ? OR topic LIKE ?)")
        params.extend([q, q, q])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_db() as conn:
        rows = conn.execute(f"SELECT * FROM coding_problems {where_sql} ORDER BY id", params).fetchall()
    return [_serialize_problem(r) for r in rows]


@router.put("/problems/{problem_id}/draft")
def save_draft(problem_id: int, payload: CodingDraftUpdate):
    with get_db() as conn:
        row = conn.execute("SELECT id FROM coding_problems WHERE id = ?", (problem_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Coding problem not found.")
        conn.execute(
            "UPDATE coding_problems SET user_code = ? WHERE id = ?",
            (payload.user_code, problem_id),
        )
        updated = conn.execute("SELECT * FROM coding_problems WHERE id = ?", (problem_id,)).fetchone()
    return _serialize_problem(updated)


@router.patch("/problems/{problem_id}/complete")
def toggle_problem_complete(problem_id: int):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM coding_problems WHERE id = ?", (problem_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Coding problem not found.")
        new_val = 0 if row["is_completed"] else 1
        completed_at = utc_now_iso() if new_val else None
        conn.execute(
            "UPDATE coding_problems SET is_completed = ?, completed_at = ? WHERE id = ?",
            (new_val, completed_at, problem_id),
        )
        if new_val == 1:
            log_activity(conn, "coding_completed", f"Solved: {row['title']}", row["topic"])
        updated = conn.execute("SELECT * FROM coding_problems WHERE id = ?", (problem_id,)).fetchone()
    return _serialize_problem(updated)
