"""Dashboard, user profile, and progress analytics endpoints."""

import json
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter

from database import get_db, utc_now_iso
from schemas import ProfileUpdate

router = APIRouter(prefix="/api", tags=["Dashboard & Analytics"])


@router.get("/profile")
def get_profile():
    with get_db() as conn:
        row = conn.execute("SELECT id, name, target_role, daily_goal, updated_at FROM user_profile WHERE id = 1").fetchone()
        if not row:
            now = utc_now_iso()
            conn.execute(
                "INSERT INTO user_profile (id, name, target_role, daily_goal, updated_at) VALUES (1, 'Student', 'Software Development Engineer', 5, ?)",
                (now,),
            )
            return {
                "id": 1,
                "name": "Student",
                "target_role": "Software Development Engineer",
                "daily_goal": 5,
                "updated_at": now,
            }
        return dict(row)


@router.put("/profile")
def update_profile(payload: ProfileUpdate):
    now = utc_now_iso()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO user_profile (id, name, target_role, daily_goal, updated_at)
            VALUES (1, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                target_role = excluded.target_role,
                daily_goal = excluded.daily_goal,
                updated_at = excluded.updated_at
            """,
            (payload.name.strip(), payload.target_role.strip(), payload.daily_goal, now),
        )
    return {
        "id": 1,
        "name": payload.name.strip(),
        "target_role": payload.target_role.strip(),
        "daily_goal": payload.daily_goal,
        "updated_at": now,
    }


@router.post("/profile/reset-progress")
def reset_progress():
    """Clear user progress tables while keeping all seeded questions and roadmap tasks."""
    with get_db() as conn:
        conn.execute("UPDATE technical_questions SET is_completed = 0, is_bookmarked = 0, completed_at = NULL")
        conn.execute("UPDATE hr_questions SET user_answer = '', last_score = NULL, updated_at = NULL")
        conn.execute("UPDATE coding_problems SET user_code = '', is_completed = 0, completed_at = NULL")
        conn.execute("UPDATE roadmap_tasks SET is_completed = 0, completed_at = NULL")
        conn.execute("DELETE FROM mock_test_attempts")
        conn.execute("DELETE FROM evaluation_history")
        conn.execute("DELETE FROM activity_log")
    return {"message": "All progress has been reset successfully."}


def _last_n_days(n: int = 7) -> list[str]:
    today = datetime.now(timezone.utc).date()
    return [(today - timedelta(days=offset)).isoformat() for offset in range(n - 1, -1, -1)]


def _short_day_label(iso_date: str) -> str:
    dt = datetime.strptime(iso_date, "%Y-%m-%d")
    return dt.strftime("%a")


@router.get("/dashboard")
def get_dashboard():
    with get_db() as conn:
        profile = conn.execute("SELECT name, target_role, daily_goal FROM user_profile WHERE id = 1").fetchone()

        tech_stats = conn.execute(
            "SELECT COUNT(*) AS total, SUM(is_completed) AS completed, SUM(is_bookmarked) AS bookmarked FROM technical_questions"
        ).fetchone()
        hr_stats = conn.execute(
            "SELECT COUNT(*) AS total, SUM(CASE WHEN TRIM(user_answer) != '' THEN 1 ELSE 0 END) AS answered FROM hr_questions"
        ).fetchone()
        coding_stats = conn.execute(
            "SELECT COUNT(*) AS total, SUM(is_completed) AS completed FROM coding_problems"
        ).fetchone()
        roadmap_stats = conn.execute(
            "SELECT COUNT(*) AS total, SUM(is_completed) AS completed FROM roadmap_tasks"
        ).fetchone()
        mock_stats = conn.execute(
            """
            SELECT
                COUNT(*) AS attempts,
                ROUND(AVG(score_percent), 1) AS avg_score,
                SUM(correct_answers) AS total_correct,
                SUM(total_questions) AS total_asked
            FROM mock_test_attempts
            """
        ).fetchone()
        eval_count = conn.execute("SELECT COUNT(*) AS total FROM evaluation_history").fetchone()["total"]

        tech_total = tech_stats["total"] or 0
        tech_done = tech_stats["completed"] or 0
        bookmarked = tech_stats["bookmarked"] or 0
        hr_total = hr_stats["total"] or 0
        hr_done = hr_stats["answered"] or 0
        coding_total = coding_stats["total"] or 0
        coding_done = coding_stats["completed"] or 0
        roadmap_total = roadmap_stats["total"] or 0
        roadmap_done = roadmap_stats["completed"] or 0
        mock_attempts = mock_stats["attempts"] or 0
        avg_score = float(mock_stats["avg_score"] or 0.0)
        total_asked = mock_stats["total_asked"] or 0
        total_correct = mock_stats["total_correct"] or 0
        accuracy = round((total_correct / total_asked) * 100, 1) if total_asked else 0.0

        total_items = tech_total + hr_total + coding_total + roadmap_total
        completed_items = tech_done + hr_done + coding_done + roadmap_done
        overall_progress = round((completed_items / total_items) * 100, 1) if total_items else 0.0

        # Total questions attempted combines completed tech Qs, answered HR Qs, coding solved, mock MCQs, and evaluations
        total_attempted = tech_done + hr_done + coding_done + total_asked

        # Topic-wise performance (technical completion + average mock score per topic)
        cat_rows = conn.execute(
            """
            SELECT category, COUNT(*) AS total, SUM(is_completed) AS completed
            FROM technical_questions
            GROUP BY category
            ORDER BY category
            """
        ).fetchall()
        topic_performance = []
        for row in cat_rows:
            total = row["total"] or 0
            completed = row["completed"] or 0
            pct = round((completed / total) * 100, 1) if total else 0.0
            topic_performance.append(
                {
                    "category": row["category"],
                    "short_name": (
                        row["category"]
                        .replace("Data Structures and Algorithms", "DSA")
                        .replace("Object-Oriented Programming", "OOP")
                        .replace("Operating Systems", "OS")
                        .replace("Computer Networks", "Networks")
                    ),
                    "completed": completed,
                    "total": total,
                    "completion_percent": pct,
                }
            )

        # Daily activity over last 7 days
        days = _last_n_days(7)
        activity_rows = conn.execute(
            """
            SELECT activity_date, COUNT(*) AS actions
            FROM activity_log
            WHERE activity_date >= ?
            GROUP BY activity_date
            """,
            (days[0],),
        ).fetchall()
        activity_map = {r["activity_date"]: r["actions"] for r in activity_rows}
        daily_progress = [
            {
                "date": d,
                "day": _short_day_label(d),
                "actions": activity_map.get(d, 0),
                "goal": profile["daily_goal"] if profile else 5,
            }
            for d in days
        ]

        # Recent activity
        recent_rows = conn.execute(
            """
            SELECT id, activity_type, title, category, score, activity_date, created_at
            FROM activity_log
            ORDER BY created_at DESC, id DESC
            LIMIT 8
            """
        ).fetchall()

        today_actions = activity_map.get(days[-1], 0)

        return {
            "profile": dict(profile) if profile else {"name": "Student", "target_role": "Software Development Engineer", "daily_goal": 5},
            "stats": {
                "total_questions_attempted": total_attempted,
                "tech_completed": tech_done,
                "tech_total": tech_total,
                "bookmarked_questions": bookmarked,
                "hr_answered": hr_done,
                "hr_total": hr_total,
                "coding_completed": coding_done,
                "coding_total": coding_total,
                "roadmap_completed": roadmap_done,
                "roadmap_total": roadmap_total,
                "mock_tests_completed": mock_attempts,
                "average_test_score": avg_score,
                "accuracy_percent": accuracy,
                "evaluations_run": eval_count,
                "overall_progress": overall_progress,
                "today_actions": today_actions,
            },
            "topic_performance": topic_performance,
            "daily_progress": daily_progress,
            "recent_activity": [dict(r) for r in recent_rows],
        }


@router.get("/analytics")
def get_analytics():
    with get_db() as conn:
        tech_rows = conn.execute(
            """
            SELECT category, COUNT(*) AS total, SUM(is_completed) AS completed
            FROM technical_questions
            GROUP BY category
            ORDER BY category
            """
        ).fetchall()

        diff_rows = conn.execute(
            """
            SELECT difficulty, COUNT(*) AS total, SUM(is_completed) AS completed
            FROM technical_questions
            GROUP BY difficulty
            """
        ).fetchall()
        diff_order = {"Easy": 0, "Medium": 1, "Hard": 2}
        difficulty_breakdown = sorted(
            [
                {
                    "difficulty": r["difficulty"],
                    "completed": r["completed"] or 0,
                    "total": r["total"] or 0,
                    "percent": round(((r["completed"] or 0) / r["total"]) * 100, 1) if r["total"] else 0.0,
                }
                for r in diff_rows
            ],
            key=lambda x: diff_order.get(x["difficulty"], 9),
        )

        # Mock test history trend
        test_rows = conn.execute(
            """
            SELECT id, category, difficulty, total_questions, correct_answers, wrong_answers,
                   score_percent, time_taken_seconds, answers_json, created_at
            FROM mock_test_attempts
            ORDER BY created_at ASC, id ASC
            """
        ).fetchall()

        test_scores_trend = []
        cat_accuracy: dict[str, dict[str, int]] = {}
        total_correct = 0
        total_wrong = 0
        total_unanswered = 0
        total_asked = 0

        for idx, row in enumerate(test_rows, start=1):
            total_correct += row["correct_answers"]
            total_wrong += row["wrong_answers"]
            total_asked += row["total_questions"]
            total_unanswered += max(0, row["total_questions"] - row["correct_answers"] - row["wrong_answers"])
            test_scores_trend.append(
                {
                    "attempt": f"Test #{idx}",
                    "category": row["category"],
                    "score": row["score_percent"],
                    "date": row["created_at"][:10],
                }
            )
            try:
                details = json.loads(row["answers_json"])
                for item in details:
                    cat = item.get("category", "General")
                    bucket = cat_accuracy.setdefault(cat, {"correct": 0, "total": 0})
                    bucket["total"] += 1
                    if item.get("is_correct"):
                        bucket["correct"] += 1
            except Exception:
                pass

        category_performance = []
        for row in tech_rows:
            cat = row["category"]
            t_done = row["completed"] or 0
            t_total = row["total"] or 0
            acc_bucket = cat_accuracy.get(cat, {"correct": 0, "total": 0})
            quiz_acc = round((acc_bucket["correct"] / acc_bucket["total"]) * 100, 1) if acc_bucket["total"] else 0.0
            category_performance.append(
                {
                    "category": cat,
                    "short_name": (
                        cat.replace("Data Structures and Algorithms", "DSA")
                        .replace("Object-Oriented Programming", "OOP")
                        .replace("Operating Systems", "OS")
                        .replace("Computer Networks", "Networks")
                    ),
                    "completed": t_done,
                    "total": t_total,
                    "completion_percent": round((t_done / t_total) * 100, 1) if t_total else 0.0,
                    "quiz_accuracy": quiz_acc,
                    "quiz_questions_answered": acc_bucket["total"],
                }
            )

        # Weekly activity (last 7 days stacked by activity type)
        days = _last_n_days(7)
        act_rows = conn.execute(
            """
            SELECT activity_date, activity_type, COUNT(*) AS count
            FROM activity_log
            WHERE activity_date >= ?
            GROUP BY activity_date, activity_type
            """,
            (days[0],),
        ).fetchall()
        day_buckets: dict[str, dict[str, int]] = {
            d: {"technical": 0, "mock_test": 0, "coding": 0, "hr": 0, "other": 0} for d in days
        }
        for r in act_rows:
            d = r["activity_date"]
            if d not in day_buckets:
                continue
            atype = r["activity_type"]
            if atype in ("technical_completed", "evaluation"):
                day_buckets[d]["technical"] += r["count"]
            elif atype == "mock_test":
                day_buckets[d]["mock_test"] += r["count"]
            elif atype == "coding_completed":
                day_buckets[d]["coding"] += r["count"]
            elif atype == "hr_saved":
                day_buckets[d]["hr"] += r["count"]
            else:
                day_buckets[d]["other"] += r["count"]

        weekly_activity = [
            {
                "date": d,
                "day": _short_day_label(d),
                **day_buckets[d],
                "total": sum(day_buckets[d].values()),
            }
            for d in days
        ]

        # Module progress summary
        hr_row = conn.execute("SELECT COUNT(*) AS total, SUM(CASE WHEN TRIM(user_answer) != '' THEN 1 ELSE 0 END) AS done FROM hr_questions").fetchone()
        code_row = conn.execute("SELECT COUNT(*) AS total, SUM(is_completed) AS done FROM coding_problems").fetchone()
        road_row = conn.execute("SELECT COUNT(*) AS total, SUM(is_completed) AS done FROM roadmap_tasks").fetchone()
        tech_total = sum(r["total"] for r in tech_rows)
        tech_done = sum((r["completed"] or 0) for r in tech_rows)

        modules = [
            {"module": "Technical Prep", "completed": tech_done, "total": tech_total},
            {"module": "Coding Practice", "completed": code_row["done"] or 0, "total": code_row["total"] or 0},
            {"module": "HR Prep", "completed": hr_row["done"] or 0, "total": hr_row["total"] or 0},
            {"module": "Study Roadmap", "completed": road_row["done"] or 0, "total": road_row["total"] or 0},
        ]
        for m in modules:
            m["percent"] = round((m["completed"] / m["total"]) * 100, 1) if m["total"] else 0.0

        overall_total = sum(m["total"] for m in modules)
        overall_done = sum(m["completed"] for m in modules)
        overall_progress = round((overall_done / overall_total) * 100, 1) if overall_total else 0.0
        accuracy_percent = round((total_correct / total_asked) * 100, 1) if total_asked else 0.0

        eval_avg_row = conn.execute("SELECT ROUND(AVG(score), 1) AS avg_eval, COUNT(*) AS cnt FROM evaluation_history").fetchone()

        return {
            "summary": {
                "overall_progress": overall_progress,
                "questions_completed": tech_done,
                "questions_total": tech_total,
                "coding_completed": code_row["done"] or 0,
                "mock_tests_taken": len(test_rows),
                "accuracy_percent": accuracy_percent,
                "total_correct": total_correct,
                "total_wrong": total_wrong,
                "total_unanswered": total_unanswered,
                "avg_evaluation_score": float(eval_avg_row["avg_eval"] or 0.0),
                "evaluations_count": eval_avg_row["cnt"] or 0,
            },
            "module_progress": modules,
            "category_performance": category_performance,
            "difficulty_breakdown": difficulty_breakdown,
            "test_scores_trend": test_scores_trend,
            "weekly_activity": weekly_activity,
        }
