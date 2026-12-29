"""SQLite database connection, schema setup, and helper utilities."""

import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DB_PATH = os.path.join(BASE_DIR, "interviewprep.db")


def get_db_path() -> str:
    """Return configured SQLite file path, creating parent directory if needed."""
    path = os.getenv("DATABASE_PATH", DEFAULT_DB_PATH)
    parent = os.path.dirname(os.path.abspath(path))
    if parent:
        os.makedirs(parent, exist_ok=True)
    return path


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def today_str() -> str:
    """Return current UTC date as YYYY-MM-DD."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


@contextmanager
def get_db():
    """Yield a SQLite connection with row access by column name and foreign keys."""
    conn = sqlite3.connect(get_db_path(), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create all database tables if they do not already exist."""
    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS user_profile (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                name TEXT NOT NULL DEFAULT 'Student',
                target_role TEXT NOT NULL DEFAULT 'Software Development Engineer',
                daily_goal INTEGER NOT NULL DEFAULT 5,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS technical_questions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
                answer TEXT NOT NULL,
                concepts_json TEXT NOT NULL,
                keywords_json TEXT NOT NULL,
                is_completed INTEGER NOT NULL DEFAULT 0,
                is_bookmarked INTEGER NOT NULL DEFAULT 0,
                completed_at TEXT
            );

            CREATE TABLE IF NOT EXISTS hr_questions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                question TEXT NOT NULL,
                category TEXT NOT NULL,
                tips_json TEXT NOT NULL,
                sample_answer TEXT NOT NULL,
                keywords_json TEXT NOT NULL,
                user_answer TEXT NOT NULL DEFAULT '',
                last_score INTEGER,
                updated_at TEXT
            );

            CREATE TABLE IF NOT EXISTS mcq_questions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                question TEXT NOT NULL,
                category TEXT NOT NULL,
                difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
                options_json TEXT NOT NULL,
                correct_index INTEGER NOT NULL,
                explanation TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS mock_test_attempts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                category TEXT NOT NULL,
                difficulty TEXT NOT NULL,
                total_questions INTEGER NOT NULL,
                correct_answers INTEGER NOT NULL,
                wrong_answers INTEGER NOT NULL,
                unanswered INTEGER NOT NULL,
                score_percent REAL NOT NULL,
                time_taken_seconds INTEGER NOT NULL,
                answers_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS evaluation_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                question_type TEXT NOT NULL,
                question_id INTEGER,
                question_title TEXT NOT NULL,
                user_answer TEXT NOT NULL,
                score INTEGER NOT NULL,
                rating TEXT NOT NULL,
                covered_json TEXT NOT NULL,
                missing_json TEXT NOT NULL,
                suggestions_json TEXT NOT NULL,
                breakdown_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS coding_problems (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
                topic TEXT NOT NULL,
                description TEXT NOT NULL,
                constraints TEXT NOT NULL,
                examples_json TEXT NOT NULL,
                hints_json TEXT NOT NULL,
                approach TEXT NOT NULL,
                starter_code TEXT NOT NULL,
                solution_code TEXT NOT NULL,
                complexity TEXT NOT NULL,
                user_code TEXT NOT NULL DEFAULT '',
                is_completed INTEGER NOT NULL DEFAULT 0,
                completed_at TEXT
            );

            CREATE TABLE IF NOT EXISTS roadmap_tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                week INTEGER NOT NULL,
                week_title TEXT NOT NULL,
                week_focus TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                estimated_time TEXT NOT NULL,
                link_path TEXT NOT NULL DEFAULT '/',
                is_completed INTEGER NOT NULL DEFAULT 0,
                completed_at TEXT
            );

            CREATE TABLE IF NOT EXISTS activity_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                activity_type TEXT NOT NULL,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                score REAL,
                activity_date TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_tech_category ON technical_questions(category);
            CREATE INDEX IF NOT EXISTS idx_tech_difficulty ON technical_questions(difficulty);
            CREATE INDEX IF NOT EXISTS idx_mcq_category ON mcq_questions(category);
            CREATE INDEX IF NOT EXISTS idx_activity_date ON activity_log(activity_date);
            """
        )


def log_activity(
    conn: sqlite3.Connection,
    activity_type: str,
    title: str,
    category: str,
    score: float | None = None,
    activity_date: str | None = None,
) -> None:
    """Insert an activity event inside the active transaction."""
    conn.execute(
        """
        INSERT INTO activity_log (activity_type, title, category, score, activity_date, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            activity_type,
            title,
            category,
            score,
            activity_date or today_str(),
            utc_now_iso(),
        ),
    )
