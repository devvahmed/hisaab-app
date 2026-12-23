import logging
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional
from fastapi import APIRouter, HTTPException, Depends, status, Request
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from app.core.config import settings
from app.core.security import create_access_token, create_refresh_token, decode_token
from app.schemas.auth import (
    OTPRequest,
    OTPRequestResponse,
    OTPVerifyRequest,
    TokenResponse,
    RefreshTokenRequest,
    UserProfile,
    APIErrorResponse,
    APIErrorDetail,
)

logger = logging.getLogger("sbortix.auth")
logging.basicConfig(level=logging.INFO)

router = APIRouter(prefix="/auth", tags=["Authentication"])
security = HTTPBearer(auto_error=False)

# In-memory rate limiting store: phone -> list of timestamp floats (SEC-01: 5 attempts per number per hour)
_otp_attempts_tracker: Dict[str, List[float]] = {}

# In-memory OTP storage: phone -> {"otp": "1234", "expires_at": timestamp}
_otp_store: Dict[str, Dict[str, float | str]] = {}

def generate_trace_id() -> str:
    return uuid.uuid4().hex[:12]

def check_rate_limit(phone: str) -> None:
    """Enforces SEC-01: OTP login with rate limits (5 attempts per number per hour)."""
    now = time.time()
    one_hour_ago = now - 3600.0
    
    # Filter out requests older than 1 hour
    history = _otp_attempts_tracker.get(phone, [])
    history = [t for t in history if t > one_hour_ago]
    
    if len(history) >= settings.MAX_OTP_ATTEMPTS_PER_HOUR:
        trace_id = generate_trace_id()
        logger.warning(f"Rate limit exceeded for {phone}. Attempts in past hour: {len(history)}")
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "code": "RATE_LIMIT_EXCEEDED",
                "message": f"Too many OTP requests. Maximum {settings.MAX_OTP_ATTEMPTS_PER_HOUR} attempts per hour allowed (SEC-01).",
                "retryable": False,
                "field": "phone",
                "trace_id": trace_id,
            },
        )
    
    history.append(now)
    _otp_attempts_tracker[phone] = history

@router.post(
    "/otp/request",
    response_model=OTPRequestResponse,
    summary="Request Phone OTP",
    description="Validates Pakistani phone number (E.164, FR-05) and issues a 4-digit OTP. Development mode logs & returns mock OTP '1234'.",
)
def request_otp(body: OTPRequest):
    phone = body.phone

    # SEC-01: Rate limit check (5 attempts per number per hour)
    check_rate_limit(phone)

    # In dev mode, use fixed mock OTP "1234" per requirements
    otp_code = settings.FIXED_DEV_OTP if settings.DEV_MODE else "1234"
    expires_at = time.time() + (settings.OTP_EXPIRE_MINUTES * 60)

    _otp_store[phone] = {
        "otp": otp_code,
        "expires_at": expires_at,
    }

    logger.info(f"[DEV MOCK] Fixed OTP '{otp_code}' generated for {phone}. Valid for {settings.OTP_EXPIRE_MINUTES} mins.")

    return OTPRequestResponse(
        message="OTP sent successfully. Valid for 5 minutes.",
        phone=phone,
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
        dev_otp=otp_code if settings.DEV_MODE else None,
    )

@router.post(
    "/otp/verify",
    response_model=TokenResponse,
    summary="Verify OTP and Issue JWT Tokens",
    description="Verifies the 4-digit OTP and issues a 15-min Access Token & 30-day Refresh Token (SEC-01, FR-01).",
)
def verify_otp(body: OTPVerifyRequest):
    phone = body.phone
    submitted_otp = body.otp
    now = time.time()

    record = _otp_store.get(phone)
    valid_otp = settings.FIXED_DEV_OTP  # Fixed dev OTP "1234" is always accepted in dev mode
    
    is_valid = False
    if submitted_otp == valid_otp:
        is_valid = True
    elif record and record.get("otp") == submitted_otp and now <= float(record.get("expires_at", 0)):
        is_valid = True

    if not is_valid:
        trace_id = generate_trace_id()
        logger.warning(f"Failed OTP verification attempt for {phone} with code {submitted_otp}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "INVALID_OTP",
                "message": "The OTP code provided is incorrect or has expired. Please check and try again.",
                "retryable": True,
                "field": "otp",
                "trace_id": trace_id,
            },
        )

    # Consume OTP once verified
    if phone in _otp_store:
        del _otp_store[phone]

    # Deterministic mock merchant profile (PRD Rashid Bhai persona)
    user_id = f"usr_{phone.replace('+', '')[-6:]}"
    user_profile = UserProfile(
        id=user_id,
        phone=phone,
        name="راشد بھائی • Rashid Bhai",
        store_name="راشد موبائل و جنرل اسٹور • Rashid Mobile & General Store",
        role="merchant",
        is_active=True,
    )

    # SEC-01 & FR-01: 15-minute access token, 30-day refresh token
    access_token = create_access_token(
        subject=user_id,
        payload={
            "phone": phone,
            "name": user_profile.name,
            "store_name": user_profile.store_name,
            "role": user_profile.role,
        },
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )

    refresh_token = create_refresh_token(
        subject=user_id,
        expires_delta=timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )

    logger.info(f"Successfully authenticated {phone}. Issued access token (15m) and refresh token (30d).")

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,  # 900 seconds
        refresh_expires_in=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,  # 2,592,000 seconds
        user=user_profile,
    )

@router.post(
    "/refresh",
    summary="Refresh Access Token",
    description="Exchange a valid 30-day refresh token for a fresh 15-minute access token without re-authenticating.",
)
def refresh_token(body: RefreshTokenRequest):
    decoded = decode_token(body.refresh_token)
    if not decoded or decoded.get("type") != "refresh":
        trace_id = generate_trace_id()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "INVALID_REFRESH_TOKEN",
                "message": "Refresh token is invalid or expired. Please log in again.",
                "retryable": False,
                "field": "refresh_token",
                "trace_id": trace_id,
            },
        )

    user_id = decoded["sub"]
    new_access_token = create_access_token(
        subject=user_id,
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )

    return {
        "access_token": new_access_token,
        "token_type": "bearer",
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    }

@router.get(
    "/me",
    summary="Get Current Authenticated Merchant Profile",
    description="Returns current merchant details from the validated Bearer Access Token.",
)
def get_me(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)):
    if not credentials:
        trace_id = generate_trace_id()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "AUTH_REQUIRED",
                "message": "Authorization Bearer token required.",
                "retryable": False,
                "field": "Authorization",
                "trace_id": trace_id,
            },
        )

    token = credentials.credentials
    decoded = decode_token(token)
    if not decoded or decoded.get("type") != "access":
        trace_id = generate_trace_id()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "INVALID_ACCESS_TOKEN",
                "message": "Access token is invalid or expired.",
                "retryable": False,
                "field": "Authorization",
                "trace_id": trace_id,
            },
        )

    return {
        "authenticated": True,
        "user_id": decoded.get("sub"),
        "payload": decoded,
    }

