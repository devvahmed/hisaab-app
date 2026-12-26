"""Installment Plan & Schedule endpoints (PRD Section 12, FR-09..FR-13):
- POST  /api/v1/installment-plans
- GET   /api/v1/installment-plans/{plan_id}
- PATCH /api/v1/installments/{installment_id}
"""
import uuid
from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Header, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.deps import AuthContext, get_current_context
from app.core.errors import api_error
from app.core.idempotency import get_idempotent_response, store_idempotent_response
from app.core.ledger_math import (
    derive_installment_status,
    generate_due_dates,
    get_customer_balance,
    split_installments,
    write_audit_log,
)
from app.db.models import Customer, Installment, InstallmentPlan, LedgerEntry
from app.db.session import get_db

router = APIRouter(tags=["Installments"])


class InstallmentPlanCreateRequest(BaseModel):
    customer_id: uuid.UUID
    total_paisa: int = Field(..., gt=0)
    advance_paisa: int = Field(default=0, ge=0)
    count: int = Field(..., ge=1, le=120)
    frequency: Literal["weekly", "monthly", "custom"] = "monthly"
    custom_day: Optional[int] = Field(default=None, ge=1, le=31)
    first_due_date: date
    note: str = Field(default="", max_length=1000)
    source: Literal["voice", "manual"] = "manual"


class InstallmentRescheduleRequest(BaseModel):
    due_date: date
    reason: str = Field(..., min_length=1, max_length=500)


def _serialize_installment(inst: Installment, today: date) -> dict:
    return {
        "id": str(inst.id),
        "plan_id": str(inst.plan_id),
        "seq": inst.seq,
        "due_date": inst.due_date.isoformat(),
        "amount_paisa": int(inst.amount_paisa),
        "paid_paisa": int(inst.paid_paisa),
        "status": derive_installment_status(inst.due_date, inst.amount_paisa, inst.paid_paisa, today),
    }


def _serialize_plan_full(plan: InstallmentPlan, installments: list[Installment], today: date) -> dict:
    return {
        "id": str(plan.id),
        "shop_id": str(plan.shop_id),
        "customer_id": str(plan.customer_id),
        "total_paisa": int(plan.total_paisa),
        "advance_paisa": int(plan.advance_paisa),
        "count": plan.count,
        "frequency": plan.frequency,
        "custom_day": plan.custom_day,
        "first_due_date": plan.first_due_date.isoformat(),
        "status": plan.status,
        "created_at": plan.created_at.isoformat(),
        "installments": [_serialize_installment(i, today) for i in sorted(installments, key=lambda x: x.seq)],
    }


@router.post("/installment-plans", status_code=status.HTTP_201_CREATED)
def create_installment_plan(
    body: InstallmentPlanCreateRequest,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    cached = get_idempotent_response(db, ctx.shop.id, idempotency_key)
    if cached:
        return cached[1]

    if body.advance_paisa > body.total_paisa:
        raise api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "ADVANCE_EXCEEDS_TOTAL",
            "Advance cannot be greater than total amount.",
            field="advance_paisa",
        )

    customer = (
        db.query(Customer)
        .filter(Customer.id == body.customer_id, Customer.shop_id == ctx.shop.id)
        .first()
    )
    if not customer:
        raise api_error(status.HTTP_404_NOT_FOUND, "CUSTOMER_NOT_FOUND", "Customer not found.", field="customer_id")

    remaining = body.total_paisa - body.advance_paisa
    amounts = split_installments(remaining, body.count)
    due_dates = generate_due_dates(body.first_due_date, body.count, body.frequency, body.custom_day)
    today = date.today()

    plan = InstallmentPlan(
        shop_id=ctx.shop.id,
        customer_id=customer.id,
        total_paisa=body.total_paisa,
        advance_paisa=body.advance_paisa,
        count=body.count,
        frequency=body.frequency,
        custom_day=body.custom_day,
        first_due_date=body.first_due_date,
        status="completed" if remaining == 0 else "active",
    )
    db.add(plan)
    db.flush()

    inst_rows: list[Installment] = []
    for idx, (amt, due) in enumerate(zip(amounts, due_dates), start=1):
        st = derive_installment_status(due, amt, 0, today)
        inst = Installment(
            plan_id=plan.id,
            seq=idx,
            due_date=due,
            amount_paisa=amt,
            paid_paisa=0,
            status=st,
        )
        db.add(inst)
        inst_rows.append(inst)

    # Append immutable credit sale entry
    credit_entry = LedgerEntry(
        shop_id=ctx.shop.id,
        customer_id=customer.id,
        type="credit_sale",
        amount_paisa=body.total_paisa,
        plan_id=plan.id,
        note=body.note.strip() or f"{body.count} installments plan",
        source=body.source,
        created_by=ctx.user.id,
    )
    db.add(credit_entry)

    advance_entry = None
    if body.advance_paisa > 0:
        advance_entry = LedgerEntry(
            shop_id=ctx.shop.id,
            customer_id=customer.id,
            type="payment",
            amount_paisa=body.advance_paisa,
            plan_id=plan.id,
            note="Advance payment",
            source=body.source,
            created_by=ctx.user.id,
        )
        db.add(advance_entry)

    db.flush()
    write_audit_log(
        db,
        shop_id=ctx.shop.id,
        actor_id=ctx.user.id,
        action="installment_plan.created",
        entity="installment_plan",
        entity_id=plan.id,
        after={
            "customer_id": str(customer.id),
            "total_paisa": int(body.total_paisa),
            "advance_paisa": int(body.advance_paisa),
            "count": body.count,
            "frequency": body.frequency,
        },
    )

    new_balance = get_customer_balance(db, ctx.shop.id, customer.id)
    resp = {
        "plan": _serialize_plan_full(plan, inst_rows, today),
        "balance_paisa": new_balance,
        "credit_entry_id": str(credit_entry.id),
        "advance_entry_id": str(advance_entry.id) if advance_entry else None,
    }
    store_idempotent_response(db, ctx.shop.id, idempotency_key, "POST", "/api/v1/installment-plans", 201, resp)
    db.commit()
    return resp


@router.get("/installment-plans/{plan_id}")
def get_installment_plan(
    plan_id: uuid.UUID,
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    plan = (
        db.query(InstallmentPlan)
        .filter(InstallmentPlan.id == plan_id, InstallmentPlan.shop_id == ctx.shop.id)
        .first()
    )
    if not plan:
        raise api_error(status.HTTP_404_NOT_FOUND, "PLAN_NOT_FOUND", "Installment plan not found.")

    insts = db.query(Installment).filter(Installment.plan_id == plan.id).all()
    return _serialize_plan_full(plan, insts, date.today())


@router.patch("/installments/{installment_id}")
def reschedule_installment(
    installment_id: uuid.UUID,
    body: InstallmentRescheduleRequest,
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    inst = (
        db.query(Installment)
        .join(InstallmentPlan, Installment.plan_id == InstallmentPlan.id)
        .filter(Installment.id == installment_id, InstallmentPlan.shop_id == ctx.shop.id)
        .first()
    )
    if not inst:
        raise api_error(status.HTTP_404_NOT_FOUND, "INSTALLMENT_NOT_FOUND", "Installment not found.")

    today = date.today()
    before = {"due_date": inst.due_date.isoformat(), "status": inst.status}
    inst.due_date = body.due_date
    inst.status = derive_installment_status(inst.due_date, inst.amount_paisa, inst.paid_paisa, today)

    write_audit_log(
        db,
        shop_id=ctx.shop.id,
        actor_id=ctx.user.id,
        action="installment.rescheduled",
        entity="installment",
        entity_id=inst.id,
        before=before,
        after={"due_date": inst.due_date.isoformat(), "status": inst.status, "reason": body.reason.strip()},
    )
    db.commit()
    db.refresh(inst)
    return _serialize_installment(inst, today)
