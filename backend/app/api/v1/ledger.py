"""Append-only Ledger endpoints (PRD Section 12, FR-06, FR-07, FR-08, US-08, US-09, US-15):
- GET  /api/v1/customers/{customer_id}/ledger
- POST /api/v1/ledger/entries
- POST /api/v1/ledger/entries/{entry_id}/reverse
"""
import uuid
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Header, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.deps import AuthContext, get_current_context
from app.core.errors import api_error
from app.core.idempotency import get_idempotent_response, store_idempotent_response
from app.core.ledger_math import (
    apply_payment_fifo,
    get_customer_balance,
    reverse_payment_effects,
    write_audit_log,
)
from app.db.models import Customer, InstallmentPlan, LedgerEntry
from app.db.session import get_db

router = APIRouter(tags=["Ledger"])


class LedgerEntryCreateRequest(BaseModel):
    customer_id: uuid.UUID
    type: Literal["credit_sale", "payment", "adjustment"]
    amount_paisa: int = Field(..., gt=0)
    direction: Optional[Literal["increase", "decrease"]] = None
    plan_id: Optional[uuid.UUID] = None
    note: str = Field(default="", max_length=1000)
    source: Literal["voice", "manual"] = "manual"


class ReverseEntryRequest(BaseModel):
    reason: str = Field(default="Reversed by shopkeeper", max_length=500)


def _serialize_entry(e: LedgerEntry, is_reversed: bool = False) -> dict:
    return {
        "id": str(e.id),
        "shop_id": str(e.shop_id),
        "customer_id": str(e.customer_id),
        "type": e.type,
        "direction": e.direction,
        "amount_paisa": int(e.amount_paisa),
        "plan_id": str(e.plan_id) if e.plan_id else None,
        "reverses_entry_id": str(e.reverses_entry_id) if e.reverses_entry_id else None,
        "note": e.note,
        "source": e.source,
        "created_by": str(e.created_by),
        "created_at": e.created_at.isoformat(),
        "is_reversed": is_reversed,
    }


@router.get("/customers/{customer_id}/ledger")
def get_customer_ledger(
    customer_id: uuid.UUID,
    limit: int = Query(default=100, ge=1, le=500),
    cursor: Optional[str] = Query(default=None),
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    customer = (
        db.query(Customer)
        .filter(Customer.id == customer_id, Customer.shop_id == ctx.shop.id)
        .first()
    )
    if not customer:
        raise api_error(status.HTTP_404_NOT_FOUND, "CUSTOMER_NOT_FOUND", "Customer not found.")

    offset = int(cursor) if cursor and cursor.isdigit() else 0
    rows = (
        db.query(LedgerEntry)
        .filter(LedgerEntry.shop_id == ctx.shop.id, LedgerEntry.customer_id == customer.id)
        .order_by(LedgerEntry.created_at.asc())
        .offset(offset)
        .limit(limit + 1)
        .all()
    )
    has_more = len(rows) > limit
    rows = rows[:limit]

    reversed_ids = {
        r[0]
        for r in db.query(LedgerEntry.reverses_entry_id)
        .filter(
            LedgerEntry.shop_id == ctx.shop.id,
            LedgerEntry.customer_id == customer.id,
            LedgerEntry.type == "reversal",
            LedgerEntry.reverses_entry_id.is_not(None),
        )
        .all()
    }

    balance = get_customer_balance(db, ctx.shop.id, customer.id)
    return {
        "customer_id": str(customer.id),
        "balance_paisa": balance,
        "items": [_serialize_entry(e, e.id in reversed_ids) for e in rows],
        "next_cursor": str(offset + limit) if has_more else None,
    }


@router.post("/ledger/entries", status_code=status.HTTP_201_CREATED)
def create_ledger_entry(
    body: LedgerEntryCreateRequest,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    cached = get_idempotent_response(db, ctx.shop.id, idempotency_key)
    if cached:
        return cached[1]

    customer = (
        db.query(Customer)
        .filter(Customer.id == body.customer_id, Customer.shop_id == ctx.shop.id)
        .first()
    )
    if not customer:
        raise api_error(status.HTTP_404_NOT_FOUND, "CUSTOMER_NOT_FOUND", "Customer not found.", field="customer_id")

    if body.plan_id:
        plan = (
            db.query(InstallmentPlan)
            .filter(
                InstallmentPlan.id == body.plan_id,
                InstallmentPlan.shop_id == ctx.shop.id,
                InstallmentPlan.customer_id == customer.id,
            )
            .first()
        )
        if not plan:
            raise api_error(status.HTTP_404_NOT_FOUND, "PLAN_NOT_FOUND", "Installment plan not found.", field="plan_id")

    current_balance = get_customer_balance(db, ctx.shop.id, customer.id)

    # US-09: Block overpayment above remaining balance
    if body.type == "payment" and body.amount_paisa > current_balance:
        raise api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "AMOUNT_EXCEEDS_BALANCE",
            "Payment is more than the remaining balance.",
            field="amount_paisa",
        )

    if body.type == "adjustment" and body.direction not in ("increase", "decrease"):
        raise api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "VALIDATION_ERROR",
            "Adjustment direction ('increase' or 'decrease') is required.",
            field="direction",
        )

    entry = LedgerEntry(
        shop_id=ctx.shop.id,
        customer_id=customer.id,
        type=body.type,
        direction=body.direction if body.type == "adjustment" else None,
        amount_paisa=body.amount_paisa,
        plan_id=body.plan_id,
        note=body.note.strip(),
        source=body.source,
        created_by=ctx.user.id,
    )
    db.add(entry)
    db.flush()

    applied = []
    if body.type == "payment":
        applied = apply_payment_fifo(db, ctx.shop.id, customer.id, entry, plan_id=body.plan_id)

    write_audit_log(
        db,
        shop_id=ctx.shop.id,
        actor_id=ctx.user.id,
        action=f"ledger.{body.type}",
        entity="ledger_entry",
        entity_id=entry.id,
        after={
            "customer_id": str(customer.id),
            "type": entry.type,
            "amount_paisa": int(entry.amount_paisa),
            "direction": entry.direction,
            "note": entry.note,
            "source": entry.source,
        },
    )

    db.flush()
    new_balance = get_customer_balance(db, ctx.shop.id, customer.id)
    resp = {
        "entry": _serialize_entry(entry, False),
        "balance_paisa": new_balance,
        "payments_applied": [
            {
                "installment_id": str(pa.installment_id),
                "amount_paisa": int(pa.amount_paisa),
            }
            for pa in applied
        ],
    }
    store_idempotent_response(db, ctx.shop.id, idempotency_key, "POST", "/api/v1/ledger/entries", 201, resp)
    db.commit()
    return resp


@router.post("/ledger/entries/{entry_id}/reverse", status_code=status.HTTP_201_CREATED)
def reverse_ledger_entry(
    entry_id: uuid.UUID,
    body: ReverseEntryRequest,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    cached = get_idempotent_response(db, ctx.shop.id, idempotency_key)
    if cached:
        return cached[1]

    original = (
        db.query(LedgerEntry)
        .filter(LedgerEntry.id == entry_id, LedgerEntry.shop_id == ctx.shop.id)
        .first()
    )
    if not original:
        raise api_error(status.HTTP_404_NOT_FOUND, "ENTRY_NOT_FOUND", "Ledger entry not found.")

    if original.type == "reversal":
        raise api_error(status.HTTP_422_UNPROCESSABLE_ENTITY, "CANNOT_REVERSE_REVERSAL", "Cannot reverse a reversal entry.")

    already = (
        db.query(LedgerEntry)
        .filter(
            LedgerEntry.shop_id == ctx.shop.id,
            LedgerEntry.type == "reversal",
            LedgerEntry.reverses_entry_id == original.id,
        )
        .first()
    )
    if already:
        raise api_error(status.HTTP_409_CONFLICT, "ALREADY_REVERSED", "This entry has already been reversed.")

    reversal = LedgerEntry(
        shop_id=ctx.shop.id,
        customer_id=original.customer_id,
        type="reversal",
        direction=None,
        amount_paisa=original.amount_paisa,
        plan_id=original.plan_id,
        reverses_entry_id=original.id,
        note=body.reason.strip() or f"Reversal of {original.id}",
        source="manual",
        created_by=ctx.user.id,
    )
    db.add(reversal)

    if original.type == "payment":
        reverse_payment_effects(db, original.id)

    db.flush()
    write_audit_log(
        db,
        shop_id=ctx.shop.id,
        actor_id=ctx.user.id,
        action="ledger.reversed",
        entity="ledger_entry",
        entity_id=reversal.id,
        before={"original_entry_id": str(original.id), "type": original.type, "amount_paisa": int(original.amount_paisa)},
        after={"reversal_entry_id": str(reversal.id), "reason": reversal.note},
    )

    new_balance = get_customer_balance(db, ctx.shop.id, original.customer_id)
    resp = {
        "reversal_entry": _serialize_entry(reversal, False),
        "reversed_entry_id": str(original.id),
        "balance_paisa": new_balance,
    }
    store_idempotent_response(
        db,
        ctx.shop.id,
        idempotency_key,
        "POST",
        f"/api/v1/ledger/entries/{entry_id}/reverse",
        201,
        resp,
    )
    db.commit()
    return resp
