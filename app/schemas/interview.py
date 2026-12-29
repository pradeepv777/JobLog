from datetime import date, time
from pydantic import BaseModel, ConfigDict, Field
from app.enums import InterviewResult


class InterviewUpdate(BaseModel):
    round: str = Field(min_length=2)
    date: date
    time: time
    interviewer: str
    notes: str
    result: InterviewResult


class InterviewCreate(InterviewUpdate):
    application_id: int


class InterviewRead(InterviewCreate):
    id: int

    model_config = ConfigDict(from_attributes=True)


class InterviewWithAppRead(InterviewRead):
    company: str
    role: str
