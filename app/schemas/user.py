from pydantic import BaseModel, ConfigDict, EmailStr, field_validator


def _validate_password_bounds(v: str) -> str:
    if len(v) < 8:
        raise ValueError("Password must be at least 8 characters")
    if len(v.encode("utf-8")) > 72:
        raise ValueError("Password must be at most 72 bytes")
    return v


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, v: str) -> str:
        clean = v.strip()
        if not clean:
            raise ValueError("Name cannot be empty")
        if len(clean) > 100:
            raise ValueError("Name must be at most 100 characters")
        return clean

    @field_validator("password")
    @classmethod  # refers to UserCreate class itself
    def password_length_bounds(cls, v: str) -> str:
        return _validate_password_bounds(v)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def new_password_length_bounds(cls, v: str) -> str:
        return _validate_password_bounds(v)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def new_password_length_bounds(cls, v: str) -> str:
        return _validate_password_bounds(v)


class UserRead(BaseModel):
    id: int
    name: str
    email: EmailStr

    model_config = ConfigDict(from_attributes=True)


class RegisterResponse(BaseModel):
    message: str #ensure the response is a string


class TokenResponse(BaseModel):
    access_token: str  # JWT to authenticate requests
    token_type: str  # Type of token (always "bearer")
