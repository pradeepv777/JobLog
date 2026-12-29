from urllib.parse import urlparse
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.database import get_db
from app.auth.jwt_handler import verify_access_token
from app.models.application import Application
from app.models.interview import Interview
from app.models.user import User

ALLOWED_ORIGIN_SET = {o.strip().rstrip("/") for o in settings.ALLOWED_ORIGINS.split(",") if o.strip()}

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/auth/login",
    auto_error=False,
)


def _check_csrf_origin(request: Request) -> None:
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return
    origin = request.headers.get("origin") or request.headers.get("referer")
    if not origin:
        return
    parsed = urlparse(origin)
    req_origin = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
    if req_origin not in ALLOWED_ORIGIN_SET:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cross-origin request rejected",
        )


def get_current_user(
    request: Request,
    bearer_token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    token = bearer_token
    used_cookie = False
    if not token:
        token = request.cookies.get("access_token")
        used_cookie = True

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated"
        )

    if used_cookie:
        _check_csrf_origin(request)

    user_id = verify_access_token(token)

    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token"
        )

    try:
        uid = int(user_id)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token"
        )

    user = (
        db.query(User)
        .filter(User.id == uid)
        .first()
    )

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found"
        )

    return user


def get_owned_application(
    application_id: int,
    db: Session,
    current_user: User,
    load_interviews: bool = False,
) -> Application:
    query = db.query(Application)
    if load_interviews:
        query = query.options(joinedload(Application.interviews))
    application = query.filter(Application.id == application_id).first()
    if application is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found")
    if application.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    return application


def get_owned_interview(interview_id: int, db: Session, current_user: User) -> Interview:
    row = (
        db.query(Interview, Application.user_id)
        .join(Application, Interview.application_id == Application.id)
        .filter(Interview.id == interview_id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interview not found")
    interview, owner_id = row
    if owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    return interview