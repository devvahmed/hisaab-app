"""Exact integer-paisa ledger & installment calculations (PRD Sections 7, 9, 11)."""
import calendar
import uuid
from datetime import date, timedelta
from typing import Any, List, Optional

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.models import (
    AuditLog,
    Installment,
    InstallmentPlan,
    LedgerEntry,
    PaymentApplied,
)


def add_months(d: date, months: int, preferred_day: Optional[int] = None) -> date:
    total_months = (d.month - 1) + months
    year = d.year + (total_months // 12)
    month = (total_months % 12) + 1
    last_day = calendar.monthrange(year, month)[1]
    day = min(preferred_day if preferred_day is not None else d.day, last_day)
    return date(year, month, day)


def split_installments(remaining_paisa: int, count: int) -> List[int]:
    """Equal integer-paisa split; any remainder goes to the final installment (FR-10)."""
    if count < 1:
        raise ValueError("Installment count must be >= 1")
    if remaining_paisa <= 0:
        return [0] * count
    base = remaining_paisa // count
    remainder = remaining_paisa - (base * count)
    amounts = [base] * count
    amounts[-1] += remainder
    return amounts


def generate_due_dates(
    first_due_date: date,
    count: int,
    frequency: str,
    custom_day: Optional[int] = None,
) -> List[date]:
    if count < 1:
        raise ValueError("Installment count must be >= 1")
    dates: List[date] = []
    for i in range(count):
        if i == 0:
            dates.append(first_due_date)
        elif frequency == "weekly":
            dates.append(first_due_date + timedelta(days=7 * i))
        elif frequency == "custom" and custom_day is not None:
            dates.append(add_months(first_due_date, i, preferred_day=custom_day))
        else:
            dates.append(add_months(first_due_date, i, preferred_day=first_due_date.day))
    return dates


def derive_installment_status(
    due_date: date,
    amount_paisa: int,
    paid_paisa: int,
    today: Optional[date] = None,
) -> str:
    """FR-12: upcoming, due, partly_paid, paid, overdue."""
    today = today or date.today()
    if paid_paisa >= amount_paisa:
        return "paid"
    if due_date < today:
        return "overdue"
    if paid_paisa > 0:
        return "partly_paid"
    if due_date == today:
        return "due"
    return "upcoming"


def get_customer_balance(db: Session, shop_id: uuid.UUID, customer_id: uuid.UUID) -> int:
    """Reads derived balance from the `customer_balances` Postgres view (FR-07)."""
    val = db.execute(
        text(
            "SELECT balance_paisa FROM customer_balances "
            "WHERE shop_id = :shop_id AND customer_id = :customer_id"
        ),
        {"shop_id": shop_id, "customer_id": customer_id},
    ).scalar()
    return int(val or 0)


def apply_payment_fifo(
    db: Session,
    shop_id: uuid.UUID,
    customer_id: uuid.UUID,
    payment_entry: LedgerEntry,
    plan_id: Optional[uuid.UUID] = None,
    today: Optional[date] = None,
) -> List[PaymentApplied]:
    """FR-11: Apply payment to oldest unpaid installments first, supporting partial payments."""
    today = today or date.today()
    remaining = payment_entry.amount_paisa
    if remaining <= 0:
        return []

    query = (
        db.query(Installment)
        .join(InstallmentPlan, Installment.plan_id == InstallmentPlan.id)
        .filter(
            InstallmentPlan.shop_id == shop_id,
            InstallmentPlan.customer_id == customer_id,
            InstallmentPlan.status == "active",
            Installment.paid_paisa < Installment.amount_paisa,
        )
    )
    if plan_id is not None:
        query = query.filter(InstallmentPlan.id == plan_id)

    unpaid_installments = query.order_by(Installment.due_date.asc(), Installment.seq.asc()).all()
    applied_records: List[PaymentApplied] = []
    touched_plan_ids: set[uuid.UUID] = set()

    for inst in unpaid_installments:
        if remaining <= 0:
            break
        owed = inst.amount_paisa - inst.paid_paisa
        if owed <= 0:
            continue
        pay_now = min(owed, remaining)
        inst.paid_paisa += pay_now
        inst.status = derive_installment_status(inst.due_date, inst.amount_paisa, inst.paid_paisa, today)
        remaining -= pay_now
        touched_plan_ids.add(inst.plan_id)

        pa = PaymentApplied(
            entry_id=payment_entry.id,
            installment_id=inst.id,
            amount_paisa=pay_now,
        )
        db.add(pa)
        applied_records.append(pa)

    db.flush()
    for pid in touched_plan_ids:
        unpaid_count = (
            db.query(Installment)
            .filter(Installment.plan_id == pid, Installment.paid_paisa < Installment.amount_paisa)
            .count()
        )
        if unpaid_count == 0:
            plan = db.query(InstallmentPlan).filter(InstallmentPlan.id == pid).first()
            if plan:
                plan.status = "completed"

    return applied_records


def reverse_payment_effects(
    db: Session,
    original_entry_id: uuid.UUID,
    today: Optional[date] = None,
) -> None:
    """Undo payments_applied rows when reversing a payment entry."""
    today = today or date.today()
    apps = db.query(PaymentApplied).filter(PaymentApplied.entry_id == original_entry_id).all()
    touched_plan_ids: set[uuid.UUID] = set()

    for pa in apps:
        inst = db.query(Installment).filter(Installment.id == pa.installment_id).first()
        if not inst:
            continue
        inst.paid_paisa = max(0, inst.paid_paisa - pa.amount_paisa)
        inst.status = derive_installment_status(inst.due_date, inst.amount_paisa, inst.paid_paisa, today)
        touched_plan_ids.add(inst.plan_id)

    for pid in touched_plan_ids:
        unpaid_count = (
            db.query(Installment)
            .filter(Installment.plan_id == pid, Installment.paid_paisa < Installment.amount_paisa)
            .count()
        )
        plan = db.query(InstallmentPlan).filter(InstallmentPlan.id == pid).first()
        if plan:
            plan.status = "active" if unpaid_count > 0 else "completed"


def write_audit_log(
    db: Session,
    shop_id: uuid.UUID,
    actor_id: uuid.UUID,
    action: str,
    entity: str,
    entity_id: uuid.UUID,
    before: Optional[dict[str, Any]] = None,
    after: Optional[dict[str, Any]] = None,
) -> AuditLog:
    record = AuditLog(
        shop_id=shop_id,
        actor_id=actor_id,
        action=action,
        entity=entity,
        entity_id=entity_id,
        before=before,
        after=after,
    )
    db.add(record)
    return record
