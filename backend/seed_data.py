"""Idempotent SQLite database seeding with realistic placement prep content."""

import json
from datetime import datetime, timedelta, timezone

from data_content import CODING_PROBLEMS, HR_QUESTIONS, MCQ_QUESTIONS, ROADMAP_TASKS
from data_technical import TECHNICAL_QUESTIONS
from database import get_db, utc_now_iso


def _days_ago_str(days_ago: int) -> str:
    return (datetime.now(timezone.utc).date() - timedelta(days=days_ago)).isoformat()


def _days_ago_iso(days_ago: int, hour: int = 10) -> str:
    dt = datetime.now(timezone.utc).replace(hour=hour, minute=15, second=0, microsecond=0) - timedelta(days=days_ago)
    return dt.isoformat()


def seed_database() -> None:
    """Populate initial questions, MCQs, coding problems, roadmap, and starter progress once."""
    with get_db() as conn:
        # 1. Default profile
        if conn.execute("SELECT COUNT(*) AS c FROM user_profile").fetchone()["c"] == 0:
            conn.execute(
                """
                INSERT INTO user_profile (id, name, target_role, daily_goal, updated_at)
                VALUES (1, 'Aarav Sharma', 'Software Development Engineer', 5, ?)
                """,
                (utc_now_iso(),),
            )

        # 2. Technical questions (81 total)
        if conn.execute("SELECT COUNT(*) AS c FROM technical_questions").fetchone()["c"] == 0:
            conn.executemany(
                """
                INSERT INTO technical_questions (title, category, difficulty, answer, concepts_json, keywords_json)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        q["title"],
                        q["category"],
                        q["difficulty"],
                        q["answer"],
                        json.dumps(q["concepts"]),
                        json.dumps(q["keywords"]),
                    )
                    for q in TECHNICAL_QUESTIONS
                ],
            )
            # Mark realistic starter progress (first 1–2 per major category) so dashboard charts aren't blank
            starter_completed = [
                "What is the difference between a list, tuple, and set in Python?",
                "Explain Python decorators and give a practical use case.",
                "What is the difference between JDK, JRE, and JVM?",
                "What is the difference between pointers and references in C++?",
                "Compare arrays and linked lists in terms of time complexity and memory.",
                "Explain the difference between a stack and a queue with real-world examples.",
                "Explain the ACID properties of a database transaction.",
                "Explain the different types of SQL JOINs.",
                "What is the difference between `WHERE` and `HAVING` in SQL?",
                "What is the difference between a process and a thread?",
                "Explain the 7 layers of the OSI model and compare with TCP/IP.",
                "Explain the four pillars of Object-Oriented Programming.",
            ]
            for title in starter_completed:
                conn.execute(
                    "UPDATE technical_questions SET is_completed = 1, completed_at = ? WHERE title = ?",
                    (_days_ago_iso(2), title),
                )
            starter_bookmarks = [
                "What is the Global Interpreter Lock (GIL) in CPython?",
                "How does `HashMap` work internally in Java?",
                "Explain Dynamic Programming: memoization vs tabulation.",
                "Explain concurrency anomalies and SQL transaction isolation levels.",
            ]
            for title in starter_bookmarks:
                conn.execute("UPDATE technical_questions SET is_bookmarked = 1 WHERE title = ?", (title,))

        # 3. HR questions (10 total)
        if conn.execute("SELECT COUNT(*) AS c FROM hr_questions").fetchone()["c"] == 0:
            conn.executemany(
                """
                INSERT INTO hr_questions (question, category, tips_json, sample_answer, keywords_json)
                VALUES (?, ?, ?, ?, ?)
                """,
                [
                    (
                        q["question"],
                        q["category"],
                        json.dumps(q["tips"]),
                        q["sample_answer"],
                        json.dumps(q["keywords"]),
                    )
                    for q in HR_QUESTIONS
                ],
            )
            # Pre-save 1 concise starter answer so HR page demonstrates live rule-based feedback
            conn.execute(
                """
                UPDATE hr_questions
                SET user_answer = ?, last_score = 72, updated_at = ?
                WHERE question = 'Tell me about yourself.'
                """,
                (
                    "I am a final-year Computer Science student with skills in Python, React, and SQL. "
                    "Recently, I built a full-stack placement prep web app that helped classmates track daily practice "
                    "and improved our team's project delivery speed. I am excited to apply what I learned in a "
                    "software engineer role where I can grow and contribute to real products.",
                    _days_ago_iso(1),
                ),
            )

        # 4. MCQs (45 total)
        if conn.execute("SELECT COUNT(*) AS c FROM mcq_questions").fetchone()["c"] == 0:
            conn.executemany(
                """
                INSERT INTO mcq_questions (question, category, difficulty, options_json, correct_index, explanation)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        m["question"],
                        m["category"],
                        m["difficulty"],
                        json.dumps(m["options"]),
                        m["correct_index"],
                        m["explanation"],
                    )
                    for m in MCQ_QUESTIONS
                ],
            )

        # 5. Coding problems (12 total)
        if conn.execute("SELECT COUNT(*) AS c FROM coding_problems").fetchone()["c"] == 0:
            conn.executemany(
                """
                INSERT INTO coding_problems (
                    title, difficulty, topic, description, constraints,
                    examples_json, hints_json, approach, starter_code, solution_code, complexity
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        p["title"],
                        p["difficulty"],
                        p["topic"],
                        p["description"],
                        p["constraints"],
                        json.dumps(p["examples"]),
                        json.dumps(p["hints"]),
                        p["approach"],
                        p["starter_code"],
                        p["solution_code"],
                        p["complexity"],
                    )
                    for p in CODING_PROBLEMS
                ],
            )
            for solved in ("Two Sum", "FizzBuzz", "Contains Duplicate"):
                conn.execute(
                    "UPDATE coding_problems SET is_completed = 1, completed_at = ? WHERE title = ?",
                    (_days_ago_iso(3), solved),
                )

        # 6. Roadmap tasks (30 total)
        if conn.execute("SELECT COUNT(*) AS c FROM roadmap_tasks").fetchone()["c"] == 0:
            conn.executemany(
                """
                INSERT INTO roadmap_tasks (week, week_title, week_focus, title, description, estimated_time, link_path)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                ROADMAP_TASKS,
            )
            conn.execute(
                "UPDATE roadmap_tasks SET is_completed = 1, completed_at = ? WHERE week = 1 AND id IN (SELECT id FROM roadmap_tasks WHERE week = 1 ORDER BY id LIMIT 4)",
                (_days_ago_iso(4),),
            )

        # 7. Seed two starter mock test attempts + realistic 7-day activity log once
        if conn.execute("SELECT COUNT(*) AS c FROM mock_test_attempts").fetchone()["c"] == 0:
            sample_mcqs = conn.execute("SELECT * FROM mcq_questions ORDER BY id LIMIT 10").fetchall()
            if len(sample_mcqs) >= 5:
                # Attempt 1: 5 questions, 3 correct (60%)
                review_1 = []
                for idx, row in enumerate(sample_mcqs[:5]):
                    opts = json.loads(row["options_json"])
                    chosen = row["correct_index"] if idx in (0, 2, 4) else (row["correct_index"] + 1) % 4
                    review_1.append(
                        {
                            "question_id": row["id"],
                            "question": row["question"],
                            "category": row["category"],
                            "difficulty": row["difficulty"],
                            "options": opts,
                            "selected_index": chosen,
                            "correct_index": row["correct_index"],
                            "is_correct": chosen == row["correct_index"],
                            "explanation": row["explanation"],
                        }
                    )
                conn.execute(
                    """
                    INSERT INTO mock_test_attempts (
                        category, difficulty, total_questions, correct_answers, wrong_answers,
                        unanswered, score_percent, time_taken_seconds, answers_json, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    ("All", "Easy", 5, 3, 2, 0, 60.0, 215, json.dumps(review_1), _days_ago_iso(4, 18)),
                )

                # Attempt 2: 5 questions, 4 correct (80%)
                review_2 = []
                for idx, row in enumerate(sample_mcqs[5:10]):
                    opts = json.loads(row["options_json"])
                    chosen = row["correct_index"] if idx in (0, 1, 2, 4) else (row["correct_index"] + 1) % 4
                    review_2.append(
                        {
                            "question_id": row["id"],
                            "question": row["question"],
                            "category": row["category"],
                            "difficulty": row["difficulty"],
                            "options": opts,
                            "selected_index": chosen,
                            "correct_index": row["correct_index"],
                            "is_correct": chosen == row["correct_index"],
                            "explanation": row["explanation"],
                        }
                    )
                conn.execute(
                    """
                    INSERT INTO mock_test_attempts (
                        category, difficulty, total_questions, correct_answers, wrong_answers,
                        unanswered, score_percent, time_taken_seconds, answers_json, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    ("All", "Medium", 5, 4, 1, 0, 80.0, 240, json.dumps(review_2), _days_ago_iso(1, 16)),
                )

        if conn.execute("SELECT COUNT(*) AS c FROM activity_log").fetchone()["c"] == 0:
            starter_events = [
                ("technical_completed", "Completed: Python list, tuple, and set", "Python", None, 6, 11),
                ("technical_completed", "Completed: JDK, JRE, and JVM", "Java", None, 6, 15),
                ("coding_completed", "Solved: FizzBuzz", "Control Flow", None, 5, 10),
                ("technical_completed", "Completed: Pointers vs references in C++", "C and C++", None, 5, 14),
                ("roadmap_completed", "Roadmap: Review Python data types", "Week 1", None, 4, 9),
                ("mock_test", "Mock Test: All (Easy)", "All", 60.0, 4, 18),
                ("coding_completed", "Solved: Two Sum", "Arrays & Hashing", None, 3, 12),
                ("coding_completed", "Solved: Contains Duplicate", "Arrays & Hashing", None, 3, 16),
                ("technical_completed", "Completed: ACID properties", "DBMS", None, 2, 10),
                ("technical_completed", "Completed: SQL JOINs", "SQL", None, 2, 14),
                ("technical_completed", "Completed: WHERE vs HAVING", "SQL", None, 2, 17),
                ("hr_saved", "Saved HR answer: Tell me about yourself.", "HR Interview", 72.0, 1, 11),
                ("mock_test", "Mock Test: All (Medium)", "All", 80.0, 1, 16),
                ("technical_completed", "Completed: Four pillars of OOP", "Object-Oriented Programming", None, 0, 9),
                ("technical_completed", "Completed: Process vs thread", "Operating Systems", None, 0, 11),
            ]
            for atype, title, cat, score, days_ago, hour in starter_events:
                conn.execute(
                    """
                    INSERT INTO activity_log (activity_type, title, category, score, activity_date, created_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (atype, title, cat, score, _days_ago_str(days_ago), _days_ago_iso(days_ago, hour)),
                )
