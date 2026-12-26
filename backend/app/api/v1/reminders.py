"""Reminders endpoint (PRD Section 12, FR-19, FR-20, US-12): POST /api/v1/reminders."""
import uuid
from typing import Literal, Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, Header, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.deps import AuthContext, get_current_context
from app.core.errors import api_error
from app.core.idempotency import get_idempotent_response, store_idempotent_response
from app.core.ledger_math import get_customer_balance, write_audit_log
from app.db.models import Customer, Installment, Reminder
from app.db.session import get_db

router = APIRouter(prefix="/reminders", tags=["Reminders"])


class ReminderCreateRequest(BaseModel):
    customer_id: uuid.UUID
    installment_id: Optional[uuid.UUID] = None
    channel: Literal["whatsapp"] = "whatsapp"
    template_id: str = Field(default="default", max_length=64)
    language: Literal["ur", "en", "roman_ur"] = "roman_ur"
    custom_message: Optional[str] = Field(default=None, max_length=2000)


def _format_pkr(paisa: int) -> str:
    rupees = paisa // 100
    return f"Rs {rupees:,}"


@router.post("", status_code=status.HTTP_201_CREATED)
def log_reminder(
    body: ReminderCreateRequest,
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

    amount_paisa = get_customer_balance(db, ctx.shop.id, customer.id)
    due_date_str = None
    if body.installment_id:
        inst = db.query(Installment).filter(Installment.id == body.installment_id).first()
        if inst:
            amount_paisa = max(0, int(inst.amount_paisa - inst.paid_paisa))
            due_date_str = inst.due_date.isoformat()

    shop_name = ctx.shop.name or "Sbortix Store"
    amount_label = _format_pkr(amount_paisa)

    if body.custom_message and body.custom_message.strip():
        msg = body.custom_message.strip()
    elif body.language == "en":
        due_part = f" (due {due_date_str})" if due_date_str else ""
        msg = f"Assalam-o-Alaikum {customer.name}, your remaining balance at {shop_name} is {amount_label}{due_part}. Thank you."
    elif body.language == "ur":
        due_part = f" (آخری تاریخ: {due_date_str})" if due_date_str else ""
        msg = f"السلام علیکم {customer.name}، {shop_name} پر آپ کے {amount_label} واجب الادا ہیں{due_part}۔ شکریہ۔"
    else:
        due_part = f" (tarikh: {due_date_str})" if due_date_str else ""
        msg = f"Assalam-o-Alaikum {customer.name}, {shop_name} par aap ka {amount_label} baqaya hai{due_part}. Meharbani karke jama karwa dein. Shukriya."

    rem = Reminder(
        shop_id=ctx.shop.id,
        customer_id=customer.id,
        installment_id=body.installment_id,
        channel=body.channel,
        template_id=body.template_id,
        message_text=msg,
    )
    db.add(rem)
    db.flush()

    write_audit_log(
        db,
        shop_id=ctx.shop.id,
        actor_id=ctx.user.id,
        action="reminder.logged",
        entity="reminder",
        entity_id=rem.id,
        after={"customer_id": str(customer.id), "channel": body.channel, "template_id": body.template_id},
    )

    wa_phone = customer.phone_e164.replace("+", "")
    resp = {
        "id": str(rem.id),
        "customer_id": str(customer.id),
        "message_text": msg,
        "wa_me_url": f"https://wa.me/{wa_phone}?text={quote(msg)}",
        "sent_at": rem.sent_at.isoformat(),
    }
    store_idempotent_response(db, ctx.shop.id, idempotency_key, "POST", "/api/v1/reminders", 201, resp)
    db.commit()
    return resp
