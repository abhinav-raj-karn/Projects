"""Pydantic request/response models for the HTTP API."""

from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, Field


class PunchResult(BaseModel):
    status: str  # ok | retry | unknown | cooldown | inactive
    message: str
    employee_id: int | None = None
    code: str | None = None
    name: str | None = None
    direction: str | None = None  # IN | OUT
    ts: datetime | None = None
    score: float | None = None


class PinPunch(BaseModel):
    code: str
    pin: str


class EmployeeIn(BaseModel):
    code: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=120)
    pin: str | None = None
    active: bool = True
    # Days before this are never marked absent.
    joined_on: date | None = None


class EmployeeOut(BaseModel):
    id: int
    code: str
    name: str
    active: bool
    templates: int = 0
    consent_at: datetime | None = None
    joined_on: date | None = None

    model_config = {"from_attributes": True}


class PunchOut(BaseModel):
    id: int
    employee_id: int | None
    code: str | None = None
    name: str | None = None
    ts: datetime
    direction: str | None
    source: str
    score: float | None = None


class DayOut(BaseModel):
    employee_id: int
    code: str
    name: str
    work_date: date
    first_in: datetime | None
    last_out: datetime | None
    worked_minutes: int
    late_minutes: int
    status: str


class CorrectionIn(BaseModel):
    employee_id: int
    work_date: date
    first_in: datetime | None = None
    last_out: datetime | None = None
    status: str | None = None
    reason: str = ""


class EnrollResult(BaseModel):
    employee_id: int
    accepted: int
    rejected: int
    messages: list[str] = []
