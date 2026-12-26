"""Customer endpoints (PRD Section 12, FR-04, FR-05):
- GET /api/v1/customers
- POST /api/v1/customers
- GET /api/v1/customers/{id}
- PATCH /api/v1/customers/{id}
"""
import uuid
from datetime import date, datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Header, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import or_, text
from sqlalchemy.orm import Session

from app.core.deps import AuthContext, get_current_context
from app.core.errors import api_error
from app.core.idempotency import get_idempotent_response, store_idempotent_response
from app.core.ledger_math import derive_installment_status, get_customer_balance, write_audit_log
from app.core.phone import normalize_pk_phone
from app.db.models import Customer, Installment, InstallmentPlan
from app.db.session import get_db

router = APIRouter(prefix="/customers", tags=["Customers"])


class CustomerCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=160)
    phone: str = Field(..., min_length=10, max_length=24)
    notes: Optional[str] = Field(default=None, max_length=1000)


class CustomerPatchRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    phone: Optional[str] = Field(default=None, min_length=10, max_length=24)
    notes: Optional[str] = Field(default=None, max_length=1000)
    archived: Optional[bool] = None


def _serialize_plan(plan: InstallmentPlan, installments: list[Installment], today: date) -> dict:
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
        "installments": [
            {
                "id": str(inst.id),
                "plan_id": str(inst.plan_id),
                "seq": inst.seq,
                "due_date": inst.due_date.isoformat(),
                "amount_paisa": int(inst.amount_paisa),
                "paid_paisa": int(inst.paid_paisa),
                "status": derive_installment_status(inst.due_date, inst.amount_paisa, inst.paid_paisa, today),
            }
            for inst in sorted(installments, key=lambda x: x.seq)
        ],
    }


def _serialize_customer(c: Customer, balance_paisa: int, active_plan: Optional[dict] = None) -> dict:
    return {
        "id": str(c.id),
        "shop_id": str(c.shop_id),
        "name": c.name,
        "phone_e164": c.phone_e164,
        "notes": c.notes,
        "mode": "kistein" if active_plan else "cash",
        "balance_paisa": int(balance_paisa),
        "archived_at": c.archived_at.isoformat() if c.archived_at else None,
        "created_at": c.created_at.isoformat(),
        "active_plan": active_plan,
    }


@router.get("")
def list_customers(
    search: Optional[str] = Query(default=None),
    include_archived: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=200),
    cursor: Optional[str] = Query(default=None),
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    query = db.query(Customer).filter(Customer.shop_id == ctx.shop.id)
    if not include_archived:
        query = query.filter(Customer.archived_at.is_(None))
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(or_(Customer.name.ilike(pattern), Customer.phone_e164.ilike(pattern)))

    if cursor:
        try:
            offset = int(cursor)
            query = query.offset(max(0, offset))
        except ValueError:
            offset = 0
    else:
        offset = 0

    rows = query.order_by(Customer.created_at.desc()).limit(limit + 1).all()
    has_more = len(rows) > limit
    rows = rows[:limit]

    # Fetch real balances from `customer_balances` view in one query
    bal_rows = db.execute(
        text("SELECT customer_id, balance_paisa FROM customer_balances WHERE shop_id = :shop_id"),
        {"shop_id": ctx.shop.id},
    ).all()
    balance_map = {r[0]: int(r[1] or 0) for r in bal_rows}

    # Fetch active plans for mode + summary
    today = date.today()
    plans = (
        db.query(InstallmentPlan)
        .filter(InstallmentPlan.shop_id == ctx.shop.id, InstallmentPlan.status == "active")
        .all()
    )
    plan_ids = [p.id for p in plans]
    inst_by_plan: dict[uuid.UUID, list[Installment]] = {}
    if plan_ids:
        for inst in db.query(Installment).filter(Installment.plan_id.in_(plan_ids)).all():
            inst_by_plan.setdefault(inst.plan_id, []).append(inst)

    active_plan_by_cust: dict[uuid.UUID, dict] = {}
    for p in sorted(plans, key=lambda x: x.created_at, reverse=True):
        if p.customer_id not in active_plan_by_cust:
            active_plan_by_cust[p.customer_id] = _serialize_plan(p, inst_by_plan.get(p.id, []), today)

    items = [
        _serialize_customer(c, balance_map.get(c.id, 0), active_plan_by_cust.get(c.id))
        for c in rows
    ]
    return {
        "items": items,
        "next_cursor": str(offset + limit) if has_more else None,
        "total": len(items),
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_customer(
    body: CustomerCreateRequest,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    cached = get_idempotent_response(db, ctx.shop.id, idempotency_key)
    if cached:
        return cached[1]

    name = body.name.strip()
    if not name:
        raise api_error(status.HTTP_422_UNPROCESSABLE_ENTITY, "VALIDATION_ERROR", "Customer name is required.", field="name")

    phone_e164 = normalize_pk_phone(body.phone)
    if not phone_e164:
        raise api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "INVALID_PHONE",
            "Enter a valid Pakistani mobile number (e.g. 03001234567).",
            field="phone",
        )

    existing = (
        db.query(Customer)
        .filter(Customer.shop_id == ctx.shop.id, Customer.phone_e164 == phone_e164)
        .first()
    )
    if existing:
        raise api_error(
            status.HTTP_409_CONFLICT,
            "DUPLICATE_PHONE",
            "A customer with this phone number already exists in your shop.",
            field="phone",
        )

    customer = Customer(
        shop_id=ctx.shop.id,
        name=name,
        phone_e164=phone_e164,
        notes=body.notes.strip() if body.notes and body.notes.strip() else None,
    )
    db.add(customer)
    db.flush()

    write_audit_log(
        db,
        shop_id=ctx.shop.id,
        actor_id=ctx.user.id,
        action="customer.created",
        entity="customer",
        entity_id=customer.id,
        after={"name": customer.name, "phone_e164": customer.phone_e164, "notes": customer.notes},
    )

    resp = _serialize_customer(customer, 0, None)
    store_idempotent_response(db, ctx.shop.id, idempotency_key, "POST", "/api/v1/customers", 201, resp)
    db.commit()
    return resp


@router.get("/{customer_id}")
def get_customer_detail(
    customer_id: uuid.UUID,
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

    balance = get_customer_balance(db, ctx.shop.id, customer.id)
    today = date.today()
    plans = (
        db.query(InstallmentPlan)
        .filter(InstallmentPlan.shop_id == ctx.shop.id, InstallmentPlan.customer_id == customer.id)
        .order_by(InstallmentPlan.created_at.desc())
        .all()
    )
    serialized_plans = []
    for p in plans:
        insts = db.query(Installment).filter(Installment.plan_id == p.id).all()
        serialized_plans.append(_serialize_plan(p, insts, today))

    active_plan = next((p for p in serialized_plans if p["status"] == "active"), None)
    data = _serialize_customer(customer, balance, active_plan)
    data["plans"] = serialized_plans
    return data


@router.patch("/{customer_id}")
def patch_customer(
    customer_id: uuid.UUID,
    body: CustomerPatchRequest,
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

    before = {
        "name": customer.name,
        "phone_e164": customer.phone_e164,
        "notes": customer.notes,
        "archived_at": customer.archived_at.isoformat() if customer.archived_at else None,
    }

    if body.name is not None:
        clean_name = body.name.strip()
        if not clean_name:
            raise api_error(status.HTTP_422_UNPROCESSABLE_ENTITY, "VALIDATION_ERROR", "Name cannot be empty.", field="name")
        customer.name = clean_name

    if body.phone is not None:
        phone_e164 = normalize_pk_phone(body.phone)
        if not phone_e164:
            raise api_error(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "INVALID_PHONE",
                "Enter a valid Pakistani mobile number.",
                field="phone",
            )
        dup = (
            db.query(Customer)
            .filter(
                Customer.shop_id == ctx.shop.id,
                Customer.phone_e164 == phone_e164,
                Customer.id != customer.id,
            )
            .first()
        )
        if dup:
            raise api_error(status.HTTP_409_CONFLICT, "DUPLICATE_PHONE", "Phone number already in use.", field="phone")
        customer.phone_e164 = phone_e164

    if body.notes is not None:
        customer.notes = body.notes.strip() or None

    if body.archived is True and customer.archived_at is None:
        customer.archived_at = datetime.now(timezone.utc)
    elif body.archived is False:
        customer.archived_at = None

    after = {
        "name": customer.name,
        "phone_e164": customer.phone_e164,
        "notes": customer.notes,
        "archived_at": customer.archived_at.isoformat() if customer.archived_at else None,
    }
    write_audit_log(
        db,
        shop_id=ctx.shop.id,
        actor_id=ctx.user.id,
        action="customer.updated",
        entity="customer",
        entity_id=customer.id,
        before=before,
        after=after,
    )
    db.commit()
    db.refresh(customer)

    balance = get_customer_balance(db, ctx.shop.id, customer.id)
    return _serialize_customer(customer, balance, None)
