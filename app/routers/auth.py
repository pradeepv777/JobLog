import hashlib
import json
import logging
import secrets
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Form, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app import models
from app.schemas import (
    UserCreate,
    UserRead,
    RegisterResponse,
    TokenResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
)
from app.auth.dependencies import _check_csrf_origin, get_current_user
from app.auth.hashing import hash_password, verify_password
from app.auth.jwt_handler import create_access_token
from app.models.application import Application
from app.models.interview import Interview
from app.models.password_reset import PasswordResetToken
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.routers.resume import _delete_stored_file

logger = logging.getLogger(__name__)
RESET_TOKEN_TTL_MINUTES = 15

# shortcut: in-memory rate-limit storage resets on restart and is per worker; switch to Redis when scaling past 1 worker.
limiter = Limiter(key_func=get_remote_address)

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED
)
def register(
    user: UserCreate,
    db: Session = Depends(get_db)
):
    email = user.email.strip().lower()
    existing_user = (
        db.query(models.User)
        .filter(models.User.email == email)
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration failed. Please check your details."
        )

    hashed_pw = hash_password(user.password)

    db_user = models.User(
        name=user.name,
        email=email,
        hashed_password=hashed_pw
    )

    db.add(db_user)  #insert obj
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration failed. Please check your details."
        )
    db.refresh(db_user) # update db_user obj
    # hash password, store login details, commit and return success message
    return RegisterResponse(message="User registered successfully")


def _set_auth_cookies(response: Response, access_token: str, raw_refresh: str, remember_me: bool = True) -> None:
    access_max_age = settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    refresh_max_age = settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600 if remember_me else None
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        path="/",
        max_age=access_max_age if remember_me else None,
    )
    response.set_cookie(
        key="refresh_token",
        value=raw_refresh,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        path="/auth",
        max_age=refresh_max_age,
    )


def _clear_auth_cookies(response: Response) -> None:
    response.delete_cookie("access_token", path="/", httponly=True, samesite="lax", secure=settings.COOKIE_SECURE)
    response.delete_cookie("refresh_token", path="/auth", httponly=True, samesite="lax", secure=settings.COOKIE_SECURE)


def _revoke_user_refresh_tokens(db: Session, user_id: int, now: datetime) -> None:
    db.query(RefreshToken).filter(
        RefreshToken.user_id == user_id,
        RefreshToken.revoked_at.is_(None),
    ).update({RefreshToken.revoked_at: now}, synchronize_session=False)


def _issue_refresh_token(db: Session, user_id: int) -> str:
    raw = secrets.token_urlsafe(32)
    db.add(
        RefreshToken(
            user_id=user_id,
            token_hash=_hash_reset_token(raw),
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
    )
    return raw


@router.post(
    "/login",
    response_model=TokenResponse # token response model
)
@limiter.limit("5/minute") # rate limiting
def login(
    request: Request, # for rate limiting track ip
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(), # for login credentials
    remember_me: bool = Form(True),
    db: Session = Depends(get_db)
):
    email = form_data.username.strip().lower()
    db_user = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )

    if not db_user or not verify_password(form_data.password, db_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    access_token = create_access_token(data={"sub": str(db_user.id)})
    raw_refresh = _issue_refresh_token(db, db_user.id)
    db.commit()
    _set_auth_cookies(response, access_token, raw_refresh, remember_me=remember_me)

    return TokenResponse(
        access_token=access_token,
        token_type="bearer"
    )


@router.post("/refresh", response_model=TokenResponse, summary="Rotate refresh token and issue new access cookie")
def refresh_session(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    _check_csrf_origin(request)
    raw_refresh = request.cookies.get("refresh_token")
    if not raw_refresh:
        _clear_auth_cookies(response)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token missing")

    now = datetime.now(timezone.utc)
    row = (
        db.query(RefreshToken)
        .filter(
            RefreshToken.token_hash == _hash_reset_token(raw_refresh),
            RefreshToken.revoked_at.is_(None),
        )
        .first()
    )
    if not row:
        _clear_auth_cookies(response)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    expires_at = row.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now:
        row.revoked_at = now
        db.commit()
        _clear_auth_cookies(response)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token expired")

    # Rotate refresh token on every use
    row.revoked_at = now
    new_access = create_access_token(data={"sub": str(row.user_id)})
    new_refresh = _issue_refresh_token(db, row.user_id)
    db.commit()
    _set_auth_cookies(response, new_access, new_refresh, remember_me=True)
    return TokenResponse(access_token=new_access, token_type="bearer")


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, summary="Revoke refresh token and clear auth cookies")
def logout_session(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    _check_csrf_origin(request)
    raw_refresh = request.cookies.get("refresh_token")
    if raw_refresh:
        db.query(RefreshToken).filter(
            RefreshToken.token_hash == _hash_reset_token(raw_refresh),
            RefreshToken.revoked_at.is_(None),
        ).update({RefreshToken.revoked_at: datetime.now(timezone.utc)}, synchronize_session=False)
        db.commit()
    _clear_auth_cookies(response)


@router.get("/me", response_model=UserRead, summary="Get current authenticated user")
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


def _hash_reset_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _send_reset_email(to_email: str, reset_url: str) -> None:
    if not settings.RESEND_API_KEY:
        logger.warning("RESEND_API_KEY is not set; skipping password reset email to %s", to_email)
        return
    payload = json.dumps({
        "from": settings.RESEND_FROM_EMAIL,
        "to": [to_email],
        "subject": "Reset your JobLog password",
        "text": (
            f"Reset your JobLog password using this link (expires in {RESET_TOKEN_TTL_MINUTES} minutes):\n\n"
            f"{reset_url}\n\n"
            "If you did not request this, you can safely ignore this email."
        ),
    }).encode("utf-8")
    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=payload,
        headers={
            "Authorization": f"Bearer {settings.RESEND_API_KEY}",
            "Content-Type": "application/json",
            "User-Agent": "JobLog/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            resp.read()
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")[:500]
        logger.error("Failed to send password reset email via Resend (HTTP %s): %s", exc.code, body)
    except Exception as exc:
        logger.error("Failed to send password reset email via Resend: %s", exc)


@router.post("/change-password", summary="Change current user password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    if payload.new_password == payload.current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password",
        )
    current_user.hashed_password = hash_password(payload.new_password)
    _revoke_user_refresh_tokens(db, current_user.id, datetime.now(timezone.utc))
    db.commit()
    return {"message": "Password updated successfully"}


@router.post("/forgot-password", summary="Request a password reset email")
@limiter.limit("5/minute")
def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    generic = {"message": "If an account exists for that email, a reset link has been sent."}
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user:
        return generic

    now = datetime.now(timezone.utc)
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used_at.is_(None),
    ).update({PasswordResetToken.used_at: now}, synchronize_session=False)

    raw_token = secrets.token_urlsafe(32)
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=_hash_reset_token(raw_token),
            expires_at=now + timedelta(minutes=RESET_TOKEN_TTL_MINUTES),
        )
    )
    db.commit()

    reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={raw_token}"
    _send_reset_email(user.email, reset_url)
    return generic


@router.post("/reset-password", summary="Reset password using a valid reset token")
@limiter.limit("10/minute")
def reset_password(
    request: Request,
    response: Response,
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    token_row = (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.token_hash == _hash_reset_token(payload.token),
            PasswordResetToken.used_at.is_(None),
        )
        .first()
    )
    if not token_row:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset link",
        )
    expires_at = token_row.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset link",
        )

    user = db.query(User).filter(User.id == token_row.user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset link",
        )

    user.hashed_password = hash_password(payload.new_password)
    token_row.used_at = now
    _revoke_user_refresh_tokens(db, user.id, now)
    db.commit()
    _clear_auth_cookies(response)
    return {"message": "Password reset successfully. You can now sign in."}


@router.delete(
    "/account",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Permanently delete current user account and all associated data",
)
def delete_account(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    apps = (
        db.query(Application)
        .filter(Application.user_id == current_user.id)
        .all()
    )
    app_ids = [app.id for app in apps]
    file_paths = [current_user.resume_path, *(app.resume_path for app in apps)]

    try:
        db.query(RefreshToken).filter(
            RefreshToken.user_id == current_user.id
        ).delete(synchronize_session=False)
        db.query(PasswordResetToken).filter(
            PasswordResetToken.user_id == current_user.id
        ).delete(synchronize_session=False)
        if app_ids:
            db.query(Interview).filter(Interview.application_id.in_(app_ids)).delete(
                synchronize_session=False
            )
            db.query(Application).filter(Application.user_id == current_user.id).delete(
                synchronize_session=False
            )
        db.delete(current_user)
        db.commit()
    except Exception:
        db.rollback()
        raise

    for path in file_paths:
        _delete_stored_file(path)
    _clear_auth_cookies(response)
