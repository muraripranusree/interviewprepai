"""Study roadmap endpoints."""

from fastapi import APIRouter, HTTPException

from database import get_db, log_activity, utc_now_iso

router = APIRouter(prefix="/api/roadmap", tags=["Study Roadmap"])


@router.get("")
def get_roadmap():
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM roadmap_tasks ORDER BY week, id").fetchall()

    weeks_map: dict[int, dict] = {}
    total_tasks = 0
    completed_tasks = 0

    for r in rows:
        total_tasks += 1
        is_done = bool(r["is_completed"])
        if is_done:
            completed_tasks += 1
        week = r["week"]
        if week not in weeks_map:
            weeks_map[week] = {
                "week": week,
                "week_title": r["week_title"],
                "week_focus": r["week_focus"],
                "tasks": [],
                "completed_count": 0,
                "total_count": 0,
            }
        weeks_map[week]["tasks"].append(
            {
                "id": r["id"],
                "title": r["title"],
                "description": r["description"],
                "estimated_time": r["estimated_time"],
                "link_path": r["link_path"],
                "is_completed": is_done,
                "completed_at": r["completed_at"],
            }
        )
        weeks_map[week]["total_count"] += 1
        if is_done:
            weeks_map[week]["completed_count"] += 1

    weeks = []
    for w_num in sorted(weeks_map.keys()):
        w = weeks_map[w_num]
        w["progress_percent"] = (
            round((w["completed_count"] / w["total_count"]) * 100, 1) if w["total_count"] else 0.0
        )
        weeks.append(w)

    return {
        "total_tasks": total_tasks,
        "completed_tasks": completed_tasks,
        "progress_percent": round((completed_tasks / total_tasks) * 100, 1) if total_tasks else 0.0,
        "weeks": weeks,
    }


@router.patch("/tasks/{task_id}/toggle")
def toggle_roadmap_task(task_id: int):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM roadmap_tasks WHERE id = ?", (task_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Roadmap task not found.")
        new_val = 0 if row["is_completed"] else 1
        completed_at = utc_now_iso() if new_val else None
        conn.execute(
            "UPDATE roadmap_tasks SET is_completed = ?, completed_at = ? WHERE id = ?",
            (new_val, completed_at, task_id),
        )
        if new_val == 1:
            log_activity(conn, "roadmap_completed", f"Roadmap: {row['title']}", f"Week {row['week']}")
        updated = conn.execute("SELECT * FROM roadmap_tasks WHERE id = ?", (task_id,)).fetchone()
    return {
        "id": updated["id"],
        "is_completed": bool(updated["is_completed"]),
        "completed_at": updated["completed_at"],
    }
