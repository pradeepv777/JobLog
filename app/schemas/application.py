from datetime import date
from urllib.parse import urlparse
from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.enums import ApplicationStatus


def _validate_job_url(v: str | None) -> str | None:
    if v is None:
        return None
    clean = v.strip()
    if not clean:
        return None
    parsed = urlparse(clean)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("Job URL must start with http:// or https://")
    return clean


class Application(BaseModel):
    company: str = Field(min_length=2, max_length=100)
    role: str = Field(min_length=3, max_length=100)
    salary: int = Field(gt=10000)
    status: ApplicationStatus = Field(default=ApplicationStatus.APPLIED)
    job_description: str | None = Field(default=None, max_length=15000)
    job_url: str | None = Field(default=None, max_length=500)
    location: str | None = Field(default=None, max_length=120)
    applied_date: date | None = None
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("job_url")
    @classmethod
    def check_job_url(cls, v: str | None) -> str | None:
        return _validate_job_url(v)


class ApplicationResponse(BaseModel):
    id: int
    message: str
    company: str
    salary: int


class ApplicationRead(BaseModel):
    id: int
    company: str
    role: str
    salary: int
    status: ApplicationStatus
    resume_path: str | None = None
    job_description: str | None = None
    job_url: str | None = None
    location: str | None = None
    applied_date: date | None = None
    notes: str | None = None

    model_config = ConfigDict(from_attributes=True)  # Important for sqlalchemy to map to ORM


class ApplicationUpdate(BaseModel):
    company: str = Field(min_length=2, max_length=100)
    role: str = Field(min_length=3, max_length=100)
    salary: int = Field(gt=10000)
    status: ApplicationStatus
    job_description: str | None = Field(default=None, max_length=15000)
    job_url: str | None = Field(default=None, max_length=500)
    location: str | None = Field(default=None, max_length=120)
    applied_date: date | None = None
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("job_url")
    @classmethod
    def check_job_url(cls, v: str | None) -> str | None:
        return _validate_job_url(v)

# used when GET /applications returns multiple applications, rather than one
class PaginatedApplicationResponse(BaseModel):
    page: int   
    limit: int
    total: int
    total_pages: int
    items: list[ApplicationRead]
