"""Pydantic schemas for request validation and API documentation."""

from typing import Literal, Optional

from pydantic import BaseModel, Field


class ProfileUpdate(BaseModel):
    name: str = Field(..., min_length=1, max_length=60)
    target_role: str = Field(..., min_length=2, max_length=80)
    daily_goal: int = Field(..., ge=1, le=50)


class HRAnswerUpdate(BaseModel):
    user_answer: str = Field(..., max_length=5000)


class MockTestAnswerItem(BaseModel):
    question_id: int
    selected_index: Optional[int] = Field(default=None, ge=0, le=3)


class MockTestSubmit(BaseModel):
    category: str = "All"
    difficulty: str = "All"
    time_taken_seconds: int = Field(default=0, ge=0, le=7200)
    answers: list[MockTestAnswerItem] = Field(..., min_length=1)


class EvaluateRequest(BaseModel):
    question_type: Literal["technical", "hr", "custom"]
    question_id: Optional[int] = None
    custom_question: Optional[str] = Field(default=None, max_length=500)
    custom_keywords: Optional[str] = Field(default=None, max_length=500)
    user_answer: str = Field(..., min_length=1, max_length=6000)


class CodingDraftUpdate(BaseModel):
    user_code: str = Field(..., max_length=10000)
