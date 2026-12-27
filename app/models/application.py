from sqlalchemy import Column, Date, ForeignKey, Integer, LargeBinary, String, Text
from sqlalchemy.orm import deferred, relationship

from app.database import Base


class Application(Base):

    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    company = Column(String, nullable=False)
    role = Column(String, nullable=False)
    salary = Column(Integer, nullable=False)
    status = Column(String, nullable=False)
    resume_path = Column(String, nullable=True)
    resume_data = deferred(Column(LargeBinary, nullable=True))
    job_description = Column(Text, nullable=True)
    job_url = Column(String(500), nullable=True)
    location = Column(String(120), nullable=True)
    applied_date = Column(Date, nullable=True)
    notes = Column(Text, nullable=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )
    owner = relationship(
        "User",
        back_populates="applications"
    )
    interviews = relationship(
    "Interview",
    back_populates="application",
    cascade="all, delete"
)