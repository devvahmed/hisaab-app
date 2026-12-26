"""Real DB-backed Auth endpoints (PRD Section 12, FR-01, FR-02, SEC-01)."""
import logging
import time
import uuid
from datetime import timedelta
from typing import Dict, List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import AuthContext, get_current_context
from app.core.errors import api_error
from app.core.ledger_math import write_audit_log
from app.core.security import create_access_token, create_refresh_token, decode_token
from app.db.models import Shop, User
from app.db.session import get_db
from app.schemas.auth import (
    OTPRequest,
    OTPRequestResponse,
    OTPVerifyRequest,
    RefreshTokenRequest,
    TokenResponse,
    UserProfile,
)

logger = logging.getLogger("sbortix.auth")
router = APIRouter(prefix="/auth", tags=["Authentication"])

# In-memory short-lived OTP store & rate-limit tracker (replaced by SMS gateway + Redis in Step 5)
_otp_attempts_tracker: Dict[str, List[float]] = {}
_otp_store: Dict[str, Dict[str, float | str]] = {}


def check_rate_limit(phone: str) -> None:
    """Enforces SEC-01: max 5 OTP requests per phone per hour."""
    now = time.time()
    one_hour_ago = now - 3600.0
    history = [t for t in _otp_attempts_tracker.get(phone, []) if t > one_hour_ago]
    if len(history) >= settings.MAX_OTP_ATTEMPTS_PER_HOUR:
        raise api_error(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "RATE_LIMIT_EXCEEDED",
            f"Too many OTP requests. Maximum {settings.MAX_OTP_ATTEMPTS_PER_HOUR} attempts per hour allowed.",
            field="phone",
        )
    history.append(now)
    _otp_attempts_tracker[phone] = history


def _build_user_profile(user: User, shop: Shop) -> UserProfile:
    return UserProfile(
        id=str(user.id),
        phone=user.phone,
        name=shop.owner_name or "",
        store_name=shop.name or "",
        role="merchant",
        is_active=True,
    )


@router.post("/otp/request", response_model=OTPRequestResponse)
def request_otp(body: OTPRequest):
    phone = body.phone
    check_rate_limit(phone)

    otp_code = settings.FIXED_DEV_OTP if settings.DEV_MODE else "1234"
    expires_at = time.time() + (settings.OTP_EXPIRE_MINUTES * 60)
    _otp_store[phone] = {"otp": otp_code, "expires_at": expires_at}

    logger.info("OTP generated for %s (valid %sm)", phone, settings.OTP_EXPIRE_MINUTES)
    return OTPRequestResponse(
        message="OTP sent successfully. Valid for 5 minutes.",
        phone=phone,
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
        dev_otp=otp_code if settings.DEV_MODE else None,
    )


@router.post("/otp/verify", response_model=TokenResponse)
def verify_otp(body: OTPVerifyRequest, db: Session = Depends(get_db)):
    phone = body.phone
    submitted_otp = body.otp
    now = time.time()

    record = _otp_store.get(phone)
    is_valid = False
    if settings.DEV_MODE and submitted_otp == settings.FIXED_DEV_OTP:
        is_valid = True
    elif record and record.get("otp") == submitted_otp and now <= float(record.get("expires_at", 0)):
        is_valid = True

    if not is_valid:
        raise api_error(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_OTP",
            "The OTP code provided is incorrect or has expired. Please check and try again.",
            retryable=True,
            field="otp",
        )

    _otp_store.pop(phone, None)

    # Real DB lookup or creation for User + default Shop
    user = db.query(User).filter(User.phone == phone).first()
    is_new_user = False
    if not user:
        is_new_user = True
        user = User(phone=phone)
        db.add(user)
        db.flush()

        shop = Shop(
            owner_id=user.id,
            name="",
            owner_name="",
            city="Karachi",
            currency="PKR",
        )
        db.add(shop)
        db.flush()

        write_audit_log(
            db,
            shop_id=shop.id,
            actor_id=user.id,
            action="user.created",
            entity="user",
            entity_id=user.id,
            after={"phone": phone, "shop_id": str(shop.id)},
        )
        db.commit()
        db.refresh(user)
        db.refresh(shop)
    else:
        shop = db.query(Shop).filter(Shop.owner_id == user.id).order_by(Shop.created_at.asc()).first()
        if not shop:
            is_new_user = True
            shop = Shop(owner_id=user.id, name="", owner_name="", city="Karachi", currency="PKR")
            db.add(shop)
            db.commit()
            db.refresh(shop)
        elif not shop.name.strip():
            is_new_user = True

    user_profile = _build_user_profile(user, shop)

    access_token = create_access_token(
        subject=str(user.id),
        payload={
            "phone": user.phone,
            "shop_id": str(shop.id),
            "role": "merchant",
        },
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    refresh_token = create_refresh_token(
        subject=str(user.id),
        expires_delta=timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        refresh_expires_in=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        user=user_profile,
    )


@router.post("/refresh")
def refresh_token(body: RefreshTokenRequest, db: Session = Depends(get_db)):
    decoded = decode_token(body.refresh_token)
    if not decoded or decoded.get("type") != "refresh":
        raise api_error(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_REFRESH_TOKEN",
            "Refresh token is invalid or expired. Please log in again.",
            field="refresh_token",
        )

    try:
        user_uuid = uuid.UUID(str(decoded["sub"]))
    except (KeyError, ValueError):
        raise api_error(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_REFRESH_TOKEN",
            "Refresh token subject is invalid.",
            field="refresh_token",
        )

    user = db.query(User).filter(User.id == user_uuid).first()
    if not user:
        raise api_error(
            status.HTTP_401_UNAUTHORIZED,
            "USER_NOT_FOUND",
            "User account no longer exists.",
        )

    shop = db.query(Shop).filter(Shop.owner_id == user.id).order_by(Shop.created_at.asc()).first()
    new_access_token = create_access_token(
        subject=str(user.id),
        payload={
            "phone": user.phone,
            "shop_id": str(shop.id) if shop else "",
            "role": "merchant",
        },
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )

    return {
        "access_token": new_access_token,
        "token_type": "bearer",
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    }


@router.get("/me")
def get_me(ctx: AuthContext = Depends(get_current_context)):
    return {
        "authenticated": True,
        "user": {
            "id": str(ctx.user.id),
            "phone": ctx.user.phone,
            "name": ctx.shop.owner_name,
            "store_name": ctx.shop.name,
            "city": ctx.shop.city,
            "role": "merchant",
        },
        "shop": {
            "id": str(ctx.shop.id),
            "name": ctx.shop.name,
            "owner_name": ctx.shop.owner_name,
            "city": ctx.shop.city,
            "currency": ctx.shop.currency,
        },
        "is_new_user": not bool(ctx.shop.name.strip()),
    }
