"""Shop profile endpoints (PRD Section 12, FR-03): GET, PUT /api/v1/shop."""
from typing import Optional

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.deps import AuthContext, get_current_context
from app.core.errors import api_error
from app.core.ledger_math import write_audit_log
from app.db.session import get_db

router = APIRouter(prefix="/shop", tags=["Shop"])


class ShopUpdateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=160)
    owner_name: str = Field(..., min_length=1, max_length=120)
    city: Optional[str] = Field(default="Karachi", max_length=80)
    currency: Optional[str] = Field(default="PKR", max_length=8)


def _serialize_shop(shop) -> dict:
    return {
        "id": str(shop.id),
        "owner_id": str(shop.owner_id),
        "name": shop.name,
        "owner_name": shop.owner_name,
        "city": shop.city,
        "currency": shop.currency,
        "created_at": shop.created_at.isoformat(),
    }


@router.get("")
def get_shop(ctx: AuthContext = Depends(get_current_context)):
    return _serialize_shop(ctx.shop)


@router.put("")
def update_shop(
    body: ShopUpdateRequest,
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    name = body.name.strip()
    owner_name = body.owner_name.strip()
    if not name or not owner_name:
        raise api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "VALIDATION_ERROR",
            "Shop name and owner name are required.",
            field="name" if not name else "owner_name",
        )

    before = {"name": ctx.shop.name, "owner_name": ctx.shop.owner_name, "city": ctx.shop.city}
    ctx.shop.name = name
    ctx.shop.owner_name = owner_name
    ctx.shop.city = (body.city or "Karachi").strip() or "Karachi"
    ctx.shop.currency = (body.currency or "PKR").strip().upper() or "PKR"

    write_audit_log(
        db,
        shop_id=ctx.shop.id,
        actor_id=ctx.user.id,
        action="shop.updated",
        entity="shop",
        entity_id=ctx.shop.id,
        before=before,
        after={"name": ctx.shop.name, "owner_name": ctx.shop.owner_name, "city": ctx.shop.city},
    )
    db.commit()
    db.refresh(ctx.shop)
    return _serialize_shop(ctx.shop)
