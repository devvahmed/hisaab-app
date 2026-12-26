"""Dashboard endpoints (PRD Section 12, FR-21, US-13, US-14):
- GET /api/v1/dashboard/due
- GET /api/v1/dashboard/summary
"""
from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, text
from sqlalchemy.orm import Session

from app.core.deps import AuthContext, get_current_context
from app.db.models import Customer, Installment, InstallmentPlan, LedgerEntry
from app.db.session import get_db

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/due")
def get_due_list(
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    """Returns due-today and overdue unpaid installments sorted by days overdue desc."""
    today = date.today()
    rows = (
        db.query(Installment, InstallmentPlan, Customer)
        .join(InstallmentPlan, Installment.plan_id == InstallmentPlan.id)
        .join(Customer, InstallmentPlan.customer_id == Customer.id)
        .filter(
            InstallmentPlan.shop_id == ctx.shop.id,
            InstallmentPlan.status == "active",
            Customer.archived_at.is_(None),
            Installment.paid_paisa < Installment.amount_paisa,
            Installment.due_date <= today,
        )
        .all()
    )

    items = []
    overdue_total_paisa = 0
    due_today_total_paisa = 0

    for inst, plan, cust in rows:
        remaining = int(inst.amount_paisa - inst.paid_paisa)
        days_overdue = max(0, (today - inst.due_date).days)
        if days_overdue > 0:
            overdue_total_paisa += remaining
            st = "overdue"
        else:
            due_today_total_paisa += remaining
            st = "partly_paid" if inst.paid_paisa > 0 else "due"

        items.append(
            {
                "installment_id": str(inst.id),
                "plan_id": str(plan.id),
                "customer_id": str(cust.id),
                "customer_name": cust.name,
                "customer_phone": cust.phone_e164,
                "seq": inst.seq,
                "total_count": plan.count,
                "due_date": inst.due_date.isoformat(),
                "amount_paisa": int(inst.amount_paisa),
                "paid_paisa": int(inst.paid_paisa),
                "remaining_paisa": remaining,
                "days_overdue": days_overdue,
                "status": st,
            }
        )

    items.sort(key=lambda x: (-x["days_overdue"], -x["remaining_paisa"], x["customer_name"].lower()))

    return {
        "as_of": today.isoformat(),
        "total_due_paisa": overdue_total_paisa + due_today_total_paisa,
        "overdue_total_paisa": overdue_total_paisa,
        "due_today_total_paisa": due_today_total_paisa,
        "items": items,
    }


@router.get("/summary")
def get_dashboard_summary(
    ctx: AuthContext = Depends(get_current_context),
    db: Session = Depends(get_db),
):
    today = date.today()
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)

    total_outstanding = db.execute(
        text(
            "SELECT COALESCE(SUM(cb.balance_paisa), 0)::BIGINT "
            "FROM customer_balances cb "
            "JOIN customers c ON c.id = cb.customer_id "
            "WHERE cb.shop_id = :shop_id AND c.archived_at IS NULL"
        ),
        {"shop_id": ctx.shop.id},
    ).scalar() or 0

    active_customers = (
        db.query(func.count(Customer.id))
        .filter(Customer.shop_id == ctx.shop.id, Customer.archived_at.is_(None))
        .scalar()
        or 0
    )

    due_rows = (
        db.query(Installment.due_date, Installment.amount_paisa, Installment.paid_paisa)
        .join(InstallmentPlan, Installment.plan_id == InstallmentPlan.id)
        .join(Customer, InstallmentPlan.customer_id == Customer.id)
        .filter(
            InstallmentPlan.shop_id == ctx.shop.id,
            InstallmentPlan.status == "active",
            Customer.archived_at.is_(None),
            Installment.paid_paisa < Installment.amount_paisa,
            Installment.due_date <= today,
        )
        .all()
    )

    overdue_count = 0
    overdue_paisa = 0
    due_today_count = 0
    due_today_paisa = 0
    for d, amt, paid in due_rows:
        rem = int(amt - paid)
        if d < today:
            overdue_count += 1
            overdue_paisa += rem
        else:
            due_today_count += 1
            due_today_paisa += rem

    collected_today = (
        db.query(func.coalesce(func.sum(LedgerEntry.amount_paisa), 0))
        .filter(
            LedgerEntry.shop_id == ctx.shop.id,
            LedgerEntry.type == "payment",
            LedgerEntry.created_at >= today_start,
        )
        .scalar()
        or 0
    )

    return {
        "as_of": today.isoformat(),
        "total_outstanding_paisa": int(total_outstanding),
        "active_customers": int(active_customers),
        "due_today_count": due_today_count,
        "due_today_paisa": due_today_paisa,
        "overdue_count": overdue_count,
        "overdue_paisa": overdue_paisa,
        "collected_today_paisa": int(collected_today),
    }
