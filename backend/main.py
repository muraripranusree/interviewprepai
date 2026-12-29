"""InterviewPrep AI FastAPI backend entry point."""

import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from database import get_db, init_db
from routers import coding, dashboard, evaluator, hr, mock_tests, roadmap, technical
from seed_data import seed_database

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite schema and idempotently seed sample data on startup."""
    init_db()
    seed_database()
    yield


app = FastAPI(
    title="InterviewPrep AI API",
    description="REST API for placement & interview preparation (no paid external AI APIs required).",
    version="1.0.0",
    lifespan=lifespan,
)

raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
)
allowed_origins = [origin.strip().rstrip("/") for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(_request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal server error: {type(exc).__name__}"},
    )


@app.get("/")
def root():
    return {
        "app": "InterviewPrep AI API",
        "status": "running",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
def health_check():
    """Health-check endpoint for Render and monitoring."""
    with get_db() as conn:
        conn.execute("SELECT 1").fetchone()
    return {"status": "healthy", "database": "connected"}


app.include_router(dashboard.router)
app.include_router(technical.router)
app.include_router(hr.router)
app.include_router(mock_tests.router)
app.include_router(evaluator.router)
app.include_router(coding.router)
app.include_router(roadmap.router)
