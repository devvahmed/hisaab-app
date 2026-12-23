import re
import uuid
from typing import Optional
from pydantic import BaseModel, field_validator

def normalize_pakistan_phone(v: str) -> str:
    """
    Validates and normalizes a Pakistani mobile number to E.164 format (+923XXXXXXXXX)
    as required by PRD FR-05.
    """
    cleaned = re.sub(r"[\s\-\(\)\.]", "", v.strip())
    
    if cleaned.startswith("03") and len(cleaned) == 11:
        cleaned = "+92" + cleaned[1:]
    elif cleaned.startswith("923") and len(cleaned) == 12:
        cleaned = "+" + cleaned
    elif cleaned.startswith("+923") and len(cleaned) == 13:
        pass
    else:
        raise ValueError(
            "Invalid Pakistani mobile number. Must be 11 digits starting with 03 (e.g. 0300 1234567) or +923XXXXXXXXX."
        )

    # Validate E.164 regex pattern for Pakistan (+92 3XX XXXXXXX)
    if not re.match(r"^\+923\d{9}$", cleaned):
        raise ValueError("Invalid format: Mobile number must start with +923 followed by 9 digits.")

    return cleaned

class OTPRequest(BaseModel):
    phone: str

    @field_validator("phone")
    def validate_phone(cls, v: str) -> str:
        return normalize_pakistan_phone(v)

class OTPRequestResponse(BaseModel):
    message: str
    phone: str
    expires_in_seconds: int = 300
    dev_otp: Optional[str] = None

class OTPVerifyRequest(BaseModel):
    phone: str
    otp: str

    @field_validator("phone")
    def validate_phone(cls, v: str) -> str:
        return normalize_pakistan_phone(v)

    @field_validator("otp")
    def validate_otp(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped.isdigit():
            raise ValueError("OTP code must contain only numbers.")
        if len(stripped) != 4:
            raise ValueError("OTP code must be exactly 4 digits.")
        return stripped

class UserProfile(BaseModel):
    id: str
    phone: str
    name: str
    store_name: str
    role: str = "merchant"
    is_active: bool = True

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int = 900  # 15 minutes as per SEC-01
    refresh_expires_in: int = 2592000  # 30 days as per SEC-01 / US-01
    user: UserProfile

class RefreshTokenRequest(BaseModel):
    refresh_token: str

class APIErrorDetail(BaseModel):
    code: str
    message: str
    retryable: bool = False
    field: Optional[str] = None
    trace_id: str

class APIErrorResponse(BaseModel):
    error: APIErrorDetail
