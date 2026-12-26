"""FastAPI dependencies for DB sessions, JWT auth, and strict shop_id tenant isolation (FR-02)."""
import uuid
from dataclasses import dataclass
from typing import Optional

from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.errors import api_error
from app.core.security import decode_token
from app.db.models import Shop, User
from app.db.session import get_db

security = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthContext:
    user: User
    shop: Shop


def get_current_context(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db),
) -> AuthContext:
    if not credentials or not credentials.credentials:
        raise api_error(
            status.HTTP_401_UNAUTHORIZED,
            "AUTH_REQUIRED",
            "Authorization Bearer token required.",
            field="Authorization",
        )

    decoded = decode_token(credentials.credentials)
    if not decoded or decoded.get("type") != "access":
        raise api_error(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_ACCESS_TOKEN",
            "Access token is invalid or expired.",
            field="Authorization",
        )

    raw_user_id = decoded.get("sub")
    if not raw_user_id:
        raise api_error(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_ACCESS_TOKEN",
            "Token missing subject.",
            field="Authorization",
        )

    try:
        user_uuid = uuid.UUID(str(raw_user_id))
    except ValueError:
        raise api_error(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_ACCESS_TOKEN",
            "Token subject is invalid.",
            field="Authorization",
        )

    user = db.query(User).filter(User.id == user_uuid).first()
    if not user:
        raise api_error(
            status.HTTP_401_UNAUTHORIZED,
            "USER_NOT_FOUND",
            "User account no longer exists.",
            field="Authorization",
        )

    raw_shop_id = decoded.get("shop_id")
    shop: Optional[Shop] = None
    if raw_shop_id:
        try:
            shop_uuid = uuid.UUID(str(raw_shop_id))
            shop = (
                db.query(Shop)
                .filter(Shop.id == shop_uuid, Shop.owner_id == user.id)
                .first()
            )
        except ValueError:
            shop = None

    if not shop:
        shop = db.query(Shop).filter(Shop.owner_id == user.id).order_by(Shop.created_at.asc()).first()

    if not shop:
        raise api_error(
            status.HTTP_404_NOT_FOUND,
            "SHOP_NOT_FOUND",
            "No shop profile found for this user.",
        )

    return AuthContext(user=user, shop=shop)
