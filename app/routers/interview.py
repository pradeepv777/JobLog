from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth.dependencies import get_current_user, get_owned_application, get_owned_interview
from app.models.user import User
from app import models
from app.schemas import (
    InterviewCreate,
    InterviewRead,
    InterviewWithAppRead,
    InterviewUpdate,
)

router = APIRouter(
    prefix="/interviews",
    tags=["Interviews"]
)


@router.get(
    "",
    response_model=list[InterviewWithAppRead],
    summary="Get all interviews for the current user",
    status_code=status.HTTP_200_OK
)
def get_all_interviews(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    rows = (
        db.query(models.Interview, models.Application.company, models.Application.role)
        .join(models.Application, models.Interview.application_id == models.Application.id)
        .filter(models.Application.user_id == current_user.id)
        .order_by(models.Interview.date.desc(), models.Interview.time.desc())
        .all()
    )
    return [
        InterviewWithAppRead(
            **InterviewRead.model_validate(inv).model_dump(),
            company=company,
            role=role,
        )
        for inv, company, role in rows
    ]


@router.post(
    "",
    response_model=InterviewRead,
    summary="Create interview",
    status_code=status.HTTP_201_CREATED
)
def create_interview(
    interview: InterviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    get_owned_application(interview.application_id, db, current_user)
    db_interview = models.Interview(**interview.model_dump())

    db.add(db_interview)
    db.commit()
    db.refresh(db_interview)

    return db_interview


@router.get(
    "/application/{application_id}",
    response_model=list[InterviewRead],
    summary="Get interviews for application",
    status_code=status.HTTP_200_OK
)
def get_application_interviews(
    application_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    application = get_owned_application(application_id, db, current_user, load_interviews=True)
    return application.interviews


@router.put(
    "/{interview_id}",
    response_model=InterviewRead,
    summary="Update interview",
    status_code=status.HTTP_200_OK
)
def update_interview(
    interview_id: int,
    updated_interview: InterviewUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    interview = get_owned_interview(interview_id, db, current_user)
    for field, value in updated_interview.model_dump().items():
        setattr(interview, field, value)

    db.commit()
    db.refresh(interview)

    return interview


@router.delete(
    "/{interview_id}",
    summary="Delete interview",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_interview(
    interview_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    interview = get_owned_interview(interview_id, db, current_user)
    db.delete(interview)
    db.commit()
